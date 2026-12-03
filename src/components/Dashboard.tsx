"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ProjectMeta } from "@/lib/types";
import { ProjectView } from "./ProjectView";
import { UnifiedView } from "./UnifiedView";
import { Sidebar, type CurrentUser } from "./Sidebar";
import { UsersSettings } from "./UsersSettings";
import { AlertsView } from "./AlertsView";
import { AllUploadsView } from "./AllUploadsView";
import { EncargadosView } from "./EncargadosView";

const SETTINGS_USERS_ID = "settings-users";
const ALERTS_ID = "alerts";
const UPLOADS_ID = "uploads";
const ENCARGADOS_ID = "encargados";

export function Dashboard() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectMeta[]>([]);
  const [activeId, setActiveId] = useState<string>("unified");
  const [loading, setLoading] = useState(true);
  const [unifiedKey, setUnifiedKey] = useState(0);
  const [user, setUser] = useState<CurrentUser | null>(null);

  async function loadProjects() {
    const res = await fetch("/api/projects");
    const data = await res.json();
    setProjects(data.projects ?? []);
    setLoading(false);
  }

  async function loadUser() {
    const res = await fetch("/api/auth/me");
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial al montar
    loadProjects();
    loadUser();
  }, []);

  async function handleCreate(name: string) {
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    setProjects((prev) => [...prev, data.project]);
    setActiveId(data.project.id);
  }

  async function handleRename(id: string, name: string) {
    const res = await fetch(`/api/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (res.ok) {
      setProjects((prev) => prev.map((p) => (p.id === id ? data.project : p)));
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/projects/${id}`, { method: "DELETE" });
    setProjects((prev) => prev.filter((p) => p.id !== id));
    if (activeId === id) setActiveId("unified");
    setUnifiedKey((k) => k + 1);
  }

  function handleProjectUpdated(updated: ProjectMeta) {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setUnifiedKey((k) => k + 1);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  if (loading) {
    return <p className="py-10 text-center text-sm text-[var(--muted)]">Cargando proyectos…</p>;
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        projects={projects}
        activeId={activeId}
        onSelect={setActiveId}
        onCreate={handleCreate}
        onRename={handleRename}
        onDelete={handleDelete}
        onMasterUploadDone={() => setUnifiedKey((k) => k + 1)}
        user={user}
        onLogout={handleLogout}
        onOpenUsers={() => setActiveId(SETTINGS_USERS_ID)}
        onOpenUploads={() => setActiveId(UPLOADS_ID)}
        onOpenEncargados={() => setActiveId(ENCARGADOS_ID)}
      />
      <main className="h-screen flex-1 overflow-y-auto p-6">
        {activeId === SETTINGS_USERS_ID ? (
          <UsersSettings />
        ) : activeId === UPLOADS_ID ? (
          <AllUploadsView />
        ) : activeId === ENCARGADOS_ID ? (
          <EncargadosView />
        ) : activeId === ALERTS_ID ? (
          <AlertsView />
        ) : activeId === "unified" ? (
          <UnifiedView refreshKey={unifiedKey} />
        ) : (
          <ProjectView
            projectId={activeId}
            onProjectUpdated={handleProjectUpdated}
            canEdit={user?.role === "admin"}
          />
        )}
      </main>
    </div>
  );
}
