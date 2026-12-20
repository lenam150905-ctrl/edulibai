import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { getAccessSecret } from "./lib/auth/config.js";

// Các đường dẫn công khai, không cần đăng nhập
const PUBLIC_PATHS = [
  "/login",
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/refresh",
];

/**
 * Next.js 16: middleware được đổi tên thành proxy.
 * Proxy chạy trên nodejs runtime; dùng chung secret với lib/auth/token.js.
 */
export async function proxy(request) {
  const { pathname } = request.nextUrl;

  // Bỏ qua asset tĩnh và file có đuôi mở rộng
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/public") ||
    pathname.includes(".") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const token =
    request.cookies.get("access_token")?.value ||
    request.cookies.get("accessToken")?.value;

  let userPayload = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, getAccessSecret());
      userPayload = payload;
    } catch {
      userPayload = null;
    }
  }

  const isPublicPath = PUBLIC_PATHS.some((path) => pathname.startsWith(path));

  if (userPayload) {
    const roles = userPayload.roles || (userPayload.role ? [userPayload.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isSchoolAdmin = roles.includes("SCHOOL_ADMIN");
    const isStudent = roles.includes("STUDENT");

    if (pathname === "/login" || pathname === "/") {
      const targetUrl = isSuperAdmin
        ? "/admin"
        : isSchoolAdmin
          ? "/school-admin"
          : "/login";
      return NextResponse.redirect(new URL(targetUrl, request.url));
    }

    if (pathname.startsWith("/admin") && !isSuperAdmin) {
      return NextResponse.redirect(
        new URL(isSchoolAdmin ? "/school-admin" : "/login", request.url)
      );
    }

    if (pathname.startsWith("/school-admin") && !isSchoolAdmin) {
      return NextResponse.redirect(
        new URL(isSuperAdmin ? "/admin" : "/login", request.url)
      );
    }

    if (
      pathname.startsWith("/student") &&
      !isStudent &&
      !isSuperAdmin &&
      !isSchoolAdmin
    ) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    return NextResponse.next();
  }

  if (!isPublicPath) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập hoặc token đã hết hạn." },
        { status: 401 }
      );
    }

    if (pathname === "/login") {
      return NextResponse.next();
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);

    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete("access_token");
    response.cookies.delete("accessToken");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
