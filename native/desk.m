// Float's window on macOS. It is a process of its own that knows nothing of pages: it shows the
// pictures it is sent and says what the mouse and the keys do, both over a socket. The other end is
// ui/desk.blood, which also says what the keys mean.
//
// Every message is eight numbers of four bytes, the last of which says how many bytes follow.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#include <pthread.h>
#include <signal.h>
#include <stdatomic.h>
#include <stdint.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <unistd.h>

enum { SAYS_SIZE = 1, SAYS_MOVE, SAYS_DOWN, SAYS_UP, SAYS_WHEEL, SAYS_KEY, SAYS_KEY_UP, SAYS_PASTE, SAYS_CLOSE, SAYS_NO, SAYS_OPEN };
enum { TOLD_TITLE = 1, TOLD_POINTER, TOLD_SHOW, TOLD_OFFER, TOLD_PASTE };

static int line_ = -1;
static dispatch_queue_t mouth;
static NSWindow *window;
static BOOL ended;

static void say(uint32_t kind, uint32_t held, int32_t x, int32_t y, int32_t a, int32_t b, int32_t c, NSData *more) {
    uint32_t head[8] = { kind, held, (uint32_t)x, (uint32_t)y, (uint32_t)a, (uint32_t)b, (uint32_t)c, (uint32_t)more.length };
    NSMutableData *d = [NSMutableData dataWithBytes:head length:sizeof head];
    if (more) [d appendData:more];
    // Off the main thread: the window stays alive when the other end is busy.
    dispatch_async(mouth, ^{
        const char *p = d.bytes;
        size_t n = d.length;
        while (n) {
            ssize_t w = write(line_, p, n);
            if (w < 0 && errno == EINTR) continue;
            if (w <= 0) return;
            p += w;
            n -= (size_t)w;
        }
    });
}

// What the window shows, which the thread that listens paints into.
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static CGContextRef sheet;
static size_t across, down;
static BOOL waiting;

static CGContextRef make_sheet(size_t w, size_t h) {
    CGColorSpaceRef s = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    CGContextRef c = CGBitmapContextCreate(NULL, w, h, 8, w * 4, s, (CGBitmapInfo)kCGImageAlphaNoneSkipLast);
    CGColorSpaceRelease(s);
    if (c) memset(CGBitmapContextGetData(c), 255, w * h * 4);
    return c;
}

static uint32_t held_of(NSEventModifierFlags f) {
    return (f & NSEventModifierFlagShift ? 1 : 0) | (f & NSEventModifierFlagControl ? 4 : 0) | (f & NSEventModifierFlagOption ? 8 : 0) | (f & NSEventModifierFlagCommand ? 64 : 0);
}

@interface FloatView : NSView <NSTextInputClient> {
    CALayer *picture;
    NSEvent *press;
    NSString *marked;
    NSPoint last;
    @public NSCursor *cursor;
}
- (void)flush;
@end

@implementation FloatView
- (instancetype)initWithFrame:(NSRect)r {
    if ((self = [super initWithFrame:r])) {
        CALayer *back = [CALayer layer];
        back.backgroundColor = CGColorGetConstantColor(kCGColorWhite);
        picture = [[CALayer layer] retain];
        [back addSublayer:picture];
        self.layer = back;
        self.wantsLayer = YES;
        cursor = [[NSCursor arrowCursor] retain];
        [self addTrackingArea:[[[NSTrackingArea alloc] initWithRect:NSZeroRect options:NSTrackingMouseMoved | NSTrackingMouseEnteredAndExited | NSTrackingCursorUpdate | NSTrackingActiveInKeyWindow | NSTrackingInVisibleRect owner:self userInfo:nil] autorelease]];
    }
    return self;
}
- (BOOL)acceptsFirstResponder { return YES; }
- (BOOL)isOpaque { return YES; }
- (BOOL)mouseDownCanMoveWindow { return NO; }
- (void)cursorUpdate:(NSEvent *)e { [cursor set]; }

// Puts the picture on the screen, its upper left corner in the view's.
- (void)flush {
    pthread_mutex_lock(&lock);
    waiting = NO;
    CGImageRef i = sheet ? CGBitmapContextCreateImage(sheet) : NULL;
    size_t w = across, h = down;
    pthread_mutex_unlock(&lock);
    if (!i) return;
    CGFloat k = self.window.backingScaleFactor ?: 1;
    [CATransaction begin];
    [CATransaction setDisableActions:YES];
    picture.contentsScale = k;
    picture.frame = CGRectMake(0, self.bounds.size.height - h / k, w / k, h / k);
    picture.contents = (id)i;
    [CATransaction commit];
    CGImageRelease(i);
}

// Tells the other end how large the window is now, and keeps what it shows until that is painted anew.
- (void)measure {
    CGFloat k = self.window.backingScaleFactor ?: 1;
    size_t w = (size_t)MAX(1, round(self.bounds.size.width * k)), h = (size_t)MAX(1, round(self.bounds.size.height * k));
    pthread_mutex_lock(&lock);
    BOOL new = !sheet || w != across || h != down;
    if (new) {
        CGContextRef c = make_sheet(w, h);
        if (c && sheet) {
            const char *from = CGBitmapContextGetData(sheet);
            char *to = CGBitmapContextGetData(c);
            for (size_t y = 0; y < MIN(h, down); y++) memcpy(to + y * w * 4, from + y * across * 4, MIN(w, across) * 4);
        }
        if (c) {
            if (sheet) CGContextRelease(sheet);
            sheet = c;
            across = w;
            down = h;
        }
    }
    w = across;
    h = down;
    pthread_mutex_unlock(&lock);
    [self flush];
    say(SAYS_SIZE, 0, 0, 0, (int32_t)w, (int32_t)h, (int32_t)round(k * 256), nil);
}
- (void)setFrameSize:(NSSize)s { [super setFrameSize:s]; if (self.window) [self measure]; }
- (void)viewDidChangeBackingProperties { [super viewDidChangeBackingProperties]; if (self.window) [self measure]; }

- (void)mouse:(NSEvent *)e as:(uint32_t)kind a:(int32_t)a b:(int32_t)b {
    CGFloat k = self.window.backingScaleFactor ?: 1;
    NSPoint p = [self convertPoint:e.locationInWindow fromView:nil];
    last = p;
    say(kind, held_of(e.modifierFlags), (int32_t)floor(p.x * k), (int32_t)floor((self.bounds.size.height - p.y) * k), a, b, 0, nil);
}
static int32_t button_of(NSEvent *e) { return e.buttonNumber == 2 ? 1 : e.buttonNumber == 1 ? 2 : (int32_t)e.buttonNumber; }
// With the control key held, the one button is the other one.
static BOOL turned;
- (void)mouseDown:(NSEvent *)e {
    [self.inputContext discardMarkedText];
    [self unmarkText];
    turned = (e.modifierFlags & NSEventModifierFlagControl) != 0;
    [self mouse:e as:SAYS_DOWN a:turned ? 2 : 0 b:0];
}
- (void)mouseUp:(NSEvent *)e { [self mouse:e as:SAYS_UP a:turned ? 2 : 0 b:0]; turned = NO; }
- (void)rightMouseDown:(NSEvent *)e { [self mouse:e as:SAYS_DOWN a:2 b:0]; }
- (void)rightMouseUp:(NSEvent *)e { [self mouse:e as:SAYS_UP a:2 b:0]; }
- (void)otherMouseDown:(NSEvent *)e { if (e.buttonNumber <= 4) [self mouse:e as:SAYS_DOWN a:button_of(e) b:0]; }
- (void)otherMouseUp:(NSEvent *)e { if (e.buttonNumber <= 4) [self mouse:e as:SAYS_UP a:button_of(e) b:0]; }
- (void)mouseMoved:(NSEvent *)e { [self mouse:e as:SAYS_MOVE a:(int32_t)([NSEvent pressedMouseButtons] & 7) b:0]; }
- (void)mouseEntered:(NSEvent *)e { [self mouseMoved:e]; }
- (void)mouseExited:(NSEvent *)e { [self mouseMoved:e]; }
- (void)mouseDragged:(NSEvent *)e { [self mouseMoved:e]; }
- (void)rightMouseDragged:(NSEvent *)e { [self mouseMoved:e]; }
- (void)otherMouseDragged:(NSEvent *)e { [self mouseMoved:e]; }
- (void)scrollWheel:(NSEvent *)e {
    // A wheel counts in lines and a pad in points; both go to the web in sixteenths of a pixel.
    CGFloat k = e.hasPreciseScrollingDeltas ? 16 : 640;
    int32_t dx = (int32_t)round(-e.scrollingDeltaX * k), dy = (int32_t)round(-e.scrollingDeltaY * k);
    // With a pad, sizes would fly by.
    if (e.hasPreciseScrollingDeltas && e.modifierFlags & NSEventModifierFlagCommand) return;
    if (dx || dy) [self mouse:e as:SAYS_WHEEL a:dx b:dy];
}

// A key: where it sits, what it typed, and what it would have without the other keys held.
static void say_key(uint32_t kind, NSEvent *e, NSString *typed) {
    BOOL real = e.type == NSEventTypeKeyDown || e.type == NSEventTypeKeyUp;
    NSMutableData *d = [NSMutableData dataWithData:[typed ?: @"" dataUsingEncoding:NSUTF8StringEncoding]];
    [d appendBytes:"" length:1];
    if (real) [d appendData:[e.charactersIgnoringModifiers ?: @"" dataUsingEncoding:NSUTF8StringEncoding]];
    say(kind, held_of(e.modifierFlags), 0, 0, real ? e.keyCode : 255, real && kind == SAYS_KEY && e.isARepeat, 0, d);
}
- (void)keyDown:(NSEvent *)e {
    [NSCursor setHiddenUntilMouseMoves:YES];
    if (e.modifierFlags & (NSEventModifierFlagCommand | NSEventModifierFlagControl)) { say_key(SAYS_KEY, e, e.characters); return; }
    // Accents and other ways of writing come first.
    press = e;
    [self interpretKeyEvents:@[e]];
    press = nil;
}
- (void)keyUp:(NSEvent *)e { say_key(SAYS_KEY_UP, e, @""); }
- (void)flagsChanged:(NSEvent *)e {
    static const struct { unsigned short code; NSEventModifierFlags flag; } KEYS[] = {
        { 54, NSEventModifierFlagCommand }, { 55, NSEventModifierFlagCommand }, { 56, NSEventModifierFlagShift }, { 60, NSEventModifierFlagShift },
        { 58, NSEventModifierFlagOption }, { 61, NSEventModifierFlagOption }, { 59, NSEventModifierFlagControl }, { 62, NSEventModifierFlagControl },
    };
    for (size_t i = 0; i < sizeof KEYS / sizeof *KEYS; i++) {
        if (KEYS[i].code == e.keyCode) say(e.modifierFlags & KEYS[i].flag ? SAYS_KEY : SAYS_KEY_UP, held_of(e.modifierFlags), 0, 0, e.keyCode, 0, 0, [NSData dataWithBytes:"" length:1]);
    }
}
- (void)insertText:(id)s replacementRange:(NSRange)r {
    [self unmarkText];
    NSString *t = [s isKindOfClass:[NSAttributedString class]] ? [s string] : s;
    if (t.length) say_key(SAYS_KEY, press, t);
}
- (void)doCommandBySelector:(SEL)s { if (press) say_key(SAYS_KEY, press, press.characters); }
- (void)setMarkedText:(id)s selectedRange:(NSRange)a replacementRange:(NSRange)r {
    [marked release];
    marked = [([s isKindOfClass:[NSAttributedString class]] ? [s string] : s) copy];
}
- (void)unmarkText { [marked release]; marked = nil; }
- (BOOL)hasMarkedText { return marked.length > 0; }
- (NSRange)markedRange { return marked.length ? NSMakeRange(0, marked.length) : NSMakeRange(NSNotFound, 0); }
- (NSRange)selectedRange { return NSMakeRange(marked.length, 0); }
- (NSArray<NSAttributedStringKey> *)validAttributesForMarkedText { return @[]; }
- (NSAttributedString *)attributedSubstringForProposedRange:(NSRange)r actualRange:(NSRangePointer)a { return nil; }
- (NSUInteger)characterIndexForPoint:(NSPoint)p { return 0; }
- (NSRect)firstRectForCharacterRange:(NSRange)r actualRange:(NSRangePointer)a {
    return [self.window convertRectToScreen:[self convertRect:NSMakeRect(last.x, last.y - 10, 1, 20) toView:nil]];
}
@end

// Keys that menu items stand for. The other end hears them as if they were pressed.
static const struct { const char *menu, *name, *key; BOOL shift; unsigned short code; } ITEMS[] = {
    { "File", "New Tab", "t", NO, 17 }, { "File", "New Private Window", "n", YES, 45 }, { "File", "Reopen Closed Tab", "t", YES, 17 }, { "File", "Open Address…", "l", NO, 37 }, { "File", "Close Tab", "w", NO, 13 },
    { "Edit", "Undo", "z", NO, 6 }, { "Edit", "Redo", "z", YES, 6 }, { "Edit", "Cut", "x", NO, 7 }, { "Edit", "Copy", "c", NO, 8 }, { "Edit", "Paste", "v", NO, 9 }, { "Edit", "Select All", "a", NO, 0 }, { "Edit", "Find…", "f", NO, 3 },
    { "View", "Reload", "r", NO, 15 }, { "View", "Actual Size", "0", NO, 29 }, { "View", "Zoom In", "+", NO, 24 }, { "View", "Zoom Out", "-", NO, 27 },
    { "History", "Back", "[", NO, 33 }, { "History", "Forward", "]", NO, 30 }, { "History", "Show History", "y", NO, 16 },
};

@interface FloatApp : NSApplication <NSApplicationDelegate, NSWindowDelegate>
@end
@implementation FloatApp
// The system keeps to itself that a key came up while the command key was held.
- (void)sendEvent:(NSEvent *)e {
    if (e.type == NSEventTypeKeyUp && e.modifierFlags & NSEventModifierFlagCommand) [self.keyWindow sendEvent:e]; else [super sendEvent:e];
}
- (void)pressed:(NSMenuItem *)m {
    const NSInteger i = m.tag;
    NSString *k = [NSString stringWithUTF8String:ITEMS[i].key];
    NSMutableData *d = [NSMutableData dataWithBytes:"" length:1];
    [d appendData:[k dataUsingEncoding:NSUTF8StringEncoding]];
    for (uint32_t kind = SAYS_KEY; kind <= SAYS_KEY_UP; kind++) say(kind, 64 | (ITEMS[i].shift ? 1 : 0), 0, 0, ITEMS[i].code, 0, 0, d);
}
- (void)settings:(NSMenuItem *)m { say(SAYS_KEY, 64, 0, 0, 43, 0, 0, [NSData dataWithBytes:"\0," length:2]); say(SAYS_KEY_UP, 64, 0, 0, 43, 0, 0, [NSData dataWithBytes:"\0," length:2]); }
- (BOOL)windowShouldClose:(NSWindow *)w { say(SAYS_CLOSE, 0, 0, 0, 0, 0, 0, nil); return NO; }
// The other end has things to put in order, and ends this process when it has.
- (NSApplicationTerminateReply)applicationShouldTerminate:(NSApplication *)a { say(SAYS_CLOSE, 0, 0, 0, 0, 0, 0, nil); return NSTerminateCancel; }
// Addresses that other programs hand over.
- (void)application:(NSApplication *)a openURLs:(NSArray<NSURL *> *)all {
    for (NSURL *u in all) {
        NSString *s = u.scheme.lowercaseString;
        if ([s isEqual:@"http"] || [s isEqual:@"https"]) say(SAYS_OPEN, 0, 0, 0, 0, 0, 0, [u.absoluteString dataUsingEncoding:NSUTF8StringEncoding]);
    }
}
- (BOOL)applicationSupportsSecureRestorableState:(NSApplication *)a { return YES; }
@end

static NSMenu *add_menu(NSMenu *bar, NSString *name) {
    NSMenuItem *i = [bar addItemWithTitle:name action:nil keyEquivalent:@""];
    NSMenu *m = [[[NSMenu alloc] initWithTitle:name] autorelease];
    i.submenu = m;
    return m;
}

static void make_menus(FloatApp *app) {
    NSMenu *bar = [[[NSMenu alloc] init] autorelease], *m = add_menu(bar, @"Float");
    NSMenuItem *own = [m addItemWithTitle:@"Settings…" action:@selector(settings:) keyEquivalent:@","];
    own.target = app;
    [m addItem:[NSMenuItem separatorItem]];
    [m addItemWithTitle:@"Hide Float" action:@selector(hide:) keyEquivalent:@"h"];
    [m addItemWithTitle:@"Hide Others" action:@selector(hideOtherApplications:) keyEquivalent:@"h"].keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagOption;
    [m addItemWithTitle:@"Show All" action:@selector(unhideAllApplications:) keyEquivalent:@""];
    [m addItem:[NSMenuItem separatorItem]];
    [m addItemWithTitle:@"Quit Float" action:@selector(terminate:) keyEquivalent:@"q"];
    const char *at = "";
    for (size_t i = 0; i < sizeof ITEMS / sizeof *ITEMS; i++) {
        if (strcmp(at, ITEMS[i].menu)) { at = ITEMS[i].menu; m = add_menu(bar, [NSString stringWithUTF8String:at]); }
        NSMenuItem *x = [m addItemWithTitle:[NSString stringWithUTF8String:ITEMS[i].name] action:@selector(pressed:) keyEquivalent:[NSString stringWithUTF8String:ITEMS[i].key]];
        x.keyEquivalentModifierMask = NSEventModifierFlagCommand | (ITEMS[i].shift ? NSEventModifierFlagShift : 0);
        x.target = app;
        x.tag = (NSInteger)i;
    }
    m = add_menu(bar, @"Window");
    [m addItemWithTitle:@"Minimize" action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [m addItemWithTitle:@"Zoom" action:@selector(performZoom:) keyEquivalent:@""];
    [m addItemWithTitle:@"Enter Full Screen" action:@selector(toggleFullScreen:) keyEquivalent:@"f"].keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagControl;
    app.mainMenu = bar;
    app.windowsMenu = m;
}

static BOOL take(void *to, size_t n) {
    char *p = to;
    while (n) {
        ssize_t r = read(line_, p, n);
        if (r < 0 && errno == EINTR) continue;
        if (r <= 0) return NO;
        p += r;
        n -= (size_t)r;
    }
    return YES;
}

static NSCursor *cursor_of(uint32_t i) {
    switch (i) {
        case 1: return [NSCursor pointingHandCursor];
        case 2: return [NSCursor IBeamCursor];
        case 4: return [NSCursor crosshairCursor];
        case 5: return [NSCursor openHandCursor];
        case 6: return [NSCursor resizeLeftRightCursor];
        case 7: return [NSCursor resizeUpDownCursor];
        default: return [NSCursor arrowCursor];
    }
}

static void show(FloatView *view, uint32_t x, uint32_t y, uint32_t w, uint32_t h, const char *px) {
    pthread_mutex_lock(&lock);
    if (sheet && x < across && y < down) {
        char *to = CGBitmapContextGetData(sheet);
        size_t n = MIN(w, across - x), rows = MIN(h, down - y);
        for (size_t i = 0; i < rows; i++) memcpy(to + ((y + i) * across + x) * 4, px + i * w * 4, n * 4);
    }
    BOOL ask = !waiting;
    waiting = YES;
    pthread_mutex_unlock(&lock);
    if (ask) dispatch_async(dispatch_get_main_queue(), ^{ [view flush]; });
}

// Listens to the other end until it hangs up, which ends the program.
static void *listen_(void *arg) {
    FloatView *view = arg;
    uint32_t head[8];
    char *room = NULL;
    size_t size = 0;
    while (take(head, sizeof head)) {
        size_t n = head[7];
        if (n > size) {
            free(room);
            room = malloc(n);
            size = n;
            if (!room) break;
        }
        if (n && !take(room, n)) break;
        @autoreleasepool {
            NSString *text = head[0] == TOLD_TITLE || head[0] == TOLD_OFFER ? [[[NSString alloc] initWithBytes:room length:n encoding:NSUTF8StringEncoding] autorelease] : nil;
            uint32_t a = head[4];
            switch (head[0]) {
                case TOLD_TITLE: if (text) dispatch_async(dispatch_get_main_queue(), ^{ window.title = text; }); break;
                case TOLD_POINTER:
                    dispatch_async(dispatch_get_main_queue(), ^{
                        [view->cursor release];
                        view->cursor = [cursor_of(a) retain];
                        NSPoint p = [view convertPoint:window.mouseLocationOutsideOfEventStream fromView:nil];
                        if (window.isKeyWindow && NSPointInRect(p, view.bounds)) [view->cursor set];
                    });
                    break;
                case TOLD_SHOW: if ((uint64_t)head[4] * head[5] * 4 == n) show(view, head[2], head[3], head[4], head[5], room); break;
                case TOLD_OFFER:
                    if (text) dispatch_async(dispatch_get_main_queue(), ^{
                        [[NSPasteboard generalPasteboard] clearContents];
                        [[NSPasteboard generalPasteboard] setString:text forType:NSPasteboardTypeString];
                    });
                    break;
                case TOLD_PASTE:
                    dispatch_async(dispatch_get_main_queue(), ^{
                        NSString *s = [[NSPasteboard generalPasteboard] stringForType:NSPasteboardTypeString];
                        if (s) say(SAYS_PASTE, 0, 0, 0, 0, 0, 0, [s dataUsingEncoding:NSUTF8StringEncoding]);
                    });
                    break;
            }
        }
    }
    dispatch_async(dispatch_get_main_queue(), ^{
        ended = YES;
        [NSApp stop:nil];
        // It only stops after an event.
        [NSApp postEvent:[NSEvent otherEventWithType:NSEventTypeApplicationDefined location:NSZeroPoint modifierFlags:0 timestamp:0 windowNumber:0 context:nil subtype:0 data1:0 data2:0] atStart:YES];
    });
    return NULL;
}

int float_desk(const char *path, long w, long h) {
    struct sockaddr_un at = { .sun_family = AF_UNIX };
    if (strlen(path) >= sizeof at.sun_path) return 1;
    strcpy(at.sun_path, path);
    signal(SIGPIPE, SIG_IGN);
    line_ = socket(AF_UNIX, SOCK_STREAM, 0);
    int room = 4 << 20;
    setsockopt(line_, SOL_SOCKET, SO_RCVBUF, &room, sizeof room);
    if (connect(line_, (struct sockaddr *)&at, sizeof at)) return 1;
    @autoreleasepool {
        mouth = dispatch_queue_create("float.desk", DISPATCH_QUEUE_SERIAL);
        CFDictionaryRef who = CGSessionCopyCurrentDictionary();
        if (!who) {
            say(SAYS_NO, 0, 0, 0, 0, 0, 0, [@"nobody is logged in at this Mac's screen" dataUsingEncoding:NSUTF8StringEncoding]);
            dispatch_sync(mouth, ^{});
            return 1;
        }
        CFRelease(who);
        // Keys that are held repeat, as they do in other browsers.
        [[NSUserDefaults standardUserDefaults] registerDefaults:@{ @"ApplePressAndHoldEnabled": @NO }];
        FloatApp *app = (FloatApp *)[FloatApp sharedApplication];
        app.delegate = app;
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        [NSWindow setAllowsAutomaticWindowTabbing:NO];
        make_menus(app);
        app.applicationIconImage = [NSImage imageWithSize:NSMakeSize(512, 512) flipped:NO drawingHandler:^BOOL(NSRect r) {
            NSBezierPath *tile = [NSBezierPath bezierPathWithRoundedRect:NSMakeRect(50, 50, 412, 412) xRadius:92 yRadius:92];
            [[[[NSGradient alloc] initWithStartingColor:[NSColor colorWithSRGBRed:0.45 green:0.75 blue:1 alpha:1] endingColor:[NSColor colorWithSRGBRed:0.11 green:0.31 blue:0.85 alpha:1]] autorelease] drawInBezierPath:tile angle:-90];
            [tile addClip];
            [[NSColor whiteColor] setFill];
            [[NSBezierPath bezierPathWithOvalInRect:NSMakeRect(186, 226, 140, 140)] fill];
            NSBezierPath *sea = [NSBezierPath bezierPath];
            [sea moveToPoint:NSMakePoint(50, 230)];
            [sea curveToPoint:NSMakePoint(256, 230) controlPoint1:NSMakePoint(120, 280) controlPoint2:NSMakePoint(190, 180)];
            [sea curveToPoint:NSMakePoint(462, 230) controlPoint1:NSMakePoint(322, 280) controlPoint2:NSMakePoint(392, 180)];
            [sea lineToPoint:NSMakePoint(462, 50)];
            [sea lineToPoint:NSMakePoint(50, 50)];
            [sea closePath];
            [[NSColor colorWithSRGBRed:0.07 green:0.2 blue:0.6 alpha:0.85] setFill];
            [sea fill];
            return YES;
        }];
        NSRect r = NSMakeRect(0, 0, w, h);
        window = [[NSWindow alloc] initWithContentRect:r styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable backing:NSBackingStoreBuffered defer:NO];
        window.releasedWhenClosed = NO;
        window.collectionBehavior = NSWindowCollectionBehaviorFullScreenPrimary;
        window.contentMinSize = NSMakeSize(320, 200);
        window.title = @"Float";
        window.delegate = app;
        FloatView *view = [[FloatView alloc] initWithFrame:r];
        window.contentView = view;
        [window makeFirstResponder:view];
        [window center];
        [view measure];
        pthread_t t;
        if (pthread_create(&t, NULL, listen_, view)) return 1;
        [window makeKeyAndOrderFront:nil];
        [app activateIgnoringOtherApps:YES];
        while (!ended) [app run];
    }
    return 0;
}
