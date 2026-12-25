// The fonts a Mac has, told the way paint/shelf.blood wants to hear of them: as fontconfig would.
#include <CoreText/CoreText.h>
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>

typedef struct { const uint8_t *b; size_t n; } Data;

static uint32_t at32(Data d, size_t i) { return i + 4 <= d.n ? (uint32_t)d.b[i] << 24 | d.b[i + 1] << 16 | d.b[i + 2] << 8 | d.b[i + 3] : 0; }
static uint32_t at16(Data d, size_t i) { return i + 2 <= d.n ? (uint32_t)d.b[i] << 8 | d.b[i + 1] : 0; }

// Where one of a font's tables is, or 0.
static size_t table(Data d, size_t font, const char *tag) {
    uint32_t count = at16(d, font + 4);
    for (uint32_t i = 0; i < count; i++) {
        size_t r = font + 12 + 16 * (size_t)i;
        if (r + 16 <= d.n && !memcmp(d.b + r, tag, 4)) return at32(d, r + 8);
    }
    return 0;
}

// Whether the font is called that in its table of names.
static int is_called(Data d, size_t font, const char *name) {
    size_t t = table(d, font, "name"), len = strlen(name);
    if (!t) return 0;
    uint32_t count = at16(d, t + 2);
    size_t text = t + at16(d, t + 4);
    for (uint32_t i = 0; i < count; i++) {
        size_t r = t + 6 + 12 * (size_t)i, n = at16(d, r + 8), from = text + at16(d, r + 10);
        if (at16(d, r + 6) != 6 || from + n > d.n) continue;
        size_t step = at16(d, r) == 1 ? 1 : 2;
        if (n != len * step) continue;
        size_t k = 0;
        while (k < len && d.b[from + k * step + step - 1] == (uint8_t)name[k]) k++;
        if (k == len) return 1;
    }
    return 0;
}

// Which font of its file it is; -1 when Float can't draw it.
static int place(const char *path, const char *name) {
    int fd = open(path, O_RDONLY | O_CLOEXEC), out = -1;
    struct stat s;
    if (fd < 0) return -1;
    if (!fstat(fd, &s) && s.st_size > 12) {
        void *m = mmap(NULL, (size_t)s.st_size, PROT_READ, MAP_PRIVATE, fd, 0);
        if (m != MAP_FAILED) {
            Data d = { m, (size_t)s.st_size };
            int many = !memcmp(m, "ttcf", 4);
            uint32_t count = many ? at32(d, 8) : 1;
            for (uint32_t i = 0; i < count && i < 256 && out < 0; i++) {
                size_t font = many ? at32(d, 12 + 4 * (size_t)i) : 0;
                if (many && !is_called(d, font, name)) continue;
                if (table(d, font, "glyf") || table(d, font, "CFF ") || table(d, font, "sbix")) out = (int)i;
                else break;
            }
            munmap(m, (size_t)s.st_size);
        }
    }
    close(fd);
    return out;
}

static int text_of(CTFontDescriptorRef f, CFStringRef key, char *to, size_t n) {
    CFStringRef s = CTFontDescriptorCopyAttribute(f, key);
    int fine = s && CFGetTypeID(s) == CFStringGetTypeID() && CFStringGetCString(s, to, (CFIndex)n, kCFStringEncodingUTF8);
    if (s) CFRelease(s);
    for (char *p = to; fine && *p; p++) if (*p == '|' || *p == '\n') *p = ' ';
    return fine;
}

static int path_of(CTFontDescriptorRef f, char *to, size_t n) {
    CFURLRef u = CTFontDescriptorCopyAttribute(f, kCTFontURLAttribute);
    int fine = u && CFURLGetFileSystemRepresentation(u, true, (UInt8 *)to, (CFIndex)n) && !strpbrk(to, "|\n");
    if (u) CFRelease(u);
    return fine;
}

static double number(CFDictionaryRef d, CFStringRef key) {
    CFNumberRef v = d ? CFDictionaryGetValue(d, key) : NULL;
    double x = 0;
    if (v && CFGetTypeID(v) == CFNumberGetTypeID()) CFNumberGetValue(v, kCFNumberDoubleType, &x);
    return x;
}

// Steps from one scale to another, straight in between.
static double along(const double (*s)[2], int n, double v) {
    if (v <= s[0][0]) return s[0][1];
    for (int i = 1; i < n; i++) if (v <= s[i][0]) return s[i - 1][1] + (s[i][1] - s[i - 1][1]) * (v - s[i - 1][0]) / (s[i][0] - s[i - 1][0]);
    return s[n - 1][1];
}
// Core Text's weights, and those of CSS, as fontconfig counts them.
static const double OWN[][2] = { { -0.8, 0 }, { -0.6, 40 }, { -0.4, 50 }, { 0, 80 }, { 0.23, 100 }, { 0.3, 180 }, { 0.4, 200 }, { 0.56, 205 }, { 0.62, 210 } };
static const double CSS[][2] = { { 100, 0 }, { 200, 40 }, { 300, 50 }, { 400, 80 }, { 500, 100 }, { 600, 180 }, { 700, 200 }, { 800, 205 }, { 900, 210 } };

static void characters(CTFontDescriptorRef f) {
    CFCharacterSetRef s = CTFontDescriptorCopyAttribute(f, kCTFontCharacterSetAttribute);
    CFDataRef d = s ? CFCharacterSetCreateBitmapRepresentation(NULL, s) : NULL;
    if (d) {
        const uint8_t *b = CFDataGetBytePtr(d);
        CFIndex n = CFDataGetLength(d), at = 0;
        uint32_t plane = 0;
        while (at + 8192 <= n) {
            for (uint32_t c = 0; c < 65536;) {
                if (!(b[at + (c >> 3)] >> (c & 7) & 1)) { c++; continue; }
                uint32_t from = c;
                while (c < 65536 && b[at + (c >> 3)] >> (c & 7) & 1) c++;
                printf("%x-%x ", plane << 16 | from, plane << 16 | (c - 1));
            }
            at += 8192;
            if (at >= n) break;
            plane = b[at++];
        }
        CFRelease(d);
    }
    if (s) CFRelease(s);
}

static void line(CTFontDescriptorRef f, const char *family, int whole) {
    char path[1024], own[512], full[512], names[512];
    if (!path_of(f, path, sizeof path) || !text_of(f, kCTFontNameAttribute, own, sizeof own)) return;
    if (!family) { if (!text_of(f, kCTFontFamilyNameAttribute, names, sizeof names)) return; family = names; }
    if (!text_of(f, kCTFontDisplayNameAttribute, full, sizeof full)) full[0] = 0;
    int i = place(path, own);
    if (i < 0) return;
    CFDictionaryRef t = CTFontDescriptorCopyAttribute(f, kCTFontTraitsAttribute);
    /* It is a number without a sign, and a large one. */
    uint32_t kind = (uint32_t)(int64_t)number(t, kCTFontSymbolicTrait);
    printf("%s|%d|", path, i);
    CTFontRef made = CTFontCreateWithFontDescriptor(f, 16, NULL);
    CFArrayRef axes = made ? CTFontCopyVariationAxes(made) : NULL;
    int varies = 0;
    for (CFIndex k = 0; axes && k < CFArrayGetCount(axes); k++) {
        CFDictionaryRef a = CFArrayGetValueAtIndex(axes, k);
        if ((uint32_t)number(a, kCTFontVariationAxisIdentifierKey) != 0x77676874) continue;
        varies = 1;
        printf("[%g %g]", along(CSS, 9, number(a, kCTFontVariationAxisMinimumValueKey)), along(CSS, 9, number(a, kCTFontVariationAxisMaximumValueKey)));
    }
    if (!varies) printf("%g", along(OWN, 9, number(t, kCTFontWeightTrait)));
    printf("|%d|%s|%s|%s|", kind & kCTFontItalicTrait ? 100 : 0, family, full, own);
    if (whole) characters(f);
    putchar('\n');
    if (axes) CFRelease(axes);
    if (made) CFRelease(made);
    if (t) CFRelease(t);
}

static void order(CTFontDescriptorRef f) {
    char path[1024], own[512];
    if (!path_of(f, path, sizeof path) || !text_of(f, kCTFontNameAttribute, own, sizeof own)) return;
    int i = place(path, own);
    if (i >= 0) printf("%s|%d\n", path, i);
}

static int is_in(CFArrayRef all, CTFontDescriptorRef f) {
    char own[512], other[512];
    if (!text_of(f, kCTFontNameAttribute, own, sizeof own)) return 0;
    for (CFIndex i = 0; all && i < CFArrayGetCount(all); i++) if (text_of(CFArrayGetValueAtIndex(all, i), kCTFontNameAttribute, other, sizeof other) && !strcmp(own, other)) return 1;
    return 0;
}

void float_fonts(void) {
    // What the system itself writes in, and whom it asks for characters that lacks.
    CTFontRef ui = CTFontCreateUIFontForLanguage(kCTFontUIFontSystem, 16, NULL);
    CTFontDescriptorRef face = ui ? CTFontCopyFontDescriptor(ui) : NULL;
    CFMutableArrayRef spare = CFArrayCreateMutable(NULL, 0, &kCFTypeArrayCallBacks);
    CTFontRef plain = CTFontCreateWithName(CFSTR("Helvetica"), 16, NULL);
    CFArrayRef languages = CFLocaleCopyPreferredLanguages(), others = plain ? CTFontCopyDefaultCascadeListForLanguages(plain, languages) : NULL;
    for (CFIndex i = 0; others && i < CFArrayGetCount(others); i++) CFArrayAppendValue(spare, CFArrayGetValueAtIndex(others, i));
    CFStringRef more[] = { CFSTR("AppleSymbols"), CFSTR("ZapfDingbatsITC"), CFSTR("ArialUnicodeMS"), CFSTR("AppleColorEmoji") };
    for (size_t i = 0; i < sizeof more / sizeof *more; i++) {
        CTFontDescriptorRef d = CTFontDescriptorCreateWithNameAndSize(more[i], 16);
        if (!is_in(spare, d)) CFArrayAppendValue(spare, d);
        CFRelease(d);
    }
    puts("L");
    if (face) line(face, "Mac UI", 1);
    CTFontCollectionRef c = CTFontCollectionCreateFromAvailableFonts(NULL);
    CFArrayRef all = CTFontCollectionCreateMatchingFontDescriptors(c);
    for (CFIndex i = 0; i < CFArrayGetCount(spare); i++) line(CFArrayGetValueAtIndex(spare, i), NULL, 1);
    for (CFIndex i = 0; all && i < CFArrayGetCount(all); i++) { CTFontDescriptorRef f = CFArrayGetValueAtIndex(all, i); if (!is_in(spare, f)) line(f, NULL, 0); }
    puts("O");
    if (face) order(face);
    for (CFIndex i = 0; i < CFArrayGetCount(spare); i++) order(CFArrayGetValueAtIndex(spare, i));
    puts("M\nMenlo\nS\nTimes New Roman");
    fflush(stdout);
}
