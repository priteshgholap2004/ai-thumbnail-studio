import { Star } from "lucide-react";
import AssistantCard from "./AssistantCard";

const ThumbnailScore = () => {
  return (
    <AssistantCard
      icon={<Star size={17} strokeWidth={1.75} aria-hidden="true" />}
      title="Thumbnail Score"
      description="AI quality analysis."
    >
      <div className="rounded-lg border border-dashed border-border bg-surface-subtle py-8 text-center text-xs text-muted-foreground">
        Not yet available
      </div>
    </AssistantCard>
  );
};

export default ThumbnailScore;
