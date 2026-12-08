import { Sparkles, Image, Cloud, History } from "lucide-react";
import Container from "./ui/Container";
import SectionTitle from "./ui/SectionTitle";
import Card from "./ui/Card";

const features = [
  {
    icon: Sparkles,
    title: "AI Prompt Enhancement",
    description:
      "Gemini rewrites your ideas into detailed prompts for better thumbnail generation.",
  },
  {
    icon: Image,
    title: "AI Thumbnail Generation",
    description:
      "Generate full-colour thumbnails using FLUX AI in just a few clicks.",
  },
  {
    icon: Cloud,
    title: "Cloud Storage",
    description:
      "Every generated thumbnail is securely stored in Cloudinary.",
  },
  {
    icon: History,
    title: "Generation History",
    description:
      "Access, search, and download all your previous AI creations.",
  },
];

const Features = () => {
  return (
    <section id="features" className="border-b border-border py-16 sm:py-20">
      <Container>
        <SectionTitle
          badge="Features"
          title="Everything you need"
          description="PNG Studios combines prompt intelligence, image generation, and asset management in one neutral workspace."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title} className="p-6">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-subtle text-foreground">
                  <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </Card>
            );
          })}
        </div>
      </Container>
    </section>
  );
};

export default Features;
