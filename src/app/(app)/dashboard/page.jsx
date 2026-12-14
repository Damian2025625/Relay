"use client";

import { useEffect, useState, Suspense } from "react";
import { Plus, FolderKanban, UploadCloud } from "lucide-react";
import { useDashboard } from "./context";
import BoardView from "@/components/dashboard/BoardView";
import NewProjectModal from "@/components/dashboard/NewProjectModal";
import ImportProjectModal from "@/components/dashboard/ImportProjectModal";

export default function DashboardPage() {
  const { user, boards, activeBoardId, selectBoard, activeWorkspaceId, activeWorkspace, loadWorkspaces, focusMode, setFocusMode } = useDashboard();
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [autoSelected, setAutoSelected] = useState(false);

  const role = activeWorkspace?.role;
  const canManageProjects = role === "owner" || role === "admin";
  const canCreateTask = role === "owner" || role === "admin" || role === "editor";

  // Auto-select the most recent project when none is selected
  useEffect(() => {
    if (!autoSelected && !activeBoardId && boards.length > 0) {
      (async () => {
        await Promise.resolve(); // yield so setState is not synchronous within the effect
        setAutoSelected(true);
        selectBoard(boards[0].id, true);
      })();
    }
  }, [boards, activeBoardId, selectBoard, autoSelected]);

  async function createProject(projectName, columns) {
    if (!projectName || creating || !activeWorkspaceId) return;
    setCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: projectName, workspaceId: activeWorkspaceId, columns }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (res.ok) {
        setShowModal(false);
        selectBoard(data.board.id);
        loadWorkspaces();
      }
    } catch {}
    setCreating(false);
  }

  // Empty state: no projects at all
  if (boards.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <div className="mb-6 flex justify-center">
            <FolderKanban size={48} className="text-[#C4C4C4]" />
          </div>
          <h1 className="text-[24px] font-bold tracking-[-0.01em] text-ink">
            No projects yet
          </h1>
          <p className="mx-auto mt-2 max-w-[400px] text-[14px] leading-6 text-muted">
            Create your first project to start organizing tasks with your team.
          </p>
          {canManageProjects && (
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Plus size={15} strokeWidth={2.5} />
                New Project
              </button>
              <button
                onClick={() => setShowImportModal(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-card px-4 py-2.5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface"
              >
                <UploadCloud size={15} />
                Import Board
              </button>
            </div>
          )}
        </div>

        <NewProjectModal
          open={showModal}
          onClose={() => setShowModal(false)}
          onCreate={createProject}
          creating={creating}
          onOpenImport={() => setShowImportModal(true)}
        />

        <ImportProjectModal
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
          workspaceId={activeWorkspaceId}
          onImportSuccess={(b) => {
            selectBoard(b.id);
            loadWorkspaces();
          }}
        />
      </div>
    );
  }

  // Show board view
  if (!activeBoardId) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        </div>
      }
    >
      <BoardView
        key={activeBoardId}
        boardId={activeBoardId}
        workspaceId={activeWorkspaceId}
        workspaceRole={role}
        canCreateTask={canCreateTask}
        currentUserId={user?.id || null}
        focusMode={focusMode}
        setFocusMode={setFocusMode}
        boards={boards}
        onSelectBoard={selectBoard}
        onBoardsRefresh={loadWorkspaces}
      />
    </Suspense>
  );
}
