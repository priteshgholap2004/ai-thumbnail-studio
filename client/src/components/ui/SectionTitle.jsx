import Badge from "./Badge";

const SectionTitle = ({ badge, title, description, align = "center" }) => {
  const alignClass =
    align === "left" ? "text-left" : "mx-auto max-w-2xl text-center";

  return (
    <div className={alignClass}>
      {badge && (
        <Badge variant="neutral" className="mb-4 uppercase tracking-wider">
          {badge}
        </Badge>
      )}

      <h2 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.025em] text-foreground sm:text-[36px]">
        {title}
      </h2>

      {description && (
        <p className="mt-4 text-base leading-[1.6] text-muted-foreground sm:text-[17px]">
          {description}
        </p>
      )}
    </div>
  );
};

export default SectionTitle;
