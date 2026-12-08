/** Rows per page on the invoice, expense and time-entry lists. */
export const PAGE_SIZE = 25;

/** `?page=` as a page number: 1 for anything missing, malformed or out of range. */
export function parsePage(value: unknown): number {
  const n = typeof value === "string" && /^\d{1,6}$/.test(value) ? Number(value) : 1;
  return n >= 1 ? n : 1;
}

/** Prisma's skip/take for a page. */
export function pageArgs(page: number, size = PAGE_SIZE) {
  return { skip: (page - 1) * size, take: size };
}

export function pageCount(total: number, size = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / size));
}
