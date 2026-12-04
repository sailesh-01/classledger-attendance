/**
 * Static, layered CSS/SVG backdrop inside a single fixed layer so it never repaints on scroll.
 * Pre-softened radial gradients keep GPU blur layers at 0 for older devices (e.g. Android 8.1).
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      style={{
        background:
          'linear-gradient(145deg, var(--bg-grad-from) 0%, var(--bg-grad-via) 50%, var(--bg-grad-to) 100%)',
      }}
    >
      {/* Decorative layers hidden when Reduce effects is enabled */}
      <div className="absolute inset-0 [.reduce-effects_&]:hidden">
        {/* 3 large softly feathered color shapes at distinct corners */}
        <div
          className="absolute -left-28 -top-24 h-[28rem] w-[28rem] rounded-full"
          style={{
            background: 'radial-gradient(circle, var(--bg-shape-blue) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute -right-24 top-1/4 h-[30rem] w-[30rem] rounded-full"
          style={{
            background: 'radial-gradient(circle, var(--bg-shape-secondary) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute -bottom-28 left-1/4 h-[26rem] w-[26rem] rounded-full"
          style={{
            background: 'radial-gradient(circle, var(--bg-shape-amber) 0%, transparent 70%)',
          }}
        />

        {/* Subtle dot grid (3-5% opacity) */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(var(--bg-grid-dot) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        {/* Scattered faint education doodles (4-6% opacity, non-uniform 380x380 tile) */}
        <svg
          className="absolute inset-0 h-full w-full"
          xmlns="http://www.w3.org/2000/svg"
          style={{ color: 'var(--bg-doodle-stroke)' }}
        >
          <defs>
            <pattern id="edu-doodles" width="380" height="380" patternUnits="userSpaceOnUse">
              {/* Pencil */}
              <g transform="translate(36 42) rotate(-22)" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M0 18 L18 0 L24 6 L6 24 L0 24 Z" />
                <path d="M14 4 L20 10" />
              </g>
              {/* Open book */}
              <g transform="translate(215 34) rotate(12)" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 6 C8 3, 13 4, 15 7 C17 4, 22 3, 28 6 V22 C22 19, 17 20, 15 23 C13 20, 8 19, 2 22 Z" />
                <path d="M15 7 V23" />
              </g>
              {/* Graduation cap */}
              <g transform="translate(112 162) rotate(-10)" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 10 L16 4 L30 10 L16 16 Z" />
                <path d="M7 13 V20 C7 22, 25 22, 25 20 V13" />
                <path d="M28 11 V19" />
              </g>
              {/* Ruler */}
              <g transform="translate(292 178) rotate(28)" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <rect x="0" y="0" width="30" height="10" rx="1.5" />
                <path d="M6 0 V4 M12 0 V6 M18 0 V4 M24 0 V6" />
              </g>
              {/* Notebook */}
              <g transform="translate(46 286) rotate(14)" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="2" width="20" height="24" rx="2" />
                <path d="M2 8 H6 M2 14 H6 M2 20 H6 M10 9 H19 M10 14 H19 M10 19 H16" />
              </g>
              {/* Small pencil/book accent */}
              <g transform="translate(248 296) rotate(-16)" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 14 L14 2 L19 7 L7 19 L2 19 Z" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#edu-doodles)" />
        </svg>
      </div>
    </div>
  );
}
