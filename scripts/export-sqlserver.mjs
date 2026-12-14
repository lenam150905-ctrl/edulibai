import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

const serialize = (data) =>
  JSON.parse(
    JSON.stringify(data, (_, value) =>
      typeof value === "bigint" ? value.toString() : value
    )
  );

async function main() {
  console.log("Đang đọc dữ liệu từ SQL Server...");

  const dump = {
    roles: await prisma.role.findMany(),
    permissions: await prisma.permission.findMany(),
    rolePermissions: await prisma.rolePermission.findMany(),
    licenses: await prisma.license.findMany(),
    documentTypes: await prisma.documentType.findMany(),
    authors: await prisma.author.findMany(),

    schools: await prisma.school.findMany(),
    users: await prisma.user.findMany(),
    userRoles: await prisma.userRole.findMany(),
    categories: await prisma.category.findMany(),
    tags: await prisma.tag.findMany(),

    documents: await prisma.document.findMany(),
    documentAuthors: await prisma.documentAuthor.findMany(),
    documentTags: await prisma.documentTag.findMany(),
    documentFiles: await prisma.documentFile.findMany(),
    documentVersions: await prisma.documentVersion.findMany(),
    documentChunks: await prisma.documentChunk.findMany(),
    embeddings: await prisma.embedding.findMany(),
    documentProcessings: await prisma.documentProcessing.findMany(),
    documentAccesses: await prisma.documentAccess.findMany(),
    accessRequests: await prisma.accessRequest.findMany(),

    collections: await prisma.collection.findMany(),
    collectionDocuments: await prisma.collectionDocument.findMany(),
    conversations: await prisma.conversation.findMany(),
    conversationMessages: await prisma.conversationMessage.findMany(),
    messageSources: await prisma.messageSource.findMany(),
    downloadHistories: await prisma.downloadHistory.findMany(),
    favorites: await prisma.favorite.findMany(),
    readingHistories: await prisma.readingHistory.findMany(),
    notifications: await prisma.notification.findMany(),
  };

  const outPath = path.resolve("scripts/migration-dump.json");
  fs.writeFileSync(outPath, JSON.stringify(serialize(dump), null, 2), "utf8");
  console.log("Đã xuất dữ liệu thành công ra:", outPath);
}

main()
  .catch((err) => {
    console.error("Lỗi xuất dữ liệu:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });