import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Briefcase,
  Check,
  Cloud,
  Code2,
  Compass,
  HeartPulse,
  Palette,
  Plus,
  Shield,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { BorderBeam } from "@/components/magic/BorderBeam";
import { ShimmerButton } from "@/components/magic/ShimmerButton";
import { LottieMoment } from "@/components/LottieMoment";
import {
  ErrorBanner,
  SkeletonStack,
  SlowWakeBanner,
  useSlowRequestNotice,
} from "@/components/UiPrimitives";
import { useAppStore } from "@/store/useAppStore";

const DOMAIN_ICONS = {
  "Data & AI": Brain,
  "Software Engineering": Code2,
  "Cloud & DevOps": Cloud,
  Cybersecurity: Shield,
  "Business & Finance": Briefcase,
  "Design & Creative": Palette,
  "Healthcare & Life Sciences": HeartPulse,
  "Leadership & Management": Users,
};

const LEVEL_OPTIONS = [
  { value: "Beginner", desc: "Starting fresh or building core foundations" },
  { value: "Mixed", desc: "Comfortable mixing intro and applied material" },
  { value: "Intermediate", desc: "Ready for applied projects and specializations" },
  { value: "Advanced", desc: "Targeting capstone and deep technical tracks" },
];

const STEPS = [
  { num: 1, label: "Career goal", color: "var(--stage-1)" },
  { num: 2, label: "Current skills", color: "var(--stage-2)" },
  { num: 3, label: "Level & pace", color: "var(--stage-3)" },
];

export default function RoadmapWizard({
  roles,
  rolesLoading,
  rolesError,
  onRetryRoles,
  targetRole,
  setTargetRole,
  userSkills,
  setUserSkills,
  experienceLevel,
  setExperienceLevel,
  weeklyHours,
  setWeeklyHours,
  goalText,
  setGoalText,
  loading,
  onCancel,
  onSubmit,
}) {
  const step = useAppStore((s) => s.wizardStep);
  const setStep = useAppStore((s) => s.setWizardStep);
  const [direction, setDirection] = useState(1);
  const [skillInput, setSkillInput] = useState("");
  const isSlowRoles = useSlowRequestNotice(rolesLoading, 5000);
  const isSlowBuild = useSlowRequestNotice(loading, 5000);

  const roleNames = useMemo(() => Object.keys(roles || {}), [roles]);
  const currentRoleInfo = roles?.[targetRole] || {};
  const coreSkillsList = currentRoleInfo.core_skills || [];
  const advancedSkillsList = currentRoleInfo.advanced_skills || [];

  const customSelectedSkills = useMemo(() => {
    const roleSet = new Set([...coreSkillsList, ...advancedSkillsList].map((s) => s.toLowerCase()));
    return userSkills.filter((s) => !roleSet.has(s.toLowerCase()));
  }, [userSkills, coreSkillsList, advancedSkillsList]);

  // Typical 5–6 course mix averages ~135 estimated hours
  const approxWeeks = Math.max(1, Math.round(135 / Math.max(1, Number(weeklyHours) || 10)));

  function goToStep(next) {
    setDirection(next > step ? 1 : -1);
    setStep(next);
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

  return (
    <div className="mx-auto max-w-2xl space-y-6" aria-label="3-step career path builder">
      {/* Animated Stepper */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
          <div className="flex items-center gap-3">
            {STEPS.map((st) => {
              const active = step === st.num;
              const done = step > st.num;
              return (
                <button
                  key={st.num}
                  type="button"
                  disabled={loading}
                  onClick={() => st.num <= step && goToStep(st.num)}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "text-[var(--text-primary)]"
                      : done
                      ? "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      : "cursor-default text-[var(--text-secondary)] opacity-60"
                  }`}
                >
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: active || done ? st.color : "var(--surface-muted)",
                      color: active || done ? "#1B1B2F" : "var(--text-secondary)",
                    }}
                  >
                    {done ? <Check className="h-3 w-3" strokeWidth={2.25} /> : st.num}
                  </span>
                  <span className="hidden sm:inline">{st.label}</span>
                </button>
              );
            })}
          </div>

          <Button variant="ghost" size="sm" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
        </div>

        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]"
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={3}
        >
          <motion.div
            className="h-full rounded-full bg-[var(--primary)]"
            animate={{ width: `${(step / 3) * 100}%` }}
            transition={{ type: "spring", stiffness: 280, damping: 28 }}
          />
        </div>
      </div>

      {/* Active Step Card with Magic UI BorderBeam */}
      <Card className="relative overflow-hidden rounded-[var(--radius-lg)]">
        <BorderBeam />
        <CardContent className="relative z-10 p-6 sm:p-8">
          {loading ? (
            <div className="flex flex-col items-start gap-4 py-8" aria-live="polite">
              <LottieMoment name="building" className="h-20 w-36" label="Building your path" />
              <div className="space-y-1">
                <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  Mapping your trail to {targetRole}…
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Matching skills, balancing topic diversity, and sequencing 3 stages.
                </p>
              </div>
              <SlowWakeBanner visible={isSlowBuild} />
            </div>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              {/* STEP 1: Command Role Picker */}
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: direction * 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -direction * 20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-5"
                >
                  <div className="prose-measure space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                      Step 1: Choose your target role
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Search across 15 career profiles to tailor skill gaps and course order.
                    </p>
                  </div>

                  {rolesError && <ErrorBanner message={rolesError} onRetry={onRetryRoles} />}

                  {rolesLoading ? (
                    <SkeletonStack count={4} showSlowBanner={isSlowRoles} />
                  ) : (
                    <Command className="bg-[var(--surface)]">
                      <CommandInput placeholder="Search target role (e.g., Data Analyst, Cloud, ML)..." />
                      <CommandList>
                        <CommandEmpty>No career roles matched your search.</CommandEmpty>
                        <CommandGroup heading="15 Career Profiles">
                          {roleNames.map((name) => {
                            const info = roles[name] || {};
                            const Icon = DOMAIN_ICONS[info.domain] || Compass;
                            const selected = targetRole === name;
                            return (
                              <CommandItem
                                key={name}
                                value={`${name} ${info.domain || ""} ${info.description || ""}`}
                                onSelect={() => setTargetRole(name)}
                                className={
                                  selected
                                    ? "bg-[var(--primary-soft)] text-[var(--text-primary)]"
                                    : ""
                                }
                              >
                                <Icon
                                  className="h-4 w-4 shrink-0 text-[var(--stage-1-text)]"
                                  strokeWidth={1.75}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-medium text-[var(--text-primary)]">
                                    {name}
                                  </div>
                                  <div className="truncate text-xs text-[var(--text-secondary)]">
                                    {info.description}
                                  </div>
                                </div>
                                {selected && (
                                  <Check
                                    className="h-4 w-4 shrink-0 text-[var(--primary-text)]"
                                    strokeWidth={2}
                                  />
                                )}
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  )}

                  <div className="flex justify-end border-t border-[var(--border)] pt-5">
                    <Button
                      disabled={rolesLoading || roleNames.length === 0}
                      onClick={() => goToStep(2)}
                    >
                      <span>Next: Your skills</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                    </Button>
                  </div>
                </motion.div>
              )}

              {/* STEP 2: Grouped Skill Chips + None yet */}
              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: direction * 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -direction * 20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="prose-measure space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                      Step 2: Pick skills you already have
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                      We&apos;ll mark these as ready for <strong>{targetRole}</strong> and plan
                      courses around what&apos;s left.
                    </p>
                  </div>

                  <div>
                    <button
                      type="button"
                      aria-pressed={userSkills.length === 0}
                      onClick={() => setUserSkills([])}
                      className={`inline-flex items-center gap-2 rounded-[var(--radius-sm)] border px-3.5 py-2 text-sm font-medium transition-colors ${
                        userSkills.length === 0
                          ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]"
                          : "border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                      }`}
                    >
                      {userSkills.length === 0 && <Check className="h-4 w-4" strokeWidth={1.75} />}
                      <span>None yet</span>
                    </button>
                  </div>

                  {coreSkillsList.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        Core skills
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {coreSkillsList.map((sk) => {
                          const active = userSkills.some(
                            (u) => u.toLowerCase() === sk.toLowerCase()
                          );
                          return (
                            <button
                              key={sk}
                              type="button"
                              aria-pressed={active}
                              onClick={() => toggleSkill(sk)}
                              className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm transition-colors ${
                                active
                                  ? "border-[var(--success-border)] bg-[var(--success-bg)] font-medium text-[var(--success)]"
                                  : "border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                              }`}
                            >
                              {active ? (
                                <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                              ) : (
                                <Plus
                                  className="h-3.5 w-3.5 text-[var(--text-secondary)]"
                                  strokeWidth={1.75}
                                />
                              )}
                              <span>{sk}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {advancedSkillsList.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        Specialized skills
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {advancedSkillsList.map((sk) => {
                          const active = userSkills.some(
                            (u) => u.toLowerCase() === sk.toLowerCase()
                          );
                          return (
                            <button
                              key={sk}
                              type="button"
                              aria-pressed={active}
                              onClick={() => toggleSkill(sk)}
                              className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm transition-colors ${
                                active
                                  ? "border-[var(--success-border)] bg-[var(--success-bg)] font-medium text-[var(--success)]"
                                  : "border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                              }`}
                            >
                              {active ? (
                                <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                              ) : (
                                <Plus
                                  className="h-3.5 w-3.5 text-[var(--text-secondary)]"
                                  strokeWidth={1.75}
                                />
                              )}
                              <span>{sk}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 border-t border-[var(--border)] pt-4">
                    <label
                      htmlFor="wizard-custom-skill"
                      className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      Other skills
                    </label>
                    <form onSubmit={addCustomSkill} className="flex gap-2">
                      <Input
                        id="wizard-custom-skill"
                        value={skillInput}
                        onChange={(e) => setSkillInput(e.target.value)}
                        placeholder="Add another skill (e.g., Git, Excel, R)..."
                      />
                      <Button type="submit" variant="outline">
                        <Plus className="h-4 w-4" strokeWidth={1.75} />
                        Add
                      </Button>
                    </form>

                    {customSelectedSkills.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {customSelectedSkills.map((sk) => (
                          <span
                            key={sk}
                            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-1 text-xs font-medium text-[var(--success)]"
                          >
                            <span>{sk}</span>
                            <button
                              type="button"
                              onClick={() => toggleSkill(sk)}
                              aria-label={`Remove ${sk}`}
                              className="rounded-sm p-0.5 hover:bg-black/10"
                            >
                              <X className="h-3 w-3" strokeWidth={1.75} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-5">
                    <Button variant="outline" onClick={() => goToStep(1)}>
                      <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                      Back
                    </Button>
                    <Button onClick={() => goToStep(3)}>
                      <span>Next: Level &amp; hours</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                    </Button>
                  </div>
                </motion.div>
              )}

              {/* STEP 3: Level Segmented Control + Hours Slider + Live Preview */}
              {step === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, x: direction * 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -direction * 20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="prose-measure space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                      Step 3: Experience level &amp; weekly time
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Tunes course difficulty alignment and estimates completion time.
                    </p>
                  </div>

                  {/* Level Segmented Control */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Current level
                    </div>
                    <div
                      role="radiogroup"
                      aria-label="Current experience level"
                      className="grid grid-cols-2 gap-1.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-muted)] p-1 sm:grid-cols-4"
                    >
                      {LEVEL_OPTIONS.map((opt) => {
                        const selected = experienceLevel === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setExperienceLevel(opt.value)}
                            className={`rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium transition-colors ${
                              selected
                                ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-xs"
                                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {opt.value}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {LEVEL_OPTIONS.find((l) => l.value === experienceLevel)?.desc}
                    </p>
                  </div>

                  {/* Weekly Hours Slider + Live "about N weeks" Preview */}
                  <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <label
                        htmlFor="wizard-hours-slider"
                        className="text-sm font-medium text-[var(--text-primary)]"
                      >
                        Weekly study hours
                      </label>
                      <span className="text-sm font-semibold tabular-nums text-[var(--primary-text)]">
                        {weeklyHours} h/week · about {approxWeeks} weeks
                      </span>
                    </div>
                    <input
                      id="wizard-hours-slider"
                      type="range"
                      min={2}
                      max={40}
                      value={weeklyHours}
                      onChange={(e) => setWeeklyHours(Number(e.target.value))}
                      className="w-full accent-[var(--primary)]"
                    />
                    <div className="flex justify-between text-xs tabular-nums text-[var(--text-secondary)]">
                      <span>2 h/week</span>
                      <span>20 h/week</span>
                      <span>40 h/week</span>
                    </div>
                  </div>

                  {/* Optional Specific Goal Text */}
                  <div className="space-y-2">
                    <label
                      htmlFor="wizard-goal-text"
                      className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      Anything specific you want to learn? (optional)
                    </label>
                    <Input
                      id="wizard-goal-text"
                      value={goalText}
                      onChange={(e) => setGoalText(e.target.value)}
                      placeholder="(e.g. computer vision, SQL for finance)"
                    />
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-5">
                    <Button variant="outline" onClick={() => goToStep(2)}>
                      <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                      Back
                    </Button>
                    <ShimmerButton onClick={onSubmit}>
                      <span>Build my path</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                    </ShimmerButton>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
