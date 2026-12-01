import { hero } from "@/data/content";

/**
 * Static isometric drawing of the stack. Shown while the 3D scene loads,
 * when WebGL is unavailable, and if the 3D scene ever fails.
 */
export function StackFallback({ className }: { className?: string }) {
  const layers = [...hero.layers].reverse(); // top → bottom: APP, API, DATABASE
  return (
    <svg viewBox="0 0 400 420" className={className} role="img" aria-label="Illustration of a stack: app, API and database layers">
      <defs>
        <linearGradient id="fb-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f5bff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#2f5bff" stopOpacity="0.06" />
        </linearGradient>
        <radialGradient id="fb-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#2f5bff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#2f5bff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="210" r="190" fill="url(#fb-glow)" />
      {[0, 1, 2, 3].map((c) => (
        <line
          key={c}
          x1={[70, 330, 200, 200][c]}
          x2={[70, 330, 200, 200][c]}
          y1={[90, 90, 30, 150][c]}
          y2={[330, 330, 270, 390][c]}
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeDasharray="3 5"
        />
      ))}
      {layers.map((label, i) => {
        const y = 40 + i * 120;
        return (
          <g key={label} transform={`translate(0 ${y})`}>
            <path d="M200 0 L340 60 L200 120 L60 60 Z" fill="url(#fb-glass)" stroke="#2f5bff" strokeWidth="1.4" />
            <path d="M60 60 L60 76 L200 136 L340 76 L340 60" fill="none" stroke="#2f5bff" strokeOpacity="0.6" strokeWidth="1.2" />
            <path d="M200 26 L290 62 L200 98 L110 62 Z" fill={i === 2 ? "#ff7a1a" : "#2f5bff"} fillOpacity="0.35" />
            <text x="200" y="66" textAnchor="middle" fontFamily="var(--font-jetbrains), monospace" fontSize="15" letterSpacing="2" fill="currentColor">
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
