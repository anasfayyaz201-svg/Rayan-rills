import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-paper px-6">
      <div className="text-center max-w-sm">
        <p className="font-mono text-xs uppercase tracking-widest text-brass mb-3">Access denied</p>
        <h1 className="font-display text-2xl text-ink mb-3">
          You don&apos;t have access to that page.
        </h1>
        <p className="text-ink/60 text-sm mb-6">
          Your account role doesn&apos;t include this section. If you think this is wrong, contact your school admin.
        </p>
        <Link href="/dashboard" className="text-brass hover:underline text-sm">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
