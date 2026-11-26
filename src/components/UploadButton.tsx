"use client";

import { useRef, useState } from "react";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function UploadButton({
  onUpload,
}: {
  onUpload: (
    file: File,
    date: string
  ) => Promise<{ error?: string; importedRows?: number; skippedRows?: number }>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await onUpload(file, date);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
      } else {
        const skipped = result.skippedRows ?? 0;
        setMessage({
          type: "ok",
          text: `Cargado: ${result.importedRows} guías para el ${date}${skipped > 0 ? ` (${skipped} filas omitidas)` : ""}.`,
        });
      }
    } catch {
      setMessage({ type: "error", text: "Error al subir el archivo. Intenta de nuevo." });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <input
          type="date"
          value={date}
          max={today()}
          onChange={(e) => setDate(e.target.value)}
          title="Día que corresponde esta carga (por defecto hoy). Cambia la fecha solo si vas a corregir un día ya subido."
          className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
        />
        <label
          className={`cursor-pointer rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white hover:brightness-110 ${busy ? "opacity-60 pointer-events-none" : ""}`}
        >
          {busy ? "Procesando…" : "Subir archivo (.csv)"}
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.txt"
            className="hidden"
            onChange={handleChange}
            disabled={busy}
          />
        </label>
      </div>
      {message && (
        <span className={`text-xs ${message.type === "ok" ? "text-[var(--good)]" : "text-[var(--bad)]"}`}>
          {message.text}
        </span>
      )}
    </div>
  );
}
