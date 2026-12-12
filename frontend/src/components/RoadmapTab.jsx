import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Bot,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  HelpCircle,
  Loader2,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";
import {
  downloadTextFile,
  generateRoadmap,
  listSavedRoadmaps,
  roadmapToMarkdown,
  saveRoadmapPersisted,
  sendAgentChat,
} from "../api";

const DEMO_PERSONAS = [
  {
    id: "syit_ml",
    label: "SYIT Student → ML Engineer",
    subtitle: "Knows Python & Statistics · 10 hrs/wk",
    target_role: "ML Engineer",
    user_skills: ["Python", "Statistics"],
    experience_level: "Beginner",
    weekly_hours: 10,
  },
  {
    id: "finance_da",
    label: "Finance Grad → Data Analyst",
    subtitle: "Knows Excel & Finance · 12 hrs/wk",
    target_role: "Data Analyst",
    user_skills: ["Excel", "Finance", "Business Analysis"],
    experience_level: "Beginner",
    weekly_hours: 12,
  },
  {
    id: "support_cloud",
    label: "IT Support → Cloud Engineer",
    subtitle: "Knows IT Support & Networking · 8 hrs/wk",
    target_role: "Cloud Engineer",
    user_skills: ["IT Support", "Networking"],
    experience_level: "Beginner",
    weekly_hours: 8,
  },
];

const QUICK_CHAT_PROMPTS = [
  "Beginner only",
  "Only IBM courses",
  "Skip Python",
  "Why this course?",
  "Reset filters",
];

export default function RoadmapTab({ roles, rolesLoading, rolesError }) {
  const roleNames = useMemo(() => Object.keys(roles || {}), [roles]);

  const [targetRole, setTargetRole] = useState("ML Engineer");
  const [userSkills, setUserSkills] = useState(["Python", "Statistics"]);
  const [skillInput, setSkillInput] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("Beginner");
  const [weeklyHours, setWeeklyHours] = useState(10);

  const [constraints, setConstraints] = useState({
    exclude_skills: [],
    organization: null,
    difficulty: null,
    include_non_english: false,
  });

  const [roadmap, setRoadmap] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [sessionId] = useState(() => `session-${Date.now()}`);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "agent",
      text: "Hi! I'm your Career Path Agent. Pick a persona or build your profile, then refine your roadmap here (e.g., 'Skip Python', 'Only IBM courses', 'Beginner only', or 'Why this course?').",
    },
  ]);

  const [savedList, setSavedList] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");
  const [saveName, setSaveName] = useState("");

  useEffect(() => {
    refreshSaved();
  }, []);

  useEffect(() => {
    if (!roadmap && roleNames.length > 0 && !loading) {
      runGenerate({
        target_role: targetRole,
        user_skills: userSkills,
        experience_level: experienceLevel,
        weekly_hours: weeklyHours,
        ...constraints,
      });
    }
  }, [roleNames]);

  async function refreshSaved() {
    setSavedLoading(true);
    try {
      const res = await listSavedRoadmaps();
      setSavedList(res.items || []);
    } finally {
      setSavedLoading(false);
    }
  }

  async function runGenerate(overridePayload = null) {
    setLoading(true);
    setError("");
    setSaveNotice("");
    const payload = overridePayload || {
      target_role: targetRole,
      user_skills: userSkills,
      experience_level: experienceLevel,
      weekly_hours: Number(weeklyHours) || 10,
      exclude_skills: constraints.exclude_skills,
      organization: constraints.organization,
      difficulty: constraints.difficulty,
      include_non_english: constraints.include_non_english,
    };
    try {
      const data = await generateRoadmap(payload);
      setRoadmap(data);
    } catch (err) {
      setError(err.message || "Failed to generate roadmap.");
    } finally {
      setLoading(false);
    }
  }

  function applyPersona(p) {
    setTargetRole(p.target_role);
    setUserSkills(p.user_skills);
    setExperienceLevel(p.experience_level);
    setWeeklyHours(p.weekly_hours);
    const cleanConstraints = {
      exclude_skills: [],
      organization: null,
      difficulty: null,
      include_non_english: false,
    };
    setConstraints(cleanConstraints);
    setSaveName(p.label);
    runGenerate({
      target_role: p.target_role,
      user_skills: p.user_skills,
      experience_level: p.experience_level,
      weekly_hours: p.weekly_hours,
      ...cleanConstraints,
    });
  }

  function toggleSkill(skill) {
    setUserSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  }

  function addCustomSkill(e) {
    e.preventDefault();
    const cleaned = skillInput.trim();
    if (!cleaned) return;
    if (!userSkills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setUserSkills((prev) => [...prev, cleaned]);
    }
    setSkillInput("");
  }

  async function handleChatSend(textOverride = null) {
    const msg = (textOverride ?? chatInput).trim();
    if (!msg || chatLoading) return;
    setChatInput("");
    setChatError("");
    setMessages((prev) => [...prev, { role: "user", text: msg }]);
    setChatLoading(true);

    try {
      const res = await sendAgentChat({
        session_id: sessionId,
        message: msg,
        constraints: {
          target_role: targetRole,
          user_skills: userSkills,
          experience_level: experienceLevel,
          weekly_hours: Number(weeklyHours) || 10,
          exclude_skills: constraints.exclude_skills,
          organization: constraints.organization,
          difficulty: constraints.difficulty,
          include_non_english: constraints.include_non_english,
        },
      });
      setTargetRole(res.constraints.target_role);
      setUserSkills(res.constraints.user_skills);
      setExperienceLevel(res.constraints.experience_level);
      setWeeklyHours(res.constraints.weekly_hours);
      setConstraints({
        exclude_skills: res.constraints.exclude_skills || [],
        organization: res.constraints.organization || null,
        difficulty: res.constraints.difficulty || null,
        include_non_english: Boolean(res.constraints.include_non_english),
      });
      setRoadmap(res.roadmap);
      setMessages((prev) => [
        ...prev,
        { role: "agent", text: res.reply, intent: res.intent },
      ]);
    } catch (err) {
      setChatError(err.message || "Chat request failed.");
      setMessages((prev) => [
        ...prev,
        { role: "agent", text: `Sorry, I hit an error: ${err.message}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  async function handleSaveRoadmap() {
    if (!roadmap) return;
    setSaveNotice("");
    const planName = saveName.trim() || `${roadmap.target_role} (${roadmap.experience_level})`;
    const res = await saveRoadmapPersisted({
      name: planName,
      target_role: roadmap.target_role,
      experience_level: roadmap.experience_level,
      weekly_hours: Number(weeklyHours) || 10,
      user_skills: userSkills,
      roadmap,
    });
    setSaveNotice(
      res.source === "sqlite"
        ? `Saved "${planName}" to SQLite database.`
        : `Backend offline — saved "${planName}" to browser localStorage.`
    );
    await refreshSaved();
  }

  function loadSavedPlan(item) {
    if (!item?.roadmap) return;
    setTargetRole(item.target_role || item.roadmap.target_role);
    setExperienceLevel(item.experience_level || "Beginner");
    setWeeklyHours(item.weekly_hours || 10);
    setUserSkills(item.user_skills || []);
    setRoadmap(item.roadmap);
    setSaveNotice(`Loaded saved roadmap "${item.name}".`);
  }

  const currentRoleInfo = roles?.[targetRole];
  const suggestedRoleSkills = currentRoleInfo
    ? [...currentRoleInfo.core_skills, ...currentRoleInfo.advanced_skills]
    : [];

  const hasActiveFilters =
    Boolean(constraints.difficulty) ||
    Boolean(constraints.organization) ||
    constraints.exclude_skills.length > 0 ||
    constraints.include_non_english;

  return (
    <div className="space-y-6">
      {/* One-Click Demo Personas */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Quick-Start Demo Personas
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            One click populates profile & runs ML + Agent sequencer
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {DEMO_PERSONAS.map((p) => {
            const active = targetRole === p.target_role && JSON.stringify(userSkills) === JSON.stringify(p.user_skills);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPersona(p)}
                className={`rounded-lg border p-3 text-left transition ${
                  active
                    ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500"
                    : "border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/40"
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">{p.label}</div>
                <div className="mt-0.5 text-xs text-slate-600">{p.subtitle}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split: Profile Builder + Results vs Agent Chat */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left/Main Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Profile Builder */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <h2 className="text-base font-semibold text-slate-900">
              1. Learner Profile & Target Role
            </h2>
            {rolesError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                Could not load roles: {rolesError}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Target Career Role
                </label>
                <select
                  value={targetRole}
                  disabled={rolesLoading || roleNames.length === 0}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  {roleNames.length === 0 ? (
                    <option value="ML Engineer">ML Engineer</option>
                  ) : (
                    roleNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Current Experience Level
                </label>
                <select
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Mixed">Mixed</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Weekly Study Hours ({weeklyHours} hrs/wk)
                </label>
                <input
                  type="range"
                  min={2}
                  max={40}
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(Number(e.target.value))}
                  className="mt-3 w-full accent-indigo-600"
                />
              </div>
            </div>

            {/* Skill Chips */}
            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-700">
                Your Current Skills (click role skills or add custom)
              </label>
              <form onSubmit={addCustomSkill} className="mt-1.5 flex gap-2">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  placeholder="Type a skill (e.g., Python, SQL, Excel)..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </form>

              {userSkills.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {userSkills.map((sk) => (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-medium text-indigo-800"
                    >
                      {sk}
                      <button
                        type="button"
                        onClick={() => toggleSkill(sk)}
                        className="rounded-full p-0.5 hover:bg-indigo-200"
                        aria-label={`Remove ${sk}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {suggestedRoleSkills.length > 0 && (
                <div className="mt-2.5">
                  <div className="text-[11px] font-medium text-slate-500">
                    Role skills for {targetRole} (click to toggle):
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {suggestedRoleSkills.map((sk) => {
                      const active = userSkills.some(
                        (u) => u.toLowerCase() === sk.toLowerCase()
                      );
                      return (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => toggleSkill(sk)}
                          className={`rounded-full border px-2.5 py-0.5 text-xs transition ${
                            active
                              ? "border-emerald-500 bg-emerald-50 font-medium text-emerald-700"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {sk}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => runGenerate()}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Generating Roadmap...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Generate Career Roadmap
                  </>
                )}
              </button>

              {roadmap && (
                <span className="text-xs text-slate-500">
                  Generated in {roadmap.latency_ms} ms · {roadmap.total_courses} courses across{" "}
                  {roadmap.unique_clusters} clusters
                </span>
              )}
            </div>

            {error && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}
          </section>

          {/* Active Filter Pills (from Agent Chat) */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-indigo-900">
                <Filter className="h-3.5 w-3.5" /> Active Agent Filters:
              </span>
              {constraints.difficulty && (
                <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 font-medium text-white">
                  {constraints.difficulty} only
                </span>
              )}
              {constraints.organization && (
                <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 font-medium text-white">
                  Org: {constraints.organization}
                </span>
              )}
              {constraints.exclude_skills.map((sk) => (
                <span
                  key={sk}
                  className="rounded-full bg-amber-600 px-2.5 py-0.5 font-medium text-white"
                >
                  Skip: {sk}
                </span>
              ))}
              {constraints.include_non_english && (
                <span className="rounded-full bg-slate-700 px-2.5 py-0.5 font-medium text-white">
                  Non-English Included
                </span>
              )}
              <button
                type="button"
                onClick={() => handleChatSend("Reset filters")}
                className="ml-auto inline-flex items-center gap-1 text-indigo-700 underline hover:text-indigo-900"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
          )}

          {/* Skill-Gap Card */}
          {roadmap && (
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    2. Skill-Gap Analysis: {roadmap.skill_gap.target_role}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {roadmap.skill_gap.role_description}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs font-medium text-slate-500">Readiness</div>
                  <div className="text-xl font-bold text-indigo-600">
                    {roadmap.skill_gap.readiness_score}%
                  </div>
                </div>
              </div>

              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.min(100, roadmap.skill_gap.readiness_score)}%` }}
                />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <div className="text-xs font-semibold text-emerald-800">
                    Matched ({roadmap.skill_gap.matched_skills.length})
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {roadmap.skill_gap.matched_skills.length === 0 ? (
                      <span className="text-xs text-slate-400">None selected yet</span>
                    ) : (
                      roadmap.skill_gap.matched_skills.map((s) => (
                        <span
                          key={s}
                          className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800"
                        >
                          ✓ {s}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-amber-800">
                    Missing — Covered in Catalog ({roadmap.skill_gap.missing_skills.length})
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {roadmap.skill_gap.missing_skills.length === 0 ? (
                      <span className="text-xs text-slate-400">All available skills covered!</span>
                    ) : (
                      roadmap.skill_gap.missing_skills.map((s) => (
                        <span
                          key={s}
                          className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800"
                        >
                          {s}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-600">
                    Catalog Gaps — Not in Catalog ({roadmap.skill_gap.catalog_gaps.length})
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {roadmap.skill_gap.catalog_gaps.length === 0 ? (
                      <span className="text-xs text-slate-400">No 0-course gaps</span>
                    ) : (
                      roadmap.skill_gap.catalog_gaps.map((s) => (
                        <span
                          key={s}
                          className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                        >
                          {s} (not in catalog)
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {roadmap.skill_gap.catalog_gap_notice && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{roadmap.skill_gap.catalog_gap_notice}</span>
                </div>
              )}
            </section>
          )}

          {/* 3-Stage Roadmap Timeline + Save/Export */}
          {roadmap && (
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    3. Sequenced Learning Roadmap
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                      <Clock className="h-3.5 w-3.5" />
                      ~{roadmap.timeline.total_estimated_weeks} weeks ({roadmap.timeline.total_estimated_hours} hrs{" "}
                      <span className="rounded bg-slate-100 px-1 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                        estimate
                      </span>
                      )
                    </span>
                    <span>
                      {roadmap.total_courses} non-redundant courses · {roadmap.unique_clusters} clusters
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {roadmap.timeline.is_estimate_note}
                  </p>
                </div>

                {/* Save & Export Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    placeholder="Plan label..."
                    className="w-36 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveRoadmap}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Bookmark className="h-3.5 w-3.5" /> Save
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `roadmap-${roadmap.target_role.toLowerCase().replace(/\s+/g, "-")}.md`,
                        roadmapToMarkdown(roadmap),
                        "text/markdown"
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> MD
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `roadmap-${roadmap.target_role.toLowerCase().replace(/\s+/g, "-")}.json`,
                        JSON.stringify(roadmap, null, 2),
                        "application/json"
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> JSON
                  </button>
                </div>
              </div>

              {saveNotice && (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{saveNotice}</span>
                </div>
              )}

              {roadmap.total_courses === 0 ? (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                  No courses matched all active filters. Click{" "}
                  <button
                    type="button"
                    onClick={() => handleChatSend("Reset filters")}
                    className="font-semibold text-indigo-600 underline"
                  >
                    Reset filters
                  </button>{" "}
                  to restore recommendations.
                </div>
              ) : (
                <div className="mt-5 space-y-6">
                  {roadmap.stages.map((st) => (
                    <div
                      key={st.stage_number}
                      className="relative border-l-2 border-indigo-200 pl-4 sm:pl-5"
                    >
                      <div className="absolute -left-2.5 top-0 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                        {st.stage_number}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          Stage {st.stage_number}: {st.stage_name}
                        </h3>
                        <span className="text-xs font-medium text-slate-600">
                          ~{st.estimated_weeks} wks · {st.estimated_hours}h{" "}
                          <span className="text-[10px] uppercase text-slate-400">estimate</span>
                        </span>
                      </div>

                      {st.stage_note && (
                        <p className="mt-1 rounded bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                          {st.stage_note}
                        </p>
                      )}

                      <div className="mt-3 grid grid-cols-1 gap-3">
                        {st.courses.map((c) => (
                          <div
                            key={c.course_id}
                            className="rounded-lg border border-slate-200 bg-slate-50/40 p-3.5 transition hover:border-indigo-300 hover:bg-white"
                          >
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-slate-900">
                                  {c.course_title}
                                </div>
                                <div className="mt-0.5 text-xs text-slate-600">
                                  {c.course_organization} ·{" "}
                                  <span className="font-medium">{c.course_difficulty}</span> ·{" "}
                                  {c.course_Certificate_type}
                                </div>
                              </div>
                              <div className="flex flex-wrap shrink-0 items-center gap-1.5">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                    c.is_weak_match
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-indigo-100 text-indigo-800"
                                  }`}
                                >
                                  {Math.round(c.match_score * 100)}% match
                                </span>
                                {c.is_weak_match && (
                                  <span
                                    title="Included to satisfy minimum roadmap size or prerequisite Tier-0 coverage (match < 64%)"
                                    className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800"
                                  >
                                    weak match
                                  </span>
                                )}
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                  ~{c.estimated_hours}h est.
                                </span>
                              </div>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                              <span className="inline-flex items-center gap-1">
                                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                                {c.course_rating} (Bayes {c.bayesian_rating})
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="h-3.5 w-3.5 text-slate-400" />
                                {c.enrolled_count.toLocaleString()} learners
                              </span>
                              <span className="text-slate-400">Cluster #{c.cluster_id}</span>
                              <button
                                type="button"
                                onClick={() => handleChatSend(`Why ${c.course_title}?`)}
                                className="ml-auto inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800"
                              >
                                <HelpCircle className="h-3.5 w-3.5" /> Why this course?
                              </button>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {c.why_recommended.map((w, i) => (
                                <span
                                  key={i}
                                  className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200"
                                >
                                  {w}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Column: Live Agent Chat + Saved Roadmaps */}
        <div className="space-y-6 lg:col-span-4">
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-xs lg:sticky lg:top-4">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Career Counselor Agent
                </h2>
              </div>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                Rule-Based · No API Key
              </span>
            </div>

            <div className="max-h-96 space-y-3 overflow-y-auto p-4">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg p-3 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "ml-6 bg-indigo-600 text-white"
                      : "mr-4 bg-slate-100 text-slate-800"
                  }`}
                >
                  {m.intent && (
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-indigo-600">
                      Intent: {m.intent}
                    </div>
                  )}
                  <div className="whitespace-pre-line">{m.text}</div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Updating roadmap...
                </div>
              )}
            </div>

            {chatError && (
              <div className="mx-4 mb-2 rounded bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                {chatError}
              </div>
            )}

            <div className="border-t border-slate-100 p-3">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {QUICK_CHAT_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleChatSend(q)}
                    disabled={chatLoading}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleChatSend();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask to skip a skill, filter org..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-3 py-2 text-white hover:bg-indigo-700 disabled:opacity-50"
                  aria-label="Send message"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          </section>

          {/* Saved Roadmaps (SQLite + localStorage fallback) */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookmarkCheck className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Saved Roadmaps ({savedList.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={refreshSaved}
                className="text-xs text-indigo-600 hover:underline"
              >
                Refresh
              </button>
            </div>

            {savedLoading ? (
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading saved plans...
              </div>
            ) : savedList.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No saved roadmaps yet. Click <strong>Save</strong> above to store a plan in SQLite.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {savedList.slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => loadSavedPlan(item)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-900">
                        {item.name}
                      </span>
                      <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700">
                        {item.source === "sqlite" ? "SQLite" : "Local"}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {item.target_role} · {item.experience_level} · {item.weekly_hours}h/wk
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
