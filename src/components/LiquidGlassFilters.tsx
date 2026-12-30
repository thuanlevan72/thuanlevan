/**
 * Static optical lens displacement filter for selective Liquid Glass refraction
 * on floating chrome (header, hero dark glass badge, sliding segmented thumb).
 *
 * Uses a static inline SVG data URI displacement map (zero realtime feTurbulence,
 * zero external network requests, fully compatible with img-src 'self' data:).
 * Center ~72% stays neutral #808080 so text remains razor-sharp while outer edges
 * refract subtly like curved optical glass.
 *
 * Note: Never apply display:none to this SVG — browsers skip filters inside
 * display:none subtrees.
 */
const LENS_DISPLACEMENT_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" preserveAspectRatio="none">' +
      '<defs>' +
        '<linearGradient id="rx" x1="0%" y1="0%" x2="100%" y2="0%">' +
          '<stop offset="0%" stop-color="#3c8080"/>' +
          '<stop offset="14%" stop-color="#808080"/>' +
          '<stop offset="86%" stop-color="#808080"/>' +
          '<stop offset="100%" stop-color="#c48080"/>' +
        '</linearGradient>' +
        '<linearGradient id="gy" x1="0%" y1="0%" x2="0%" y2="100%">' +
          '<stop offset="0%" stop-color="#803c80"/>' +
          '<stop offset="16%" stop-color="#808080"/>' +
          '<stop offset="84%" stop-color="#808080"/>' +
          '<stop offset="100%" stop-color="#80c480"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<rect width="120" height="120" fill="#808080"/>' +
      '<rect width="120" height="120" fill="url(#rx)" style="mix-blend-mode:normal" opacity="0.65"/>' +
      '<rect width="120" height="120" fill="url(#gy)" opacity="0.5"/>' +
    '</svg>'
  );

export function LiquidGlassFilters() {
  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      focusable="false"
      style={{
        position: 'fixed',
        width: 0,
        height: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <filter
          id="liquid-glass-lens"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={LENS_DISPLACEMENT_DATA_URI}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lensMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lensMap"
            scale="6"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
