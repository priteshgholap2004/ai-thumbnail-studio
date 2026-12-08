import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import Dialog from "../ui/Dialog";
import Button from "../ui/Button";

const DeleteModal = ({ open, onClose, onConfirm }) => {
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    if (deleting) return;
    try {
      setDeleting(true);
      await onConfirm();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={deleting ? () => {} : onClose}
      titleId="delete-modal-title"
      maxWidthClass="max-w-sm"
    >
      <div className="flex flex-col items-center text-center">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-danger-bg text-danger">
          <AlertTriangle size={20} strokeWidth={1.75} aria-hidden="true" />
        </div>

        <h2
          id="delete-modal-title"
          className="text-base font-semibold text-foreground"
        >
          Delete thumbnail?
        </h2>

        <p className="mt-1.5 text-sm text-muted-foreground">
          This permanently removes the thumbnail from your history and cloud storage.
        </p>

        <div className="mt-6 flex w-full gap-2.5">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={deleting}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            variant="solidDestructive"
            loading={deleting}
            onClick={handleConfirm}
            className="flex-1"
          >
            {deleting ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};

export default DeleteModal;
