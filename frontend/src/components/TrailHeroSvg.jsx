import { motion, useReducedMotion } from "framer-motion";

export default function TrailHeroSvg() {
  const reducedMotion = useReducedMotion();

  const milestones = [
    { x: 64, y: 196, color: "var(--stage-1)", label: "1 Foundations", delay: 0.3 },
    { x: 178, y: 122, color: "var(--stage-2)", label: "2 Core Skills", delay: 0.65 },
    { x: 294, y: 48, color: "var(--stage-3)", label: "3 Capstone", delay: 1.0 },
  ];

  return (
    <div
      className="relative flex items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5"
      aria-label="Three-stage learning path illustration"
    >
      <svg
        viewBox="0 0 360 240"
        className="h-auto w-full max-w-sm"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Subtle grid contour lines */}
        <path
          d="M18 214C92 214 118 172 190 162C258 152 292 108 342 98"
          stroke="var(--border)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <path
          d="M24 156C88 148 122 102 184 96C242 90 282 54 338 36"
          stroke="var(--border)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Small sun accent */}
        <motion.circle
          cx="308"
          cy="44"
          r="20"
          fill="var(--highlight)"
          fillOpacity={0.22}
          initial={reducedMotion ? false : { scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.9 }}
        />

        {/* Guide track */}
        <path
          d="M34 210 C 82 210, 102 162, 152 142 C 194 125, 224 92, 260 72 C 282 60, 304 52, 326 44"
          stroke="var(--border)"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Animated drawing trail path */}
        <motion.path
          d="M34 210 C 82 210, 102 162, 152 142 C 194 125, 224 92, 260 72 C 282 60, 304 52, 326 44"
          stroke="var(--primary)"
          strokeWidth="4"
          strokeLinecap="round"
          initial={reducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Three milestone flags along the trail */}
        {milestones.map((m) => (
          <motion.g
            key={m.label}
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: reducedMotion ? 0 : m.delay }}
          >
            {/* Flag pole */}
            <line
              x1={m.x}
              y1={m.y}
              x2={m.x}
              y2={m.y - 26}
              stroke="var(--text-primary)"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
            {/* Pennant flag */}
            <path
              d={`M${m.x} ${m.y - 26} L${m.x + 20} ${m.y - 20} L${m.x} ${m.y - 14} Z`}
              fill={m.color}
            />
            {/* Milestone node */}
            <circle
              cx={m.x}
              cy={m.y}
              r="7"
              fill="var(--surface)"
              stroke={m.color}
              strokeWidth="3"
            />
            {/* Label */}
            <rect
              x={m.x - 36}
              y={m.y + 12}
              width="72"
              height="18"
              rx="6"
              fill="var(--surface-muted)"
            />
            <text
              x={m.x}
              y={m.y + 24}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              fill="var(--text-primary)"
            >
              {m.label}
            </text>
          </motion.g>
        ))}
      </svg>
    </div>
  );
}
