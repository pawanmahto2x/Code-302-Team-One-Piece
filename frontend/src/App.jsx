import { useEffect, useState } from "react";
import { BarChart3, Compass, GraduationCap, LineChart, Map } from "lucide-react";
import { fetchRoles } from "./api";
import EdaTab from "./components/EdaTab";
import ExploreTab from "./components/ExploreTab";
import RoadmapTab from "./components/RoadmapTab";
import TransparencyTab from "./components/TransparencyTab";

const TABS = [
  { id: "roadmap", label: "Career Roadmap", icon: Map },
  { id: "explore", label: "Explore Courses", icon: Compass },
  { id: "eda", label: "EDA", icon: BarChart3 },
  { id: "transparency", label: "ML Transparency", icon: LineChart },
];

const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Profile & Target Role",
    desc: "Choose from 15 career roles, pick a persona or toggle current skills, level, and weekly hours.",
  },
  {
    step: "2",
    title: "Skill-Gap & Gap Honesty",
    desc: "Compares non-generic skills against role requirements and flags 0-course catalog gaps openly.",
  },
  {
    step: "3",
    title: "Hybrid ML + MMR",
    desc: "Ranks via TF-IDF/SVD ContentSim, SkillOverlap, Bayesian quality, DifficultyFit, and MMR diversity.",
  },
  {
    step: "4",
    title: "Agent Chat & SQLite Save",
    desc: "Refine constraints conversationally without any LLM key and persist roadmaps to SQLite.",
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("roadmap");
  const [roles, setRoles] = useState({});
  const [rolesLoading, setRolesLoading] = useState(true);
  const [rolesError, setRolesError] = useState("");

  useEffect(() => {
    let active = true;
    fetchRoles()
      .then((res) => {
        if (active) setRoles(res.roles || {});
      })
      .catch((err) => {
        if (active) setRolesError(err.message || "Failed to fetch career roles.");
      })
      .finally(() => {
        if (active) setRolesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                  Code302 — MOOC Career Path Agent
                </h1>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                  Team One Piece · TEAM15
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Hybrid TF-IDF/SVD Recommender + Rule-Based Career Counselor
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-1.5" aria-label="Main Tabs">
            {TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Landing Context: The Problem + 4-Step How It Works */}
        {activeTab === "roadmap" && (
          <section className="rounded-xl border border-indigo-100 bg-gradient-to-br from-white to-indigo-50/40 p-4 shadow-xs sm:p-5">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                The Problem
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">
                Learners face severe choice overload across <strong>891 online courses</strong> with sparse metadata, compressed ratings, and overlapping titles—making it hard to tell which courses actually close the gap to a target career role. Code302 maps a student&apos;s existing skills against 15 structured career profiles, sequences 4–6 non-redundant courses into a 3-stage roadmap using an in-house trained hybrid ML recommender, and reports catalog gaps honestly instead of padding with unrelated courses.
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {HOW_IT_WORKS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-lg border border-slate-200/80 bg-white/90 p-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                      {item.step}
                    </span>
                    <span className="text-xs font-semibold text-slate-900">
                      {item.title}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === "roadmap" && (
          <RoadmapTab
            roles={roles}
            rolesLoading={rolesLoading}
            rolesError={rolesError}
          />
        )}
        {activeTab === "explore" && <ExploreTab />}
        {activeTab === "eda" && <EdaTab />}
        {activeTab === "transparency" && <TransparencyTab />}
      </main>
    </div>
  );
}
