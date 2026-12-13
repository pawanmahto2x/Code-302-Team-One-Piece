import { Suspense, lazy, useState } from "react";
import {
  useAfterPaint,
  useAgentChatMutation,
  useRoadmapMutation,
  useRolesQuery,
  useSaveRoadmapMutation,
} from "@/hooks/useApiQueries";
import { SkeletonStack } from "@/components/UiPrimitives";
import { EMPTY_CONSTRAINTS, useAppStore } from "@/store/useAppStore";
import RoadmapLanding from "./RoadmapLanding";

const AdvisorDrawer = lazy(() => import("./AdvisorDrawer"));
const RoadmapResults = lazy(() => import("./RoadmapResults"));
const RoadmapWizard = lazy(() => import("./RoadmapWizard"));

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

function extractCourseIds(roadmap) {
  if (!roadmap?.stages) return new Set();
  return new Set(roadmap.stages.flatMap((st) => (st.courses || []).map((c) => c.course_id)));
}

export default function RoadmapTab() {
  const screen = useAppStore((s) => s.screen);
  const setScreen = useAppStore((s) => s.setScreen);
  const targetRole = useAppStore((s) => s.targetRole);
  const setTargetRole = useAppStore((s) => s.setTargetRole);
  const userSkills = useAppStore((s) => s.userSkills);
  const setUserSkills = useAppStore((s) => s.setUserSkills);
  const experienceLevel = useAppStore((s) => s.experienceLevel);
  const setExperienceLevel = useAppStore((s) => s.setExperienceLevel);
  const weeklyHours = useAppStore((s) => s.weeklyHours);
  const setWeeklyHours = useAppStore((s) => s.setWeeklyHours);
  const goalText = useAppStore((s) => s.goalText);
  const setGoalText = useAppStore((s) => s.setGoalText);
  const isExamplePersona = useAppStore((s) => s.isExamplePersona);
  const setIsExamplePersona = useAppStore((s) => s.setIsExamplePersona);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setExplorePrefillQuery = useAppStore((s) => s.setExplorePrefillQuery);
  const constraints = useAppStore((s) => s.constraints);
  const setConstraints = useAppStore((s) => s.setConstraints);
  const roadmap = useAppStore((s) => s.currentRoadmap);
  const setCurrentRoadmap = useAppStore((s) => s.setCurrentRoadmap);
  const changedCourseIds = useAppStore((s) => s.changedCourseIds);

  const afterPaint = useAfterPaint();
  const rolesQuery = useRolesQuery({ enabled: afterPaint || screen !== "landing" });
  const roadmapMut = useRoadmapMutation();
  const chatMut = useAgentChatMutation();
  const saveMut = useSaveRoadmapMutation();

  const [lastPayload, setLastPayload] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [sessionId] = useState(() => `session-${Date.now()}`);
  const [chatInput, setChatInput] = useState("");
  const [lastChatMessage, setLastChatMessage] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "agent",
      text: "Ask me to adjust difficulty, filter by provider, skip a skill, or explain why a course was chosen.",
    },
  ]);

  const [saveNotice, setSaveNotice] = useState("");
  const [saveName, setSaveName] = useState("");

  const roles = rolesQuery.data?.roles || {};

  async function runGenerate(overridePayload = null, fromPersona = false) {
    const rawGoal =
      overridePayload && "goal_text" in overridePayload
        ? overridePayload.goal_text
        : goalText;
    const payload = overridePayload || {
      target_role: targetRole,
      user_skills: userSkills,
      experience_level: experienceLevel,
      weekly_hours: Number(weeklyHours) || 10,
      exclude_skills: constraints.exclude_skills,
      organization: constraints.organization,
      difficulty: constraints.difficulty,
      include_non_english: constraints.include_non_english,
      goal_text: rawGoal?.trim() || null,
    };
    setIsExamplePersona(fromPersona);
    setLastPayload(payload);
    setScreen("results");
    setSaveNotice("");
    try {
      const data = await roadmapMut.mutateAsync(payload);
      setCurrentRoadmap(data, []);
    } catch {
      // handled cleanly via roadmapMut.error
    }
  }

  function applyPersona(p) {
    setTargetRole(p.target_role);
    setUserSkills(p.user_skills);
    setExperienceLevel(p.experience_level);
    setWeeklyHours(p.weekly_hours);
    setGoalText("");
    setConstraints(EMPTY_CONSTRAINTS);
    setSaveName(p.label);
    runGenerate(
      {
        target_role: p.target_role,
        user_skills: p.user_skills,
        experience_level: p.experience_level,
        weekly_hours: p.weekly_hours,
        goal_text: null,
        ...EMPTY_CONSTRAINTS,
      },
      true
    );
  }

  function removeFilterChip(key, value = null) {
    if (key === "goal_text") {
      setGoalText("");
      runGenerate(
        {
          target_role: targetRole,
          user_skills: userSkills,
          experience_level: experienceLevel,
          weekly_hours: Number(weeklyHours) || 10,
          goal_text: null,
          ...constraints,
        },
        isExamplePersona
      );
      return;
    }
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
    runGenerate(
      {
        target_role: targetRole,
        user_skills: userSkills,
        experience_level: experienceLevel,
        weekly_hours: Number(weeklyHours) || 10,
        goal_text: goalText?.trim() || null,
        ...next,
      },
      isExamplePersona
    );
  }

  async function handleChatSend(textOverride = null, openDrawer = false) {
    const msg = (textOverride ?? chatInput).trim();
    if (!msg || chatMut.isPending) return;
    if (openDrawer) setChatOpen(true);
    setChatInput("");
    setLastChatMessage(msg);
    setMessages((prev) => [...prev, { role: "user", text: msg }]);

    const prevIds = extractCourseIds(roadmap);
    try {
      const res = await chatMut.mutateAsync({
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
          goal_text: goalText?.trim() || null,
        },
      });
      setTargetRole(res.constraints.target_role);
      setUserSkills(res.constraints.user_skills);
      setExperienceLevel(res.constraints.experience_level);
      setWeeklyHours(res.constraints.weekly_hours);
      setGoalText(res.constraints.goal_text || "");
      setConstraints({
        exclude_skills: res.constraints.exclude_skills || [],
        organization: res.constraints.organization || null,
        difficulty: res.constraints.difficulty || null,
        include_non_english: Boolean(res.constraints.include_non_english),
      });
      const nextIds = extractCourseIds(res.roadmap);
      const newlyAdded = [...nextIds].filter((id) => !prevIds.has(id));
      setCurrentRoadmap(res.roadmap, newlyAdded);
      setScreen("results");
      setMessages((prev) => [...prev, { role: "agent", text: res.reply }]);
    } catch {
      // surfaced via chatMut.error
    }
  }

  async function handleSaveRoadmap() {
    if (!roadmap || saveMut.isPending) return;
    setSaveNotice("");
    const planName = saveName.trim() || `${roadmap.target_role} (${roadmap.experience_level})`;
    const res = await saveMut.mutateAsync({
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
    return res;
  }

  function loadSavedPlan(item) {
    if (!item?.roadmap) return;
    setTargetRole(item.target_role || item.roadmap.target_role);
    setExperienceLevel(item.experience_level || "Beginner");
    setWeeklyHours(item.weekly_hours || 10);
    setUserSkills(item.user_skills || []);
    setCurrentRoadmap(item.roadmap, []);
    setSaveNotice(`Loaded saved plan "${item.name}".`);
    setScreen("results");
  }

  function handleSelectShelfCourse(course) {
    setExplorePrefillQuery({
      query: course.course_title,
      skills: (course.skill_tags || []).slice(0, 2),
    });
    setActiveTab("explore");
  }

  const activeRoleDomain = roles?.[roadmap?.target_role || targetRole]?.domain || "";

  return (
    <div>
      {screen === "landing" && (
        <RoadmapLanding
          personas={DEMO_PERSONAS}
          onStartWizard={() => {
            setIsExamplePersona(false);
            setScreen("wizard");
          }}
          onSelectPersona={applyPersona}
        />
      )}

      {screen === "wizard" && (
        <Suspense fallback={<SkeletonStack count={3} />}>
          <RoadmapWizard
            roles={roles}
            rolesLoading={rolesQuery.isPending}
            rolesError={rolesQuery.error?.message || ""}
            onRetryRoles={() => rolesQuery.refetch()}
            targetRole={targetRole}
            setTargetRole={setTargetRole}
            userSkills={userSkills}
            setUserSkills={setUserSkills}
            experienceLevel={experienceLevel}
            setExperienceLevel={setExperienceLevel}
            weeklyHours={weeklyHours}
            setWeeklyHours={setWeeklyHours}
            goalText={goalText}
            setGoalText={setGoalText}
            loading={roadmapMut.isPending}
            onCancel={() => setScreen("landing")}
            onSubmit={() => runGenerate(null, false)}
          />
        </Suspense>
      )}

      {screen === "results" && (
        <Suspense fallback={<SkeletonStack count={4} />}>
          <RoadmapResults
            roadmap={roadmap}
            roleDomain={activeRoleDomain}
            isExamplePersona={isExamplePersona}
            changedCourseIds={changedCourseIds}
            loading={roadmapMut.isPending}
            error={roadmapMut.error?.message || ""}
            onRetry={() => runGenerate(lastPayload, isExamplePersona)}
            onEditGoals={() => {
              setIsExamplePersona(false);
              setScreen("wizard");
            }}
            constraints={constraints}
            onRemoveFilter={removeFilterChip}
            saveName={saveName}
            setSaveName={setSaveName}
            onSave={handleSaveRoadmap}
            saving={saveMut.isPending}
            saveNotice={saveNotice}
            onAskWhyCourse={(title) => handleChatSend(`Why ${title}?`, true)}
            onSelectShelfCourse={handleSelectShelfCourse}
          />
        </Suspense>
      )}

      {screen === "results" && (
        <Suspense fallback={null}>
          <AdvisorDrawer
            visibleButton={screen === "results"}
            open={chatOpen}
            onOpen={() => setChatOpen(true)}
            onClose={() => setChatOpen(false)}
            messages={messages}
            chatInput={chatInput}
            setChatInput={setChatInput}
            chatLoading={chatMut.isPending}
            chatError={chatMut.error?.message || ""}
            onSend={handleChatSend}
            onRetry={() => handleChatSend(lastChatMessage)}
            constraints={constraints}
            onRemoveFilter={removeFilterChip}
          />
        </Suspense>
      )}
    </div>
  );
}
