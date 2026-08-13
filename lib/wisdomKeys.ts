// Key helpers for 31 Days of Wisdom storage.
//
// Split out of context/WisdomContext so they carry no Firebase dependency and
// can be asserted directly in tests — the note key in particular encodes a rule
// worth locking down (per chapter AND per local date).

/** Stable doc id: one note per chapter per local day. */
export function noteId(chapter: number, date: string): string {
  return `${chapter}_${date}`;
}

/**
 * Local YYYY-MM-DD, zero-padded so ids sort naturally.
 *
 * Local, never UTC — a note written at 23:59 belongs to that day, not the next.
 */
export function noteDateKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
