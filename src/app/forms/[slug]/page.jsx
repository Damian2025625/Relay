"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Paperclip, X, FileText } from "lucide-react";
import Dropdown from "@/components/dashboard/Dropdown";
import { Skeleton } from "@/components/Skeleton";

const PRIORITIES = [
  { value: "low", label: "Low", color: "#6B7280" },
  { value: "medium", label: "Medium", color: "#2563EB" },
  { value: "high", label: "High", color: "#D97706" },
  { value: "urgent", label: "Urgent", color: "#DC2626" },
];

export default function PublicFormPage() {
  return (
    <Suspense fallback={<PublicFormSkeleton />}>
      <PublicFormContent />
    </Suspense>
  );
}

function PublicFormSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-6">
      <div className="w-full max-w-[520px] space-y-5">
        <div className="space-y-2.5">
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-full" />
        </div>
        <div className="rounded-xl border border-line bg-card p-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-10 w-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-24 w-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </div>
            <Skeleton className="h-10 w-32 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

function PublicFormContent() {
  const { slug } = useParams();
  const [form, setForm] = useState(null);
  const [labels, setLabels] = useState([]);
  const [members, setMembers] = useState([]);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState({});
  const [filesMap, setFilesMap] = useState({});
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!slug) return;
    fetch(`/api/forms/public/${slug}`)
      .then(async (r) => {
        if (!r.ok) {
          setNotFound(true);
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        setForm(d);
        setLabels(d.labels || []);
        setMembers(d.members || []);
        const init = {};
        for (const q of d.questions || []) init[q.id] = q.kind === "labels" ? [] : "";
        setAnswers(init);
        setFilesMap({});
        setErrors({});
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  function setValue(qid, v) {
    setAnswers((prev) => ({ ...prev, [qid]: v }));
    setErrors((prev) => {
      if (!prev[qid]) return prev;
      const next = { ...prev };
      delete next[qid];
      return next;
    });
  }

  function toggleLabel(qid, labelId) {
    setAnswers((prev) => {
      const cur = Array.isArray(prev[qid]) ? prev[qid] : [];
      const next = cur.includes(labelId) ? cur.filter((x) => x !== labelId) : [...cur, labelId];
      return { ...prev, [qid]: next };
    });
  }

  function addFiles(qid, fileList) {
    const incoming = Array.from(fileList || []);
    const current = filesMap[qid] || [];
    const next = [...current, ...incoming];
    if (next.length > 5) {
      setErrors((prev) => ({ ...prev, [qid]: "You can upload at most 5 files." }));
      return;
    }
    for (const f of incoming) {
      if (f.size > 10 * 1024 * 1024) {
        setErrors((prev) => ({ ...prev, [qid]: `"${f.name}" is too large (max 10MB).` }));
        return;
      }
    }
    setFilesMap((prev) => ({ ...prev, [qid]: next }));
    setErrors((prev) => {
      if (!prev[qid]) return prev;
      const clean = { ...prev };
      delete clean[qid];
      return clean;
    });
  }

  function removeFile(qid, idx) {
    setFilesMap((prev) => ({ ...prev, [qid]: (prev[qid] || []).filter((_, i) => i !== idx) }));
  }

  async function submit(e) {
    e.preventDefault();
    if (submitting) return;
    const errs = {};
    const fileQ = form.questions.find((q) => q.kind === "attachments");
    for (const q of form.questions) {
      if (q.required && q.kind === "attachments") {
        if ((filesMap[q.id] || []).length === 0) errs[q.id] = "At least one file is required.";
        continue;
      }
      const v = answers[q.id];
      const empty = Array.isArray(v) ? v.length === 0 : !String(v || "").trim();
      if (q.required && empty) errs[q.id] = "This field is required.";
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      document.getElementById(`field-${Object.keys(errs)[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const url = `/api/forms/public/${slug}`;
      let res;
      if (fileQ) {
        const fd = new FormData();
        fd.append("answers", JSON.stringify(answers));
        for (const f of filesMap[fileQ.id] || []) fd.append(fileQ.id, f);
        res = await fetch(url, { method: "POST", body: fd });
      } else {
        res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(data.error || "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }
      setDone(true);
    } catch {
      setSubmitError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  const inputCls =
    "w-full rounded-lg border border-line bg-card px-3 py-2.5 text-[13px] text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15";

  if (loading) {
    return <PublicFormSkeleton />;
  }

  if (notFound || !form) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-6">
        <div className="w-full max-w-[440px] rounded-xl border border-line bg-card p-8 text-center">
          <p className="text-[16px] font-semibold text-ink">Form not found</p>
          <p className="mt-1.5 text-[13px] text-muted">
            This form doesn&apos;t exist or is no longer accepting responses.
          </p>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-6">
        <div className="w-full max-w-[440px] rounded-xl border border-line bg-card p-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-600">
            <CheckCircle2 size={26} />
          </span>
          <p className="mt-4 text-[16px] font-semibold text-ink">Thank you!</p>
          <p className="mt-1.5 text-[13px] text-muted">
            Your response was sent to the {form.boardName} team.
          </p>
          <p className="mt-6 text-[11px] text-[#C4C8CF]">Powered by Relay</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface py-10">
      <div className="mx-auto w-full max-w-[560px] px-4">
        <div className="rounded-xl border border-line bg-card shadow-sm">
          <div className="border-b border-line px-6 py-5">
            <p className="text-[12px] text-muted">
              {form.boardEmoji ? `${form.boardEmoji} ` : ""}
              {form.boardName}
            </p>
            <h1 className="mt-1 text-[20px] font-semibold text-ink">{form.name}</h1>
            {form.description && (
              <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-5 text-muted">{form.description}</p>
            )}
          </div>

          <form onSubmit={submit} className="px-6 py-5">
            {form.questions.map((q) => (
              <div key={q.id} id={`field-${q.id}`} className="mb-5 last:mb-0">
                <label className="mb-1.5 block text-[13px] font-medium text-ink">
                  {q.label}
                  {q.required && <span className="ml-0.5 text-red-500">*</span>}
                </label>

                {q.kind === "title" && (
                  <input
                    value={answers[q.id] || ""}
                    onChange={(e) => setValue(q.id, e.target.value)}
                    placeholder="Short summary"
                    className={inputCls}
                  />
                )}

                {q.kind === "description" && (
                  <textarea
                    value={answers[q.id] || ""}
                    onChange={(e) => setValue(q.id, e.target.value)}
                    rows={4}
                    placeholder="Add details…"
                    className={inputCls + " resize-none"}
                  />
                )}

                {q.kind === "priority" && (
                  <Dropdown
                    value={answers[q.id] || ""}
                    onChange={(v) => setValue(q.id, v)}
                    placeholder="Select priority"
                    options={PRIORITIES.map((p) => ({ value: p.value, label: p.label, color: p.color }))}
                  />
                )}

                {q.kind === "dueDate" && (
                  <input
                    type="date"
                    value={answers[q.id] || ""}
                    onChange={(e) => setValue(q.id, e.target.value)}
                    className={inputCls}
                  />
                )}

                {q.kind === "labels" && (
                  <div className="flex flex-wrap gap-2">
                    {labels.map((l) => {
                      const arr = Array.isArray(answers[q.id]) ? answers[q.id] : [];
                      const selected = arr.includes(l.id);
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => toggleLabel(q.id, l.id)}
                          className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors"
                          style={{
                            borderColor: selected ? l.color : "#E5E7EB",
                            backgroundColor: selected ? `${l.color}15` : "#fff",
                            color: selected ? l.color : "#0a0a0a",
                          }}
                        >
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: l.color }} />
                          {l.name}
                        </button>
                      );
                    })}
                    {labels.length === 0 && <p className="text-[12px] text-muted">No labels on this board.</p>}
                  </div>
                )}

                {q.kind === "assignee" && (
                  <Dropdown
                    value={answers[q.id] || ""}
                    onChange={(v) => setValue(q.id, v)}
                    placeholder="No one (unassigned)"
                    options={members.map((m) => ({ value: m.id, label: m.name || m.email }))}
                  />
                )}

                {q.kind === "custom" && q.type === "text" && (
                  <input
                    value={answers[q.id] || ""}
                    onChange={(e) => setValue(q.id, e.target.value)}
                    placeholder="Your answer"
                    className={inputCls}
                  />
                )}

                {q.kind === "custom" && q.type === "textarea" && (
                  <textarea
                    value={answers[q.id] || ""}
                    onChange={(e) => setValue(q.id, e.target.value)}
                    rows={3}
                    placeholder="Your answer"
                    className={inputCls + " resize-none"}
                  />
                )}

                {q.kind === "custom" && q.type === "select" && (
                  <Dropdown
                    value={answers[q.id] || ""}
                    onChange={(v) => setValue(q.id, v)}
                    placeholder="Select an option"
                    options={(q.options || []).map((opt) => ({ value: opt, label: opt }))}
                  />
                )}

                {q.kind === "attachments" && (
                  <div>
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-strong px-3 py-4 text-[13px] font-medium text-muted transition-colors hover:border-brand hover:bg-brand/5 hover:text-brand">
                      <Paperclip size={15} />
                      Choose files
                      <input
                        type="file"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          addFiles(q.id, e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {(filesMap[q.id] || []).length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {filesMap[q.id].map((f, i) => (
                          <div
                            key={`${f.name}-${i}`}
                            className="flex items-center gap-2 rounded-lg border border-line px-3 py-2"
                          >
                            <FileText size={14} className="shrink-0 text-muted" />
                            <span className="min-w-0 flex-1 truncate text-[12px] text-ink">{f.name}</span>
                            <span className="shrink-0 text-[11px] text-muted">
                              {f.size > 1024 * 1024
                                ? `${(f.size / (1024 * 1024)).toFixed(1)} MB`
                                : `${Math.max(1, Math.round(f.size / 1024))} KB`}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeFile(q.id, i)}
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted transition-colors hover:bg-red-50 hover:text-red-500"
                              title="Remove"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="mt-1.5 text-[11px] text-muted">Up to 5 files · 10MB each</p>
                  </div>
                )}

                {errors[q.id] && <p className="mt-1.5 text-[12px] font-medium text-red-500">{errors[q.id]}</p>}
              </div>
            ))}

            {submitError && (
              <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-[12px] font-medium text-red-600">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 w-full rounded-lg bg-brand py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? "Submitting…" : "Submit"}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-[11px] text-[#C4C8CF]">Powered by Relay</p>
      </div>
    </div>
  );
}
