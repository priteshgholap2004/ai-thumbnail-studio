const templates = [
  {
    title: "Business",
    prompt:
      "Professional businessman pointing at increasing revenue chart with dramatic lighting, expressive face, vibrant colors, ultra realistic YouTube thumbnail",
  },
  {
    title: "Coding",
    prompt:
      "Programmer with dual monitor setup, VS Code screen, glowing RGB lights, cinematic lighting, modern coding workspace",
  },
  {
    title: "Gaming",
    prompt:
      "Excited gamer with RGB setup, intense facial expression, dramatic gaming atmosphere, vibrant colors",
  },
  {
    title: "Finance",
    prompt:
      "Money, stock market chart, shocked investor, green arrows, premium finance thumbnail",
  },
  {
    title: "Podcast",
    prompt:
      "Professional podcast studio with microphones, cinematic lighting, expressive speakers",
  },
  {
    title: "Documentary",
    prompt:
      "Dark cinematic documentary scene with dramatic lighting, emotional atmosphere, ultra realistic",
  },
  {
    title: "Education",
    prompt:
      "Teacher explaining concepts with colorful educational visuals, clean composition",
  },
  {
    title: "Luxury",
    prompt:
      "Luxury lifestyle with premium cars, watches, elegant lighting, rich cinematic composition",
  },
];

const TemplatesBar = ({ onSelect }) => {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">
        Quick templates
      </p>

      <div className="flex flex-wrap gap-1.5">
        {templates.map((template) => (
          <button
            key={template.title}
            type="button"
            onClick={() => onSelect(template.prompt)}
            className="min-h-[34px] rounded-full border border-border bg-surface-subtle px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors duration-[var(--duration-fast)] hover:border-control-border hover:bg-surface-hover hover:text-foreground sm:min-h-0 sm:py-1 cursor-pointer"
          >
            {template.title}
          </button>
        ))}
      </div>
    </div>
  );
};

export default TemplatesBar;
