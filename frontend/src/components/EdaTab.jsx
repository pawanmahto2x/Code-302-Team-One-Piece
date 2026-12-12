import { useCallback, useEffect, useState } from "react";
import { BarChart3, CheckCircle2, Lightbulb, ShieldAlert } from "lucide-react";
import { assetUrl, fetchEda } from "../api";
import {
  ErrorBanner,
  InfoTooltip,
  SkeletonStack,
  useSlowRequestNotice,
} from "./UiPrimitives";

export default function EdaTab() {
  const [eda, setEda] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const isSlow = useSlowRequestNotice(loading, 5000);

  const loadEda = useCallback(() => {
    setLoading(true);
    setError("");
    return fetchEda()
      .then((data) => {
        setEda(data);
      })
      .catch((err) => {
        setError(err.message || "Could not load catalog exploration report.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadEda();
  }, [loadEda]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl">
        <SkeletonStack count={4} showSlowBanner={isSlow} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-5xl">
        <ErrorBanner message={error} onRetry={loadEda} />
      </div>
    );
  }

  if (!eda) return null;

  const ds = eda.dataset_summary || {};
  const audit = eda.data_quality_audit || {};

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">
          Catalog Data &amp; Quality Insights
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          What is inside the 891-course snapshot, which data issues were cleaned, and how each
          finding shaped the recommender.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="text-xs text-slate-500">Total Courses</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{ds.total_courses}</div>
            <div className="mt-1 text-xs text-slate-500">
              {ds.english_courses} English · {audit.non_english_courses?.total} other
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="text-xs text-slate-500">Course Providers</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{ds.unique_organizations}</div>
            <div className="mt-1 text-xs text-slate-500">{ds.unique_domains} subject areas</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <span>Missing Values</span>
              <InfoTooltip
                label="Missing values check"
                text="Zero empty cells in raw or cleaned tables; sparse tags and descriptions were synthesized deterministically."
              />
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">
              {audit.raw_null_count} / {audit.processed_null_count}
            </div>
            <div className="mt-1 text-xs text-slate-500">Raw / cleaned empty fields</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <span>Skill Vocabulary</span>
              <InfoTooltip
                label="Skill vocabulary size"
                text="Curated taxonomy of technical & domain skills extracted from course titles plus 668 reviewed overrides."
              />
            </div>
            <div className="mt-1 text-2xl font-bold text-indigo-700">
              {eda.skills_summary?.taxonomy_size}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Avg {eda.skills_summary?.career_en_avg_skills} skills/course
            </div>
          </div>
        </div>
      </section>

      {/* Data Quality Audit */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-emerald-700" />
          <h3 className="text-base font-bold text-slate-900">Data Cleaning Summary</h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {(audit.issues_found_and_fixed || []).map((item, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                {item.issue}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.finding}</p>
              <p className="mt-1.5 text-xs font-medium text-indigo-700">Fix: {item.fix}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Insights -> Design Decisions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-amber-600" />
          <h3 className="text-base font-bold text-slate-900">
            Data Insights &amp; Modeling Decisions ({(eda.insights || []).length})
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {(eda.insights || []).map((ins) => (
            <div
              key={ins.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/40 p-4"
            >
              <div>
                <h4 className="text-sm font-semibold text-slate-900">{ins.title}</h4>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{ins.finding}</p>
                <div className="mt-2 text-xs text-slate-500">Evidence: {ins.evidence}</div>
              </div>
              <div className="mt-3 rounded-lg bg-indigo-50 p-3 text-xs text-indigo-950">
                <span className="font-semibold">Decision: </span>
                {ins.modeling_decision}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Charts */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-indigo-600" />
          <h3 className="text-base font-bold text-slate-900">Catalog Charts</h3>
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
                className="w-full bg-white object-contain p-2"
                loading="lazy"
              />
              <figcaption className="border-t border-slate-100 bg-slate-50 p-3.5">
                <div className="text-sm font-semibold text-slate-900">{fig.title}</div>
                <div className="mt-1 text-xs text-slate-600">{fig.caption}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
