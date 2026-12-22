import { useState } from 'react'

const TONES = ['rose', 'plum', 'burgundy', 'blush']

function pickTone(seed = '') {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0
  }
  return TONES[Math.abs(hash) % TONES.length]
}

function getInitials(name = '?') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export default function Avatar({
  url,
  name,
  size = 'md',
  tone,
  online,
  className = '',
  alt = '',
}) {
  const [failedUrl, setFailedUrl] = useState(null)
  const showImage = Boolean(url) && failedUrl !== url
  const resolvedTone = tone || pickTone(name || '?')

  return (
    <span className={`avatar avatar-${size} avatar-${resolvedTone} ${className}`.trim()}>
      {showImage ? (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
      {typeof online === 'boolean' && (
        <span
          className={`avatar-presence${online ? ' avatar-presence-online' : ''}`}
          aria-hidden="true"
        />
      )}
    </span>
  )
}

