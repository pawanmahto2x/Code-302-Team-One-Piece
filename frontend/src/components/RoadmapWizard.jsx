import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Plus, Search, X } from "lucide-react";
import { ErrorBanner, SkeletonStack, useSlowRequestNotice } from "./UiPrimitives";

const EXPERIENCE_OPTIONS = [
  { value: "Beginner", desc: "Starting fresh or building foundational skills" },
  { value: "Mixed", desc: "Comfortable mixing intro and applied topics" },
  { value: "Intermediate", desc: "Know the basics and ready for applied projects" },
  { value: "Advanced", desc: "Targeting specialized or capstone-level courses" },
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
  loading,
  onCancel,
  onSubmit,
}) {
  const [step, setStep] = useState(1);
  const [roleSearch, setRoleSearch] = useState("");
  const [skillInput, setSkillInput] = useState("");
  const isSlowRoles = useSlowRequestNotice(rolesLoading, 5000);

  const roleNames = useMemo(() => Object.keys(roles || {}), [roles]);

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
    <section className="mx-auto max-w-2xl space-y-6 animate-fade-in" aria-label="Build your roadmap">
      {/* Step Progress Header */}
      <div className="space-y-3 border-b border-[var(--border)] pb-4">
        <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
          <span className="tabular-nums">Step {step} of 3</span>
          <button
            type="button"
            onClick={onCancel}
            className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={3}>
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1 rounded-full transition-colors ${
                n <= step ? "bg-[var(--accent)]" : "bg-[var(--border)]"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Step 1: Target Role */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="prose-measure space-y-1">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Choose your target role
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Pick one of 15 roles so we can measure skill gaps and sequence the right courses.
            </p>
          </div>

          {rolesError && <ErrorBanner message={rolesError} onRetry={onRetryRoles} />}

          {rolesLoading ? (
            <SkeletonStack count={4} showSlowBanner={isSlowRoles} />
          ) : (
            <>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  aria-label="Search career roles"
                  value={roleSearch}
                  onChange={(e) => setRoleSearch(e.target.value)}
                  placeholder="Search roles (e.g., Data Analyst, Cloud, Security)..."
                  className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)]"
                />
              </div>

              <div
                role="radiogroup"
                aria-label="Target career role"
                className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]"
              >
                {filteredRoles.map((name) => {
                  const selected = targetRole === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setTargetRole(name)}
                      className={`flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors ${
                        selected
                          ? "bg-[var(--accent-soft)]"
                          : "hover:bg-[var(--surface-muted)]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--text-primary)]">{name}</div>
                        <div className="mt-0.5 line-clamp-1 text-xs text-[var(--text-secondary)]">
                          {roles[name]?.description}
                        </div>
                      </div>
                      {selected && (
                        <Check
                          className="h-4 w-4 shrink-0 text-[var(--accent)]"
                          strokeWidth={1.75}
                        />
                      )}
                    </button>
                  );
                })}
                {filteredRoles.length === 0 && (
                  <div className="px-4 py-6 text-sm text-[var(--text-secondary)]">
                    No roles matched &ldquo;{roleSearch}&rdquo;. Try clearing your search term.
                  </div>
                )}
              </div>
            </>
          )}

          <div className="flex justify-end border-t border-[var(--border)] pt-5">
            <button
              type="button"
              disabled={rolesLoading || roleNames.length === 0}
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <span>Next: Your skills</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Skills you already have */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="prose-measure space-y-1">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Mark skills you already know
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              We&apos;ll credit what you know toward <strong>{targetRole}</strong> and focus your
              roadmap on missing skills.
            </p>
          </div>

          <div>
            <button
              type="button"
              aria-pressed={userSkills.length === 0}
              onClick={() => setUserSkills([])}
              className={`inline-flex items-center gap-2 rounded-[var(--radius-md)] border px-4 py-2 text-sm font-medium transition-colors ${
                userSkills.length === 0
                  ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
              }`}
            >
              {userSkills.length === 0 && <Check className="h-4 w-4" strokeWidth={1.75} />}
              <span>None yet (starting fresh)</span>
            </button>
          </div>

          {coreSkillsList.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                Core skills
              </div>
              <div className="flex flex-wrap gap-2">
                {coreSkillsList.map((sk) => {
                  const active = userSkills.some((u) => u.toLowerCase() === sk.toLowerCase());
                  return (
                    <button
                      key={sk}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSkill(sk)}
                      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm transition-colors ${
                        active
                          ? "border-[var(--success-border)] bg-[var(--success-bg)] font-medium text-[var(--success)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                      }`}
                    >
                      {active ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                      ) : (
                        <Plus className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
                      )}
                      <span>{sk}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {advancedSkillsList.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                Specialized skills
              </div>
              <div className="flex flex-wrap gap-2">
                {advancedSkillsList.map((sk) => {
                  const active = userSkills.some((u) => u.toLowerCase() === sk.toLowerCase());
                  return (
                    <button
                      key={sk}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSkill(sk)}
                      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm transition-colors ${
                        active
                          ? "border-[var(--success-border)] bg-[var(--success-bg)] font-medium text-[var(--success)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                      }`}
                    >
                      {active ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                      ) : (
                        <Plus className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
                      )}
                      <span>{sk}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2.5 border-t border-[var(--border)] pt-4">
            <label
              htmlFor="custom-skill-input"
              className="block text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Add another skill
            </label>
            <form onSubmit={addCustomSkill} className="flex gap-2">
              <input
                id="custom-skill-input"
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                placeholder="Type a skill (e.g., Git, SQL, R)..."
                className="min-w-0 flex-1 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                <span>Add</span>
              </button>
            </form>

            {customSelectedSkills.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {customSelectedSkills.map((sk) => (
                  <span
                    key={sk}
                    className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-1 text-sm font-medium text-[var(--success)]"
                  >
                    <span>{sk}</span>
                    <button
                      type="button"
                      onClick={() => toggleSkill(sk)}
                      aria-label={`Remove ${sk}`}
                      className="rounded-sm p-0.5 hover:bg-black/5"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border)] pt-5">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
            >
              <span>Next: Level &amp; hours</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Level + Weekly Hours */}
      {step === 3 && (
        <div className="space-y-6">
          <div className="prose-measure space-y-1">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Starting level &amp; weekly time
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Used to align course difficulty and calculate your estimated completion weeks.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Current experience level"
            className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]"
          >
            {EXPERIENCE_OPTIONS.map((opt) => {
              const selected = experienceLevel === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setExperienceLevel(opt.value)}
                  className={`flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors ${
                    selected ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--surface-muted)]"
                  }`}
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">{opt.value}</div>
                    <div className="mt-0.5 text-xs text-[var(--text-secondary)]">{opt.desc}</div>
                  </div>
                  {selected && (
                    <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.75} />
                  )}
                </button>
              );
            })}
          </div>

          <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="weekly-hours-slider" className="font-medium text-[var(--text-primary)]">
                Weekly study time
              </label>
              <span className="font-semibold tabular-nums text-[var(--accent)]">
                {weeklyHours} h/week
              </span>
            </div>
            <input
              id="weekly-hours-slider"
              type="range"
              min={2}
              max={40}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
            <div className="flex justify-between text-xs tabular-nums text-[var(--text-secondary)]">
              <span>2 h/week</span>
              <span>40 h/week</span>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border)] pt-5">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={onSubmit}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              <span>Build my roadmap</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
