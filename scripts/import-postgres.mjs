import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

const toBigInt = (v) => (v === null || v === undefined ? v : BigInt(v));
const toDate = (v) => (v === null || v === undefined ? v : new Date(v));

// Chuyển base64 hoặc mảng byte thành Buffer cho cột Bytes (Embedding.VectorData)
const toBytes = (v) => {
  if (!v) return Buffer.alloc(0);
  if (typeof v === "string") return Buffer.from(v, "base64");
  if (v.type === "Buffer" && Array.isArray(v.data)) return Buffer.from(v.data);
  if (Array.isArray(v)) return Buffer.from(v);
  return Buffer.from(String(v));
};

async function resetSequences() {
  const tables = [
    ["Role", "RoleId"],
    ["Permission", "PermissionId"],
    ["License", "LicenseId"],
    ["DocumentType", "DocumentTypeId"],
    ["Author", "AuthorId"],
    ["School", "SchoolId"],
    ["User", "UserId"],
    ["Category", "CategoryId"],
    ["Tag", "TagId"],
    ["Document", "DocumentId"],
    ["DocumentFile", "DocumentFileId"],
    ["DocumentVersion", "DocumentVersionId"],
    ["DocumentChunk", "ChunkId"],
    ["Embedding", "EmbeddingId"],
    ["DocumentProcessing", "ProcessingId"],
    ["DocumentAccess", "DocumentAccessId"],
    ["AccessRequest", "AccessRequestId"],
    ["Collection", "CollectionId"],
    ["Conversation", "ConversationId"],
    ["ConversationMessage", "MessageId"],
    ["MessageSource", "MessageSourceId"],
    ["DownloadHistory", "DownloadHistoryId"],
    ["ReadingHistory", "ReadingHistoryId"],
    ["Notification", "NotificationId"],
  ];

  for (const [table, col] of tables) {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"${table}"', '${col}'), COALESCE((SELECT MAX("${col}") FROM "${table}"), 1), true);`
    );
  }
}

async function main() {
  const dumpPath = path.resolve("scripts/migration-dump.json");
  if (!fs.existsSync(dumpPath)) {
    throw new Error("Không tìm thấy scripts/migration-dump.json");
  }

  const d = JSON.parse(fs.readFileSync(dumpPath, "utf8"));
  console.log("Đang nạp dữ liệu lên PostgreSQL (Neon)...");

  if (d.roles?.length) {
    await prisma.role.createMany({
      data: d.roles.map((x) => ({ ...x, RoleId: toBigInt(x.RoleId) })),
      skipDuplicates: true,
    });
  }

  if (d.permissions?.length) {
    await prisma.permission.createMany({
      data: d.permissions.map((x) => ({
        ...x,
        PermissionId: toBigInt(x.PermissionId),
      })),
      skipDuplicates: true,
    });
  }

  if (d.rolePermissions?.length) {
    await prisma.rolePermission.createMany({
      data: d.rolePermissions.map((x) => ({
        RoleId: toBigInt(x.RoleId),
        PermissionId: toBigInt(x.PermissionId),
      })),
      skipDuplicates: true,
    });
  }

  if (d.licenses?.length) {
    await prisma.license.createMany({
      data: d.licenses.map((x) => ({ ...x, LicenseId: toBigInt(x.LicenseId) })),
      skipDuplicates: true,
    });
  }

  if (d.documentTypes?.length) {
    await prisma.documentType.createMany({
      data: d.documentTypes.map((x) => ({
        ...x,
        DocumentTypeId: toBigInt(x.DocumentTypeId),
      })),
      skipDuplicates: true,
    });
  }

  if (d.authors?.length) {
    await prisma.author.createMany({
      data: d.authors.map((x) => ({ ...x, AuthorId: toBigInt(x.AuthorId) })),
      skipDuplicates: true,
    });
  }

  if (d.schools?.length) {
    await prisma.school.createMany({
      data: d.schools.map((x) => ({
        ...x,
        SchoolId: toBigInt(x.SchoolId),
        CreatedAt: toDate(x.CreatedAt),
        UpdatedAt: toDate(x.UpdatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.users?.length) {
    await prisma.user.createMany({
      data: d.users.map((x) => ({
        ...x,
        UserId: toBigInt(x.UserId),
        SchoolId: toBigInt(x.SchoolId),
        CreatedAt: toDate(x.CreatedAt),
        UpdatedAt: toDate(x.UpdatedAt),
        LastLoginAt: toDate(x.LastLoginAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.userRoles?.length) {
    await prisma.userRole.createMany({
      data: d.userRoles.map((x) => ({
        UserId: toBigInt(x.UserId),
        RoleId: toBigInt(x.RoleId),
      })),
      skipDuplicates: true,
    });
  }

  // Category có thể tự tham chiếu ParentCategoryId -> chèn cha trước, con sau
  if (d.categories?.length) {
    const roots = d.categories.filter((c) => !c.ParentCategoryId);
    const children = d.categories.filter((c) => c.ParentCategoryId);

    for (const batch of [roots, children]) {
      if (batch.length) {
        await prisma.category.createMany({
          data: batch.map((x) => ({
            ...x,
            CategoryId: toBigInt(x.CategoryId),
            SchoolId: toBigInt(x.SchoolId),
            ParentCategoryId: toBigInt(x.ParentCategoryId),
          })),
          skipDuplicates: true,
        });
      }
    }
  }

  if (d.tags?.length) {
    await prisma.tag.createMany({
      data: d.tags.map((x) => ({
        ...x,
        TagId: toBigInt(x.TagId),
        SchoolId: toBigInt(x.SchoolId),
      })),
      skipDuplicates: true,
    });
  }

  if (d.documents?.length) {
    await prisma.document.createMany({
      data: d.documents.map((x) => ({
        ...x,
        DocumentId: toBigInt(x.DocumentId),
        SchoolId: toBigInt(x.SchoolId),
        DocumentTypeId: toBigInt(x.DocumentTypeId),
        OwnerUserId: toBigInt(x.OwnerUserId),
        CreatedAt: toDate(x.CreatedAt),
        UpdatedAt: toDate(x.UpdatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.documentAuthors?.length) {
    await prisma.documentAuthor.createMany({
      data: d.documentAuthors.map((x) => ({
        DocumentId: toBigInt(x.DocumentId),
        AuthorId: toBigInt(x.AuthorId),
        AuthorOrder: x.AuthorOrder,
      })),
      skipDuplicates: true,
    });
  }

  if (d.documentTags?.length) {
    await prisma.documentTag.createMany({
      data: d.documentTags.map((x) => ({
        DocumentId: toBigInt(x.DocumentId),
        TagId: toBigInt(x.TagId),
      })),
      skipDuplicates: true,
    });
  }

  if (d.documentFiles?.length) {
    await prisma.documentFile.createMany({
      data: d.documentFiles.map((x) => ({
        ...x,
        DocumentFileId: toBigInt(x.DocumentFileId),
        DocumentId: toBigInt(x.DocumentId),
        FileSizeBytes: toBigInt(x.FileSizeBytes),
        UploadedBy: toBigInt(x.UploadedBy),
        UploadedAt: toDate(x.UploadedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.documentVersions?.length) {
    await prisma.documentVersion.createMany({
      data: d.documentVersions.map((x) => ({
        ...x,
        DocumentVersionId: toBigInt(x.DocumentVersionId),
        DocumentId: toBigInt(x.DocumentId),
        DocumentFileId: toBigInt(x.DocumentFileId),
        CreatedBy: toBigInt(x.CreatedBy),
        CreatedAt: toDate(x.CreatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.documentChunks?.length) {
    await prisma.documentChunk.createMany({
      data: d.documentChunks.map((x) => ({
        ...x,
        ChunkId: toBigInt(x.ChunkId),
        DocumentId: toBigInt(x.DocumentId),
        DocumentVersionId: toBigInt(x.DocumentVersionId),
        CreatedAt: toDate(x.CreatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.embeddings?.length) {
    await prisma.embedding.createMany({
      data: d.embeddings.map((x) => ({
        ...x,
        EmbeddingId: toBigInt(x.EmbeddingId),
        ChunkId: toBigInt(x.ChunkId),
        VectorData: toBytes(x.VectorData),
        CreatedAt: toDate(x.CreatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.documentProcessings?.length) {
    await prisma.documentProcessing.createMany({
      data: d.documentProcessings.map((x) => ({
        ...x,
        ProcessingId: toBigInt(x.ProcessingId),
        DocumentId: toBigInt(x.DocumentId),
        DocumentVersionId: toBigInt(x.DocumentVersionId),
        StartedAt: toDate(x.StartedAt),
        CompletedAt: toDate(x.CompletedAt),
        CreatedAt: toDate(x.CreatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.documentAccesses?.length) {
    await prisma.documentAccess.createMany({
      data: d.documentAccesses.map((x) => ({
        ...x,
        DocumentAccessId: toBigInt(x.DocumentAccessId),
        DocumentId: toBigInt(x.DocumentId),
        SchoolId: toBigInt(x.SchoolId),
        UserId: toBigInt(x.UserId),
        LicenseId: toBigInt(x.LicenseId),
        GrantedBy: toBigInt(x.GrantedBy),
        GrantedAt: toDate(x.GrantedAt),
        ExpiredAt: toDate(x.ExpiredAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.accessRequests?.length) {
    await prisma.accessRequest.createMany({
      data: d.accessRequests.map((x) => ({
        ...x,
        AccessRequestId: toBigInt(x.AccessRequestId),
        DocumentId: toBigInt(x.DocumentId),
        RequesterSchoolId: toBigInt(x.RequesterSchoolId),
        RequesterUserId: toBigInt(x.RequesterUserId),
        OwnerSchoolId: toBigInt(x.OwnerSchoolId),
        ReviewedBy: toBigInt(x.ReviewedBy),
        ReviewedAt: toDate(x.ReviewedAt),
        CreatedAt: toDate(x.CreatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.collections?.length) {
    await prisma.collection.createMany({
      data: d.collections.map((x) => ({
        ...x,
        CollectionId: toBigInt(x.CollectionId),
        UserId: toBigInt(x.UserId),
        SchoolId: toBigInt(x.SchoolId),
        CreatedAt: toDate(x.CreatedAt),
        UpdatedAt: toDate(x.UpdatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.collectionDocuments?.length) {
    await prisma.collectionDocument.createMany({
      data: d.collectionDocuments.map((x) => ({
        CollectionId: toBigInt(x.CollectionId),
        DocumentId: toBigInt(x.DocumentId),
        AddedAt: toDate(x.AddedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.conversations?.length) {
    await prisma.conversation.createMany({
      data: d.conversations.map((x) => ({
        ...x,
        ConversationId: toBigInt(x.ConversationId),
        UserId: toBigInt(x.UserId),
        SchoolId: toBigInt(x.SchoolId),
        CreatedAt: toDate(x.CreatedAt),
        UpdatedAt: toDate(x.UpdatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.conversationMessages?.length) {
    await prisma.conversationMessage.createMany({
      data: d.conversationMessages.map((x) => ({
        ...x,
        MessageId: toBigInt(x.MessageId),
        ConversationId: toBigInt(x.ConversationId),
        CreatedAt: toDate(x.CreatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.messageSources?.length) {
    await prisma.messageSource.createMany({
      data: d.messageSources.map((x) => ({
        ...x,
        MessageSourceId: toBigInt(x.MessageSourceId),
        MessageId: toBigInt(x.MessageId),
        ChunkId: toBigInt(x.ChunkId),
        DocumentId: toBigInt(x.DocumentId),
      })),
      skipDuplicates: true,
    });
  }

  if (d.downloadHistories?.length) {
    await prisma.downloadHistory.createMany({
      data: d.downloadHistories.map((x) => ({
        ...x,
        DownloadHistoryId: toBigInt(x.DownloadHistoryId),
        UserId: toBigInt(x.UserId),
        DocumentId: toBigInt(x.DocumentId),
        DocumentFileId: toBigInt(x.DocumentFileId),
        DownloadedAt: toDate(x.DownloadedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.favorites?.length) {
    await prisma.favorite.createMany({
      data: d.favorites.map((x) => ({
        UserId: toBigInt(x.UserId),
        DocumentId: toBigInt(x.DocumentId),
        CreatedAt: toDate(x.CreatedAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.readingHistories?.length) {
    await prisma.readingHistory.createMany({
      data: d.readingHistories.map((x) => ({
        ...x,
        ReadingHistoryId: toBigInt(x.ReadingHistoryId),
        UserId: toBigInt(x.UserId),
        DocumentId: toBigInt(x.DocumentId),
        LastReadAt: toDate(x.LastReadAt),
      })),
      skipDuplicates: true,
    });
  }

  if (d.notifications?.length) {
    await prisma.notification.createMany({
      data: d.notifications.map((x) => ({
        ...x,
        NotificationId: toBigInt(x.NotificationId),
        UserId: toBigInt(x.UserId),
        SchoolId: toBigInt(x.SchoolId),
        CreatedAt: toDate(x.CreatedAt),
      })),
      skipDuplicates: true,
    });
  }

  await resetSequences();
  console.log("Đã nạp toàn bộ dữ liệu lên Neon và đồng bộ sequence thành công!");
}

main()
  .catch((err) => {
    console.error("Lỗi nạp dữ liệu:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });