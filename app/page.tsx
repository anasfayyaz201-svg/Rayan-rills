import Link from "next/link";
import {
  Shield, Users, GraduationCap, BookOpen, UserCircle,
  UserPlus, CalendarCheck, Clock, ClipboardList, PenSquare,
  FileText, Wallet, MessageSquare, ArrowRight,
} from "lucide-react";

const roles = [
  { code: "01", name: "Super Admin", icon: Shield, desc: "Full control of the institution — every record, every session, every user." },
  { code: "02", name: "Admin", icon: Users, desc: "Runs day-to-day operations: admissions, timetables, staff, fees." },
  { code: "03", name: "Teacher", icon: GraduationCap, desc: "Marks attendance, sets quizzes and exams, grades work, messages parents." },
  { code: "04", name: "Student", icon: BookOpen, desc: "Sees timetable, datesheets, grades, homework and attendance in one place." },
  { code: "05", name: "Parent", icon: UserCircle, desc: "Follows every child linked to their account — fees, results, attendance." },
];

const modules = [
  { name: "Admissions & Enquiries", icon: UserPlus, accent: "brass" as const },
  { name: "Attendance", icon: CalendarCheck, accent: "sage" as const },
  { name: "Timetable & Staffing", icon: Clock, accent: "ink" as const },
  { name: "Homework & Syllabus", icon: ClipboardList, accent: "brass" as const },
  { name: "Quizzes & Examinations", icon: PenSquare, accent: "sage" as const },
  { name: "Grading & Datesheets", icon: FileText, accent: "ink" as const },
  { name: "Fee Vouchers & Payments", icon: Wallet, accent: "brass" as const },
  { name: "Messaging", icon: MessageSquare, accent: "sage" as const },
];

const ACCENT_STYLES = {
  brass: "gradient-brass text-[#23180A] ring-1 ring-inset ring-white/30",
  sage: "bg-gradient-to-br from-sage-light to-sage text-paper ring-1 ring-inset ring-white/15",
  ink: "bg-gradient-to-br from-ink-soft to-ink text-brass-light ring-1 ring-inset ring-white/10",
};

export default function LandingPage() {
  return (
    <div className="flex flex-col content-bg">
      <header className="w-full border-b border-rule bg-paper/70 backdrop-blur-sm sticky top-0 z-10">
        <div className="mx-auto max-w-6xl px-6 py-5 flex items-center justify-between">
          <span className="font-display text-xl tracking-tight text-ink">
            Ledger
          </span>
          <nav className="flex items-center gap-6 text-sm">
            <a href="#modules" className="text-ink/70 hover:text-ink transition-colors">
              Modules
            </a>
            <a href="#roles" className="text-ink/70 hover:text-ink transition-colors">
              Roles
            </a>
            <Link
              href="/login"
              className="text-ink/70 hover:text-ink transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="btn-primary rounded-sm px-4 py-2 text-sm"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <section className="ruled border-b border-rule relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-96 w-96 glow-brass pointer-events-none" />
        <div className="absolute right-40 top-60 h-72 w-72 glow-sage pointer-events-none" />
        <div className="mx-auto max-w-6xl px-6 pt-20 pb-16 relative">
          <p className="font-mono text-xs tracking-widest text-brass uppercase mb-6">
            Session 2026–27 · Register open
          </p>
          <h1 className="font-display text-5xl md:text-6xl leading-[1.05] text-ink max-w-3xl">
            Every student, every record,{" "}
            <span className="italic text-sage">one register.</span>
          </h1>
          <p className="mt-6 max-w-xl text-ink/70 text-lg leading-relaxed">
            Ledger replaces the drawer of registers, spreadsheets, and group
            chats schools run on today — admissions to grading to fee
            vouchers, all connected, all in one place.
          </p>
          <div className="mt-10 flex items-center gap-4">
            <Link
              href="/signup"
              className="btn-gold rounded-md px-6 py-3 font-medium"
            >
              Set up your school
            </Link>
            <Link
              href="/login"
              className="rounded-sm border border-ink/20 px-6 py-3 text-ink font-medium hover:border-ink/40 hover:shadow-sm transition-all"
            >
              Log in
            </Link>
          </div>

          <div id="roles" className="mt-20">
            <p className="font-mono text-xs tracking-widest text-ink/50 uppercase mb-4">
              Roll call — one login, five very different days
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {roles.map((role, i) => {
                const Icon = role.icon;
                return (
                  <div
                    key={role.code}
                    className="reveal-row surface-card p-5 flex items-start gap-4"
                    style={{ animationDelay: `${i * 70}ms` }}
                  >
                    <div className="h-11 w-11 rounded-lg gradient-ink flex items-center justify-center shrink-0 shadow-sm ring-1 ring-inset ring-brass/20">
                      <Icon size={20} strokeWidth={1.75} className="text-brass-light" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs text-brass">{role.code}</span>
                        <span className="font-display text-lg text-ink">{role.name}</span>
                      </div>
                      <p className="text-ink/60 text-sm mt-1 leading-relaxed">{role.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section id="modules" className="mx-auto max-w-6xl px-6 py-20">
        <p className="font-mono text-xs tracking-widest text-brass uppercase mb-3">
          What&apos;s covered
        </p>
        <h2 className="font-display text-3xl text-ink mb-10 max-w-lg">
          Nothing bolted on. Nothing missing.
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.name}
                className="surface-card p-6 hover:-translate-y-1 group cursor-default"
              >
                <div className={`h-11 w-11 rounded-lg flex items-center justify-center mb-4 shadow-sm ${ACCENT_STYLES[mod.accent]}`}>
                  <Icon size={20} strokeWidth={1.75} />
                </div>
                <span className="font-display text-base leading-snug text-ink">
                  {mod.name}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-t border-rule gradient-ink relative overflow-hidden">
        <div className="absolute left-1/4 -top-20 h-80 w-80 glow-brass pointer-events-none" />
        <div className="absolute right-1/4 bottom-0 h-64 w-64 glow-sage pointer-events-none" />
        <div className="mx-auto max-w-6xl px-6 py-20 text-center relative">
          <h2 className="font-display text-3xl md:text-4xl text-paper max-w-xl mx-auto leading-snug">
            Your school already keeps these records.{" "}
            <span className="italic text-brass-light">
              Let&apos;s put them in one place.
            </span>
          </h2>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 mt-8 btn-gold rounded-md px-8 py-3 font-medium"
          >
            Create your account <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-rule">
        <div className="mx-auto max-w-6xl px-6 py-8 flex items-center justify-between text-sm text-ink/50">
          <span className="font-display text-ink">Ledger</span>
          <span>Session 2026–27</span>
        </div>
      </footer>
    </div>
  );
}
