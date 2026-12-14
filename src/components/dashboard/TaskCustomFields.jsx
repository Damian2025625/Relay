"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Settings2 } from "lucide-react";
import { CustomDropdown } from "./NewTaskModal";

/* Board-level custom fields shown on a task.
   Values are saved per task via /api/tasks/[id]/custom-fields. */
export default function TaskCustomFields({ taskId, canEdit = false }) {
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingField, setSavingField] = useState(null);
  const [drafts, setDrafts] = useState({});
  const skipNextSave = useRef({});

  const load = useCallback(async () => {
    if (!taskId) return;
    try {
      const res = await fetch(`/api/tasks/${taskId}/custom-fields`);
      if (res.ok) {
        const data = await res.json();
        setFields(data.fields || []);
      }
    } catch {}
    setLoading(false);
  }, [taskId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      load();
    })();
    return () => { cancelled = true; };
  }, [load]);

  async function save(fieldId, value) {
    setSavingField(fieldId);
    try {
      const res = await fetch(`/api/tasks/${taskId}/custom-fields`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ values: { [fieldId]: value } }),
      });
      if (res.ok) {
        setFields((prev) => prev.map((f) => (f.id === fieldId ? { ...f, value } : f)));
      }
    } catch {
      /* keep the draft, the next change retries */
    }
    setSavingField(null);
  }

  function onTextChange(field, raw) {
    setDrafts((d) => ({ ...d, [field.id]: raw }));
  }

  function commitText(field) {
    if (skipNextSave.current[field.id]) {
      skipNextSave.current[field.id] = false;
      return;
    }
    const draft = drafts[field.id] ?? field.value ?? "";
    if (draft === (field.value ?? "")) return;
    save(field.id, draft);
  }

  function onSelect(field, value) {
    setDrafts((d) => ({ ...d, [field.id]: value }));
    save(field.id, value);
  }

  if (loading) return null;
  if (fields.length === 0) return null;

  return (
    <div className="mt-5">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">
        <Settings2 size={13} />
        Custom fields
      </p>

      <div className="mt-2 divide-y divide-line rounded-xl border border-line">
        {fields.map((field) => {
          const value = drafts[field.id] ?? field.value ?? "";
          const isSaving = savingField === field.id;

          return (
            <div key={field.id} className="flex items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-muted">
                  {field.name}
                  {field.required && <span className="ml-1 text-[11px] text-red-500">required</span>}
                </p>
              </div>

              <div className="flex w-[55%] min-w-0 items-center gap-2">
                {field.type === "select" ? (
                  <div className="min-w-0 flex-1">
                    <CustomDropdown
                      compact
                      disabled={!canEdit}
                      value={value}
                      placeholder="Not set"
                      options={[
                        { id: "", label: "Not set" },
                        ...(Array.isArray(field.options) ? field.options : []).map((o) => ({ id: o, label: o })),
                      ]}
                      onChange={(id) => onSelect(field, id)}
                    />
                  </div>
                ) : (
                  <input
                    type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                    value={value}
                    disabled={!canEdit}
                    onChange={(e) => onTextChange(field, e.target.value)}
                    onBlur={() => commitText(field)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") {
                        skipNextSave.current[field.id] = true;
                        setDrafts((d) => ({ ...d, [field.id]: field.value ?? "" }));
                        e.currentTarget.blur();
                      }
                    }}
                    placeholder={field.type === "date" ? "" : "Not set"}
                    className="w-full rounded-lg border border-line bg-card px-2.5 py-1.5 text-[12px] text-ink placeholder:text-faint focus:border-brand focus:outline-none disabled:opacity-60"
                  />
                )}

                {isSaving && <Loader2 size={12} className="shrink-0 animate-spin text-brand" />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
