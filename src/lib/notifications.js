import { UserPlus, MessageSquare, AtSign, Users, ShieldCheck, LockOpen, ClipboardList, ClipboardCheck, Stamp } from "lucide-react";

export function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const TYPE_META = {
  assigned: { icon: UserPlus, color: "#2563EB", label: "assigned you" },
  comment: { icon: MessageSquare, color: "#16A34A", label: "commented on" },
  mention: { icon: AtSign, color: "#7C3AED", label: "mentioned you in" },
  invited: { icon: Users, color: "#D97706", label: "invited you to" },
  role_changed: { icon: ShieldCheck, color: "#DC2626", label: "changed your role" },
  unblocked: { icon: LockOpen, color: "#16A34A", label: "unblocked" },
  form_submission: { icon: ClipboardList, color: "#2563EB", label: "submitted" },
  approval_requested: { icon: ClipboardCheck, color: "#D97706", label: "requested your approval on" },
  approval_decided: { icon: Stamp, color: "#16A34A", label: "reviewed" },
};

export function describeNotification(n) {
  const meta = TYPE_META[n.type] || { label: "updated" };
  const actor = n.actor?.name || n.actor?.email || "Someone";
  switch (n.type) {
    case "invited":
      return (
        <>
          <span className="font-medium text-ink">{actor}</span> {meta.label}{" "}
          <span className="font-medium text-ink">{n.data?.workspaceName || "a workspace"}</span>
          {n.data?.role && <span className="text-muted"> as {n.data.role}</span>}
        </>
      );
    case "role_changed":
      return (
        <>
          <span className="font-medium text-ink">{actor}</span> changed your role to{" "}
          <span className="font-medium text-ink">{n.data?.role}</span>
        </>
      );
    case "form_submission":
      return (
        <>
          <span className="font-medium text-ink">{actor}</span> submitted{" "}
          <span className="font-medium text-ink">&quot;{n.task?.title || "a task"}&quot;</span>
          {n.data?.formName && <span className="text-muted"> via {n.data.formName}</span>}
        </>
      );
    case "approval_requested":
      return (
        <>
          <span className="font-medium text-ink">{actor}</span> requested your approval on{" "}
          <span className="font-medium text-ink">&quot;{n.task?.title || "a task"}&quot;</span>
        </>
      );
    case "approval_decided":
      return n.data?.outcome === "changes_requested" ? (
        <>
          <span className="font-medium text-ink">{actor}</span> requested changes on{" "}
          <span className="font-medium text-ink">&quot;{n.task?.title || "a task"}&quot;</span>
        </>
      ) : (
        <>
          <span className="font-medium text-ink">{actor}</span> approved{" "}
          <span className="font-medium text-ink">&quot;{n.task?.title || "a task"}&quot;</span>
        </>
      );
    default:
      return (
        <>
          <span className="font-medium text-ink">{actor}</span> {meta.label}{" "}
          <span className="font-medium text-ink">&quot;{n.task?.title || "a task"}&quot;</span>
        </>
      );
  }
}

export function notificationTarget(n) {
  if (n.task?.boardId && n.task?.id) {
    return `/dashboard?b=${n.task.boardId}&task=${n.task.id}`;
  }
  if (n.type === "invited") return "/dashboard/projects";
  if (n.type === "role_changed") return "/dashboard/settings/workspace";
  return "/dashboard/inbox";
}
