import { Suspense, lazy, useEffect, useState } from "react";
import { MotionConfig, motion, useReducedMotion } from "framer-motion";
import { BarChart3, Bookmark, ChevronDown, Compass, LineChart, Map, Moon, Route, Sun } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { SkeletonStack } from "@/components/UiPrimitives";
import { useAppStore } from "@/store/useAppStore";
import RoadmapTab from "@/components/RoadmapTab";
import { useAfterPaint, useDeleteRoadmapMutation, useSavedRoadmapsQuery } from "@/hooks/useApiQueries";

const ExploreTab = lazy(() => import("@/components/ExploreTab"));
const ForJudgesTab = lazy(() => import("@/components/ForJudgesTab"));
const SavedPathsSheet = lazy(() => import("@/components/SavedPathsSheet"));

export default function App() {
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const screen = useAppStore((s) => s.screen);
  const setScreen = useAppStore((s) => s.setScreen);
  const savedDrawerOpen = useAppStore((s) => s.savedDrawerOpen);
  const setSavedDrawerOpen = useAppStore((s) => s.setSavedDrawerOpen);
  const setTargetRole = useAppStore((s) => s.setTargetRole);
  const setExperienceLevel = useAppStore((s) => s.setExperienceLevel);
  const setWeeklyHours = useAppStore((s) => s.setWeeklyHours);
  const setUserSkills = useAppStore((s) => s.setUserSkills);
  const setGoalText = useAppStore((s) => s.setGoalText);
  const setIsExamplePersona = useAppStore((s) => s.setIsExamplePersona);
  const setCurrentRoadmap = useAppStore((s) => s.setCurrentRoadmap);

  const afterPaint = useAfterPaint();
  const savedQuery = useSavedRoadmapsQuery({ enabled: afterPaint || savedDrawerOpen });
  const deleteMut = useDeleteRoadmapMutation();
  const [deletingId, setDeletingId] = useState(null);
  const savedList = savedQuery.data?.items || [];

  function handleOpenSaved(item) {
    if (!item?.roadmap) return;
    setTargetRole(item.target_role || item.roadmap.target_role);
    setExperienceLevel(item.experience_level || "Beginner");
    setWeeklyHours(item.weekly_hours || 10);
    setUserSkills(item.user_skills || []);
    setGoalText(item.roadmap?.goal_text || "");
    setIsExamplePersona(false);
    setCurrentRoadmap(item.roadmap, []);
    setActiveTab("roadmap");
    setScreen("results");
  }

  async function handleDeleteSaved(id) {
    setDeletingId(id);
    try {
      await deleteMut.mutateAsync(id);
    } finally {
      setDeletingId(null);
    }
  }

  const [judgeSubTab, setJudgeSubTab] = useState("eda");
  const [commandDialogTrigger, setCommandDialogTrigger] = useState(0);
  const reducedMotion = useReducedMotion();

  // Sync Tailwind dark class with persisted Zustand theme
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  // Lazy-load Lenis smooth scroll after first paint on landing & results pages
  useEffect(() => {
    const allowLenis =
      afterPaint &&
      !reducedMotion &&
      activeTab === "roadmap" &&
      (screen === "landing" || screen === "results");
    if (!allowLenis) return;

    let cancelled = false;
    let lenis = null;
    let rafId = null;

    import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return;
      lenis = new Lenis({ duration: 1.0, smoothWheel: true });
      function raf(time) {
        if (cancelled) return;
        lenis.raf(time);
        rafId = requestAnimationFrame(raf);
      }
      rafId = requestAnimationFrame(raf);
    });

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (lenis) lenis.destroy();
    };
  }, [afterPaint, activeTab, screen, reducedMotion]);

  // Global Cmd/Ctrl+K -> open Explore command search
  useEffect(() => {
    function onKeyDown(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActiveTab("explore");
        setCommandDialogTrigger((n) => n + 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setActiveTab]);

  const isJudgeActive = activeTab === "judges";

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-xs">
          <div className="page-container flex flex-wrap items-center justify-between gap-3 py-3">
            <button
              type="button"
              onClick={() => {
                setActiveTab("roadmap");
                setScreen("landing");
              }}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--primary-soft)] text-[var(--primary-text)]">
                <Route className="h-4 w-4" strokeWidth={2} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold tracking-tight text-[var(--text-primary)] sm:text-base">
                  CareerPath Recommender
                </span>
                <span className="hidden text-xs text-[var(--text-secondary)] lg:block">
                  Course roadmaps for your target role
                </span>
              </span>
            </button>

            <nav className="flex flex-wrap items-center gap-1 sm:gap-2" aria-label="Main Navigation">
              {/* Roadmap Tab */}
              <button
                type="button"
                aria-current={activeTab === "roadmap" ? "page" : undefined}
                onClick={() => setActiveTab("roadmap")}
                className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors ${
                  activeTab === "roadmap"
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Map className="h-4 w-4" strokeWidth={1.75} />
                <span>Roadmap</span>
                {activeTab === "roadmap" && (
                  <motion.span
                    layoutId="main-nav-indicator"
                    className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--primary)]"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </button>

              {/* Explore Tab */}
              <button
                type="button"
                aria-current={activeTab === "explore" ? "page" : undefined}
                onClick={() => setActiveTab("explore")}
                className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors ${
                  activeTab === "explore"
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Compass className="h-4 w-4" strokeWidth={1.75} />
                <span>Explore</span>
                {activeTab === "explore" && (
                  <motion.span
                    layoutId="main-nav-indicator"
                    className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--primary)]"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </button>

              {/* For Judges Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-current={isJudgeActive ? "page" : undefined}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors ${
                      isJudgeActive
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span>For judges</span>
                    <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {isJudgeActive && (
                      <motion.span
                        layoutId="main-nav-indicator"
                        className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--primary)]"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuItem
                    onSelect={() => {
                      setJudgeSubTab("eda");
                      setActiveTab("judges");
                    }}
                  >
                    <BarChart3 className="mt-0.5 h-4 w-4 text-[var(--stage-1-text)]" strokeWidth={1.75} />
                    <div>
                      <div className="text-sm font-medium">Data insights</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        Distributions, quality audit &amp; gaps
                      </div>
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      setJudgeSubTab("transparency");
                      setActiveTab("judges");
                    }}
                  >
                    <LineChart className="mt-0.5 h-4 w-4 text-[var(--stage-2-text)]" strokeWidth={1.75} />
                    <div>
                      <div className="text-sm font-medium">Model results</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        Ablation benchmarks &amp; 15-role audit
                      </div>
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* My saved paths Sheet Trigger */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  savedQuery.refetch();
                  setSavedDrawerOpen(true);
                }}
                className="h-8 gap-1.5 px-2.5 text-xs"
              >
                <Bookmark className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>My saved paths</span>
                {savedList.length > 0 && (
                  <span className="rounded-full bg-[var(--surface-muted)] px-1.5 py-0.2 text-[11px] font-semibold tabular-nums text-[var(--text-primary)]">
                    {Math.min(5, savedList.length)}
                  </span>
                )}
              </Button>

              {/* Light / Dark Theme Toggle */}
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                title={theme === "dark" ? "Light mode" : "Dark mode"}
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 text-[var(--highlight)]" strokeWidth={1.75} />
                ) : (
                  <Moon className="h-4 w-4" strokeWidth={1.75} />
                )}
              </Button>
            </nav>
          </div>
        </header>

        <main className="page-container flex-1 py-[clamp(24px,3vw,48px)]">
          {activeTab === "roadmap" && <RoadmapTab />}
          {activeTab === "explore" && (
            <Suspense fallback={<SkeletonStack count={4} />}>
              <ExploreTab commandDialogTrigger={commandDialogTrigger} />
            </Suspense>
          )}
          {activeTab === "judges" && (
            <Suspense fallback={<SkeletonStack count={4} />}>
              <ForJudgesTab subTab={judgeSubTab} onSubTabChange={setJudgeSubTab} />
            </Suspense>
          )}
        </main>

        <footer className="border-t border-[var(--border)] bg-[var(--surface)]/70 py-4 text-xs text-[var(--text-secondary)]">
          <div className="page-container flex flex-wrap items-center justify-between gap-2">
            <span>CareerPath Recommender · Course roadmaps for your target role</span>
            <span>Built for the Code302 hackathon by Team One Piece</span>
          </div>
        </footer>
        {savedDrawerOpen && (
          <Suspense fallback={null}>
            <SavedPathsSheet
              open={savedDrawerOpen}
              onClose={() => setSavedDrawerOpen(false)}
              savedList={savedList}
              loading={savedQuery.isPending}
              deletingId={deletingId}
              onOpenSaved={handleOpenSaved}
              onDeleteSaved={handleDeleteSaved}
            />
          </Suspense>
        )}
      </div>
    </MotionConfig>
  );
}
