import { prisma } from "@/lib/prisma";

/**
 * Gửi thông báo đa tầng khi có thay đổi liên quan đến người dùng:
 * 1. Cho chính người dùng đó (Thủ thư, Giảng viên, Sinh viên)
 * 2. Cho School Admin của trường
 * 3. Cho Super Admin (Toàn hệ thống)
 */
export async function notifyUserChange({
  action, // 'CREATE' | 'UPDATE' | 'PASSWORD_RESET' | 'STATUS_CHANGE' | 'IMPORT'
  targetUser, // { UserId, FullName, Username, SchoolId }
  performedBy = null, // { FullName, Username, role }
  details = "",
}) {
  try {
    const notificationsToCreate = [];
    const targetUserId = targetUser.UserId ? BigInt(targetUser.UserId) : null;
    const schoolId = targetUser.SchoolId ? BigInt(targetUser.SchoolId) : null;

    let userTitle = "Thông tin tài khoản đã thay đổi 🔔";
    let userMsg = `Tài khoản của bạn vừa có cập nhật mới.`;
    let schoolTitle = "Biến động tài khoản trường 🏛️";
    let schoolMsg = `Tài khoản ${targetUser.FullName || targetUser.Username} vừa có sự thay đổi.`;
    let adminTitle = "Hệ thống: Biến động người dùng 🌐";
    let adminMsg = `Người dùng ${targetUser.FullName || targetUser.Username} vừa được cập nhật.`;

    if (action === "CREATE") {
      userTitle = "Chào mừng bạn đến với EduLib AI! 🎉";
      userMsg = `Tài khoản của bạn (${targetUser.Username}) đã được kích hoạt thành công trên thư viện số. Hãy đổi mật khẩu nếu cần.`;
      schoolTitle = "Thành viên mới trong trường 👤";
      schoolMsg = `Tài khoản mới: ${targetUser.FullName || targetUser.Username} (@${targetUser.Username}) vừa được thêm vào trường.`;
      adminTitle = "Hệ thống: Tạo người dùng mới 👤";
      adminMsg = `Tài khoản mới @${targetUser.Username} (${targetUser.FullName || "Chưa đặt tên"}) vừa được tạo.`;
    } else if (action === "PASSWORD_RESET") {
      userTitle = "Mật khẩu của bạn đã được đặt lại 🔑";
      userMsg = `Mật khẩu tài khoản của bạn vừa được đặt lại bởi quản trị viên. Vui lòng đăng nhập và đổi mật khẩu mới để bảo mật.`;
      schoolTitle = "Đặt lại mật khẩu thành viên 🔑";
      schoolMsg = `Mật khẩu tài khoản @${targetUser.Username} (${targetUser.FullName}) vừa được đặt lại.`;
      adminTitle = "Hệ thống: Đặt lại mật khẩu 🔑";
      adminMsg = `Mật khẩu của tài khoản @${targetUser.Username} vừa được cập nhật lại.`;
    } else if (action === "STATUS_CHANGE") {
      userTitle = "Trạng thái tài khoản đã thay đổi ⚠️";
      userMsg = `Trạng thái tài khoản của bạn đã được cập nhật: ${details || "Thay đổi trạng thái hoạt động"}.`;
      schoolTitle = "Thay đổi trạng thái tài khoản ⚠️";
      schoolMsg = `Tài khoản @${targetUser.Username} (${targetUser.FullName}) vừa được cập nhật trạng thái: ${details}.`;
      adminTitle = "Hệ thống: Khóa / Mở khóa tài khoản ⚠️";
      adminMsg = `Tài khoản @${targetUser.Username} thay đổi trạng thái: ${details}.`;
    } else if (action === "UPDATE") {
      userTitle = "Hồ sơ cá nhân đã được cập nhật ✏️";
      userMsg = `Thông tin tài khoản của bạn vừa được cập nhật: ${details || "Chỉnh sửa thông tin thành viên"}.`;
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

    // 1. Gửi thông báo cho chính người dùng đó
    if (targetUserId) {
      notificationsToCreate.push({
        UserId: targetUserId,
        SchoolId: schoolId,
        Title: userTitle,
        Message: userMsg,
        Type: action === "STATUS_CHANGE" ? "WARNING" : "INFO",
      });
    }

    // 2. Gửi thông báo cho School Admin của trường
    if (schoolId) {
      notificationsToCreate.push({
        UserId: null,
        SchoolId: schoolId,
        Title: schoolTitle,
        Message: schoolMsg,
        Type: "INFO",
        Link: "/school-admin/users",
      });
    }

    // 3. Gửi thông báo cho Super Admin toàn hệ thống
    notificationsToCreate.push({
      UserId: null,
      SchoolId: null,
      Title: adminTitle,
      Message: adminMsg,
      Type: "SYSTEM",
      Link: "/admin/users",
    });

    await prisma.notification.createMany({
      data: notificationsToCreate,
    });
  } catch (err) {
    console.error("Lỗi tự động gửi thông báo người dùng:", err);
  }
}
