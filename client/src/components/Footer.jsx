import { Link } from "react-router-dom";
import BrandLogo from "./shared/BrandLogo";
import ThemeToggle from "./shared/ThemeToggle";
import Container from "./ui/Container";
import { useAuth } from "../context/authStore";

const Footer = () => {
  const { user } = useAuth();

  return (
    <footer className="border-t border-border bg-background">
      <Container className="py-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <Link to="/" aria-label="PNG Studios home">
              <BrandLogo />
            </Link>
            <p className="mt-2 max-w-sm text-xs text-muted-foreground">
              AI workspace for YouTube thumbnails, titles, descriptions, and SEO tags.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-muted-foreground">
            <a href="/#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="/#examples" className="hover:text-foreground transition-colors">
              Examples
            </a>
            <Link to="/pricing" className="hover:text-foreground transition-colors">
              Pricing
            </Link>
            <a href="/#how-it-works" className="hover:text-foreground transition-colors">
              How it works
            </a>
            <a href="/#roadmap" className="hover:text-foreground transition-colors">
              Roadmap
            </a>
            {user ? (
              <Link to="/workspace" className="hover:text-foreground transition-colors">
                Workspace
              </Link>
            ) : (
              <>
                <Link to="/login" className="hover:text-foreground transition-colors">
                  Log in
                </Link>
                <Link to="/register" className="hover:text-foreground transition-colors">
                  Create account
                </Link>
              </>
            )}
            <ThemeToggle />
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-border pt-6 text-xs text-subtle-foreground sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p>© 2026 PNG Studios. All rights reserved.</p>
            <Link to="/privacy" className="hover:text-foreground transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-foreground transition-colors">
              Terms of Service
            </Link>
          </div>
          <p>Built by Pritesh Gholap</p>
        </div>
      </Container>
    </footer>
  );
};

export default Footer;
