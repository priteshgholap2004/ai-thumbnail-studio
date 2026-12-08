import { PencilLine, Sparkles, Image, Download } from "lucide-react";
import FadeInSection from "./common/FadeInSection";
import Container from "./ui/Container";
import SectionTitle from "./ui/SectionTitle";
import Card from "./ui/Card";

const steps = [
  {
    number: "01",
    title: "Describe your idea",
    description:
      "Write a short prompt or pick from quick creator templates, then choose a style and aspect ratio.",
    icon: PencilLine,
  },
  {
    number: "02",
    title: "Enhance prompt",
    description:
      "Gemini refines your concept into a structured visual prompt optimized for thumbnail clarity.",
    icon: Sparkles,
  },
  {
    number: "03",
    title: "Generate & optimize",
    description:
      "FLUX AI renders your thumbnail while Creator Assistant helps generate titles, descriptions, and tags.",
    icon: Image,
  },
  {
    number: "04",
    title: "Download & manage",
    description:
      "Export your image in full quality and revisit or regenerate past creations anytime from History.",
    icon: Download,
  },
];

const HowItWorks = () => {
  return (
    <section id="how-it-works" className="border-b border-border py-14 sm:py-20">
      <Container>
        <FadeInSection>
          <SectionTitle
            badge="How it works"
            title="From idea to publish-ready assets"
            description="A focused four-step workflow designed to take your video concept from prompt to finished thumbnail."
          />

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.number} className="flex flex-col p-5">
                  <div className="mb-5 flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-subtle text-foreground">
                      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <span className="text-xs font-medium tabular-nums text-subtle-foreground">
                      {step.number}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </FadeInSection>
      </Container>
    </section>
  );
};

export default HowItWorks;
