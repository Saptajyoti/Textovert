import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { FileText, Paperclip, Send, X } from 'lucide-react'
import { formatFileSize } from '../conversations/attachments.js'
import { useGlassSheen } from '../../hooks/useGlassSheen.js'

const MAX_LENGTH = 10000

/**
 * Isolated Composer Capsule (.glass-lens + optional Chromium SVG lens refraction).
 * Owns its own `draft` state so typing a character NEVER re-renders the sidebar or thread.
 * Supports multi-line drafting (Shift+Enter newline, Enter sends).
 */
export default function ComposerCapsule({
  ref,
  partnerLabel,
  replyTarget,
  pendingAttachment,
  uploadProgress,
  sending,
  loadingMessages,
  connected,
  onClearReply,
  onChooseFile,
  onCancelUpload,
  onTypingChange,
  onSubmitMessage,
}) {
  const [draft, setDraft] = useState('')
  const textareaRef = useRef(null)
  const fileInputRef = useRef(null)
  const previewUrlRef = useRef(null)
  const sheen = useGlassSheen()

  useImperativeHandle(ref, () => ({
    setDraftText(value) {
      setDraft(value)
    },
    clear() {
      setDraft('')
      if (textareaRef.current) textareaRef.current.style.height = 'auto'
    },
  }), [])

  // Parent passes key={activeId} to reset composer state cleanly on conversation switch.

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
    }
  }, [])

  function setPreviewElement(element) {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    if (element && pendingAttachment?.metadata.type === 'image') {
      const url = URL.createObjectURL(pendingAttachment.file)
      previewUrlRef.current = url
      element.src = url
    }
  }

  function resizeTextarea(element) {
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 150)}px`
  }

  function handleChange(event) {
    const value = event.target.value
    setDraft(value)
    resizeTextarea(event.target)
    onTypingChange(value)
  }

  function submitCurrent() {
    const body = draft.trim()
    if ((!body && !pendingAttachment) || sending || !connected) return
    onSubmitMessage(body, () => {
      setDraft('')
      if (textareaRef.current) textareaRef.current.style.height = 'auto'
    }, (restoredText) => {
      setDraft(restoredText)
    })
  }

  function handleSubmit(event) {
    event.preventDefault()
    submitCurrent()
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submitCurrent()
    }
  }

  const charCount = [...draft].length
  const overLimit = charCount > MAX_LENGTH
  const nearLimit = charCount > MAX_LENGTH * 0.9

  return (
    <>
      {replyTarget && (
        <div className="reply-composer-preview glass-tint">
          <span>
            <strong>Replying to {partnerLabel}</strong>
            <small>
              {replyTarget.message_type === 'text' ? replyTarget.body : replyTarget.attachment_name || 'Attachment'}
            </small>
          </span>
          <button type="button" className="icon-btn" onClick={onClearReply} aria-label="Cancel reply">
            <X size={16} />
          </button>
        </div>
      )}

      {pendingAttachment && (
        <div className="attachment-preview glass-tint">
          {pendingAttachment.metadata.type === 'image' ? (
            <img
              className="attachment-preview-image"
              ref={setPreviewElement}
              alt={`Preview of ${pendingAttachment.file.name}`}
            />
          ) : (
            <span className="attachment-file-icon"><FileText size={17} aria-hidden="true" /></span>
          )}
          <span className="attachment-file-copy">
            <strong>{pendingAttachment.file.name}</strong>
            <small>
              {formatFileSize(pendingAttachment.file.size)}
              {sending ? ` · Uploading ${uploadProgress}%` : ''}
            </small>
          </span>
          {sending && <span className="upload-progress" role="status">{uploadProgress}%</span>}
          <button
            type="button"
            className="icon-btn"
            onClick={onCancelUpload}
            aria-label={sending ? 'Cancel upload' : 'Remove attachment'}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="composer-shell">
        <form
          className="composer glass-lens glass-grain glass-refract sheen-surface"
          onSubmit={handleSubmit}
          {...sheen}
        >
          <span className="sheen-layer" aria-hidden="true" />
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={onChooseFile}
            tabIndex="-1"
            aria-label="Choose image or document"
          />
          <button
            type="button"
            className="composer-icon"
            aria-label="Attach image or file"
            title="Attach image or file"
            onClick={() => fileInputRef.current?.click()}
            disabled={sending || Boolean(pendingAttachment)}
          >
            <Paperclip size={19} aria-hidden="true" />
          </button>

          <div className="composer-input-wrap">
            <textarea
              ref={textareaRef}
              className="composer-input custom-scroll"
              value={draft}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              rows={1}
              aria-label="Message"
              placeholder="Write a message… (Shift+Enter for new line)"
              maxLength={MAX_LENGTH}
              disabled={loadingMessages || sending}
            />
          </div>

          {charCount > 0 && (
            <span
              className={`message-length${overLimit ? ' message-length-error' : nearLimit ? ' message-length-warn' : ''}`}
            >
              {charCount}/{MAX_LENGTH}
            </span>
          )}

          <button
            type="submit"
            className="send-button"
            aria-label="Send message"
            title="Send message"
            disabled={sending || overLimit || (!draft.trim() && !pendingAttachment) || !connected}
          >
            <Send size={17} aria-hidden="true" />
          </button>
        </form>
      </div>
    </>
  )
}
