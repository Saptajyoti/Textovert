import { ArrowLeft, Search, Users } from 'lucide-react'
import Avatar from '../../components/ui/Avatar.jsx'

export default function ThreadHeader({
  conversation,
  groupMemberCount,
  partnerDisplayName,
  partnerOnline,
  typingLabel,
  connection,
  searchOpen,
  onBack,
  onToggleSearch,
  onOpenGroupDetails,
}) {
  const isGroup = conversation.kind === 'group'

  let statusText
  if (isGroup) {
    statusText = typingLabel || `${conversation.member_count || groupMemberCount} members`
  } else if (typingLabel) {
    statusText = typingLabel
  } else if (partnerOnline === null) {
    statusText = connection === 'connected'
      ? 'Checking status…'
      : connection === 'reconnecting'
        ? 'Reconnecting…'
        : connection === 'disconnected'
          ? 'Status unavailable'
          : 'Connecting…'
  } else {
    statusText = partnerOnline ? 'Online' : 'Offline'
  }

  return (
    <header className="chat-header glass-pane">
      <button
        type="button"
        className="mobile-back icon-btn"
        onClick={onBack}
        aria-label="Back to conversations"
      >
        <ArrowLeft size={20} aria-hidden="true" />
      </button>

      <Avatar
        url={conversation.avatar_url}
        name={conversation.title || partnerDisplayName || 'Private conversation'}
        size="sm"
        online={!isGroup && partnerOnline !== null ? Boolean(partnerOnline) : undefined}
      />

      <div className="chat-header-copy">
        <strong>{conversation.title || 'Private conversation'}</strong>
        <small className="presence-status" role="status" aria-live="polite">
          {!isGroup && <i className={`presence-dot${partnerOnline ? ' presence-online' : ''}`} aria-hidden="true" />}
          {statusText}
        </small>
      </div>

      <button
        type="button"
        className={`icon-btn${searchOpen ? ' icon-btn-active' : ''}`}
        onClick={onToggleSearch}
        aria-label={searchOpen ? 'Close message search' : 'Search messages'}
        title="Search messages"
      >
        <Search size={18} aria-hidden="true" />
      </button>

      {isGroup && (
        <button
          type="button"
          className="icon-btn"
          aria-label="Group information and members"
          title="Group information and members"
          onClick={onOpenGroupDetails}
        >
          <Users size={19} aria-hidden="true" />
        </button>
      )}
    </header>
  )
}
