"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ProjectMeta } from "@/lib/types";
import { supabase } from "@/lib/supabase/client";
import { ProjectView } from "./ProjectView";
import { UnifiedView } from "./UnifiedView";
import { Sidebar, type CurrentUser } from "./Sidebar";
import { UsersSettings } from "./UsersSettings";
import { AlertsView } from "./AlertsView";
import { AllUploadsView } from "./AllUploadsView";
import { EncargadosView } from "./EncargadosView";

interface ProjectRow {
  id: string;
  name: string;
  created_at: string;
  last_upload_at: string | null;
  last_file_name: string | null;
  row_count: number;
  profile_key: string | null;
}

function fromRow(r: ProjectRow): ProjectMeta {
  return {
    id: r.id,
    name: r.name,
    createdAt: r.created_at,
    lastUploadAt: r.last_upload_at,
    lastFileName: r.last_file_name,
    rowCount: r.row_count,
    profileKey: r.profile_key ?? undefined,
  };
}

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
    const { data } = await supabase.from("projects").select("*").order("name");
    setProjects(((data as ProjectRow[]) ?? []).map(fromRow));
    setLoading(false);
  }

  async function loadUser() {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      setUser(null);
      router.push("/login");
      return;
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", session.user.id)
      .single();
    setUser({
      id: session.user.id,
      email: session.user.email ?? "",
      role: (profile?.role as "admin" | "viewer") ?? "viewer",
    });
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial al montar
    loadProjects();
    loadUser();
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) router.push("/login");
    });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(name: string) {
    const { data, error } = await supabase
      .from("projects")
      .insert({ name })
      .select()
      .single();
    if (error || !data) return;
    const project = fromRow(data as ProjectRow);
    setProjects((prev) => [...prev, project]);
    setActiveId(project.id);
  }

  async function handleRename(id: string, name: string) {
    const { data, error } = await supabase
      .from("projects")
      .update({ name })
      .eq("id", id)
      .select()
      .single();
    if (!error && data) {
      const project = fromRow(data as ProjectRow);
      setProjects((prev) => prev.map((p) => (p.id === id ? project : p)));
    }
  }

  async function handleDelete(id: string) {
    await supabase.from("projects").delete().eq("id", id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    if (activeId === id) setActiveId("unified");
    setUnifiedKey((k) => k + 1);
  }

  function handleProjectUpdated(updated: ProjectMeta) {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setUnifiedKey((k) => k + 1);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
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
