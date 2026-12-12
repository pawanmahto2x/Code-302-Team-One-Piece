import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, ChevronDown, Compass, GraduationCap, LineChart, Map } from "lucide-react";
import { fetchRoles } from "./api";
import EdaTab from "./components/EdaTab";
import ExploreTab from "./components/ExploreTab";
import RoadmapTab from "./components/RoadmapTab";
import TransparencyTab from "./components/TransparencyTab";

const MAIN_TABS = [
  { id: "roadmap", label: "Roadmap", icon: Map },
  { id: "explore", label: "Explore Courses", icon: Compass },
];

const JUDGE_TABS = [
  {
    id: "eda",
    label: "Data & Catalog Insights (EDA)",
    desc: "9 catalog charts, quality audit & zero-course gaps",
    icon: BarChart3,
  },
  {
    id: "transparency",
    label: "Model Metrics & Evaluation",
    desc: "Ablation benchmarks, CIs, speed & 15-role relevance",
    icon: LineChart,
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("roadmap");
  const [homeResetTick, setHomeResetTick] = useState(0);
  const [judgeMenuOpen, setJudgeMenuOpen] = useState(false);
  const [roles, setRoles] = useState({});
  const [rolesLoading, setRolesLoading] = useState(true);
  const [rolesError, setRolesError] = useState("");
  const menuRef = useRef(null);

  const loadRoles = useCallback(() => {
    setRolesLoading(true);
    setRolesError("");
    return fetchRoles()
      .then((res) => {
        setRoles(res.roles || {});
      })
      .catch((err) => {
        setRolesError(err.message || "Could not load career roles.");
      })
      .finally(() => {
        setRolesLoading(false);
      });
  }, []);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setJudgeMenuOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setJudgeMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const isJudgeTabActive = activeTab === "eda" || activeTab === "transparency";

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      {/* Top Bar */}
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab("roadmap");
              setHomeResetTick((n) => n + 1);
              setJudgeMenuOpen(false);
            }}
            className="flex items-center gap-2.5 self-start text-left"
          >
            <GraduationCap
              className="h-5 w-5 shrink-0 text-[var(--accent)]"
              strokeWidth={1.75}
            />
            <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
              Code302
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              Career Path Agent
            </span>
          </button>

          <nav className="flex flex-wrap items-center gap-1 sm:gap-2" aria-label="Main Navigation">
            {MAIN_TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => {
                    setActiveTab(t.id);
                    setJudgeMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "border-[var(--accent)] text-[var(--text-primary)]"
                      : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  <span>{t.label}</span>
                </button>
              );
            })}

            {/* For judges / How it works dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-expanded={judgeMenuOpen}
                aria-haspopup="menu"
                onClick={() => setJudgeMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                  isJudgeTabActive
                    ? "border-[var(--accent)] text-[var(--text-primary)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>For judges / How it works</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${judgeMenuOpen ? "rotate-180" : ""}`}
                  strokeWidth={1.75}
                />
              </button>

              {judgeMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 z-40 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-lg sm:left-auto sm:right-0"
                >
                  {JUDGE_TABS.map((jt) => {
                    const Icon = jt.icon;
                    const active = activeTab === jt.id;
                    return (
                      <button
                        key={jt.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setActiveTab(jt.id);
                          setJudgeMenuOpen(false);
                        }}
                        className={`flex w-full items-start gap-3 rounded-[var(--radius-md)] p-2.5 text-left transition-colors ${
                          active
                            ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                            : "hover:bg-[var(--surface-muted)]"
                        }`}
                      >
                        <Icon
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            active ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"
                          }`}
                          strokeWidth={1.75}
                        />
                        <div>
                          <div className="text-sm font-medium text-[var(--text-primary)]">
                            {jt.label}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">{jt.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {activeTab === "roadmap" && (
          <RoadmapTab
            roles={roles}
            rolesLoading={rolesLoading}
            rolesError={rolesError}
            onRetryRoles={loadRoles}
            homeResetTick={homeResetTick}
          />
        )}
        {activeTab === "explore" && <ExploreTab />}
        {activeTab === "eda" && <EdaTab />}
        {activeTab === "transparency" && <TransparencyTab />}
      </main>
    </div>
  );
}
