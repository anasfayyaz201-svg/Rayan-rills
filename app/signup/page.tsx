"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { School, User, Mail, Lock, ShieldCheck, Eye, EyeOff } from "lucide-react";

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    schoolName: "",
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  function update(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (form.password !== form.confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't create your account.");
        setLoading(false);
        return;
      }

      router.push("/login");
    } catch {
      setError("Something went wrong. Try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex">
      <div className="hidden md:flex w-1/2 gradient-ink ruled flex-col justify-between px-12 py-10 relative overflow-hidden">
        <div className="absolute -left-16 -top-16 h-72 w-72 glow-brass pointer-events-none" />
        <div className="absolute right-0 bottom-24 h-64 w-64 glow-sage pointer-events-none" />
        <Link href="/" className="font-display text-xl text-paper relative">
          Ledger
        </Link>
        <div className="relative">
          <div className="h-12 w-12 rounded-lg gradient-brass flex items-center justify-center mb-6 shadow-lg ring-1 ring-inset ring-white/30">
            <ShieldCheck size={22} strokeWidth={1.75} className="text-[#23180A]" />
          </div>
          <p className="font-mono text-xs tracking-widest text-brass uppercase mb-4">
            New institution
          </p>
          <h1 className="font-display text-4xl text-paper leading-tight max-w-sm">
            Open a new register for your school.
          </h1>
          <p className="mt-4 text-paper/50 text-sm max-w-sm leading-relaxed">
            This account becomes your Super Admin. You&apos;ll add admins,
            teachers, students, and parents afterward.
          </p>
        </div>
        <p className="text-paper/40 text-sm relative">Ledger · School Management System</p>
      </div>

      <div className="w-full md:w-1/2 flex items-center justify-center px-6 py-16 content-bg">
        <div className="surface-card w-full max-w-sm p-8">
          <h2 className="font-display text-3xl text-ink mb-1">
            Create your account
          </h2>
          <p className="text-ink/60 text-sm mb-8">
            You&apos;ll be set up as Super Admin for your school.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                School name
              </label>
              <div className="mt-2 flex items-center gap-2.5 border-b border-rule focus-within:border-brass transition-colors py-2">
                <School size={16} className="text-ink/35 shrink-0" />
                <input
                  required
                  value={form.schoolName}
                  onChange={(e) => update("schoolName", e.target.value)}
                  className="w-full bg-transparent text-ink outline-none"
                  placeholder="Greenview High School"
                />
              </div>
            </div>
            <div>
              <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                Your name
              </label>
              <div className="mt-2 flex items-center gap-2.5 border-b border-rule focus-within:border-brass transition-colors py-2">
                <User size={16} className="text-ink/35 shrink-0" />
                <input
                  required
                  value={form.name}
                  onChange={(e) => update("name", e.target.value)}
                  className="w-full bg-transparent text-ink outline-none"
                  placeholder="Full name"
                />
              </div>
            </div>
            <div>
              <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                Email
              </label>
              <div className="mt-2 flex items-center gap-2.5 border-b border-rule focus-within:border-brass transition-colors py-2">
                <Mail size={16} className="text-ink/35 shrink-0" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  className="w-full bg-transparent text-ink outline-none"
                  placeholder="you@school.edu"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                  Password
                </label>
                <div className="mt-2 flex items-center gap-2 border-b border-rule focus-within:border-brass transition-colors py-2">
                  <Lock size={15} className="text-ink/35 shrink-0" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={form.password}
                    onChange={(e) => update("password", e.target.value)}
                    className="w-full bg-transparent text-ink outline-none text-sm"
                    placeholder="••••••••"
                  />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} tabIndex={-1} className="text-ink/35 hover:text-ink/60 shrink-0">
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                  Confirm
                </label>
                <div className="mt-2 flex items-center gap-2 border-b border-rule focus-within:border-brass transition-colors py-2">
                  <Lock size={15} className="text-ink/35 shrink-0" />
                  <input
                    type={showConfirm ? "text" : "password"}
                    required
                    value={form.confirmPassword}
                    onChange={(e) => update("confirmPassword", e.target.value)}
                    className="w-full bg-transparent text-ink outline-none text-sm"
                    placeholder="••••••••"
                  />
                  <button type="button" onClick={() => setShowConfirm((v) => !v)} tabIndex={-1} className="text-ink/35 hover:text-ink/60 shrink-0">
                    {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            </div>

            {error && (
              <p className="text-sm text-red-700 border-l-2 border-red-700 pl-3">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-gold rounded-sm py-3 font-medium disabled:opacity-50"
            >
              {loading ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="mt-8 text-sm text-ink/60">
            Already set up?{" "}
            <Link href="/login" className="text-brass hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
