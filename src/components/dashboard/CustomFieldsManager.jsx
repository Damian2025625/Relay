"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Loader2, Pencil, X, Check, Type, Hash, List, Calendar } from "lucide-react";
import { ToastContainer } from "@/components/dashboard/Toast";
import { Skeleton } from "@/components/Skeleton";

const TYPES = [
  { id: "text", label: "Text", icon: Type },
  { id: "number", label: "Number", icon: Hash },
  { id: "select", label: "Select", icon: List },
  { id: "date", label: "Date", icon: Calendar },
];

export default function CustomFieldsManager({ boardId, canEdit = true }) {
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(null);
  const [editing, setEditing] = useState(null); // field being edited
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState(null);

  // form state
  const [name, setName] = useState("");
  const [type, setType] = useState("text");
  const [options, setOptions] = useState("");
  const [required, setRequired] = useState(false);

  const load = useCallback(async () => {
    if (!boardId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/boards/${boardId}/custom-fields`);
      if (res.ok) {
        const data = await res.json();
        setFields(data.fields || []);
      }
    } catch {}
    setLoading(false);
  }, [boardId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve(); // yield so setState is not synchronous within the effect
      if (cancelled) return;
      await load();
    })();
    return () => { cancelled = true; };
  }, [load]);

  function resetForm() {
    setName("");
    setType("text");
    setOptions("");
    setRequired(false);
    setEditing(null);
    setAdding(false);
  }

  function startEdit(f) {
    setEditing(f.id);
    setAdding(false);
    setName(f.name);
    setType(f.type);
    setOptions(Array.isArray(f.options) ? f.options.join(", ") : "");
    setRequired(!!f.required);
  }

  async function create() {
    if (!name.trim()) return;
    setBusy("create");
    try {
      const res = await fetch(`/api/boards/${boardId}/custom-fields`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type,
          options: type === "select" ? options.split(",").map((o) => o.trim()).filter(Boolean) : undefined,
          required,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || "Could not create field.", type: "error" });
      } else {
        resetForm();
        load();
        setToast("Field added");
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setBusy(null);
  }

  async function saveEdit() {
    if (!editing || !name.trim()) return;
    setBusy("edit");
    try {
      const res = await fetch(`/api/boards/${boardId}/custom-fields/${editing}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type,
          options: type === "select" ? options.split(",").map((o) => o.trim()).filter(Boolean) : [],
          required,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || "Could not update field.", type: "error" });
      } else {
        resetForm();
        load();
        setToast("Field updated");
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setBusy(null);
  }

  async function remove(field) {
    if (!window.confirm(`Delete the "${field.name}" field? Values on tasks will be removed too.`)) return;
    setBusy(field.id);
    try {
      const res = await fetch(`/api/boards/${boardId}/custom-fields/${field.id}`, { method: "DELETE" });
      if (res.ok) {
        load();
        setToast("Field deleted");
      } else {
        setToast({ message: "Could not delete field.", type: "error" });
      }
    } catch {
      setToast({ message: "Something went wrong.", type: "error" });
    }
    setBusy(null);
  }

  const formOpen = adding || editing;

  return (
    <>
      <section className="mt-6 rounded-2xl border border-line bg-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-bold text-ink">Custom fields</h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Add your own fields to every task on this board, like Severity, Story points or Sprint.
            </p>
          </div>
          {canEdit && !formOpen && (
            <button
              onClick={() => { setAdding(true); setEditing(null); setName(""); setType("text"); setOptions(""); setRequired(false); }}
              className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-2 text-[12px] font-medium text-ink transition-colors hover:bg-surface"
            >
              <Plus size={13} />
              Add field
            </button>
          )}
        </div>

        {/* Form */}
        {formOpen && (
          <div className="mt-5 rounded-xl border border-line bg-surface p-4">
            <h3 className="text-[13px] font-semibold text-ink">{editing ? "Edit field" : "New field"}</h3>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted">Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Severity"
                  className="w-full rounded-lg border border-line bg-card px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted">Type</label>
                <div className="flex flex-wrap gap-1.5">
                  {TYPES.map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        onClick={() => setType(t.id)}
                        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                          type === t.id ? "border-brand bg-brand/10 text-brand" : "border-line bg-card text-muted hover:text-ink"
                        }`}
                      >
                        <Icon size={12} />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {type === "select" && (
              <div className="mt-3">
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Options (comma separated)
                </label>
                <input
                  value={options}
                  onChange={(e) => setOptions(e.target.value)}
                  placeholder="Low, Medium, High"
                  className="w-full rounded-lg border border-line bg-card px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand focus:outline-none"
                />
              </div>
            )}

            <label className="mt-3 flex items-center gap-2 text-[13px] text-ink">
              <input
                type="checkbox"
                checked={required}
                onChange={(e) => setRequired(e.target.checked)}
                className="rounded border-line text-brand"
              />
              Required field
            </label>

            <div className="mt-4 flex gap-2">
              <button
                onClick={editing ? saveEdit : create}
                disabled={busy === "create" || busy === "edit" || !name.trim()}
                className="flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
              >
                {(busy === "create" || busy === "edit") && <Loader2 size={13} className="animate-spin" />}
                {editing ? <Check size={13} /> : <Plus size={13} />}
                {editing ? "Save" : "Create"}
              </button>
              <button
                onClick={resetForm}
                className="flex items-center gap-1.5 rounded-lg border border-line px-4 py-2 text-[13px] font-medium text-muted transition-colors hover:text-ink"
              >
                <X size={13} />
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* List */}
        {loading ? (
          <div className="mt-5 space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3">
                <Skeleton className="h-7 w-7 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-7 w-7 shrink-0 rounded-lg" />
              </div>
            ))}
          </div>
        ) : fields.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-8 text-center text-[13px] text-muted">
            No custom fields yet. Labels cover color and name, custom fields cover everything else.
          </p>
        ) : (
          <div className="mt-5 divide-y divide-line overflow-hidden rounded-xl border border-line">
            {fields.map((f) => {
              const TypeIcon = TYPES.find((t) => t.id === f.type)?.icon || Type;
              return (
                <div key={f.id} className="flex items-center justify-between gap-3 bg-card px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-muted">
                      <TypeIcon size={13} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-ink">
                        {f.name}
                        {f.required && <span className="ml-1.5 text-[11px] font-normal text-red-500">required</span>}
                      </p>
                      <p className="truncate text-[11px] text-muted">
                        {TYPES.find((t) => t.id === f.type)?.label || f.type}
                        {f.type === "select" && Array.isArray(f.options) && f.options.length ? ` · ${f.options.join(", ")}` : ""}
                        {f._count?.values ? ` · ${f._count.values} task${f._count.values === 1 ? "" : "s"} using it` : ""}
                      </p>
                    </div>
                  </div>
                  {canEdit && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={() => startEdit(f)}
                        className="p-1.5 text-faint transition-colors hover:text-ink"
                        title="Edit field"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => remove(f)}
                        disabled={busy === f.id}
                        className="p-1.5 text-faint transition-colors hover:text-red-500 disabled:opacity-50"
                        title="Delete field"
                      >
                        {busy === f.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ToastContainer toast={toast} onDone={() => setToast(null)} />
    </>
  );
}
