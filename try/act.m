// act <pid of the window's process> <command>...: plays the user, for the trial on a Mac
#import <AppKit/AppKit.h>
#import <ApplicationServices/ApplicationServices.h>
static CGRect frame_of(void) {
    NSArray *l = CFBridgingRelease(CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly, kCGNullWindowID));
    CGRect best = CGRectZero;
    for (NSDictionary *d in l) {
        CGRect r; CGRectMakeWithDictionaryRepresentation((CFDictionaryRef)d[(id)kCGWindowBounds], &r);
        if ([[d[(id)kCGWindowOwnerName] lowercaseString] isEqual:@"float"] && [d[(id)kCGWindowLayer] intValue] == 0 && r.size.height > 100) best = r;
    }
    return best;
}
static void post(CGEventRef e) { CGEventPost(kCGHIDEventTap, e); CFRelease(e); usleep(30000); }
static void mouse(CGEventType t, CGPoint p, int b, int n) { CGEventRef e = CGEventCreateMouseEvent(NULL, t, p, b); CGEventSetFlags(e, 0); CGEventSetIntegerValueField(e, kCGMouseEventClickState, n); post(e); }
int main(int c, char **v) { @autoreleasepool {
    CGRect w = frame_of();
    for (int i = 1; i < c; i++) {
        NSString *a = @(v[i]);
        #define N(k) atof(v[i + k])
        if ([a isEqual:@"win"]) { w = frame_of(); printf("%.0f,%.0f,%.0f,%.0f trusted %d\n", w.origin.x, w.origin.y, w.size.width, w.size.height, AXIsProcessTrusted()); }
        if ([a isEqual:@"click"]) { CGPoint p = { w.origin.x + N(1), w.origin.y + 28 + N(2) }; mouse(kCGEventMouseMoved, p, 0, 0); mouse(kCGEventLeftMouseDown, p, 0, 1); mouse(kCGEventLeftMouseUp, p, 0, 1); i += 2; }
        if ([a isEqual:@"pull"]) { CGPoint p = { w.origin.x + N(1), w.origin.y + N(2) }, q = { p.x + N(3), p.y + N(4) }; mouse(kCGEventMouseMoved, p, 0, 0); mouse(kCGEventLeftMouseDown, p, 0, 1); for (int k = 1; k <= 10; k++) mouse(kCGEventLeftMouseDragged, CGPointMake(p.x + (q.x - p.x) * k / 10, p.y + (q.y - p.y) * k / 10), 0, 1); mouse(kCGEventLeftMouseUp, q, 0, 1); i += 4; }
        if ([a isEqual:@"key"]) { for (int d = 1; d >= 0; d--) { CGEventRef e = CGEventCreateKeyboardEvent(NULL, (CGKeyCode)N(1), d); CGEventSetFlags(e, (CGEventFlags)strtoull(v[i + 2], 0, 0)); post(e); } i += 2; }
        if ([a isEqual:@"type"]) { NSString *s = @(v[++i]); for (NSUInteger k = 0; k < s.length; k++) for (int d = 1; d >= 0; d--) { UniChar u = [s characterAtIndex:k]; CGEventRef e = CGEventCreateKeyboardEvent(NULL, 0, d); CGEventSetFlags(e, 0); CGEventKeyboardSetUnicodeString(e, 1, &u); post(e); } }
        if ([a isEqual:@"scroll"]) { CGEventRef e = CGEventCreateScrollWheelEvent(NULL, kCGScrollEventUnitPixel, 1, (int)N(1)); CGEventSetFlags(e, 0); post(e); i++; }
        if ([a isEqual:@"wait"]) { usleep((useconds_t)(N(1) * 1e6)); i++; }
        if ([a isEqual:@"shot"]) { NSString *f = @(v[++i]); w = frame_of(); system([NSString stringWithFormat:@"screencapture -x -R%.0f,%.0f,%.0f,%.0f %@", w.origin.x - 10, w.origin.y - 30, w.size.width + 20, w.size.height + 50, f].UTF8String); }
        if ([a isEqual:@"all"]) system([NSString stringWithFormat:@"screencapture -x %s", v[++i]].UTF8String);
    }
} return 0; }
