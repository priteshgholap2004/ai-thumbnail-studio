import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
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

const STATUS_OPTIONS = [
  { id: "idea", label: "Idea", variant: "neutral" },
  { id: "scripting", label: "Scripting", variant: "info" },
  { id: "thumbnail_ready", label: "Thumbnail Ready", variant: "warning" },
  { id: "scheduled", label: "Scheduled", variant: "neutral" },
  { id: "published", label: "Published", variant: "success" },
];

const STATUS_MAP = Object.fromEntries(STATUS_OPTIONS.map((s) => [s.id, s]));

function formatDateInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function formatReadableDate(value) {
  if (!value) return "Unscheduled";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Unscheduled";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const ContentPlanner = ({ onOpenGenerator, onOpenAssistant }) => {
  const { history, setPrompt } = useThumbnail();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formTitle, setFormTitle] = useState("");
  const [formTopic, setFormTopic] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formStatus, setFormStatus] = useState("idea");
  const [formThumbId, setFormThumbId] = useState("");
  const [formNotes, setFormNotes] = useState("");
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

  const openNewModal = () => {
    setEditingItem(null);
    setFormTitle("");
    setFormTopic("");
    setFormDate("");
    setFormStatus("idea");
    setFormThumbId("");
    setFormNotes("");
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormTitle(item.title || "");
    setFormTopic(item.topic || "");
    setFormDate(formatDateInput(item.scheduledDate));
    setFormStatus(item.status || "idea");
    setFormThumbId(item.thumbnail?._id || "");
    setFormNotes(item.notes || "");
    setFormError("");
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    const trimmedTitle = formTitle.trim();
    if (!trimmedTitle) {
      setFormError("Video title is required.");
      return;
    }

    const payload = {
      title: trimmedTitle,
      topic: formTopic.trim(),
      scheduledDate: formDate || null,
      status: formStatus,
      thumbnailId: formThumbId || null,
      notes: formNotes.trim(),
    };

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
              ? "Plan upcoming YouTube uploads, link generated thumbnails, and send video topics straight into AI tools."
              : "Try another status filter or add a new planned video."
          }
          action={<Button onClick={openNewModal}>Plan your first video</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => {
            const statusMeta = STATUS_MAP[item.status] || STATUS_OPTIONS[0];
            return (
              <Card key={item._id} className="flex flex-col justify-between p-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant={statusMeta.variant}>
                      {statusMeta.label}
                    </Badge>
                    <span className="flex items-center gap-1 text-xs tabular-nums text-subtle-foreground">
                      <Calendar size={12} aria-hidden="true" />
                      <span>{formatReadableDate(item.scheduledDate)}</span>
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
                  </div>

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
        onClose={() => setModalOpen(false)}
        titleId="planner-modal-title"
        maxWidthClass="max-w-lg"
        className="p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
          <h2 id="planner-modal-title" className="text-base font-semibold text-foreground">
            {editingItem ? "Edit planned video" : "Plan new video"}
          </h2>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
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
            label="Video title"
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            maxLength={140}
            placeholder="e.g. Build a Full-Stack SaaS Dashboard"
          />

          <Textarea
            id="planner-topic"
            label="Thumbnail & content prompt"
            rows={2}
            value={formTopic}
            onChange={(e) => setFormTopic(e.target.value)}
            maxLength={1000}
            placeholder="Describe the core angle or thumbnail visual concept..."
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              id="planner-date"
              label="Target publish date"
              type="date"
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
            />

            <div>
              <label
                htmlFor="planner-status"
                className="mb-1.5 block text-[13px] font-medium text-foreground"
              >
                Workflow stage
              </label>
              <select
                id="planner-status"
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value)}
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
                value={formThumbId}
                onChange={(e) => setFormThumbId(e.target.value)}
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
            value={formNotes}
            onChange={(e) => setFormNotes(e.target.value)}
            maxLength={1000}
            placeholder="Sponsor segment, B-roll reminders, call-to-action..."
          />

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving} disabled={saving}>
              {saving ? "Saving..." : editingItem ? "Save changes" : "Add to planner"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export default ContentPlanner;
