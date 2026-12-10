"use client";

import { useEffect, useState } from "react";
import type { ProjectMeta, ProjectReport } from "@/lib/types";
import { UploadButton } from "./UploadButton";
import { ReportBody } from "./ReportBody";
import { UploadHistory } from "./UploadHistory";
import { formatDateTime, formatNumber } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";
import { selectAllPages } from "@/lib/supabase/paginate";
import { fetchAllGuiaRecords } from "@/lib/supabase/aggregated";
import { projectFromRow, validadasFromComments, type ProjectRow, type CommentRow } from "@/lib/supabase/mappers";
import { computeReport } from "@/lib/report";
import { uploadProjectFile, clearProjectGuias } from "@/lib/supabase/upload";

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
  const [clearing, setClearing] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [{ data: projectRow, error: projectErr }, records, { data: commentRows }] = await Promise.all([
        supabase.from("projects").select("*").eq("id", projectId).single(),
        fetchAllGuiaRecords(projectId),
        selectAllPages<Pick<CommentRow, "project_id" | "guia" | "resolved">>((from, to, needCount) =>
          supabase
            .from("comments")
            .select("project_id, guia, resolved", needCount ? { count: "exact" } : undefined)
            .eq("project_id", projectId)
            .range(from, to)
        ),
      ]);
      if (projectErr || !projectRow) throw new Error("No se pudo cargar el reporte");
      const validadas = validadasFromComments(commentRows);
      setProject(projectFromRow(projectRow as ProjectRow));
      setReport(computeReport(records, new Date(), validadas));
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

  async function handleUpload(file: File) {
    const result = await uploadProjectFile(projectId, file);
    if (result.error) {
      return { error: result.error };
    }
    const { data: freshProject } = await supabase.from("projects").select("*").eq("id", projectId).single();
    if (freshProject) onProjectUpdated(projectFromRow(freshProject as ProjectRow));
    await load();
    setHistoryKey((k) => k + 1);
    return { importedRows: result.importedRows, skippedRows: result.skippedRows };
  }

  async function handleClear() {
    const confirmText = prompt(
      `Esto borra PERMANENTEMENTE las ${formatNumber(project?.rowCount ?? 0)} guías de "${project?.name}" (no solo el historial — los datos reales). No se puede deshacer.\n\nEscribe el nombre del proyecto para confirmar:`
    );
    if (confirmText !== project?.name) {
      if (confirmText !== null) alert("El nombre no coincide. No se borró nada.");
      return;
    }
    setClearing(true);
    try {
      await clearProjectGuias(projectId);
      const { data: freshProject } = await supabase.from("projects").select("*").eq("id", projectId).single();
      if (freshProject) onProjectUpdated(projectFromRow(freshProject as ProjectRow));
      await load();
      setHistoryKey((k) => k + 1);
    } finally {
      setClearing(false);
    }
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
        {canEdit && (
          <div className="flex items-start gap-2">
            <UploadButton onUpload={handleUpload} />
            <button
              onClick={handleClear}
              disabled={clearing || project.rowCount === 0}
              title="Borra de verdad todas las guías de este proyecto (no solo el historial) — no se puede deshacer"
              className="rounded-md border border-[var(--bad)] px-2.5 py-1.5 text-xs font-medium text-[var(--bad)] hover:bg-[var(--bad-bg)] disabled:opacity-40"
            >
              {clearing ? "Vaciando…" : "Vaciar datos"}
            </button>
          </div>
        )}
      </div>
      {canEdit && <UploadHistory projectId={project.id} refreshKey={historyKey} />}
      <ReportBody report={report} filePrefix={project.name.replace(/\s+/g, "_")} projectId={project.id} />
    </div>
  );
}
