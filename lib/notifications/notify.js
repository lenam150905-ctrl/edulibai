import { prisma } from "@/lib/prisma";

/**
 * Lấy danh sách UserId đang hoạt động theo vai trò (và tùy chọn theo trường)
 */
async function getUserIdsByRole({ roles, schoolId = null }) {
  const users = await prisma.user.findMany({
    where: {
      IsActive: true,
      ...(schoolId ? { SchoolId: BigInt(schoolId) } : {}),
      UserRole: {
        some: {
          Role: {
            RoleCode: { in: roles },
          },
        },
      },
    },
    select: { UserId: true, SchoolId: true },
  });
  return users;
}

/**
 * Gửi thông báo cho danh sách người dùng cụ thể (tránh trùng lặp UserId)
 */
async function sendToTargets(items) {
  if (!items || items.length === 0) return;

  const seen = new Set();
  const deduped = [];
  for (const item of items) {
    const key = `${item.UserId?.toString() || "null"}::${item.Title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }

  if (deduped.length > 0) {
    await prisma.notification.createMany({ data: deduped });
  }
}

/**
 * 1. Thông báo khi có thay đổi liên quan đến tài khoản người dùng
 *    - Gửi cho chính người dùng đó
 *    - Gửi cho School Admin của trường (cấp trên trực tiếp)
 *    - Gửi cho Super Admin toàn hệ thống
 */
export async function notifyUserChange({
  action,
  targetUser,
  performedBy = null,
  details = "",
}) {
  try {
    const notifications = [];
    const targetUserId = targetUser?.UserId ? BigInt(targetUser.UserId) : null;
    const schoolId = targetUser?.SchoolId ? BigInt(targetUser.SchoolId) : null;
    const actorId = performedBy?.userId ? BigInt(performedBy.userId) : null;

    let userTitle = "Thông tin tài khoản đã thay đổi 🔔";
    let userMsg = "Tài khoản của bạn vừa có cập nhật mới.";
    let schoolTitle = "Biến động tài khoản trường 🏛️";
    let schoolMsg = `Tài khoản ${targetUser?.FullName || targetUser?.Username || ""} vừa có sự thay đổi.`;
    let adminTitle = "Hệ thống: Biến động người dùng 🌐";
    let adminMsg = `Người dùng ${targetUser?.FullName || targetUser?.Username || ""} vừa được cập nhật.`;

    if (action === "CREATE") {
      userTitle = "Chào mừng bạn đến với EduLib AI! 🎉";
      userMsg = `Tài khoản (${targetUser.Username}) đã được kích hoạt. Hãy đổi mật khẩu nếu cần.`;
      schoolTitle = "Thành viên mới trong trường 👤";
      schoolMsg = `Tài khoản mới: ${targetUser.FullName || targetUser.Username} (@${targetUser.Username}) vừa được thêm.`;
      adminTitle = "Hệ thống: Tạo người dùng mới 👤";
      adminMsg = `Tài khoản mới @${targetUser.Username} (${targetUser.FullName || "Chưa đặt tên"}) vừa được tạo.`;
    } else if (action === "PASSWORD_RESET") {
      userTitle = "Mật khẩu của bạn đã được đặt lại 🔑";
      userMsg = "Mật khẩu tài khoản của bạn vừa được đặt lại bởi quản trị viên.";
      schoolTitle = "Đặt lại mật khẩu thành viên 🔑";
      schoolMsg = `Mật khẩu tài khoản @${targetUser.Username} (${targetUser.FullName}) vừa được đặt lại.`;
      adminTitle = "Hệ thống: Đặt lại mật khẩu 🔑";
      adminMsg = `Mật khẩu của tài khoản @${targetUser.Username} vừa được cập nhật lại.`;
    } else if (action === "STATUS_CHANGE") {
      userTitle = "Trạng thái tài khoản đã thay đổi ⚠️";
      userMsg = `Trạng thái tài khoản của bạn đã được cập nhật: ${details || "Thay đổi trạng thái"}.`;
      schoolTitle = "Thay đổi trạng thái tài khoản ⚠️";
      schoolMsg = `Tài khoản @${targetUser.Username} (${targetUser.FullName}) vừa đổi trạng thái: ${details}.`;
      adminTitle = "Hệ thống: Khóa / Mở khóa tài khoản ⚠️";
      adminMsg = `Tài khoản @${targetUser.Username} thay đổi trạng thái: ${details}.`;
    } else if (action === "UPDATE") {
      userTitle = "Hồ sơ cá nhân đã được cập nhật ✏️";
      userMsg = `Thông tin tài khoản của bạn vừa được cập nhật: ${details || "Chỉnh sửa hồ sơ"}.`;
      schoolTitle = "Cập nhật hồ sơ thành viên ✏️";
      schoolMsg = `Thông tin thành viên @${targetUser.Username} (${targetUser.FullName}) vừa được cập nhật.`;
      adminTitle = "Hệ thống: Cập nhật người dùng ✏️";
      adminMsg = `Hồ sơ của tài khoản @${targetUser.Username} vừa được chỉnh sửa.`;
    } else if (action === "IMPORT") {
      schoolTitle = "Nhập danh sách tài khoản thành công 📥";
      schoolMsg = `Trường của bạn vừa nhập thành công ${details} từ file Excel.`;
      adminTitle = "Hệ thống: Nhập tài khoản hàng loạt 📥";
      adminMsg = `Đã nhập thành công ${details} vào hệ thống qua file Excel.`;
    }

    if (targetUserId) {
      notifications.push({
        UserId: targetUserId,
        SchoolId: schoolId,
        Title: userTitle,
        Message: userMsg,
        Type: action === "STATUS_CHANGE" ? "WARNING" : "INFO",
      });
    }

    const [schoolAdmins, superAdmins] = await Promise.all([
      schoolId ? getUserIdsByRole({ roles: ["SCHOOL_ADMIN"], schoolId }) : Promise.resolve([]),
      getUserIdsByRole({ roles: ["SUPER_ADMIN"] }),
    ]);

    for (const sa of schoolAdmins) {
      if (actorId && sa.UserId === actorId) continue;
      notifications.push({
        UserId: sa.UserId,
        SchoolId: schoolId,
        Title: schoolTitle,
        Message: schoolMsg,
        Type: "INFO",
        Link: "/school-admin/users",
      });
    }

    for (const sup of superAdmins) {
      if (actorId && sup.UserId === actorId) continue;
      notifications.push({
        UserId: sup.UserId,
        SchoolId: null,
        Title: adminTitle,
        Message: adminMsg,
        Type: "SYSTEM",
        Link: "/admin/users",
      });
    }

    await sendToTargets(notifications);
  } catch (err) {
    console.error("Lỗi tự động gửi thông báo người dùng:", err);
  }
}

/**
 * 2. Thông báo khi có biến động học liệu (Thêm sách, Import hàng loạt, Sửa, Xóa):
 *    - Khi thêm sách / import sách mới: thông báo tới Học sinh (cùng trường hoặc toàn mạng nếu PUBLIC),
 *      Thủ thư/Giảng viên cùng trường, School Admin trường và Super Admin.
 *    - Khi sửa / đổi quyền / xóa sách: thông báo tới chủ sở hữu tài liệu, Thủ thư, School Admin và Super Admin.
 */
export async function notifyDocumentChange({
  action, // 'CREATE' | 'IMPORT' | 'UPDATE' | 'DELETE'
  document, // { DocumentId, Title, DocumentCode, SchoolId, Visibility, OwnerUserId }
  performedBy = null, // { userId, FullName, Username }
  details = "",
}) {
  try {
    const notifications = [];
    const schoolId = document?.SchoolId ? BigInt(document.SchoolId) : null;
    const isPublic = document?.Visibility === "PUBLIC";
    const actorId = performedBy?.userId ? BigInt(performedBy.userId) : null;

    let studentTitle = "";
    let studentMsg = "";
    let staffTitle = "";
    let staffMsg = "";

    if (action === "CREATE") {
      studentTitle = "📚 Học liệu mới vừa được thêm!";
      studentMsg = `Tài liệu "${document.Title}"${isPublic ? " (Công khai toàn mạng)" : ""} đã sẵn sàng trong kho học liệu.`;
      staffTitle = "📚 Đã thêm học liệu mới";
      staffMsg = `Học liệu "${document.Title}" (${document.DocumentCode || ""}) vừa được tải lên thư viện.`;
    } else if (action === "IMPORT") {
      studentTitle = "📚 Kho thư viện vừa cập nhật nhiều sách mới!";
      studentMsg = `${details || "Nhiều tài liệu học tập mới"} vừa được thêm vào kho thư viện.`;
      staffTitle = "📥 Nhập học liệu hàng loạt hoàn tất";
      staffMsg = `Hệ thống vừa nhập ${details || "nhiều học liệu mới"} từ file Excel.`;
    } else if (action === "UPDATE") {
      staffTitle = "✏️ Học liệu vừa được cập nhật";
      staffMsg = `Tài liệu "${document.Title}" vừa được chỉnh sửa${details ? `: ${details}` : "."}`;
    } else if (action === "DELETE") {
      staffTitle = "🗑️ Học liệu đã bị xóa";
      staffMsg = `Tài liệu "${document.Title}" (${document.DocumentCode || ""}) đã bị xóa khỏi kho thư viện.`;
    }

    // 1. Gửi cho Sinh viên khi có sách mới (CREATE / IMPORT)
    if ((action === "CREATE" || action === "IMPORT") && studentTitle) {
      const students = await getUserIdsByRole({
        roles: ["STUDENT"],
        schoolId: isPublic ? null : schoolId,
      });
      for (const st of students) {
        notifications.push({
          UserId: st.UserId,
          SchoolId: st.SchoolId,
          Title: studentTitle,
          Message: studentMsg,
          Type: "SUCCESS",
          Link: "/student/documents",
        });
      }
    }

    // 2. Gửi cho chủ sở hữu tài liệu (nếu người sửa là cấp trên)
    if (document?.OwnerUserId) {
      const ownerId = BigInt(document.OwnerUserId);
      if (!actorId || ownerId !== actorId) {
        notifications.push({
          UserId: ownerId,
          SchoolId: schoolId,
          Title: staffTitle,
          Message: staffMsg,
          Type: action === "DELETE" ? "WARNING" : "INFO",
          Link: "/librarian/documents",
        });
      }
    }

    // 3. Gửi cho Thủ thư / Giảng viên & School Admin của trường
    const [librarians, schoolAdmins, superAdmins] = await Promise.all([
      schoolId
        ? getUserIdsByRole({ roles: ["LIBRARIAN", "TEACHER"], schoolId })
        : Promise.resolve([]),
      schoolId
        ? getUserIdsByRole({ roles: ["SCHOOL_ADMIN"], schoolId })
        : Promise.resolve([]),
      getUserIdsByRole({ roles: ["SUPER_ADMIN"] }),
    ]);

    for (const lib of librarians) {
      notifications.push({
        UserId: lib.UserId,
        SchoolId: schoolId,
        Title: staffTitle,
        Message: staffMsg,
        Type: action === "DELETE" ? "WARNING" : "INFO",
        Link: "/librarian/documents",
      });
    }

    for (const sa of schoolAdmins) {
      notifications.push({
        UserId: sa.UserId,
        SchoolId: schoolId,
        Title: staffTitle,
        Message: staffMsg,
        Type: action === "DELETE" ? "WARNING" : "INFO",
        Link: "/school-admin/documents",
      });
    }

    for (const sup of superAdmins) {
      notifications.push({
        UserId: sup.UserId,
        SchoolId: null,
        Title: staffTitle,
        Message: staffMsg,
        Type: "SYSTEM",
        Link: "/admin/documents",
      });
    }

    await sendToTargets(notifications);
  } catch (err) {
    console.error("Lỗi tự động gửi thông báo học liệu:", err);
  }
}

/**
 * 3. Thông báo luồng mượn sách liên trường:
 *    - CREATED: Sinh viên gửi yêu cầu -> báo Thủ thư, School Admin trường sở hữu và Super Admin.
 *    - APPROVED / REJECTED: Thủ thư/Admin duyệt -> báo Sinh viên, School Admin và Super Admin.
 */
export async function notifyBorrowRequest({
  action, // 'CREATED' | 'APPROVED' | 'REJECTED'
  documentTitle,
  ownerSchoolId,
  requesterUserId,
  requesterSchoolId,
  requesterName = "Sinh viên",
  performedBy = null,
}) {
  try {
    const notifications = [];
    const ownerSchool = ownerSchoolId ? BigInt(ownerSchoolId) : null;
    const reqUser = requesterUserId ? BigInt(requesterUserId) : null;
    const reqSchool = requesterSchoolId ? BigInt(requesterSchoolId) : null;
    const actorId = performedBy?.userId ? BigInt(performedBy.userId) : null;

    if (action === "CREATED") {
      const [librarians, schoolAdmins, superAdmins] = await Promise.all([
        ownerSchool
          ? getUserIdsByRole({ roles: ["LIBRARIAN", "TEACHER"], schoolId: ownerSchool })
          : Promise.resolve([]),
        ownerSchool
          ? getUserIdsByRole({ roles: ["SCHOOL_ADMIN"], schoolId: ownerSchool })
          : Promise.resolve([]),
        getUserIdsByRole({ roles: ["SUPER_ADMIN"] }),
      ]);

      for (const staff of [...librarians, ...schoolAdmins]) {
        notifications.push({
          UserId: staff.UserId,
          SchoolId: ownerSchool,
          Title: "📩 Có yêu cầu mượn sách mới",
          Message: `${requesterName} vừa gửi yêu cầu mượn tài liệu "${documentTitle}".`,
          Type: "INFO",
          Link: "/librarian/requests",
        });
      }

      for (const sup of superAdmins) {
        notifications.push({
          UserId: sup.UserId,
          SchoolId: null,
          Title: "📩 Yêu cầu mượn sách liên trường mới",
          Message: `${requesterName} xin mượn tài liệu "${documentTitle}".`,
          Type: "SYSTEM",
          Link: "/librarian/requests",
        });
      }
    } else {
      const isApproved = action === "APPROVED";
      if (reqUser) {
        notifications.push({
          UserId: reqUser,
          SchoolId: reqSchool,
          Title: isApproved
            ? "✅ Yêu cầu mượn tài liệu đã được duyệt"
            : "❌ Yêu cầu mượn tài liệu bị từ chối",
          Message: isApproved
            ? `Tài liệu "${documentTitle}" đã được phê duyệt. Bạn có thể xem/tải trong mục Kho học liệu hoặc Phiếu mượn của tôi.`
            : `Yêu cầu mượn tài liệu "${documentTitle}" chưa được chấp thuận.`,
          Type: isApproved ? "SUCCESS" : "WARNING",
          Link: "/student/my-requests",
        });
      }

      const [schoolAdmins, superAdmins] = await Promise.all([
        ownerSchool
          ? getUserIdsByRole({ roles: ["SCHOOL_ADMIN"], schoolId: ownerSchool })
          : Promise.resolve([]),
        getUserIdsByRole({ roles: ["SUPER_ADMIN"] }),
      ]);

      for (const sa of schoolAdmins) {
        if (actorId && sa.UserId === actorId) continue;
        notifications.push({
          UserId: sa.UserId,
          SchoolId: ownerSchool,
          Title: isApproved ? "Đã duyệt yêu cầu mượn sách" : "Đã từ chối yêu cầu mượn sách",
          Message: `Yêu cầu mượn "${documentTitle}" của ${requesterName} đã được xử lý (${action}).`,
          Type: "INFO",
          Link: "/librarian/requests",
        });
      }

      for (const sup of superAdmins) {
        if (actorId && sup.UserId === actorId) continue;
        notifications.push({
          UserId: sup.UserId,
          SchoolId: null,
          Title: `Hệ thống: ${isApproved ? "Duyệt" : "Từ chối"} mượn tài liệu`,
          Message: `Phiếu mượn "${documentTitle}" của ${requesterName} -> ${action}.`,
          Type: "SYSTEM",
          Link: "/librarian/requests",
        });
      }
    }

    await sendToTargets(notifications);
  } catch (err) {
    console.error("Lỗi tự động gửi thông báo mượn sách:", err);
  }
}

/**
 * 4. Thông báo khi Super Admin tạo/cập nhật/xóa gói License bản quyền
 */
export async function notifyLicenseChange({ action, licenseName, performedBy = null }) {
  try {
    const actorId = performedBy?.userId ? BigInt(performedBy.userId) : null;
    const [staff, superAdmins] = await Promise.all([
      getUserIdsByRole({ roles: ["SCHOOL_ADMIN", "LIBRARIAN"] }),
      getUserIdsByRole({ roles: ["SUPER_ADMIN"] }),
    ]);

    const title =
      action === "CREATE"
        ? "🔑 Có gói bản quyền License mới"
        : action === "DELETE"
        ? "🗑️ Gói bản quyền License đã bị xóa"
        : "✏️ Chính sách bản quyền License đã cập nhật";
    const message = `Gói giấy phép "${licenseName}" vừa được ${
      action === "CREATE" ? "tạo mới" : action === "DELETE" ? "xóa" : "cập nhật"
    } bởi quản trị viên cấp cao.`;

    const notifications = [];
    for (const u of [...staff, ...superAdmins]) {
      if (actorId && u.UserId === actorId) continue;
      notifications.push({
        UserId: u.UserId,
        SchoolId: u.SchoolId,
        Title: title,
        Message: message,
        Type: action === "DELETE" ? "WARNING" : "INFO",
      });
    }

    await sendToTargets(notifications);
  } catch (err) {
    console.error("Lỗi tự động gửi thông báo License:", err);
  }
}
