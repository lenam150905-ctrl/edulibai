export function buildSchoolFilter(user) {
  // SUPER_ADMIN có quyền toàn hệ thống
  if (user.roles.includes("SUPER_ADMIN")) {
    return {};
  }

  // User thông thường bắt buộc phải thuộc một trường
  if (!user.schoolId) {
    throw new Error("SCHOOL_REQUIRED");
  }

  return {
    SchoolId: BigInt(user.schoolId),
  };
}

/**
 * Bộ lọc truy cập tài liệu: cho phép tài liệu PUBLIC toàn hệ thống hoặc tài liệu thuộc trường của user.
 */
export function buildDocumentAccessFilter(user) {
  if (user.roles.includes("SUPER_ADMIN")) {
    return {};
  }

  if (!user.schoolId) {
    throw new Error("SCHOOL_REQUIRED");
  }

  return {
    OR: [
      { Visibility: "PUBLIC" },
      { SchoolId: BigInt(user.schoolId) },
    ],
  };
}