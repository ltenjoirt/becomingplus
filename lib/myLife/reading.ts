// ─────────────────────────────────────────────────────────────────────────────
// My Life — reading (model).
//
// Books with a title, author and page count; a daily goal in pages OR minutes;
// a log of what was read each day. Logging pages moves the book's bookmark on,
// and undoing a log moves it back.
// ─────────────────────────────────────────────────────────────────────────────

export type ReadingUnit = "pages" | "minutes";

export type Book = {
  id: string;
  title: string;
  author: string;
  totalPages: number;
  /** Pages read so far, 0…totalPages. */
  currentPage: number;
  addedAt: number;
  finishedAt?: number;
};

export type ReadingLog = {
  id: string;
  bookId: string;
  pages: number;
  minutes: number;
  at: number;
};

export type ReadingDoc = {
  version: number;
  goal: { unit: ReadingUnit; amount: number };
  books: Book[];
  /** Keyed by local date, YYYY-MM-DD. */
  days: Record<string, ReadingLog[]>;
  updatedAt: number;
};

export const READING_VERSION = 1;
export const MAX_BOOKS = 100;
export const MAX_PAGES = 10000;
export const MAX_MINUTES = 1440;
export const HISTORY_DAYS = 400;
const MAX_TEXT = 120;

export function emptyReading(): ReadingDoc {
  return { version: READING_VERSION, goal: { unit: "pages", amount: 10 }, books: [], days: {}, updatedAt: 0 };
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const int = (v: unknown, lo: number, hi: number, dflt: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : dflt;
const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, MAX_TEXT) : "");

export function sanitiseReading(raw: unknown): ReadingDoc {
  const base = emptyReading();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const g = (r.goal && typeof r.goal === "object" ? r.goal : {}) as Record<string, unknown>;
  const unit: ReadingUnit = g.unit === "minutes" ? "minutes" : "pages";
  const seen = new Set<string>();
  const books: Book[] = (Array.isArray(r.books) ? r.books : [])
    .filter((b): b is Record<string, unknown> => !!b && typeof b === "object")
    .map(b => {
      const totalPages = int(b.totalPages, 1, MAX_PAGES, 1);
      const book: Book = {
        id: typeof b.id === "string" ? b.id : "",
        title: text(b.title),
        author: text(b.author),
        totalPages,
        currentPage: int(b.currentPage, 0, totalPages, 0),
        addedAt: typeof b.addedAt === "number" ? b.addedAt : 0,
      };
      if (typeof b.finishedAt === "number") book.finishedAt = b.finishedAt;
      return book;
    })
    .filter(b => b.id && b.title && !seen.has(b.id) && (seen.add(b.id), true))
    .slice(0, MAX_BOOKS);
  const days: Record<string, ReadingLog[]> = {};
  if (r.days && typeof r.days === "object") {
    for (const [k, v] of Object.entries(r.days as Record<string, unknown>)) {
      if (!DATE_KEY.test(k) || !Array.isArray(v)) continue;
      const logs = v
        .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
        .filter(e => typeof e.id === "string" && typeof e.bookId === "string")
        .map(e => ({
          id: e.id as string, bookId: e.bookId as string,
          pages: int(e.pages, 0, MAX_PAGES, 0), minutes: int(e.minutes, 0, MAX_MINUTES, 0),
          at: typeof e.at === "number" ? e.at : 0,
        }))
        // A log for a removed book still counts toward that day's reading.
        .filter(e => e.pages > 0 || e.minutes > 0);
      if (logs.length) days[k] = logs;
    }
  }
  return {
    version: READING_VERSION,
    goal: { unit, amount: int(g.amount, 1, unit === "pages" ? 500 : 600, base.goal.amount) },
    books, days: prune(days),
    updatedAt: typeof r.updatedAt === "number" && r.updatedAt > 0 ? r.updatedAt : 0,
  };
}

function prune<T>(days: Record<string, T>): Record<string, T> {
  const keys = Object.keys(days).sort();
  if (keys.length <= HISTORY_DAYS) return days;
  const keep = new Set(keys.slice(-HISTORY_DAYS));
  return Object.fromEntries(Object.entries(days).filter(([k]) => keep.has(k)));
}

export function newReadingId(prefix: string, now: number, rand: () => number = Math.random): string {
  return `${prefix}${now.toString(36)}${Math.floor(rand() * 1e6).toString(36)}`;
}

// ── Books ────────────────────────────────────────────────────────────────────

/** Add a book. Refused without a title or a sensible page count. */
export function addBook(doc: ReadingDoc, b: { title: string; author: string; totalPages: number }, now: number, id = newReadingId("b", now)): ReadingDoc {
  const title = text(b.title);
  const totalPages = Math.round(b.totalPages);
  if (!title || !(totalPages >= 1) || totalPages > MAX_PAGES || doc.books.length >= MAX_BOOKS) return doc;
  return { ...doc, books: [...doc.books, { id, title, author: text(b.author), totalPages, currentPage: 0, addedAt: now }], updatedAt: now };
}

export function removeBook(doc: ReadingDoc, bookId: string, now: number): ReadingDoc {
  return { ...doc, books: doc.books.filter(b => b.id !== bookId), updatedAt: now };
}

export function setReadingGoal(doc: ReadingDoc, unit: ReadingUnit, amount: number, now: number): ReadingDoc {
  return { ...doc, goal: { unit, amount: int(amount, 1, unit === "pages" ? 500 : 600, doc.goal.amount) }, updatedAt: now };
}

// ── Logging ──────────────────────────────────────────────────────────────────

/** Log reading. Pages move the book's bookmark on (capped at the end of the book). */
export function logReading(
  doc: ReadingDoc, dateKey: string, entry: { bookId: string; pages?: number; minutes?: number }, now: number,
  id = newReadingId("r", now),
): ReadingDoc {
  const book = doc.books.find(b => b.id === entry.bookId);
  const pagesAsked = int(entry.pages, 0, MAX_PAGES, 0);
  const minutes = int(entry.minutes, 0, MAX_MINUTES, 0);
  if (!book || (pagesAsked === 0 && minutes === 0)) return doc;
  const pages = Math.min(pagesAsked, book.totalPages - book.currentPage);
  if (pages === 0 && minutes === 0) return doc;
  const books = doc.books.map(b => {
    if (b.id !== book.id) return b;
    const currentPage = b.currentPage + pages;
    const next: Book = { ...b, currentPage };
    if (currentPage >= b.totalPages && !b.finishedAt) next.finishedAt = now;
    return next;
  });
  const today = doc.days[dateKey] ?? [];
  return { ...doc, books, days: prune({ ...doc.days, [dateKey]: [...today, { id, bookId: book.id, pages, minutes, at: now }] }), updatedAt: now };
}

/** Undo a log; its pages come off the book's bookmark again. */
export function removeLog(doc: ReadingDoc, dateKey: string, logId: string, now: number): ReadingDoc {
  const log = (doc.days[dateKey] ?? []).find(l => l.id === logId);
  if (!log) return doc;
  const books = doc.books.map(b => {
    if (b.id !== log.bookId) return b;
    const currentPage = Math.max(0, b.currentPage - log.pages);
    const next: Book = { ...b, currentPage };
    if (currentPage < b.totalPages) delete next.finishedAt;
    return next;
  });
  const rest = (doc.days[dateKey] ?? []).filter(l => l.id !== logId);
  const days = { ...doc.days };
  if (rest.length) days[dateKey] = rest; else delete days[dateKey];
  return { ...doc, books, days, updatedAt: now };
}

// ── Reading a day ────────────────────────────────────────────────────────────

export function readOn(doc: ReadingDoc, dateKey: string): { pages: number; minutes: number } {
  return (doc.days[dateKey] ?? []).reduce((s, l) => ({ pages: s.pages + l.pages, minutes: s.minutes + l.minutes }), { pages: 0, minutes: 0 });
}

/** Today's amount in the goal's own unit. */
export function towardGoal(doc: ReadingDoc, dateKey: string): number {
  const r = readOn(doc, dateKey);
  return doc.goal.unit === "pages" ? r.pages : r.minutes;
}

export function logsFor(doc: ReadingDoc, dateKey: string): ReadingLog[] {
  return [...(doc.days[dateKey] ?? [])].sort((a, b) => b.at - a.at);
}

export function bookTitle(doc: ReadingDoc, bookId: string): string {
  return doc.books.find(b => b.id === bookId)?.title ?? "A removed book";
}

/** Books still being read, then finished ones. */
export function booksInOrder(doc: ReadingDoc): Book[] {
  return [...doc.books].sort((a, b) => Number(!!a.finishedAt) - Number(!!b.finishedAt) || a.addedAt - b.addedAt);
}
