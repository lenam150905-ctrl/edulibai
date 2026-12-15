/**
 * Parse tag input (array of strings or comma/semicolon-separated string)
 * into a deduplicated list of trimmed non-empty tag names.
 */
export function parseTagNames(input) {
  const rawList = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(/[,;]+/)
      : [];

  const seen = new Set();
  const result = [];
  for (const item of rawList) {
    const name = String(item || "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return result;
}

/**
 * Sync DocumentTag rows for a document inside a Prisma transaction.
 * Finds existing Tag by TagName (case-insensitive) for the school or global,
 * or creates a new Tag, then links DocumentTag.
 */
export async function syncDocumentTags(tx, documentId, schoolId, tagNames) {
  await tx.documentTag.deleteMany({
    where: { DocumentId: documentId },
  });

  if (!tagNames || tagNames.length === 0) return;

  for (const tagName of tagNames) {
    let tag = await tx.tag.findFirst({
      where: {
        TagName: { equals: tagName, mode: "insensitive" },
        OR: [
          ...(schoolId ? [{ SchoolId: schoolId }] : []),
          { SchoolId: null },
        ],
      },
      select: { TagId: true },
    });

    if (!tag) {
      tag = await tx.tag.create({
        data: {
          SchoolId: schoolId || null,
          TagName: tagName,
        },
        select: { TagId: true },
      });
    }

    await tx.documentTag.create({
      data: {
        DocumentId: documentId,
        TagId: tag.TagId,
      },
    });
  }
}
