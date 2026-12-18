import { Link } from "react-router-dom";
import PublicLayout from "../components/layout/PublicLayout";
import Container from "../components/ui/Container";
import Badge from "../components/ui/Badge";

const TermsOfService = () => {
  return (
    <PublicLayout>
      <section className="py-12 sm:py-16">
        <Container className="max-w-3xl">
          <div className="border-b border-border pb-6">
            <Badge variant="neutral">Legal</Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Terms of Service
            </h1>
            <p className="mt-2 text-xs text-muted-foreground">
              Last updated: December 17, 2026
            </p>
          </div>

          <div className="mt-8 space-y-8 text-sm leading-relaxed text-muted-foreground">
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                1. Acceptance of Terms
              </h2>
              <p>
                By creating an account or accessing PNG Studios, you agree to use the platform responsibly and comply with applicable laws and these Terms of Service.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                2. Account Eligibility &amp; Security
              </h2>
              <p>
                You must verify ownership of a valid email address before accessing authenticated studio features. Disposable or automated multi-account registration to abuse complimentary credits is prohibited. Keep your account password confidential.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                3. Credits &amp; Service Quotas
              </h2>
              <p>
                Monthly credits are valid for that particular monthly cycle only
                and expire at the end of the cycle without rolling over.
                Thumbnail image generations deduct credits per completed request;
                credits reserved for failed generations are automatically refunded.
                Fair-use rate limits and daily quotas apply to protect upstream AI
                providers from abuse or disruption.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                4. Content Rights &amp; Acceptable Use
              </h2>
              <p>
                You retain responsibility for prompts, brand logos, uploaded overlays, and exported artwork created in PNG Studios. Do not generate illegal, deceptive, harassing, or infringing media.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                5. Third-Party Availability
              </h2>
              <p>
                AI generation and email delivery depend on external providers whose availability, regional restrictions, and latency may vary. PNG Studios is provided on an &ldquo;as is&rdquo; basis without guaranteed uptime or specific performance outcomes such as video views or click-through rates.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">
                6. Privacy
              </h2>
              <p>
                Your use of the service is also governed by our{" "}
                <Link
                  to="/privacy"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </section>
          </div>
        </Container>
      </section>
    </PublicLayout>
  );
};

export default TermsOfService;
