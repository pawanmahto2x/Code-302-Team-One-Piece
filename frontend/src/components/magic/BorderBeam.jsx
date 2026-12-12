import { cn } from "@/lib/utils";

export function BorderBeam({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] p-[1.5px]",
        className
      )}
      style={{
        WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
        WebkitMaskComposite: "xor",
        maskComposite: "exclude",
      }}
    >
      <div
        className="animate-border-beam absolute left-1/2 top-1/2 h-[220%] w-[220%] -translate-x-1/2 -translate-y-1/2"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, transparent 240deg, var(--stage-1) 280deg, var(--stage-2) 320deg, var(--stage-3) 355deg, transparent 360deg)",
        }}
      />
    </div>
  );
}
