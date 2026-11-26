"use client";

import { useState } from "react";
import type { ProjectMeta } from "@/lib/types";
import { MasterUploadButton } from "./MasterUploadButton";

export interface CurrentUser {
  id: string;
  email: string;
  role: "admin" | "viewer";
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
}) {
  const isAdmin = user?.role === "admin";
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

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
    <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
      <div className="border-b border-zinc-200 dark:border-zinc-800 p-4">
        <h1 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">Dashboard de Guías</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">Reporte por proyecto</p>
      </div>

      {isAdmin && (
        <div className="border-b border-zinc-200 dark:border-zinc-800 p-3">
          <MasterUploadButton onDone={onMasterUploadDone} />
        </div>
      )}

      <nav className="flex-1 overflow-y-auto p-2">
        <button
          onClick={() => onSelect("unified")}
          className={`mb-1 w-full rounded-md px-3 py-2 text-left text-sm font-medium ${
            activeId === "unified"
              ? "bg-indigo-600 text-white"
              : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 hover:bg-indigo-100"
          }`}
        >
          Todos los proyectos
        </button>

        <p className="mt-3 mb-1 px-3 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
          Proyectos
        </p>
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
                  className="w-full rounded-md border border-indigo-400 px-3 py-1.5 text-sm outline-none dark:bg-zinc-900"
                />
              ) : (
                <button
                  onClick={() => onSelect(p.id)}
                  className={`w-full truncate rounded-md px-3 py-1.5 pr-12 text-left text-sm ${
                    activeId === p.id
                      ? "bg-indigo-600 text-white"
                      : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  }`}
                  title={p.name}
                >
                  {p.name}
                </button>
              )}
              {isAdmin && editingId !== p.id && (
                <div className="absolute right-1.5 top-1/2 hidden -translate-y-1/2 gap-0.5 group-hover:flex">
                  <button
                    title="Renombrar"
                    onClick={(e) => {
                      e.stopPropagation();
                      startEdit(p);
                    }}
                    className="rounded p-1 text-[10px] text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700"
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
                    className="rounded p-1 text-[10px] text-zinc-400 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950"
                  >
                    ✕
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {isAdmin && (
          <button
            onClick={() => onCreate(`Proyecto ${projects.length + 1}`)}
            className="mt-2 w-full rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-left text-sm text-zinc-500 dark:text-zinc-400 hover:border-indigo-400 hover:text-indigo-600"
          >
            + Agregar proyecto
          </button>
        )}
      </nav>

      <div className="border-t border-zinc-200 dark:border-zinc-800 p-3">
        {user && (
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">{user.email}</p>
              <p className="text-[11px] text-zinc-400">{user.role === "admin" ? "Administrador" : "Visualizador"}</p>
            </div>
            <button
              onClick={onLogout}
              className="shrink-0 rounded border border-zinc-300 dark:border-zinc-700 px-2 py-1 text-[11px] text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Salir
            </button>
          </div>
        )}
        {isAdmin && (
          <button
            onClick={onOpenUsers}
            className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            Gestionar usuarios
          </button>
        )}
      </div>
    </aside>
  );
}
