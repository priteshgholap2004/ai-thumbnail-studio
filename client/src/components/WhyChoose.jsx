import { Sparkles, Image, FileText, History } from "lucide-react";
import Container from "./ui/Container";
import SectionTitle from "./ui/SectionTitle";
import Card from "./ui/Card";
import heroPreviewData from "../constants/heroPreviewData";

const items = [
  {
    icon: Sparkles,
    title: "AI Prompt Enhancement",
    text: "Gemini expands brief video ideas into structured visual prompts tailored for thumbnail composition.",
  },
  {
    icon: Image,
    title: "FLUX Thumbnail Generation",
    text: "Generate full-colour thumbnails across 15 styles and 5 aspect ratios for YouTube, Shorts, and social posts.",
  },
  {
    icon: FileText,
    title: "Creator Assistant",
    text: "Draft YouTube video titles, SEO-friendly descriptions, and tag sets directly from your thumbnail prompt.",
  },
  {
    icon: History,
    title: "Cloud History & Reuse",
    text: "Every generation is stored in Cloudinary with instant search, style filtering, prompt editing, and downloads.",
  },
];

const WhyChoose = () => {
  return (
    <>
      <section id="examples" className="border-b border-border py-14 sm:py-20">
        <Container>
          <SectionTitle
            badge="Examples"
            title="Explore thumbnail styles"
            description="Bundled sample compositions illustrating how prompts and style presets translate into full-colour output."
          />

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {heroPreviewData.map((example) => (
              <Card key={example.prompt} className="overflow-hidden">
                <div className="overflow-hidden border-b border-border bg-surface-subtle">
                  <img
                    src={example.image}
                    alt={`Sample thumbnail for ${example.prompt}`}
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                  />
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                      {example.style}
                    </span>
                    <span className="text-xs text-subtle-foreground">16:9</span>
                  </div>
                  <p className="mt-2.5 text-sm font-medium text-foreground">
                    {example.prompt}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      <section id="features" className="border-b border-border py-14 sm:py-20">
        <Container>
          <SectionTitle
            badge="Features"
            title="Everything you need in one studio"
            description="PNG Studios combines prompt intelligence, image generation, creator metadata tools, and asset history."
          />

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="p-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-subtle text-foreground">
                    <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.text}
                  </p>
                </Card>
              );
            })}
          </div>
        </Container>
      </section>
    </>
  );
};

export default WhyChoose;
