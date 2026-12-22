import { useCallback, useRef } from 'react'

/**
 * Local, GPU-composited pointer specular sheen.
 * Updates CSS custom properties strictly on the hovered element (NEVER :root),
 * moving a single radial overlay via transform: translate3d without repainting
 * backdrop-filter. Automatically inactive on coarse/touch pointers.
 */
export function useGlassSheen() {
  const frameRef = useRef(0)

  const onPointerMove = useCallback((event) => {
    if (event.pointerType === 'touch') return
    const target = event.currentTarget
    const rect = target.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    window.cancelAnimationFrame(frameRef.current)
    frameRef.current = window.requestAnimationFrame(() => {
      target.style.setProperty('--sx', `${x}px`)
      target.style.setProperty('--sy', `${y}px`)
      target.style.setProperty('--so', '1')
    })
  }, [])

  const onPointerLeave = useCallback((event) => {
    window.cancelAnimationFrame(frameRef.current)
    event.currentTarget.style.setProperty('--so', '0')
  }, [])

  return { onPointerMove, onPointerLeave }
}

