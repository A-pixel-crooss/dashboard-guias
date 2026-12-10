"use client";

import { useRef, useState } from "react";
import { uploadMasterFile } from "@/lib/supabase/masterUpload";

export function MasterUploadButton({ onDone }: { onDone: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await uploadMasterFile(file);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
      } else {
        const n = result.perProject?.length ?? 0;
        const failedNames = (result.failed ?? []).map((f) => f.name);
        const base =
          n > 0
            ? `Cargado: ${n} proyecto${n === 1 ? "" : "s"} actualizados.`
            : `Archivo procesado, pero ningún proyecto conocido coincidió.`;
        const failedText =
          failedNames.length > 0 ? ` FALLARON (sin guardar): ${failedNames.join(", ")} — vuelve a subir el archivo.` : "";
        setMessage({ type: failedNames.length > 0 ? "error" : "ok", text: base + failedText });
        onDone();
      }
    } catch {
      setMessage({ type: "error", text: "No se pudo subir el archivo. Intenta de nuevo." });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-1.5">
      <label
        className={`block cursor-pointer rounded-md bg-[var(--good)] px-3 py-1.5 text-center text-sm font-medium text-white hover:brightness-110 ${busy ? "opacity-60 pointer-events-none" : ""}`}
      >
        {busy ? "Procesando…" : "Subir Excel maestro (.xlsx)"}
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
