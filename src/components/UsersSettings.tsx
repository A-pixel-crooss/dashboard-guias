"use client";

import { useEffect, useState } from "react";
import type { PublicUser } from "@/lib/users";
import type { ProjectMeta } from "@/lib/types";

function CheckboxList({
  options,
  selected,
  onToggle,
  emptyMessage,
  columnsClassName = "grid-cols-2 sm:grid-cols-3",
  maxHeightClassName = "max-h-36",
}: {
  options: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  emptyMessage: string;
  columnsClassName?: string;
  maxHeightClassName?: string;
}) {
  if (options.length === 0) {
    return <p className="text-xs text-[var(--muted)]">{emptyMessage}</p>;
  }
  return (
    <div
      className={`grid ${maxHeightClassName} ${columnsClassName} gap-1.5 overflow-y-auto rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] p-2`}
    >
      {options.map((o) => (
        <label key={o.id} className="flex items-center gap-1.5 text-xs text-[var(--ink-soft)]">
          <input type="checkbox" checked={selected.includes(o.id)} onChange={() => onToggle(o.id)} />
          <span className="truncate" title={o.label}>
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}

function toggleInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

interface EditModalProps {
  user: PublicUser;
  projectOptions: { id: string; label: string }[];
  cityOptions: { id: string; label: string }[];
  onClose: () => void;
  onSave: (patch: Record<string, unknown>) => Promise<boolean>;
}

function EditUserModal({ user, projectOptions, cityOptions, onClose, onSave }: EditModalProps) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [projectIds, setProjectIds] = useState<string[]>(user.assignedProjectIds ?? []);
  const [cityIds, setCityIds] = useState<string[]>(user.assignedCities ?? []);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const ok = await onSave({
        name,
        email,
        assignedProjectIds: projectIds,
        assignedCities: cityIds,
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-lg">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3">
          <h2 className="panel-title">Editar usuario</h2>
          <button onClick={onClose} className="text-[var(--muted)] hover:text-[var(--ink)]">
            ✕
          </button>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="label-xs mb-1">Nombre</p>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <p className="label-xs mb-1">Correo</p>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div>
            <p className="label-xs mb-1">Proyectos a cargo</p>
            <CheckboxList
              options={projectOptions}
              selected={projectIds}
              onToggle={(id) => setProjectIds((prev) => toggleInList(prev, id))}
              emptyMessage="Sin proyectos todavía."
              columnsClassName="grid-cols-2 sm:grid-cols-3"
              maxHeightClassName="max-h-48"
            />
          </div>

          <div>
            <p className="label-xs mb-1">Ciudades a cargo</p>
            <CheckboxList
              options={cityOptions}
              selected={cityIds}
              onToggle={(id) => setCityIds((prev) => toggleInList(prev, id))}
              emptyMessage="Sin ciudades todavía (sube datos primero)."
              columnsClassName="grid-cols-2 sm:grid-cols-3"
              maxHeightClassName="max-h-48"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-[var(--border)] px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-sm text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
          >
            {saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function UsersSettings() {
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [projects, setProjects] = useState<ProjectMeta[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "viewer">("viewer");
  const [newProjectIds, setNewProjectIds] = useState<string[]>([]);
  const [newCities, setNewCities] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  const [editingUser, setEditingUser] = useState<PublicUser | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    const [usersRes, projectsRes, unifiedRes] = await Promise.all([
      fetch("/api/users"),
      fetch("/api/projects"),
      fetch("/api/report/unified"),
    ]);
    if (usersRes.ok) {
      const data = await usersRes.json();
      setUsers(data.users);
    } else {
      setError("No se pudo cargar la lista de usuarios.");
    }
    if (projectsRes.ok) {
      const data = await projectsRes.json();
      setProjects(data.projects ?? []);
    }
    if (unifiedRes.ok) {
      const data = await unifiedRes.json();
      setCities((data.report?.porCiudad ?? []).map((c: { ciudad: string }) => c.ciudad));
    }
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de usuarios/proyectos/ciudades al montar
    load();
  }, []);

  const projectOptions = projects.map((p) => ({ id: p.id, label: p.name }));
  const cityOptions = cities.map((c) => ({ id: c, label: c }));

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setFormError(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          name,
          password,
          role,
          assignedProjectIds: newProjectIds,
          assignedCities: newCities,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "No se pudo crear el usuario");
        return;
      }
      setEmail("");
      setName("");
      setPassword("");
      setRole("viewer");
      setNewProjectIds([]);
      setNewCities([]);
      await load();
    } finally {
      setCreating(false);
    }
  }

  async function patchUser(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data.error ?? "No se pudo actualizar el usuario");
      return false;
    }
    await load();
    return true;
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este usuario definitivamente? Esta acción no se puede deshacer.")) return;
    const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data.error ?? "No se pudo eliminar el usuario");
      return;
    }
    await load();
  }

  async function handleToggleActive(u: PublicUser) {
    const nextActive = !(u.active ?? true);
    if (nextActive === false && !confirm(`¿Inactivar a ${u.email}? No podrá iniciar sesión hasta que lo reactives.`)) {
      return;
    }
    await patchUser(u.id, { active: nextActive });
  }

  async function handleRoleChange(id: string, newRole: "admin" | "viewer") {
    await patchUser(id, { role: newRole });
  }

  async function handleResetPassword(id: string, email: string) {
    const newPassword = prompt(`Nueva contraseña para ${email} (mínimo 8 caracteres):`);
    if (!newPassword) return;
    if (newPassword.length < 8) {
      alert("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    const ok = await patchUser(id, { password: newPassword });
    if (ok) alert("Contraseña actualizada.");
  }

  function labelsFor(ids: string[] | undefined, options: { id: string; label: string }[]): string {
    if (!ids || ids.length === 0) return "—";
    const byId = new Map(options.map((o) => [o.id, o.label]));
    return ids.map((id) => byId.get(id) ?? id).join(", ");
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
          Configuración · Usuarios
        </h2>
        <p className="panel-sub">
          Crea cuentas, edita datos, cambia roles e inactiva accesos. Asigna proyectos/ciudades a cada
          encargado para llevar seguimiento de sus gestiones.
        </p>
      </div>

      <div className="panel p-4">
        <h3 className="panel-title mb-3">Crear nuevo usuario</h3>
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="email"
            required
            placeholder="correo@empresa.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          <input
            placeholder="Nombre (opcional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "admin" | "viewer")}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          >
            <option value="viewer">Visualizador (ve y comenta)</option>
            <option value="admin">Administrador (sube y edita)</option>
          </select>
          <input
            type="password"
            required
            minLength={8}
            placeholder="Contraseña (mín. 8 caracteres)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />

          <div className="col-span-full grid gap-3 sm:grid-cols-2">
            <div>
              <p className="label-xs mb-1">Proyectos a cargo</p>
              <CheckboxList
                options={projectOptions}
                selected={newProjectIds}
                onToggle={(id) => setNewProjectIds((prev) => toggleInList(prev, id))}
                emptyMessage="Sin proyectos todavía."
              />
            </div>
            <div>
              <p className="label-xs mb-1">Ciudades a cargo</p>
              <CheckboxList
                options={cityOptions}
                selected={newCities}
                onToggle={(id) => setNewCities((prev) => toggleInList(prev, id))}
                emptyMessage="Sin ciudades todavía (sube datos primero)."
              />
            </div>
          </div>

          {formError && <p className="col-span-full text-xs text-[var(--bad)]">{formError}</p>}
          <button
            type="submit"
            disabled={creating}
            className="col-span-full rounded-md bg-[var(--accent)] py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60 sm:col-span-1"
          >
            {creating ? "Creando…" : "Crear usuario"}
          </button>
        </form>
      </div>

      <div className="panel overflow-x-auto p-0">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h3 className="panel-title">Usuarios existentes ({users.length})</h3>
          {loading && <span className="text-xs text-[var(--muted)]">Cargando…</span>}
        </div>
        {error && <p className="px-4 py-3 text-sm text-[var(--bad)]">{error}</p>}
        <table className="data-table">
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Proyectos</th>
              <th>Ciudades</th>
              <th>Estado</th>
              <th>Creado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isActive = u.active ?? true;
              return (
                <tr key={u.id}>
                  <td>
                    <span className="font-medium text-[var(--ink)]">{u.name}</span>
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value as "admin" | "viewer")}
                      className="rounded border border-[var(--border-strong)] bg-[var(--surface-muted)] px-1.5 py-1 text-xs"
                    >
                      <option value="viewer">Visualizador</option>
                      <option value="admin">Administrador</option>
                    </select>
                  </td>
                  <td className="max-w-[180px] truncate" title={labelsFor(u.assignedProjectIds, projectOptions)}>
                    <span className="text-xs text-[var(--ink-soft)]">{labelsFor(u.assignedProjectIds, projectOptions)}</span>
                  </td>
                  <td className="max-w-[160px] truncate" title={labelsFor(u.assignedCities, cityOptions)}>
                    <span className="text-xs text-[var(--ink-soft)]">{labelsFor(u.assignedCities, cityOptions)}</span>
                  </td>
                  <td>
                    <span className={isActive ? "pill pill-good" : "pill pill-bad"}>
                      {isActive ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="text-xs text-[var(--muted)]">
                    {new Date(u.createdAt).toLocaleDateString("es-CO")}
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        onClick={() => setEditingUser(u)}
                        className="rounded border border-[var(--border-strong)] px-2 py-1 text-xs text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleResetPassword(u.id, u.email)}
                        className="rounded border border-[var(--border-strong)] px-2 py-1 text-xs text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
                      >
                        Restablecer contraseña
                      </button>
                      <button
                        onClick={() => handleToggleActive(u)}
                        className={
                          isActive
                            ? "rounded border border-[var(--warn)] px-2 py-1 text-xs text-[var(--warn)] hover:bg-[var(--warn-bg)]"
                            : "rounded border border-[var(--good)] px-2 py-1 text-xs text-[var(--good)] hover:bg-[var(--good-bg)]"
                        }
                      >
                        {isActive ? "Inactivar" : "Reactivar"}
                      </button>
                      <button
                        onClick={() => handleDelete(u.id)}
                        className="rounded border border-[var(--bad)] px-2 py-1 text-xs text-[var(--bad)] hover:bg-[var(--bad-bg)]"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editingUser && (
        <EditUserModal
          user={editingUser}
          projectOptions={projectOptions}
          cityOptions={cityOptions}
          onClose={() => setEditingUser(null)}
          onSave={(patch) => patchUser(editingUser.id, patch)}
        />
      )}
    </div>
  );
}
