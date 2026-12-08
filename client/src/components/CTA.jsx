import { ArrowRight } from "lucide-react";
import Container from "./ui/Container";
import Button from "./ui/Button";
import { useAuth } from "../context/authStore";

const CTA = () => {
  const { user } = useAuth();

  return (
    <section className="py-14 sm:py-20">
      <Container>
        <div className="rounded-xl border border-border bg-surface-subtle px-6 py-12 text-center sm:px-10 sm:py-16">
          <h2 className="mx-auto max-w-2xl text-[28px] leading-[1.15] font-semibold tracking-[-0.025em] text-foreground sm:text-[36px]">
            Ready to create your next thumbnail?
          </h2>

          <p className="mx-auto mt-4 max-w-xl text-base leading-[1.6] text-muted-foreground">
            Open the workspace to generate thumbnails with Gemini and FLUX AI,
            draft titles and descriptions, and manage your asset library.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button
              to={user ? "/workspace" : "/register"}
              size="lg"
              className="w-full sm:w-auto"
            >
              <span>{user ? "Open workspace" : "Open studio"}</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Button>

            {!user && (
              <Button
                to="/login"
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
              >
                Log in
              </Button>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
};

export default CTA;
