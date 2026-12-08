import { Link } from "react-router-dom";
import { UserCircle, LogOut } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "../../context/authStore";
import BrandLogo from "../shared/BrandLogo";
import CreditIndicator from "../shared/CreditIndicator";
import ThemeToggle from "../shared/ThemeToggle";

const WorkspaceNavbar = () => {
  const { user, logout } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <Link to="/" aria-label="PNG Studios home">
          <BrandLogo size="sm" />
        </Link>

        <div className="flex items-center gap-2">
          <CreditIndicator credits={user?.credits} />
          <ThemeToggle />

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowMenu((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={showMenu}
              className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface px-2.5 text-[13px] font-medium text-foreground hover:bg-surface-hover cursor-pointer"
            >
              <UserCircle size={17} strokeWidth={1.75} className="text-muted-foreground" aria-hidden="true" />
              <span className="hidden sm:inline">{user?.name?.split(" ")[0]}</span>
            </button>

            {showMenu && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 overflow-hidden rounded-[10px] border border-border bg-surface-raised p-1 text-foreground"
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

                <div className="p-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      setShowMenu(false);
                      await logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-[13px] font-medium text-danger hover:bg-danger-bg cursor-pointer"
                  >
                    <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default WorkspaceNavbar;
