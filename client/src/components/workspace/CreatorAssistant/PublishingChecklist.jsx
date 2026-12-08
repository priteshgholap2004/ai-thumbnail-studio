import { CheckCircle2, Circle } from "lucide-react";
import { useThumbnail } from "../../../context/thumbnailStore";
import { useCreator } from "../../../context/creatorStore";
import Card from "../../ui/Card";

const PublishingChecklist = () => {
  const { thumbnail } = useThumbnail();
  const { titles, description, tags } = useCreator();

  const checklist = [
    {
      label: "Thumbnail generated",
      completed: Boolean(thumbnail),
    },
    {
      label: "Title options ready",
      completed: titles.length > 0,
    },
    {
      label: "Description ready",
      completed: description.length > 0,
    },
    {
      label: "SEO tags ready",
      completed: tags.length > 0,
    },
  ];

  const completedCount = checklist.filter((item) => item.completed).length;

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">
          Publishing checklist
        </h3>
        <span className="text-xs font-medium tabular-nums text-muted-foreground">
          {completedCount} / {checklist.length}
        </span>
      </div>

      <ul className="space-y-2.5">
        {checklist.map((item) => (
          <li
            key={item.label}
            className={`flex items-center gap-2.5 text-[13px] ${
              item.completed ? "font-medium text-foreground" : "text-muted-foreground"
            }`}
          >
            {item.completed ? (
              <CheckCircle2
                size={16}
                strokeWidth={1.75}
                className="shrink-0 text-success"
                aria-hidden="true"
              />
            ) : (
              <Circle
                size={16}
                strokeWidth={1.75}
                className="shrink-0 text-subtle-foreground"
                aria-hidden="true"
              />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
};

export default PublishingChecklist;
