import { LoaderCircle, Search, SearchX, X } from 'lucide-react'

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}

function highlightMatch(text, searchTerm) {
  const index = text.toLowerCase().indexOf(searchTerm.toLowerCase())
  if (index < 0 || !searchTerm) return text
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + searchTerm.length)}</mark>
      {text.slice(index + searchTerm.length)}
    </>
  )
}

export default function SearchDrawer({
  open,
  value,
  loading,
  error,
  results,
  hasMore,
  onChange,
  onClose,
  onSelectResult,
}) {
  if (!open) return null

  return (
    <section className="message-search-panel glass-pane" aria-label="Search messages">
      <div className="message-search-input">
        <Search size={16} aria-hidden="true" />
        <input
          value={value}
          onChange={(event) => onChange(event.target.value.slice(0, 120))}
          placeholder="Search in this conversation"
          aria-label="Search message text"
          autoFocus
        />
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search">
          <X size={16} />
        </button>
      </div>
      <div className="message-search-results custom-scroll" aria-live="polite">
        {loading ? (
          <p className="search-status">
            <LoaderCircle className="loading-icon" size={15} aria-hidden="true" /> Searching…
          </p>
        ) : error ? (
          <p className="search-status search-error" role="alert">{error}</p>
        ) : !value.trim() ? (
          <p className="search-status">Search message text in this conversation.</p>
        ) : results.length ? results.map((result) => (
          <button
            type="button"
            className="message-search-result"
            key={result.id}
            onClick={() => onSelectResult(result.id)}
          >
            <span>
              {result.message_type === 'text'
                ? highlightMatch(result.body, value.trim())
                : result.attachment_name}
            </span>
            <small>{formatTime(result.created_at)}</small>
          </button>
        )) : (
          <p className="search-status"><SearchX size={15} aria-hidden="true" /> No matching messages.</p>
        )}
        {!loading && hasMore && (
          <small className="search-limit-note">Showing the 40 most recent matches.</small>
        )}
      </div>
    </section>
  )
}

