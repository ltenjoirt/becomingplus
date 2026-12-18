/**
 * My Life — water and reading (Phase 2 models).
 */
import {
  emptyHydration, sanitiseHydration, addWater, removeWater, undoLastWater, setUnit, setGoal,
  setWaterReminder, totalMl, entriesFor, toUnit, fromUnit, formatAmount, waterReminderHours,
  ML_PER_OZ, DEFAULT_QUICK_ADD, MAX_WATER_REMINDERS, MAX_ENTRY_ML,
} from "../lib/myLife/hydration";
import {
  emptyReading, sanitiseReading, addBook, removeBook, logReading, removeLog, setReadingGoal,
  readOn, towardGoal, logsFor, bookTitle, booksInOrder,
} from "../lib/myLife/reading";

const DAY = "2026-12-17";

describe("water", () => {
  it("converts between ounces and millilitres, storing ml", () => {
    expect(fromUnit(8, "oz")).toBe(Math.round(8 * ML_PER_OZ));
    expect(toUnit(fromUnit(16, "oz"), "oz")).toBe(16);
    expect(fromUnit(250, "ml")).toBe(250);
    expect(formatAmount(1500, "ml")).toBe("1.5 L");
    expect(formatAmount(500, "ml")).toBe("500 ml");
    expect(formatAmount(fromUnit(64, "oz"), "oz")).toBe("64 oz");
  });

  it("adds, totals, removes and undoes the latest entry", () => {
    let d = addWater(emptyHydration(), DAY, 250, 100, "a");
    d = addWater(d, DAY, 500, 200, "b");
    expect(totalMl(d, DAY)).toBe(750);
    expect(entriesFor(d, DAY).map(e => e.id)).toEqual(["b", "a"]);
    expect(totalMl(undoLastWater(d, DAY, 300), DAY)).toBe(250);
    expect(totalMl(removeWater(d, DAY, "a", 300), DAY)).toBe(500);
    const empty = removeWater(removeWater(d, DAY, "a", 300), DAY, "b", 301);
    expect(empty.days[DAY]).toBeUndefined();
    expect(undoLastWater(empty, DAY, 302)).toBe(empty);
  });

  it("ignores zero, negative and absurd amounts", () => {
    const d = emptyHydration();
    expect(addWater(d, DAY, 0, 1)).toBe(d);
    expect(addWater(d, DAY, -5, 1)).toBe(d);
    expect(addWater(d, DAY, MAX_ENTRY_ML + 1, 1)).toBe(d);
  });

  it("switching units keeps logged amounts and brings default quick-adds along", () => {
    let d = addWater(emptyHydration(), DAY, 300, 1, "a");
    d = setUnit(d, "ml", 2);
    expect(d.unit).toBe("ml");
    expect(totalMl(d, DAY)).toBe(300);
    expect(d.quickAddMl).toEqual(DEFAULT_QUICK_ADD.ml);
  });

  it("clamps the goal and the reminder window", () => {
    expect(setGoal(emptyHydration(), 10, 1).goalMl).toBe(250);
    const r = setWaterReminder(emptyHydration(), { enabled: true, startHour: 20, endHour: 8, everyHours: 9 }, 1).reminder;
    expect(r).toEqual({ enabled: true, startHour: 20, endHour: 20, everyHours: 6 });
  });

  it("never plans more than the reminder cap", () => {
    expect(waterReminderHours({ enabled: true, startHour: 9, endHour: 19, everyHours: 2 })).toEqual([9, 11, 13, 15, 17, 19]);
    expect(waterReminderHours({ enabled: true, startHour: 0, endHour: 23, everyHours: 1 }).length).toBe(MAX_WATER_REMINDERS);
  });

  it("reads stored data of any shape", () => {
    expect(sanitiseHydration(null)).toEqual(emptyHydration());
    const s = sanitiseHydration({ unit: "ml", goalMl: 99999, days: { [DAY]: [{ id: "a", ml: 250, at: 1 }, { id: "b", ml: -1 }], bad: [] } });
    expect(s.unit).toBe("ml");
    expect(s.goalMl).toBe(8000);
    expect(s.days).toEqual({ [DAY]: [{ id: "a", ml: 250, at: 1 }] });
  });
});

describe("reading", () => {
  const withBook = () => addBook(emptyReading(), { title: " Mere Christianity ", author: "C. S. Lewis", totalPages: 200 }, 1, "bk");

  it("adds a book, and refuses one without a title or pages", () => {
    const d = withBook();
    expect(d.books[0]).toMatchObject({ id: "bk", title: "Mere Christianity", author: "C. S. Lewis", totalPages: 200, currentPage: 0 });
    expect(addBook(d, { title: "", author: "", totalPages: 10 }, 2)).toBe(d);
    expect(addBook(d, { title: "X", author: "", totalPages: 0 }, 2)).toBe(d);
  });

  it("logging pages moves the bookmark on; undo moves it back", () => {
    let d = logReading(withBook(), DAY, { bookId: "bk", pages: 15, minutes: 20 }, 2, "r1");
    expect(d.books[0].currentPage).toBe(15);
    expect(readOn(d, DAY)).toEqual({ pages: 15, minutes: 20 });
    d = removeLog(d, DAY, "r1", 3);
    expect(d.books[0].currentPage).toBe(0);
    expect(d.days[DAY]).toBeUndefined();
  });

  it("caps pages at the end of the book and marks it finished", () => {
    let d = logReading(withBook(), DAY, { bookId: "bk", pages: 500 }, 2, "r1");
    expect(d.books[0].currentPage).toBe(200);
    expect(d.books[0].finishedAt).toBe(2);
    expect(logsFor(d, DAY)[0].pages).toBe(200);
    d = removeLog(d, DAY, "r1", 3);
    expect(d.books[0].finishedAt).toBeUndefined();
  });

  it("counts toward the goal in its own unit", () => {
    let d = logReading(withBook(), DAY, { bookId: "bk", pages: 12, minutes: 30 }, 2);
    expect(towardGoal(d, DAY)).toBe(12);
    d = setReadingGoal(d, "minutes", 25, 3);
    expect(towardGoal(d, DAY)).toBe(30);
  });

  it("ignores empty logs and unknown books", () => {
    const d = withBook();
    expect(logReading(d, DAY, { bookId: "bk" }, 2)).toBe(d);
    expect(logReading(d, DAY, { bookId: "nope", pages: 3 }, 2)).toBe(d);
  });

  it("keeps a day's reading after the book is removed", () => {
    let d = logReading(withBook(), DAY, { bookId: "bk", pages: 5 }, 2);
    d = removeBook(d, "bk", 3);
    expect(readOn(d, DAY).pages).toBe(5);
    expect(bookTitle(d, "bk")).toBe("A removed book");
  });

  it("lists books still being read before finished ones", () => {
    let d = withBook();
    d = addBook(d, { title: "Second", author: "", totalPages: 10 }, 5, "b2");
    d = logReading(d, DAY, { bookId: "bk", pages: 200 }, 6);
    expect(booksInOrder(d).map(b => b.id)).toEqual(["b2", "bk"]);
  });

  it("reads stored data of any shape", () => {
    expect(sanitiseReading("x")).toEqual(emptyReading());
    const s = sanitiseReading({ goal: { unit: "minutes", amount: 9999 }, books: [{ id: "a", title: "T", totalPages: 5, currentPage: 99 }, { id: "a", title: "dup" }, { title: "no id" }] });
    expect(s.goal).toEqual({ unit: "minutes", amount: 600 });
    expect(s.books).toEqual([{ id: "a", title: "T", author: "", totalPages: 5, currentPage: 5, addedAt: 0 }]);
  });
});
