"use client";

import { Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, BookOpen, Eye, EyeOff } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setError("Couldn't sign you in. Check your email and password.");
        setLoading(false);
        return;
      }

      router.push(callbackUrl);
      router.refresh();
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
            <BookOpen size={22} strokeWidth={1.75} className="text-[#23180A]" />
          </div>
          <p className="font-mono text-xs tracking-widest text-brass uppercase mb-4">
            Session 2026–27
          </p>
          <h1 className="font-display text-4xl text-paper leading-tight max-w-sm">
            Welcome back to the register.
          </h1>
        </div>
        <p className="text-paper/40 text-sm relative">Ledger · School Management System</p>
      </div>

      <div className="w-full md:w-1/2 flex items-center justify-center px-6 py-16 content-bg">
        <div className="surface-card w-full max-w-sm p-8">
          <h2 className="font-display text-3xl text-ink mb-1">Log in</h2>
          <p className="text-ink/60 text-sm mb-8">
            Enter the credentials given to you by your school.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                Email
              </label>
              <div className="mt-2 flex items-center gap-2.5 border-b border-rule focus-within:border-brass transition-colors py-2">
                <Mail size={16} className="text-ink/35 shrink-0" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent text-ink outline-none"
                  placeholder="you@school.edu"
                />
              </div>
            </div>
            <div>
              <label className="font-mono text-xs uppercase tracking-widest text-ink/50">
                Password
              </label>
              <div className="mt-2 flex items-center gap-2.5 border-b border-rule focus-within:border-brass transition-colors py-2">
                <Lock size={16} className="text-ink/35 shrink-0" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent text-ink outline-none"
                  placeholder="••••••••"
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)} tabIndex={-1} className="text-ink/35 hover:text-ink/60 shrink-0">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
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
              className="w-full btn-primary rounded-sm py-3 font-medium disabled:opacity-50"
            >
              {loading ? "Signing in…" : "Log in"}
            </button>
          </form>

          <p className="mt-8 text-sm text-ink/60">
            New school?{" "}
            <Link href="/signup" className="text-brass hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
