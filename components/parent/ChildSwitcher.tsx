"use client";

import { useEffect, useState, createContext, useContext } from "react";

type Child = { id: string; name: string; rollNumber: string; relation: string; className: string };

const ChildContext = createContext<{
  children: Child[];
  activeChild: Child | null;
  setActiveChildId: (id: string) => void;
  loading: boolean;
}>({ children: [], activeChild: null, setActiveChildId: () => {}, loading: true });

export function useActiveChild() {
  return useContext(ChildContext);
}

export function ChildSwitcherProvider({ children: reactChildren }: { children: React.ReactNode }) {
  const [childList, setChildList] = useState<Child[]>([]);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/parent/children")
      .then((r) => r.json())
      .then((d) => {
        setChildList(d.children);
        if (d.children[0]) setActiveChildId(d.children[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  const activeChild = childList.find((c) => c.id === activeChildId) ?? null;

  return (
    <ChildContext.Provider value={{ children: childList, activeChild, setActiveChildId, loading }}>
      {reactChildren}
    </ChildContext.Provider>
  );
}

export function ChildSwitcher() {
  const { children, activeChild, setActiveChildId, loading } = useActiveChild();

  if (loading) return null;
  if (children.length === 0) {
    return <p className="text-ink/40 text-sm">No children linked to this account yet.</p>;
  }
  if (children.length === 1) {
    return (
      <p className="text-ink/50 text-sm">
        Viewing <span className="text-ink">{children[0].name}</span> · {children[0].className}
      </p>
    );
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="font-mono text-xs uppercase tracking-widest text-ink/50">Viewing:</span>
      {children.map((c) => (
        <button
          key={c.id}
          onClick={() => setActiveChildId(c.id)}
          className={`px-3 py-1.5 rounded-sm text-sm transition-colors ${
            activeChild?.id === c.id ? "bg-ink text-paper" : "bg-ink/5 text-ink/70 hover:bg-ink/10"
          }`}
        >
          {c.name}
        </button>
      ))}
    </div>
  );
}
