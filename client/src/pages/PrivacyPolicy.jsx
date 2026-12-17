import { Link } from "react-router-dom";
import PublicLayout from "../components/layout/PublicLayout";
import Container from "../components/ui/Container";
import Badge from "../components/ui/Badge";

const PrivacyPolicy = () => {
  return (
    <PublicLayout>
      <section className="py-12 sm:py-16">
        <Container className="max-w-3xl">
          <div className="border-b border-border pb-6">
            <Badge variant="neutral">Legal</Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="mt-2 text-xs text-muted-foreground">
              Last updated: December 17, 2026
            </p>
          </div>

          <div className="mt-8 space-y-8 text-sm leading-relaxed text-muted-foreground">
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                1. Information We Collect
              </h2>
              <p>
                PNG Studios collects account details you provide during registration and profile updates, including your name, verified email address, securely hashed password, brand kit assets, content planner notes, and generated thumbnail prompts.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                2. Authentication &amp; Cookies
              </h2>
              <p>
                We use HTTP-only authentication cookies (JWT) solely to keep your workspace session active and verify account access. Temporary email verification OTP records are hashed with HMAC-SHA256 and automatically expire after their short security window.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                3. AI Generation &amp; Media Storage
              </h2>
              <p>
                Prompts and topic descriptions you submit to AI Thumbnail and Creator Assistant tools are transmitted to configured third-party AI model providers (Google Gemini, Hugging Face Inference, and Pollinations AI) solely to generate your requested text and artwork. Saved thumbnails are hosted via Cloudinary under your account library until you delete them.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                4. Local Browser Storage
              </h2>
              <p>
                PNG Studios stores non-sensitive UI preferences in browser storage, including your Light/Dark/System theme selection, sidebar layout preference, and automatic local Thumbnail Editor drafts. Browser-based image tools such as the Background Remover run directly on your device without uploading raw canvas pixels to third-party servers.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                5. Operational Telemetry &amp; Security
              </h2>
              <p>
                We record server request metadata (endpoint path, status code, duration, and error code) with sensitive secrets and credentials automatically redacted in order to maintain reliability, protect provider quotas, and prevent abuse.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                6. Your Controls
              </h2>
              <p>
                You can update your profile name, change your password, delete saved thumbnails from History, delete Content Planner entries, or clear local editor drafts at any time directly inside the workspace. Review our{" "}
                <Link
                  to="/terms"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Terms of Service
                </Link>{" "}
                for usage conditions.
              </p>
            </section>
          </div>
        </Container>
      </section>
    </PublicLayout>
  );
};

export default PrivacyPolicy;
