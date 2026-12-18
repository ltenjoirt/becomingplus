import React, { useState } from "react";
import { View, Text, Pressable, TextInput, StyleSheet } from "react-native";
import { Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { haptic } from "../lib/haptics";
import { useLocalDateKey } from "../lib/dailyCycle";
import { myLifeEnabled } from "../constants/myLifeFlag";
import { READING_COPY } from "../constants/myLifeContent";
import { useReading } from "../lib/myLife/stores";
import { lastDays } from "../lib/myLife/routines";
import {
  addBook, bookTitle, booksInOrder, logReading, logsFor, readOn, removeBook, removeLog,
  setReadingGoal, towardGoal, type Book, type ReadingDoc,
} from "../lib/myLife/reading";
import { MyLifeScreen as Screen, SectionLabel, Card, Chip, PrimaryButton, ProgressLine, myLifeStyles as T } from "../components/myLife/ui";

const shortDate = (d: string) => { const [y, m, dd] = d.split("-").map(Number); return new Date(y, m - 1, dd).toLocaleDateString(undefined, { weekday: "short", day: "numeric" }); };

/**
 * Reading — books with title, author and pages; a daily goal in pages or
 * minutes; log what was read; today's entries (with undo) and recent days.
 */
export default function MyLifeReadingScreen() {
  const { colors } = useTheme();
  const { accountId } = useUser();
  const { value: doc, loading, save } = useReading(accountId ?? null);
  const dateKey = useLocalDateKey();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ title: "", author: "", pages: "" });
  const [logging, setLogging] = useState<string | null>(null);
  const [goalText, setGoalText] = useState<string | null>(null);

  if (!myLifeEnabled()) return <Redirect href="/" />;

  const commit = (next: ReadingDoc) => { void save(next); };
  const now = () => Date.now();
  const done = towardGoal(doc, dateKey);
  const logs = logsFor(doc, dateKey);
  const unitWord = doc.goal.unit === "pages" ? READING_COPY.pages.toLowerCase() : READING_COPY.minutes.toLowerCase();

  const saveBook = () => {
    const next = addBook(doc, { title: form.title, author: form.author, totalPages: Number(form.pages) }, now());
    if (next === doc) return;
    haptic("light"); commit(next); setForm({ title: "", author: "", pages: "" }); setAdding(false);
  };
  const commitGoal = () => {
    if (goalText === null) return;
    const n = Number(goalText);
    if (n > 0) commit(setReadingGoal(doc, doc.goal.unit, n, now()));
    setGoalText(null);
  };

  return (
    <Screen title={READING_COPY.title}>
      {loading ? null : (
        <>
          <View style={{ gap: 10 }}>
            <SectionLabel>{READING_COPY.goalHeading}</SectionLabel>
            <Card>
              <Text style={[T.body, { color: colors.foreground }]}>{READING_COPY.todayOfGoal(done, doc.goal.amount, unitWord)}</Text>
              <ProgressLine value={done} max={doc.goal.amount} />
              <View style={[T.row, { justifyContent: "space-between" }]}>
                <View style={T.row}>
                  <Chip label={READING_COPY.pages} on={doc.goal.unit === "pages"}
                    onPress={() => { haptic("light"); commit(setReadingGoal(doc, "pages", doc.goal.unit === "pages" ? doc.goal.amount : 10, now())); }} />
                  <Chip label={READING_COPY.minutes} on={doc.goal.unit === "minutes"}
                    onPress={() => { haptic("light"); commit(setReadingGoal(doc, "minutes", doc.goal.unit === "minutes" ? doc.goal.amount : 20, now())); }} />
                </View>
                <TextInput
                  value={goalText ?? String(doc.goal.amount)} onChangeText={setGoalText} onBlur={commitGoal} onSubmitEditing={commitGoal}
                  keyboardType="number-pad" style={[T.input, S.num, { color: colors.foreground, borderColor: colors.border }]}
                  accessibilityLabel="Daily reading goal"
                />
              </View>
            </Card>
          </View>

          <View style={{ gap: 10 }}>
            <SectionLabel>{READING_COPY.books}</SectionLabel>
            {doc.books.length === 0 && !adding ? (
              <Text style={[T.small, { color: colors.mutedForeground }]}>{READING_COPY.noBooks}</Text>
            ) : null}
            {booksInOrder(doc).map(b => (
              <BookCard key={b.id} book={b} logging={logging === b.id}
                onLogOpen={() => setLogging(logging === b.id ? null : b.id)}
                onLog={(pages, minutes) => { haptic("light"); commit(logReading(doc, dateKey, { bookId: b.id, pages, minutes }, now())); setLogging(null); }}
                onRemove={() => { haptic("light"); commit(removeBook(doc, b.id, now())); }}
              />
            ))}
            {adding ? (
              <Card>
                <TextInput value={form.title} onChangeText={t => setForm({ ...form, title: t })} placeholder={READING_COPY.titlePlaceholder}
                  placeholderTextColor={colors.mutedForeground} maxLength={120}
                  style={[T.input, { color: colors.foreground, borderColor: colors.border }]} accessibilityLabel={READING_COPY.titlePlaceholder} />
                <TextInput value={form.author} onChangeText={t => setForm({ ...form, author: t })} placeholder={READING_COPY.authorPlaceholder}
                  placeholderTextColor={colors.mutedForeground} maxLength={120}
                  style={[T.input, { color: colors.foreground, borderColor: colors.border }]} accessibilityLabel={READING_COPY.authorPlaceholder} />
                <TextInput value={form.pages} onChangeText={t => setForm({ ...form, pages: t })} placeholder={READING_COPY.pagesPlaceholder}
                  placeholderTextColor={colors.mutedForeground} keyboardType="number-pad"
                  style={[T.input, { color: colors.foreground, borderColor: colors.border }]} accessibilityLabel={READING_COPY.pagesPlaceholder} />
                <View style={[T.row, { justifyContent: "flex-end", gap: 16 }]}>
                  <Pressable onPress={() => setAdding(false)} hitSlop={8} accessibilityRole="button" accessibilityLabel={READING_COPY.cancel}>
                    <Text style={[S.link, { color: colors.mutedForeground }]}>{READING_COPY.cancel}</Text>
                  </Pressable>
                  <Pressable onPress={saveBook} disabled={!form.title.trim() || !(Number(form.pages) >= 1)} hitSlop={8}
                    accessibilityRole="button" accessibilityLabel={READING_COPY.save}>
                    <Text style={[S.link, { color: colors.primaryText }, (!form.title.trim() || !(Number(form.pages) >= 1)) && { opacity: 0.4 }]}>{READING_COPY.save}</Text>
                  </Pressable>
                </View>
              </Card>
            ) : (
              <PrimaryButton label={READING_COPY.addBook} onPress={() => setAdding(true)} />
            )}
          </View>

          <View style={{ gap: 10 }}>
            <SectionLabel>{READING_COPY.todayLogs}</SectionLabel>
            {logs.map(l => (
              <View key={l.id} style={[S.line, { borderBottomColor: colors.border + "60" }]}>
                <Text style={[T.small, { color: colors.foreground, flex: 1 }]} numberOfLines={1}>{bookTitle(doc, l.bookId)}</Text>
                <Text style={[T.small, { color: colors.mutedForeground }]}>
                  {[l.pages ? `${l.pages} pages` : "", l.minutes ? `${l.minutes} min` : ""].filter(Boolean).join(" · ")}
                </Text>
                <Pressable onPress={() => { haptic("light"); commit(removeLog(doc, dateKey, l.id, now())); }} hitSlop={8}
                  accessibilityRole="button" accessibilityLabel={`${READING_COPY.undo}: ${bookTitle(doc, l.bookId)}`}>
                  <Ionicons name="close" size={18} color={colors.mutedForeground} />
                </Pressable>
              </View>
            ))}
          </View>

          <View style={{ gap: 10 }}>
            <SectionLabel>{READING_COPY.history}</SectionLabel>
            {lastDays(dateKey, 8).slice(1).map(d => {
              const r = readOn(doc, d);
              return (
                <View key={d} style={[S.line, { borderBottomColor: colors.border + "60" }]}>
                  <Text style={[T.small, { color: colors.foreground, width: 80 }]}>{shortDate(d)}</Text>
                  <Text style={[T.small, { color: colors.mutedForeground }]}>{`${r.pages} pages · ${r.minutes} min`}</Text>
                </View>
              );
            })}
          </View>
        </>
      )}
    </Screen>
  );
}

function BookCard({ book, logging, onLogOpen, onLog, onRemove }: {
  book: Book; logging: boolean; onLogOpen: () => void; onLog: (pages: number, minutes: number) => void; onRemove: () => void;
}) {
  const { colors } = useTheme();
  const [pages, setPages] = useState("");
  const [minutes, setMinutes] = useState("");
  const ok = Number(pages) > 0 || Number(minutes) > 0;
  return (
    <Card>
      <Text style={[T.title, { color: colors.foreground }]}>{book.title}</Text>
      {book.author ? <Text style={[T.small, { color: colors.mutedForeground }]}>{book.author}</Text> : null}
      <Text style={[T.small, { color: colors.foreground }]}>
        {book.finishedAt ? READING_COPY.finished : READING_COPY.pageOf(book.currentPage, book.totalPages)}
      </Text>
      <ProgressLine value={book.currentPage} max={book.totalPages} />
      {logging ? (
        <View style={{ gap: 8 }}>
          <View style={T.row}>
            <TextInput value={pages} onChangeText={setPages} keyboardType="number-pad" placeholder={READING_COPY.logPages}
              placeholderTextColor={colors.mutedForeground} style={[T.input, { flex: 1, color: colors.foreground, borderColor: colors.border }]}
              accessibilityLabel={READING_COPY.logPages} />
            <TextInput value={minutes} onChangeText={setMinutes} keyboardType="number-pad" placeholder={READING_COPY.logMinutes}
              placeholderTextColor={colors.mutedForeground} style={[T.input, { flex: 1, color: colors.foreground, borderColor: colors.border }]}
              accessibilityLabel={READING_COPY.logMinutes} />
          </View>
          <View style={[T.row, { justifyContent: "flex-end", gap: 16 }]}>
            <Pressable onPress={onLogOpen} hitSlop={8} accessibilityRole="button" accessibilityLabel={READING_COPY.cancel}>
              <Text style={[S.link, { color: colors.mutedForeground }]}>{READING_COPY.cancel}</Text>
            </Pressable>
            <Pressable onPress={() => { onLog(Number(pages) || 0, Number(minutes) || 0); setPages(""); setMinutes(""); }} disabled={!ok} hitSlop={8}
              accessibilityRole="button" accessibilityLabel={READING_COPY.save}>
              <Text style={[S.link, { color: colors.primaryText }, !ok && { opacity: 0.4 }]}>{READING_COPY.save}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={[T.row, { justifyContent: "space-between" }]}>
          {!book.finishedAt ? (
            <Pressable onPress={onLogOpen} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${READING_COPY.log}: ${book.title}`}>
              <Text style={[S.link, { color: colors.primaryText }]}>{READING_COPY.log}</Text>
            </Pressable>
          ) : <View />}
          <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${READING_COPY.remove}: ${book.title}`}>
            <Text style={[S.link, { color: colors.mutedForeground }]}>{READING_COPY.remove}</Text>
          </Pressable>
        </View>
      )}
    </Card>
  );
}

const S = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  link: { fontSize: 14, fontWeight: "700" },
  num: { width: 76, paddingVertical: 7, textAlign: "center" },
});
