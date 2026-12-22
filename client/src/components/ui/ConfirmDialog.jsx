import GlassDialog from './GlassDialog.jsx'

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <GlassDialog
      open={open}
      onClose={onCancel}
      titleId="confirm-dialog-title"
      eyebrow={destructive ? 'CONFIRM ACTION' : 'PLEASE CONFIRM'}
      title={title}
      description={message}
      className="confirm-dialog"
      disableClose={busy}
      closeLabel="Cancel"
    >
      <div className="confirm-dialog-actions">
        <button
          type="button"
          className="btn btn-quiet"
          onClick={onCancel}
          disabled={busy}
          data-autofocus
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`btn ${destructive ? 'btn-danger' : 'btn-primary'}`}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </GlassDialog>
  )
}

