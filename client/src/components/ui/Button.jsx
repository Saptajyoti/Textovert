import { useGlassSheen } from '../../hooks/useGlassSheen.js'

export default function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  sheen = true,
  ...props
}) {
  const sheenHandlers = useGlassSheen()
  const useSheen = sheen && (variant === 'primary' || variant === 'glass')

  return (
    <button
      className={`btn btn-${variant} btn-${size}${useSheen ? ' sheen-surface' : ''} ${className}`.trim()}
      {...(useSheen ? sheenHandlers : {})}
      {...props}
    >
      {useSheen && <span className="sheen-layer" aria-hidden="true" />}
      <span className="btn-content">{children}</span>
    </button>
  )
}

