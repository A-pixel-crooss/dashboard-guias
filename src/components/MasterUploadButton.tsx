"use client";

import { useRef, useState } from "react";
import { uploadPresigned } from "@vercel/blob/client";

export function MasterUploadButton({ onDone }: { onDone: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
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
        onUploadProgress: ({ percentage }) => setProgress(percentage),
      });
      setMessage({
        type: "ok",
        text: "Archivo subido. Procesando las hojas en segundo plano, los proyectos se actualizarán en unos minutos.",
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
    <div className="space-y-1">
      <label
        className={`inline-block cursor-pointer rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 ${busy ? "opacity-60 pointer-events-none" : ""}`}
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
        <p
          className={`text-xs ${message.type === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
