import { Brain, Database, Cloud, Cpu, Server, Sparkles } from "lucide-react";
import Container from "./ui/Container";
import Card from "./ui/Card";

const tech = [
  { icon: Brain, name: "Gemini AI" },
  { icon: Sparkles, name: "FLUX AI" },
  { icon: Cloud, name: "Cloudinary" },
  { icon: Database, name: "MongoDB" },
  { icon: Server, name: "Express" },
  { icon: Cpu, name: "React" },
];

const TrustedTech = () => {
  return (
    <section className="border-y border-border bg-surface-subtle py-12">
      <Container>
        <p className="mb-8 text-center text-xs font-medium uppercase tracking-widest text-subtle-foreground">
          Powered by
        </p>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          {tech.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.name} className="flex flex-col items-center p-5">
                <Icon
                  size={22}
                  strokeWidth={1.75}
                  className="mb-2.5 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-foreground">
                  {item.name}
                </span>
              </Card>
            );
          })}
        </div>
      </Container>
    </section>
  );
};

export default TrustedTech;
