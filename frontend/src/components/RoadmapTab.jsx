import { useEffect, useState } from "react";
import {
  generateRoadmap,
  listSavedRoadmaps,
  saveRoadmapPersisted,
  sendAgentChat,
} from "../api";
import AdvisorDrawer from "./AdvisorDrawer";
import RoadmapLanding from "./RoadmapLanding";
import RoadmapResults from "./RoadmapResults";
import RoadmapWizard from "./RoadmapWizard";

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

const EMPTY_CONSTRAINTS = {
  exclude_skills: [],
  organization: null,
  difficulty: null,
  include_non_english: false,
};

export default function RoadmapTab({
  roles,
  rolesLoading,
  rolesError,
  onRetryRoles,
  homeResetTick = 0,
}) {
  const [screen, setScreen] = useState("landing");
  const [targetRole, setTargetRole] = useState("ML Engineer");
  const [userSkills, setUserSkills] = useState([]);
  const [experienceLevel, setExperienceLevel] = useState("Beginner");
  const [weeklyHours, setWeeklyHours] = useState(10);
  const [constraints, setConstraints] = useState(EMPTY_CONSTRAINTS);

  const [roadmap, setRoadmap] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastPayload, setLastPayload] = useState(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [sessionId] = useState(() => `session-${Date.now()}`);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [lastChatMessage, setLastChatMessage] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "agent",
      text: "Ask me to adjust difficulty, filter by provider, skip a skill, or explain why a course was chosen.",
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
    if (homeResetTick > 0) {
      setScreen("landing");
      setChatOpen(false);
    }
  }, [homeResetTick]);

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
    setScreen("results");
    setLoading(true);
    setError("");
    setSaveNotice("");
    try {
      const data = await generateRoadmap(payload);
      setRoadmap(data);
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
    setConstraints(EMPTY_CONSTRAINTS);
    setSaveName(p.label);
    runGenerate({
      target_role: p.target_role,
      user_skills: p.user_skills,
      experience_level: p.experience_level,
      weekly_hours: p.weekly_hours,
      ...EMPTY_CONSTRAINTS,
    });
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
      Object.assign(next, EMPTY_CONSTRAINTS);
    }
    setConstraints(next);
    runGenerate({
      target_role: targetRole,
      user_skills: userSkills,
      experience_level: experienceLevel,
      weekly_hours: Number(weeklyHours) || 10,
      ...next,
    });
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

  return (
    <div>
      {screen === "landing" && (
        <RoadmapLanding
          personas={DEMO_PERSONAS}
          onStartWizard={() => setScreen("wizard")}
          onSelectPersona={applyPersona}
          savedList={savedList}
          savedLoading={savedLoading}
          onLoadSaved={loadSavedPlan}
          onRefreshSaved={refreshSaved}
        />
      )}

      {screen === "wizard" && (
        <RoadmapWizard
          roles={roles}
          rolesLoading={rolesLoading}
          rolesError={rolesError}
          onRetryRoles={onRetryRoles}
          targetRole={targetRole}
          setTargetRole={setTargetRole}
          userSkills={userSkills}
          setUserSkills={setUserSkills}
          experienceLevel={experienceLevel}
          setExperienceLevel={setExperienceLevel}
          weeklyHours={weeklyHours}
          setWeeklyHours={setWeeklyHours}
          loading={loading}
          onCancel={() => setScreen("landing")}
          onSubmit={() => runGenerate()}
        />
      )}

      {screen === "results" && (
        <RoadmapResults
          roadmap={roadmap}
          loading={loading}
          error={error}
          onRetry={() => runGenerate(lastPayload)}
          onEditGoals={() => setScreen("wizard")}
          constraints={constraints}
          onRemoveFilter={removeFilterChip}
          saveName={saveName}
          setSaveName={setSaveName}
          onSave={handleSaveRoadmap}
          saveNotice={saveNotice}
          savedList={savedList}
          savedLoading={savedLoading}
          onLoadSaved={loadSavedPlan}
          onRefreshSaved={refreshSaved}
          onAskWhyCourse={(title) => handleChatSend(`Why ${title}?`, true)}
        />
      )}

      <AdvisorDrawer
        visibleButton={screen === "results"}
        open={chatOpen}
        onOpen={() => setChatOpen(true)}
        onClose={() => setChatOpen(false)}
        messages={messages}
        chatInput={chatInput}
        setChatInput={setChatInput}
        chatLoading={chatLoading}
        chatError={chatError}
        onSend={handleChatSend}
        onRetry={() => handleChatSend(lastChatMessage)}
        constraints={constraints}
        onRemoveFilter={removeFilterChip}
      />
    </div>
  );
}
