import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal,
  TextInput, KeyboardAvoidingView, Platform, ActivityIndicator,
  Animated, LayoutAnimation, UIManager, Image, Dimensions, Keyboard, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NAV_CLEARANCE, NAV_HEIGHT, NAV_BOTTOM_GAP } from "../../constants/navigation";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Swipeable from "react-native-gesture-handler/Swipeable";
import { ThemeColors } from "../../constants/Themes";
import { useUser } from "../../context/UserContext";
import { useTheme } from "../../context/ThemeContext";
import { useWorkload, Task, TaskPatch, NewTaskInput } from "../../context/WorkloadContext";
import { ChoreLibrarySheet } from "../../components/ChoreLibrarySheet";
import { CalendarPickerModal, fmtDateShort } from "../../components/CalendarPickerModal";
import { useRouter, useLocalSearchParams } from "expo-router";
import { db } from "../../lib/firebase";
import { doc, getDoc } from "firebase/firestore";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ── Constants ─────────────────────────────────────────────────────────────────

const TASK_TYPES = [
  { id: "household",  icon: "home-outline"     as const, label: "Household Chore",  placeholder: "e.g. Take Out Trash"         },
  { id: "workout",    icon: "barbell-outline"  as const, label: "Workout",           placeholder: "e.g. Go On A Walk"           },
  { id: "bible",      icon: "book-outline"     as const, label: "Bible Reading",     placeholder: "e.g. Read Proverbs Together" },
  { id: "prayer",     icon: "moon-outline"     as const, label: "Prayer Time",       placeholder: "e.g. Morning Prayer"         },
  { id: "date-night", icon: "heart-outline"    as const, label: "Date Night",        placeholder: "e.g. Dinner Date"            },
  { id: "budget",     icon: "wallet-outline"   as const, label: "Budget / Finance",  placeholder: "e.g. Budget Meeting"         },
  { id: "family",     icon: "people-outline"   as const, label: "Family Activity",   placeholder: "e.g. Family Game Night"      },
  { id: "custom",     icon: "grid-outline"     as const, label: "Custom",            placeholder: "What needs to get done?"     },
] as const;

const REPEAT_OPTIONS      = ["Never", "Daily", "Weekly", "Monthly"] as const;
const DUE_DATE_OPTIONS    = ["No Deadline", "Today", "Tomorrow", "This Week", "Choose Date"] as const;

const EMPTY_ILLUSTRATION = require("../../assets/shared-workload-empty.jpg");
const EMPTY_ILLUSTRATION_RATIO = 1268 / 1046; // source image aspect ratio (w/h)
const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

// ── Helpers ───────────────────────────────────────────────────────────────────

function resolveDate(option: string): string | null {
  if (option === "Today")     return new Date().toISOString().split("T")[0];
  if (option === "Tomorrow")  return new Date(Date.now() + 86_400_000).toISOString().split("T")[0];
  if (option === "This Week") {
    const d = new Date(); d.setDate(d.getDate() + (7 - d.getDay())); return d.toISOString().split("T")[0];
  }
  return null;
}

// Reverse-maps a stored due date back to a chip selection when opening the
// edit sheet — anything beyond tomorrow just falls back to "Choose Date"
// with the real date already filled in, rather than guessing "This Week".
function inferDueOption(dueDate: string | null): typeof DUE_DATE_OPTIONS[number] {
  if (!dueDate) return "No Deadline";
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const [y, m, d] = dueDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const diffDays = Math.round((date.getTime() - today.getTime()) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  return "Choose Date";
}

function getWeekStart(): string {
  const d = new Date();
  const day = d.getDay();
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return d.toISOString().split("T")[0];
}

// Human-readable "Mon start – Sun end" label for the CURRENT week, derived from
// the SAME getWeekStart() the counting uses (Monday-based, local), so the shown
// range and the counted range never diverge. Display only — no new week logic.
function formatWeekRange(weekStart: string): string {
  const [y, m, d] = weekStart.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const end   = new Date(y, m - 1, d + 6);
  const fmt = (dt: Date) => dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${fmt(start)} – ${fmt(end)}`;
}

async function sendTaskAssignedPush(partnerCode: string, senderName: string, taskTitle: string): Promise<void> {
  try {
    const snap = await getDoc(doc(db, "users", partnerCode));
    if (!snap.exists()) return;
    const token = (snap.data() as any).expoPushToken as string | null;
    if (!token) return;
    await fetch("https://exp.host/--/api/v2/push/send", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to:    token,
        title: "New Task for You",
        body:  `${senderName} assigned "${taskTitle}" to you.`,
        data:  { type: "task_assigned" },
        sound: "default",
      }),
    });
  } catch {}
}

function tryHaptic(type: "success" | "light") {
  try {
    const Haptics = require("expo-haptics");
    if (type === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {}
}

// "Today" / "Tomorrow" / weekday name for the coming week / short date beyond that.
function fmtDueLabel(dueDate: string | null): string | null {
  if (!dueDate) return null;
  const [y, m, d] = dueDate.split("-").map(Number);
  const date  = new Date(y, m - 1, d);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((date.getTime() - today.getTime()) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays > 1 && diffDays < 7) return date.toLocaleDateString("en-US", { weekday: "long" });
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── Avatar ────────────────────────────────────────────────────────────────────

function Avatar({ name, color, size = 24 }: { name: string; color: string; size?: number }) {
  const initial = name ? name.charAt(0).toUpperCase() : "?";
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + "22", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color + "45" }}>
      <Text style={{ fontSize: size * 0.46, fontWeight: "800", color }}>{initial}</Text>
    </View>
  );
}

// ── TodayProgressCard ─────────────────────────────────────────────────────────
// Household-level summary of today's shared workload — a single overall bar that
// COMPLEMENTS the per-user sections (which show individual contribution) rather
// than repeating them. Counts come from the same deduped task set that drives
// the user sections, so shared ("both") tasks are never double-counted.

function TodayProgressCard({ completed, total, colors }: { completed: number; total: number; colors: ThemeColors }) {
  const pct       = total === 0 ? 0 : Math.min(100, Math.round((completed / total) * 100)); // guard ÷0 / NaN / >100
  const remaining = Math.max(0, total - completed);
  const isDone    = total > 0 && completed >= total;

  const message =
    total === 0          ? "No tasks planned yet."
    : completed === 0     ? "Ready when you are."
    : isDone              ? "Everything is done for today."
    : pct < 50            ? "You're getting started."
    : pct < 75            ? "Good progress — keep going."
    : `Almost there — only ${remaining} left.`;

  const a11yLabel = `Today's progress: ${completed} of ${total} tasks completed, ${pct} percent. ${message}`;

  return (
    <View
      style={{ backgroundColor: colors.card, borderRadius: 22, padding: 20, gap: 12, borderWidth: 1, borderColor: colors.border + "30" }}
      accessible
      accessibilityLabel={a11yLabel}
    >
      {/* Top row: label + compact percentage */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Text style={{ flex: 1, fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: colors.mutedForeground }}>
          {"Today's Progress"}
        </Text>
        <Text style={{ fontSize: 13, fontWeight: "800", color: isDone ? colors.primary : colors.foreground }}>{`${pct}%`}</Text>
      </View>

      {/* Middle: count */}
      <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground }}>{`${completed} of ${total} tasks completed`}</Text>

      {/* Progress bar */}
      <View
        style={{ height: 10, backgroundColor: colors.border + "35", borderRadius: 5, overflow: "hidden" }}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: pct }}
      >
        <LinearGradient
          colors={[colors.primary, colors.accent]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ height: "100%", width: `${pct}%` as any, borderRadius: 5 }}
        />
      </View>

      {/* Bottom: dynamic status message (wraps for large text / long copy) */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {isDone && <Ionicons name="checkmark-circle" size={15} color={colors.primary} />}
        <Text style={{ flex: 1, fontSize: 13, fontWeight: "600", color: colors.mutedForeground }}>{message}</Text>
      </View>
    </View>
  );
}

// ── WeeklyContributionCard ────────────────────────────────────────────────────

function WeeklyContributionCard({
  myName, partnerName, myPhoto, partnerPhoto, myCount, partnerCount, myColor, partnerColor, weekRange, colors,
}: {
  myName: string; partnerName: string; myPhoto?: string; partnerPhoto?: string;
  myCount: number; partnerCount: number; myColor: string; partnerColor: string;
  weekRange: string; colors: ThemeColors;
}) {
  // Reuses the app's completer-credited weekly counts (see myWeeklyCount /
  // partnerWeeklyCount). Percentages are of the household's completed tasks; the
  // partner's is derived as 100 − mine so the two always total exactly 100.
  const household  = myCount + partnerCount;                                    // guards below avoid ÷0 / NaN
  const myPct      = household === 0 ? 0 : Math.round((myCount / household) * 100);
  const partnerPct = household === 0 ? 0 : 100 - myPct;

  // Neutral, supportive tone — never judgmental, no winner/behind language.
  const message =
    household === 0             ? "No tasks completed this week yet."
    : myCount === partnerCount   ? "Both of you contributed equally this week."
    : "Shared contribution this week.";

  const people = [
    { id: "me",      name: myName,      photo: myPhoto,      count: myCount,      pct: myPct,      color: myColor      },
    { id: "partner", name: partnerName, photo: partnerPhoto, count: partnerCount, pct: partnerPct, color: partnerColor },
  ];

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 22, padding: 20, gap: 14, borderWidth: 1, borderColor: colors.border + "30" }}>
      {/* Heading + current-week range */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Text style={{ flexShrink: 1, fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: colors.mutedForeground }}>{"Weekly Contribution"}</Text>
        <Text style={{ fontSize: 12, fontWeight: "600", color: colors.mutedForeground }} numberOfLines={1}>{weekRange}</Text>
      </View>

      {/* Shared split comparison bar (Option A) — one bar for both, same scale.
          Empty neutral track when nobody has completed anything this week. */}
      <View
        style={{ flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden", backgroundColor: colors.border + "35" }}
        accessibilityRole="progressbar"
        accessibilityLabel={
          household === 0
            ? "No tasks completed this week yet"
            : `Shared contribution: ${myName} ${myPct} percent, ${partnerName} ${partnerPct} percent`
        }
      >
        {myCount > 0      && <View style={{ flex: myCount,      backgroundColor: myColor      }} />}
        {partnerCount > 0 && <View style={{ flex: partnerCount, backgroundColor: partnerColor }} />}
      </View>

      {/* Per-person rows: photo/avatar, name, count, percentage */}
      <View style={{ gap: 12 }}>
        {people.map(p => (
          <View
            key={p.id}
            style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            accessible
            accessibilityLabel={`${p.name} completed ${p.count} of ${household} household tasks this week, ${p.pct} percent`}
          >
            {p.photo ? (
              <Image
                source={{ uri: p.photo }}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface }}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
            ) : (
              <Avatar name={p.name} color={p.color} size={32} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground }} numberOfLines={1}>{p.name}</Text>
              <Text style={{ fontSize: 12.5, color: colors.mutedForeground, fontWeight: "600", marginTop: 1 }}>
                {`${p.count} task${p.count === 1 ? "" : "s"} completed`}
              </Text>
            </View>
            <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground }}>{`${p.pct}%`}</Text>
          </View>
        ))}
      </View>

      {/* Supportive summary line */}
      <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 19 }}>{message}</Text>
    </View>
  );
}

// ── TaskCard ──────────────────────────────────────────────────────────────────

function TaskCard({
  task, canAct, onToggle, onEdit, onSwipeDelete, colors, S, variant = "card",
}: {
  task: Task;
  canAct: boolean; onToggle: () => void; onEdit: () => void;
  onSwipeDelete: () => void; colors: ThemeColors; S: ReturnType<typeof makeStyles>;
  // "card" = the original standalone rounded card (solo view, unchanged).
  // "row"  = a flat compact row inside a person card (couple view) — no rounded
  //          background/shadow, a hairline divider on top. Same controls & behavior.
  variant?: "card" | "row";
}) {
  const isRow = variant === "row";
  const swipeRef  = useRef<Swipeable>(null);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  // Clean checklist rows: no "Assigned to" (shown by the person header), no
  // "From Chore Blitz" label, and no category/source icon. The task's
  // source === "choreChallenge" data/logic is untouched — just not shown. The
  // functional Due date is kept (only shown when a task actually has one).
  const dueLabel = fmtDueLabel(task.dueDate);
  const hasMeta = !!dueLabel;

  const handleToggle = () => {
    if (!task.completed) {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 0.96, duration: 80, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1,    duration: 140, useNativeDriver: true }),
      ]).start();
      tryHaptic("success");
    } else {
      tryHaptic("light");
    }
    onToggle();
  };

  // Apple Reminders convention: the checkbox toggles complete; tapping the
  // card body opens edit (when the viewer is allowed to edit it) instead of
  // also toggling, so there's exactly one way to do each action.
  const handleRowPress = () => { if (canAct) onEdit(); else handleToggle(); };

  return (
    <Swipeable
      ref={swipeRef}
      friction={2}
      overshootRight={false}
      overshootLeft={false}
      containerStyle={isRow ? undefined : { borderRadius: 20 }}
      renderRightActions={() =>
        canAct ? (
          <Pressable
            style={[S.swipeDelete, isRow ? null : { borderRadius: 20 }]}
            onPress={() => { swipeRef.current?.close(); onSwipeDelete(); }}
          >
            <Ionicons name="trash-outline" size={18} color="#fff" />
            <Text style={S.swipeLabel}>{"Delete"}</Text>
          </Pressable>
        ) : null
      }
      renderLeftActions={() => (
        <Pressable
          style={[S.swipeDone, task.completed && { backgroundColor: "#64748B" }, isRow ? null : { borderRadius: 20 }]}
          onPress={() => { swipeRef.current?.close(); handleToggle(); }}
        >
          <Ionicons name={task.completed ? "refresh-outline" : "checkmark"} size={18} color="#fff" />
          <Text style={S.swipeLabel}>{task.completed ? "Undo" : "Done"}</Text>
        </Pressable>
      )}
    >
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <Pressable
          style={({ pressed }) => [
            isRow ? S.taskItemRow : S.taskCard,
            task.completed && S.taskCardDone,
            isRow && pressed && S.taskItemRowPressed,   // subtle tap feedback (row variant only)
          ]}
          onPress={handleRowPress}
        >
          <View style={S.taskRow}>
            {/* Completion control (left) — always tappable, like the swipe "Done". */}
            <Pressable
              onPress={handleToggle}
              hitSlop={10}
              style={S.checkHit}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: task.completed }}
              accessibilityLabel={`${task.completed ? "Completed" : "Mark complete"}: ${task.title}`}
            >
              {task.completed ? (
                <LinearGradient colors={[colors.primary, colors.accent]} style={S.checkFilled}>
                  <Ionicons name="checkmark" size={15} color="#fff" />
                </LinearGradient>
              ) : (
                <View style={S.checkEmpty} />
              )}
            </Pressable>

            {/* Task info (center) — title is the strongest element, wraps to 2 lines. */}
            <View style={S.taskCenter}>
              <Text style={[S.taskCardTitle, task.completed && S.taskStrike]} numberOfLines={2}>{task.title}</Text>
              {hasMeta && (
                <View style={S.taskMetaRow}>
                  {dueLabel && <Text style={S.taskCardMeta}>{`Due ${dueLabel}`}</Text>}
                </View>
              )}
            </View>

            {/* Existing repeat indicator (right). */}
            {task.recurringSchedule && (
              <View style={S.recurringBadge}>
                <Text style={S.recurringBadgeText}>{task.recurringSchedule}</Text>
              </View>
            )}
          </View>
        </Pressable>
      </Animated.View>
    </Swipeable>
  );
}

// ── TaskSheet ─────────────────────────────────────────────────────────────────
// Single flat bottom sheet for both creating and editing a task — Task Name,
// Assign To, Category, Due Date, Repeat, Save Task. No multi-step wizard.

function TaskSheet({
  visible, onClose, editingTask,
  myId, partnerId, myName, partnerName, myPhoto, partnerPhoto, isCouple,
  addTask, updateTask, onSaved,
  colors, S,
}: {
  visible:     boolean;
  onClose:     () => void;
  editingTask: Task | null;
  myId:        string;
  partnerId:   string;
  myName:      string;
  partnerName: string;
  myPhoto?:    string;
  partnerPhoto?: string;
  isCouple:    boolean;
  addTask:     (input: NewTaskInput) => Promise<void>;
  updateTask:  (taskId: string, patch: TaskPatch) => Promise<void>;
  onSaved:     (title: string, assigneeId: string, isNew: boolean) => void;
  colors:      ThemeColors;
  S:           ReturnType<typeof makeStyles>;
}) {
  const insets = useSafeAreaInsets();

  const [title,        setTitle]        = useState("");
  const [category,     setCategory]     = useState<typeof TASK_TYPES[number]["id"]>("household");
  const [dueOpt,       setDueOpt]       = useState<typeof DUE_DATE_OPTIONS[number]>("No Deadline");
  const [customDate,   setCustomDate]   = useState("");
  const [repeat,       setRepeat]       = useState<typeof REPEAT_OPTIONS[number]>("Never");
  const [assignee,     setAssignee]     = useState(myId);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving,       setSaving]       = useState(false);
  const [error,        setError]        = useState<string | null>(null);

  // Task Name focus drives an Apple Notes/Reminders-style expand: while
  // typing, the sheet grows to fill the screen and every other control
  // (Assign To, Category, Due Date, Repeat, Save) disappears so the keyboard
  // never covers them. New tasks autoFocus immediately, so they start
  // expanded; editing an existing task starts collapsed (full form visible)
  // until the user taps back into the name field.
  const [nameFocused, setNameFocused] = useState(!editingTask);
  const titleInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!visible) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setCategory((editingTask.taskType as any) ?? "household");
      setDueOpt(inferDueOption(editingTask.dueDate));
      setCustomDate(editingTask.dueDate ?? "");
      setRepeat((editingTask.recurringSchedule as any) ?? "Never");
      setAssignee(editingTask.assignedToUserId);
    } else {
      setTitle(""); setCategory("household"); setDueOpt("No Deadline");
      setCustomDate(""); setRepeat("Never"); setAssignee(myId);
    }
    setSaving(false);
    setError(null);
    setNameFocused(!editingTask);
  }, [visible, editingTask, myId]);

  // Safety net for interactive keyboard dismissal (e.g. swipe-down-to-dismiss
  // on iOS) which hides the keyboard without necessarily blurring the input —
  // collapse the sheet back whenever the keyboard actually goes away.
  useEffect(() => {
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setNameFocused(false);
    });
    return () => hideSub.remove();
  }, []);

  const collapseNow = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setNameFocused(false);
  };
  const expandNow = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setNameFocused(true);
  };

  const handleSave = async () => {
    // Block empty / whitespace-only titles and repeated taps while saving.
    if (!title.trim() || saving) return;
    setSaving(true);
    setError(null);
    const resolvedDue = dueOpt === "Choose Date" ? (customDate || null) : resolveDate(dueOpt);
    const recurring   = repeat === "Never" ? null : repeat;
    const assigneeName = assignee === "both" ? "Anyone" : assignee === myId ? myName : partnerName;

    try {
      if (editingTask) {
        await updateTask(editingTask.id, {
          title: title.trim(), taskType: category, dueDate: resolvedDue,
          recurringSchedule: recurring, assignedToUserId: assignee, assignedToName: assigneeName,
        });
      } else {
        await addTask({
          title: title.trim(), assignedToUserId: assignee, assignedToName: assigneeName,
          taskType: category, dueDate: resolvedDue, recurringSchedule: recurring,
        });
      }
      // Success ONLY: notify + close. The form clears on the next open. Firestore
      // (via the existing addTask/updateTask) is the single source — no optimistic
      // local insert here, so the listener never yields a duplicate.
      onSaved(title.trim(), assignee, !editingTask);
      onClose();
    } catch {
      // Keep the sheet open, preserve the entered title/selections, surface a
      // calm non-technical message, and re-enable the button (finally).
      setError(editingTask
        ? "We couldn't update this task. Please try again."
        : "We couldn't add this task. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={S.sheetOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Pressable
          style={nameFocused ? { height: insets.top + 20 } : { flex: 1 }}
          onPress={onClose}
        />
        <View style={[
          S.taskSheetContainer,
          { paddingBottom: insets.bottom + 24 },
          nameFocused && { flex: 1 },
        ]}>
          <View style={S.sheetHandle} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <Text style={S.formTitle}>{editingTask ? "Edit Task" : "Add Task"}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={nameFocused ? { flex: 1 } : { maxHeight: "80%" }}
          >
            <View style={{ gap: 20, paddingTop: nameFocused ? 28 : 8, paddingBottom: 8 }}>
              <View>
                <Text style={S.fieldLabel}>{"Task name"}</Text>
                <TextInput
                  ref={titleInputRef}
                  style={S.input}
                  placeholder="What needs to get done?"
                  placeholderTextColor={colors.mutedForeground}
                  value={title}
                  onChangeText={(t) => { setTitle(t); if (error) setError(null); }}
                  autoFocus={!editingTask}
                  maxLength={80}
                  onFocus={expandNow}
                  onBlur={collapseNow}
                  returnKeyType="done"
                  onSubmitEditing={() => titleInputRef.current?.blur()}
                  accessibilityLabel="Task name"
                />
                {nameFocused && (
                  <Text style={S.fieldHelper}>{"Give your task a name"}</Text>
                )}
              </View>

              {!nameFocused && isCouple && (
                <View>
                  <Text style={S.fieldLabel}>{"Assign to"}</Text>
                  <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
                    {[
                      { value: myId,      label: myName,      color: colors.secondary, photo: myPhoto,      shared: false },
                      { value: partnerId, label: partnerName, color: colors.primary,   photo: partnerPhoto, shared: false },
                      { value: "both",    label: "Anyone",    color: colors.purple,    photo: undefined,    shared: true  },
                    ].map(opt => {
                      const selected = assignee === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          style={[S.assignBtn, selected && { borderColor: opt.color, backgroundColor: opt.color + "10" }]}
                          onPress={() => setAssignee(opt.value)}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Assign to ${opt.label}`}
                        >
                          {opt.photo ? (
                            <Image source={{ uri: opt.photo }} style={S.assignAvatar} accessibilityElementsHidden importantForAccessibility="no" />
                          ) : opt.shared ? (
                            <Ionicons name="people-outline" size={16} color={selected ? opt.color : colors.mutedForeground} />
                          ) : (
                            <Avatar name={opt.label} color={opt.color} size={20} />
                          )}
                          <Text style={[S.assignBtnText, selected && { color: opt.color }]} numberOfLines={1}>{opt.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {!nameFocused && (
                <View>
                  <Text style={S.fieldLabel}>{"Category"}</Text>
                  <View style={S.chipRow}>
                    {TASK_TYPES.map(t => (
                      <Pressable
                        key={t.id}
                        style={[S.chip, category === t.id && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]}
                        onPress={() => setCategory(t.id)}
                      >
                        <Ionicons name={t.icon} size={14} color={category === t.id ? colors.primary : colors.mutedForeground} />
                        <Text style={[S.chipText, category === t.id && { color: colors.primary }]}>{t.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              {!nameFocused && (
                <View>
                  <Text style={S.fieldLabel}>{"Due Date"}</Text>
                  <View style={S.chipRow}>
                    {DUE_DATE_OPTIONS.map(d => (
                      <Pressable
                        key={d}
                        style={[S.chip, dueOpt === d && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]}
                        onPress={() => setDueOpt(d)}
                      >
                        <Text style={[S.chipText, dueOpt === d && { color: colors.primary }]}>{d}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {dueOpt === "Choose Date" && (
                    <Pressable
                      style={[S.input, { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 }]}
                      onPress={() => setShowDatePicker(true)}
                    >
                      <Ionicons name="calendar-outline" size={16} color={customDate ? colors.foreground : colors.mutedForeground} />
                      <Text style={{ flex: 1, fontSize: 15, color: customDate ? colors.foreground : colors.mutedForeground }}>
                        {customDate ? fmtDateShort(customDate) : "Tap to pick a date"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              )}

              {!nameFocused && (
                <View>
                  <Text style={S.fieldLabel}>{"Repeat"}</Text>
                  <View style={S.chipRow}>
                    {REPEAT_OPTIONS.map(f => (
                      <Pressable
                        key={f}
                        style={[S.chip, repeat === f && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]}
                        onPress={() => setRepeat(f)}
                      >
                        <Text style={[S.chipText, repeat === f && { color: colors.primary }]}>{f}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>
          </ScrollView>

          {!nameFocused && !!error && (
            <View style={S.formErrorRow} accessibilityLiveRegion="polite">
              <Ionicons name="alert-circle-outline" size={16} color={colors.foreground} />
              <Text style={[S.formErrorText, { color: colors.foreground }]}>{error}</Text>
            </View>
          )}

          {!nameFocused && (
            <Pressable
              style={[S.confirmBtn, { marginTop: 16 }, !title.trim() && { opacity: 0.4 }]}
              onPress={handleSave}
              disabled={!title.trim() || saving}
              accessibilityRole="button"
              accessibilityState={{ disabled: !title.trim() || saving, busy: saving }}
              accessibilityLabel={editingTask ? "Save Task" : "Add Task"}
            >
              <LinearGradient colors={[colors.primary, colors.accent]} style={S.confirmGrad}>
                {saving ? <ActivityIndicator color="#fff" size="small" /> : (
                  <Text style={S.confirmBtnText}>{editingTask ? "Save Task" : "Add Task"}</Text>
                )}
              </LinearGradient>
            </Pressable>
          )}

          <CalendarPickerModal
            visible={showDatePicker}
            onClose={() => setShowDatePicker(false)}
            onSave={({ startDate }) => { if (startDate) { setCustomDate(startDate); setShowDatePicker(false); } }}
            title="Choose Date"
            colors={colors}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── PersonSection ─────────────────────────────────────────────────────────────
// One task section per paired user. The header carries the person's real profile
// name + photo (falling back to the existing initials Avatar when there's no
// photo), so the repeated per-card "Assigned to" line is no longer needed.
// Uncompleted tasks render first, completed at the bottom; an empty section
// shows a simple message. All colors come from theme tokens.

function PersonSection({
  name, photo, color, tasks, canAct, onToggle, onEdit, onDelete, colors, S, hidePhoto = false,
}: {
  name: string; photo?: string; color: string; tasks: Task[];
  canAct: (t: Task) => boolean;
  onToggle: (t: Task) => void; onEdit: (t: Task) => void; onDelete: (t: Task) => void;
  colors: ThemeColors; S: ReturnType<typeof makeStyles>;
  // When true (the CURRENT user's own section), show the name only — no profile
  // photo/avatar — so the partner's section is the one visually anchored by a face.
  hidePhoto?: boolean;
}) {
  const ordered = useMemo(
    () => [...tasks.filter(t => !t.completed), ...tasks.filter(t => t.completed)],
    [tasks],
  );

  // Per-user progress from this person's OWN assigned tasks only. Recomputed on
  // every `tasks` change, so it updates immediately on complete/reopen and stays
  // in sync across both devices (tasks come from the shared Firestore listener).
  const { total, completed, pct } = useMemo(() => {
    const t = tasks.length;
    const c = tasks.filter(x => x.completed).length;
    return { total: t, completed: c, pct: t === 0 ? 0 : Math.round((c / t) * 100) }; // guard ÷0 / NaN
  }, [tasks]);

  return (
    // ONE card per person: header on top, then this person's tasks as compact rows
    // (each TaskCard renders as a flat row with a hairline top divider). overflow
    // hidden so the rounded corners clip the rows and their swipe actions.
    <View style={S.personCard}>
      {/* Compact per-user header (photo / name / count / percentage / bar). */}
      <View style={S.personHeader}>
        <View style={S.personHeaderTop}>
          {!hidePhoto && (
            photo ? (
              <Image
                source={{ uri: photo }}
                style={S.personPhoto}
                accessible
                accessibilityLabel={`${name} profile photo`}
              />
            ) : (
              <Avatar name={name} color={color} size={34} />
            )
          )}
          <Text style={S.personName} numberOfLines={1}>{name}</Text>
        </View>

        <View style={S.personProgressRow}>
          <Text style={S.personProgressText} numberOfLines={1}>
            {`${completed} of ${total} completed`}
          </Text>
          <Text style={S.personProgressPct}>{`${pct}%`}</Text>
        </View>

        <View
          style={S.personProgressTrack}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`${name}: ${completed} of ${total} tasks completed, ${pct} percent`}
        >
          <LinearGradient
            colors={[colors.primary, colors.accent]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={[S.personProgressFill, { width: `${pct}%` as any }]}
          />
        </View>
      </View>

      {ordered.length === 0 ? (
        <Text style={S.personEmpty}>{"No tasks assigned yet."}</Text>
      ) : (
        ordered.map(t => (
          <TaskCard
            key={t.id}
            task={t}
            canAct={canAct(t)}
            onToggle={() => onToggle(t)}
            onEdit={() => onEdit(t)}
            onSwipeDelete={() => onDelete(t)}
            colors={colors}
            S={S}
            variant="row"
          />
        ))
      )}
    </View>
  );
}

// ── WorkloadScreen ─────────────────────────────────────────────────────────────

export default function WorkloadScreen() {
  const insets                  = useSafeAreaInsets();
  const { user, partner, mode } = useUser();
  const { colors }              = useTheme();
  const S                       = useMemo(() => makeStyles(colors), [colors]);
  const {
    tasks: allTasks, loading,
    addTask, toggleTask, updateTask, requestDelete, undoDelete,
    deleteAllTasks, deleteCompletedTasks, archiveCompletedTasks,
  } = useWorkload();

  // Overflow menu + sort state.
  const [menuOpen, setMenuOpen] = useState(false);
  const [sortMode, setSortMode] = useState<"smart" | "az">("smart");

  // Archived tasks are filed away — hidden from the board (kept in Firestore).
  // Sort mode reorders within the pending/completed groups the sections keep.
  const tasks = useMemo(() => {
    const visible = allTasks.filter(t => !t.archived);
    if (sortMode === "az") {
      return [...visible].sort((a, b) => a.title.localeCompare(b.title));
    }
    return visible;
  }, [allTasks, sortMode]);

  const isCouple  = mode === "paired";
  const router    = useRouter();
  const { from }  = useLocalSearchParams<{ from?: string }>();
  const myId      = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";
  const myName    = user?.name          ?? "Me";
  const partnerName = partner?.name     ?? "Partner";
  const myPhoto      = user?.profilePicture;
  const partnerPhoto = partner?.profilePicture;

  const myColor      = colors.primary;
  const partnerColor = colors.purple;

  // Sorted task list: pending first, completed last (solo view / fallback).
  const sortedTasks = useMemo(() => {
    const pending = tasks.filter(t => !t.completed);
    const done    = tasks.filter(t => t.completed);
    return [...pending, ...done];
  }, [tasks]);

  // Per-person groupings (couple view), by the existing assignedToUserId. Tasks
  // assigned to "both" (Anyone) belong to either partner, so they appear in each
  // person's section; anything not explicitly the partner's falls to the current
  // user so no task is ever hidden. PersonSection handles pending-first ordering.
  const myTasks = useMemo(
    () => tasks.filter(t => t.assignedToUserId !== partnerId),
    [tasks, partnerId],
  );
  const partnerTasks = useMemo(
    () => tasks.filter(t => t.assignedToUserId === partnerId || t.assignedToUserId === "both"),
    [tasks, partnerId],
  );

  // Household summary — the SAME deduped task set that drives the user sections.
  // The sections' myTasks ∪ partnerTasks == `tasks`, and shared ("both") tasks
  // appear in both sections, so counting `tasks` directly gives the correct
  // household totals with nothing counted twice. `tasks` already excludes
  // deleted tasks, and updates on add / complete / reopen / delete / reassign.
  const { householdCompleted, householdTotal } = useMemo(() => ({
    householdCompleted: tasks.filter(t => t.completed).length,
    householdTotal:     tasks.length,
  }), [tasks]);

  // Weekly Contribution — completed-task counts credited to whoever actually
  // completed the task (not who it was assigned to), so a shared/"Anyone"
  // task correctly counts toward the partner who did it.
  const { myWeeklyCount, partnerWeeklyCount } = useMemo(() => {
    const weekStart = getWeekStart();
    const inWeek = (t: Task) => t.completed && (t.completedAt ?? "") >= weekStart;
    return {
      myWeeklyCount:      tasks.filter(t => inWeek(t) && t.completedByUserId === myId).length,
      partnerWeeklyCount: tasks.filter(t => inWeek(t) && t.completedByUserId === partnerId).length,
    };
  }, [tasks, myId, partnerId]);

  // Display label for the current week, from the same getWeekStart() the counts use.
  const weekRange = useMemo(() => formatWeekRange(getWeekStart()), []);

  // ── Add/Edit Task sheet ───────────────────────────────────────────────────────
  const [showTaskSheet, setShowTaskSheet] = useState(false);
  const [editingTask,   setEditingTask]   = useState<Task | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Task | null>(null);
  const [showChoreLibrary, setShowChoreLibrary] = useState(false);

  // Lightweight instant confirmation toast (save/quick actions), matches the
  // existing snackbar's visual style.
  const [toast, setToast] = useState<string | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(toastAnim, { toValue: toast ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [toast]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  // Snackbar (delete undo)
  const [snackbar, setSnackbar] = useState<{ taskId: string } | null>(null);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: snackbar ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [snackbar]);
  useEffect(() => {
    if (!snackbar) return;
    const t = setTimeout(() => setSnackbar(null), 5000);
    return () => clearTimeout(t);
  }, [snackbar?.taskId]);

  const canAct = (task: Task) =>
    task.createdByUserId === myId || task.assignedToUserId === myId || task.assignedToUserId === "both";

  const openAddTask = () => { setEditingTask(null); setShowTaskSheet(true); };
  const openEdit    = (task: Task) => { setEditingTask(task); setShowTaskSheet(true); };

  const handleTaskSaved = (title: string, assigneeId: string, isNew: boolean) => {
    tryHaptic("success");
    setToast(`"${title}" ${isNew ? "added" : "updated"}`);
    if (isNew && assigneeId === partnerId && partner?.inviteCode && user?.name) {
      sendTaskAssignedPush(partner.inviteCode, user.name, title);
    }
  };

  const confirmAndDelete = (task: Task) => setConfirmDelete(task);

  const executeDelete = async () => {
    if (!confirmDelete) return;
    const taskId = confirmDelete.id;
    setConfirmDelete(null);
    await requestDelete(confirmDelete);
    setSnackbar({ taskId });
  };

  // ── Overflow menu actions ──────────────────────────────────────────────────────
  const hasCompleted = useMemo(() => allTasks.some(t => t.completed && !t.archived), [allTasks]);
  const hasAny       = allTasks.length > 0;

  const onSortTasks = () => {
    const next = sortMode === "smart" ? "az" : "smart";
    setSortMode(next);
    setMenuOpen(false);
    setToast(next === "az" ? "Sorted A–Z" : "Sorted: Smart");
  };
  const onArchiveCompleted = async () => {
    setMenuOpen(false);
    if (!hasCompleted) { setToast("No completed tasks to archive"); return; }
    await archiveCompletedTasks();
    tryHaptic("success");
    setToast("Completed tasks archived.");
  };
  const onDeleteCompleted = async () => {
    setMenuOpen(false);
    if (!hasCompleted) { setToast("No completed tasks to delete"); return; }
    await deleteCompletedTasks();
    tryHaptic("success");
    setToast("Completed tasks deleted.");
  };
  const onDeleteAll = () => {
    setMenuOpen(false);
    if (!hasAny) { setToast("No tasks to delete"); return; }
    // Destructive confirmation — native dialog (red "Delete All" on iOS).
    Alert.alert(
      "Delete all tasks?",
      "This will permanently remove every shared task for both partners. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete All",
          style: "destructive",
          onPress: async () => {
            await deleteAllTasks();   // both partners refresh via the shared listener
            tryHaptic("success");
            setToast("All tasks deleted.");
          },
        },
      ],
    );
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + NAV_CLEARANCE }}
      >
        {/* Header */}
        <View style={[S.header, { paddingTop: insets.top + 16 }]}>
          {from === "us" ? (
            <Pressable onPress={() => router.navigate("/us" as any)} hitSlop={12} style={S.headerBackBtn}>
              <Ionicons name="arrow-back" size={22} color={colors.foreground} />
            </Pressable>
          ) : null}
          <View style={{ alignItems: "center" }}>
            <Text style={S.title}>{isCouple ? "Shared Workload" : "My Workload"}</Text>
            {isCouple && user?.name && partner?.name && (
              <Text style={S.headerCoupleNames}>{user.name} {"& "}{partner.name}</Text>
            )}
          </View>
          {/* Overflow menu moved OFF the nav bar → a floating "More" button pinned
              above the tab bar (bottom-right thumb zone). See <MoreFab> below. */}
        </View>

        <View style={S.content}>
          {loading ? (
            <View style={{ alignItems: "center", paddingVertical: 60 }}>
              <ActivityIndicator color={colors.primary} size="large" />
            </View>
          ) : (
            <>
              {/* Household summary — always visible, including the 0-of-0 empty state. */}
              <TodayProgressCard completed={householdCompleted} total={householdTotal} colors={colors} />

              {/* Primary Add Task action (Option A) — below Today's Progress and
                  above the user sections. One clear primary; never overlays task
                  cards, swipe actions, or the tab bar. */}
              <Pressable
                onPress={openAddTask}
                style={({ pressed }) => [S.addTaskRow, pressed && { backgroundColor: colors.primary + "0C" }]}
                accessibilityRole="button"
                accessibilityLabel="Add Task"
              >
                <View style={S.addTaskIcon}>
                  <Ionicons name="add" size={20} color={colors.primary} />
                </View>
                <Text style={S.addTaskLabel}>{"Add Task"}</Text>
                {/* Subtle chevron — the row opens the existing Add Task modal. */}
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              </Pressable>

              {tasks.length === 0 ? (
                <View style={S.emptyState}>
                  <Image source={EMPTY_ILLUSTRATION} style={S.emptyIllustration} resizeMode="contain" />
                  <Text style={S.emptyTitle}>{"No shared tasks yet"}</Text>
                  <Text style={S.emptyBody}>{"Create your first task to start sharing responsibilities together."}</Text>
                </View>
              ) : (
                <>
              {/* Today's Tasks — one section per paired user (couple view), or a
                  single flat list when solo. */}
              {isCouple ? (
                <>
                  <PersonSection
                    name={myName}
                    photo={myPhoto}
                    color={myColor}
                    tasks={myTasks}
                    canAct={canAct}
                    onToggle={toggleTask}
                    onEdit={openEdit}
                    onDelete={confirmAndDelete}
                    colors={colors}
                    S={S}
                    hidePhoto   /* current user's own section — name only, no photo */
                  />
                  <PersonSection
                    name={partnerName}
                    photo={partnerPhoto}
                    color={partnerColor}
                    tasks={partnerTasks}
                    canAct={canAct}
                    onToggle={toggleTask}
                    onEdit={openEdit}
                    onDelete={confirmAndDelete}
                    colors={colors}
                    S={S}
                  />
                </>
              ) : (
                <View style={{ gap: 12 }}>
                  <Text style={S.sectionLabel}>{"Today's Tasks"}</Text>
                  {sortedTasks.map(t => (
                    <TaskCard
                      key={t.id}
                      task={t}
                      canAct={canAct(t)}
                      onToggle={() => toggleTask(t)}
                      onEdit={() => openEdit(t)}
                      onSwipeDelete={() => confirmAndDelete(t)}
                      colors={colors}
                      S={S}
                    />
                  ))}
                </View>
              )}

              {/* Weekly Contribution — coupled only */}
              {isCouple && (
                <WeeklyContributionCard
                  myName={myName}
                  partnerName={partnerName}
                  myPhoto={myPhoto}
                  partnerPhoto={partnerPhoto}
                  myCount={myWeeklyCount}
                  partnerCount={partnerWeeklyCount}
                  myColor={myColor}
                  partnerColor={partnerColor}
                  weekRange={weekRange}
                  colors={colors}
                />
              )}

                </>
              )}

              {/* Household Chore Library — the final section of the page (below
                  Weekly Contribution). Same handler / sheet — behavior unchanged. */}
              <Pressable
                onPress={() => setShowChoreLibrary(true)}
                style={S.libraryBtn}
                accessibilityRole="button"
                accessibilityLabel="Open Household Chore Library"
              >
                <Ionicons name="albums-outline" size={17} color={colors.primary} />
                <Text style={[S.libraryBtnText, { color: colors.primary }]}>{"Household Chore Library"}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>

      {/* ── Floating "More" button ────────────────────────────────────────────────
          Pinned to the bottom-right thumb zone, directly above the floating tab
          bar (positioned from the shared nav geometry, so it clears the capsule on
          every iPhone size). Stays put while the list scrolls, and opens the exact
          same overflow menu the top-right three-dot used to. Secondary styling
          (card surface, not coral) so it never competes with the pink Add Task
          primary; 52pt target exceeds Apple's 44pt minimum for one-handed reach. */}
      <Pressable
        onPress={() => setMenuOpen(true)}
        style={[
          S.moreFab,
          { bottom: insets.bottom + NAV_BOTTOM_GAP + NAV_HEIGHT + 12, backgroundColor: colors.card, borderColor: colors.border + "80" },
        ]}
        accessibilityRole="button"
        accessibilityLabel="More options"
        hitSlop={8}
      >
        <Ionicons name="ellipsis-horizontal" size={22} color={colors.foreground} />
      </Pressable>

      {/* ── Overflow menu ─────────────────────────────────────────────────────── */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={S.menuBackdrop} onPress={() => setMenuOpen(false)}>
          <View style={[S.menuCard, { bottom: insets.bottom + NAV_BOTTOM_GAP + NAV_HEIGHT + 74, backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
            <Pressable style={S.menuRow} onPress={onSortTasks} accessibilityRole="button">
              <Ionicons name="swap-vertical-outline" size={18} color={colors.foreground} />
              <Text style={[S.menuLabel, { color: colors.foreground }]}>Sort Tasks</Text>
            </Pressable>
            <Pressable style={S.menuRow} onPress={onArchiveCompleted} accessibilityRole="button">
              <Ionicons name="archive-outline" size={18} color={colors.foreground} />
              <Text style={[S.menuLabel, { color: colors.foreground }]}>Archive Completed</Text>
            </Pressable>
            <View style={[S.menuDivider, { backgroundColor: colors.border + "50" }]} />
            <Pressable style={S.menuRow} onPress={onDeleteCompleted} accessibilityRole="button">
              <Ionicons name="trash-outline" size={18} color="#EF4444" />
              <Text style={[S.menuLabel, { color: "#EF4444" }]}>Delete Completed Tasks</Text>
            </Pressable>
            <Pressable style={S.menuRow} onPress={onDeleteAll} accessibilityRole="button">
              <Ionicons name="trash-outline" size={18} color="#EF4444" />
              <Text style={[S.menuLabel, { color: "#EF4444" }]}>Delete All Tasks</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* ── Delete Confirm ────────────────────────────────────────────────────── */}
      <Modal visible={!!confirmDelete} animationType="fade" transparent onRequestClose={() => setConfirmDelete(null)}>
        <View style={S.alertOverlay}>
          <View style={S.alertCard}>
            <View style={S.alertIcon}><Ionicons name="trash-outline" size={26} color="#EF4444" /></View>
            <Text style={S.alertTitle}>{"Delete task?"}</Text>
            <Text style={S.alertBody}>{"This task will be permanently removed."}</Text>
            <View style={S.alertBtns}>
              <Pressable style={S.cancelBtn} onPress={() => setConfirmDelete(null)}>
                <Text style={S.cancelBtnText}>{"Cancel"}</Text>
              </Pressable>
              <Pressable style={S.deleteBtn} onPress={executeDelete}>
                <Text style={S.deleteBtnText}>{"Delete"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Add / Edit Task sheet ─────────────────────────────────────────────── */}
      <TaskSheet
        visible={showTaskSheet}
        onClose={() => setShowTaskSheet(false)}
        editingTask={editingTask}
        myId={myId}
        partnerId={partnerId}
        myName={myName}
        partnerName={partnerName}
        myPhoto={myPhoto}
        partnerPhoto={partnerPhoto}
        isCouple={isCouple}
        addTask={addTask}
        updateTask={updateTask}
        onSaved={handleTaskSaved}
        colors={colors}
        S={S}
      />

      {/* ── Household Chore Library ────────────────────────────────────────────── */}
      <ChoreLibrarySheet
        visible={showChoreLibrary}
        colors={colors}
        onClose={() => setShowChoreLibrary(false)}
      />

      {/* ── Snackbar ──────────────────────────────────────────────────────────── */}
      <Animated.View
        pointerEvents={snackbar ? "auto" : "none"}
        style={[
          S.snackbar,
          // Floats just above the "More" FAB so its right-edge "Undo" is never
          // covered by the button (FAB bottom + FAB height + gap).
          { bottom: insets.bottom + NAV_BOTTOM_GAP + NAV_HEIGHT + 76 },
          { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
        ]}
      >
        <Text style={S.snackText}>{"Task deleted"}</Text>
        <Pressable hitSlop={8} onPress={async () => { if (snackbar) { setSnackbar(null); await undoDelete(snackbar.taskId); } }}>
          <Text style={S.snackUndo}>{"Undo"}</Text>
        </Pressable>
      </Animated.View>

      {/* ── Save toast ────────────────────────────────────────────────────────── */}
      <Animated.View
        pointerEvents="none"
        style={[
          S.toast,
          // Matches the snackbar — clears the "More" FAB so neither overlaps it.
          { bottom: insets.bottom + NAV_BOTTOM_GAP + NAV_HEIGHT + 76 },
          { opacity: toastAnim, transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
        ]}
      >
        <Ionicons name="checkmark-circle" size={16} color="#22C55E" />
        <Text style={S.toastText}>{toast}</Text>
      </Animated.View>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  header:            { paddingHorizontal: 20, paddingBottom: 14, alignItems: "center" },
  headerBackBtn:     { position: "absolute", left: 20, top: 0, width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  // Floating "More" button — circular secondary FAB in the bottom-right thumb
  // zone. 52pt (> Apple's 44pt min); `bottom` is set inline from the shared nav
  // geometry so it always clears the tab bar. Theme-driven surface + border +
  // soft shadow read as a floating, secondary control in both Light and Dark.
  moreFab:           { position: "absolute", right: 20, width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.16, shadowRadius: 14, elevation: 8 },
  // Overflow menu (anchored top-right under the three-dot button)
  menuBackdrop:      { flex: 1, backgroundColor: "rgba(0,0,0,0.14)" },
  menuCard:          { position: "absolute", right: 14, minWidth: 232, borderRadius: 16, borderWidth: 1, paddingVertical: 6, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 10 },
  menuRow:           { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13, paddingHorizontal: 16 },
  menuLabel:         { fontSize: 15, fontWeight: "600" },
  menuDivider:       { height: 1, marginVertical: 5, marginHorizontal: 12 },
  title:             { fontSize: 27, fontWeight: "800", color: c.foreground, textAlign: "center", letterSpacing: -0.5 },
  headerCoupleNames: { fontSize: 16, color: c.primary, fontWeight: "800", marginTop: 4 },
  content:           { paddingHorizontal: 16, gap: 14 },

  sectionLabel: { fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: c.mutedForeground },

  // ONE parent card per person: header + this person's task rows live inside it.
  // overflow hidden so the rounded corners clip the rows + their swipe actions.
  personCard:          { backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.border + "25", overflow: "hidden" },
  // Header block INSIDE the person card (no separate background of its own).
  // Horizontal padding matches the task rows (16) so the left edge lines up.
  // Compacted for Phase 4 (paddingVertical 14→12, gap 10→8).
  personHeader:        { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  // Per-person header inner rows (profile + name + progress). Theme tokens only.
  personHeaderTop:     { flexDirection: "row", alignItems: "center", gap: 12 },
  personPhoto:         { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  personName:          { flex: 1, fontSize: 17, fontWeight: "800", color: c.foreground, letterSpacing: -0.2 },
  personProgressRow:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  personProgressText:  { flex: 1, fontSize: 13, fontWeight: "600", color: c.mutedForeground },
  personProgressPct:   { fontSize: 13, fontWeight: "800", color: c.foreground },
  personProgressTrack: { height: 8, backgroundColor: c.border + "35", borderRadius: 4, overflow: "hidden" },
  personProgressFill:  { height: "100%", borderRadius: 4 },
  // Empty state sits inside the person card as its own row (aligned padding + a
  // hairline divider under the header), instead of floating flush-left.
  personEmpty:         { fontSize: 14, fontWeight: "600", color: c.mutedForeground, paddingVertical: 16, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: c.border + "22" },

  // Primary CTA
  // Compact Add Task row — card surface (not a heavy solid-pink block), pink
  // accent on the + and label, subtle chevron, rounded to match the cards.
  addTaskRow:   { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.border + "25", paddingVertical: 10, paddingHorizontal: 16 },
  addTaskIcon:  { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: c.primary + "16" },
  addTaskLabel: { flex: 1, fontSize: 15.5, fontWeight: "800", color: c.primary, letterSpacing: -0.2 },
  libraryBtn:     { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.border + "40", borderRadius: 14, paddingVertical: 13, paddingHorizontal: 16 },
  libraryBtnText: { flex: 1, fontSize: 14.5, fontWeight: "700" },

  // Task card — compact horizontal layout: [checkbox] [info] [repeat badge]
  taskCard:     { backgroundColor: c.card, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 16, borderWidth: 1, borderColor: c.border + "25", shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  // Flat compact ROW variant (inside a person card): no rounding/border/shadow —
  // just padding, a solid bg (so swipe reveal is hidden until dragged), and a
  // hairline top divider that separates it from the header / the row above.
  taskItemRow:  { backgroundColor: c.card, paddingVertical: 10, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: c.border + "22" },
  taskItemRowPressed: { backgroundColor: c.primary + "0C" },   // subtle tap feedback
  taskCardDone: { opacity: 0.6 },
  taskRow:      { flexDirection: "row", alignItems: "center", gap: 12 },
  checkHit:     { width: 40, height: 40, alignItems: "center", justifyContent: "center", marginLeft: -6, marginVertical: -4 },
  checkFilled:  { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  checkEmpty:   { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: c.border },
  taskCenter:   { flex: 1, gap: 6 },
  taskCardTitle:{ fontSize: 14, fontWeight: "600", color: c.foreground, letterSpacing: -0.2, lineHeight: 20 },
  taskMetaRow:  { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  taskCardMeta: { fontSize: 12.5, fontWeight: "600", color: c.mutedForeground },
  taskStrike:   { textDecorationLine: "line-through", color: c.mutedForeground },
  recurringBadge:     { backgroundColor: c.primary + "14", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  recurringBadgeText: { fontSize: 10, fontWeight: "800", color: c.primary, textTransform: "uppercase", letterSpacing: 0.4 },

  // Swipe actions
  swipeDelete:{ backgroundColor: "#EF4444", alignItems: "center", justifyContent: "center", paddingHorizontal: 18, gap: 3 },
  swipeDone:  { backgroundColor: "#22C55E", alignItems: "center", justifyContent: "center", paddingHorizontal: 18, gap: 3 },
  swipeLabel: { fontSize: 10, fontWeight: "700", color: "#fff" },

  // Empty state — no divider/border here by design: the button, illustration,
  // and copy should read as one continuous block, separated only by
  // whitespace (content's own 24px gap + this 12px marginTop ≈ 36px total).
  emptyState:        { alignItems: "center", paddingTop: 0, paddingBottom: 24, gap: 10 },
  emptyIllustration:  { width: SCREEN_W - 32, height: (SCREEN_W - 32) / EMPTY_ILLUSTRATION_RATIO, marginTop: 12, marginBottom: 8 },
  emptyTitle:    { fontSize: 21, fontWeight: "800", color: c.foreground, textAlign: "center", letterSpacing: -0.4 },
  emptyBody:     { fontSize: 14.5, color: c.mutedForeground, textAlign: "center", lineHeight: 21, paddingHorizontal: 20 },

  // Bottom sheet
  sheetOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  sheetHandle:  { width: 36, height: 4, borderRadius: 2, backgroundColor: c.border, alignSelf: "center", marginBottom: 10 },
  taskSheetContainer: { backgroundColor: c.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 14 },

  // Alert
  alertOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  alertCard:    { marginHorizontal: 32, backgroundColor: c.card, borderRadius: 22, padding: 28, gap: 8, alignItems: "center", width: "85%", shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 24, elevation: 12 },
  alertIcon:    { width: 56, height: 56, borderRadius: 28, backgroundColor: "#EF444412", alignItems: "center", justifyContent: "center", marginBottom: 4 },
  alertTitle:   { fontSize: 18, fontWeight: "800", color: c.foreground },
  alertBody:    { fontSize: 13, color: c.mutedForeground, textAlign: "center", lineHeight: 19 },
  alertBtns:    { flexDirection: "row", gap: 12, marginTop: 8, width: "100%" },
  cancelBtn:    { flex: 1, padding: 15, borderRadius: 12, backgroundColor: c.surface, alignItems: "center", borderWidth: 1, borderColor: c.border + "50" },
  cancelBtnText:{ fontSize: 14, fontWeight: "700", color: c.foreground },
  deleteBtn:    { flex: 1, padding: 15, borderRadius: 12, backgroundColor: "#EF4444", alignItems: "center" },
  deleteBtnText:{ fontSize: 14, fontWeight: "700", color: "#fff" },

  // Form
  formTitle:  { fontSize: 20, fontWeight: "800", color: c.foreground },
  fieldLabel: { fontSize: 11, fontWeight: "700", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 },
  fieldHelper: { fontSize: 13, fontWeight: "500", color: c.mutedForeground, marginTop: 10, textAlign: "center" },
  input:      { backgroundColor: c.card, borderRadius: 12, padding: 14, fontSize: 15, color: c.foreground, borderWidth: 1, borderColor: c.border + "60" },
  assignBtn:  { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 12, borderWidth: 1.5, borderColor: c.border },
  assignBtnText: { flexShrink: 1, fontSize: 12, fontWeight: "700", color: c.mutedForeground },
  assignAvatar: { width: 20, height: 20, borderRadius: 10, backgroundColor: c.surface },
  formErrorRow:  { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, paddingHorizontal: 4 },
  formErrorText: { flex: 1, fontSize: 13.5, fontWeight: "600" },
  confirmBtn: { borderRadius: 12, overflow: "hidden" },
  confirmGrad:{ padding: 16, alignItems: "center" },
  confirmBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
  chipRow:  { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip:     { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1.5, borderColor: c.border + "50", backgroundColor: c.card },
  chipText: { fontSize: 13, fontWeight: "700", color: c.foreground },

  // Snackbar
  snackbar: { position: "absolute", left: 20, right: 20, flexDirection: "row", alignItems: "center", backgroundColor: "#1E293B", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 10, elevation: 8 },
  snackText:{ flex: 1, fontSize: 14, fontWeight: "600", color: "#F8FAFC" },
  snackUndo:{ fontSize: 14, fontWeight: "800", color: "#60A5FA", paddingLeft: 16 },

  // Save toast
  toast: {
    position: "absolute", left: 20, right: 20, flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "#1E293B", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14,
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 10, elevation: 8,
  },
  toastText: { fontSize: 14, fontWeight: "600", color: "#F8FAFC" },
});
