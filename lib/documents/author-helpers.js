/**
 * Parse author input (array of strings or comma/semicolon-separated string)
 * into a deduplicated list of trimmed non-empty author names.
 */
export function parseAuthorNames(input) {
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
 * Sync DocumentAuthor rows for a document inside a Prisma transaction.
 * Finds existing Author by FullName (case-insensitive) or creates a new one.
 */
export async function syncDocumentAuthors(tx, documentId, authorNames) {
  await tx.documentAuthor.deleteMany({
    where: { DocumentId: documentId },
  });

  if (!authorNames || authorNames.length === 0) return;

  for (let i = 0; i < authorNames.length; i++) {
    const fullName = authorNames[i];
    let author = await tx.author.findFirst({
      where: {
        FullName: { equals: fullName, mode: "insensitive" },
      },
      select: { AuthorId: true },
    });

    if (!author) {
      author = await tx.author.create({
        data: {
          FullName: fullName,
        },
        select: { AuthorId: true },
      });
    }

    await tx.documentAuthor.create({
      data: {
        DocumentId: documentId,
        AuthorId: author.AuthorId,
        AuthorOrder: i + 1,
        AuthorRole: i === 0 ? "PRIMARY" : "CO_AUTHOR",
      },
    });
  }
}
