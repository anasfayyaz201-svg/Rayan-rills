"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Send, Plus, X } from "lucide-react";

type Teacher = { id: string; name: string };
type Thread = {
  id: string;
  participants: { teacher: Teacher | null }[];
  messages: { content: string; sentAt: string }[];
};
type Message = {
  id: string;
  content: string;
  sentAt: string;
  sender: { email: string; role: string };
};

export default function MessagesPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadThreads = useCallback(async () => {
    const res = await fetch("/api/chat/threads");
    if (res.ok) {
      const data = await res.json();
      setThreads(data.threads);
      if (!activeThreadId && data.threads[0]) setActiveThreadId(data.threads[0].id);
    }
  }, [activeThreadId]);

  useEffect(() => {
    loadThreads();
    fetch("/api/teachers").then(async (r) => {
      if (r.ok) setTeachers((await r.json()).teachers);
    });
  }, [loadThreads]);

  const loadMessages = useCallback(async () => {
    if (!activeThreadId) return;
    const res = await fetch(`/api/chat/threads/${activeThreadId}/messages`);
    if (res.ok) setMessages((await res.json()).messages);
  }, [activeThreadId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !activeThreadId) return;
    setSendError(null);
    const res = await fetch(`/api/chat/threads/${activeThreadId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: draft }),
    });
    if (!res.ok) {
      setSendError("Couldn't send that message. Try again.");
      return;
    }
    setDraft("");
    loadMessages();
    loadThreads();
  }

  async function handleNewThread(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTeacher) return;
    const res = await fetch("/api/chat/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teacherId: selectedTeacher }),
    });
    if (res.ok) {
      const data = await res.json();
      setActiveThreadId(data.thread.id);
      setNewModalOpen(false);
      setSelectedTeacher("");
      loadThreads();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Messages</h1>
          <p className="text-ink/50 text-sm mt-1">Message teachers directly.</p>
        </div>
        <button onClick={() => setNewModalOpen(true)} className="flex items-center gap-2 btn-primary rounded-md px-4 py-2.5 text-sm font-medium">
          <Plus size={16} /> New conversation
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[500px]">
        <div className="surface-card overflow-y-auto">
          {threads.length === 0 && <p className="text-ink/40 text-sm p-4">No conversations yet.</p>}
          {threads.map((t) => {
            const teacher = t.participants.find((p) => p.teacher)?.teacher;
            const last = t.messages[0];
            return (
              <button
                key={t.id}
                onClick={() => setActiveThreadId(t.id)}
                className={`w-full text-left px-4 py-3 border-b border-rule hover:bg-ink/5 ${
                  activeThreadId === t.id ? "bg-ink/5" : ""
                }`}
              >
                <p className="text-sm text-ink">{teacher?.name ?? "Unknown teacher"}</p>
                {last && <p className="text-xs text-ink/40 truncate mt-0.5">{last.content}</p>}
              </button>
            );
          })}
        </div>

        <div className="md:col-span-2 surface-card flex flex-col">
          {!activeThreadId ? (
            <div className="flex-1 flex items-center justify-center text-ink/30 text-sm">
              Select or start a conversation.
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((m) => (
                  <div key={m.id} className={`max-w-[75%] ${["ADMIN", "SUPER_ADMIN"].includes(m.sender.role) ? "ml-auto text-right" : ""}`}>
                    <div
                      className={`inline-block px-3 py-2 rounded-sm text-sm ${
                        ["ADMIN", "SUPER_ADMIN"].includes(m.sender.role)
                          ? "bg-ink text-paper"
                          : "bg-ink/5 text-ink"
                      }`}
                    >
                      {m.content}
                    </div>
                    <p className="text-[10px] text-ink/30 mt-0.5">{new Date(m.sentAt).toLocaleTimeString()}</p>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>
              {sendError && (
                <p className="text-xs text-red-700 px-3 pt-2">{sendError}</p>
              )}
              <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-rule p-3">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type a message…"
                  className="flex-1 border-b border-rule bg-transparent py-2 text-sm text-ink outline-none focus:border-brass"
                />
                <button type="submit" className="text-brass hover:text-brass/70">
                  <Send size={18} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {newModalOpen && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4">
          <div className="surface-card w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl text-ink">Message a teacher</h2>
              <button onClick={() => setNewModalOpen(false)} className="text-ink/50 hover:text-ink"><X size={18} /></button>
            </div>
            <form onSubmit={handleNewThread} className="space-y-4">
              <select
                required
                value={selectedTeacher}
                onChange={(e) => setSelectedTeacher(e.target.value)}
                className="w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
              >
                <option value="">Select teacher…</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="submit" className="w-full btn-gold rounded-md py-2.5 font-medium">
                Start conversation
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
