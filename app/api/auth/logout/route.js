import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: "Đăng xuất thành công",
  });

  response.cookies.delete({ name: "access_token", path: "/" });
  response.cookies.delete({ name: "accessToken", path: "/" });
  response.cookies.delete({ name: "refresh_token", path: "/" });
  response.cookies.delete({ name: "refresh_token", path: "/api/auth" });

  return response;
}