import { Bell, MessageCircle, Settings2, Users } from 'lucide-react'
import Brand from '../../components/common/Brand.jsx'
import Avatar from '../../components/ui/Avatar.jsx'
import ThemeToggle from '../../components/ui/ThemeToggle.jsx'

export default function GlassRail({
  user,
  notificationsOpen,
  notificationSettingsOpen,
  unreadNotificationCount,
  showUnreadBadge,
  onSelectMessages,
  onOpenGroupCreate,
  onToggleNotifications,
  onOpenSettings,
}) {
  const userName = user?.user_metadata?.username || user?.email || '?'

  return (
    <aside className="app-rail glass-pane" aria-label="Primary navigation">
      <Brand compact />

      <button
        type="button"
        className={`rail-action${!notificationsOpen && !notificationSettingsOpen ? ' rail-action-active' : ''}`}
        aria-label="Messages"
        title="Messages"
        onClick={onSelectMessages}
      >
        <MessageCircle size={20} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="rail-action"
        aria-label="Create a group"
        title="Create a group"
        onClick={onOpenGroupCreate}
      >
        <Users size={20} aria-hidden="true" />
      </button>

      <div className="rail-spacer" />

      <ThemeToggle />

      <button
        type="button"
        className={`rail-action${notificationsOpen ? ' rail-action-active' : ''}`}
        aria-label={`Notifications${unreadNotificationCount ? `, ${unreadNotificationCount} unread` : ''}`}
        aria-expanded={notificationsOpen}
        title="Notifications"
        onClick={onToggleNotifications}
      >
        <Bell size={19} aria-hidden="true" />
        {showUnreadBadge && unreadNotificationCount > 0 && (
          <span className="rail-badge">
            {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
          </span>
        )}
      </button>

      <button
        type="button"
        className={`rail-action${notificationSettingsOpen ? ' rail-action-active' : ''}`}
        aria-label="Notification settings"
        title="Notification settings"
        onClick={onOpenSettings}
      >
        <Settings2 size={19} aria-hidden="true" />
      </button>

      <Avatar name={userName} size="sm" tone="burgundy" />
    </aside>
  )
}

