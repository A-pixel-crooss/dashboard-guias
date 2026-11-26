"use client";

import { useEffect, useState } from "react";
import type { PublicUser } from "@/lib/users";

export function UsersPanel({ onClose }: { onClose: () => void }) {
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "viewer">("viewer");
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/users");
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users);
    }
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de usuarios al montar
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo crear el usuario");
        return;
      }
      setEmail("");
      setName("");
      setPassword("");
      setRole("viewer");
      await load();
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este usuario?")) return;
    await fetch(`/api/users/${id}`, { method: "DELETE" });
    await load();
  }

  async function handleRoleChange(id: string, newRole: "admin" | "viewer") {
    await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    await load();
  }

  async function handleResetPassword(id: string, email: string) {
    const newPassword = prompt(`Nueva contraseña para ${email} (mínimo 8 caracteres):`);
    if (!newPassword) return;
    if (newPassword.length < 8) {
      alert("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    const res = await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword }),
    });
    if (res.ok) alert("Contraseña actualizada.");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="panel w-full max-w-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3">
          <h2 className="panel-title">Usuarios</h2>
          <button onClick={onClose} className="text-[var(--muted)] hover:text-[var(--ink)]">
            ✕
          </button>
        </div>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5">
          <form
            onSubmit={handleCreate}
            className="grid grid-cols-2 gap-3 rounded-lg border border-[var(--border)] p-3"
          >
            <div className="col-span-2 label-xs">Crear usuario</div>
            <input
              type="email"
              required
              placeholder="correo@empresa.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="col-span-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
            />
            <input
              placeholder="Nombre (opcional)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "admin" | "viewer")}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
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
              className="col-span-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
            />
            {error && <p className="col-span-2 text-xs text-[var(--bad)]">{error}</p>}
            <button
              type="submit"
              disabled={creating}
              className="col-span-2 rounded-md bg-[var(--accent)] py-1.5 text-sm font-medium text-white hover:brightness-110 disabled:opacity-60"
            >
              {creating ? "Creando…" : "Crear usuario"}
            </button>
          </form>

          <div>
            <p className="label-xs mb-2">Usuarios existentes {loading && "(cargando…)"}</p>
            <div className="space-y-1">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-[var(--border)] px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink)]">{u.email}</p>
                    <p className="text-xs text-[var(--muted)]">{u.name}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value as "admin" | "viewer")}
                      className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-1 text-xs"
                    >
                      <option value="viewer">Visualizador</option>
                      <option value="admin">Administrador</option>
                    </select>
                    <button
                      onClick={() => handleResetPassword(u.id, u.email)}
                      className="rounded border border-[var(--border)] px-2 py-1 text-xs text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
                    >
                      Cambiar contraseña
                    </button>
                    <button
                      onClick={() => handleDelete(u.id)}
                      className="rounded border border-[var(--border)] px-2 py-1 text-xs text-[var(--bad)] hover:bg-[var(--bad-bg)]"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
