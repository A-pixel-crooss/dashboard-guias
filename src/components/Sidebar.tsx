"use client";

import { useEffect, useState } from "react";
import type { ProjectMeta } from "@/lib/types";
import { MasterUploadButton } from "./MasterUploadButton";

export interface CurrentUser {
  id: string;
  email: string;
  role: "admin" | "viewer";
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function Sidebar({
  projects,
  activeId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  onMasterUploadDone,
  user,
  onLogout,
  onOpenUsers,
  onOpenUploads,
  onOpenEncargados,
}: {
  projects: ProjectMeta[];
  activeId: string;
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onMasterUploadDone: () => void;
  user: CurrentUser | null;
  onLogout: () => void;
  onOpenUsers: () => void;
  onOpenUploads: () => void;
  onOpenEncargados: () => void;
}) {
  const isAdmin = user?.role === "admin";
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("sidebarCollapsed");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restaura el estado colapsado guardado al montar
    if (stored === "1") setCollapsed(true);
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebarCollapsed", next ? "1" : "0");
      return next;
    });
  }

  function startEdit(p: ProjectMeta) {
    setEditingId(p.id);
    setEditValue(p.name);
  }

  function commitEdit() {
    if (editingId && editValue.trim()) {
      onRename(editingId, editValue.trim());
    }
    setEditingId(null);
  }

  return (
    <aside
      className={`flex h-screen shrink-0 flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] transition-[width] duration-150 ${
        collapsed ? "w-[64px]" : "w-64"
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--sidebar-border)] p-3">
        {!collapsed && (
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-bold uppercase tracking-wide text-[var(--sidebar-ink)]">
              Dashboard de Guías
            </h1>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--sidebar-muted)]">
              Reporte por proyecto
            </p>
          </div>
        )}
        <button
          onClick={toggleCollapsed}
          title={collapsed ? "Expandir" : "Contraer"}
          className="shrink-0 rounded-md border border-[var(--sidebar-border)] p-1.5 text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)]"
        >
          {collapsed ? "»" : "«"}
        </button>
      </div>

      {isAdmin && !collapsed && (
        <div className="border-b border-[var(--sidebar-border)] p-3">
          <MasterUploadButton onDone={onMasterUploadDone} />
        </div>
      )}

      <nav className="flex-1 overflow-y-auto p-2">
        <button
          onClick={() => onSelect("unified")}
          title="General"
          className={`mb-1 w-full rounded-md px-3 py-2 text-left text-sm font-medium ${
            activeId === "unified"
              ? "bg-[var(--accent)] text-white"
              : "bg-[var(--sidebar-hover)] text-[var(--sidebar-ink)] hover:brightness-125"
          }`}
        >
          {collapsed ? "★" : "General"}
        </button>

        <button
          onClick={() => onSelect("alerts")}
          title="Alertas y gestión"
          className={`mb-1 w-full rounded-md px-3 py-2 text-left text-sm font-medium ${
            activeId === "alerts"
              ? "bg-[var(--accent)] text-white"
              : "bg-[var(--sidebar-hover)] text-[var(--sidebar-ink)] hover:brightness-125"
          }`}
        >
          {collapsed ? "⚠" : "Alertas y gestión"}
        </button>

        {!collapsed && (
          <p className="mt-3 mb-1 px-3 text-[11px] font-semibold uppercase tracking-wide text-[var(--sidebar-muted)]">
            Proyectos
          </p>
        )}
        <ul className="space-y-0.5">
          {projects.map((p) => (
            <li key={p.id} className="group relative">
              {editingId === p.id ? (
                <input
                  autoFocus
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitEdit();
                    if (e.key === "Escape") setEditingId(null);
                  }}
                  className="w-full rounded-md border border-[var(--accent)] bg-[var(--sidebar-hover)] px-3 py-1.5 text-sm text-[var(--sidebar-ink)] outline-none"
                />
              ) : (
                <button
                  onClick={() => onSelect(p.id)}
                  className={`w-full rounded-md py-1.5 text-left text-sm ${
                    !collapsed ? "truncate px-3 pr-12" : "px-0.5 text-center font-semibold"
                  } ${
                    activeId === p.id
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--sidebar-ink)] hover:bg-[var(--sidebar-hover)]"
                  }`}
                  title={p.name}
                >
                  {collapsed ? initials(p.name) : p.name}
                </button>
              )}
              {isAdmin && editingId !== p.id && !collapsed && (
                <div className="absolute right-1.5 top-1/2 hidden -translate-y-1/2 gap-0.5 group-hover:flex">
                  <button
                    title="Renombrar"
                    onClick={(e) => {
                      e.stopPropagation();
                      startEdit(p);
                    }}
                    className="rounded p-1 text-[10px] text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-ink)]"
                  >
                    ✎
                  </button>
                  <button
                    title="Eliminar proyecto"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`¿Eliminar "${p.name}" y todos sus datos cargados?`)) {
                        onDelete(p.id);
                      }
                    }}
                    className="rounded p-1 text-[10px] text-[var(--sidebar-muted)] hover:bg-[var(--bad)] hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {isAdmin && !collapsed && (
          <button
            onClick={() => onCreate(`Proyecto ${projects.length + 1}`)}
            className="mt-2 w-full rounded-md border border-dashed border-[var(--sidebar-border)] px-3 py-1.5 text-left text-sm text-[var(--sidebar-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            + Agregar proyecto
          </button>
        )}
      </nav>

      <div className="relative border-t border-[var(--sidebar-border)] p-3">
        {settingsOpen && isAdmin && (
          <div
            className={`absolute bottom-full z-10 mb-1 overflow-hidden rounded-md border border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] shadow-lg ${
              collapsed ? "left-full ml-1 w-44" : "left-3 right-3"
            }`}
          >
            <button
              onClick={() => {
                onOpenUploads();
                setSettingsOpen(false);
              }}
              className={`block w-full px-3 py-2 text-left text-xs font-medium hover:bg-[var(--sidebar-hover)] ${
                activeId === "uploads" ? "text-[var(--accent)]" : "text-[var(--sidebar-ink)]"
              }`}
            >
              🗂 Historial de cargas
            </button>
            <button
              onClick={() => {
                onOpenEncargados();
                setSettingsOpen(false);
              }}
              className={`block w-full px-3 py-2 text-left text-xs font-medium hover:bg-[var(--sidebar-hover)] ${
                activeId === "encargados" ? "text-[var(--accent)]" : "text-[var(--sidebar-ink)]"
              }`}
            >
              📋 Seguimiento por encargado
            </button>
            <button
              onClick={() => {
                onOpenUsers();
                setSettingsOpen(false);
              }}
              className={`block w-full px-3 py-2 text-left text-xs font-medium hover:bg-[var(--sidebar-hover)] ${
                activeId === "settings-users" ? "text-[var(--accent)]" : "text-[var(--sidebar-ink)]"
              }`}
            >
              👤 Gestionar usuarios
            </button>
          </div>
        )}

        {user && !collapsed && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[var(--sidebar-ink)]">{user.email}</p>
              <p className="text-[11px] text-[var(--sidebar-muted)]">
                {user.role === "admin" ? "Administrador" : "Visualizador"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {isAdmin && (
                <button
                  onClick={() => setSettingsOpen((o) => !o)}
                  title="Configuración"
                  className={`rounded border px-2 py-1 text-[11px] ${
                    settingsOpen || activeId === "uploads" || activeId === "settings-users" || activeId === "encargados"
                      ? "border-[var(--accent)] text-[var(--accent)]"
                      : "border-[var(--sidebar-border)] text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)]"
                  }`}
                >
                  ⚙
                </button>
              )}
              <button
                onClick={onLogout}
                className="rounded border border-[var(--sidebar-border)] px-2 py-1 text-[11px] text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)]"
              >
                Salir
              </button>
            </div>
          </div>
        )}
        {user && collapsed && (
          <div className="flex flex-col gap-1.5">
            {isAdmin && (
              <button
                onClick={() => setSettingsOpen((o) => !o)}
                title="Configuración"
                className={`w-full rounded border py-1 text-[11px] ${
                  settingsOpen || activeId === "uploads" || activeId === "settings-users" || activeId === "encargados"
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-[var(--sidebar-border)] text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)]"
                }`}
              >
                ⚙
              </button>
            )}
            <button
              onClick={onLogout}
              title={`Salir (${user.email})`}
              className="w-full rounded border border-[var(--sidebar-border)] py-1 text-[11px] text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-hover)]"
            >
              Salir
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
