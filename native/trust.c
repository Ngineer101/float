/* What there is to know about a site's certificate beyond who signed it: whether it has been taken
   back since. A site can send a fresh word about that along (OCSP stapling); otherwise the lists
   that certificate authorities publish say it (CRLs). Those are kept in a folder for a while; net/revoked.blood fetches them. */
#include <openssl/err.h>
#include <openssl/ocsp.h>
#include <openssl/ssl.h>
#include <openssl/x509v3.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>

enum { UNKNOWN = 0, GOOD = 1, REVOKED = -1 };

static X509 *link_at(SSL *ssl, int i) {
    STACK_OF(X509) *chain = SSL_get0_verified_chain(ssl);
    return chain && i < sk_X509_num(chain) ? sk_X509_value(chain, i) : NULL;
}

/* Asks the site to send such a word along. */
int float_want_staple(SSL *ssl) { return SSL_set_tlsext_status_type(ssl, TLSEXT_STATUSTYPE_ocsp) == 1; }

/* What the word the site has sent says. One that is forged, old or about something else says nothing. */
int float_stapled(SSL *ssl) {
    const unsigned char *der = NULL;
    long n = SSL_get_tlsext_status_ocsp_resp(ssl, &der);
    X509 *cert = link_at(ssl, 0), *issuer = link_at(ssl, 1);
    if (n <= 0 || !der || !cert || !issuer) return UNKNOWN;
    int out = UNKNOWN;
    OCSP_RESPONSE *r = d2i_OCSP_RESPONSE(NULL, &der, n);
    OCSP_BASICRESP *b = r && OCSP_response_status(r) == OCSP_RESPONSE_STATUS_SUCCESSFUL ? OCSP_response_get1_basic(r) : NULL;
    X509_STORE *store = X509_STORE_new();
    STACK_OF(X509) *own = sk_X509_new_null();
    if (b && store && own && sk_X509_push(own, issuer)) {
        /* Only the one who signed the certificate, or somebody they have named for this, may speak. */
        X509_STORE_add_cert(store, issuer);
        X509_STORE_set_flags(store, X509_V_FLAG_PARTIAL_CHAIN);
        if (OCSP_basic_verify(b, own, store, 0) == 1) {
            for (int i = 0; i < OCSP_resp_count(b) && out == UNKNOWN; i++) {
                OCSP_SINGLERESP *one = OCSP_resp_get0(b, i);
                const OCSP_CERTID *id = OCSP_SINGLERESP_get0_id(one);
                ASN1_OBJECT *how = NULL;
                OCSP_id_get0_info(NULL, &how, NULL, NULL, (OCSP_CERTID *)id);
                const EVP_MD *md = how ? EVP_get_digestbyobj(how) : NULL;
                OCSP_CERTID *mine = md ? OCSP_cert_to_id(md, cert, issuer) : NULL;
                if (mine && OCSP_id_cmp(mine, id) == 0) {
                    ASN1_GENERALIZEDTIME *from = NULL, *to = NULL;
                    int s = OCSP_single_get0_status(one, NULL, NULL, &from, &to);
                    /* Ten days at most, as browsers have agreed on. */
                    if (OCSP_check_validity(from, to, 300, 10 * 86400)) out = s == V_OCSP_CERTSTATUS_GOOD ? GOOD : s == V_OCSP_CERTSTATUS_REVOKED ? REVOKED : UNKNOWN;
                }
                OCSP_CERTID_free(mine);
            }
        }
    }
    sk_X509_free(own);
    X509_STORE_free(store);
    OCSP_BASICRESP_free(b);
    OCSP_RESPONSE_free(r);
    ERR_clear_error();
    return out;
}

/* Whether the certificate promises that such a word always comes along. */
int float_must_staple(SSL *ssl) {
    X509 *cert = link_at(ssl, 0);
    int out = 0;
    TLS_FEATURE *all = cert ? X509_get_ext_d2i(cert, NID_tlsfeature, NULL, NULL) : NULL;
    for (int i = 0; all && i < sk_ASN1_INTEGER_num(all); i++) if (ASN1_INTEGER_get(sk_ASN1_INTEGER_value(all, i)) == TLSEXT_TYPE_status_request) out = 1;
    TLS_FEATURE_free(all);
    return out;
}

/* Where the list for the certificate at `i` in the chain is, or nothing: when it has none, when it is
   the root, or when it lives so briefly that nobody would take it back. */
static int list_at(SSL *ssl, int i, char *out, int room) {
    X509 *cert = link_at(ssl, i);
    int days = 0, secs = 0, n = 0;
    if (!cert || !link_at(ssl, i + 1)) return 0;
    if (ASN1_TIME_diff(&days, &secs, X509_get0_notBefore(cert), X509_get0_notAfter(cert)) && days < 10) return 0;
    CRL_DIST_POINTS *all = X509_get_ext_d2i(cert, NID_crl_distribution_points, NULL, NULL);
    for (int k = 0; all && !n && k < sk_DIST_POINT_num(all); k++) {
        DIST_POINT *p = sk_DIST_POINT_value(all, k);
        /* Only lists that are whole and by the same authority. */
        if (!p->distpoint || p->distpoint->type != 0 || p->reasons || p->CRLissuer) continue;
        GENERAL_NAMES *names = p->distpoint->name.fullname;
        for (int j = 0; !n && j < sk_GENERAL_NAME_num(names); j++) {
            int kind;
            ASN1_STRING *s = GENERAL_NAME_get0_value(sk_GENERAL_NAME_value(names, j), &kind);
            if (kind != GEN_URI) continue;
            const char *u = (const char *)ASN1_STRING_get0_data(s);
            int len = ASN1_STRING_length(s);
            if (len < 8 || len >= room || strncmp(u, "http://", 7) || memchr(u, 0, (size_t)len) || memchr(u, '\n', (size_t)len)) continue;
            memcpy(out, u, (size_t)len);
            out[len] = 0;
            n = len;
        }
    }
    CRL_DIST_POINTS_free(all);
    ERR_clear_error();
    return n;
}

/* What a list says about the certificate at `i`. OpenSSL makes sure that the authority has signed it,
   that it isn't out of date, and that it is the one that would name this certificate. */
static int listed(SSL *ssl, int i, const unsigned char *der, long n) {
    X509 *cert = link_at(ssl, i), *issuer = link_at(ssl, i + 1);
    if (!cert || !issuer) return UNKNOWN;
    int out = UNKNOWN;
    X509_CRL *crl = d2i_X509_CRL(NULL, &der, n);
    X509_STORE *store = X509_STORE_new();
    X509_STORE_CTX *ctx = X509_STORE_CTX_new();
    STACK_OF(X509_CRL) *crls = sk_X509_CRL_new_null();
    if (crl && store && ctx && crls && sk_X509_CRL_push(crls, crl)) {
        X509_STORE_add_cert(store, issuer);
        if (X509_STORE_CTX_init(ctx, store, cert, NULL)) {
            X509_STORE_CTX_set0_crls(ctx, crls);
            X509_STORE_CTX_set_flags(ctx, X509_V_FLAG_CRL_CHECK | X509_V_FLAG_EXTENDED_CRL_SUPPORT | X509_V_FLAG_PARTIAL_CHAIN);
            int fine = X509_verify_cert(ctx), e = X509_STORE_CTX_get_error(ctx);
            out = fine == 1 ? GOOD : e == X509_V_ERR_CERT_REVOKED ? REVOKED : UNKNOWN;
        }
    }
    sk_X509_CRL_free(crls);
    X509_STORE_CTX_free(ctx);
    X509_STORE_free(store);
    X509_CRL_free(crl);
    ERR_clear_error();
    return out;
}

/* A list is asked for anew when it is older than this, though it may hold for longer. */
#define STALE (12 * 3600)

static char folder[1024];

/* Keeps lists in a folder, so that they needn't be fetched for every connection. */
void float_lists_in(const char *path) { snprintf(folder, sizeof folder, "%s", path); }

static int place(char *out, size_t room, const char *url) {
    unsigned char d[32];
    char hex[65];
    if (!*folder || !EVP_Digest(url, strlen(url), d, NULL, EVP_sha256(), NULL)) return 0;
    for (int i = 0; i < 32; i++) snprintf(hex + 2 * i, 3, "%02x", d[i]);
    return snprintf(out, room, "%s/%s", folder, hex) < (int)room;
}

/* What the list that is kept says about the certificate at `i`. `url` gets the address to fetch a
   newer one from, or nothing if there is no need. */
int float_list_kept(SSL *ssl, int i, char *url, int room) {
    char path[1200];
    struct stat s;
    url[0] = 0;
    if (!list_at(ssl, i, url, room)) return UNKNOWN;
    int out = UNKNOWN;
    FILE *f = place(path, sizeof path, url) ? fopen(path, "rb") : NULL;
    if (!f) return out;
    if (!fstat(fileno(f), &s) && s.st_size > 0 && s.st_size < 64 << 20) {
        unsigned char *der = malloc((size_t)s.st_size);
        if (der && fread(der, 1, (size_t)s.st_size, f) == (size_t)s.st_size) out = listed(ssl, i, der, s.st_size);
        free(der);
        time_t now = time(NULL);
        if (out != UNKNOWN && s.st_mtime <= now && now - s.st_mtime < STALE) url[0] = 0;
    }
    fclose(f);
    return out;
}

/* What a list that was just fetched says. It is kept if it is any good. */
int float_list_new(SSL *ssl, int i, const char *url, const unsigned char *der, long n) {
    char path[1200], new[1240];
    int out = listed(ssl, i, der, n);
    if (out == UNKNOWN || !place(path, sizeof path, url)) return out;
    snprintf(new, sizeof new, "%s.%ld", path, (long)getpid());
    FILE *f = fopen(new, "wb");
    if (!f) return out;
    int fine = fwrite(der, 1, (size_t)n, f) == (size_t)n;
    if (fclose(f) || !fine || rename(new, path)) unlink(new);
    return out;
}

/* What this chain is known by. */
int float_chain_mark(SSL *ssl, unsigned char *out) {
    STACK_OF(X509) *chain = SSL_get0_verified_chain(ssl);
    EVP_MD_CTX *c = EVP_MD_CTX_new();
    int ok = chain && c && EVP_DigestInit_ex(c, EVP_sha256(), NULL);
    for (int i = 0; ok && i < sk_X509_num(chain); i++) {
        unsigned char d[32];
        ok = X509_digest(sk_X509_value(chain, i), EVP_sha256(), d, NULL) && EVP_DigestUpdate(c, d, 32);
    }
    ok = ok && EVP_DigestFinal_ex(c, out, NULL);
    EVP_MD_CTX_free(c);
    return ok;
}

/* How many certificates there are up to the root, without it. */
int float_links(SSL *ssl) {
    STACK_OF(X509) *chain = SSL_get0_verified_chain(ssl);
    return chain ? sk_X509_num(chain) - 1 : 0;
}
