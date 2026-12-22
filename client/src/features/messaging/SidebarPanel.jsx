import { Bell, LogOut, Search, Settings2, SquarePen, Users } from 'lucide-react'
import Avatar from '../../components/ui/Avatar.jsx'
import ThemeToggle from '../../components/ui/ThemeToggle.jsx'

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}

export default function SidebarPanel({
  user,
  query,
  onQueryChange,
  conversations,
  filteredConversations,
  activeId,
  unreadCounts,
  loadingConversations,
  invitations,
  respondingInvitationId,
  invitationNotice,
  invitationError,
  unreadNotificationCount,
  showUnreadBadge,
  logoutError,
  onOpenConversation,
  onOpenNewChat,
  onOpenGroupCreate,
  onToggleNotifications,
  onOpenSettings,
  onInvitationResponse,
  onSignOut,
}) {
  const userName = user?.user_metadata?.username || user?.email || '?'

  return (
    <section className="conversation-panel glass-pane" aria-label="Conversations">
      <header className="panel-header">
        <div className="panel-header-title">
          <span className="eyebrow">YOUR SPACE</span>
          <h1>Messages</h1>
        </div>
        <div className="panel-header-actions">
          <div className="mobile-only-controls">
            <ThemeToggle />
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleNotifications}
              aria-label={`Notifications${unreadNotificationCount ? `, ${unreadNotificationCount} unread` : ''}`}
              title="Notifications"
            >
              <Bell size={18} aria-hidden="true" />
              {showUnreadBadge && unreadNotificationCount > 0 && (
                <span className="rail-badge">
                  {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                </span>
              )}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenSettings}
              aria-label="Notification settings"
              title="Notification settings"
            >
              <Settings2 size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenGroupCreate}
              aria-label="Create a group"
              title="Create a group"
            >
              <Users size={18} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Start a private conversation"
            title="Start a private conversation"
            onClick={onOpenNewChat}
          >
            <SquarePen size={19} aria-hidden="true" />
          </button>
        </div>
      </header>

      <label className="search-field">
        <Search size={16} aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search conversations"
          aria-label="Search conversations"
        />
      </label>

      <div className="conversation-heading">
        <span>Recent</span>
        <span>{filteredConversations.length}</span>
      </div>

      <div className="conversation-list custom-scroll">
        {invitationNotice && <p className="invite-notice" role="status">{invitationNotice}</p>}
        {invitationError && <p className="invite-error" role="alert">{invitationError}</p>}

        {invitations.length > 0 && (
          <section className="incoming-invitations" aria-label="Incoming invitations">
            <h2>Invitations <span>{invitations.length}</span></h2>
            {invitations.map((invitation) => (
              <article
                className="invitation-card glass-tint"
                id={`invitation-${invitation.invitation_id}`}
                key={invitation.invitation_id}
              >
                <div className="invitation-copy">
                  <strong>{invitation.inviter_display_name || invitation.inviter_username}</strong>
                  <small>@{invitation.inviter_username} invited you</small>
                </div>
                <div className="invitation-actions">
                  <button
                    type="button"
                    className="invitation-accept"
                    onClick={() => onInvitationResponse(invitation.invitation_id, 'accept')}
                    disabled={Boolean(respondingInvitationId)}
                  >
                    {respondingInvitationId === invitation.invitation_id ? '…' : 'Accept'}
                  </button>
                  <button
                    type="button"
                    className="invitation-reject"
                    onClick={() => onInvitationResponse(invitation.invitation_id, 'reject')}
                    disabled={Boolean(respondingInvitationId)}
                  >
                    Decline
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}

        {loadingConversations ? (
          <div className="conversation-skeleton-list" role="status" aria-label="Loading conversations" aria-busy="true">
            {Array.from({ length: 5 }, (_, index) => (
              <div className="conversation-skeleton" key={index} aria-hidden="true">
                <span className="skeleton-avatar" />
                <span className="skeleton-copy"><i /><i /></span>
              </div>
            ))}
          </div>
        ) : filteredConversations.length ? filteredConversations.map((conversation) => {
          const unread = unreadCounts[conversation.id] || 0
          return (
            <button
              type="button"
              className={`conversation-item${activeId === conversation.id ? ' conversation-active' : ''}${unread ? ' conversation-unread' : ''}`}
              key={conversation.id}
              onClick={() => onOpenConversation(conversation.id)}
            >
              <Avatar
                url={conversation.avatar_url}
                name={conversation.title || 'Private conversation'}
                size="md"
              />
              <span className="conversation-copy">
                <strong>{conversation.title || 'Private conversation'}</strong>
                <small>
                  {conversation.kind === 'private'
                    ? 'Private conversation'
                    : `Group · ${conversation.member_count} members${conversation.muted ? ' · muted' : ''}`}
                </small>
              </span>
              <span className="conversation-meta">
                <small>{formatTime(conversation.updated_at)}</small>
                {unread > 0 && (
                  <span
                    className="conversation-unread-badge"
                    aria-label={`${unread} unread messages`}
                  >
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </span>
            </button>
          )
        }) : (
          <p className="no-results">
            {query ? 'No conversations match that search.' : 'No conversations yet. Start a private chat or group.'}
          </p>
        )}
      </div>

      {!loadingConversations && (
        <div className="panel-bottom-note">
          <span><i aria-hidden="true" /> Private &amp; group chats</span>
          <small>{conversations.length} total</small>
        </div>
      )}

      <div className="profile-card glass-tint">
        <Avatar name={userName} size="sm" tone="burgundy" />
        <span className="profile-card-copy">
          <strong>{user?.user_metadata?.username || 'Your profile'}</strong>
          <small>{user?.email}</small>
          {logoutError && <small className="profile-error" role="alert">{logoutError}</small>}
        </span>
        <button
          className="icon-btn"
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={17} aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}

