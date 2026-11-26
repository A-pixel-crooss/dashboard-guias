"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo iniciar sesión.");
        return;
      }
      router.push(params.get("next") || "/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl shadow-xl md:grid-cols-2">
        <div
          className="hidden flex-col justify-between p-8 text-white md:flex"
          style={{
            background: "linear-gradient(145deg, var(--accent) 0%, #342f7a 55%, var(--sidebar-bg) 100%)",
          }}
        >
          <div>
            <p className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
              Logística · Seguimiento de guías
            </p>
            <h1 className="mt-5 font-display text-3xl font-bold leading-tight">
              Dashboard de Guías
            </h1>
            <p className="mt-3 text-sm text-white/80">
              Plataforma interna para la <strong className="text-white">revisión del estado de las guías</strong> de
              cada proyecto: cuántas están finalizadas, cuáles siguen abiertas y cuáles requieren justificación.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-lg bg-white/10 px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--good)] text-sm font-bold">
                ✓
              </span>
              <p className="text-sm text-white/90">Estado y avance de cada guía, por proyecto y unificado</p>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-white/10 px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--warn)] text-sm font-bold text-[#3a2900]">
                !
              </span>
              <p className="text-sm text-white/90">Alertas de guías abiertas hace más de 2 días</p>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-white/10 px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/80 text-sm font-bold text-[var(--accent)]">
                ★
              </span>
              <p className="text-sm text-white/90">Historial diario y comentarios de justificación</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 bg-[var(--surface)] p-8">
          <div className="md:hidden">
            <p
              className="inline-block rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]"
              style={{ background: "color-mix(in srgb, var(--accent) 12%, transparent)" }}
            >
              Seguimiento de guías
            </p>
          </div>
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
              Iniciar sesión
            </h2>
            <p className="panel-sub">Ingresa con tu cuenta para revisar los estados de las guías.</p>
          </div>
          <div className="space-y-1">
            <label className="label-xs">Correo</label>
            <input
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="space-y-1">
            <label className="label-xs">Contraseña</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </div>
          {error && (
            <p className="rounded-md bg-[var(--bad-bg)] px-3 py-2 text-sm text-[var(--bad)]">{error}</p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-md bg-[var(--accent)] py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 disabled:opacity-60"
          >
            {busy ? "Entrando…" : "Entrar"}
          </button>
          <p className="text-center text-[11px] text-[var(--muted)]">
            ¿Olvidaste tu contraseña? Pide a un administrador que la restablezca desde Configuración de usuarios.
          </p>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
