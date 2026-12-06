import { useEffect } from 'react';

export interface ConfirmDiscardModalProps {
  message: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDiscardModal({
  message,
  onConfirm,
  onCancel,
}: ConfirmDiscardModalProps) {
  useEffect(() => {
    if (!message) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [message, onCancel]);

  if (!message) {
    return null;
  }

  return (
    <div
      className="cadence-quickopen-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Unsaved changes"
        className="cadence-confirm-dialog"
      >
        <p className="cadence-confirm-message">{message}</p>
        <div className="cadence-confirm-actions">
          <button type="button" className="cadence-confirm-btn" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="cadence-confirm-btn cadence-confirm-btn-danger"
            onClick={onConfirm}
            autoFocus
          >
            Discard
          </button>
        </div>
      </div>
    </div>
  );
}
