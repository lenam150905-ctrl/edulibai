/**
 * Lấy secret bắt buộc từ environment.
 * Fail-fast: nếu thiếu biến, ứng dụng dừng thay vì dùng secret mặc định.
 */
function requiredSecret(name) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Thiếu biến môi trường bắt buộc: ${name}`);
  }

  return new TextEncoder().encode(value);
}

export function getAccessSecret() {
  return requiredSecret("JWT_ACCESS_SECRET");
}

export function getRefreshSecret() {
  return requiredSecret("JWT_REFRESH_SECRET");
}
