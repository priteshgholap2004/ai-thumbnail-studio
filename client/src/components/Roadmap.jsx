import { CheckCircle2, FileText, Clapperboard, Image, Mic } from "lucide-react";
import Container from "./ui/Container";
import SectionTitle from "./ui/SectionTitle";
import Badge from "./ui/Badge";

const roadmap = [
  {
    title: "AI Thumbnail Generator & Creator Assistant",
    description: "Prompt enhancement, FLUX image generation, history, titles, descriptions, and SEO tags.",
    status: "Shipped",
    variant: "success",
    icon: Image,
  },
  {
    title: "AI Voice Cleaner",
    description: "Planned audio cleanup workflow for creator voiceovers.",
    status: "Planned",
    variant: "neutral",
    icon: Mic,
  },
  {
    title: "AI Script Generator",
    description: "Planned structured script outlining from video topics.",
    status: "Planned",
    variant: "neutral",
    icon: FileText,
  },
  {
    title: "AI Video Generator",
    description: "Future exploration for short-form video asset generation.",
    status: "Future",
    variant: "neutral",
    icon: Clapperboard,
  },
];

const Roadmap = () => {
  return (
    <section id="roadmap" className="border-b border-border py-14 sm:py-20">
      <Container>
        <SectionTitle
          badge="Roadmap"
          title="Built today, expanding thoughtfully"
          description="Core thumbnail generation and YouTube metadata tools are available now; additional creator tools are planned."
        />

        <div className="mx-auto mt-10 max-w-3xl divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {roadmap.map((item) => {
            const Icon = item.icon;
            const isShipped = item.status === "Shipped";
            return (
              <div
                key={item.title}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                      isShipped
                        ? "border-success/25 bg-success-bg text-success"
                        : "border-border bg-surface-subtle text-muted-foreground"
                    }`}
                  >
                    <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </div>

                <Badge variant={item.variant} className="w-fit shrink-0">
                  {isShipped && <CheckCircle2 size={12} aria-hidden="true" />}
                  <span>{item.status}</span>
                </Badge>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
};

export default Roadmap;
