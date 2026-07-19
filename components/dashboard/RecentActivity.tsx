import { prisma } from "@/lib/prisma";
import { Activity } from "lucide-react";

const ACTION_LABELS: Record<string, string> = {
  CREATE_STUDENT: "enrolled a new student",
  CREATE_TEACHER: "added a new teacher",
  CREATE_PARENT: "added a new parent",
  CREATE_ADMIN: "created an admin account",
  CREATE_ADMISSION: "logged an admission enquiry",
  UPDATE_ADMISSION_STAGE: "updated an admission's stage",
  ENROLL_ADMISSION: "enrolled an applicant as a student",
  WITHDRAW_STUDENT: "withdrew a student",
  GRADE_SUBMISSION: "graded a submission",
  REGRADE_SUBMISSION: "corrected a grade",
  MARK_ABSENT: "marked a student absent",
  MARK_ATTENDANCE: "marked attendance",
  RECORD_PAYMENT: "recorded a fee payment",
  ADD_TEACHER_ASSIGNMENT: "assigned a subject to a teacher",
  REMOVE_TEACHER_ASSIGNMENT: "removed a teacher's subject assignment",
};

function timeAgo(date: Date) {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export async function RecentActivity() {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 8,
    include: {
      actor: {
        select: {
          superAdmin: { select: { name: true } },
          admin: { select: { name: true } },
          teacher: { select: { name: true } },
          email: true,
        },
      },
    },
  });

  return (
    <div className="surface-card p-6">
      <div className="flex items-center gap-2 mb-4">
        <Activity size={15} className="text-brass" />
        <p className="font-mono text-xs uppercase tracking-widest text-ink/50">
          Recent Activity
        </p>
      </div>
      {logs.length === 0 ? (
        <p className="text-sm text-ink/40 py-6 text-center">Nothing has happened yet.</p>
      ) : (
        <div className="space-y-0">
          {logs.map((log, i) => {
            const actorName =
              log.actor.superAdmin?.name ??
              log.actor.admin?.name ??
              log.actor.teacher?.name ??
              log.actor.email;
            return (
              <div
                key={log.id}
                className={`flex items-start gap-3 py-3 ${i !== logs.length - 1 ? "border-b border-rule" : ""}`}
              >
                <div className="h-1.5 w-1.5 rounded-full bg-brass mt-2 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink">
                    <span className="font-medium">{actorName}</span>{" "}
                    <span className="text-ink/60">
                      {ACTION_LABELS[log.action] ?? log.action.toLowerCase().replace(/_/g, " ")}
                    </span>
                  </p>
                </div>
                <span className="text-xs text-ink/35 font-mono shrink-0">{timeAgo(log.createdAt)}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
