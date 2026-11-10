import Pusher from "pusher";

const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID,
  key: process.env.PUSHER_KEY,
  secret: process.env.PUSHER_SECRET,
  cluster: process.env.PUSHER_CLUSTER,
  useTLS: true,
});

// Fire-and-forget: never block the API response on Pusher's network hop.
// Include actorId so clients can skip the echo of their own mutation.
// Optional payload lets clients patch state instantly instead of refetching.
// payload examples:
//   { task }                       // created or updated (full flattened task)
//   { deletedTaskId }
//   { column } / { deletedColumnId }
//   { label } / { deletedLabelId }
//   { taskId, subtask, subtaskOp } // subtask add/toggle/remove
//   { taskId }                     // generic entity touch (comment/attachment)
export function notifyBoard(boardId, actorId = null, payload = null) {
  if (!boardId) return;
  pusher
    .trigger(`private-board-${boardId}`, "board:changed", { actorId, ...(payload || {}) })
    .catch((err) => console.error("Pusher board notify failed:", err?.message || err));
}

export function notifyWorkspace(workspaceId, actorId = null, payload = null) {
  if (!workspaceId) return;
  pusher
    .trigger(`private-workspace-${workspaceId}`, "workspace:changed", { actorId, ...(payload || {}) })
    .catch((err) => console.error("Pusher workspace notify failed:", err?.message || err));
}

export default pusher;
