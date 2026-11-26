"use client";

import { useRef, useState } from "react";
import { uploadPresigned } from "@vercel/blob/client";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function MasterUploadButton({ onDone }: { onDone: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setProgress(0);
    setMessage(null);
    try {
      const pathname = `uploads/master/${Date.now()}-${file.name}`;
      await uploadPresigned(pathname, file, {
        access: "private",
        handleUploadUrl: "/api/upload-master",
        clientPayload: date,
        onUploadProgress: ({ percentage }) => setProgress(percentage),
      });
      setMessage({
        type: "ok",
        text: `Archivo subido para el ${date}. Procesando las hojas en segundo plano, los proyectos se actualizarán en unos minutos.`,
      });
      onDone();
    } catch {
      setMessage({ type: "error", text: "No se pudo subir el archivo. Intenta de nuevo." });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-1.5">
      <input
        type="date"
        value={date}
        max={today()}
        onChange={(e) => setDate(e.target.value)}
        title="Día que corresponde esta carga (por defecto hoy). Cambia la fecha solo si vas a corregir un día ya subido."
        className="w-full rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
      />
      <label
        className={`block cursor-pointer rounded-md bg-[var(--good)] px-3 py-1.5 text-center text-sm font-medium text-white hover:brightness-110 ${busy ? "opacity-60 pointer-events-none" : ""}`}
      >
        {busy ? `Subiendo… ${progress.toFixed(0)}%` : "Subir Excel maestro (.xlsx)"}
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={handleChange}
          disabled={busy}
        />
      </label>
      {message && (
        <p className={`text-xs ${message.type === "ok" ? "text-[var(--good)]" : "text-[var(--bad)]"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
