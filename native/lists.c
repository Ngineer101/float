/* What Float knows beforehand about sites, as packed by tools/lists.py. One such file is built in;
   a newer one can take its place if it is signed by those who make Float. */
#include <openssl/ct.h>
#include <openssl/err.h>
#include <openssl/evp.h>
#include <openssl/ssl.h>
#include <openssl/x509v3.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#include "lists.h" /* Says when the file was made, so that a new one is built in. */

#if defined(__APPLE__)
#define SECTION ".section __TEXT,__const\n"
#define NAME "_float_lists_data"
#else
#define SECTION ".section .rodata\n"
#define NAME "float_lists_data"
#endif
__asm__(SECTION ".globl " NAME "\n.globl " NAME "_end\n.balign 16\n" NAME ":\n.incbin \"lists.dat\"\n" NAME "_end:\n.byte 0\n.text\n");
extern const unsigned char float_lists_data[], float_lists_data_end[];

enum { ALONE, BELOW, DANGER, LOGS, ROOTS, PARTS };
static const char *const names[PARTS] = { "hsts", "hsts+", "danger", "logs", "roots" };

struct part { const unsigned char *at; size_t n; };
struct lists { int64_t made; struct part part[PARTS]; };
static struct lists now;
static int have;

static uint32_t get32(const unsigned char *b) { return (uint32_t)b[0] << 24 | (uint32_t)b[1] << 16 | (uint32_t)b[2] << 8 | b[3]; }
static uint64_t get64(const unsigned char *b) { return (uint64_t)get32(b) << 32 | get32(b + 4); }

static int parse(struct lists *l, const unsigned char *b, size_t n) {
    memset(l, 0, sizeof *l);
    if (n < 24 || memcmp(b, "FLOATLST", 8) || get32(b + 8) != 1) return 0;
    l->made = (int64_t)get64(b + 12);
    uint32_t count = get32(b + 20);
    size_t at = 24;
    for (uint32_t i = 0; i < count; i++) {
        if (n - at < 12) return 0;
        size_t size = get32(b + at + 8);
        const char *name = (const char *)b + at;
        at += 12;
        if (n - at < size) return 0;
        for (int k = 0; k < PARTS; k++) if (!strncmp(name, names[k], 8)) l->part[k] = (struct part){ b + at, size };
        at += size;
    }
    return 1;
}

static void begin(void) { if (!have) { have = 1; parse(&now, float_lists_data, (size_t)(float_lists_data_end - float_lists_data)); } }

/* Whether `sig` is what the holder of the key would write under `data`. */
int float_signed(const unsigned char *key, int64_t nkey, const unsigned char *data, int64_t n, const unsigned char *sig, int64_t nsig) {
    if (nkey != 32 || nsig != 64 || n < 0) return 0;
    EVP_PKEY *k = EVP_PKEY_new_raw_public_key(EVP_PKEY_ED25519, NULL, key, 32);
    EVP_MD_CTX *c = EVP_MD_CTX_new();
    int ok = k && c && EVP_DigestVerifyInit(c, NULL, NULL, NULL, k) == 1 && EVP_DigestVerify(c, sig, 64, data, (size_t)n) == 1;
    EVP_MD_CTX_free(c);
    EVP_PKEY_free(k);
    ERR_clear_error();
    return ok;
}

void float_sha256(const unsigned char *data, int64_t n, unsigned char *out) { if (!EVP_Digest(data, (size_t)n, out, NULL, EVP_sha256(), NULL)) memset(out, 0, 32); }

/* Uses other lists instead of those built in, if they are newer. They are to be signed already: see
   net/lists.blood. Called before anything else runs. The copy is never given back. */
int float_lists_use(const unsigned char *b, int64_t n) {
    begin();
    unsigned char *own = n > 0 ? malloc((size_t)n) : NULL;
    struct lists l;
    if (!own) return 0;
    memcpy(own, b, (size_t)n);
    if (!parse(&l, own, (size_t)n) || l.made <= now.made) { free(own); return 0; }
    now = l;
    return 1;
}

int64_t float_lists_made(void) { begin(); return now.made; }

static int has(int part, const unsigned char *key, size_t width) {
    size_t lo = 0, hi = now.part[part].n / width;
    while (lo < hi) {
        size_t mid = (lo + hi) / 2;
        int c = memcmp(now.part[part].at + mid * width, key, width);
        if (!c) return 1;
        if (c < 0) lo = mid + 1; else hi = mid;
    }
    return 0;
}

static int has_name(int part, const char *name) {
    unsigned char d[32];
    return now.part[part].n && EVP_Digest(name, strlen(name), d, NULL, EVP_sha256(), NULL) && has(part, d, 8);
}

/* Whether a site has always to be reached over HTTPS. */
int float_lists_safe(const char *host) {
    begin();
    if (has_name(ALONE, host)) return 1;
    for (const char *p = host; p; p = strchr(p, '.')) { if (*p == '.') p++; if (has_name(BELOW, p)) return 1; }
    return 0;
}

/* Whether a site is known to harm people, or belongs to one that is. Such sites come and go, so that an
   old list would mostly warn of the wrong ones. */
int float_lists_danger(const char *host) {
    begin();
    if ((int64_t)time(NULL) - now.made > 30 * 86400) return 0;
    for (const char *p = host; p; p = strchr(p, '.')) { if (*p == '.') p++; if (has_name(DANGER, p)) return 1; }
    return 0;
}

/* --- Certificate Transparency: public authorities must show every certificate to independent logs,
   so that one made behind a site's back gets noticed. A certificate carries what the logs have signed. */

struct entry { int house; uint64_t end; const unsigned char *key; int nkey; };

static int find_log(const unsigned char *id, struct entry *e) {
    const unsigned char *b = now.part[LOGS].at;
    size_t n = now.part[LOGS].n, at = 0;
    while (n - at >= 43) {
        size_t nkey = (size_t)b[at + 41] << 8 | b[at + 42];
        if (n - at - 43 < nkey) return 0;
        if (!memcmp(b + at, id, 32)) { *e = (struct entry){ b[at + 32], get64(b + at + 33), b + at + 43, (int)nkey }; return 1; }
        at += 43 + nkey;
    }
    return 0;
}

static void put(unsigned char **p, uint64_t v, int bytes) { while (bytes--) *(*p)++ = (unsigned char)(v >> (8 * bytes)); }

/* Whether a log has signed for this certificate, or for what it was before the signatures went in. */
static int sct_holds(const SCT *s, const struct entry *e, X509 *cert, X509 *issuer, int inside) {
    unsigned char *body = NULL, *text = NULL, *sig, *ext, hash[32];
    int n = 0, ok = 0;
    if (inside) {
        X509 *before = X509_dup(cert);
        int i = before ? X509_get_ext_by_NID(before, NID_ct_precert_scts, -1) : -1;
        if (i >= 0) { X509_EXTENSION_free(X509_delete_ext(before, i)); n = i2d_re_X509_tbs(before, &body); }
        X509_free(before);
        unsigned char *spki = NULL;
        int m = i2d_X509_PUBKEY(X509_get_X509_PUBKEY(issuer), &spki);
        if (m <= 0 || !EVP_Digest(spki, (size_t)m, hash, NULL, EVP_sha256(), NULL)) n = 0;
        OPENSSL_free(spki);
    } else n = i2d_X509(cert, &body);
    size_t next = SCT_get0_extensions(s, &ext), nsig = SCT_get0_signature(s, &sig);
    if (n > 0 && n < 1 << 24 && next < 65536 && (text = malloc((size_t)n + next + 64))) {
        unsigned char *p = text;
        put(&p, 0, 1); put(&p, 0, 1); put(&p, SCT_get_timestamp(s), 8); put(&p, inside ? 1 : 0, 2);
        if (inside) { memcpy(p, hash, 32); p += 32; }
        put(&p, (uint64_t)n, 3); memcpy(p, body, (size_t)n); p += n;
        put(&p, next, 2); if (next) memcpy(p, ext, next);
        p += next;
        const unsigned char *k = e->key;
        EVP_PKEY *key = d2i_PUBKEY(NULL, &k, e->nkey);
        EVP_MD_CTX *c = EVP_MD_CTX_new();
        ok = key && c && EVP_DigestVerifyInit(c, NULL, EVP_sha256(), NULL, key) == 1 && EVP_DigestVerify(c, sig, nsig, text, (size_t)(p - text)) == 1;
        EVP_MD_CTX_free(c);
        EVP_PKEY_free(key);
    }
    free(text);
    OPENSSL_free(body);
    return ok;
}

static int nod(const CT_POLICY_EVAL_CTX *c, const STACK_OF(SCT) *s, void *arg) { (void)c; (void)s; (void)arg; return 1; }

/* Has the site send what it has from logs besides what is in the certificate. */
int float_want_logged(SSL *ssl) { return SSL_set_ct_validation_callback(ssl, nod, NULL); }

/* Whether enough logs know the certificate: 1 for yes, -1 for no, and 0 if that isn't asked of it,
   because its authority isn't a public one or these lists are too old to go by. */
int float_logged(SSL *ssl) {
    begin();
    STACK_OF(X509) *chain = SSL_get0_verified_chain(ssl);
    int links = chain ? sk_X509_num(chain) : 0, days = 0, secs = 0;
    unsigned char d[32];
    int64_t t = (int64_t)time(NULL);
    if (links < 2 || !now.part[LOGS].n || t - now.made > 70 * 86400 || now.made - t > 86400) return 0;
    if (!X509_digest(sk_X509_value(chain, links - 1), EVP_sha256(), d, NULL) || !has(ROOTS, d, 32)) return 0;
    X509 *cert = sk_X509_value(chain, 0), *issuer = sk_X509_value(chain, 1);
    /* What the browsers have agreed on: two logs, or three if it holds for longer than half a year,
       run by at least two different houses, and at least one that is still trusted. */
    ASN1_TIME_diff(&days, &secs, X509_get0_notBefore(cert), X509_get0_notAfter(cert));
    /* Nearly all sites have them in their certificate. OpenSSL collects those that came another way, but
       hands over none at all if anything about them is odd, and so isn't asked for these. */
    STACK_OF(SCT) *own = X509_get_ext_d2i(cert, NID_ct_precert_scts, NULL, NULL);
    const STACK_OF(SCT) *others = SSL_get0_peer_scts(ssl);
    int nown = own ? sk_SCT_num(own) : 0, nothers = others ? sk_SCT_num(others) : 0;
    unsigned char seen[32][32];
    /* For those who look into why a certificate was refused. */
    int tell = getenv("FLOAT_SAY") != NULL;
    if (tell) fprintf(stderr, "float: a chain of %d, for %d days, with %d and %d signatures of logs\n", links, days, nown, others ? nothers : -1);
    int fine = 0, live = 0, first = -1, houses = 0;
    for (int i = 0; i < nown + nothers && fine < 32; i++) {
        const SCT *s = i < nown ? sk_SCT_value(own, i) : sk_SCT_value(others, i - nown);
        unsigned char *id;
        struct entry e;
        if (SCT_get_version(s) != SCT_VERSION_V1 || SCT_get0_log_id(s, &id) != 32) continue;
        uint64_t when = SCT_get_timestamp(s);
        int known = find_log(id, &e), open = known && when <= (uint64_t)(t + 86400) * 1000 && (!e.end || when < e.end), again = 0;
        for (int k = 0; k < fine; k++) again |= !memcmp(seen[k], id, 32);
        int holds = open && !again && sct_holds(s, &e, cert, issuer, i < nown || SCT_get_source(s) == SCT_SOURCE_X509V3_EXTENSION);
        if (tell) fprintf(stderr, "float: log %02x%02x%02x: known %d, open %d, again %d, holds %d\n", id[0], id[1], id[2], known, open, again, holds);
        if (!holds) continue;
        memcpy(seen[fine++], id, 32);
        live |= !e.end;
        if (first < 0) { first = e.house; houses = 1; } else if (e.house != first) houses = 2;
    }
    if (own) SCT_LIST_free(own);
    ERR_clear_error();
    return fine >= (days > 180 ? 3 : 2) && houses > 1 && live ? 1 : -1;
}
