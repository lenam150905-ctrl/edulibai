import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const seedPassword = process.env.SEED_ADMIN_PASSWORD;

if (!seedPassword) {
  throw new Error("Thiếu SEED_ADMIN_PASSWORD trong .env");
}

function demoVector(type) {
  switch (type) {
    case "DSA":
      return [0.95, 0.1, 0.05, 0.2];
    case "RAG":
      return [0.15, 0.92, 0.85, 0.1];
    case "AI":
      return [0.25, 0.88, 0.15, 0.3];
    default:
      return [0.5, 0.5, 0.5, 0.5];
  }
}

function vectorBuffer(vector) {
  return Buffer.from(new Float32Array(vector).buffer);
}

async function main() {
  console.log("--- SEED DỮ LIỆU CƠ BẢN ---");

  const documentTypes = [
    { TypeCode: "BOOK", TypeName: "Sách" },
    { TypeCode: "TEXTBOOK", TypeName: "Giáo trình" },
    { TypeCode: "RESEARCH_PAPER", TypeName: "Bài nghiên cứu" },
  ];

  for (const type of documentTypes) {
    await prisma.documentType.upsert({
      where: { TypeCode: type.TypeCode },
      update: { TypeName: type.TypeName, IsActive: true },
      create: type,
    });
  }

  const roles = [
    { RoleCode: "SUPER_ADMIN", RoleName: "Quản trị hệ thống" },
    { RoleCode: "SCHOOL_ADMIN", RoleName: "Quản trị trường" },
    { RoleCode: "STUDENT", RoleName: "Sinh viên" },
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { RoleCode: role.RoleCode },
      update: { RoleName: role.RoleName },
      create: role,
    });
  }

  const permissions = [
    { PermissionCode: "DOCUMENT_READ", PermissionName: "Xem tài liệu" },
    { PermissionCode: "DOCUMENT_MANAGE", PermissionName: "Quản lý tài liệu" },
    { PermissionCode: "USER_MANAGE", PermissionName: "Quản lý người dùng" },
  ];

  for (const permission of permissions) {
    await prisma.permission.upsert({
      where: { PermissionCode: permission.PermissionCode },
      update: { PermissionName: permission.PermissionName },
      create: permission,
    });
  }

  const school = await prisma.school.upsert({
    where: { SchoolCode: "DEMO" },
    update: { SchoolName: "Trường demo" },
    create: { SchoolCode: "DEMO", SchoolName: "Trường demo" },
  });

  const passwordHash = await bcrypt.hash(seedPassword, 10);

  const admin = await prisma.user.upsert({
    where: { Username: "admin" },
    update: {
      Email: "admin@edulib.local",
      FullName: "Quản trị viên",
      PasswordHash: passwordHash,
      SchoolId: school.SchoolId,
      IsActive: true,
    },
    create: {
      Username: "admin",
      Email: "admin@edulib.local",
      FullName: "Quản trị viên",
      PasswordHash: passwordHash,
      SchoolId: school.SchoolId,
    },
  });

  const superAdminRole = await prisma.role.findUnique({
    where: { RoleCode: "SUPER_ADMIN" },
  });
  const allPermissions = await prisma.permission.findMany();

  for (const permission of allPermissions) {
    await prisma.rolePermission.upsert({
      where: {
        RoleId_PermissionId: {
          RoleId: superAdminRole.RoleId,
          PermissionId: permission.PermissionId,
        },
      },
      update: {},
      create: {
        RoleId: superAdminRole.RoleId,
        PermissionId: permission.PermissionId,
      },
    });
  }

  await prisma.userRole.upsert({
    where: {
      UserId_RoleId: { UserId: admin.UserId, RoleId: superAdminRole.RoleId },
    },
    update: {},
    create: { UserId: admin.UserId, RoleId: superAdminRole.RoleId },
  });

  const textbook = await prisma.documentType.findUnique({
    where: { TypeCode: "TEXTBOOK" },
  });

  const document = await prisma.document.upsert({
    where: { DocumentCode: "DO000001" },
    update: {},
    create: {
      DocumentCode: "DO000001",
      SchoolId: school.SchoolId,
      DocumentTypeId: textbook.TypeId,
      OwnerUserId: admin.UserId,
      Title: "Giáo trình Cấu trúc dữ liệu và Giải thuật",
      Status: "ACTIVE",
      Visibility: "PUBLIC",
    },
  });

  const existingChunk = await prisma.documentChunk.findFirst({
    where: { DocumentId: document.DocumentId, ChunkIndex: 1 },
  });

  if (!existingChunk) {
    const chunk = await prisma.documentChunk.create({
      data: {
        DocumentId: document.DocumentId,
        ChunkIndex: 1,
        PageNumber: 12,
        Content:
          "Cây nhị phân tìm kiếm (BST) là cấu trúc dữ liệu cây trong đó khóa của nút con bên trái luôn nhỏ hơn khóa của nút gốc.",
      },
    });

    const vector = demoVector("DSA");
    await prisma.embedding.create({
      data: {
        ChunkId: chunk.ChunkId,
        ModelName: "demo-4d",
        Dimension: vector.length,
        VectorData: vectorBuffer(vector),
      },
    });
  }

  console.log("--- SEED HOÀN TẤT ---");
}

main()
  .catch((error) => {
    console.error("Seed error:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
