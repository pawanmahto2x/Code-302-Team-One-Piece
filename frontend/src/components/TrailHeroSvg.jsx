import { motion, useReducedMotion } from "framer-motion";

export default function TrailHeroSvg() {
  const reducedMotion = useReducedMotion();

  const milestones = [
    { x: 64, y: 192, color: "var(--stage-1)", label: "1 Foundations", width: 86, delay: 0.3 },
    { x: 184, y: 120, color: "var(--stage-2)", label: "2 Core Skills", width: 84, delay: 0.65 },
    { x: 300, y: 48, color: "var(--stage-3)", label: "3 Career Capstone", width: 108, delay: 1.0 },
  ];

  return (
    <div
      className="relative flex w-full flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
      aria-label="Your learning path three-stage milestone illustration"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[var(--text-primary)]">Your learning path</span>
        <span className="text-[var(--text-secondary)]">3 milestone stages</span>
      </div>

      <svg
        viewBox="0 0 380 236"
        className="h-auto w-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Subtle grid contour lines */}
        <path
          d="M18 210C92 210 118 168 190 158C258 148 296 104 358 94"
          stroke="var(--border)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <path
          d="M24 152C88 144 122 98 184 92C242 86 286 50 352 34"
          stroke="var(--border)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Small sun accent */}
        <motion.circle
          cx="316"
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
          d="M34 206 C 84 206, 108 158, 158 138 C 202 120, 232 88, 268 70 C 292 58, 314 50, 338 42"
          stroke="var(--border)"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Animated drawing path */}
        <motion.path
          d="M34 206 C 84 206, 108 158, 158 138 C 202 120, 232 88, 268 70 C 292 58, 314 50, 338 42"
          stroke="var(--primary)"
          strokeWidth="4"
          strokeLinecap="round"
          initial={reducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Three milestone flags along your learning path */}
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
              x={m.x - m.width / 2}
              y={m.y + 12}
              width={m.width}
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
