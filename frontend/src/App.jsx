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
    desc: "9 charts, data quality audit & catalog gaps",
    icon: BarChart3,
  },
  {
    id: "transparency",
    label: "Model Metrics & Evaluation",
    desc: "Ablation table, latency, clusters & 15-role audit",
    icon: LineChart,
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("roadmap");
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
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const isJudgeTabActive = activeTab === "eda" || activeTab === "transparency";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Simplified Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                  Code302 Career Path Agent
                </h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  Team One Piece
                </span>
              </div>
              <p className="text-xs text-slate-500">
                891 MOOC courses · 15 career roles
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-2" aria-label="Main Navigation">
            {MAIN_TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    setJudgeMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <Icon className="h-4 w-4" />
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
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  isJudgeTabActive
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span>For judges / How it works</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${judgeMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {judgeMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-2 shadow-lg sm:left-auto sm:right-0"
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
                        className={`flex w-full items-start gap-3 rounded-lg p-2.5 text-left transition ${
                          active ? "bg-indigo-50 text-indigo-900" : "hover:bg-slate-50"
                        }`}
                      >
                        <Icon
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            active ? "text-indigo-600" : "text-slate-500"
                          }`}
                        />
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{jt.label}</div>
                          <div className="text-xs text-slate-500">{jt.desc}</div>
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

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {activeTab === "roadmap" && (
          <RoadmapTab
            roles={roles}
            rolesLoading={rolesLoading}
            rolesError={rolesError}
            onRetryRoles={loadRoles}
          />
        )}
        {activeTab === "explore" && <ExploreTab />}
        {activeTab === "eda" && <EdaTab />}
        {activeTab === "transparency" && <TransparencyTab />}
      </main>
    </div>
  );
}
