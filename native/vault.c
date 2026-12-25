/* The key to what Float keeps for its user, which the system's own keychain holds, and the locks made
   with it. */
#include <openssl/err.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

enum { NONE = 0, FOUND = 1, CLOSED = -1 };

#ifdef __APPLE__
#include <CoreFoundation/CoreFoundation.h>
#include <Security/Security.h>

static CFMutableDictionaryRef item(const char *home) {
    CFMutableDictionaryRef d = CFDictionaryCreateMutable(NULL, 0, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
    CFStringRef at = CFStringCreateWithCString(NULL, home, kCFStringEncodingUTF8);
    CFDictionarySetValue(d, kSecClass, kSecClassGenericPassword);
    CFDictionarySetValue(d, kSecAttrService, CFSTR("Float"));
    if (at) { CFDictionarySetValue(d, kSecAttrAccount, at); CFRelease(at); }
    return d;
}

/* Looks for the key of the Float that keeps its things in `home`. */
int float_key_find(const char *home, unsigned char *key) {
    CFMutableDictionaryRef d = item(home);
    CFTypeRef got = NULL;
    CFDictionarySetValue(d, kSecReturnData, kCFBooleanTrue);
    OSStatus s = SecItemCopyMatching(d, &got);
    CFRelease(d);
    if (s == errSecItemNotFound) return NONE;
    if (s != errSecSuccess || !got) return CLOSED;
    int ok = CFGetTypeID(got) == CFDataGetTypeID() && CFDataGetLength(got) == 32;
    if (ok) memcpy(key, CFDataGetBytePtr(got), 32);
    CFRelease(got);
    return ok ? FOUND : CLOSED;
}

int float_key_keep(const char *home, const unsigned char *key) {
    CFMutableDictionaryRef d = item(home);
    SecItemDelete(d);
    CFDataRef b = CFDataCreate(NULL, key, 32);
    CFDictionarySetValue(d, kSecValueData, b);
    CFDictionarySetValue(d, kSecAttrLabel, CFSTR("Float: key to cookies and passwords"));
    OSStatus s = SecItemAdd(d, NULL);
    CFRelease(b);
    CFRelease(d);
    return s == errSecSuccess;
}

#else
#include <dlfcn.h>

/* libsecret talks to whatever keeps secrets on this desktop: GNOME's keyring, KDE's wallet, KeePassXC.
   It isn't there on every system, so it is looked for only now. These are its own declarations. */
typedef struct { const char *name; int type; } attribute;
typedef struct { const char *name; int flags; attribute attributes[32]; int reserved; void *more[7]; } schema;
typedef struct { uint32_t domain; int code; char *message; } gerror;

static const schema ours = { "org.float.Key", 0, { { "home", 0 }, { "what", 0 }, { NULL, 0 } }, 0, { NULL } };
static char *(*lookup)(const schema *, void *, gerror **, ...);
static int (*store)(const schema *, const char *, const char *, const char *, void *, gerror **, ...);
static void (*let_go)(char *);
static void (*free_error)(gerror *);

static int ready(void) {
    static int tried;
    if (!tried) {
        tried = 1;
        void *l = dlopen("libsecret-1.so.0", RTLD_NOW | RTLD_LOCAL), *g = dlopen("libglib-2.0.so.0", RTLD_NOW | RTLD_LOCAL);
        if (l && g) {
            *(void **)&lookup = dlsym(l, "secret_password_lookup_sync");
            *(void **)&store = dlsym(l, "secret_password_store_sync");
            *(void **)&let_go = dlsym(l, "secret_password_free");
            *(void **)&free_error = dlsym(g, "g_error_free");
        }
    }
    return lookup && store && let_go && free_error;
}

static int failed(gerror *e) { if (!e) return 0; free_error(e); return 1; }

static int look(const char *home, unsigned char *key) {
    gerror *e = NULL;
    char *s = lookup(&ours, NULL, &e, "home", home, "what", "key", (char *)NULL);
    if (failed(e)) return CLOSED;
    if (!s) return NONE;
    int n = 0;
    while (n < 32 && sscanf(s + 2 * n, "%2hhx", key + n) == 1) n++;
    let_go(s);
    return n == 32 ? FOUND : CLOSED;
}

static int put_in(const char *home, const char *what, const char *text) {
    gerror *e = NULL;
    int ok = store(&ours, "default", "Float: key to cookies and passwords", text, NULL, &e, "home", home, "what", what, (char *)NULL);
    return !failed(e) && ok;
}

int float_key_find(const char *home, unsigned char *key) {
    if (!ready()) return CLOSED;
    int found = look(home, key);
    if (found != NONE) return found;
    /* A keychain that the user hasn't opened may just as well say that there is nothing. Once
       something could be put in, it is open, and what it says then holds. */
    return put_in(home, "test", "open") ? look(home, key) : CLOSED;
}

int float_key_keep(const char *home, const unsigned char *key) {
    char text[65];
    if (!ready()) return 0;
    for (int i = 0; i < 32; i++) snprintf(text + 2 * i, 3, "%02x", key[i]);
    return put_in(home, "key", text);
}
#endif

/* Makes a key for one purpose out of the one for all. */
void float_key_for(const unsigned char *key, const char *what, unsigned char *out) {
    unsigned n = 32;
    if (!HMAC(EVP_sha256(), key, 32, (const unsigned char *)what, strlen(what), out, &n)) memset(out, 0, 32);
}

/* What is sealed starts with this, then comes a number that is never used twice, and at the end what shows
   that nothing was changed. The name of the file is part of that, so that none can pass for another. */
#define MARK "FLOATSEC1"
enum { HEAD = 9 + 12, TAIL = 16 };

/* `out` has room for 37 bytes more than `in`. */
int float_seal(const unsigned char *key, const unsigned char *number, const char *name, const unsigned char *in, int64_t n, unsigned char *out) {
    int k = 0, ok = 0;
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    if (c && n >= 0 && n < 1 << 30) {
        memcpy(out, MARK, 9);
        memcpy(out + 9, number, 12);
        ok = EVP_EncryptInit_ex(c, EVP_aes_256_gcm(), NULL, key, number) && EVP_EncryptUpdate(c, NULL, &k, (const unsigned char *)name, (int)strlen(name))
            && EVP_EncryptUpdate(c, out + HEAD, &k, in, (int)n) && EVP_EncryptFinal_ex(c, out + HEAD + k, &k) && EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_GET_TAG, TAIL, out + HEAD + n);
    }
    EVP_CIPHER_CTX_free(c);
    ERR_clear_error();
    return ok;
}

/* Answers 1 if all is well, 0 if it was never sealed, and -1 if it doesn't open. */
int float_unseal(const unsigned char *key, const char *name, const unsigned char *in, int64_t n, unsigned char *out) {
    int k = 0, ok = 0;
    if (n < HEAD + TAIL || memcmp(in, MARK, 9)) return 0;
    if (n > 1 << 30) return -1;
    EVP_CIPHER_CTX *c = EVP_CIPHER_CTX_new();
    n -= HEAD + TAIL;
    ok = c && EVP_DecryptInit_ex(c, EVP_aes_256_gcm(), NULL, key, in + 9) && EVP_DecryptUpdate(c, NULL, &k, (const unsigned char *)name, (int)strlen(name))
        && EVP_DecryptUpdate(c, out, &k, in + HEAD, (int)n) && EVP_CIPHER_CTX_ctrl(c, EVP_CTRL_GCM_SET_TAG, TAIL, (void *)(in + HEAD + n)) && EVP_DecryptFinal_ex(c, out + k, &k) > 0;
    EVP_CIPHER_CTX_free(c);
    ERR_clear_error();
    return ok ? 1 : -1;
}

/* --- Passkeys: a key for each account, made here, of which a site only ever sees the public half. */

#include <openssl/core_names.h>
#include <openssl/ec.h>
#include <openssl/x509.h>

/* Makes a P-256 key. `own` has room for 512 bytes and gets the secret half, `open` 64 for the public one.
   Answers how long the secret half is. */
int float_pair(unsigned char *own, unsigned char *open) {
    EVP_PKEY *k = EVP_EC_gen("P-256");
    unsigned char point[65], *p = own;
    size_t n = 0;
    int len = k ? i2d_PrivateKey(k, NULL) : 0;
    if (len <= 0 || len > 512 || !EVP_PKEY_get_octet_string_param(k, OSSL_PKEY_PARAM_PUB_KEY, point, sizeof point, &n) || n != 65 || point[0] != 4) len = 0;
    if (len) { i2d_PrivateKey(k, &p); memcpy(open, point + 1, 64); }
    EVP_PKEY_free(k);
    ERR_clear_error();
    return len;
}

/* Signs with such a key. `out` has room for 80 bytes. */
int float_sign(const unsigned char *own, int64_t nown, const unsigned char *data, int64_t n, unsigned char *out) {
    size_t len = 80;
    EVP_PKEY *k = d2i_AutoPrivateKey(NULL, &own, (long)nown);
    EVP_MD_CTX *c = EVP_MD_CTX_new();
    int ok = k && c && EVP_DigestSignInit(c, NULL, EVP_sha256(), NULL, k) == 1 && EVP_DigestSign(c, out, &len, data, (size_t)n) == 1;
    EVP_MD_CTX_free(c);
    EVP_PKEY_free(k);
    ERR_clear_error();
    return ok ? (int)len : 0;
}

/* Turns a PIN into something that takes long to guess from. `out` has room for 32 bytes. */
int float_slow(const char *pin, const unsigned char *salt, unsigned char *out) {
    return EVP_PBE_scrypt(pin, strlen(pin), salt, 16, 1 << 16, 8, 1, 128ull << 20, out, 32) == 1;
}
