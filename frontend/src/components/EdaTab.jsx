import { useEffect, useState } from "react";
import { BarChart3, CheckCircle2, Lightbulb, Loader2, ShieldAlert } from "lucide-react";
import { assetUrl, fetchEda } from "../api";

export default function EdaTab() {
  const [eda, setEda] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchEda()
      .then((data) => {
        if (active) setEda(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load EDA report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" /> Loading EDA charts & insights...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!eda) return null;

  const ds = eda.dataset_summary || {};
  const audit = eda.data_quality_audit || {};

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">Catalog Courses</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{ds.total_courses}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {ds.english_courses} English · {audit.non_english_courses?.total} Non-English
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">Organizations & Domains</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{ds.unique_organizations}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {ds.unique_domains} domains · {ds.unique_languages} languages
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">Raw / Processed Nulls</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">
            {audit.raw_null_count} / {audit.processed_null_count}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            3 repeated titles disambiguated
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">Skill Taxonomy</div>
          <div className="mt-1 text-2xl font-bold text-indigo-600">
            {eda.skills_summary?.taxonomy_size}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Career EN avg {eda.skills_summary?.career_en_avg_skills} tags/course
          </div>
        </div>
      </section>

      {/* Data Quality Audit */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-emerald-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Data Collection & Quality Audit
          </h2>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {(audit.issues_found_and_fixed || []).map((item, i) => (
            <div key={i} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {item.issue}
              </div>
              <p className="mt-1 text-xs text-slate-600">{item.finding}</p>
              <p className="mt-1 text-xs font-medium text-indigo-700">Fix: {item.fix}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 9 Modeling-Linked Insights */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-amber-500" />
          <h2 className="text-base font-semibold text-slate-900">
            EDA Findings → Modeling Decisions ({(eda.insights || []).length} Insights)
          </h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {(eda.insights || []).map((ins) => (
            <div
              key={ins.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/40 p-3.5"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{ins.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{ins.finding}</p>
                <div className="mt-2 text-[11px] font-mono text-slate-500">
                  Evidence: {ins.evidence}
                </div>
              </div>
              <div className="mt-3 rounded-md bg-indigo-50 p-2.5 text-xs text-indigo-900">
                <span className="font-semibold">Modeling decision: </span>
                {ins.modeling_decision}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 9 Generated Charts */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Visualizations (reports/eda/)
          </h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {(eda.figures || []).map((fig) => (
            <figure
              key={fig.filename}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <img
                src={assetUrl(fig.url)}
                alt={fig.title}
                className="w-full object-contain bg-white p-2"
                loading="lazy"
              />
              <figcaption className="border-t border-slate-100 bg-slate-50 p-3">
                <div className="text-xs font-semibold text-slate-900">{fig.title}</div>
                <div className="mt-0.5 text-xs text-slate-600">{fig.caption}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
