import confetti from "canvas-confetti";

export function triggerTrailConfetti() {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  try {
    confetti({
      particleCount: 38,
      spread: 58,
      origin: { y: 0.72 },
      colors: ["#0FB5AE", "#3B9CFF", "#FF6B2C", "#FFC83D"],
      disableForReducedMotion: true,
    });
  } catch {
    // ignore canvas errors in headless browsers
  }
}
