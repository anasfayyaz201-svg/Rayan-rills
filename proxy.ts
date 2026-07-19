import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// Map of URL prefixes -> roles allowed to access them
const ROLE_ROUTES: Record<string, string[]> = {
  "/dashboard/super-admin": ["SUPER_ADMIN"],
  "/dashboard/admin": ["SUPER_ADMIN", "ADMIN"],
  "/dashboard/teacher": ["TEACHER"],
  "/dashboard/student": ["STUDENT"],
  "/dashboard/parent": ["PARENT"],
};

export default auth((req: NextRequest & { auth?: { user?: { role?: string } } }) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;

  const isProtected = pathname.startsWith("/dashboard");
  if (!isProtected) return NextResponse.next();

  if (!session?.user) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const role = session.user.role;
  const matchedPrefix = Object.keys(ROLE_ROUTES).find((prefix) =>
    pathname.startsWith(prefix)
  );

  if (matchedPrefix && role && !ROLE_ROUTES[matchedPrefix].includes(role)) {
    return NextResponse.redirect(new URL("/unauthorized", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/dashboard/:path*"],
};
