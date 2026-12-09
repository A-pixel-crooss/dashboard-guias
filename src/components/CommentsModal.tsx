"use client";

import { useEffect, useState } from "react";
import { formatDateTime } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";

interface CommentItem {
  id: string;
  userName: string;
  text: string;
  createdAt: string;
}

export function CommentsModal({
  projectId,
  guia,
  onClose,
  onCountChange,
}: {
  projectId: string;
  guia: string;
  onClose: () => void;
  onCountChange?: (count: number) => void;
}) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("comments")
      .select("id, user_name, text, created_at")
      .eq("project_id", projectId)
      .eq("guia", guia)
      .order("created_at");
    const items: CommentItem[] = (data ?? []).map((c) => ({
      id: c.id,
      userName: c.user_name ?? "",
      text: c.text,
      createdAt: c.created_at,
    }));
    setComments(items);
    onCountChange?.(items.length);
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga los comentarios al abrir el modal
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, guia]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from("comments").insert({
        project_id: projectId,
        guia,
        user_id: user?.id ?? null,
        user_name: user?.email ?? "",
        text: text.trim(),
      });
      if (!error) {
        setText("");
        await load();
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="panel w-full max-w-md">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="panel-title">
            Guía <span className="font-mono normal-case tracking-normal">{guia}</span>{" "}
            <span className="font-sans text-xs font-normal normal-case tracking-normal text-[var(--muted)]">
              ({comments.length} comentario{comments.length === 1 ? "" : "s"})
            </span>
          </h2>
          <button onClick={onClose} className="text-[var(--muted)] hover:text-[var(--ink)]">
            ✕
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-4 space-y-3">
          {loading && <p className="text-xs text-[var(--muted)]">Cargando…</p>}
          {!loading && comments.length === 0 && (
            <p className="text-xs text-[var(--muted)]">
              Sin comentarios todavía. Sé el primero en justificar esta guía.
            </p>
          )}
          {comments.map((c) => (
            <div key={c.id} className="rounded-md bg-[var(--surface-muted)] p-2 text-sm">
              <p className="text-[var(--ink-soft)]">{c.text}</p>
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                {c.userName} · {formatDateTime(c.createdAt)}
              </p>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 border-t border-[var(--border)] p-3">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Escribe una justificación…"
            className="flex-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white hover:brightness-110 disabled:opacity-50"
          >
            Enviar
          </button>
        </form>
      </div>
    </div>
  );
}
