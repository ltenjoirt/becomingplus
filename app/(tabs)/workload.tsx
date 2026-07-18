import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal,
  TextInput, KeyboardAvoidingView, Platform, ActivityIndicator,
  Animated, LayoutAnimation, UIManager, Image, Dimensions, Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
// The first thing users see below the Add Task button — a rolling "today"
// view: every currently-open task, plus anything completed today (tasks
// completed on a prior day drop out automatically once the date rolls over).

function TodayProgressCard({ completed, total, colors }: { completed: number; total: number; colors: ThemeColors }) {
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
  const remaining = total - completed;
  const message =
    total === 0        ? "Add a task to get started."
    : remaining === 0   ? "Great teamwork today."
    : remaining === 1   ? "Only 1 task left."
    : `Only ${remaining} tasks left.`;

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 22, padding: 20, gap: 14, borderWidth: 1, borderColor: colors.border + "30" }}>
      <Text style={{ fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: colors.mutedForeground }}>{"Today's Progress"}</Text>
      <View style={{ gap: 9 }}>
        <View style={{ height: 10, backgroundColor: colors.border + "35", borderRadius: 5, overflow: "hidden" }}>
          <LinearGradient
            colors={[colors.primary, colors.accent]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={{ height: "100%", width: `${pct}%` as any, borderRadius: 5 }}
          />
        </View>
        <Text style={{ fontSize: 14, fontWeight: "700", color: colors.foreground }}>{`${completed} of ${total} tasks completed`}</Text>
      </View>
      <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center" }}>{message}</Text>
    </View>
  );
}

// ── WeeklyContributionCard ────────────────────────────────────────────────────

function WeeklyContributionCard({
  myName, partnerName, myCount, partnerCount, myColor, partnerColor, colors,
}: {
  myName: string; partnerName: string; myCount: number; partnerCount: number;
  myColor: string; partnerColor: string; colors: ThemeColors;
}) {
  const diff = Math.abs(myCount - partnerCount);
  const message =
    diff === 0  ? "Perfect balance this week."
    : diff <= 2 ? `Only ${diff} task${diff === 1 ? "" : "s"} apart.`
    : `${myCount > partnerCount ? myName : partnerName} has taken on more this week.`;

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 22, padding: 20, gap: 16, borderWidth: 1, borderColor: colors.border + "30" }}>
      <Text style={{ fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: colors.mutedForeground }}>{"Weekly Contribution"}</Text>
      <View style={{ gap: 12 }}>
        {[
          { name: myName,      count: myCount,      color: myColor      },
          { name: partnerName, count: partnerCount, color: partnerColor },
        ].map(p => (
          <View key={p.name} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Avatar name={p.name} color={p.color} size={32} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: "800", color: colors.foreground }}>{p.name}</Text>
              <Text style={{ fontSize: 12.5, color: colors.mutedForeground, fontWeight: "600", marginTop: 1 }}>
                {`${p.count} task${p.count === 1 ? "" : "s"} completed`}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 19 }}>{message}</Text>
    </View>
  );
}

// ── Recent Activity ───────────────────────────────────────────────────────────

type ActivityEvent = { id: string; kind: "completed" | "added"; name: string; title: string; at: string };

function RecentActivityCard({ events, colors }: { events: ActivityEvent[]; colors: ThemeColors }) {
  if (events.length === 0) return null;
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 22, padding: 20, gap: 14, borderWidth: 1, borderColor: colors.border + "30" }}>
      <Text style={{ fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: colors.mutedForeground }}>{"Recent Activity"}</Text>
      <View style={{ gap: 12 }}>
        {events.map(e => (
          <View key={e.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ionicons
              name={e.kind === "completed" ? "checkmark-circle" : "add-circle"}
              size={17}
              color={e.kind === "completed" ? "#22C55E" : colors.primary}
            />
            <Text style={{ flex: 1, fontSize: 13.5, fontWeight: "600", color: colors.foreground }} numberOfLines={1}>
              {e.name} {e.kind === "completed" ? "completed" : "added"} {e.title}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ── TaskCard ──────────────────────────────────────────────────────────────────

function TaskCard({
  task, myId, myName, partnerName, myColor, partnerColor,
  canAct, onToggle, onEdit, onSwipeDelete, colors, S,
}: {
  task: Task; myId: string; myName: string; partnerName: string;
  myColor: string; partnerColor: string;
  canAct: boolean; onToggle: () => void; onEdit: () => void;
  onSwipeDelete: () => void; colors: ThemeColors; S: ReturnType<typeof makeStyles>;
}) {
  const swipeRef  = useRef<Swipeable>(null);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const isShared      = task.assignedToUserId === "both";
  const isMine         = task.assignedToUserId === myId;
  const assignedName  = isShared ? "Anyone" : isMine ? myName : partnerName;
  const assignedColor = isShared ? colors.purple : isMine ? myColor : partnerColor;
  const dueLabel       = fmtDueLabel(task.dueDate);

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
      containerStyle={{ borderRadius: 20 }}
      renderRightActions={() =>
        canAct ? (
          <Pressable
            style={[S.swipeDelete, { borderRadius: 20 }]}
            onPress={() => { swipeRef.current?.close(); onSwipeDelete(); }}
          >
            <Ionicons name="trash-outline" size={18} color="#fff" />
            <Text style={S.swipeLabel}>{"Delete"}</Text>
          </Pressable>
        ) : null
      }
      renderLeftActions={() => (
        <Pressable
          style={[S.swipeDone, task.completed && { backgroundColor: "#64748B" }, { borderRadius: 20 }]}
          onPress={() => { swipeRef.current?.close(); handleToggle(); }}
        >
          <Ionicons name={task.completed ? "refresh-outline" : "checkmark"} size={18} color="#fff" />
          <Text style={S.swipeLabel}>{task.completed ? "Undo" : "Done"}</Text>
        </Pressable>
      )}
    >
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <Pressable style={[S.taskCard, task.completed && S.taskCardDone]} onPress={handleRowPress}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
            <Text style={[S.taskCardTitle, task.completed && S.taskStrike]} numberOfLines={2}>{task.title}</Text>
            {task.recurringSchedule && (
              <View style={S.recurringBadge}>
                <Text style={S.recurringBadgeText}>{task.recurringSchedule}</Text>
              </View>
            )}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            <Avatar name={assignedName} color={assignedColor} size={16} />
            <Text style={S.taskCardMeta}>{`Assigned to ${assignedName}`}</Text>
            {dueLabel && <Text style={S.taskCardMeta}>{`·  Due ${dueLabel}`}</Text>}
          </View>

          {task.source === "choreChallenge" && (
            <Text style={S.taskCardSource}>{"From Chore Challenge"}</Text>
          )}

          <View style={S.taskCardDivider} />

          <Pressable onPress={handleToggle} hitSlop={6} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {task.completed ? (
              <LinearGradient colors={[colors.primary, colors.accent]} style={S.checkFilled}>
                <Ionicons name="checkmark" size={13} color="#fff" />
              </LinearGradient>
            ) : (
              <View style={S.checkEmpty} />
            )}
            <Text style={[S.markCompleteText, task.completed && { color: colors.mutedForeground }]}>
              {task.completed ? "Completed" : "Mark Complete"}
            </Text>
          </Pressable>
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
  myId, partnerId, myName, partnerName, isCouple,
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
    if (!title.trim() || saving) return;
    setSaving(true);
    const resolvedDue = dueOpt === "Choose Date" ? (customDate || null) : resolveDate(dueOpt);
    const recurring   = repeat === "Never" ? null : repeat;
    const assigneeName = assignee === "both" ? "Anyone" : assignee === myId ? myName : partnerName;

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
    setSaving(false);
    onSaved(title.trim(), assignee, !editingTask);
    onClose();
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
            <Pressable onPress={onClose} hitSlop={12}>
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
                <Text style={S.fieldLabel}>{"Task Name"}</Text>
                <TextInput
                  ref={titleInputRef}
                  style={S.input}
                  placeholder="e.g. Take out trash"
                  placeholderTextColor={colors.mutedForeground}
                  value={title}
                  onChangeText={setTitle}
                  autoFocus={!editingTask}
                  maxLength={80}
                  onFocus={expandNow}
                  onBlur={collapseNow}
                  returnKeyType="done"
                  onSubmitEditing={() => titleInputRef.current?.blur()}
                />
                {nameFocused && (
                  <Text style={S.fieldHelper}>{"Give your task a name"}</Text>
                )}
              </View>

              {!nameFocused && isCouple && (
                <View>
                  <Text style={S.fieldLabel}>{"Assign To"}</Text>
                  <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
                    {[
                      { value: myId,      label: myName,      color: colors.secondary },
                      { value: partnerId, label: partnerName, color: colors.primary   },
                      { value: "both",    label: "Anyone",    color: colors.purple    },
                    ].map(opt => (
                      <Pressable
                        key={opt.value}
                        style={[S.assignBtn, assignee === opt.value && { borderColor: opt.color, backgroundColor: opt.color + "10" }]}
                        onPress={() => setAssignee(opt.value)}
                      >
                        <Text style={[S.assignBtnText, assignee === opt.value && { color: opt.color }]} numberOfLines={1}>{opt.label}</Text>
                      </Pressable>
                    ))}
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

          {!nameFocused && (
            <Pressable style={[S.confirmBtn, { marginTop: 16 }, !title.trim() && { opacity: 0.4 }]} onPress={handleSave} disabled={!title.trim() || saving}>
              <LinearGradient colors={[colors.primary, colors.accent]} style={S.confirmGrad}>
                {saving ? <ActivityIndicator color="#fff" size="small" /> : (
                  <Text style={S.confirmBtnText}>{"Save Task"}</Text>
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

// ── WorkloadScreen ─────────────────────────────────────────────────────────────

export default function WorkloadScreen() {
  const insets                  = useSafeAreaInsets();
  const { user, partner, mode } = useUser();
  const { colors }              = useTheme();
  const S                       = useMemo(() => makeStyles(colors), [colors]);
  const {
    tasks, loading,
    addTask, toggleTask, updateTask, requestDelete, undoDelete,
  } = useWorkload();

  const isCouple  = mode === "paired";
  const router    = useRouter();
  const { from }  = useLocalSearchParams<{ from?: string }>();
  const myId      = user?.inviteCode    ?? "";
  const partnerId = partner?.inviteCode ?? "";
  const myName    = user?.name          ?? "Me";
  const partnerName = partner?.name     ?? "Partner";

  const myColor      = colors.primary;
  const partnerColor = colors.purple;

  // Sorted task list: pending first, completed last
  const sortedTasks = useMemo(() => {
    const pending = tasks.filter(t => !t.completed);
    const done    = tasks.filter(t => t.completed);
    return [...pending, ...done];
  }, [tasks]);

  // Today's Progress — every open task, plus anything completed today.
  // Tasks completed on a prior day roll off automatically once the date
  // changes, so this always reads as "today," never a growing all-time count.
  const { todaysCompleted, todaysTotal } = useMemo(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    const relevant = tasks.filter(t => !t.completed || (t.completedAt ?? "").startsWith(todayStr));
    return { todaysCompleted: relevant.filter(t => t.completed).length, todaysTotal: relevant.length };
  }, [tasks]);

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

  const resolveActorName = (id: string | null) => {
    if (!id || id === myId) return myName;
    if (id === partnerId) return partnerName;
    return "Someone";
  };

  // Recent Activity — derived from the tasks themselves (completedAt for
  // completions, createdAt for additions), no separate activity log needed.
  const activity = useMemo((): ActivityEvent[] => {
    const events: ActivityEvent[] = [];
    for (const t of tasks) {
      if (t.completed && t.completedAt) {
        events.push({ id: `${t.id}-c`, kind: "completed", name: resolveActorName(t.completedByUserId), title: t.title, at: t.completedAt });
      }
      if (t.createdAt) {
        events.push({ id: `${t.id}-a`, kind: "added", name: resolveActorName(t.createdByUserId), title: t.title, at: t.createdAt });
      }
    }
    return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, myId, partnerId, myName, partnerName]);

  // Smoothly animates new/reordered Recent Activity rows into place.
  const activityKey = activity.map(a => a.id).join(",");
  useEffect(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  }, [activityKey]);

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

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 108 }}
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
        </View>

        <View style={S.content}>
          {/* Primary CTA */}
          <Pressable onPress={openAddTask} style={S.primaryCta}>
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={S.primaryCtaText}>{"Add Task"}</Text>
          </Pressable>

          {/* Household Chore Library — shared reusable chores (also used by
              Chore Challenge). */}
          <Pressable onPress={() => setShowChoreLibrary(true)} style={S.libraryBtn}>
            <Ionicons name="albums-outline" size={17} color={colors.primary} />
            <Text style={[S.libraryBtnText, { color: colors.primary }]}>{"Household Chore Library"}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
          </Pressable>

          {loading ? (
            <View style={{ alignItems: "center", paddingVertical: 60 }}>
              <ActivityIndicator color={colors.primary} size="large" />
            </View>
          ) : tasks.length === 0 ? (
            <View style={S.emptyState}>
              <Image source={EMPTY_ILLUSTRATION} style={S.emptyIllustration} resizeMode="contain" />
              <Text style={S.emptyTitle}>{"No shared tasks yet"}</Text>
              <Text style={S.emptyBody}>{"Create your first task to start sharing responsibilities together."}</Text>
            </View>
          ) : (
            <>
              <TodayProgressCard completed={todaysCompleted} total={todaysTotal} colors={colors} />

              {/* Today's Tasks */}
              <View style={{ gap: 12 }}>
                <Text style={S.sectionLabel}>{"Today's Tasks"}</Text>
                {sortedTasks.map(t => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    myId={myId}
                    myName={myName}
                    partnerName={partnerName}
                    myColor={myColor}
                    partnerColor={partnerColor}
                    canAct={canAct(t)}
                    onToggle={() => toggleTask(t)}
                    onEdit={() => openEdit(t)}
                    onSwipeDelete={() => confirmAndDelete(t)}
                    colors={colors}
                    S={S}
                  />
                ))}
              </View>

              {/* Weekly Contribution — coupled only */}
              {isCouple && (
                <WeeklyContributionCard
                  myName={myName}
                  partnerName={partnerName}
                  myCount={myWeeklyCount}
                  partnerCount={partnerWeeklyCount}
                  myColor={myColor}
                  partnerColor={partnerColor}
                  colors={colors}
                />
              )}

              <RecentActivityCard events={activity} colors={colors} />
            </>
          )}
        </View>
      </ScrollView>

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
          { bottom: insets.bottom + 72 },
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
          { bottom: insets.bottom + 72 },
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
  title:             { fontSize: 27, fontWeight: "800", color: c.foreground, textAlign: "center", letterSpacing: -0.5 },
  headerCoupleNames: { fontSize: 16, color: c.primary, fontWeight: "800", marginTop: 4 },
  content:           { paddingHorizontal: 16, gap: 24 },

  sectionLabel: { fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.2, color: c.mutedForeground },

  // Primary CTA
  primaryCta:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: c.primary, borderRadius: 16, paddingVertical: 16 },
  primaryCtaText: { fontSize: 16, fontWeight: "800", color: "#fff" },
  libraryBtn:     { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.border + "40", borderRadius: 14, paddingVertical: 13, paddingHorizontal: 16 },
  libraryBtnText: { flex: 1, fontSize: 14.5, fontWeight: "700" },

  // Task card
  taskCard:     { backgroundColor: c.card, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: c.border + "25", shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  taskCardDone: { opacity: 0.55 },
  taskCardTitle:{ flex: 1, fontSize: 17, fontWeight: "800", color: c.foreground, letterSpacing: -0.2 },
  taskCardMeta: { fontSize: 12.5, fontWeight: "600", color: c.mutedForeground },
  taskCardSource: { fontSize: 11.5, fontWeight: "600", color: c.mutedForeground, marginTop: 4, opacity: 0.85 },
  taskCardDivider: { height: 1, backgroundColor: c.border + "30", marginVertical: 14 },
  checkFilled:  { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  checkEmpty:   { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: c.border },
  taskStrike:   { textDecorationLine: "line-through", color: c.mutedForeground },
  markCompleteText: { fontSize: 14, fontWeight: "700", color: c.foreground },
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
  assignBtn:  { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: c.border },
  assignBtnText: { fontSize: 12, fontWeight: "700", color: c.mutedForeground },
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
