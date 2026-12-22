import { Check, CheckCheck, Copy, MessageSquareReply, SmilePlus } from 'lucide-react'
import Avatar from '../../components/ui/Avatar.jsx'
import MessageAttachment from '../conversations/MessageAttachment.jsx'

const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏']

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}

export default function MessageBubble({
  message,
  mine,
  isGroup,
  senderName,
  senderAvatarUrl,
  replySender,
  memberCount,
  isHighlighted,
  isFirstUnread,
  isNew,
  reactionPickerOpen,
  onRegisterRef,
  onNavigateToMessage,
  onReply,
  onCopy,
  onToggleReactionPicker,
  onToggleReaction,
}) {
  const readCount = message.read_count || (message.read ? 1 : 0)
  const recipientCount = message.recipient_count || Math.max(0, (memberCount || 1) - 1)
  const receiptLabel = isGroup && message.read
    ? `Read by ${readCount} group member${readCount === 1 ? '' : 's'}`
    : message.read ? 'Read' : 'Sent'
  const receiptTitle = isGroup && message.read
    ? `Read by ${readCount} of ${recipientCount} members`
    : message.read ? 'Read' : 'Sent'

  return (
    <div
      className={`message-row${mine ? ' message-mine' : ''}${isHighlighted ? ' message-highlight' : ''}${isNew ? ' message-row-new' : ''}`}
      ref={onRegisterRef}
    >
      {isFirstUnread && (
        <div className="unread-divider"><span />Unread messages<span /></div>
      )}

      <div className={`message-bubble${mine ? ' message-bubble-mine' : ''}${message.pending ? ' message-pending' : ''}`}>
        {isGroup && !mine && (
          <div className="group-message-sender">
            <Avatar url={senderAvatarUrl} name={senderName} size="xs" />
            <strong>{senderName}</strong>
          </div>
        )}

        {message.reply_to_id && (
          <button
            type="button"
            className="reply-preview"
            onClick={() => message.reply && onNavigateToMessage(message.reply.id)}
            disabled={!message.reply}
            aria-label={message.reply ? `Go to reply from ${replySender}` : 'Original message unavailable'}
          >
            <strong>{message.reply ? replySender : 'Original message unavailable'}</strong>
            <span>
              {message.reply
                ? message.reply.deleted_at
                  ? 'This message is unavailable'
                  : message.reply.message_type !== 'text'
                    ? message.reply.attachment_name || 'Attachment'
                    : message.reply.body
                : 'This message may have been deleted.'}
            </span>
          </button>
        )}

        {message.deleted_at ? (
          <p className="deleted-message">This message is unavailable.</p>
        ) : message.message_type === 'image' || message.message_type === 'file' ? (
          <>
            {!message.pending && <MessageAttachment message={message} />}
            {message.pending && <span className="attachment-pending">{message.attachment_name}</span>}
            {message.body !== message.attachment_name && <p>{message.body}</p>}
          </>
        ) : (
          <p>{message.body}</p>
        )}

        <small className="message-meta">
          {message.pending ? 'Sending…' : formatTime(message.created_at)}
          {mine && !message.pending && (
            <span className="message-receipt" role="img" aria-label={receiptLabel} title={receiptTitle}>
              {message.read ? <CheckCheck size={13} aria-hidden="true" /> : <Check size={13} aria-hidden="true" />}
            </span>
          )}
        </small>

        <div className="message-actions">
          <button type="button" onClick={() => onReply(message)} aria-label="Reply to message" title="Reply">
            <MessageSquareReply size={14} />
          </button>
          <button type="button" onClick={() => onCopy(message.body)} aria-label="Copy message text" title="Copy message">
            <Copy size={14} />
          </button>
          <button
            type="button"
            onClick={() => onToggleReactionPicker(message.id)}
            aria-label="React to message"
            title="Add a reaction"
          >
            <SmilePlus size={14} />
          </button>
        </div>

        {message.reactions?.length > 0 && (
          <div className="message-reactions" aria-label="Message reactions">
            {message.reactions.map((entry) => (
              <button
                type="button"
                key={entry.reaction}
                className={`reaction-chip${entry.mine ? ' reaction-selected' : ''}`}
                onClick={() => onToggleReaction(message, entry.reaction)}
                aria-label={`${entry.reaction}, ${entry.count} reactions`}
                aria-pressed={entry.mine}
                title={`${entry.reaction} · ${entry.count}`}
              >
                {entry.reaction}<span>{entry.count}</span>
              </button>
            ))}
          </div>
        )}

        {reactionPickerOpen && (
          <div className="reaction-picker glass-crystal" aria-label="Choose a reaction">
            {REACTIONS.map((reaction) => (
              <button
                type="button"
                key={reaction}
                onClick={() => onToggleReaction(message, reaction, true)}
                aria-label={`React with ${reaction}`}
                title={reaction}
              >
                {reaction}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

