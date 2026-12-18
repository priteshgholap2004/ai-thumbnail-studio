import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import BrandLogo from "./shared/BrandLogo";
import ThemeToggle from "./shared/ThemeToggle";
import Button from "./ui/Button";
import { useAuth } from "../context/authStore";

const navLinks = [
  { label: "Features", href: "/#features" },
  { label: "Examples", href: "/#examples" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Pricing", to: "/pricing" },
  { label: "Roadmap", href: "/#roadmap" },
];

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth();
  const menuButtonRef = useRef(null);

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          onClick={closeMenu}
          aria-label="PNG Studios home"
          className="shrink-0 rounded-[var(--radius-sm)]"
        >
          <BrandLogo />
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-7 text-[13px] font-medium text-muted-foreground md:flex"
        >
          {navLinks.map((item) =>
            item.to ? (
              <Link
                key={item.to}
                to={item.to}
                className="transition-colors duration-[var(--duration-fast)] hover:text-foreground"
              >
                {item.label}
              </Link>
            ) : (
              <a
                key={item.href}
                href={item.href}
                className="transition-colors duration-[var(--duration-fast)] hover:text-foreground"
              >
                {item.label}
              </a>
            )
          )}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />

          {user ? (
            <Button to="/workspace" size="sm">
              Open workspace
            </Button>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm">
                Log in
              </Button>
              <Button to="/register" size="sm">
                Open studio
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-public-menu"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-foreground hover:bg-surface-hover cursor-pointer"
          >
            {menuOpen ? (
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="mobile-public-menu"
          className="border-t border-border bg-background md:hidden"
        >
          <nav
            aria-label="Mobile primary"
            className="mx-auto flex max-w-[1200px] flex-col gap-1 px-4 py-4"
          >
            {navLinks.map((item) =>
              item.to ? (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={closeMenu}
                  className="flex min-h-[44px] items-center rounded-[var(--radius-md)] px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  className="flex min-h-[44px] items-center rounded-[var(--radius-md)] px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
                >
                  {item.label}
                </a>
              )
            )}

            <div className="mt-3 flex flex-col gap-2 border-t border-border pt-4">
              {user ? (
                <Button
                  to="/workspace"
                  onClick={closeMenu}
                  className="h-11 w-full"
                >
                  Open workspace
                </Button>
              ) : (
                <>
                  <Button
                    to="/login"
                    variant="secondary"
                    onClick={closeMenu}
                    className="h-11 w-full"
                  >
                    Log in
                  </Button>
                  <Button
                    to="/register"
                    onClick={closeMenu}
                    className="h-11 w-full"
                  >
                    Open studio
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};

export default Navbar;
