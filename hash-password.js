import bcrypt from "bcryptjs";

/**
 * Tiện ích local: tạo bcrypt hash cho password.
 * Không hardcode password trong source.
 *
 * Dùng: node hash-password.js "mat-khau-cua-ban"
 */
const password = process.argv[2];

if (!password) {
  console.error('Usage: node hash-password.js "<password>"');
  process.exit(1);
}

const hash = await bcrypt.hash(password, 10);
console.log(hash);
