import { SignJWT, jwtVerify } from "jose";
import { getAccessSecret, getRefreshSecret } from "./config.js";

export async function createAccessToken(user) {
  return new SignJWT({
    type: "access",
    userId: user.UserId.toString(),
    schoolId: user.SchoolId
      ? user.SchoolId.toString()
      : null,
    roles: user.UserRole.map((item) => item.Role.RoleCode),
  })
    .setProtectedHeader({
      alg: "HS256",
    })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getAccessSecret());
}

export async function createRefreshToken(user) {
  return new SignJWT({
    type: "refresh",
    userId: user.UserId.toString(),
  })
    .setProtectedHeader({
      alg: "HS256",
    })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getRefreshSecret());
}

export async function verifyAccessToken(token) {
  const { payload } = await jwtVerify(token, getAccessSecret());

  if (payload.type !== "access") {
    throw new Error("INVALID_ACCESS_TOKEN");
  }

  return payload;
}

export async function verifyRefreshToken(token) {
  const { payload } = await jwtVerify(token, getRefreshSecret());

  if (payload.type !== "refresh") {
    throw new Error("INVALID_REFRESH_TOKEN");
  }

  return payload;
}