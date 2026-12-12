import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

export function NumberTicker({ value = 0, suffix = "", durationMs = 650, className = "" }) {
  const reducedMotion = useReducedMotion();
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(target);
      return;
    }
    let frameId = null;
    const start = performance.now();
    function tick(now) {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    }
    frameId = requestAnimationFrame(tick);
    return () => {
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [target, durationMs, reducedMotion]);

  return (
    <span className={`tabular-nums ${className}`}>
      {display}
      {suffix}
    </span>
  );
}
