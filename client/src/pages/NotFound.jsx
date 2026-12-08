import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import BrandLogo from "../components/shared/BrandLogo";
import ThemeToggle from "../components/shared/ThemeToggle";
import Button from "../components/ui/Button";
import { useAuth } from "../context/authStore";

const NotFound = () => {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="PNG Studios home">
            <BrandLogo />
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="max-w-md text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-subtle-foreground">
            Error 404
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-foreground">
            Page not found
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            The page you requested does not exist or may have been moved.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button to={user ? "/workspace" : "/"} size="md">
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{user ? "Back to workspace" : "Back to home"}</span>
            </Button>
            {!user && (
              <Button to="/login" variant="secondary" size="md">
                Log in
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default NotFound;
