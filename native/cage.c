/* What Float asks of the system to shut its own processes in: seccomp and Landlock on Linux,
   Seatbelt on macOS. The two that lock write what went wrong into `out`, which holds 512
   bytes, or nothing when all went well. */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <stddef.h>
#include <stdint.h>
#include <errno.h>
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/file.h>
#include <sys/resource.h>
#include <sys/stat.h>
#include <unistd.h>

static void most(int what, rlim_t n) {
    struct rlimit r;
    if (getrlimit(what, &r)) return;
    if (r.rlim_max != RLIM_INFINITY && n > r.rlim_max) n = r.rlim_max;
    r.rlim_cur = n;
    setrlimit(what, &r);
}

/* Room for pages whose elements stand deep inside each other, for the processes started from here. */
void float_make_room(void) { most(RLIMIT_STACK, 256u << 20); }

void float_write_privately(void) { umask(077); }

int float_close_folder(const char *path) { return chmod(path, 0700); }

/* --- A new version of Float takes the place of the old one. Every window keeps a hold on the program it
   was started from, and nobody replaces one that others hold: a window can only talk to tabs of its
   own version. */

static int held = -1;

/* Holds on to the program, `alone` or along with others. Answers 0 if that can't be, and -1 if the
   program has been replaced meanwhile. */
int float_hold(const char *program, int alone) {
    struct stat a, b;
    if (held < 0) held = open(program, O_RDONLY | O_CLOEXEC);
    if (held < 0) return 0;
    while (flock(held, alone ? LOCK_EX | LOCK_NB : LOCK_SH)) if (errno != EINTR) return 0;
    if (fstat(held, &a) || stat(program, &b)) return 0;
    if (a.st_ino != b.st_ino || a.st_dev != b.st_dev) { close(held); held = -1; return -1; }
    return 1;
}

/* Writes a program down, with the rights of the one that is held. */
int float_put(const char *path, const unsigned char *b, int64_t n) {
    struct stat s;
    if (held < 0 || fstat(held, &s) || s.st_uid != geteuid()) return 0;
    unlink(path);
    int fd = open(path, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0700);
    if (fd < 0) return 0;
    while (n > 0) {
        ssize_t k = write(fd, b, (size_t)n);
        if (k < 0 && errno == EINTR) continue;
        if (k <= 0) break;
        b += k;
        n -= k;
    }
    int ok = n == 0 && !fchmod(fd, s.st_mode & 0755) && !fsync(fd);
    if (close(fd)) ok = 0;
    if (!ok) unlink(path);
    return ok;
}

/* Goes on as another program. Each argument ends with a zero. Comes back only if that failed. */
void float_become(const char *program, const char *args, int64_t n) {
    char *argv[64] = { (char *)program };
    int k = 1;
    for (const char *p = args; p < args + n && k < 63; p += strlen(p) + 1) argv[k++] = (char *)p;
    execv(program, argv);
}

/* What the programs for this kind of machine are called. */
void float_kind(char *out) {
#if defined(__APPLE__)
    const char *os = "macos";
#else
    const char *os = "linux";
#endif
#if defined(__aarch64__)
    snprintf(out, 32, "%s-arm64", os);
#else
    snprintf(out, 32, "%s-x86_64", os);
#endif
}

#ifdef __linux__

#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/landlock.h>
#include <linux/seccomp.h>
#include <link.h>
#include <signal.h>
#include <sys/prctl.h>
#include <sys/syscall.h>

#ifndef LANDLOCK_ACCESS_FS_REFER
#define LANDLOCK_ACCESS_FS_REFER (1ULL << 13)
#endif
#ifndef LANDLOCK_ACCESS_FS_TRUNCATE
#define LANDLOCK_ACCESS_FS_TRUNCATE (1ULL << 14)
#endif
#define FS_IOCTL_DEV (1ULL << 15)
#define NET_BIND 1ULL
#define NET_CONNECT 2ULL
#define SCOPE_SOCKETS 1ULL
#define SCOPE_SIGNALS 2ULL

/* As the newest kernels have it; older ones are told the size they know. */
struct rules { uint64_t fs, net, scoped; };

void float_die_with_parent(void) { prctl(PR_SET_PDEATHSIG, SIGKILL, 0, 0, 0); }

void float_hide_memory(void) { prctl(PR_SET_DUMPABLE, 0, 0, 0, 0); }

static int landlock_abi(void) { return (int)syscall(SYS_landlock_create_ruleset, NULL, 0, LANDLOCK_CREATE_RULESET_VERSION); }

static uint64_t fs_known(int abi) {
    uint64_t all = (1ULL << 13) - 1;
    if (abi >= 2) all |= LANDLOCK_ACCESS_FS_REFER;
    if (abi >= 3) all |= LANDLOCK_ACCESS_FS_TRUNCATE;
    if (abi >= 5) all |= FS_IOCTL_DEV;
    return all;
}

static int fence(int abi, uint64_t net, uint64_t scoped) {
    struct rules r = { fs_known(abi), abi >= 4 ? net : 0, abi >= 6 ? scoped : 0 };
    return (int)syscall(SYS_landlock_create_ruleset, &r, abi >= 6 ? 24 : abi >= 4 ? 16 : 8, 0);
}

static void let(int set, int abi, const char *path, uint64_t what) {
    if (!path || !*path) return;
    struct landlock_path_beneath_attr a = { .allowed_access = what & fs_known(abi) };
    struct stat s;
    a.parent_fd = open(path, O_PATH | O_CLOEXEC);
    if (a.parent_fd < 0) return;
    /* Only some rights make sense for what isn't a folder; the kernel refuses the others. */
    if (!fstat(a.parent_fd, &s) && !S_ISDIR(s.st_mode))
        a.allowed_access &= LANDLOCK_ACCESS_FS_EXECUTE | LANDLOCK_ACCESS_FS_READ_FILE | LANDLOCK_ACCESS_FS_WRITE_FILE | (abi >= 3 ? LANDLOCK_ACCESS_FS_TRUNCATE : 0);
    syscall(SYS_landlock_add_rule, set, LANDLOCK_RULE_PATH_BENEATH, &a, 0);
    close(a.parent_fd);
}

#define ALLOW BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW)
#define REFUSE BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ERRNO | EPERM)
#define LOAD(what) BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, what))
#if defined(__x86_64__)
#define ARCH AUDIT_ARCH_X86_64
#elif defined(__aarch64__)
#define ARCH AUDIT_ARCH_AARCH64
#else
#error "no sandbox for this kind of processor yet"
#endif

static const int page_calls[] = {
    SYS_read, SYS_write, SYS_close, SYS_fstat, SYS_munmap, SYS_brk, SYS_mremap, SYS_madvise,
    SYS_rt_sigaction, SYS_rt_sigprocmask, SYS_rt_sigreturn, SYS_sigaltstack, SYS_sched_yield, SYS_nanosleep,
    SYS_clock_gettime, SYS_clock_getres, SYS_clock_nanosleep, SYS_gettimeofday, SYS_futex, SYS_getrandom,
    SYS_sendto, SYS_recvfrom, SYS_sendmsg, SYS_recvmsg, SYS_exit, SYS_exit_group,
    SYS_epoll_ctl, SYS_epoll_pwait, SYS_epoll_pwait2, SYS_ppoll,
#ifdef SYS_epoll_wait
    SYS_epoll_wait,
#endif
#ifdef SYS_poll
    SYS_poll,
#endif
};

/* Calls that nothing in Float makes and that are the usual ways to break a kernel or another program. */
static const int never_calls[] = {
    SYS_ptrace, SYS_process_vm_readv, SYS_process_vm_writev, SYS_bpf, SYS_perf_event_open, SYS_userfaultfd,
    SYS_keyctl, SYS_add_key, SYS_request_key, SYS_mount, SYS_umount2, SYS_pivot_root, SYS_chroot, SYS_setns, SYS_unshare,
    SYS_init_module, SYS_finit_module, SYS_delete_module, SYS_kexec_load, SYS_reboot, SYS_swapon, SYS_swapoff,
    SYS_io_uring_setup, SYS_io_uring_enter, SYS_io_uring_register, SYS_open_by_handle_at, SYS_name_to_handle_at,
    SYS_personality, SYS_acct, SYS_quotactl, SYS_settimeofday, SYS_clock_settime, SYS_adjtimex, SYS_syslog, SYS_move_pages, SYS_kcmp,
    SYS_pidfd_getfd, SYS_process_madvise,
};

static int filter(struct sock_filter *f, int n) {
    struct sock_fprog p = { (unsigned short)n, f };
    /* All threads get it, those that are running already too. */
    if (syscall(SYS_seccomp, SECCOMP_SET_MODE_FILTER, SECCOMP_FILTER_FLAG_TSYNC, &p) == 0) return 0;
    return -1;
}

static int only_these(void) {
    struct sock_filter f[256];
    int n = 0;
    f[n++] = (struct sock_filter)LOAD(arch);
    f[n++] = (struct sock_filter)BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, ARCH, 1, 0);
    f[n++] = (struct sock_filter)BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS);
    f[n++] = (struct sock_filter)LOAD(nr);
    const int maps[] = { SYS_mmap, SYS_mprotect };
    for (int i = 0; i < 2; i++) {
        /* Memory yes, but none of it runnable. */
        f[n++] = (struct sock_filter)BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, maps[i], 0, 4);
        f[n++] = (struct sock_filter)LOAD(args[2]);
        f[n++] = (struct sock_filter)BPF_JUMP(BPF_JMP | BPF_JSET | BPF_K, 4, 1, 0);
        f[n++] = (struct sock_filter)ALLOW;
        f[n++] = (struct sock_filter)REFUSE;
    }
    for (size_t i = 0; i < sizeof page_calls / sizeof *page_calls; i++) {
        f[n++] = (struct sock_filter)BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, page_calls[i], 0, 1);
        f[n++] = (struct sock_filter)ALLOW;
    }
    f[n++] = (struct sock_filter)REFUSE;
    return filter(f, n);
}

static int all_but_these(void) {
    struct sock_filter f[256];
    int n = 0;
    f[n++] = (struct sock_filter)LOAD(arch);
    f[n++] = (struct sock_filter)BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, ARCH, 1, 0);
    f[n++] = (struct sock_filter)BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS);
    f[n++] = (struct sock_filter)LOAD(nr);
#if defined(__x86_64__)
    /* The second set of numbers for the same calls. */
    f[n++] = (struct sock_filter)BPF_JUMP(BPF_JMP | BPF_JGE | BPF_K, 0x40000000, 0, 1);
    f[n++] = (struct sock_filter)REFUSE;
#endif
    for (size_t i = 0; i < sizeof never_calls / sizeof *never_calls; i++) {
        f[n++] = (struct sock_filter)BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, never_calls[i], 0, 1);
        f[n++] = (struct sock_filter)REFUSE;
    }
    f[n++] = (struct sock_filter)ALLOW;
    return filter(f, n);
}

static const char *page(void) {
    float_die_with_parent();
    float_hide_memory();
    most(RLIMIT_AS, (rlim_t)4 << 30);
    if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0)) return "the system can't promise to give it no more rights";
    /* No file, no port, no other program's sockets or signals. Kernels before 5.13 can't do this;
       the filter below refuses the same by other means. */
    int abi = landlock_abi();
    if (abi > 0) {
        int set = fence(abi, NET_BIND | NET_CONNECT, SCOPE_SOCKETS | SCOPE_SIGNALS);
        if (set < 0 || syscall(SYS_landlock_restrict_self, set, 0)) return "the system refuses the fence";
        close(set);
    }
    if (only_these()) return "the system refuses the filter";
    return "";
}

/* The loader this program was started with: starting it again takes that as well. */
static int loader(struct dl_phdr_info *me, size_t size, void *out) {
    (void)size;
    for (int i = 0; i < me->dlpi_phnum; i++)
        if (me->dlpi_phdr[i].p_type == PT_INTERP) *(const char **)out = (const char *)(me->dlpi_addr + me->dlpi_phdr[i].p_vaddr);
    return 1; /* The program itself comes first; the libraries don't matter. */
}

/* Whether this is the only thread: the fence goes around one thread and those it starts. */
static int alone(void) {
    char text[4096];
    int fd = open("/proc/self/status", O_RDONLY | O_CLOEXEC);
    if (fd < 0) return 0;
    ssize_t n = read(fd, text, sizeof text - 1);
    close(fd);
    text[n > 0 ? n : 0] = 0;
    char *at = strstr(text, "\nThreads:");
    return at && atoi(at + 9) == 1;
}

/* `own` may be written, a line for each folder; `seen` may be read. */
static const char *keeper(const char *own, const char *seen, const char *program) {
    if (!alone()) return "something runs already that the fence would miss";
    if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0)) return "the system can't promise to give it no more rights";
    const uint64_t rd = LANDLOCK_ACCESS_FS_READ_FILE | LANDLOCK_ACCESS_FS_READ_DIR, run = rd | LANDLOCK_ACCESS_FS_EXECUTE;
    const uint64_t rw = rd | LANDLOCK_ACCESS_FS_WRITE_FILE | LANDLOCK_ACCESS_FS_TRUNCATE | LANDLOCK_ACCESS_FS_MAKE_REG | LANDLOCK_ACCESS_FS_MAKE_DIR
                      | LANDLOCK_ACCESS_FS_MAKE_SOCK | LANDLOCK_ACCESS_FS_REMOVE_FILE | LANDLOCK_ACCESS_FS_REMOVE_DIR | LANDLOCK_ACCESS_FS_REFER;
    int abi = landlock_abi();
    if (abi > 0) {
        int set = fence(abi, NET_BIND, 0);
        if (set < 0) return "the system refuses the fence";
        const char *system[] = { "/usr", "/lib", "/lib64", "/lib32", "/bin", "/nix/store", "/gnu/store", "/opt", 0 };
        for (int i = 0; system[i]; i++) let(set, abi, system[i], rd);
        /* Certificates, names, time zones. What only root may read there stays shut anyway. */
        const char *facts[] = { "/etc", "/run/systemd/resolve", "/run/resolvconf", "/run/NetworkManager", "/var/lib/ca-certificates", "/proc/self", "/sys/fs/cgroup", "/sys/devices/system/cpu", "/dev/urandom", 0 };
        for (int i = 0; facts[i]; i++) let(set, abi, facts[i], rd);
        let(set, abi, "/dev/null", rd | LANDLOCK_ACCESS_FS_WRITE_FILE);
        const char *ld = 0;
        dl_iterate_phdr(loader, &ld);
        let(set, abi, ld, run);
        let(set, abi, program, run);
        for (int k = 0; k < 2; k++) {
            char *all = strdup(k ? seen : own), *at = all;
            for (char *p; all && (p = strsep(&at, "\n"));) let(set, abi, p, k ? rd : rw);
            free(all);
        }
        if (syscall(SYS_landlock_restrict_self, set, 0)) return "the system refuses the fence";
        close(set);
    }
    if (all_but_these()) return "the system refuses the filter";
    return "";
}

/* Tells how far the kernel can help: 0 for not at all, else the version of its fence. */
int float_fence(void) { int abi = landlock_abi(); return abi > 0 ? abi : 0; }

#elif defined(__APPLE__)

#include <sys/ptrace.h>

static char why[512];

/* Declared by hand: the header marks it as deprecated, but nothing has replaced it for programs
   that aren't bundles, and other browsers use it as well. */
int sandbox_init_with_parameters(const char *profile, uint64_t flags, const char *const parameters[], char **error);

/* The keeper's end of the socket closes with it, and that ends a page. */
void float_die_with_parent(void) {}

void float_hide_memory(void) {
    most(RLIMIT_CORE, 0);
    ptrace(PT_DENY_ATTACH, 0, 0, 0);
}

static const char *seat(const char *profile, const char *const parameters[]) {
    char *error = 0;
    if (sandbox_init_with_parameters(profile, 0, parameters, &error)) {
        snprintf(why, sizeof why, "%s", error ? error : "the system refuses the sandbox");
        return why;
    }
    return "";
}

static const char *page(void) {
    float_hide_memory();
    const char *const none[] = { 0 };
    return seat("(version 1)\n(deny default)\n(allow sysctl-read)\n", none);
}

static const char *keeper(const char *own, const char *seen, const char *program) {
    /* Paths are given as parameters, so that no name can be read as a rule. */
    static char profile[8192];
    const char *params[80];
    static char names[32][8], paths[32][1024];
    int n = 0, at = 0;
    size_t len = (size_t)snprintf(profile, sizeof profile,
        "(version 1)\n(deny default)\n(allow sysctl-read)\n(allow signal (target children))\n(allow process-fork)\n"
        "(allow process-info* (target same-sandbox))\n(allow file-read-metadata)\n(allow file-map-executable)\n"
        "(allow file-read* (subpath \"/System\") (subpath \"/usr\") (subpath \"/Library\") (subpath \"/opt\") (subpath \"/private/etc\") (subpath \"/private/var/db\") (literal \"/dev/urandom\") (literal \"/dev/random\") (literal \"/\"))\n"
        "(allow file-read* file-write* (literal \"/dev/null\"))\n(allow system-socket)\n(allow network-outbound)\n(allow network-inbound (local unix))\n(allow network-bind (local unix))\n"
        "(allow mach-lookup (global-name \"com.apple.SystemConfiguration.configd\") (global-name \"com.apple.trustd.agent\") (global-name \"com.apple.trustd\") (global-name \"com.apple.SecurityServer\") (global-name \"com.apple.dnssd.service\") (global-name \"com.apple.system.opendirectoryd.libinfo\") (global-name \"com.apple.system.notification_center\") (global-name \"com.apple.logd\"))\n"
        "(allow ipc-posix-shm-read-data (ipc-posix-name \"apple.shm.notification_center\"))\n");
    for (int k = 0; k < 3; k++) {
        char *all = strdup(k == 0 ? own : k == 1 ? seen : program), *rest = all;
        for (char *p; all && (p = strsep(&rest, "\n"));) {
            if (!*p || n >= 32) continue;
            char real[1024];
            snprintf(paths[n], sizeof paths[n], "%s", realpath(p, real) ? real : p);
            snprintf(names[n], sizeof names[n], "P%d", n);
            params[at++] = names[n];
            params[at++] = paths[n];
            len += (size_t)snprintf(profile + len, sizeof profile - len, k == 0 ? "(allow file-read* file-write* (subpath (param \"%s\")))\n" : k == 1 ? "(allow file-read* (subpath (param \"%s\")))\n" : "(allow file-read* process-exec (literal (param \"%s\")))\n", names[n]);
            n++;
        }
        free(all);
    }
    params[at] = 0;
    return seat(profile, params);
}

int float_fence(void) { return 1; }

#endif

void float_lock_page(char *out) { snprintf(out, 512, "%s", page()); }

void float_lock_keeper(char *out, const char *own, const char *seen, const char *program) { snprintf(out, 512, "%s", keeper(own, seen, program)); }
