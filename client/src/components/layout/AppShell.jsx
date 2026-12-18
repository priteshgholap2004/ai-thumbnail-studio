import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Settings,
  Shield,
  UserCircle,
  X,
} from "lucide-react";
import BrandLogo from "../shared/BrandLogo";
import ThemeToggle from "../shared/ThemeToggle";
import CreditIndicator from "../shared/CreditIndicator";
import { useAuth } from "../../context/authStore";

const SIDEBAR_STORAGE_KEY = "png-studios-sidebar-collapsed";

function readCollapsedPreference() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

const AppShell = ({
  navGroups,
  navItems,
  activeSection,
  onSelectSection,
  sectionTitle,
  children,
}) => {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(readCollapsedPreference);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const toggleCollapsed = (next) => {
    setCollapsed(next);
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage restrictions
    }
  };

  const resolvedGroups =
    navGroups && navGroups.length > 0
      ? navGroups
      : [{ label: "Workspace", items: navItems || [] }];

  const userMenuRef = useRef(null);
  const userButtonRef = useRef(null);
  const mobileDrawerRef = useRef(null);
  const mobileMenuBtnRef = useRef(null);
  const mobileCloseBtnRef = useRef(null);

  useEffect(() => {
    if (!userMenuOpen) return undefined;

    const handleOutside = (event) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target)
      ) {
        setUserMenuOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setUserMenuOpen(false);
        userButtonRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const timer = window.requestAnimationFrame(() => {
      mobileCloseBtnRef.current?.focus();
    });

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        mobileMenuBtnRef.current?.focus();
        return;
      }

      if (event.key === "Tab" && mobileDrawerRef.current) {
        const focusable = Array.from(
          mobileDrawerRef.current.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setMobileOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.cancelAnimationFrame(timer);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const handleSelectNav = (id) => {
    onSelectSection(id);
    setMobileOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:border focus:border-border focus:bg-surface-raised focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground"
      >
        Skip to content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Workspace navigation"
        className={`hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen lg:shrink-0 border-r border-border bg-surface-subtle transition-[width] duration-[var(--duration-normal)] ease-[var(--ease-ui)] ${
          collapsed ? "lg:w-[64px]" : "lg:w-[240px]"
        }`}
      >
        <div
          className={`flex h-14 items-center border-b border-border px-3 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          <Link
            to="/"
            aria-label="PNG Studios home"
            className="flex items-center overflow-hidden rounded-[var(--radius-sm)]"
          >
            <BrandLogo iconOnly={collapsed} size="sm" />
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={() => toggleCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground cursor-pointer"
            >
              <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label="Workspace sections" className="flex-1 space-y-4 overflow-y-auto p-2.5">
          {resolvedGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <p className="px-2.5 pb-1 pt-1 text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                  {group.label}
                </p>
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-2 text-[13px] transition-colors duration-[var(--duration-fast)] cursor-pointer ${
                      collapsed ? "justify-center" : "justify-start"
                    } ${
                      isActive
                        ? "bg-surface-selected font-medium text-foreground"
                        : "font-normal text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                    }`}
                  >
                    <Icon size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                    {!collapsed && (
                      <span className="flex-1 truncate text-left">{item.label}</span>
                    )}
                    {!collapsed && item.badge !== undefined && (
                      <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-border p-2.5">
          {collapsed ? (
            <button
              type="button"
              onClick={() => toggleCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="flex h-9 w-full items-center justify-center rounded-[var(--radius-md)] text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground cursor-pointer"
            >
              <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSelectNav("settings")}
              className="flex w-full items-center gap-2.5 rounded-[var(--radius-md)] px-2 py-1.5 text-left transition-colors hover:bg-surface-hover cursor-pointer"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-xs font-semibold text-foreground">
                {user?.name?.charAt(0)?.toUpperCase() || "U"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-foreground">
                  {user?.name}
                </p>
                <p className="truncate text-[11px] text-subtle-foreground">
                  {user?.email}
                </p>
              </div>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0"
            style={{ backgroundColor: "var(--overlay)" }}
            onClick={() => {
              setMobileOpen(false);
              mobileMenuBtnRef.current?.focus();
            }}
            aria-hidden="true"
          />
          <aside
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Mobile workspace navigation"
            className="relative z-10 flex h-full w-[260px] max-w-[85vw] flex-col border-r border-border bg-surface-subtle"
          >
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                aria-label="PNG Studios home"
              >
                <BrandLogo size="sm" />
              </Link>
              <button
                ref={mobileCloseBtnRef}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  mobileMenuBtnRef.current?.focus();
                }}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
              >
                <X size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile workspace sections" className="flex-1 space-y-4 overflow-y-auto p-3">
              {resolvedGroups.map((group) => (
                <div key={group.label} className="space-y-1">
                  <p className="px-2.5 pb-1 pt-1 text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                    {group.label}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectNav(item.id)}
                        aria-current={isActive ? "page" : undefined}
                        className={`flex min-h-[44px] w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm transition-colors cursor-pointer ${
                          isActive
                            ? "bg-surface-selected font-medium text-foreground"
                            : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                        }`}
                      >
                        <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
                        <span className="flex-1 text-left">{item.label}</span>
                        {item.badge !== undefined && (
                          <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>

            <div className="border-t border-border p-3 space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-medium text-muted-foreground">Theme</span>
                <ThemeToggle mode="segmented" />
              </div>

              <button
                type="button"
                onClick={async () => {
                  setMobileOpen(false);
                  await logout();
                }}
                className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-danger hover:bg-danger-bg cursor-pointer"
              >
                <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Log out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 backdrop-blur-sm sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              ref={mobileMenuBtnRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-foreground hover:bg-surface-hover lg:hidden cursor-pointer"
            >
              <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-muted-foreground sm:inline">
                Workspace
              </span>
              <span className="hidden text-subtle-foreground sm:inline">/</span>
              <span className="truncate font-medium text-foreground">
                {sectionTitle}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <CreditIndicator credits={user?.credits} />

            {onSelectSection && (
              <button
                type="button"
                onClick={() => onSelectSection("billing")}
                className={`hidden sm:inline-flex h-9 items-center rounded-[var(--radius-md)] border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  user?.plan && user.plan !== "free"
                    ? "border-border bg-surface text-foreground hover:bg-surface-hover"
                    : "border-foreground bg-primary text-primary-foreground hover:opacity-90"
                }`}
              >
                {user?.plan && user.plan !== "free" ? "Manage plan" : "Upgrade"}
              </button>
            )}

            <ThemeToggle />

            <div ref={userMenuRef} className="relative">
              <button
                ref={userButtonRef}
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                aria-label="Account menu"
                className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface px-2.5 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-hover cursor-pointer"
              >
                <UserCircle size={17} strokeWidth={1.75} className="text-muted-foreground" aria-hidden="true" />
                <span className="hidden max-w-[120px] truncate sm:inline">
                  {user?.name?.split(" ")[0] || "Account"}
                </span>
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  aria-label="User account"
                  className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-[10px] border border-border bg-surface-raised p-1 text-foreground"
                  style={{ boxShadow: "var(--shadow-popover)" }}
                >
                  <div className="border-b border-border px-3 py-2.5">
                    <p className="truncate text-sm font-medium text-foreground">
                      {user?.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {user?.email}
                    </p>
                  </div>

                  <div className="space-y-0.5 p-1">
                    {user?.role === "admin" && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-surface-hover cursor-pointer"
                      >
                        <Shield size={15} strokeWidth={1.75} aria-hidden="true" />
                        <span>Admin Dashboard</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onSelectSection("settings");
                      }}
                      className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-surface-hover cursor-pointer"
                    >
                      <Settings size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span>Account settings</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setUserMenuOpen(false);
                        await logout();
                      }}
                      className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-[13px] font-medium text-danger transition-colors hover:bg-danger-bg cursor-pointer"
                    >
                      <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span>Log out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main
          id="workspace-main"
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
};

export default AppShell;
