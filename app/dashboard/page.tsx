import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

const ROLE_HOME: Record<string, string> = {
  SUPER_ADMIN: "/dashboard/admin",
  ADMIN: "/dashboard/admin",
  TEACHER: "/dashboard/teacher",
  STUDENT: "/dashboard/student",
  PARENT: "/dashboard/parent",
};

export default async function DashboardIndexPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  redirect(role && ROLE_HOME[role] ? ROLE_HOME[role] : "/login");
}
