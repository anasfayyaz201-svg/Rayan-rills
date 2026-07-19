"use client";

import { useEffect, useState } from "react";
import { Save, School } from "lucide-react";

export default function SchoolSettingsPage() {
  const [form, setForm] = useState({
    schoolName: "",
    address: "",
    phone: "",
    bankName: "",
    bankAccountTitle: "",
    bankAccountNumber: "",
    contactEmail: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/school")
      .then((r) => r.json())
      .then((d) => {
        const s = d.settings;
        setForm({
          schoolName: s.schoolName ?? "",
          address: s.address ?? "",
          phone: s.phone ?? "",
          bankName: s.bankName ?? "",
          bankAccountTitle: s.bankAccountTitle ?? "",
          bankAccountNumber: s.bankAccountNumber ?? "",
          contactEmail: s.contactEmail ?? "",
        });
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    setSaved(false);
    const res = await fetch("/api/settings/school", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "Couldn't save settings.");
      return;
    }
    setSaved(true);
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-lg gradient-ink flex items-center justify-center shadow-sm ring-1 ring-inset ring-brass/20">
          <School size={20} strokeWidth={1.75} className="text-brass-light" />
        </div>
        <div>
          <h1 className="font-display text-2xl text-ink">School Settings</h1>
          <p className="text-ink/50 text-sm mt-1">
            Used on printed fee vouchers and datesheets — set this up once.
          </p>
        </div>
      </div>

      {loading ? (
        <p className="text-ink/40">Loading…</p>
      ) : (
        <form onSubmit={handleSave} className="surface-card p-6 space-y-5">
          <div>
            <label className="font-mono text-xs uppercase tracking-widest text-ink/50">School name</label>
            <input
              required
              value={form.schoolName}
              onChange={(e) => setForm((f) => ({ ...f, schoolName: e.target.value }))}
              className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
            />
          </div>
          <div>
            <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="e.g. 12 Ledger Road, Lahore"
              className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
              />
            </div>
            <div>
              <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Contact email</label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                placeholder="payments@school.edu"
                className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
              />
            </div>
          </div>

          <div className="border-t border-rule pt-5">
            <p className="font-mono text-xs uppercase tracking-widest text-ink/50 mb-4">Bank details (printed on vouchers)</p>
            <div className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Bank name</label>
                <input
                  value={form.bankName}
                  onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
                  placeholder="e.g. Habib Bank Limited"
                  className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Account title</label>
                  <input
                    value={form.bankAccountTitle}
                    onChange={(e) => setForm((f) => ({ ...f, bankAccountTitle: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
                <div>
                  <label className="font-mono text-xs uppercase tracking-widest text-ink/50">Account number</label>
                  <input
                    value={form.bankAccountNumber}
                    onChange={(e) => setForm((f) => ({ ...f, bankAccountNumber: e.target.value }))}
                    className="mt-1.5 w-full border-b border-rule bg-transparent py-2 text-ink outline-none focus:border-brass"
                  />
                </div>
              </div>
            </div>
          </div>

          {error && <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">{error}</p>}
          {saved && <p className="text-sm text-sage">Saved.</p>}

          <button type="submit" disabled={saving} className="flex items-center gap-2 btn-gold rounded-md px-5 py-2.5 font-medium disabled:opacity-50">
            <Save size={15} /> {saving ? "Saving…" : "Save settings"}
          </button>
        </form>
      )}
    </div>
  );
}
