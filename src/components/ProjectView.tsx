"use client";

import { useEffect, useState } from "react";
import type { ProjectMeta, ProjectReport } from "@/lib/types";
import { UploadButton } from "./UploadButton";
import { ReportBody } from "./ReportBody";
import { UploadHistory } from "./UploadHistory";
import { formatDateTime, formatNumber } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";
import { selectAllPages } from "@/lib/supabase/paginate";
import { projectFromRow, guiaFromRow, validadasFromComments, type ProjectRow, type GuiaRow, type CommentRow } from "@/lib/supabase/mappers";
import { computeReport } from "@/lib/report";
import { uploadProjectFile } from "@/lib/supabase/upload";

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
      const [{ data: projectRow, error: projectErr }, { data: guiaRows, error: guiasErr }, { data: commentRows }] =
        await Promise.all([
          supabase.from("projects").select("*").eq("id", projectId).single(),
          selectAllPages<GuiaRow>((from, to) =>
            supabase.from("guias").select("*").eq("project_id", projectId).range(from, to)
          ),
          selectAllPages<Pick<CommentRow, "project_id" | "guia" | "resolved">>((from, to) =>
            supabase.from("comments").select("project_id, guia, resolved").eq("project_id", projectId).range(from, to)
          ),
        ]);
      if (projectErr || guiasErr || !projectRow) throw new Error("No se pudo cargar el reporte");
      const records = guiaRows.map((r) => ({ ...guiaFromRow(r), proyectoId: projectId }));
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

  async function handleUpload(file: File, date: string) {
    const result = await uploadProjectFile(projectId, file, date);
    if (result.error) {
      return { error: result.error };
    }
    const { data: freshProject } = await supabase.from("projects").select("*").eq("id", projectId).single();
    if (freshProject) onProjectUpdated(projectFromRow(freshProject as ProjectRow));
    await load();
    setHistoryKey((k) => k + 1);
    return { importedRows: result.importedRows, skippedRows: result.skippedRows };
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
      {canEdit && (
        <UploadHistory
          projectId={project.id}
          refreshKey={historyKey}
          onChanged={async () => {
            const { data: freshProject } = await supabase.from("projects").select("*").eq("id", project.id).single();
            if (freshProject) onProjectUpdated(projectFromRow(freshProject as ProjectRow));
            await load();
          }}
        />
      )}
      <ReportBody report={report} filePrefix={project.name.replace(/\s+/g, "_")} projectId={project.id} />
    </div>
  );
}
