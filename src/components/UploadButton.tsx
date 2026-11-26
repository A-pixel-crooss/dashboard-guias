"use client";

import { useRef, useState } from "react";

export function UploadButton({
  onUpload,
}: {
  onUpload: (file: File) => Promise<{ error?: string; importedRows?: number; skippedRows?: number }>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await onUpload(file);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
      } else {
        const skipped = result.skippedRows ?? 0;
        setMessage({
          type: "ok",
          text: `Cargado: ${result.importedRows} guías${skipped > 0 ? ` (${skipped} filas omitidas)` : ""}.`,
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
    <div className="flex items-center gap-3">
      <label
        className={`cursor-pointer rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 ${busy ? "opacity-60 pointer-events-none" : ""}`}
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
      {message && (
        <span
          className={`text-xs ${message.type === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}
        >
          {message.text}
        </span>
      )}
    </div>
  );
}
