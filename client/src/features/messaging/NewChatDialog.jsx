import { LoaderCircle, Search } from 'lucide-react'
import Avatar from '../../components/ui/Avatar.jsx'
import GlassDialog from '../../components/ui/GlassDialog.jsx'

export default function NewChatDialog({
  open,
  usernameSearch,
  lookupLoading,
  lookupResult,
  invitationSending,
  invitationError,
  invitationNotice,
  onClose,
  onUsernameChange,
  onLookup,
  onInvite,
  onOpenExisting,
}) {
  return (
    <GlassDialog
      open={open}
      onClose={onClose}
      titleId="new-chat-title"
      eyebrow="PRIVATE CONVERSATION"
      title="Find someone."
      description="Search by exact username. Only the matching username and display name are shown."
      closeLabel="Close new conversation"
    >
      <form className="new-chat-search" onSubmit={onLookup}>
        <label className="field">
          <span>Username</span>
          <span className="input-wrap">
            <Search size={17} aria-hidden="true" />
            <input
              value={usernameSearch}
              onChange={(event) => onUsernameChange(event.target.value)}
              placeholder="e.g. maya_chen"
              autoComplete="off"
              minLength={3}
              maxLength={32}
              pattern="[a-zA-Z0-9_]{3,32}"
              required
              data-autofocus
            />
          </span>
        </label>
        <button className="btn btn-primary" type="submit" disabled={lookupLoading}>
          {lookupLoading && <LoaderCircle className="loading-icon" size={15} aria-hidden="true" />}
          {lookupLoading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {invitationError && <p className="form-notice" role="alert" style={{ marginTop: 12 }}>{invitationError}</p>}
      {invitationNotice && <p className="form-notice form-notice-success" role="status" style={{ marginTop: 12 }}>{invitationNotice}</p>}

      {lookupResult && (
        <div className="user-lookup-result glass-tint">
          <Avatar name={lookupResult.display_name || lookupResult.username} size="md" />
          <span className="lookup-copy">
            <strong>{lookupResult.display_name || lookupResult.username}</strong>
            <small>@{lookupResult.username}</small>
          </span>
          {lookupResult.relationship === 'existing' ? (
            <button
              className="lookup-action"
              type="button"
              onClick={() => onOpenExisting(lookupResult.conversation_id)}
            >
              Open chat
            </button>
          ) : lookupResult.relationship === 'invitation_sent' ? (
            <span className="lookup-state">Invitation sent</span>
          ) : lookupResult.relationship === 'invitation_received' ? (
            <span className="lookup-state">See incoming invite</span>
          ) : (
            <button
              className="lookup-action"
              type="button"
              onClick={onInvite}
              disabled={invitationSending}
            >
              {invitationSending
                ? 'Sending…'
                : lookupResult.relationship === 'invitation_rejected' ? 'Invite again' : 'Invite'}
            </button>
          )}
        </div>
      )}

      <p className="username-privacy-note">
        Username search is exact and rate-limited. Email addresses are never revealed.
      </p>
    </GlassDialog>
  )
}

