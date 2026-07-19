"use client";

import { useState, useRef, useEffect } from "react";
import { Search, X } from "lucide-react";

type StudentOption = { id: string; name: string; rollNumber: string };

export function SiblingSearchPicker({
  students,
  selectedId,
  onSelect,
}: {
  students: StudentOption[];
  selectedId: string;
  onSelect: (studentId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = students.find((s) => s.id === selectedId);

  const filtered = query.trim()
    ? students.filter(
        (s) =>
          s.name.toLowerCase().includes(query.toLowerCase()) ||
          s.rollNumber.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 8)
    : students.slice(0, 8);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (selected) {
    return (
      <div className="mt-1.5 flex items-center justify-between border-b border-rule py-2">
        <span className="text-sm text-ink">
          {selected.name} <span className="text-ink/40 font-mono text-xs">· #{selected.rollNumber}</span>
        </span>
        <button
          type="button"
          onClick={() => { onSelect(""); setQuery(""); }}
          className="text-ink/40 hover:text-red-700"
        >
          <X size={15} />
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative mt-1.5">
      <div className="flex items-center gap-2.5 border-b border-rule focus-within:border-brass transition-colors py-2">
        <Search size={15} className="text-ink/35 shrink-0" />
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search by name or roll number…"
          className="w-full bg-transparent text-ink outline-none text-sm"
        />
      </div>
      {open && (
        <div className="absolute z-10 mt-1 w-full max-h-56 overflow-y-auto bg-paper border border-rule rounded-md shadow-lg">
          {filtered.length === 0 && (
            <p className="px-3 py-3 text-xs text-ink/40">No students match &ldquo;{query}&rdquo;.</p>
          )}
          {filtered.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => { onSelect(s.id); setQuery(""); setOpen(false); }}
              className="w-full text-left px-3 py-2.5 text-sm text-ink hover:bg-ink/5 border-b border-rule last:border-0"
            >
              {s.name} <span className="text-ink/40 font-mono text-xs">· #{s.rollNumber}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
