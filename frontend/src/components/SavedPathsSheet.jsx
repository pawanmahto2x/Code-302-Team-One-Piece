import { useMemo } from "react";
import { ArrowUpRight, Bookmark, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { SkeletonStack } from "@/components/UiPrimitives";

function profileSignature(item) {
  const skills = [...(item.user_skills || [])]
    .map((s) => String(s).trim().toLowerCase())
    .filter(Boolean)
    .sort()
    .join(",");
  const goal = String(item.roadmap?.goal_text || "").trim().toLowerCase();
  return `${item.target_role || ""}|${item.experience_level || ""}|${item.weekly_hours || ""}|${skills}|${goal}`;
}

export default function SavedPathsSheet({
  open,
  onClose,
  savedList = [],
  loading = false,
  deletingId = null,
  onOpenSaved,
  onDeleteSaved,
}) {
  // Keep 5 most recent, de-duplicated by role + learner profile
  const recentUnique = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const item of savedList) {
      const key = profileSignature(item);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      if (out.length >= 5) break;
    }
    return out;
  }, [savedList]);

  return (
    <Sheet open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <SheetContent>
        <SheetHeader className="pr-10">
          <div className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-[var(--primary-text)]" strokeWidth={1.75} />
            <SheetTitle>My saved paths</SheetTitle>
          </div>
          <SheetDescription>
            Up to 5 most recent unique paths by role and profile.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-3 overflow-y-auto p-5" data-lenis-prevent="">
          {loading ? (
            <SkeletonStack count={3} />
          ) : recentUnique.length === 0 ? (
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] p-5 text-sm text-[var(--text-secondary)]">
              No saved paths yet. Build a learning path and click Save to keep it here.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)]">
              {recentUnique.map((item) => {
                const isDeleting = deletingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 p-4"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {item.name}
                      </div>
                      <div className="mt-0.5 text-xs tabular-nums text-[var(--text-secondary)]">
                        {item.target_role} · {item.experience_level} · {item.weekly_hours} h/week
                      </div>
                      {(item.user_skills || []).length > 0 && (
                        <div className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                          Skills: {(item.user_skills || []).join(", ")}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          onOpenSaved(item);
                          onClose();
                        }}
                        className="flex-1"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isDeleting}
                        aria-label={`Delete ${item.name}`}
                        onClick={() => onDeleteSaved(item.id)}
                        className="text-[var(--danger)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>{isDeleting ? "Removing..." : "Delete"}</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
