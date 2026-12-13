export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const LS_SAVED_KEY = "careerpath_saved_roadmaps_v1";

function formatFriendlyError(status, rawDetail) {
  if (status === 404) return "We couldn't find that resource. Please refresh and try again.";
  if (status === 422) return "Some selected options were invalid. Please review your inputs and retry.";
  if (status >= 500) return "The server ran into a temporary issue. Please try again in a moment.";
  if (typeof rawDetail === "string" && rawDetail.trim() && !rawDetail.trim().startsWith("{") && !rawDetail.trim().startsWith("[")) {
    return rawDetail.trim();
  }
  return "Something went wrong while contacting the server. Please retry.";
}

async function apiRequest(path, options = {}) {
  const url = `${API_BASE}${path}`;
  let res;
  try {
    res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new Error("Could not connect to the server. If free hosting is waking up, wait a few seconds and retry.");
  }
  if (!res.ok) {
    let rawDetail = "";
    try {
      const errJson = await res.json();
      rawDetail = typeof errJson?.detail === "string" ? errJson.detail : "";
    } catch {
      // ignore parse failure
    }
    throw new Error(formatFriendlyError(res.status, rawDetail));
  }
  return res.json();
}

export function fetchHealth() {
  return apiRequest("/api/health");
}

export function fetchRoles() {
  return apiRequest("/api/roles");
}

export function fetchSkills() {
  return apiRequest("/api/skills");
}

export function generateRoadmap(payload) {
  return apiRequest("/api/roadmap", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function recommendCourses(payload) {
  return apiRequest("/api/recommend", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function sendAgentChat(payload) {
  return apiRequest("/api/agent/chat", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchMetrics() {
  return apiRequest("/api/metrics");
}

export function fetchEda() {
  return apiRequest("/api/eda");
}

export function fetchPopularShelves({ domain = "", level = "", limit = 8 } = {}) {
  const params = new URLSearchParams();
  if (domain) params.set("domain", domain);
  if (level) params.set("level", level);
  if (limit) params.set("limit", String(limit));
  const qs = params.toString();
  return apiRequest(`/api/popular${qs ? `?${qs}` : ""}`);
}

export function getLocalSavedRoadmaps() {
  try {
    const raw = localStorage.getItem(LS_SAVED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalFallback(item) {
  const existing = getLocalSavedRoadmaps();
  const next = [item, ...existing].slice(0, 20);
  try {
    localStorage.setItem(LS_SAVED_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export async function saveRoadmapPersisted(payload) {
  try {
    const saved = await apiRequest("/api/roadmaps", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { item: saved, source: "sqlite" };
  } catch {
    const localItem = {
      id: `local-${Date.now()}`,
      ...payload,
      created_at: new Date().toISOString(),
      offline_fallback: true,
    };
    saveLocalFallback(localItem);
    return { item: localItem, source: "localStorage" };
  }
}

export async function listSavedRoadmaps() {
  try {
    const data = await apiRequest("/api/roadmaps");
    const dbItems = (data.items || []).map((x) => ({ ...x, source: "saved" }));
    const localItems = getLocalSavedRoadmaps().map((x) => ({ ...x, source: "localStorage" }));
    return { items: [...dbItems, ...localItems], dbOnline: true };
  } catch {
    const localItems = getLocalSavedRoadmaps().map((x) => ({ ...x, source: "localStorage" }));
    return { items: localItems, dbOnline: false };
  }
}

export async function deleteSavedRoadmapPersisted(id) {
  if (String(id).startsWith("local-")) {
    const remaining = getLocalSavedRoadmaps().filter((item) => item.id !== id);
    try {
      localStorage.setItem(LS_SAVED_KEY, JSON.stringify(remaining));
    } catch {
      // ignore storage errors
    }
    return { deleted: true, id };
  }
  return apiRequest(`/api/roadmaps/${id}`, { method: "DELETE" });
}

export function assetUrl(path) {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${API_BASE}${path}`;
}

export function roadmapToMarkdown(roadmap) {
  if (!roadmap) return "";
  const lines = [
    `# Career Roadmap: ${roadmap.target_role}`,
    "",
    `- **Experience Level:** ${roadmap.experience_level}`,
    `- **Readiness Score:** ${roadmap.skill_gap?.readiness_score ?? 0}%`,
    `- **Total Courses:** ${roadmap.total_courses} across ${roadmap.unique_clusters} topic clusters`,
    `- **Estimated Timeline (Estimate):** ~${roadmap.timeline?.total_estimated_weeks ?? 0} weeks (${roadmap.timeline?.total_estimated_hours ?? 0} hrs at ${roadmap.timeline?.weekly_hours ?? 10} hrs/week)`,
    "",
    `> *${roadmap.timeline?.is_estimate_note || ""}*`,
    "",
    "## Skill Gap Summary",
    `- **Matched Skills:** ${(roadmap.skill_gap?.matched_skills || []).join(", ") || "None yet"}`,
    `- **Missing Skills (Available in Catalog):** ${(roadmap.skill_gap?.missing_skills || []).join(", ") || "None"}`,
    `- **Catalog Gaps (Not in Catalog):** ${(roadmap.skill_gap?.catalog_gaps || []).join(", ") || "None"}`,
    "",
  ];

  if (roadmap.skill_gap?.catalog_gap_notice) {
    lines.push(`> **Notice:** ${roadmap.skill_gap.catalog_gap_notice}`, "");
  }

  for (const st of roadmap.stages || []) {
    lines.push(`## Stage ${st.stage_number}: ${st.stage_name} (~${st.estimated_weeks} weeks / ${st.estimated_hours}h estimate)`);
    if (st.stage_note) {
      lines.push(`*Note: ${st.stage_note}*`);
    }
    lines.push("");
    for (const c of st.courses || []) {
      lines.push(
        `- **${c.course_title}** (${c.course_organization}) — ${c.course_difficulty} · ${c.course_Certificate_type} · ${c.course_rating}★ (${c.enrolled_count.toLocaleString()} learners) · Match ${(c.match_score * 100).toFixed(0)}% · ~${c.estimated_hours}h estimate`
      );
      lines.push(`  - Why: ${(c.why_recommended || []).join(" | ")}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

export function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
