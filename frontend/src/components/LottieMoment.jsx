import { Suspense, lazy } from "react";
import { useReducedMotion } from "framer-motion";
import { CheckCircle2, Compass, SearchX } from "lucide-react";
import buildingAnim from "@/assets/lottie/building.json";
import emptyAnim from "@/assets/lottie/empty.json";
import successAnim from "@/assets/lottie/success.json";

const LazyLottie = lazy(() =>
  import("lottie-react").then((m) => ({ default: m.Lottie || m.default }))
);

const ANIMATIONS = {
  empty: { data: emptyAnim, icon: SearchX, loop: true },
  building: { data: buildingAnim, icon: Compass, loop: true },
  success: { data: successAnim, icon: CheckCircle2, loop: false },
};

export function LottieMoment({ name = "building", className = "h-16 w-16", label = "" }) {
  const reducedMotion = useReducedMotion();
  const cfg = ANIMATIONS[name] || ANIMATIONS.building;
  const FallbackIcon = cfg.icon;

  if (reducedMotion) {
    return (
      <div className={`inline-flex items-center justify-center ${className}`} aria-label={label}>
        <FallbackIcon className="h-8 w-8 text-[var(--primary)]" strokeWidth={1.75} />
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className={`inline-flex items-center justify-center ${className}`}>
          <FallbackIcon className="h-7 w-7 text-[var(--primary)]" strokeWidth={1.75} />
        </div>
      }
    >
      <LazyLottie
        src={cfg.data}
        autoplay
        loop={cfg.loop}
        className={className}
        aria-label={label}
      />
    </Suspense>
  );
}
