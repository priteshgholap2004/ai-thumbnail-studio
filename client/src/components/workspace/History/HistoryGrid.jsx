import { useState, useEffect } from "react";
import {
  CheckSquare,
  Columns2,
  Download,
  ImageIcon,
  Lock,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import ImageModal from "../ImageModal";
import DeleteModal from "../DeleteModal";
import ThumbnailCompareModal from "./ThumbnailCompareModal";
import HistoryCard from "./HistoryCard";
import SearchBar from "./SearchBar";
import FilterBar from "./FilterBar";
import { useThumbnail } from "../../../context/thumbnailStore";
import { useAuth } from "../../../context/authStore";
import { EmptyState, ErrorState, Skeleton } from "../../shared/States";
import UpgradeFeatureGate from "../../shared/UpgradeFeatureGate";
import Button from "../../ui/Button";
import { normalizeApiError } from "../../../utils/errorNormalizer";
import { FEATURE_KEYS, hasFeature } from "../../../utils/entitlements";

const HistoryGrid = ({ onEditPrompt }) => {
  const {
    history,
    historyLoading,
    historyError,
    thumbnailLoading,
    fetchHistory,
    removeThumbnail,
    toggleFavorite,
    setThumbnail,
    setEditingThumbnail,
    regenerate,
  } = useThumbnail();

  const { user, checkAuth } = useAuth();
  const canCompare = hasFeature(user, FEATURE_KEYS.THUMBNAIL_COMPARISON);
  const canBulkExport = hasFeature(user, FEATURE_KEYS.BULK_EXPORT);
  const [lockedGateFeature, setLockedGateFeature] = useState(null);
  const [bulkExporting, setBulkExporting] = useState(false);

  const [selectedImage, setSelectedImage] = useState(null);
  const [search, setSearch] = useState("");
  const [selectedStyle, setSelectedStyle] = useState("All");
  const [selectedRatio, setSelectedRatio] = useState("All");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState("newest");

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [thumbnailToDelete, setThumbnailToDelete] = useState(null);
  const [regeneratingId, setRegeneratingId] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);

  const styles = [...new Set(history.map((item) => item.style).filter(Boolean))];
  const ratios = [
    ...new Set(history.map((item) => item.aspectRatio).filter(Boolean)),
  ];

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

  const filteredHistory = history
    .filter((item) => {
      const matchesSearch = `${item.originalPrompt || ""} ${item.style || ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesStyle =
        selectedStyle === "All" || item.style === selectedStyle;
      const matchesRatio =
        selectedRatio === "All" || item.aspectRatio === selectedRatio;
      const matchesFav = !favoritesOnly || Boolean(item.isFavorite);
      return matchesSearch && matchesStyle && matchesRatio && matchesFav;
    })
    .sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      }
      if (sortBy === "prompt") {
        return String(a.originalPrompt || "").localeCompare(
          String(b.originalPrompt || "")
        );
      }
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleToggleFavorite = async (item) => {
    try {
      const updated = await toggleFavorite(item._id);
      if (updated) {
        toast.success(
          updated.isFavorite
            ? "Added to favorites."
            : "Removed from favorites."
        );
      }
    } catch (err) {
      toast.error(
        normalizeApiError(err, "Could not update favorite status.").message
      );
    }
  };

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

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0 || bulkDeleting) return;
    try {
      setBulkDeleting(true);
      let removed = 0;
      for (const id of selectedIds) {
        await removeThumbnail(id);
        removed += 1;
      }
      setSelectedIds([]);
      setSelectMode(false);
      toast.success(`Deleted ${removed} thumbnail${removed === 1 ? "" : "s"}.`);
    } catch (err) {
      toast.error(
        normalizeApiError(err, "Failed to delete selected thumbnails.").message
      );
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleBulkExport = async () => {
    if (!canBulkExport) {
      setLockedGateFeature(FEATURE_KEYS.BULK_EXPORT);
      return;
    }
    if (selectedIds.length === 0 || bulkExporting) return;
    try {
      setBulkExporting(true);
      const selectedItems = history.filter((item) => selectedIds.includes(item._id));
      for (const item of selectedItems) {
        await downloadImage(item);
      }
      toast.success(`Exported ${selectedItems.length} thumbnail(s).`);
    } finally {
      setBulkExporting(false);
    }
  };

  const compareIds =
    selectedIds.length >= 2
      ? selectedIds.slice(0, 2)
      : history.slice(0, 2).map((h) => h._id);

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="min-w-[220px] flex-1 max-w-md">
              <SearchBar value={search} onChange={setSearch} />
            </div>

            {ratios.length > 1 && (
              <select
                aria-label="Filter by aspect ratio"
                value={selectedRatio}
                onChange={(e) => setSelectedRatio(e.target.value)}
                className="h-10 rounded-[var(--radius-md)] border border-control-border bg-surface px-2.5 text-xs font-medium text-foreground cursor-pointer"
              >
                <option value="All">All ratios</option>
                {ratios.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Sort thumbnails"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-10 rounded-[var(--radius-md)] border border-control-border bg-surface px-2.5 text-xs font-medium text-foreground cursor-pointer"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="prompt">Prompt A–Z</option>
            </select>

            <button
              type="button"
              onClick={() => setFavoritesOnly((f) => !f)}
              aria-pressed={favoritesOnly}
              className={`inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-xs font-medium transition-colors cursor-pointer ${
                favoritesOnly
                  ? "border-foreground bg-primary text-primary-foreground"
                  : "border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground"
              }`}
            >
              <Star
                size={14}
                fill={favoritesOnly ? "currentColor" : "none"}
                aria-hidden="true"
              />
              <span>Favorites</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {filteredHistory.length} of {history.length} thumbnails
            </span>

            {history.length >= 2 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (!canCompare) {
                    setLockedGateFeature(FEATURE_KEYS.THUMBNAIL_COMPARISON);
                    return;
                  }
                  setCompareOpen(true);
                }}
              >
                {canCompare ? (
                  <Columns2 size={14} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Lock size={13} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>
                  Compare{selectedIds.length === 2 ? " selected (2)" : ""}
                </span>
              </Button>
            )}

            {history.length > 0 && (
              <Button
                variant={selectMode ? "primary" : "secondary"}
                size="sm"
                onClick={() => {
                  setSelectMode((m) => !m);
                  setSelectedIds([]);
                }}
              >
                <CheckSquare size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>{selectMode ? "Done selecting" : "Select"}</span>
              </Button>
            )}

            {selectMode && selectedIds.length > 0 && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={bulkExporting}
                  onClick={handleBulkExport}
                >
                  {canBulkExport ? (
                    <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Lock size={13} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>Export ({selectedIds.length})</span>
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  loading={bulkDeleting}
                  onClick={handleBulkDelete}
                >
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Delete ({selectedIds.length})</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {styles.length > 0 && (
          <FilterBar
            styles={styles}
            selected={selectedStyle}
            onSelect={setSelectedStyle}
          />
        )}

        {lockedGateFeature && (
          <UpgradeFeatureGate featureKey={lockedGateFeature} compact />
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
          description="No thumbnails match your current search query or active filters."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch("");
                setSelectedStyle("All");
                setSelectedRatio("All");
                setFavoritesOnly(false);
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
              selectable={selectMode}
              selected={selectedIds.includes(item._id)}
              onToggleSelect={handleToggleSelect}
              onToggleFavorite={handleToggleFavorite}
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

      <ThumbnailCompareModal
        key={compareOpen ? compareIds.join(",") : "closed"}
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        thumbnails={history}
        initialIds={compareIds}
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
