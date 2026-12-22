import { useEffect } from 'react'

/**
 * Progressive-enhancement SVG optical refraction filter.
 * Honest browser limitation: backdrop-filter: url(#filter) only works reliably in
 * Chromium-based browsers. Safari & Firefox ignore or drop it, so we only set
 * data-svg-refract="true" on Chromium engines; all other browsers receive our
 * layered CSS Fresnel + tint glass fallback cleanly.
 */
function supportsSvgBackdropRefraction() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const isChromium = /Chrome\/|Chromium\/|Edg\//.test(ua) && !/OPR\//.test(ua)
  const isIos = /iPhone|iPad|iPod/.test(ua)
  return isChromium && !isIos && CSS.supports('backdrop-filter', 'blur(12px)')
}

export default function GlassFilters() {
  useEffect(() => {
    if (supportsSvgBackdropRefraction()) {
      document.documentElement.setAttribute('data-svg-refract', 'true')
    }
    return () => {
      document.documentElement.removeAttribute('data-svg-refract')
    }
  }, [])

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      <defs>
        <filter id="textovert-lens-refract" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.014 0.018"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feGaussianBlur in="noise" stdDeviation="2.5" result="smoothNoise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="smoothNoise"
            scale="6"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  )
}

