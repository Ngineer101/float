// Where there is no macOS, windows are X11's (ui/x11.blood) and fontconfig knows the fonts.
int float_desk(const char *path, long w, long h) { (void)path; (void)w; (void)h; return 1; }
void float_fonts(void) {}
