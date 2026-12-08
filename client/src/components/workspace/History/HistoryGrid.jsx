import { useState, useEffect } from "react";
import { ImageIcon, Search } from "lucide-react";
import toast from "react-hot-toast";
import ImageModal from "../ImageModal";
import DeleteModal from "../DeleteModal";
import HistoryCard from "./HistoryCard";
import SearchBar from "./SearchBar";
import FilterBar from "./FilterBar";
import { useThumbnail } from "../../../context/thumbnailStore";
import { useAuth } from "../../../context/authStore";
import { EmptyState, ErrorState, Skeleton } from "../../shared/States";
import Button from "../../ui/Button";
import { normalizeApiError } from "../../../utils/errorNormalizer";

const HistoryGrid = ({ onEditPrompt }) => {
  const {
    history,
    historyLoading,
    historyError,
    thumbnailLoading,
    fetchHistory,
    removeThumbnail,
    setThumbnail,
    setEditingThumbnail,
    regenerate,
  } = useThumbnail();

  const { user, checkAuth } = useAuth();

  const [selectedImage, setSelectedImage] = useState(null);
  const [search, setSearch] = useState("");
  const [selectedStyle, setSelectedStyle] = useState("All");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [thumbnailToDelete, setThumbnailToDelete] = useState(null);
  const [regeneratingId, setRegeneratingId] = useState(null);

  const styles = [...new Set(history.map((item) => item.style).filter(Boolean))];

  const downloadImage = async (item) => {
    try {
      const response = await fetch(item.imageUrl);
      if (!response.ok) throw new Error("Download failed");
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      const safeSlug = (item.originalPrompt || "thumbnail")
        .trim()
        .split(/\s+/)
        .slice(0, 5)
        .join("-");

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `PNG-Studios-${safeSlug}.jpg`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      toast.error("Failed to download thumbnail image.");
    }
  };

  const filteredHistory = history.filter((item) => {
    const matchesSearch = `${item.originalPrompt || ""} ${item.style || ""}`
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesStyle =
      selectedStyle === "All" || item.style === selectedStyle;

    return matchesSearch && matchesStyle;
  });

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleRegenerate = async (image) => {
    if (thumbnailLoading) return;

    if (!user || user.credits < 3) {
      toast.error("You need at least 3 credits to regenerate a thumbnail.");
      return;
    }

    try {
      setRegeneratingId(image._id);
      await regenerate(image);
      await checkAuth();
      toast.success("Thumbnail regenerated.");
    } catch (err) {
      const normalized = normalizeApiError(
        err,
        "Failed to regenerate thumbnail."
      );
      if (normalized.mayHaveCompletedOnServer) {
        await Promise.allSettled([checkAuth(), fetchHistory()]);
      }
      toast.error(normalized.message);
    } finally {
      setRegeneratingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!thumbnailToDelete) return;
    try {
      await removeThumbnail(thumbnailToDelete);
      toast.success("Thumbnail deleted.");
      setShowDeleteModal(false);
      setThumbnailToDelete(null);
    } catch (err) {
      const normalized = normalizeApiError(err, "Failed to delete thumbnail.");
      toast.error(normalized.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 max-w-md">
            <SearchBar value={search} onChange={setSearch} />
          </div>

          <span className="text-xs font-medium tabular-nums text-muted-foreground">
            {filteredHistory.length} of {history.length} thumbnails
          </span>
        </div>

        {styles.length > 0 && (
          <FilterBar
            styles={styles}
            selected={selectedStyle}
            onSelect={setSelectedStyle}
          />
        )}
      </div>

      {historyLoading && history.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="overflow-hidden rounded-xl border border-border bg-surface"
            >
              <Skeleton className="aspect-video w-full rounded-none" />
              <div className="space-y-2.5 p-4">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : historyError && history.length === 0 ? (
        <ErrorState
          title={historyError.title || "Could not load history"}
          description={historyError.message}
          actionHint={historyError.actionHint}
          requestId={historyError.requestId}
          onRetry={historyError.retryable ? fetchHistory : undefined}
        />
      ) : history.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title="No thumbnails yet"
          description="Generate your first thumbnail in the AI Thumbnail workspace to build your library."
          action={
            onEditPrompt && (
              <Button onClick={() => onEditPrompt(null)}>
                Create thumbnail
              </Button>
            )
          }
        />
      ) : filteredHistory.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching thumbnails"
          description="No thumbnails match your current search query or style filter."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch("");
                setSelectedStyle("All");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredHistory.map((item) => (
            <HistoryCard
              key={item._id}
              item={item}
              regenerating={thumbnailLoading && regeneratingId === item._id}
              onPreview={(image) => {
                setThumbnail(image);
                setSelectedImage(image);
              }}
              onDownload={downloadImage}
              onDelete={(image) => {
                setThumbnailToDelete(image._id);
                setShowDeleteModal(true);
              }}
              onEdit={(image) => {
                setEditingThumbnail(image);
                if (onEditPrompt) {
                  onEditPrompt(image);
                }
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onRegenerate={handleRegenerate}
            />
          ))}
        </div>
      )}

      <ImageModal
        image={selectedImage}
        open={selectedImage !== null}
        onClose={() => setSelectedImage(null)}
      />

      <DeleteModal
        open={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setThumbnailToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
};

export default HistoryGrid;
