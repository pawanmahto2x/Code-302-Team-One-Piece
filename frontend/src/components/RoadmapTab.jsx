import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  HelpCircle,
  MessageSquare,
  Plus,
  Search,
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
import {
  ErrorBanner,
  InfoTooltip,
  SkeletonStack,
  SlowWakeBanner,
  useSlowRequestNotice,
} from "./UiPrimitives";

const DEMO_PERSONAS = [
  {
    id: "syit_ml",
    label: "SYIT Student → ML Engineer",
    subtitle: "Knows Python & Statistics · 10 h/week",
    target_role: "ML Engineer",
    user_skills: ["Python", "Statistics"],
    experience_level: "Beginner",
    weekly_hours: 10,
  },
  {
    id: "finance_da",
    label: "Finance Grad → Data Analyst",
    subtitle: "Knows Excel & Finance · 12 h/week",
    target_role: "Data Analyst",
    user_skills: ["Excel", "Finance", "Business Analysis"],
    experience_level: "Beginner",
    weekly_hours: 12,
  },
  {
    id: "support_cloud",
    label: "IT Support → Cloud Engineer",
    subtitle: "Knows IT Support & Networking · 8 h/week",
    target_role: "Cloud Engineer",
    user_skills: ["IT Support", "Networking"],
    experience_level: "Beginner",
    weekly_hours: 8,
  },
];

const EXPERIENCE_OPTIONS = [
  { value: "Beginner", desc: "Starting fresh or building foundational skills" },
  { value: "Mixed", desc: "Comfortable mixing intro and applied topics" },
  { value: "Intermediate", desc: "Already know core basics, ready for projects" },
  { value: "Advanced", desc: "Targeting deep specialization and capstone work" },
];

const EXAMPLE_PROMPTS = [
  "Beginner only",
  "Only Google courses",
  "Skip Python",
  "Why this course?",
];

const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Share goal & skills",
    desc: "Pick a target career role, mark skills you already know, and set weekly study hours.",
  },
  {
    step: "2",
    title: "Spot skill gaps honestly",
    desc: "Compares your background to role requirements and flags skills missing from the catalog.",
  },
  {
    step: "3",
    title: "Balanced 3-stage path",
    desc: "Ranks 4–6 diverse courses from Foundations to Career Capstone using TF-IDF/SVD + MMR.",
  },
  {
    step: "4",
    title: "Refine & save",
    desc: "Adjust filters anytime via the advisor drawer and save plans to SQLite or export files.",
  },
];

function plainFitLine(course) {
  const reasons = course?.why_recommended || [];
  if (reasons.length > 0) {
    return reasons[0];
  }
  const tags = (course?.skill_tags || []).slice(0, 2);
  if (tags.length > 0) {
    return `Builds ${tags.join(" and ")} for this stage.`;
  }
  return `Fits ${course.course_difficulty?.toLowerCase() || "this"} stage based on role topic alignment.`;
}

function formatWeeks(weeks) {
  if (weeks == null) return "0";
  const rounded = Math.round(Number(weeks) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export default function RoadmapTab({ roles, rolesLoading, rolesError, onRetryRoles }) {
  const roleNames = useMemo(() => Object.keys(roles || {}), [roles]);

  // Progressive disclosure screen state: "landing" | "wizard" | "results"
  const [screen, setScreen] = useState("landing");
  const [wizardStep, setWizardStep] = useState(1);
  const [roleSearch, setRoleSearch] = useState("");
  const [aboutOpen, setAboutOpen] = useState(false);

  // Learner profile & filters
  const [targetRole, setTargetRole] = useState("ML Engineer");
  const [userSkills, setUserSkills] = useState([]);
  const [skillInput, setSkillInput] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("Beginner");
  const [weeklyHours, setWeeklyHours] = useState(10);
  const [constraints, setConstraints] = useState({
    exclude_skills: [],
    organization: null,
    difficulty: null,
    include_non_english: false,
  });

  // Roadmap request state
  const [roadmap, setRoadmap] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastPayload, setLastPayload] = useState(null);
  const isSlowGenerate = useSlowRequestNotice(loading, 5000);
  const isSlowRoles = useSlowRequestNotice(rolesLoading, 5000);

  // Course card expanded Details & Skill Gap toggle
  const [expandedDetails, setExpandedDetails] = useState({});
  const [skillsPanelOpen, setSkillsPanelOpen] = useState(true);

  // Advisor floating drawer state
  const [chatOpen, setChatOpen] = useState(false);
  const [sessionId] = useState(() => `session-${Date.now()}`);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [lastChatMessage, setLastChatMessage] = useState("");
  const isSlowChat = useSlowRequestNotice(chatLoading, 5000);
  const [messages, setMessages] = useState([
    {
      role: "agent",
      text: "Ask me to adjust difficulty, filter by provider, skip a skill, or explain why a course was chosen.",
    },
  ]);

  // Saved roadmaps
  const [savedList, setSavedList] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");
  const [saveName, setSaveName] = useState("");

  useEffect(() => {
    refreshSaved();
  }, []);

  async function refreshSaved() {
    setSavedLoading(true);
    try {
      const res = await listSavedRoadmaps();
      setSavedList(res.items || []);
    } finally {
      setSavedLoading(false);
    }
  }

  async function runGenerate(overridePayload = null, switchToResults = true) {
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
    setLastPayload(payload);
    if (switchToResults) setScreen("results");
    setLoading(true);
    setError("");
    setSaveNotice("");
    try {
      const data = await generateRoadmap(payload);
      setRoadmap(data);
      setExpandedDetails({});
    } catch (err) {
      setError(err.message || "Could not build your roadmap. Please try again.");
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
    runGenerate(
      {
        target_role: p.target_role,
        user_skills: p.user_skills,
        experience_level: p.experience_level,
        weekly_hours: p.weekly_hours,
        ...cleanConstraints,
      },
      true
    );
  }

  function startWizard() {
    setRoleSearch("");
    setWizardStep(1);
    setScreen("wizard");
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

  function removeFilterChip(key, value = null) {
    const next = {
      ...constraints,
      exclude_skills: [...constraints.exclude_skills],
    };
    if (key === "difficulty") next.difficulty = null;
    if (key === "organization") next.organization = null;
    if (key === "include_non_english") next.include_non_english = false;
    if (key === "exclude_skill" && value) {
      next.exclude_skills = next.exclude_skills.filter((s) => s !== value);
    }
    if (key === "all") {
      next.difficulty = null;
      next.organization = null;
      next.exclude_skills = [];
      next.include_non_english = false;
    }
    setConstraints(next);
    runGenerate(
      {
        target_role: targetRole,
        user_skills: userSkills,
        experience_level: experienceLevel,
        weekly_hours: Number(weeklyHours) || 10,
        ...next,
      },
      true
    );
  }

  async function handleChatSend(textOverride = null, openDrawer = false) {
    const msg = (textOverride ?? chatInput).trim();
    if (!msg || chatLoading) return;
    if (openDrawer) setChatOpen(true);
    setChatInput("");
    setChatError("");
    setLastChatMessage(msg);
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
      setScreen("results");
      setMessages((prev) => [...prev, { role: "agent", text: res.reply }]);
    } catch (err) {
      setChatError(err.message || "Could not reach the advisor right now.");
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
        ? `Saved "${planName}" to database.`
        : `Offline mode — saved "${planName}" to your browser.`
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
    setSaveNotice(`Loaded saved plan "${item.name}".`);
    setScreen("results");
  }

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return roleNames;
    return roleNames.filter((name) => {
      const desc = (roles?.[name]?.description || "").toLowerCase();
      return name.toLowerCase().includes(q) || desc.includes(q);
    });
  }, [roleNames, roles, roleSearch]);

  const currentRoleInfo = roles?.[targetRole] || {};
  const coreSkillsList = currentRoleInfo.core_skills || [];
  const advancedSkillsList = currentRoleInfo.advanced_skills || [];
  const customSelectedSkills = useMemo(() => {
    const roleSet = new Set([...coreSkillsList, ...advancedSkillsList].map((s) => s.toLowerCase()));
    return userSkills.filter((s) => !roleSet.has(s.toLowerCase()));
  }, [userSkills, coreSkillsList, advancedSkillsList]);

  const activeFilterCount =
    (constraints.difficulty ? 1 : 0) +
    (constraints.organization ? 1 : 0) +
    constraints.exclude_skills.length +
    (constraints.include_non_english ? 1 : 0);

  return (
    <div className="space-y-8 pb-16">
      {/* ======================= 1. LANDING VIEW ======================= */}
      {screen === "landing" && (
        <div className="mx-auto max-w-4xl space-y-8">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
            <div className="max-w-2xl space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Build a focused career learning path without course overload
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Tell us your goal and skills; get a step-by-step course path
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={startWizard}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                >
                  <Sparkles className="h-4 w-4" />
                  Create my path
                </button>
              </div>
            </div>

            {/* 3 Quick-Start Personas */}
            <div className="mt-8 border-t border-slate-100 pt-6">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Or try an example learner in one click
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                {DEMO_PERSONAS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPersona(p)}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50/50"
                  >
                    <div className="text-sm font-semibold text-slate-900">{p.label}</div>
                    <div className="mt-1 text-xs text-slate-600">{p.subtitle}</div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Collapsible About this project (collapsed by default) */}
          <section className="rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              aria-expanded={aboutOpen}
              onClick={() => setAboutOpen((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <span className="text-sm font-semibold text-slate-800">About this project</span>
              <ChevronDown
                className={`h-4 w-4 text-slate-500 transition-transform ${
                  aboutOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {aboutOpen && (
              <div className="space-y-5 border-t border-slate-100 px-5 py-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">The Problem</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    Learners face severe choice overload across 891 online courses with compressed
                    ratings and sparse metadata. Code302 compares your skills against 15 structured
                    career roles, spots catalog gaps openly instead of faking coverage, and
                    sequences 4–6 non-redundant courses across three stages using an offline-trained
                    hybrid recommender.
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900">How it works</h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {HOW_IT_WORKS.map((item) => (
                      <div
                        key={item.step}
                        className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                            {item.step}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          {savedList.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Saved Paths ({savedList.length})
                </h3>
                <button
                  type="button"
                  onClick={refreshSaved}
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  Refresh
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {savedList.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => loadSavedPlan(item)}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {item.name}
                      </span>
                      <span className="shrink-0 rounded bg-slate-200 px-2 py-0.5 text-xs text-slate-700">
                        {item.source === "sqlite" ? "Saved" : "Local"}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {item.target_role} · {item.experience_level} · {item.weekly_hours} h/week
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ======================= 2. 3-STEP GUIDED FLOW ======================= */}
      {screen === "wizard" && (
        <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          {/* Progress indicator */}
          <div className="space-y-3 border-b border-slate-100 pb-5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Step {wizardStep} of 3</span>
              <button
                type="button"
                onClick={() => setScreen("landing")}
                className="text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((stepNum) => (
                <div
                  key={stepNum}
                  className={`h-2 rounded-full transition-colors ${
                    stepNum <= wizardStep ? "bg-indigo-600" : "bg-slate-200"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Step 1: Target Role (searchable, 1-line descriptions) */}
          {wizardStep === 1 && (
            <div className="mt-6 space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  What career role are you aiming for?
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Pick one of 15 roles to tailor your skill gap and course sequence.
                </p>
              </div>

              {rolesError && <ErrorBanner message={rolesError} onRetry={onRetryRoles} />}

              {rolesLoading ? (
                <SkeletonStack count={3} showSlowBanner={isSlowRoles} />
              ) : (
                <>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={roleSearch}
                      onChange={(e) => setRoleSearch(e.target.value)}
                      placeholder="Search roles (e.g., Machine Learning, Data, Cloud, Design)..."
                      className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid max-h-80 grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                    {filteredRoles.map((name) => {
                      const selected = targetRole === name;
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setTargetRole(name)}
                          className={`rounded-xl border p-3.5 text-left transition ${
                            selected
                              ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
                              : "border-slate-200 bg-white hover:border-indigo-300"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">{name}</span>
                            {selected && <Check className="h-4 w-4 shrink-0 text-indigo-600" />}
                          </div>
                          <p className="mt-1 line-clamp-1 text-xs text-slate-600">
                            {roles[name]?.description}
                          </p>
                        </button>
                      );
                    })}
                    {filteredRoles.length === 0 && (
                      <div className="col-span-full py-6 text-center text-sm text-slate-500">
                        No roles matched &ldquo;{roleSearch}&rdquo;.
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="flex justify-end border-t border-slate-100 pt-5">
                <button
                  type="button"
                  disabled={rolesLoading || roleNames.length === 0}
                  onClick={() => setWizardStep(2)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  Next: Your skills
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Skills you already have (grouped + None yet) */}
          {wizardStep === 2 && (
            <div className="mt-6 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Which skills do you already have?
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Select any skills you feel comfortable with for <strong>{targetRole}</strong>.
                </p>
              </div>

              {/* None yet quick option */}
              <div>
                <button
                  type="button"
                  onClick={() => setUserSkills([])}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
                    userSkills.length === 0
                      ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {userSkills.length === 0 && <Check className="h-4 w-4" />}
                  None yet (starting fresh)
                </button>
              </div>

              {/* Grouped Role Skills */}
              {coreSkillsList.length > 0 && (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Core skills
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {coreSkillsList.map((sk) => {
                      const active = userSkills.some((u) => u.toLowerCase() === sk.toLowerCase());
                      return (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => toggleSkill(sk)}
                          className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                            active
                              ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-800"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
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

              {advancedSkillsList.length > 0 && (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Specialized skills
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {advancedSkillsList.map((sk) => {
                      const active = userSkills.some((u) => u.toLowerCase() === sk.toLowerCase());
                      return (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => toggleSkill(sk)}
                          className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                            active
                              ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-800"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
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

              {/* Custom skill entry */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Other skills
                </label>
                <form onSubmit={addCustomSkill} className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    placeholder="Add another skill (e.g., Git, Excel, R)..."
                    className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-4 w-4" /> Add
                  </button>
                </form>

                {customSelectedSkills.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {customSelectedSkills.map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200"
                      >
                        {sk}
                        <button
                          type="button"
                          onClick={() => toggleSkill(sk)}
                          aria-label={`Remove ${sk}`}
                          className="rounded-full p-0.5 hover:bg-emerald-100"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setWizardStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(3)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Next: Level & hours
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Level + Weekly Hours */}
          {wizardStep === 3 && (
            <div className="mt-6 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Set your starting level and study pace
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  We use this to pick the right difficulty and estimate timeline length.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {EXPERIENCE_OPTIONS.map((opt) => {
                  const selected = experienceLevel === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setExperienceLevel(opt.value)}
                      className={`rounded-xl border p-3.5 text-left transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
                          : "border-slate-200 bg-white hover:border-indigo-300"
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-900">{opt.value}</div>
                      <div className="mt-0.5 text-xs text-slate-600">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                  <span>Weekly study time</span>
                  <span className="text-indigo-700">{weeklyHours} h/week</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={40}
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(Number(e.target.value))}
                  className="mt-3 w-full accent-indigo-600"
                />
                <div className="mt-1 flex justify-between text-xs text-slate-500">
                  <span>2 h/week (light)</span>
                  <span>40 h/week (full-time)</span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setWizardStep(2)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => runGenerate()}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  Build my roadmap
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ======================= 3. RESULTS PAGE ======================= */}
      {screen === "results" && (
        <div className="mx-auto max-w-4xl space-y-6">
          {error && (
            <ErrorBanner
              message={error}
              onRetry={() => runGenerate(lastPayload, true)}
            />
          )}

          {loading ? (
            <SkeletonStack count={3} showSlowBanner={isSlowGenerate} />
          ) : (
            roadmap && (
              <>
                {/* Short Summary First */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Your Learning Plan · {roadmap.experience_level}
                      </div>
                      <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                        You&apos;re {Math.round(roadmap.skill_gap.readiness_score)}% ready for{" "}
                        {roadmap.target_role}. Estimated{" "}
                        {formatWeeks(roadmap.timeline.total_estimated_weeks)} weeks at{" "}
                        {roadmap.timeline.weekly_hours} h/week
                      </h2>
                      <p className="text-xs text-slate-500">
                        {roadmap.total_courses} courses across 3 stages ·{" "}
                        {roadmap.timeline.total_estimated_hours}h estimate (coursera durations are
                        approximated by certificate type)
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={startWizard}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Change goals
                      </button>
                    </div>
                  </div>

                  {/* Readiness Progress Bar */}
                  <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, roadmap.skill_gap.readiness_score)}%`,
                      }}
                    />
                  </div>

                  {/* Save & Export Controls */}
                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                    <input
                      type="text"
                      value={saveName}
                      onChange={(e) => setSaveName(e.target.value)}
                      placeholder="Label this roadmap..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none sm:min-w-0 sm:flex-1 sm:max-w-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSaveRoadmap}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700"
                    >
                      <Bookmark className="h-4 w-4" /> Save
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
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-4 w-4" /> MD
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
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-4 w-4" /> JSON
                    </button>
                  </div>

                  {saveNotice && (
                    <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      <span>{saveNotice}</span>
                    </div>
                  )}

                  {/* Skill-Gap Breakdown (collapsible, open cleanly) */}
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => setSkillsPanelOpen((v) => !v)}
                      className="flex w-full items-center justify-between text-left"
                    >
                      <span className="text-sm font-semibold text-slate-800">
                        Skill-gap snapshot ({roadmap.skill_gap.matched_skills.length} matched ·{" "}
                        {roadmap.skill_gap.missing_skills.length} to learn ·{" "}
                        {roadmap.skill_gap.catalog_gaps.length} catalog gaps)
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-500 transition-transform ${
                          skillsPanelOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {skillsPanelOpen && (
                      <div className="mt-4 space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                          <div>
                            <div className="text-xs font-semibold text-emerald-800">
                              Matched ({roadmap.skill_gap.matched_skills.length})
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {roadmap.skill_gap.matched_skills.length === 0 ? (
                                <span className="text-xs text-slate-500">None selected yet</span>
                              ) : (
                                roadmap.skill_gap.matched_skills.map((s) => (
                                  <span
                                    key={s}
                                    className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-900"
                                  >
                                    ✓ {s}
                                  </span>
                                ))
                              )}
                            </div>
                          </div>

                          <div>
                            <div className="text-xs font-semibold text-amber-900">
                              To learn ({roadmap.skill_gap.missing_skills.length})
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {roadmap.skill_gap.missing_skills.length === 0 ? (
                                <span className="text-xs text-slate-500">All covered!</span>
                              ) : (
                                roadmap.skill_gap.missing_skills.map((s) => (
                                  <span
                                    key={s}
                                    className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900"
                                  >
                                    {s}
                                  </span>
                                ))
                              )}
                            </div>
                          </div>

                          <div>
                            <div className="text-xs font-semibold text-slate-700">
                              Not in catalog ({roadmap.skill_gap.catalog_gaps.length})
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {roadmap.skill_gap.catalog_gaps.length === 0 ? (
                                <span className="text-xs text-slate-500">No missing skills</span>
                              ) : (
                                roadmap.skill_gap.catalog_gaps.map((s) => (
                                  <span
                                    key={s}
                                    className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-800"
                                  >
                                    {s}
                                  </span>
                                ))
                              )}
                            </div>
                          </div>
                        </div>

                        {roadmap.skill_gap.catalog_gap_notice && (
                          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                            <span>{roadmap.skill_gap.catalog_gap_notice}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </section>

                {/* Removable Active Filters */}
                {activeFilterCount > 0 && (
                  <section className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
                    <span className="font-semibold text-slate-700">Active filters:</span>
                    {constraints.difficulty && (
                      <button
                        type="button"
                        onClick={() => removeFilterChip("difficulty")}
                        className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 font-medium text-indigo-800 hover:bg-indigo-100"
                      >
                        {constraints.difficulty} only
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {constraints.organization && (
                      <button
                        type="button"
                        onClick={() => removeFilterChip("organization")}
                        className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 font-medium text-indigo-800 hover:bg-indigo-100"
                      >
                        Org: {constraints.organization}
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {constraints.exclude_skills.map((sk) => (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => removeFilterChip("exclude_skill", sk)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 font-medium text-amber-900 hover:bg-amber-200"
                      >
                        Skip: {sk}
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ))}
                    {constraints.include_non_english && (
                      <button
                        type="button"
                        onClick={() => removeFilterChip("include_non_english")}
                        className="inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-3 py-1 font-medium text-slate-800 hover:bg-slate-300"
                      >
                        Non-English included
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeFilterChip("all")}
                      className="ml-auto font-medium text-indigo-600 hover:underline"
                    >
                      Clear all
                    </button>
                  </section>
                )}

                {/* 3-Stage Path */}
                {roadmap.total_courses === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                    No courses matched your active filters.{" "}
                    <button
                      type="button"
                      onClick={() => removeFilterChip("all")}
                      className="font-semibold text-indigo-600 underline"
                    >
                      Clear all filters
                    </button>{" "}
                    to restore your path.
                  </div>
                ) : (
                  <div className="space-y-6">
                    {roadmap.stages.map((st) => (
                      <section
                        key={st.stage_number}
                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                              {st.stage_number}
                            </span>
                            <h3 className="text-base font-bold text-slate-900">
                              Stage {st.stage_number}: {st.stage_name}
                            </h3>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                            <Clock className="h-3.5 w-3.5" />~{formatWeeks(st.estimated_weeks)} wks ·{" "}
                            {st.estimated_hours}h estimate
                          </span>
                        </div>

                        {st.stage_note && (
                          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                            {st.stage_note}
                          </p>
                        )}

                        <div className="mt-4 space-y-3">
                          {st.courses.map((c) => {
                            const isOpen = Boolean(expandedDetails[c.course_id]);
                            return (
                              <article
                                key={c.course_id}
                                className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 transition hover:bg-white"
                              >
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                  <div className="min-w-0 flex-1">
                                    <h4 className="text-sm font-semibold text-slate-900">
                                      {c.course_title}
                                    </h4>
                                    <div className="mt-1 text-xs text-slate-600">
                                      {c.course_organization} · {c.course_difficulty} ·{" "}
                                      {c.course_Certificate_type.toLowerCase()}
                                    </div>
                                    <p className="mt-2 text-sm text-slate-700">{plainFitLine(c)}</p>
                                  </div>

                                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                                    <span
                                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                        c.is_weak_match
                                          ? "bg-amber-100 text-amber-900"
                                          : "bg-emerald-100 text-emerald-900"
                                      }`}
                                    >
                                      {Math.round(c.match_score * 100)}% fit
                                    </span>

                                    {c.is_weak_match && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                                        weak match
                                        <InfoTooltip
                                          label="Why is this labeled weak match?"
                                          align="right"
                                          text="Score is below 64%, kept because your path needs foundational coverage or at least 4 courses."
                                        />
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 text-xs text-slate-600">
                                  <div className="flex flex-wrap items-center gap-3">
                                    <span className="inline-flex items-center gap-1">
                                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                                      {c.course_rating}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      <Users className="h-3.5 w-3.5 text-slate-400" />
                                      {c.enrolled_count.toLocaleString()} learners
                                    </span>
                                    <span>~{c.estimated_hours}h estimate</span>
                                  </div>

                                  <button
                                    type="button"
                                    aria-expanded={isOpen}
                                    onClick={() =>
                                      setExpandedDetails((prev) => ({
                                        ...prev,
                                        [c.course_id]: !prev[c.course_id],
                                      }))
                                    }
                                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800"
                                  >
                                    <span>{isOpen ? "Hide details" : "Details"}</span>
                                    <ChevronDown
                                      className={`h-3.5 w-3.5 transition-transform ${
                                        isOpen ? "rotate-180" : ""
                                      }`}
                                    />
                                  </button>
                                </div>

                                {isOpen && (
                                  <div className="mt-3 space-y-3 rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
                                    <div>
                                      <div className="font-semibold text-slate-800">
                                        Why this course fits
                                      </div>
                                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                                        {(c.why_recommended || []).map((w, idx) => (
                                          <span
                                            key={idx}
                                            className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-700"
                                          >
                                            {w}
                                          </span>
                                        ))}
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                      <div className="rounded-lg bg-slate-50 p-2 text-center">
                                        <div className="text-slate-500">Topic similarity</div>
                                        <div className="mt-0.5 font-semibold text-slate-900">
                                          {Math.round((c.content_sim || 0) * 100)}%
                                        </div>
                                      </div>
                                      <div className="rounded-lg bg-slate-50 p-2 text-center">
                                        <div className="text-slate-500">Skill match</div>
                                        <div className="mt-0.5 font-semibold text-slate-900">
                                          {Math.round((c.skill_overlap || 0) * 100)}%
                                        </div>
                                      </div>
                                      <div className="rounded-lg bg-slate-50 p-2 text-center">
                                        <div className="text-slate-500">Quality score</div>
                                        <div className="mt-0.5 font-semibold text-slate-900">
                                          {c.bayesian_rating}
                                        </div>
                                      </div>
                                      <div className="rounded-lg bg-slate-50 p-2 text-center">
                                        <div className="text-slate-500">Level fit</div>
                                        <div className="mt-0.5 font-semibold text-slate-900">
                                          {Math.round((c.difficulty_fit || 0) * 100)}%
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-1">
                                      <span className="text-slate-500">
                                        Topic group #{c.cluster_id}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleChatSend(`Why ${c.course_title}?`, true)
                                        }
                                        className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                                      >
                                        <HelpCircle className="h-3.5 w-3.5" />
                                        Ask advisor why
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                )}

                {/* Saved Plans List */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BookmarkCheck className="h-4 w-4 text-emerald-700" />
                      <h3 className="text-sm font-semibold text-slate-900">
                        Saved Roadmaps ({savedList.length})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={refreshSaved}
                      className="text-xs font-medium text-indigo-600 hover:underline"
                    >
                      Refresh
                    </button>
                  </div>

                  {savedLoading ? (
                    <div className="mt-3">
                      <SkeletonStack count={1} showSlowBanner={false} />
                    </div>
                  ) : savedList.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">
                      No saved roadmaps yet. Click Save above to store a plan.
                    </p>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {savedList.slice(0, 6).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => loadSavedPlan(item)}
                          className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-slate-900">
                              {item.name}
                            </span>
                            <span className="shrink-0 rounded bg-slate-200 px-2 py-0.5 text-xs text-slate-700">
                              {item.source === "sqlite" ? "SQLite" : "Local"}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {item.target_role} · {item.experience_level} · {item.weekly_hours}h/wk
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )
          )}
        </div>
      )}

      {/* ======================= 4. FLOATING ADVISOR BUTTON + SIDE PANEL ======================= */}
      <button
        type="button"
        onClick={() => setChatOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-indigo-700"
      >
        <MessageSquare className="h-4 w-4" />
        <span>Ask the advisor</span>
        {activeFilterCount > 0 && (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-bold text-indigo-700">
            {activeFilterCount}
          </span>
        )}
      </button>

      {chatOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
          <div
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            role="dialog"
            aria-label="Career Path Advisor"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Bot className="h-5 w-5 text-indigo-600" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Career Path Advisor</h2>
                  <p className="text-xs text-slate-500">Instant rule-based guidance · no API key</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close advisor panel"
                onClick={() => setChatOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Removable Active Filters inside Drawer */}
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs">
                <span className="font-semibold text-slate-600">Filters:</span>
                {constraints.difficulty && (
                  <button
                    type="button"
                    onClick={() => removeFilterChip("difficulty")}
                    className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 font-medium text-indigo-800"
                  >
                    {constraints.difficulty} <X className="h-3 w-3" />
                  </button>
                )}
                {constraints.organization && (
                  <button
                    type="button"
                    onClick={() => removeFilterChip("organization")}
                    className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 font-medium text-indigo-800"
                  >
                    Org: {constraints.organization} <X className="h-3 w-3" />
                  </button>
                )}
                {constraints.exclude_skills.map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => removeFilterChip("exclude_skill", sk)}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-medium text-amber-900"
                  >
                    Skip: {sk} <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}

            {/* Chat Messages */}
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3.5 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "ml-8 bg-indigo-600 text-white"
                      : "mr-6 bg-slate-100 text-slate-800"
                  }`}
                >
                  <div className="whitespace-pre-line">{m.text}</div>
                </div>
              ))}

              {chatLoading && (
                <div className="space-y-2">
                  <SlowWakeBanner visible={isSlowChat} />
                  <SkeletonStack count={1} showSlowBanner={false} />
                </div>
              )}

              {chatError && (
                <ErrorBanner
                  message={chatError}
                  onRetry={() => handleChatSend(lastChatMessage)}
                />
              )}
            </div>

            {/* 4 Example Prompts + Input */}
            <div className="border-t border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleChatSend(q)}
                    disabled={chatLoading}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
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
                  placeholder="Ask to skip a skill, filter provider..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  aria-label="Send message"
                  className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-3.5 py-2.5 text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
