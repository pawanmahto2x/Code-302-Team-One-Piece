import { create } from "zustand";
import { persist } from "zustand/middleware";

function detectSystemTheme() {
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

export const EMPTY_CONSTRAINTS = {
  exclude_skills: [],
  organization: null,
  difficulty: null,
  include_non_english: false,
};

export const useAppStore = create(
  persist(
    (set) => ({
      theme: detectSystemTheme(),
      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((state) => ({ theme: state.theme === "dark" ? "light" : "dark" })),

      // Navigation & Onboarding flow
      activeTab: "roadmap",
      setActiveTab: (activeTab) => set({ activeTab }),
      screen: "landing",
      setScreen: (screen) => set({ screen }),

      // Draft Learner Profile (persisted in localStorage)
      targetRole: "ML Engineer",
      setTargetRole: (targetRole) => set({ targetRole }),
      userSkills: [],
      setUserSkills: (updater) =>
        set((state) => ({
          userSkills:
            typeof updater === "function" ? updater(state.userSkills) : updater,
        })),
      experienceLevel: "Beginner",
      setExperienceLevel: (experienceLevel) => set({ experienceLevel }),
      weeklyHours: 10,
      setWeeklyHours: (weeklyHours) => set({ weeklyHours }),
      goalText: "",
      setGoalText: (goalText) => set({ goalText }),
      isExamplePersona: false,
      setIsExamplePersona: (isExamplePersona) => set({ isExamplePersona }),
      savedDrawerOpen: false,
      setSavedDrawerOpen: (savedDrawerOpen) => set({ savedDrawerOpen }),
      explorePrefillQuery: null,
      setExplorePrefillQuery: (explorePrefillQuery) => set({ explorePrefillQuery }),

      // Active Constraints & Roadmap
      constraints: EMPTY_CONSTRAINTS,
      setConstraints: (constraints) => set({ constraints }),
      currentRoadmap: null,
      changedCourseIds: [],
      setCurrentRoadmap: (roadmap, changedCourseIds = []) =>
        set({ currentRoadmap: roadmap, changedCourseIds }),
      clearChangedHighlights: () => set({ changedCourseIds: [] }),

      // Saved Roadmaps mirror
      savedRoadmaps: [],
      setSavedRoadmaps: (savedRoadmaps) => set({ savedRoadmaps }),

      resetProfile: () =>
        set({
          targetRole: "ML Engineer",
          userSkills: [],
          experienceLevel: "Beginner",
          weeklyHours: 10,
          goalText: "",
          isExamplePersona: false,
          constraints: EMPTY_CONSTRAINTS,
        }),
    }),
    {
      name: "careerpath-recommender-store",
      partialize: (state) => ({
        theme: state.theme,
        targetRole: state.targetRole,
        userSkills: state.userSkills,
        experienceLevel: state.experienceLevel,
        weeklyHours: state.weeklyHours,
        goalText: state.goalText,
      }),
    }
  )
);
