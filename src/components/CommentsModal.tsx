"use client";

import { useEffect, useState } from "react";
import { formatDateTime } from "@/lib/format";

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
}: {
  projectId: string;
  guia: string;
  onClose: () => void;
}) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch(`/api/projects/${projectId}/comments?guia=${encodeURIComponent(guia)}`);
    if (res.ok) {
      const data = await res.json();
      setComments(data.comments);
    }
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
      const res = await fetch(`/api/projects/${projectId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guia, text }),
      });
      if (res.ok) {
        setText("");
        await load();
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Guía <span className="font-mono">{guia}</span>
          </h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-600">
            ✕
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-4 space-y-3">
          {loading && <p className="text-xs text-zinc-400">Cargando…</p>}
          {!loading && comments.length === 0 && (
            <p className="text-xs text-zinc-400">Sin comentarios todavía. Sé el primero en justificar esta guía.</p>
          )}
          {comments.map((c) => (
            <div key={c.id} className="rounded-md bg-zinc-50 dark:bg-zinc-800 p-2 text-sm">
              <p className="text-zinc-700 dark:text-zinc-200">{c.text}</p>
              <p className="mt-1 text-[11px] text-zinc-400">
                {c.userName} · {formatDateTime(c.createdAt)}
              </p>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="border-t border-zinc-200 dark:border-zinc-800 p-3 flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Escribe una justificación…"
            className="flex-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 py-1.5 text-sm outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Enviar
          </button>
        </form>
      </div>
    </div>
  );
}
