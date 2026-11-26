"use client";

import { useEffect, useState } from "react";
import type { ProjectMeta, ProjectReport } from "@/lib/types";
import { UploadButton } from "./UploadButton";
import { ReportBody } from "./ReportBody";
import { UploadHistory } from "./UploadHistory";
import { formatDateTime, formatNumber } from "@/lib/format";

export function ProjectView({
  projectId,
  onProjectUpdated,
  canEdit,
}: {
  projectId: string;
  onProjectUpdated: (project: ProjectMeta) => void;
  canEdit: boolean;
}) {
  const [project, setProject] = useState<ProjectMeta | null>(null);
  const [report, setReport] = useState<ProjectReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [historyKey, setHistoryKey] = useState(0);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/report`);
      if (!res.ok) throw new Error("No se pudo cargar el reporte");
      const data = await res.json();
      setProject(data.project);
      setReport(data.report);
    } catch {
      setError("No se pudo cargar el reporte de este proyecto.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- recarga el reporte al cambiar de proyecto
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  async function handleUpload(file: File, date: string) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("date", date);
    const res = await fetch(`/api/projects/${projectId}/upload`, {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: data.error ?? "Error al subir el archivo." };
    }
    setProject(data.project);
    onProjectUpdated(data.project);
    await load();
    setHistoryKey((k) => k + 1);
    return { importedRows: data.importedRows, skippedRows: data.skippedRows };
  }

  if (loading && !report) {
    return <p className="py-10 text-center text-sm text-[var(--muted)]">Cargando…</p>;
  }

  if (error) {
    return <p className="py-10 text-center text-sm text-[var(--bad)]">{error}</p>;
  }

  if (!project || !report) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
            {project.name}
          </h2>
          <p className="panel-sub">
            {project.lastUploadAt
              ? `Última carga: ${formatDateTime(project.lastUploadAt)} · ${project.lastFileName} · ${formatNumber(project.rowCount)} guías`
              : "Sin datos cargados todavía."}
          </p>
        </div>
        {canEdit && <UploadButton onUpload={handleUpload} />}
      </div>
      {canEdit && <UploadHistory projectId={project.id} refreshKey={historyKey} />}
      <ReportBody report={report} filePrefix={project.name.replace(/\s+/g, "_")} projectId={project.id} />
    </div>
  );
}
