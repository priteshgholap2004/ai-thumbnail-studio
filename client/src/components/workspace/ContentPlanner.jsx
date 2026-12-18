import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Clock,
  Image as ImageIcon,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import { Input, Textarea } from "../ui/Input";
import { EmptyState, ErrorState, Skeleton } from "../shared/States";
import {
  createPlannerItem,
  deletePlannerItem,
  getPlannerItems,
  updatePlannerItem,
} from "../../services/planner.service";
import { useThumbnail } from "../../context/thumbnailStore";
import { normalizeApiError } from "../../utils/errorNormalizer";
import {
  buildPlannerPayload,
  clearPlannerDraft,
  EMPTY_PLANNER_FORM,
  formatTagsToText,
  loadPlannerDraft,
  PLATFORM_OPTIONS,
  savePlannerDraft,
  STATUS_OPTIONS,
} from "./plannerHelpers";

const STATUS_MAP = Object.fromEntries(STATUS_OPTIONS.map((s) => [s.id, s]));
const PLATFORM_MAP = Object.fromEntries(PLATFORM_OPTIONS.map((p) => [p.id, p]));

function formatDateInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function formatReadableDate(value, timeValue = "") {
  if (!value) return timeValue ? `Unscheduled (${timeValue})` : "Unscheduled";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Unscheduled";
  const dateStr = d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return timeValue ? `${dateStr} · ${timeValue}` : dateStr;
}

const ContentPlanner = ({ onOpenGenerator, onOpenAssistant }) => {
  const { history, setPrompt } = useThumbnail();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formState, setFormState] = useState(EMPTY_PLANNER_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadPlanner = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const res = await getPlannerItems();
      setItems(res?.data || []);
    } catch (err) {
      setLoadError(normalizeApiError(err, "Could not load content planner."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const res = await getPlannerItems();
        if (!active) return;
        setItems(res?.data || []);
        setLoadError(null);
      } catch (err) {
        if (!active) return;
        setLoadError(normalizeApiError(err, "Could not load content planner."));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  const updateField = useCallback(
    (field, value) => {
      setFormState((prev) => {
        const next = { ...prev, [field]: value };
        if (!editingItem) {
          savePlannerDraft(next);
        }
        return next;
      });
    },
    [editingItem]
  );

  const openNewModal = useCallback(() => {
    setEditingItem(null);
    const savedDraft = loadPlannerDraft();
    setFormState(savedDraft || EMPTY_PLANNER_FORM);
    setFormError("");
    setModalOpen(true);
  }, []);

  const openEditModal = useCallback((item) => {
    setEditingItem(item);
    setFormState({
      title: item.title || "",
      topic: item.topic || "",
      description: item.description || "",
      notes: item.notes || "",
      tagsText: formatTagsToText(item.tags),
      platform: item.platform || "youtube",
      scheduledDate: formatDateInput(item.scheduledDate),
      publishingTime: item.publishingTime || "",
      status: item.status || "idea",
      thumbnailId: item.thumbnail?._id || "",
    });
    setFormError("");
    setModalOpen(true);
  }, []);

  const handleDiscardDraft = useCallback(() => {
    clearPlannerDraft();
    setFormState(EMPTY_PLANNER_FORM);
    setFormError("");
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    const payload = buildPlannerPayload(formState);
    if (!payload.title) {
      setFormError("Video title is required.");
      return;
    }

    try {
      setSaving(true);
      setFormError("");
      if (editingItem) {
        const res = await updatePlannerItem(editingItem._id, payload);
        setItems((prev) =>
          prev.map((it) => (it._id === editingItem._id ? res.data : it))
        );
        toast.success("Planner item updated.");
      } else {
        const res = await createPlannerItem(payload);
        setItems((prev) => [res.data, ...prev]);
        clearPlannerDraft();
        toast.success("Added video to content planner.");
      }
      setModalOpen(false);
    } catch (err) {
      const normalized = normalizeApiError(err, "Failed to save planner item.");
      setFormError(normalized.message);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (item, nextStatus) => {
    try {
      const res = await updatePlannerItem(item._id, { status: nextStatus });
      setItems((prev) =>
        prev.map((it) => (it._id === item._id ? res.data : it))
      );
      toast.success("Status updated.");
    } catch (err) {
      toast.error(normalizeApiError(err, "Failed to update status.").message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deletePlannerItem(id);
      setItems((prev) => prev.filter((it) => it._id !== id));
      toast.success("Removed from content planner.");
    } catch (err) {
      toast.error(normalizeApiError(err, "Failed to delete item.").message);
    }
  };

  const visibleItems =
    statusFilter === "all"
      ? items
      : items.filter((item) => item.status === statusFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter planned videos by status"
          className="flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            aria-pressed={statusFilter === "all"}
            className={`rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              statusFilter === "all"
                ? "border-foreground bg-primary text-primary-foreground"
                : "border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground"
            }`}
          >
            All ({items.length})
          </button>
          {STATUS_OPTIONS.map((st) => {
            const active = statusFilter === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                aria-pressed={active}
                className={`rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  active
                    ? "border-foreground bg-primary text-primary-foreground"
                    : "border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>

        <Button size="sm" onClick={openNewModal} className="w-full sm:w-auto">
          <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>Plan new video</span>
        </Button>
      </div>

      {loading && items.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((slot) => (
            <Card key={slot} className="space-y-3 p-4">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="aspect-video w-full" />
            </Card>
          ))}
        </div>
      ) : loadError && items.length === 0 ? (
        <ErrorState
          title={loadError.title || "Could not load planner"}
          description={loadError.message}
          actionHint={loadError.actionHint}
          requestId={loadError.requestId}
          onRetry={loadPlanner}
        />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title={
            items.length === 0
              ? "Your content calendar is empty"
              : "No videos in this stage"
          }
          description={
            items.length === 0
              ? "Plan upcoming uploads, attach descriptions and tags, link generated thumbnails, and send video topics straight into AI tools."
              : "Try another status filter or add a new planned video."
          }
          action={<Button onClick={openNewModal}>Plan your first video</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => {
            const statusMeta = STATUS_MAP[item.status] || STATUS_OPTIONS[0];
            const platformMeta =
              PLATFORM_MAP[item.platform] || PLATFORM_OPTIONS[0];
            return (
              <Card key={item._id} className="flex flex-col justify-between p-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                      <Badge variant="neutral">{platformMeta.label}</Badge>
                    </div>
                    <span className="flex items-center gap-1 text-xs tabular-nums text-subtle-foreground">
                      {item.publishingTime ? (
                        <Clock size={12} aria-hidden="true" />
                      ) : (
                        <Calendar size={12} aria-hidden="true" />
                      )}
                      <span>
                        {formatReadableDate(
                          item.scheduledDate,
                          item.publishingTime
                        )}
                      </span>
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-foreground break-words">
                      {item.title}
                    </h3>
                    {item.topic && (
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {item.topic}
                      </p>
                    )}
                    {item.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-subtle-foreground">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {Array.isArray(item.tags) && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {item.tags.slice(0, 5).map((tag) => (
                        <span
                          key={tag}
                          className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 text-[11px] text-muted-foreground"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.thumbnail?.imageUrl && (
                    <div className="overflow-hidden rounded-lg border border-border bg-surface-subtle">
                      <img
                        src={item.thumbnail.imageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="aspect-video w-full object-cover"
                      />
                    </div>
                  )}

                  {item.notes && (
                    <p className="rounded-[var(--radius-sm)] border border-border bg-surface-subtle px-2.5 py-2 text-xs text-muted-foreground">
                      {item.notes}
                    </p>
                  )}
                </div>

                <div className="mt-4 space-y-2.5 border-t border-border pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`planner-status-${item._id}`}
                      className="sr-only"
                    >
                      Status for {item.title}
                    </label>
                    <select
                      id={`planner-status-${item._id}`}
                      value={item.status}
                      onChange={(e) => handleQuickStatus(item, e.target.value)}
                      className="h-8 flex-1 rounded-[var(--radius-sm)] border border-control-border bg-surface px-2 text-xs text-foreground cursor-pointer"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit ${item.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
                    >
                      <Pencil size={13} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item._id)}
                      aria-label={`Delete ${item.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-surface text-danger hover:bg-danger-bg cursor-pointer"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setPrompt(item.topic || item.title);
                        onOpenGenerator?.();
                      }}
                      className="text-xs"
                    >
                      <ImageIcon size={13} aria-hidden="true" />
                      <span>Thumbnail</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setPrompt(item.topic || item.title);
                        onOpenAssistant?.();
                      }}
                      className="text-xs"
                    >
                      <Sparkles size={13} aria-hidden="true" />
                      <span>Metadata</span>
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={modalOpen}
        onClose={handleCloseModal}
        titleId="planner-modal-title"
        maxWidthClass="max-w-xl"
        className="p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
          <div>
            <h2
              id="planner-modal-title"
              className="text-base font-semibold text-foreground"
            >
              {editingItem ? "Edit planned content" : "Schedule new content"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Organize your title, topic, metadata, platform, and release timing.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Close planner dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {formError && (
          <p role="alert" className="mt-3 text-xs text-danger">
            {formError}
          </p>
        )}

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <Input
            id="planner-title"
            label="Content title"
            value={formState.title}
            onChange={(e) => updateField("title", e.target.value)}
            maxLength={140}
            placeholder="e.g. Build a Full-Stack SaaS Dashboard"
          />

          <Textarea
            id="planner-topic"
            label="Video topic & thumbnail prompt"
            rows={2}
            value={formState.topic}
            onChange={(e) => updateField("topic", e.target.value)}
            maxLength={1000}
            placeholder="Describe the core angle or thumbnail visual concept..."
          />

          <Textarea
            id="planner-description"
            label="Description (optional)"
            rows={2}
            value={formState.description}
            onChange={(e) => updateField("description", e.target.value)}
            maxLength={2000}
            placeholder="Draft your video description, hook, or timestamps..."
          />

          <Input
            id="planner-tags"
            label="Tags (comma-separated, optional)"
            value={formState.tagsText}
            onChange={(e) => updateField("tagsText", e.target.value)}
            maxLength={300}
            placeholder="e.g. youtube seo, thumbnail design, creator workflow"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="planner-platform"
                className="mb-1.5 block text-[13px] font-medium text-foreground"
              >
                Platform
              </label>
              <select
                id="planner-platform"
                value={formState.platform}
                onChange={(e) => updateField("platform", e.target.value)}
                className="h-10 w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-sm text-foreground cursor-pointer"
              >
                {PLATFORM_OPTIONS.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="planner-status"
                className="mb-1.5 block text-[13px] font-medium text-foreground"
              >
                Content status
              </label>
              <select
                id="planner-status"
                value={formState.status}
                onChange={(e) => updateField("status", e.target.value)}
                className="h-10 w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-sm text-foreground cursor-pointer"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              id="planner-date"
              label="Publishing date"
              type="date"
              value={formState.scheduledDate}
              onChange={(e) => updateField("scheduledDate", e.target.value)}
            />

            <Input
              id="planner-time"
              label="Publishing time (optional)"
              type="time"
              value={formState.publishingTime}
              onChange={(e) => updateField("publishingTime", e.target.value)}
            />
          </div>

          {history.length > 0 && (
            <div>
              <label
                htmlFor="planner-thumb"
                className="mb-1.5 block text-[13px] font-medium text-foreground"
              >
                Linked thumbnail (optional)
              </label>
              <select
                id="planner-thumb"
                value={formState.thumbnailId}
                onChange={(e) => updateField("thumbnailId", e.target.value)}
                className="h-10 w-full rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-sm text-foreground cursor-pointer"
              >
                <option value="">None linked</option>
                {history.map((t) => (
                  <option key={t._id} value={t._id}>
                    {(t.originalPrompt || "Thumbnail").slice(0, 60)} ({t.style})
                  </option>
                ))}
              </select>
            </div>
          )}

          <Textarea
            id="planner-notes"
            label="Production notes (optional)"
            rows={2}
            value={formState.notes}
            onChange={(e) => updateField("notes", e.target.value)}
            maxLength={1000}
            placeholder="Sponsor segment, B-roll reminders, call-to-action..."
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {!editingItem ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDiscardDraft}
              >
                Clear draft
              </Button>
            ) : (
              <span />
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={handleCloseModal}
              >
                Cancel
              </Button>
              <Button type="submit" loading={saving} disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingItem
                    ? "Save changes"
                    : "Save schedule"}
              </Button>
            </div>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export default ContentPlanner;
