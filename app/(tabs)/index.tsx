import React, { useState, useMemo, useRef, useEffect } from "react";
import { Swipeable } from "react-native-gesture-handler";
import {
  View, Text, ScrollView, Pressable, Image,
  FlatList, StyleSheet, Modal, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, Share, Animated, Easing, PanResponder, Vibration,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { ThemeColors } from "../../constants/Themes";
import { FullThemeColors } from "../../context/ThemeContext";
import { ENABLE_COMPANIONS } from "../../constants/BetaFlags";
import { ProgressBar, SectionHeader, NotificationBadge, AnimatedPressable } from "../../components/ui";
import { useUser, getConnectionLabel } from "../../context/UserContext";
import { selectDailyQuestion } from "../../lib/checkInQuestionSelector";
import { useTheme } from "../../context/ThemeContext";
import { useCalendar } from "../../context/CalendarContext";
import { useChallenges, Challenge } from "../../context/ChallengesContext";
import { useGoals, Goal } from "../../context/GoalsContext";
import { buildActiveJourneys, ActiveJourney, PRIORITY_ACCENT } from "../../lib/activeJourneys";
import { GrowTogetherDashboard } from "../../components/GrowTogetherDashboard";
import { useStreak } from "../../context/StreakContext";
import {
  useCheckIn, todayStr,
  SoloMood, SoloFocus, CoupleMood, ConnectionLevel, IntimacyStatus, CheckIn,
} from "../../context/CheckInContext";
import { useSavedMeals, SavedMeal, MealCategory } from "../../context/SavedMealsContext";
import { usePartnerNotes, PartnerNote } from "../../context/PartnerNotesContext";
import { parseRelationshipDate } from "../../components/TimeTogether";
import { CalendarPickerModal } from "../../components/CalendarPickerModal";
import { useRelationshipSnapshot } from "../../context/RelationshipSnapshotContext";
import { useDevotional } from "../../context/DevotionalContext";
import { useCompanion } from "../../context/CompanionContext";
import { FloatingCompanion, RelationshipCompanion } from "../../components/RelationshipCompanion";
import { HatchingCeremony } from "../../components/HatchingCeremony";
import { useNotifications } from "../../context/NotificationsContext";
import { useFitness } from "../../context/FitnessContext";
import { useUsScore, getTier } from "../../context/UsScoreContext";
import { usePlannedDates } from "../../context/PlannedDatesContext";
import Avatar from "../../components/Avatar";
import InspirationCard from "../../components/InspirationCard";
import RelationshipStreakCard from "../../components/RelationshipStreakCard";
import { AnimatedStreakFlame } from "../../components/AnimatedStreakFlame";
import { AnimatedStreakTrophy } from "../../components/AnimatedStreakTrophy";


const SOLO_MOOD_OPTIONS: { mood: SoloMood; emoji: string; label: string }[] = [
  { mood: "locked_in", emoji: "🔥", label: "Locked In" },
  { mood: "good",      emoji: "😊", label: "Good"      },
  { mood: "okay",      emoji: "😐", label: "Okay"      },
  { mood: "tired",     emoji: "😴", label: "Tired"     },
  { mood: "stressed",  emoji: "😩", label: "Stressed"  },
];
const SOLO_FOCUS_OPTIONS: { focus: SoloFocus; emoji: string; label: string }[] = [
  { focus: "fitness",        emoji: "💪", label: "Fitness"       },
  { focus: "faith",          emoji: "🙏", label: "Faith"         },
  { focus: "family",         emoji: "👨‍👩‍👧", label: "Family"        },
  { focus: "work",           emoji: "💼", label: "Work"          },
  { focus: "personal_growth",emoji: "🧠", label: "Personal Growth"},
  { focus: "health",         emoji: "❤️", label: "Health"        },
];
const COUPLE_MOOD_OPTIONS: { mood: CoupleMood; emoji: string; label: string }[] = [
  { mood: "great",      emoji: "😊", label: "Great"      },
  { mood: "good",       emoji: "🙂", label: "Good"       },
  { mood: "okay",       emoji: "😐", label: "Okay"       },
  { mood: "down",       emoji: "😔", label: "Down"       },
  { mood: "stressed",   emoji: "😣", label: "Stressed"   },
  { mood: "frustrated", emoji: "😡", label: "Frustrated" },
];
const CONNECTION_OPTIONS: { level: ConnectionLevel; label: string }[] = [
  { level: "very_connected", label: "Very Connected" },
  { level: "connected",      label: "Connected"      },
  { level: "neutral",        label: "Neutral"        },
  { level: "distant",        label: "Distant"        },
];

function formatNoteTime(isoStr: string): string {
  try {
    const d   = new Date(isoStr);
    const now = new Date();
    const diffMin = Math.floor((now.getTime() - d.getTime()) / 60000);
    if (diffMin < 1)  return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffMin < 1440) return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
    if (diffMin < 2880) return "Yesterday";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

type HomeSection = "home" | "meals";
// ── Goal Action Sheet ─────────────────────────────────────────────────────────
function GoalActionSheet({
  goal, visible, onClose, onView, onEdit, onPause, onArchive, onDelete, colors, S,
}: {
  goal:      Goal | null;
  visible:   boolean;
  onClose:   () => void;
  onView:    () => void;
  onEdit:    () => void;
  onPause:   () => void;
  onArchive: () => void;
  onDelete:  () => void;
  colors:    ThemeColors;
  S:         ReturnType<typeof makeStyles>;
}) {
  if (!goal) return null;
  const rows: { label: string; icon: string; color: string; onPress: () => void }[] = [
    { label: "View Goal",    icon: "eye-outline",     color: colors.foreground,     onPress: onView    },
    { label: "Edit Goal",    icon: "pencil-outline",  color: colors.foreground,     onPress: onEdit    },
    { label: goal.paused ? "Resume Goal" : "Pause Goal", icon: goal.paused ? "play-outline" : "pause-outline", color: "#F59E0B", onPress: onPause },
    { label: "Archive Goal", icon: "archive-outline", color: colors.mutedForeground, onPress: onArchive },
    { label: "Delete Goal",  icon: "trash-outline",   color: "#EF4444",             onPress: onDelete  },
  ];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={S.asOverlay} onPress={onClose}>
        <Pressable style={S.asSheet} onPress={e => e.stopPropagation()}>
          <View style={S.asHandle} />
          <View style={S.asHeader}>
            <Text style={{ fontSize: 22 }}>{goal.emoji}</Text>
            <Text style={S.asTitle} numberOfLines={1}>{goal.title}</Text>
          </View>
          <View style={S.asDivider} />
          {rows.map((row, i) => (
            <Pressable key={i} style={S.asRow} onPress={() => { onClose(); row.onPress(); }}>
              <Ionicons name={row.icon as any} size={20} color={row.color} />
              <Text style={[S.asRowText, { color: row.color }]}>{row.label}</Text>
            </Pressable>
          ))}
          <View style={S.asSeparator} />
          <Pressable style={S.asCancel} onPress={onClose}>
            <Text style={S.asCancelText}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ── Delete Goal Confirmation ───────────────────────────────────────────────────
function DeleteGoalModal({
  goal, visible, onCancel, onConfirm, S,
}: {
  goal:      Goal | null;
  visible:   boolean;
  onCancel:  () => void;
  onConfirm: () => void;
  S:         ReturnType<typeof makeStyles>;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={S.dmOverlay} onPress={onCancel}>
        <Pressable style={S.dmBox} onPress={e => e.stopPropagation()}>
          <View style={S.dmIconWrap}>
            <Ionicons name="trash-outline" size={28} color="#EF4444" />
          </View>
          <Text style={S.dmTitle}>Delete Goal?</Text>
          <Text style={S.dmMessage}>
            This will permanently remove this goal and its progress.
          </Text>
          <View style={S.dmBtns}>
            <Pressable style={S.dmCancel} onPress={onCancel}>
              <Text style={S.dmCancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={S.dmConfirm} onPress={onConfirm}>
              <Text style={S.dmConfirmText}>Delete</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ── Quick Edit Modal ───────────────────────────────────────────────────────────
function QuickEditModal({
  goal, visible, onClose, onSave, colors, S,
}: {
  goal:    Goal | null;
  visible: boolean;
  onClose: () => void;
  onSave:  (updates: Partial<Goal>) => void;
  colors:  ThemeColors;
  S:       ReturnType<typeof makeStyles>;
}) {
  const [title,            setTitle]            = useState("");
  const [emoji,            setEmoji]            = useState("");
  const [dueDate,          setDueDate]          = useState("");
  const [reminderFreq,     setReminderFreq]     = useState<"daily" | "weekly" | "monthly" | "none">("none");
  const [reminderHour,     setReminderHour]     = useState(8);
  const [frequency,        setFrequency]        = useState<"daily" | "weekly">("daily");
  const [targetPerWeek,    setTargetPerWeek]    = useState("3");
  const [weeklyWalkTarget, setWeeklyWalkTarget] = useState("5");
  const [dateFrequency,    setDateFrequency]    = useState<"weekly" | "biweekly" | "monthly">("monthly");
  const [targetAmount,       setTargetAmount]       = useState("");
  const [showDueDatePicker,  setShowDueDatePicker]  = useState(false);

  React.useEffect(() => {
    if (goal && visible) {
      setTitle(goal.title);
      setEmoji(goal.emoji ?? "");
      setDueDate(goal.dueDate ?? "");
      setReminderFreq(goal.reminder?.frequency ?? "none");
      setReminderHour(goal.reminder?.hour ?? 8);
      setFrequency(goal.frequency ?? "daily");
      setTargetPerWeek(String(goal.targetPerWeek ?? 3));
      setWeeklyWalkTarget(String(goal.weeklyWalkTarget ?? 5));
      setDateFrequency(goal.dateFrequency ?? "monthly");
      setTargetAmount(String(goal.targetAmount ?? ""));
    }
  }, [goal?.id, visible]);

  const handleSave = () => {
    if (!title.trim() || !goal) return;
    const updates: Partial<Goal> = {
      title: title.trim(),
      emoji: emoji.trim() || goal.emoji,
      reminder: { frequency: reminderFreq, hour: reminderHour },
    };
    if (goal.type === "standard" && dueDate.trim())       updates.dueDate = dueDate.trim();
    if (goal.type === "prayer" || goal.type === "meditation") {
      updates.frequency = frequency;
      const n = parseInt(targetPerWeek, 10);
      if (!isNaN(n)) updates.targetPerWeek = n;
    }
    if (goal.type === "walk") {
      const n = parseInt(weeklyWalkTarget, 10);
      if (!isNaN(n)) updates.weeklyWalkTarget = n;
    }
    if (goal.type === "date-night") updates.dateFrequency = dateFrequency;
    if (goal.type === "savings") {
      const n = parseFloat(targetAmount);
      if (!isNaN(n)) updates.targetAmount = n;
      if (dueDate.trim()) updates.targetDate = dueDate.trim();
    }
    onSave(updates);
    onClose();
  };

  if (!goal) return null;

  const REM_OPTS: { label: string; value: "daily" | "weekly" | "monthly" | "none" }[] = [
    { label: "None", value: "none" }, { label: "Daily", value: "daily" },
    { label: "Weekly", value: "weekly" }, { label: "Monthly", value: "monthly" },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={S.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={[S.modalSheet, { gap: 16 }]}>
          <View style={S.modalHandle} />
          <Text style={S.modalTitle}>Edit Goal</Text>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <TextInput
              style={[S.input, { width: 54, textAlign: "center", fontSize: 24, paddingHorizontal: 4 }]}
              value={emoji}
              onChangeText={setEmoji}
              maxLength={2}
              placeholder="🎯"
              placeholderTextColor={colors.mutedForeground}
            />
            <TextInput
              style={[S.input, { flex: 1 }]}
              value={title}
              onChangeText={setTitle}
              placeholder="Goal title"
              placeholderTextColor={colors.mutedForeground}
            />
          </View>

          {(goal.type === "prayer" || goal.type === "meditation") && (
            <View style={{ gap: 8 }}>
              <Text style={S.fieldLabel}>FREQUENCY</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(["daily", "weekly"] as const).map(f => (
                  <Pressable key={f} style={[S.qeChip, frequency === f && S.qeChipActive]} onPress={() => setFrequency(f)}>
                    <Text style={[S.qeChipText, frequency === f && S.qeChipTextActive]}>{f === "daily" ? "Daily" : "Weekly"}</Text>
                  </Pressable>
                ))}
              </View>
              {frequency === "weekly" && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Text style={[S.fieldLabel, { flex: 1 }]}>SESSIONS/WEEK</Text>
                  <TextInput
                    style={[S.input, { width: 64, textAlign: "center" }]}
                    value={targetPerWeek}
                    onChangeText={setTargetPerWeek}
                    keyboardType="number-pad"
                  />
                </View>
              )}
            </View>
          )}

          {goal.type === "walk" && (
            <View style={{ gap: 8 }}>
              <Text style={S.fieldLabel}>WEEKLY WALK TARGET</Text>
              <TextInput
                style={S.input}
                value={weeklyWalkTarget}
                onChangeText={setWeeklyWalkTarget}
                keyboardType="number-pad"
                placeholder="5"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>
          )}

          {goal.type === "date-night" && (
            <View style={{ gap: 8 }}>
              <Text style={S.fieldLabel}>FREQUENCY</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {([["weekly","Weekly"], ["biweekly","Bi-weekly"], ["monthly","Monthly"]] as const).map(([val, lbl]) => (
                  <Pressable key={val} style={[S.qeChip, dateFrequency === val && S.qeChipActive]} onPress={() => setDateFrequency(val)}>
                    <Text style={[S.qeChipText, dateFrequency === val && S.qeChipTextActive]}>{lbl}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {goal.type === "savings" && (
            <View style={{ gap: 8 }}>
              <Text style={S.fieldLabel}>TARGET AMOUNT ($)</Text>
              <TextInput
                style={S.input}
                value={targetAmount}
                onChangeText={setTargetAmount}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>
          )}

          {(goal.type === "standard" || goal.type === "savings") && (
            <View style={{ gap: 8 }}>
              <Text style={S.fieldLabel}>DUE DATE</Text>
              <Pressable
                style={[S.input, { flexDirection: "row", alignItems: "center", gap: 10 }]}
                onPress={() => setShowDueDatePicker(true)}
              >
                <Ionicons name="calendar-outline" size={16} color={dueDate ? colors.foreground : colors.mutedForeground} />
                <Text style={{ flex: 1, fontSize: 15, color: dueDate ? colors.foreground : colors.mutedForeground }}>
                  {dueDate ? new Date(dueDate + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "Pick a date"}
                </Text>
                {!!dueDate && (
                  <Pressable onPress={() => setDueDate("")} hitSlop={8}>
                    <Ionicons name="close-circle" size={16} color={colors.mutedForeground} />
                  </Pressable>
                )}
              </Pressable>
              <CalendarPickerModal
                visible={showDueDatePicker}
                onClose={() => setShowDueDatePicker(false)}
                onSave={({ startDate }) => { if (startDate) setDueDate(startDate); }}
                initialDates={dueDate ? [dueDate] : []}
                title="Due Date"
                colors={colors}
              />
            </View>
          )}

          <View style={{ gap: 8 }}>
            <Text style={S.fieldLabel}>REMINDER</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {REM_OPTS.map(opt => (
                <Pressable key={opt.value} style={[S.qeChip, reminderFreq === opt.value && S.qeChipActive]} onPress={() => setReminderFreq(opt.value)}>
                  <Text style={[S.qeChipText, reminderFreq === opt.value && S.qeChipTextActive]}>{opt.label}</Text>
                </Pressable>
              ))}
            </View>
            {reminderFreq !== "none" && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={[S.fieldLabel, { flex: 1 }]}>REMINDER HOUR (0–23)</Text>
                <TextInput
                  style={[S.input, { width: 72, textAlign: "center" }]}
                  value={String(reminderHour)}
                  onChangeText={v => { const n = parseInt(v, 10); if (!isNaN(n) && n >= 0 && n <= 23) setReminderHour(n); }}
                  keyboardType="number-pad"
                />
              </View>
            )}
          </View>

          <View style={S.modalBtns}>
            <Pressable style={S.cancelBtn} onPress={onClose}>
              <Text style={S.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable style={[S.confirmBtn, !title.trim() && { opacity: 0.4 }]} disabled={!title.trim()} onPress={handleSave}>
              <LinearGradient colors={[colors.primary, colors.accent]} style={S.confirmGrad}>
                <Text style={S.confirmBtnText}>Save</Text>
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Swipeable Home Goal Card ───────────────────────────────────────────────────
function HomeGoalCard({
  goal, onLongPress, onDelete, onArchive, onEdit, colors, S,
}: {
  goal:        Goal;
  onLongPress: () => void;
  onDelete:    () => void;
  onArchive:   () => void;
  onEdit:      () => void;
  colors:      ThemeColors;
  S:           ReturnType<typeof makeStyles>;
}) {
  const swipeRef = React.useRef<Swipeable>(null);

  const renderRightActions = () => (
    <View style={{ flexDirection: "row" }}>
      <Pressable
        style={S.swipeEdit}
        onPress={() => { swipeRef.current?.close(); onEdit(); }}
      >
        <Ionicons name="pencil-outline" size={20} color="#fff" />
        <Text style={S.swipeActionText}>Edit</Text>
      </Pressable>
      <Pressable
        style={S.swipeArchive}
        onPress={() => { swipeRef.current?.close(); onArchive(); }}
      >
        <Ionicons name="archive-outline" size={20} color="#fff" />
        <Text style={S.swipeActionText}>Archive</Text>
      </Pressable>
      <Pressable
        style={S.swipeDelete}
        onPress={() => { swipeRef.current?.close(); onDelete(); }}
      >
        <Ionicons name="trash-outline" size={20} color="#fff" />
        <Text style={S.swipeActionText}>Delete</Text>
      </Pressable>
    </View>
  );

  return (
    <Swipeable ref={swipeRef} renderRightActions={renderRightActions} rightThreshold={40} overshootRight={false}>
      <Pressable
        style={[S.goalCard, goal.paused && S.goalCardPaused]}
        onPress={onEdit}
        onLongPress={onLongPress}
        delayLongPress={400}
      >
        <View style={S.goalHeader}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
            <Text style={{ fontSize: 22 }}>{goal.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={S.goalTitle} numberOfLines={1}>{goal.title}</Text>
              {goal.paused && (
                <View style={S.goalPausedBadge}>
                  <Ionicons name="pause-circle" size={11} color="#F59E0B" />
                  <Text style={S.goalPausedText}>Paused</Text>
                </View>
              )}
            </View>
          </View>
          <Text style={[S.goalPct, { color: goal.gradientColors[0] }]}>{goal.progress}%</Text>
        </View>
        <ProgressBar progress={goal.progress} colors={goal.gradientColors} height={10} />
        {goal.dueDate && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
            <Ionicons name="calendar-outline" size={11} color={colors.mutedForeground} />
            <Text style={S.goalDueDateText}>Due {goal.dueDate}</Text>
          </View>
        )}
      </Pressable>
    </Swipeable>
  );
}

// ── Streak sheet encouragement banner — rotates deterministically by day
// (same "epoch day" pattern used for Today's Inspiration) so it's stable
// throughout a single day rather than reshuffling on every sheet open. ──────
const ENCOURAGEMENT_MESSAGES = [
  { emoji: "🔥", text: "Complete today's check-in to keep your flame burning." },
  { emoji: "💛", text: "You're building something great together." },
  { emoji: "💞", text: "Keep choosing each other." },
  { emoji: "✨", text: "One small moment today makes a big difference." },
];

// ── Month Calendar (Streak detail sheet) ────────────────────────────────────────
// The primary, largest section of the streak sheet. Sunday-first (matching
// the reference exactly), with its own prev/next month navigation and
// exactly three visual states: filled (completed), outlined (today), and
// empty (everything else — future or missed alike, kept deliberately
// undifferentiated to match the reference's minimalism rather than adding a
// fourth "missed" treatment nobody asked for).
function MonthCalendar({ history, colors }: { history: string[]; colors: FullThemeColors }) {
  const now = new Date();
  const [viewYear,  setViewYear]  = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  const atCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth();

  const goPrev = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };
  const goNext = () => {
    if (atCurrentMonth) return; // don't browse into months that haven't happened
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  const { firstWeekdaySun, daysInMonth, monthLabel } = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    return {
      firstWeekdaySun: first.getDay(), // Sun=0..Sat=6 — matches the reference's S M T W T F S header
      daysInMonth: new Date(viewYear, viewMonth + 1, 0).getDate(),
      monthLabel: first.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    };
  }, [viewYear, viewMonth]);

  const historySet = useMemo(() => new Set(history), [history]);
  const today = todayStr();

  const cells: (number | null)[] = [
    ...Array(firstWeekdaySun).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable onPress={goPrev} hitSlop={10} style={{ padding: 4 }}>
          <Ionicons name="chevron-back" size={18} color={colors.mutedForeground} />
        </Pressable>
        <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground }}>{monthLabel}</Text>
        <Pressable onPress={goNext} hitSlop={10} style={{ padding: 4, opacity: atCurrentMonth ? 0.3 : 1 }} disabled={atCurrentMonth}>
          <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
        </Pressable>
      </View>

      <View style={{ flexDirection: "row" }}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <Text key={i} style={{ flex: 1, textAlign: "center", fontSize: 11, fontWeight: "600", color: colors.mutedForeground }}>{d}</Text>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10 }}>
        {cells.map((day, i) => {
          if (day == null) return <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1 }} />;
          const key = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const done = historySet.has(key);
          const isToday = key === today;
          return (
            <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, alignItems: "center", justifyContent: "center" }}>
              {done ? (
                <LinearGradient colors={[colors.accent, colors.purple]} style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#fff" }}>{day}</Text>
                </LinearGradient>
              ) : (
                <View style={{
                  width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center",
                  borderWidth: isToday ? 1.5 : 0, borderColor: colors.purple,
                }}>
                  <Text style={{ fontSize: 12, fontWeight: isToday ? "700" : "400", color: isToday ? colors.foreground : colors.mutedForeground }}>{day}</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ── Priority Card ──────────────────────────────────────────────────────────────
// Apple Music album-row style card for "Today's Priorities" (Daily Check-In,
// Daily Devotional, Workout Together, and any Goal/Fitness journey): large
// icon, bold title, one short subtitle — nothing else. Every card renders at
// the exact same width/height (square, sized off screen width so ~2.3 are
// visible per row) — only the icon and accent color differ card to card, so
// there's no per-card size variation (no scroll-linked "focused card" scale
// — real Apple Music album rows don't do that either).
//
// Card background is always the same fixed dark charcoal (S.priorityCard),
// regardless of category or app theme — color is never a background fill,
// only a ~12% tint behind the icon plus the icon glyph itself at full
// strength. Title/subtitle/chevron-adjacent text all stay fixed white/gray.
function PriorityCard({
  icon, emoji, color, title, statusText, badge, paused,
  width, height, onPress, onLongPress, S, index = 0,
}: {
  icon?:            string;
  emoji?:           string;
  color:            string;
  title:            string;
  statusText:       string;
  // Daily Check-In state 3 — small top-right "READY" badge + one-time card
  // pulse/shimmer the first time it appears, until the reflection is viewed.
  badge?:           "ready";
  paused?:          boolean;
  // Today's Priorities horizontal carousel — fixed, identical card footprint
  // for every card (Apple Music album-row style).
  width:            number;
  height:           number;
  onPress:          () => void;
  onLongPress?:     () => void;
  S:                ReturnType<typeof makeStyles>;
  // Position within the row — cards populate one by one via a short
  // per-card stagger rather than all appearing at once.
  index?:           number;
}) {
  const cardScale    = useRef(new Animated.Value(1)).current;
  const shimmerX     = useRef(new Animated.Value(-1)).current;
  const prevBadgeRef = useRef(false);
  const entryOpacity = useRef(new Animated.Value(0)).current;
  const entryY       = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(entryOpacity, { toValue: 1, duration: 180, delay: Math.min(index, 4) * 40, useNativeDriver: true }),
      Animated.timing(entryY,      { toValue: 0, duration: 180, delay: Math.min(index, 4) * 40, useNativeDriver: true }),
    ]).start();
  }, []);

  useEffect(() => {
    if (!badge) { prevBadgeRef.current = false; return; }

    // Fires only on the falsy -> truthy edge (card "just became ready") — not
    // on every re-render while it stays ready — so it plays once when both
    // finish today, and again later if an edit brings it back to unviewed.
    if (!prevBadgeRef.current) {
      shimmerX.setValue(-1);
      Animated.sequence([
        Animated.timing(cardScale, { toValue: 1.025, duration: 220, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(cardScale, { toValue: 1,     duration: 260, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]).start();
      Animated.timing(shimmerX, { toValue: 2, duration: 900, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
    }
    prevBadgeRef.current = true;
  }, [badge]);

  return (
    <Animated.View style={{ opacity: entryOpacity, transform: [{ scale: cardScale }, { translateY: entryY }] }}>
      <Pressable
        style={[
          S.priorityCard, { width, height },
          paused && S.goalCardPaused,
        ]}
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={onLongPress ? 400 : undefined}
      >
        {!!badge && (
          <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 24, overflow: "hidden" }}>
            <Animated.View
              style={{
                position: "absolute", top: -40, bottom: -40, width: 80,
                transform: [
                  { translateX: shimmerX.interpolate({ inputRange: [-1, 2], outputRange: [-80, 400] }) },
                  { rotate: "20deg" },
                ],
                backgroundColor: "#FFFFFF",
                opacity: 0.16,
              }}
            />
          </View>
        )}

        {emoji ? (
          <Text style={{ fontSize: 22 }}>{emoji}</Text>
        ) : (
          <View style={[S.priorityIconTile, { backgroundColor: color + "1F" }]}>
            <Ionicons name={(icon as any) ?? "sparkles-outline"} size={16} color={color} />
          </View>
        )}

        <View>
          <Text style={S.priorityTitle} numberOfLines={1}>{title}</Text>
          <Text style={S.prioritySubtitle} numberOfLines={2}>{statusText}</Text>
        </View>

        {/* Unread indicator — Today's Priorities cards get their own
            independent badge, cleared only when that specific card is
            opened (see the `reflectionViewed` wiring at the call site). */}
        <NotificationBadge count={badge === "ready" ? 1 : 0} />
      </Pressable>
    </Animated.View>
  );
}

// ── Active Journey Card ────────────────────────────────────────────────────────
// Visually matched to PriorityCard (same card/paused styles) but works off
// the unified ActiveJourney view-model so it renders Goal-, grow_together
// Challenge-, and Fitness-backed journeys the same way.
//
// No swipe-to-delete here (dropped when Today's Priorities became a
// horizontal carousel — a left/right swipe gesture on the card would fight
// the row's own horizontal scroll). Removal still works via long-press →
// "Leave Journey" in ActiveJourneyActionSheet, which drives the exact same
// handleJourneyLeave() as the old swipe action did.
function ActiveJourneyCard({
  journey, onPress, onLongPress, width, height, S, index = 0,
}: {
  journey:     ActiveJourney;
  onPress:     () => void;
  onLongPress: () => void;
  width:       number;
  height:      number;
  S:           ReturnType<typeof makeStyles>;
  index?:      number;
}) {
  return (
    <PriorityCard
      icon={journey.icon}
      emoji={journey.emoji}
      color={journey.color}
      title={journey.title}
      statusText={journey.statusText}
      paused={journey.paused}
      width={width}
      height={height}
      onPress={onPress}
      onLongPress={onLongPress}
      S={S}
      index={index}
    />
  );
}

// ── Active Journey Action Sheet (long-press) ──────────────────────────────────
function ActiveJourneyActionSheet({
  journey, visible, onClose, onView, onPause, onResume, onRestart, onLeave, colors, S,
}: {
  journey:   ActiveJourney | null;
  visible:   boolean;
  onClose:   () => void;
  onView:    () => void;
  onPause:   () => void;
  onResume:  () => void;
  onRestart: () => void;
  onLeave:   () => void;
  colors:    ThemeColors;
  S:         ReturnType<typeof makeStyles>;
}) {
  if (!journey) return null;
  const rows: { label: string; color: string; onPress: () => void }[] = [
    { label: "View", color: colors.foreground, onPress: onView },
    journey.paused
      ? { label: "Resume", color: "#F59E0B", onPress: onResume }
      : { label: "Pause",  color: "#F59E0B", onPress: onPause },
    { label: "Restart",      color: colors.mutedForeground, onPress: onRestart },
    { label: "Leave Journey", color: "#EF4444",              onPress: onLeave },
  ];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={S.asOverlay} onPress={onClose}>
        <Pressable style={S.asSheet} onPress={e => e.stopPropagation()}>
          <View style={S.asHandle} />
          <View style={S.asHeader}>
            {journey.emoji
              ? <Text style={{ fontSize: 22 }}>{journey.emoji}</Text>
              : <Ionicons name={(journey.icon as any) ?? "sparkles-outline"} size={22} color={journey.color} />}
            <Text style={S.asTitle} numberOfLines={1}>{journey.title}</Text>
          </View>
          <View style={S.asDivider} />
          {rows.map((row, i) => (
            <Pressable key={i} style={S.asRow} onPress={() => { onClose(); row.onPress(); }}>
              <Text style={[S.asRowText, { color: row.color }]}>{row.label}</Text>
            </Pressable>
          ))}
          <View style={S.asSeparator} />
          <Pressable style={S.asCancel} onPress={onClose}>
            <Text style={S.asCancelText}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ── Restart / Leave confirmation (both are effectively irreversible) ─────────
function JourneyConfirmModal({
  visible, title, message, confirmLabel, onCancel, onConfirm, S,
}: {
  visible:      boolean;
  title:        string;
  message:      string;
  confirmLabel: string;
  onCancel:     () => void;
  onConfirm:    () => void;
  S:            ReturnType<typeof makeStyles>;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={S.dmOverlay} onPress={onCancel}>
        <Pressable style={S.dmBox} onPress={e => e.stopPropagation()}>
          <View style={S.dmIconWrap}>
            <Ionicons name="alert-circle-outline" size={28} color="#EF4444" />
          </View>
          <Text style={S.dmTitle}>{title}</Text>
          <Text style={S.dmMessage}>{message}</Text>
          <View style={S.dmBtns}>
            <Pressable style={S.dmCancel} onPress={onCancel}>
              <Text style={S.dmCancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={S.dmConfirm} onPress={onConfirm}>
              <Text style={S.dmConfirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// Generic "Log Together" amount-entry sheet styles — mirrors app/(tabs)/goals.tsx's logStyles.
const journeyLogStyles = StyleSheet.create({
  overlay:      { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  sheet:        { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 14 },
  handle:       { width: 40, height: 4, borderRadius: 2, alignSelf: "center" },
  title:        { fontSize: 18, fontWeight: "800", textAlign: "center" },
  optionRow:    { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderRadius: 16, padding: 16 },
  startBtn:     { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  startBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});

// ── Solo Check-In Modal (2 steps: mood → focus) ────────────────────────────────
function SoloCheckInModal({ visible, onClose, onSubmit, submitting, colors, S }: {
  visible:    boolean;
  onClose:    () => void;
  onSubmit:   (mood: SoloMood, focus: SoloFocus) => void;
  submitting: boolean;
  colors:     ThemeColors;
  S:          ReturnType<typeof makeStyles>;
}) {
  const [step,  setStep]  = useState<1 | 2>(1);
  const [mood,  setMood]  = useState<SoloMood | null>(null);
  const [focus, setFocus] = useState<SoloFocus | null>(null);

  React.useEffect(() => {
    if (visible) { setStep(1); setMood(null); setFocus(null); }
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={S.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={[S.modalSheet, { gap: 16 }]}>
          <View style={S.modalHandle} />
          <View style={S.rciStepRow}>
            {[1, 2].map(n => (
              <View key={n} style={[S.rciStepDot, step >= n && S.rciStepDotActive]} />
            ))}
          </View>

          {step === 1 ? (
            <>
              <Text style={S.modalTitle}>How are you feeling today?</Text>
              <View style={S.ciMoodGrid}>
                {SOLO_MOOD_OPTIONS.map(opt => (
                  <Pressable
                    key={opt.mood}
                    style={[S.ciMoodBtn, mood === opt.mood && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]}
                    onPress={() => setMood(opt.mood)}
                  >
                    <Text style={{ fontSize: 30 }}>{opt.emoji}</Text>
                    <Text style={[S.ciMoodLabel, mood === opt.mood && { color: colors.primary }]}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={S.modalBtns}>
                <Pressable style={S.cancelBtn} onPress={onClose}>
                  <Text style={S.cancelBtnText}>Cancel</Text>
                </Pressable>
                <Pressable style={[S.confirmBtn, !mood && { opacity: 0.35 }]} onPress={() => mood && setStep(2)} disabled={!mood}>
                  <LinearGradient colors={[colors.primary, colors.accent]} style={S.confirmGrad}>
                    <Text style={S.confirmBtnText}>Next</Text>
                  </LinearGradient>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text style={S.modalTitle}>What's your focus today?</Text>
              <View style={S.ciMoodGrid}>
                {SOLO_FOCUS_OPTIONS.map(opt => (
                  <Pressable
                    key={opt.focus}
                    style={[S.ciMoodBtn, focus === opt.focus && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]}
                    onPress={() => setFocus(opt.focus)}
                  >
                    <Text style={{ fontSize: 30 }}>{opt.emoji}</Text>
                    <Text style={[S.ciMoodLabel, focus === opt.focus && { color: colors.primary }]}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={S.modalBtns}>
                <Pressable style={S.cancelBtn} onPress={() => setStep(1)}>
                  <Text style={S.cancelBtnText}>Back</Text>
                </Pressable>
                <Pressable
                  style={[S.confirmBtn, (!focus || submitting) && { opacity: 0.35 }]}
                  onPress={() => { if (mood && focus) onSubmit(mood, focus); }}
                  disabled={!focus || submitting}
                >
                  <LinearGradient colors={[colors.primary, colors.accent]} style={S.confirmGrad}>
                    <Text style={S.confirmBtnText}>Submit</Text>
                  </LinearGradient>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Solo Check-In Card ────────────────────────────────────────────────────────
function SoloCheckInCard({ onCheckIn, colors, S }: {
  onCheckIn: () => void;
  colors:    FullThemeColors;
  S:         ReturnType<typeof makeStyles>;
}) {
  const { myCheckIn } = useCheckIn();
  const today     = todayStr();
  const myCI      = myCheckIn?.date === today && myCheckIn.mode === "solo" ? myCheckIn : null;
  const moodMeta  = SOLO_MOOD_OPTIONS.find(o => o.mood === myCI?.soloMood);
  const focusMeta = SOLO_FOCUS_OPTIONS.find(o => o.focus === myCI?.focusArea);

  return (
    <View style={S.ciCard}>
      <View style={S.ciHeader}>
        <View style={[S.ciHeaderIcon, { backgroundColor: colors.purpleTint }]}>
          <Ionicons name="sunny-outline" size={16} color={colors.purple} />
        </View>
        <Text style={S.ciHeaderTitle}>Today's Check-In</Text>
        {myCI && (
          <View style={S.ciDoneBadge}>
            <Ionicons name="checkmark-circle" size={14} color="#22C55E" />
            <Text style={S.ciDoneBadgeText}>Done</Text>
          </View>
        )}
      </View>

      {!myCI ? (
        <View style={{ gap: 12 }}>
          <Text style={S.ciPromptText}>How are you feeling and what's your focus today?</Text>
          <Pressable style={S.ciCheckInBtn} onPress={onCheckIn}>
            <LinearGradient
              colors={[colors.primary, colors.accent]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={S.ciCheckInBtnGrad}
            >
              <Ionicons name="sunny-outline" size={16} color="#fff" />
              <Text style={S.ciCheckInBtnText}>Check In</Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : (
        <View style={S.ciBothRow}>
          <View style={S.ciPersonBox}>
            <Text style={S.ciPersonLabel}>Mood</Text>
            <View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: colors.purpleTint, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 28 }}>{moodMeta?.emoji}</Text>
            </View>
            <Text style={S.ciMoodName}>{moodMeta?.label}</Text>
          </View>
          <View style={S.ciDivider} />
          <View style={S.ciPersonBox}>
            <Text style={S.ciPersonLabel}>Focus</Text>
            <View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: colors.primary + "18", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 28 }}>{focusMeta?.emoji}</Text>
            </View>
            <Text style={S.ciMoodName}>{focusMeta?.label}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

// ── Couple Check-In Modal ────────────────────────────────────────────────────
const NEGATIVE_MOODS: CoupleMood[] = ["down", "stressed", "frustrated"];

function CoupleCheckInModal({ visible, onClose, onSubmit, submitting, partnerName, colors, S }: {
  visible:     boolean;
  onClose:     () => void;
  onSubmit:    (mood: CoupleMood, wantsSupport: boolean, dailyQuestion: string) => void;
  submitting:  boolean;
  partnerName: string;
  colors:      ThemeColors;
  S:           ReturnType<typeof makeStyles>;
}) {
  const { user }                                        = useUser();
  const { dailyQuestion, setCoupleDailyQuestion }       = useCheckIn();

  const [step,     setStep]     = useState<1 | 2 | 3>(1);
  const [mood,     setMood]     = useState<CoupleMood | null>(null);
  const [localQ,   setLocalQ]   = useState("");
  const [loadingQ, setLoadingQ] = useState(false);
  const [loveSent, setLoveSent] = useState(false);

  const currentQ = dailyQuestion ?? localQ;

  // ── Step 3 "sent" confirmation — heart animation + message, held on screen
  // (not an immediate close) until the user taps Done or it auto-dismisses.
  const loveHeartScale   = useRef(new Animated.Value(0.5)).current;
  const loveHeartOpacity = useRef(new Animated.Value(0)).current;
  const loveMsgOpacity   = useRef(new Animated.Value(0)).current;
  const loveDismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => () => { if (loveDismissTimer.current) clearTimeout(loveDismissTimer.current); }, []);

  // ── Entrance motion — sheet springs up, backdrop fades, question fades in,
  // buttons animate upward. Everything settles well under 300ms so it reads
  // as one smooth beat, not a sequence of separate effects.
  const sheetY        = useRef(new Animated.Value(40)).current;
  const backdropO      = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const btnsY          = useRef(new Animated.Value(14)).current;
  const iconPulse      = useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    if (!visible) return;
    sheetY.setValue(40); backdropO.setValue(0); contentOpacity.setValue(0); btnsY.setValue(14);
    Animated.parallel([
      Animated.spring(sheetY,   { toValue: 0, speed: 18, bounciness: 5, useNativeDriver: true }),
      Animated.timing(backdropO, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(contentOpacity, { toValue: 1, duration: 240, delay: 60, useNativeDriver: true }),
      Animated.spring(btnsY,   { toValue: 0, speed: 20, bounciness: 4, delay: 60, useNativeDriver: true }),
    ]).start();
  }, [visible]);

  // Very subtle ambient heart pulse while the question is on screen — an
  // ongoing "breathing" loop, not part of the one-shot entrance above.
  React.useEffect(() => {
    if (!visible || step !== 1) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(iconPulse, { toValue: 1.1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(iconPulse, { toValue: 1,   duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, step]);

  // Load (or generate) the daily question when the modal opens
  React.useEffect(() => {
    if (!visible) return;
    setStep(1); setMood(null); setLoveSent(false);
    loveHeartScale.setValue(0.5); loveHeartOpacity.setValue(0); loveMsgOpacity.setValue(0);
    if (loveDismissTimer.current) { clearTimeout(loveDismissTimer.current); loveDismissTimer.current = null; }

    if (dailyQuestion) { setLocalQ(dailyQuestion); return; }

    setLoadingQ(true);
    const isFaith = user?.faithPreference === "christian" || user?.faithPreference === "catholic" || user?.faithPreference === "lds";
    selectDailyQuestion(user?.priorities ?? [], isFaith)
      .then(q => {
        setLocalQ(q.text);
        setCoupleDailyQuestion(q.text);
      })
      .catch(() => {})
      .finally(() => setLoadingQ(false));
  }, [visible]);

  // Sync if partner submitted first and question arrives via Firestore
  React.useEffect(() => {
    if (dailyQuestion && !localQ) setLocalQ(dailyQuestion);
  }, [dailyQuestion]);

  const handleMoodContinue = () => {
    if (!mood) return;
    if (NEGATIVE_MOODS.includes(mood)) { setStep(3); return; }
    onSubmit(mood, false, currentQ);
  };

  const handleDecline = () => {
    if (!mood) return;
    onSubmit(mood, false, currentQ);
  };

  // "💙 Let My Partner Know" — this isn't messaging, just a gentle signal.
  // Show the confirmation in place first; the actual submit (and modal
  // close) happens after the moment has had room to land, or immediately
  // if the user taps Done early.
  const handleSendLove = () => {
    if (!mood) return;
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
    setLoveSent(true);
    Animated.sequence([
      Animated.parallel([
        Animated.spring(loveHeartScale, { toValue: 1, speed: 14, bounciness: 10, useNativeDriver: true }),
        Animated.timing(loveHeartOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
      ]),
      Animated.timing(loveMsgOpacity, { toValue: 1, duration: 240, useNativeDriver: true }),
    ]).start();
    loveDismissTimer.current = setTimeout(() => finishSendLove(), 2600);
  };

  const finishSendLove = () => {
    if (loveDismissTimer.current) { clearTimeout(loveDismissTimer.current); loveDismissTimer.current = null; }
    if (mood) onSubmit(mood, true, currentQ);
  };

  const totalDots = step === 3 ? 3 : 2;

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.4)", opacity: backdropO }]} />
      <KeyboardAvoidingView style={[S.modalOverlay, { backgroundColor: "transparent" }]} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Animated.View style={[S.modalSheet, { gap: 14, transform: [{ translateY: sheetY }] }, step === 1 && S.modalSheetCompact]}>
          <View style={S.modalHandle} />

          {/* Step dots — small and subtle */}
          <View style={S.rciStepRow}>
            {Array.from({ length: totalDots }, (_, i) => i + 1).map(n => (
              <View key={n} style={[S.rciStepDot, step >= n && S.rciStepDotActive]} />
            ))}
          </View>

          {/* ── Step 1: Today's Question ── */}
          {step === 1 && (
            <>
              <Animated.View style={{ alignItems: "center", gap: 4, transform: [{ scale: iconPulse }] }}>
                <Text style={[S.ciQuestionLabel, { color: colors.primary }]}>❤️  TODAY'S QUESTION</Text>
              </Animated.View>

              {loadingQ ? (
                <View style={{ alignItems: "center", paddingVertical: 28 }}>
                  <ActivityIndicator color={colors.primary} />
                </View>
              ) : (
                <Animated.Text
                  style={[S.ciQuestionText, { color: colors.foreground, opacity: contentOpacity }]}
                  numberOfLines={3}
                >
                  {currentQ}
                </Animated.Text>
              )}

              <Animated.Text style={[S.ciQuestionHint, { color: colors.foreground + "70", opacity: contentOpacity }]}>
                There isn't a right answer. Honest conversations build stronger relationships.
              </Animated.Text>

              <Animated.View style={[S.modalBtns, { transform: [{ translateY: btnsY }] }]}>
                <Pressable style={S.cancelBtn} onPress={onClose}>
                  <Text style={S.cancelBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[S.confirmBtn, loadingQ && { opacity: 0.4 }]}
                  disabled={loadingQ}
                  onPress={() => setStep(2)}
                >
                  <LinearGradient colors={[colors.primary, colors.accent]} style={S.confirmGrad}>
                    <Text style={S.confirmBtnText}>Answer Together</Text>
                  </LinearGradient>
                </Pressable>
              </Animated.View>
            </>
          )}

          {/* ── Step 2: Mood ── */}
          {step === 2 && (
            <>
              <Text style={S.modalTitle}>How are you feeling today?</Text>
              <View style={S.ciMoodGrid}>
                {COUPLE_MOOD_OPTIONS.map(opt => (
                  <Pressable
                    key={opt.mood}
                    style={[S.ciMoodBtn, mood === opt.mood && { borderColor: colors.primary, backgroundColor: colors.primary + "12" }]}
                    onPress={() => setMood(opt.mood)}
                  >
                    <Text style={{ fontSize: 30 }}>{opt.emoji}</Text>
                    <Text style={[S.ciMoodLabel, mood === opt.mood && { color: colors.primary }]}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={S.modalBtns}>
                <Pressable style={S.cancelBtn} onPress={() => setStep(1)}>
                  <Text style={S.cancelBtnText}>Back</Text>
                </Pressable>
                <Pressable
                  style={[S.confirmBtn, (!mood || submitting) && { opacity: 0.35 }]}
                  onPress={handleMoodContinue}
                  disabled={!mood || submitting}
                >
                  <LinearGradient colors={[colors.primary, colors.accent]} style={S.confirmGrad}>
                    <Text style={S.confirmBtnText}>
                      {mood && NEGATIVE_MOODS.includes(mood) ? "Next →" : "Submit"}
                    </Text>
                  </LinearGradient>
                </Pressable>
              </View>
            </>
          )}

          {/* ── Step 3: Need a Little Extra Love? ── */}
          {step === 3 && (
            loveSent ? (
              <View style={S.loveSentWrap}>
                <Animated.Text style={[S.loveSentHeart, { transform: [{ scale: loveHeartScale }], opacity: loveHeartOpacity }]}>
                  💙
                </Animated.Text>
                <Animated.Text style={[S.loveSentText, { color: colors.foreground, opacity: loveMsgOpacity }]}>
                  Your partner has been gently notified.
                </Animated.Text>
                <Pressable onPress={finishSendLove} hitSlop={12} style={{ marginTop: 4, padding: 8 }}>
                  <Text style={[S.loveDoneText, { color: colors.mutedForeground }]}>Done</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={S.loveHeading}>❤️ Need a Little Extra Love?</Text>
                <Text style={[S.loveKicker, { color: colors.foreground + "80" }]}>Rough day?</Text>
                <Text style={[S.loveQuestion, { color: colors.foreground }]}>
                  Would you like{" "}
                  <Text style={{ fontWeight: "800" }}>{partnerName || "your partner"}</Text>
                  {" "}to know you could use a little extra love today?
                </Text>
                <Text style={[S.loveReassurance, { color: colors.foreground + "70" }]}>
                  We'll simply let them know you could use a hug, some encouragement, or a little
                  extra patience today. We will <Text style={{ fontWeight: "800" }}>NOT</Text> share
                  your answers, mood, or anything from your check-in.
                </Text>
                <View style={S.modalBtns}>
                  <Pressable
                    style={[S.cancelBtn, submitting && { opacity: 0.4 }]}
                    onPress={handleDecline}
                    disabled={submitting}
                  >
                    <Text style={S.cancelBtnText}>Not Today</Text>
                  </Pressable>
                  <Pressable
                    style={[S.confirmBtn, submitting && { opacity: 0.4 }]}
                    onPress={handleSendLove}
                    disabled={submitting}
                  >
                    <LinearGradient colors={["#3B82F6", "#6366F1"]} style={S.confirmGrad}>
                      <Text style={S.confirmBtnText}>💙 Let My Partner Know</Text>
                    </LinearGradient>
                  </Pressable>
                </View>
              </>
            )
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Check-in avatar row — the Home screen's header ─────────────────────────────
// The couple's identity, not a greeting: two overlapping profile photos, each
// carrying its own status via a ring color (no shared decoration between
// them). A permanent navigation element (Apple-style avatar) — no pulse, no
// looping motion — but now plays a one-time, understated fade+scale entrance
// on mount (see the `avatarEnter` wrapper at the call site) since these
// photos are meant to read as the emotional focal point of the screen.
// Tapping either avatar opens the shared relationship profile.
function CheckInAvatarRow({ myName, partnerName, myPhoto, partnerPhoto, checkedInToday, partnerCheckedIn, hasUnread, colors, S, onPress }: {
  myName: string; partnerName: string;
  myPhoto?: string | null; partnerPhoto?: string | null;
  checkedInToday: boolean; partnerCheckedIn: boolean;
  hasUnread: boolean;
  colors: FullThemeColors;
  S: ReturnType<typeof makeStyles>;
  onPress: () => void;
}) {
  const DONE_RING    = "#4ADE80";
  // A dedicated translucent neutral gray (Apple system-gray family) rather
  // than the theme's own `colors.border` — reads as a deliberate "glass"
  // frame consistently in both light and dark mode, rather than whatever
  // the ambient border token happens to resolve to.
  const WAITING_RING = "rgba(142,142,147,0.35)";

  return (
    <Pressable onPress={onPress} style={S.avatarRowWrap}>
      <View style={{ position: "relative", zIndex: 2 }}>
        <View style={S.avatarRowShadow}>
          <View style={[S.avatarRowRing, { borderColor: checkedInToday ? DONE_RING : WAITING_RING }]}>
            <Avatar uri={myPhoto ?? undefined} name={myName} textSize={26} textColor="#fff" />
          </View>
        </View>
        {hasUnread && <View style={[S.avatarRowBadge, { borderColor: colors.background }]} />}
      </View>
      {/* Overlap increased slightly (-26 → -30) so the pair reads as more
          visually connected, scaled up along with the larger avatar size. */}
      <View style={[S.avatarRowShadow, { marginLeft: -30, zIndex: 1 }]}>
        <View style={[S.avatarRowRing, { borderColor: partnerCheckedIn ? DONE_RING : WAITING_RING }]}>
          <Avatar uri={partnerPhoto ?? undefined} name={partnerName} textSize={26} textColor="#fff" />
        </View>
      </View>
    </Pressable>
  );
}

// ── Home Screen ────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const [section, setSection] = useState<HomeSection>("home");

  if (section === "meals") {
    return <SavedMealsSection onBack={() => setSection("home")} />;
  }
  return <HomeContent onGoToMeals={() => setSection("meals")} />;
}

// ── Home Content ───────────────────────────────────────────────────────────────
function HomeContent({ onGoToMeals }: { onGoToMeals: () => void }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  // Today's Priorities carousel sizing — genuine Apple Music album-row
  // proportions: card width is derived from screen width so ~2.3 cards are
  // visible (the actual driver of the "feels like Apple Music" goal),
  // rather than a fixed pixel target — real Apple Music album tiles are a
  // perfect square, so height simply matches width. Content (icon/type
  // sizes) shrinks to fit this footprint; the footprint itself never grows
  // to fit the content. PRIORITY_OUTER_PAD matches S.content's
  // paddingHorizontal so the first card's left edge lines up with the page.
  const { width: screenWidth } = useWindowDimensions();
  const PRIORITY_OUTER_PAD  = 24;
  const PRIORITY_CARD_GAP   = 12;
  const PRIORITY_CARD_WIDTH  = (screenWidth - PRIORITY_OUTER_PAD - PRIORITY_CARD_GAP * 2) / 2.3;
  const PRIORITY_CARD_HEIGHT = PRIORITY_CARD_WIDTH;
  const { user, partner, coupleId, mode, pairWithPartner, photoListenerActive, partnerRecords, healPartnerPhoto } = useUser();
  const [homeDebugTaps, setHomeDebugTaps] = useState(0);
  const [showHomeDebug, setShowHomeDebug] = useState(false);
  const isSolo = user?.relationshipType === "solo";
  const label = getConnectionLabel(user?.relationshipType);
  const { colors, darkMode } = useTheme();
  const { goals, checkIn: checkInGoal, logWalk, deleteGoal, archiveGoal, pauseGoal, restartGoal, updateGoal, mySlot } = useGoals();
  const { savedMeals } = useSavedMeals();
  const {
    activeChallenges: allActiveChallenges, completedChallenges: allCompletedChallenges,
    logGrowTogether, pauseChallenge, resumeChallenge, restartChallenge, archiveChallenge,
  } = useChallenges();
  // Home's "Active Challenge" surfacing is compete-only — Grow Together
  // journeys are surfaced separately (see the Grow Together Today section)
  // so the two systems are never visually mixed on Home.
  const activeChallenges    = useMemo(() => allActiveChallenges.filter(c => c.mode !== "grow_together"), [allActiveChallenges]);
  const completedChallenges = useMemo(() => allCompletedChallenges.filter(c => c.mode !== "grow_together"), [allCompletedChallenges]);
  const { streak, recordActivity, freezeJustUsedToday, clearFreezeNotice } = useStreak();
  const { events } = useCalendar();
  const { myCheckIn, partnerCheckIn, submitSoloCheckIn, submitCoupleCheckIn, submitting: checkInSubmitting, reflectionViewed } = useCheckIn();
  const { notes: partnerNotes, hasUnread: notesUnread, sending: notesSending, sendNote, markRead: markNotesRead } = usePartnerNotes();
  const { snapshot: relSnapshot } = useRelationshipSnapshot();
  const { devotional, myProgress: devotMyProg, partnerProgress: devotPartnerProg, bothComplete: devotBothComplete } = useDevotional();
  const { mode: companionMode, level: compLevel, mood: compMood, currentAccessory: compAccessory, addXP, lastGain, clearLastGain, species: compSpecies, evolutionStage: compEvolutionStage, hatched: compHatched, ceremonyPhase: compCeremonyPhase, journeyStarted: compJourneyStarted, companionName: compName, shouldShowHatching, companionColor: compColor } = useCompanion();
  const {
    todayWorkout: fitnessTodayWorkout, completedDates: fitnessCompleted,
    bothDoneToday: fitnessBothDone, partnerTodayDone: fitnessPartnerDone,
    logWorkoutComplete: fitnessLogComplete, profile: fitnessProfile,
    weeklyCompletion: fitnessWeeklyCompletion, paused: fitnessPaused, archived: fitnessArchived,
    pauseFitnessJourney, resumeFitnessJourney, restartFitnessProgress, archiveFitnessJourney,
  } = useFitness();
  const { score: usScore, todayDelta: usScoreDelta, tier: usTier, addEvent: addScoreEvent } = useUsScore();
  const { completedDates: plannedCompletedDates } = usePlannedDates();

  // On every home-screen mount, do a one-shot Firestore sync of partner photos
  // to recover from any updates missed while the app was backgrounded/offline.
  React.useEffect(() => {
    healPartnerPhoto();
  }, []);

  // Real goal stats — source of truth is the goals context
  const activeGoalsCount = goals.length;
  const completedGoals   = goals.filter(g => g.progress === 100).length;
  const checkedInToday    = myCheckIn?.date === todayStr();
  const partnerCheckedIn  = partnerCheckIn?.date === todayStr();
  const orbState = checkedInToday && partnerCheckedIn ? "both" as const : (checkedInToday || partnerCheckedIn) ? "one" as const : "none" as const;
  // Calendar events for the next 7 days — derived from CalendarContext (real data only)
  const upcomingEvents = useMemo(() => {
    const results: { id: string; title: string; day: string; time: string; color: string }[] = [];
    const now = new Date();
    for (let i = 0; i <= 7; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      const dayLabel = i === 0 ? "Today" : i === 1 ? "Tomorrow"
        : d.toLocaleDateString("en-US", { weekday: "long" });
      (events[key] ?? []).forEach((ev, idx) => {
        results.push({ id: `${key}-${idx}`, title: ev.title, day: dayLabel, time: ev.time, color: ev.color });
      });
    }
    return results.slice(0, 5);
  }, [events]);

  const sortedGoals = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    const later = new Date();
    later.setDate(later.getDate() + 7);
    const sevenDaysOut = later.toISOString().split("T")[0];
    return [...goals].sort((a, b) => {
      const aDue = a.dueDate ?? a.targetDate ?? null;
      const bDue = b.dueDate ?? b.targetDate ?? null;
      const aDueSoon = aDue && aDue >= today && aDue <= sevenDaysOut;
      const bDueSoon = bDue && bDue >= today && bDue <= sevenDaysOut;
      if (aDueSoon && !bDueSoon) return -1;
      if (!aDueSoon && bDueSoon) return 1;
      if (aDueSoon && bDueSoon && aDue && bDue) return aDue.localeCompare(bDue);
      const aActive = a.lastActivityDate === today;
      const bActive = b.lastActivityDate === today;
      if (aActive && !bActive) return -1;
      if (!aActive && bActive) return 1;
      if (a.progress !== b.progress) return a.progress - b.progress;
      return (b.lastActivityDate ?? "").localeCompare(a.lastActivityDate ?? "");
    });
  }, [goals]);

  const appMode: "solo" | "couple" = user?.appMode ?? (mode === "paired" ? "couple" : "solo");
  const checkInEnabled = user?.enableDailyCheckIn !== false;
  const [showStreakModal,       setShowStreakModal]       = useState(false);

  // ── Streak sheet celebration triggers — detected here (not inside the
  // modal's JSX) so the refs persist across the modal opening/closing and
  // each celebration only ever plays once per real underlying event, not
  // once per time the sheet happens to be open. ──────────────────────────
  const prevLastActiveRef   = useRef<string | null>(null);
  const [justCompletedToday, setJustCompletedToday] = useState(false);
  const prevPersonalBestRef = useRef<number | null>(null);
  const [justSetNewRecord,   setJustSetNewRecord]   = useState(false);

  useEffect(() => {
    const isToday = streak.lastActiveDate === todayStr();
    if (prevLastActiveRef.current === null) { prevLastActiveRef.current = streak.lastActiveDate; return; }
    if (streak.lastActiveDate !== prevLastActiveRef.current && isToday) {
      setJustCompletedToday(true);
      setTimeout(() => setJustCompletedToday(false), 1200);
    }
    prevLastActiveRef.current = streak.lastActiveDate;
  }, [streak.lastActiveDate]);

  useEffect(() => {
    if (prevPersonalBestRef.current === null) { prevPersonalBestRef.current = streak.personalBest; return; }
    if (streak.personalBest > prevPersonalBestRef.current) {
      setJustSetNewRecord(true);
      setTimeout(() => setJustSetNewRecord(false), 3000);
    }
    prevPersonalBestRef.current = streak.personalBest;
  }, [streak.personalBest]);

  // Animated count-up for the Longest Streak number — only actually
  // animates on a genuine new-record transition; otherwise it just tracks
  // the real value directly (no lag on ordinary re-renders).
  const [displayedBest, setDisplayedBest] = useState(streak.personalBest);
  const bestCountAnim = useRef(new Animated.Value(streak.personalBest)).current;

  useEffect(() => {
    const id = bestCountAnim.addListener(({ value }) => setDisplayedBest(Math.round(value)));
    return () => bestCountAnim.removeListener(id);
  }, []);

  useEffect(() => {
    if (justSetNewRecord) {
      bestCountAnim.setValue(prevPersonalBestRef.current ?? streak.personalBest);
      Animated.timing(bestCountAnim, { toValue: streak.personalBest, duration: 700, easing: Easing.out(Easing.ease), useNativeDriver: false }).start();
    } else {
      bestCountAnim.setValue(streak.personalBest);
      setDisplayedBest(streak.personalBest);
    }
  }, [streak.personalBest, justSetNewRecord]);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [showCodeInput,  setShowCodeInput]  = useState(false);
  const [codeValue,      setCodeValue]      = useState("");
  const [codeError,      setCodeError]      = useState("");
  const [codeSuccess,    setCodeSuccess]    = useState<string | null>(null);
  const [codePairing,    setCodePairing]    = useState(false);
  const [coachCardDismissed, setCoachCardDismissed] = useState(false);
  const [deleteTarget,    setDeleteTarget]    = useState<Goal | null>(null);
  const [longPressTarget, setLongPressTarget] = useState<Goal | null>(null);
  const [editTarget,      setEditTarget]      = useState<Goal | null>(null);
  const S = useMemo(() => makeStyles(colors), [colors]);

  // ── Active Journeys — every long-term activity the couple has started,
  // auto-populated on Home so users never have to re-navigate into Grow
  // Together to continue something already in progress ───────────────────────
  const hasPartner = mode === "paired";
  const activeJourneys = useMemo(() => buildActiveJourneys({
    goals,
    mySlot,
    challenges: allActiveChallenges.filter(c => c.mode === "grow_together"),
    myInviteCode: user?.inviteCode ?? "",
    partnerName: partner?.name ?? "your partner",
    hasPartner,
    colors,
    devotional: devotional ? { myProgress: devotMyProg, bothComplete: devotBothComplete } : null,
    fitness: fitnessProfile ? {
      profile: fitnessProfile,
      todayWorkout: fitnessTodayWorkout,
      completedDates: fitnessCompleted,
      weeklyCompletion: fitnessWeeklyCompletion,
      partnerTodayDone: fitnessPartnerDone,
      bothDoneToday: fitnessBothDone,
      hasPartner,
      paused: fitnessPaused,
      archived: fitnessArchived,
    } : null,
  }), [
    goals, mySlot, allActiveChallenges, user?.inviteCode, partner?.name, hasPartner, colors,
    devotional, devotMyProg, devotBothComplete, fitnessProfile, fitnessTodayWorkout,
    fitnessCompleted, fitnessWeeklyCompletion, fitnessPartnerDone, fitnessBothDone,
    fitnessPaused, fitnessArchived,
  ]);

  const [journeyActionTarget, setJourneyActionTarget] = useState<ActiveJourney | null>(null);
  const [journeyConfirm, setJourneyConfirm] = useState<{ journey: ActiveJourney; action: "restart" | "leave" } | null>(null);

  // Grow Together dashboard + generic "Log Together" amount entry — ported
  // from app/(tabs)/goals.tsx so tapping a Challenge-backed journey on Home
  // opens the exact same, already-working flow.
  const [growDashChallenge, setGrowDashChallenge] = useState<Challenge | null>(null);
  const [showGrowDash,      setShowGrowDash]      = useState(false);
  const [logChallengeId,    setLogChallengeId]    = useState<string | null>(null);
  const [logAmount,         setLogAmount]         = useState(1);
  const [logAmountText,     setLogAmountText]     = useState("");
  const logChallenge = allActiveChallenges.find(c => c.id === logChallengeId);
  const isLogSave    = logChallenge?.growActivity === "save";

  const handleLogSave = async () => {
    if (!logChallengeId) return;
    const amount = isLogSave ? (parseFloat(logAmountText) || 0) : logAmount;
    if (isLogSave && amount <= 0) return;
    await logGrowTogether(logChallengeId, amount);
    setLogChallengeId(null);
  };

  const openJourney = (journey: ActiveJourney) => {
    const nav = journey.navigate;
    if (nav.type === "goal-details") {
      router.push({ pathname: "/goal-details", params: { goalId: nav.goalId } } as any);
    } else if (nav.type === "grow-dashboard") {
      setGrowDashChallenge(allActiveChallenges.find(c => c.id === nav.challengeId) ?? null);
      setShowGrowDash(true);
    } else if (nav.type === "fitness") {
      // Jump straight into today's workout — same "Home is the primary place
      // to continue" treatment as Devotional. Only fall back to the Fitness
      // overview when there's nothing to resume (rest day) or today's
      // workout is already done (workout-session has no "already complete"
      // guard, so re-entering it would let the day's session be overwritten).
      const canResumeWorkout = fitnessTodayWorkout && !fitnessTodayWorkout.isRest && !fitnessCompleted[todayStr()];
      router.push((canResumeWorkout ? "/workout-session" : "/fitness") as any);
    } else if (nav.type === "devotional") {
      router.push("/devotional" as any);
    } else if (nav.type === "home-project") {
      router.push({ pathname: "/home-project", params: { challengeId: nav.challengeId } } as any);
    } else if (nav.type === "gratitude-journey") {
      router.push({ pathname: "/gratitude-journey", params: { challengeId: nav.challengeId } } as any);
    } else {
      router.push("/marriage-journey" as any);
    }
  };

  const handleJourneyPause = (journey: ActiveJourney) => {
    if (journey.kind === "goal") pauseGoal(journey.sourceId);
    else if (journey.kind === "grow_challenge") pauseChallenge(journey.sourceId);
    else pauseFitnessJourney();
  };
  const handleJourneyResume = (journey: ActiveJourney) => {
    if (journey.kind === "goal") pauseGoal(journey.sourceId); // existing toggle
    else if (journey.kind === "grow_challenge") resumeChallenge(journey.sourceId);
    else resumeFitnessJourney();
  };
  const handleJourneyRestart = (journey: ActiveJourney) => {
    if (journey.kind === "goal") restartGoal(journey.sourceId);
    else if (journey.kind === "grow_challenge") restartChallenge(journey.sourceId);
    else restartFitnessProgress();
  };
  const handleJourneyLeave = (journey: ActiveJourney) => {
    if (journey.kind === "goal") archiveGoal(journey.sourceId);
    else if (journey.kind === "grow_challenge") archiveChallenge(journey.sourceId);
    else archiveFitnessJourney();
  };

  // ── Section stagger animations — one entry per visible home section
  // Named keys make it easy to add/remove sections without off-by-one errors.
  const SECTION_KEYS = [
    "header",      // 0
    "hero",        // 1
    "streak",      // 2
    "connection",  // 3
    "inspiration", // 4
    "challenge",   // 5
    "datecard",    // 6
    "quickactions",// 7
  ] as const;

  const staggerAnims = React.useRef(
    SECTION_KEYS.map(() => new Animated.Value(0))
  ).current;

  React.useEffect(() => {
    Animated.stagger(65, staggerAnims.map(a =>
      Animated.timing(a, { toValue: 1, duration: 220, useNativeDriver: true })
    )).start();
  }, []);

  const slideIn = (i: number): object => {
    const anim = staggerAnims[i] ?? new Animated.Value(1);
    return {
      opacity: anim,
      transform: [{
        translateY: anim.interpolate({
          inputRange: [0, 1], outputRange: [16, 0],
        }),
      }],
    };
  };

  // Couple profile photos — the emotional focal point of the screen, so
  // they get their own quiet one-time entrance: fade + 0.96→1.0 scale over
  // ~300ms, eased out rather than sprung, so it reads as understated and
  // premium rather than bouncy.
  const avatarEnter = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    Animated.timing(avatarEnter, {
      toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, []);
  const avatarEnterStyle = {
    opacity: avatarEnter,
    transform: [{
      scale: avatarEnter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }),
    }],
  };





  const triggerCodePair = async (digits: string) => {
    if (codePairing || codeSuccess) return;
    setCodePairing(true);
    setCodeError("");
    const result = await pairWithPartner(digits);
    setCodePairing(false);
    if (result.success) {
      setCodeSuccess(result.partner.name);
    } else {
      setCodeError(result.error);
    }
  };

  const dismissCoachCard = async () => {
    setCoachCardDismissed(true);
    const AsyncStorage = require("@react-native-async-storage/async-storage").default;
    await AsyncStorage.setItem("usplus_coach_welcome_dismissed", "1");
  };

  React.useEffect(() => {
    const AsyncStorage = require("@react-native-async-storage/async-storage").default;
    AsyncStorage.getItem("usplus_coach_welcome_dismissed").then((v: string | null) => {
      if (v === "1") setCoachCardDismissed(true);
    });
  }, []);

  // Partner Notes modal
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [noteReplyText, setNoteReplyText] = useState("");

  // ── Companion reactions ──────────────────────────────────────────────────────

  // Map XP source → companion reaction
  const SOURCE_REACTION: Partial<Record<string, import("../components/RelationshipCompanion").CompanionReaction>> = {
    "check-in":            "check-in",
    "devotional-section":  "devotional",
    "devotional-complete": "devotional",
    "challenge-log":       "challenge-log",
    "challenge-win":       "challenge-win",
    "date-night":          "date-night",
    "goal-progress":       "goal-complete",
    "streak-milestone":    "milestone",
    "workout-complete":    "challenge-win",
    "workout-couple":      "both-check-in",
  };

  const { unreadCount }   = useNotifications();
  const bellAnim          = React.useRef(new Animated.Value(0)).current;
  const prevUnreadRef     = React.useRef(unreadCount);

  React.useEffect(() => {
    if (unreadCount > 0 && prevUnreadRef.current === 0) {
      Animated.loop(Animated.sequence([
        Animated.timing(bellAnim, { toValue: 1,  duration: 120, useNativeDriver: true }),
        Animated.timing(bellAnim, { toValue: -1, duration: 120, useNativeDriver: true }),
        Animated.timing(bellAnim, { toValue: 1,  duration: 100, useNativeDriver: true }),
        Animated.timing(bellAnim, { toValue: 0,  duration: 100, useNativeDriver: true }),
        Animated.delay(6000),
      ]), { iterations: 4 }).start();
    }
    prevUnreadRef.current = unreadCount;
  }, [unreadCount]);

  const bellRot = bellAnim.interpolate({ inputRange: [-1, 1], outputRange: ["-18deg", "18deg"] });

  // Oscar speech bubbles — rotate every 20-40 s
  const OSCAR_MESSAGES = compName && compName !== "Us" ? [
    `${compName} is excited for today's check-in! 🐾`,
    `${compName} is cheering you both on! 💕`,
    `${compName} found a seashell today! 🐚`,
    `Let's keep our streak alive! 🔥`,
    `You two are doing amazing. 🌟`,
    `Every day together matters. ❤️`,
    `${compName} wants to see you check in! 😊`,
    `You're building something beautiful. ✨`,
  ] : [
    "I'm excited for today's check-in! 🐾",
    "I'm cheering you two on! 💕",
    "I found a seashell today! 🐚",
    "Let's keep our streak alive! 🔥",
    "You two are doing amazing! 🌟",
    "Every day together matters. ❤️",
    "One conversation closer to forever. ✨",
    "You're building something beautiful. 💫",
  ];
  const [oscarMsgIdx, setOscarMsgIdx] = React.useState(() => Math.floor(Math.random() * 8));
  React.useEffect(() => {
    const t = setInterval(() => {
      setOscarMsgIdx(i => (i + 1) % OSCAR_MESSAGES.length);
    }, 25000 + Math.random() * 15000);
    return () => clearInterval(t);
  }, []);

  type CompanionReactionT = import("../components/RelationshipCompanion").CompanionReaction;
  const [autoReaction, setAutoReaction]       = React.useState<CompanionReactionT | undefined>(undefined);
  const [greetReaction, setGreetReaction]     = React.useState<CompanionReactionT | undefined>(undefined);
  const lastGainKeyRef    = React.useRef<string | undefined>(undefined);
  const journeyStartedRef = React.useRef(compJourneyStarted);
  const prevCompLevelRef  = React.useRef(compLevel);
  const prevOrbStateRef2  = React.useRef<string>("none");

  // Auto-react when XP is earned (level-up takes priority over the source-specific reaction)
  React.useEffect(() => {
    if (!lastGain) return;
    const key = `${lastGain.source}-${lastGain.amount}-${Date.now()}`;
    if (lastGainKeyRef.current === key) return;
    lastGainKeyRef.current = key;
    if (lastGain.leveled) {
      setAutoReaction("level-up");
      const t = setTimeout(() => setAutoReaction(undefined), 4200);
      return () => clearTimeout(t);
    }
    const r = SOURCE_REACTION[lastGain.source as string] as CompanionReactionT | undefined;
    if (!r) return;
    setAutoReaction(r);
    const t = setTimeout(() => setAutoReaction(undefined), 4000);
    return () => clearTimeout(t);
  }, [lastGain]);

  // Fallback level-up detection (covers level changes not carried via lastGain.leveled)
  React.useEffect(() => {
    if (prevCompLevelRef.current !== 0 && compLevel > prevCompLevelRef.current) {
      setAutoReaction("level-up");
      const t = setTimeout(() => setAutoReaction(undefined), 4200);
      prevCompLevelRef.current = compLevel;
      return () => clearTimeout(t);
    }
    prevCompLevelRef.current = compLevel;
  }, [compLevel]);

  // When both partners complete the check-in, Oscar celebrates
  React.useEffect(() => {
    if (prevOrbStateRef2.current !== "both" && orbState === "both") {
      setAutoReaction("both-check-in");
      const t = setTimeout(() => setAutoReaction(undefined), 4200);
      prevOrbStateRef2.current = orbState;
      return () => clearTimeout(t);
    }
    prevOrbStateRef2.current = orbState;
  }, [orbState]);

  // Fitness couple XP — fires once when both complete today's workout
  const prevFitnessBothRef = React.useRef(false);
  React.useEffect(() => {
    if (!prevFitnessBothRef.current && fitnessBothDone) {
      addXP("workout-couple");
      setAutoReaction("both-check-in");
    }
    prevFitnessBothRef.current = fitnessBothDone;
  }, [fitnessBothDone]);

  // Post-journey greeting on first appearance
  React.useEffect(() => {
    if (!journeyStartedRef.current && compJourneyStarted && compHatched) {
      const t = setTimeout(() => { setGreetReaction("milestone"); }, 800);
      journeyStartedRef.current = true;
      return () => clearTimeout(t);
    }
    journeyStartedRef.current = compJourneyStarted;
  }, [compJourneyStarted, compHatched]);

  const activeCompanionReaction = greetReaction ?? autoReaction;

  // Scroll-aware dimming
  const [companionDimmed, setCompanionDimmed] = React.useState(false);
  const notesScrollRef = React.useRef<ScrollView>(null);

  const openNotesModal = () => {
    setShowNotesModal(true);
    if (notesUnread) markNotesRead();
  };

  const submitNoteReply = async () => {
    if (!noteReplyText.trim() || notesSending) return;
    const msg = noteReplyText.trim();
    setNoteReplyText("");
    await sendNote(msg);
    addScoreEvent("partner_note");
    setTimeout(() => notesScrollRef.current?.scrollToEnd({ animated: true }), 150);
  };

  // Show freeze protection notice once per session when streak was auto-saved
  React.useEffect(() => {
    if (!freezeJustUsedToday) return;
    const { Alert } = require("react-native");
    Alert.alert("Streak Protected 🔥", "You missed a day, but your streak freeze kept it alive!", [
      { text: "Nice!", onPress: clearFreezeNotice },
    ]);
  }, [freezeJustUsedToday]);

  const daysTogther = (() => {
    const dateStr = relSnapshot?.startDate ?? user?.relationshipStartDate;
    if (!dateStr) return null;
    try {
      const parsed = parseRelationshipDate(dateStr);
      if (!parsed) return null;
      const days = Math.floor((Date.now() - parsed.getTime()) / 86400000);
      return days >= 0 ? days : null;
    } catch { return null; }
  })();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Barely-there accent gradient — adapts to theme */}
      <LinearGradient
        colors={[colors.primary + "07", "transparent", colors.purple + "07"]}
        locations={[0, 0.45, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <ScrollView
        style={{ flex: 1, backgroundColor: "transparent" }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 104 }}
        onScroll={(e) => setCompanionDimmed(e.nativeEvent.contentOffset.y > 80)}
        scrollEventThrottle={80}
      >
        {/* ── Header: notification bell only — minimal, premium ── */}
        <Animated.View style={[S.header, { paddingTop: insets.top + 10 }, slideIn(0)]}>
          <View style={S.headerRight}>
            <Pressable style={S.bellBtn} onPress={() => router.push("/notifications" as any)}>
              <Animated.View style={{ transform: [{ rotate: bellRot }] }}>
                <Ionicons name="notifications-outline" size={20} color={colors.foreground} />
              </Animated.View>
              <NotificationBadge />
            </Pressable>
          </View>
        </Animated.View>

        {/* ── Couple profile photos — the Home screen's identity, horizontally
            centered directly below the header. Plays a one-time fade+scale
            entrance on mount (avatarEnterStyle); the row itself is otherwise
            static (no looping/pulsing motion). ── */}
        {mode === "paired" && (
          <Animated.View style={avatarEnterStyle}>
            <CheckInAvatarRow
              myName={user?.name ?? "You"}
              partnerName={partner?.name ?? "Partner"}
              myPhoto={user?.profilePicture}
              partnerPhoto={partner?.profilePicture}
              checkedInToday={checkedInToday}
              partnerCheckedIn={partnerCheckedIn}
              hasUnread={notesUnread}
              colors={colors}
              S={S}
              onPress={() => {
                setHomeDebugTaps(t => { const n = t + 1; if (n >= 5) { setShowHomeDebug(v => !v); return 0; } return n; });
                router.push("/us" as any);
              }}
            />
          </Animated.View>
        )}

        <View style={S.content}>
          {/* ── Debug Panel (tap avatar 5× to toggle) ── */}
          {showHomeDebug && (() => {
            const dbgCoupleId    = coupleId ?? "—";
            const myRec         = partnerRecords.find(r => r.userId === user?.inviteCode);
            const partnerRec    = partnerRecords.find(r => r.userId === partner?.inviteCode);
            const isValidUrl    = (u?: string | null) => !!u && u.startsWith("http") && u.includes("alt=media");
            return (
              <View style={{ backgroundColor: "#0a0a0a", borderRadius: 16, padding: 16, gap: 8, borderWidth: 1, borderColor: "#333", marginBottom: 4 }}>
                <Text style={{ fontSize: 11, fontWeight: "800", color: "#00E5FF", letterSpacing: 0.5 }}>DEBUG — PHOTO SYNC (tap avatar 5× to close)</Text>
                {([
                  ["My User ID",         user?.inviteCode ?? "—"],
                  ["Partner User ID",    partner?.inviteCode ?? "—"],
                  ["Couple ID",          dbgCoupleId],
                  ["Subcoll path",       dbgCoupleId !== "—" ? `couples/${dbgCoupleId}/partners` : "not paired"],
                  ["Listener Active",    photoListenerActive ? "✅ YES" : "❌ NO"],
                  ["Records loaded",     partnerRecords.length > 0 ? partnerRecords.map(r => r.userId).join(", ") : "none"],
                  ["──────────────────", "──────────────────"],
                  ["My URL (UI)",        user?.profilePicture?.slice(0, 70) ?? "—"],
                  ["My URL valid",       isValidUrl(user?.profilePicture) ? "✅ Firebase URL" : "❌ not a Firebase URL"],
                  ["My subcoll URL",     myRec?.profileImageUrl?.slice(0, 70) ?? "—"],
                  ["My updatedAt",       myRec?.profileImageUpdatedAt ? String(myRec.profileImageUpdatedAt) : "—"],
                  ["──────────────────", "──────────────────"],
                  ["Partner URL (UI)",   partner?.profilePicture?.slice(0, 70) ?? "—"],
                  ["Partner URL valid",  isValidUrl(partner?.profilePicture) ? "✅ Firebase URL" : "❌ not a Firebase URL"],
                  ["Partner subcoll URL",partnerRec?.profileImageUrl?.slice(0, 70) ?? "—"],
                  ["Partner updatedAt",  partnerRec?.profileImageUpdatedAt ? String(partnerRec.profileImageUpdatedAt) : "—"],
                ] as [string, string][]).map(([lbl, val]) => (
                  <View key={lbl} style={{ gap: 1 }}>
                    <Text style={{ fontSize: 8, fontWeight: "700", color: lbl.startsWith("──") ? "#222" : "#666", textTransform: "uppercase", letterSpacing: 0.4 }}>{lbl}</Text>
                    {!lbl.startsWith("──") && <Text style={{ fontSize: 10, color: "#bbb", fontFamily: "monospace" }} selectable>{val}</Text>}
                  </View>
                ))}
              </View>
            );
          })()}

          {/* ── Connect Partner Banner ── */}
          {mode !== "paired" && !user?.hasEverBeenPaired && (
            <Pressable
              style={[S.connectBanner, { backgroundColor: colors.card, borderColor: colors.primary + "40" }]}
              onPress={() => router.push("/pairing-screen" as any)}
            >
              <LinearGradient colors={colors.cardGradient} style={S.connectBannerGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={{ fontSize: 28 }}>❤️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[S.connectBannerTitle, { color: colors.foreground }]}>Connect with your partner</Text>
                  <Text style={[S.connectBannerSub, { color: colors.mutedForeground }]}>
                    Unlock shared goals, challenges, calendar, and date nights.
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.primary} />
              </LinearGradient>
            </Pressable>
          )}

          {/* ── Connect Your Partner (shown when not paired) ── */}
          {mode !== "paired" && (
            <View style={[S.rsCard, { gap: 14 }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 22 }}>❤️</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[S.rsHeaderTitle, { marginBottom: 2 }]}>Connect Your Partner</Text>
                  <Text style={{ fontSize: 12, color: colors.mutedForeground, fontWeight: "500", lineHeight: 17 }}>
                    Share your invite code or enter your partner's code to unlock shared goals, check-ins, household balance, and more.
                  </Text>
                </View>
              </View>

              {codeSuccess ? (
                <View style={{ backgroundColor: "#22C55E12", borderRadius: 14, paddingVertical: 18, paddingHorizontal: 16, alignItems: "center", gap: 6 }}>
                  <Text style={{ fontSize: 22 }}>❤️</Text>
                  <Text style={{ fontSize: 15, fontWeight: "800", color: "#22C55E" }}>Connected with {codeSuccess}!</Text>
                </View>
              ) : !showCodeInput ? (
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Pressable
                    style={{ flex: 1, borderRadius: 13, overflow: "hidden" }}
                    onPress={() => Share.share({ message: `Join me on Us+! Use my invite code ${user?.inviteCode} to pair with me.` })}
                  >
                    <LinearGradient
                      colors={[colors.primary, colors.purple]}
                      start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                      style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 13 }}
                    >
                      <Ionicons name="share-outline" size={15} color="#fff" />
                      <Text style={{ fontSize: 14, fontWeight: "700", color: "#fff" }}>Share Code</Text>
                    </LinearGradient>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, borderRadius: 13, borderWidth: 1.5, borderColor: colors.primary + "50", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 13 }}
                    onPress={() => setShowCodeInput(true)}
                  >
                    <Ionicons name="keypad-outline" size={15} color={colors.primary} />
                    <Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>Enter Code</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  <TextInput
                    style={{
                      borderRadius: 14, borderWidth: 1.5, paddingVertical: 13, paddingHorizontal: 16,
                      fontSize: 26, fontWeight: "800", letterSpacing: 12, textAlign: "center",
                      backgroundColor: colors.background, color: colors.foreground,
                      borderColor: codeError ? "#EF444460" : colors.border + "60",
                    }}
                    placeholder="0000"
                    placeholderTextColor={colors.mutedForeground + "60"}
                    value={codeValue}
                    onChangeText={t => {
                      const d = t.replace(/\D/g, "").slice(0, 4);
                      setCodeValue(d);
                      setCodeError("");
                      if (d.length === 4) triggerCodePair(d);
                    }}
                    keyboardType="number-pad"
                    maxLength={4}
                    editable={!codePairing}
                    autoFocus
                  />
                  {codePairing && (
                    <ActivityIndicator size="small" color={colors.primary} style={{ alignSelf: "center" }} />
                  )}
                  {!!codeError && (
                    <Text style={{ fontSize: 12, color: "#EF4444", textAlign: "center" }}>{codeError}</Text>
                  )}
                  <Pressable onPress={() => { setShowCodeInput(false); setCodeValue(""); setCodeError(""); }}>
                    <Text style={{ fontSize: 12, color: colors.mutedForeground, textAlign: "center" }}>Cancel</Text>
                  </Pressable>
                </View>
              )}

              {!codeSuccess && !showCodeInput && user?.inviteCode && (
                <Text style={{ fontSize: 11, color: colors.mutedForeground, textAlign: "center" }}>
                  Your code: <Text style={{ fontWeight: "800", color: colors.foreground, letterSpacing: 3 }}>{user.inviteCode}</Text>
                </Text>
              )}
            </View>
          )}

          {/* ── Today's Priorities ── */}
          {/* Daily Check-In is a pulse-check, not a "journey" (no progress/
              day-count), so it stays its own simple row. Everything else is
              auto-populated from every currently-active Goal / grow_together
              Challenge / Fitness journey — see lib/activeJourneys.ts. */}
          <Animated.View style={slideIn(1)}>
          {(() => {
            const checkInRows: { key: string; icon: string; title: string; status: string; onPress: () => void; badge?: "ready" }[] = [];

            if (mode === "paired" && checkInEnabled) {
              const bothCheckedIn = checkedInToday && partnerCheckedIn;
              checkInRows.push({
                key: "checkin",
                icon: "heart-outline",
                title: "Daily Check-In",
                status: bothCheckedIn ? "You're both checked in."
                  : checkedInToday ? "Waiting for your partner to check in…"
                  : "Complete today's check-in",
                onPress: () => bothCheckedIn ? router.push("/check-in-reflection" as any)
                  : checkedInToday ? router.push("/check-in-answers" as any)
                  : setShowCheckInModal(true),
                badge: bothCheckedIn && !reflectionViewed ? "ready" : undefined,
              });
            }

            if (checkInRows.length === 0 && activeJourneys.length === 0) return null;

            return (
              <View>
                <Text style={{ fontSize: 10, fontWeight: "800", color: colors.mutedForeground, letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 10 }}>
                  TODAY'S PRIORITIES
                </Text>
                {/* Apple Music album-row style: fixed square cards (~2.3
                    visible), native momentum scroll + snap, next card
                    partially cut off on the right to invite swiping. No
                    dots/indicators — the peeking card is the only cue. */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  decelerationRate="fast"
                  snapToInterval={PRIORITY_CARD_WIDTH + PRIORITY_CARD_GAP}
                  snapToAlignment="start"
                  style={{ marginHorizontal: -PRIORITY_OUTER_PAD }}
                  contentContainerStyle={{ paddingHorizontal: PRIORITY_OUTER_PAD, gap: PRIORITY_CARD_GAP }}
                >
                  {checkInRows.map((row, i) => (
                    <PriorityCard
                      key={row.key}
                      icon={row.icon}
                      color={PRIORITY_ACCENT.pink}
                      title={row.title}
                      statusText={row.status}
                      onPress={row.onPress}
                      badge={row.badge}
                      width={PRIORITY_CARD_WIDTH}
                      height={PRIORITY_CARD_HEIGHT}
                      S={S}
                      index={i}
                    />
                  ))}
                  {activeJourneys.map((journey, i) => (
                    <ActiveJourneyCard
                      key={journey.id}
                      journey={journey}
                      S={S}
                      width={PRIORITY_CARD_WIDTH}
                      height={PRIORITY_CARD_HEIGHT}
                      onPress={() => openJourney(journey)}
                      onLongPress={() => setJourneyActionTarget(journey)}
                      index={checkInRows.length + i}
                    />
                  ))}
                </ScrollView>
              </View>
            );
          })()}
          </Animated.View>

          {/* ── Today's Inspiration ── */}
          {/* +10px on top of the section's shared 28px gap (marginBottom
              here, not a change to S.content's gap) — extra breathing room
              specifically between the priorities carousel and this card,
              without affecting the consistent spacing used everywhere else
              on the Home screen. */}
          <Animated.View style={[slideIn(2), { marginTop: 10 }]}>
          <InspirationCard />
          </Animated.View>

          {/* ── Relationship Streak ── */}
          {mode === "paired" && (
            // marginBottom gives the now-floating nav bar real breathing
            // room beneath this (typically last) section, instead of the
            // content feeling compressed right up against it.
            <Animated.View style={[slideIn(3), { marginBottom: 22 }]}>
              <RelationshipStreakCard onPress={() => setShowStreakModal(true)} />
            </Animated.View>
          )}

          {/* ── Oscar: integrated companion card — hidden in beta ── */}
          {ENABLE_COMPANIONS && companionMode === "companion" && compHatched && (
            <View style={{
              backgroundColor: colors.card, borderRadius: 24,
              borderWidth: 1, borderColor: colors.border + "40",
              shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.06, shadowRadius: 14, elevation: 4,
              alignItems: "center", paddingVertical: 16, paddingHorizontal: 12, marginBottom: 12,
            }}>
              {/* Speech bubble */}
              <View style={{
                backgroundColor: colors.background, borderRadius: 14,
                borderWidth: 1, borderColor: colors.border + "60",
                paddingHorizontal: 14, paddingVertical: 8, marginBottom: 8, maxWidth: "88%",
                shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
              }}>
                <Text style={{ fontSize: 12.5, color: colors.foreground + "CC", textAlign: "center", lineHeight: 19, fontWeight: "500" }}>
                  {OSCAR_MESSAGES[oscarMsgIdx % OSCAR_MESSAGES.length]}
                </Text>
              </View>
              {/* Speech bubble tail */}
              <View style={{
                width: 0, height: 0, marginTop: -1, marginBottom: 4,
                borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 7,
                borderLeftColor: "transparent", borderRightColor: "transparent",
                borderTopColor: colors.border + "60",
              }} />
              {/* Companion */}
              <RelationshipCompanion
                size="medium"
                level={compLevel}
                mood={compMood}
                accessory={compAccessory}
                species={compSpecies}
                evolutionStage={compEvolutionStage}
                reaction={activeCompanionReaction}
                companionColor={compColor}
                onPress={() => {
                  clearLastGain();
                  setGreetReaction(undefined);
                  router.push("/companion" as any);
                }}
              />
              <Text style={{ fontSize: 10, color: colors.mutedForeground + "80", marginTop: 4, fontWeight: "600" }}>
                Tap to visit {compName && compName !== "Us" ? compName : "your companion"}
              </Text>
            </View>
          )}

          <Animated.View style={slideIn(4)}>

          {/* ── Upcoming Date / Calendar Event ── */}
          {upcomingEvents.length > 0 && (() => {
            const ev = upcomingEvents[0];
            return (
              <Pressable
                onPress={() => router.push("/calendar" as any)}
                style={{
                  backgroundColor: colors.card, borderRadius: 20, marginBottom: 12,
                  borderWidth: 1, borderColor: colors.border + "50",
                  shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
                  shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
                  flexDirection: "row", alignItems: "center", padding: 16, gap: 12,
                }}
              >
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: (ev.color || colors.primary) + "20", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="calendar-outline" size={20} color={ev.color || colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 10, fontWeight: "800", color: (ev.color || colors.primary) + "BB", letterSpacing: 1, textTransform: "uppercase", marginBottom: 2 }}>
                    UPCOMING — {ev.day.toUpperCase()}
                  </Text>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground }} numberOfLines={1}>{ev.title}</Text>
                  {ev.time ? <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 1 }}>{ev.time}</Text> : null}
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground + "60"} />
              </Pressable>
            );
          })()}
          </Animated.View>

        </View>
      </ScrollView>

      {/* ── Check-In Modal ── */}
      {appMode === "solo" ? (
        <SoloCheckInModal
          visible={showCheckInModal}
          onClose={() => setShowCheckInModal(false)}
          onSubmit={(mood, focus) => { Vibration.vibrate([0, 30, 60, 30]); submitSoloCheckIn(mood, focus); addXP("check-in"); addScoreEvent("check_in"); setShowCheckInModal(false); }}
          submitting={checkInSubmitting}
          colors={colors}
          S={S}
        />
      ) : (
        <CoupleCheckInModal
          visible={showCheckInModal}
          onClose={() => setShowCheckInModal(false)}
          onSubmit={(mood, wantsSupport, dailyQ) => {
            Vibration.vibrate([0, 30, 60, 30]);
            const connection: ConnectionLevel =
              mood === "great" || mood === "good" ? "connected" :
              mood === "okay" ? "neutral" : "distant";
            submitCoupleCheckIn(mood, connection, "neutral", dailyQ, wantsSupport);
            addXP("check-in");
            addScoreEvent("check_in");
            setShowCheckInModal(false);
          }}
          submitting={checkInSubmitting}
          partnerName={partner?.name ?? ""}
          colors={colors}
          S={S}
        />
      )}

      {/* ── Goal Action Sheet ── */}
      <GoalActionSheet
        goal={longPressTarget}
        visible={!!longPressTarget}
        onClose={() => setLongPressTarget(null)}
        onView={() => { setLongPressTarget(null); router.push("/goals" as any); }}
        onEdit={() => { setEditTarget(longPressTarget); setLongPressTarget(null); }}
        onPause={() => { if (longPressTarget) pauseGoal(longPressTarget.id); setLongPressTarget(null); }}
        onArchive={() => { if (longPressTarget) archiveGoal(longPressTarget.id); setLongPressTarget(null); }}
        onDelete={() => { setDeleteTarget(longPressTarget); setLongPressTarget(null); }}
        colors={colors}
        S={S}
      />

      {/* ── Delete Goal Confirmation ── */}
      <DeleteGoalModal
        goal={deleteTarget}
        visible={!!deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => { if (deleteTarget) { deleteGoal(deleteTarget.id); setDeleteTarget(null); } }}
        S={S}
      />

      {/* ── Quick Edit ── */}
      <QuickEditModal
        goal={editTarget}
        visible={!!editTarget}
        onClose={() => setEditTarget(null)}
        onSave={updates => { if (editTarget) updateGoal(editTarget.id, updates); }}
        colors={colors}
        S={S}
      />

      {/* ── Active Journey management (long-press action sheet + confirm) ── */}
      <ActiveJourneyActionSheet
        journey={journeyActionTarget}
        visible={!!journeyActionTarget}
        onClose={() => setJourneyActionTarget(null)}
        onView={() => { if (journeyActionTarget) openJourney(journeyActionTarget); setJourneyActionTarget(null); }}
        onPause={() => { if (journeyActionTarget) handleJourneyPause(journeyActionTarget); setJourneyActionTarget(null); }}
        onResume={() => { if (journeyActionTarget) handleJourneyResume(journeyActionTarget); setJourneyActionTarget(null); }}
        onRestart={() => { if (journeyActionTarget) setJourneyConfirm({ journey: journeyActionTarget, action: "restart" }); setJourneyActionTarget(null); }}
        onLeave={() => { if (journeyActionTarget) setJourneyConfirm({ journey: journeyActionTarget, action: "leave" }); setJourneyActionTarget(null); }}
        colors={colors}
        S={S}
      />
      <JourneyConfirmModal
        visible={!!journeyConfirm}
        title={
          journeyConfirm?.action === "restart" ? "Restart Journey?"
          : "Leave Journey?"
        }
        message={
          journeyConfirm?.action === "restart" ? "This wipes all progress and history back to a clean slate. This can't be undone."
          : "This removes it from Today's Priorities. You can start a new one anytime from Grow Together."
        }
        confirmLabel={journeyConfirm?.action === "restart" ? "Restart" : "Leave"}
        onCancel={() => setJourneyConfirm(null)}
        onConfirm={() => {
          if (journeyConfirm) {
            if (journeyConfirm.action === "restart") handleJourneyRestart(journeyConfirm.journey);
            else handleJourneyLeave(journeyConfirm.journey);
          }
          setJourneyConfirm(null);
        }}
        S={S}
      />

      {/* ── Grow Together dashboard — same flow as app/(tabs)/goals.tsx ── */}
      <GrowTogetherDashboard
        visible={showGrowDash}
        challenge={growDashChallenge}
        colors={colors}
        onClose={() => setShowGrowDash(false)}
        onLog={() => {
          setShowGrowDash(false);
          if (growDashChallenge) { setLogAmount(1); setLogAmountText(""); setLogChallengeId(growDashChallenge.id); }
        }}
        onMenu={() => setShowGrowDash(false)}
      />

      {/* ── Generic "Log Together" amount entry — ported from goals.tsx ── */}
      <Modal visible={!!logChallengeId} animationType="slide" transparent onRequestClose={() => setLogChallengeId(null)}>
        <Pressable style={journeyLogStyles.overlay} onPress={() => setLogChallengeId(null)}>
          <Pressable style={[journeyLogStyles.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
            <View style={[journeyLogStyles.handle, { backgroundColor: colors.border + "80" }]} />
            <Text style={[journeyLogStyles.title, { color: colors.foreground }]}>Log Progress</Text>
            {logChallenge && <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center" }}>{logChallenge.title}</Text>}

            {isLogSave ? (
              <View style={[journeyLogStyles.optionRow, { borderColor: colors.primary + "60" }]}>
                <Text style={{ fontSize: 20, fontWeight: "900", color: colors.primary }}>$</Text>
                <TextInput
                  style={{ flex: 1, fontSize: 20, fontWeight: "900", color: colors.foreground, paddingVertical: 8 }}
                  value={logAmountText}
                  onChangeText={setLogAmountText}
                  placeholder="0"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="number-pad"
                  autoFocus
                  returnKeyType="done"
                />
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>
                {[1, 3, 5, 10].map(n => (
                  <Pressable
                    key={n}
                    style={[journeyLogStyles.optionRow, { flex: 1, justifyContent: "center", backgroundColor: logAmount === n ? colors.primary + "18" : colors.card, borderColor: logAmount === n ? colors.primary : colors.border + "40" }]}
                    onPress={() => setLogAmount(n)}
                  >
                    <Text style={{ fontSize: 16, fontWeight: "800", color: logAmount === n ? colors.primary : colors.mutedForeground }}>+{n}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <Pressable style={{ borderRadius: 16, overflow: "hidden" }} onPress={handleLogSave}>
              <LinearGradient colors={[colors.primary, colors.purple]} style={journeyLogStyles.startBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={journeyLogStyles.startBtnText}>Save</Text>
              </LinearGradient>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Partner Notes Modal ── */}
      <Modal visible={showNotesModal} animationType="slide" transparent onRequestClose={() => setShowNotesModal(false)}>
        <KeyboardAvoidingView style={S.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={[S.modalSheet, { gap: 0, maxHeight: "88%" }]}>
            <View style={S.modalHandle} />
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16, gap: 10 }}>
              <Text style={{ fontSize: 22 }}>💌</Text>
              <Text style={[S.modalTitle, { marginBottom: 0, flex: 1 }]}>Notes Between Us</Text>
              <Pressable onPress={() => setShowNotesModal(false)} style={S.goalBackBtn}>
                <Ionicons name="close" size={18} color={colors.foreground} />
              </Pressable>
            </View>
            {partnerNotes.length === 0 ? (
              <View style={{ alignItems: "center", paddingVertical: 32, gap: 8 }}>
                <Text style={{ fontSize: 40 }}>💌</Text>
                <Text style={{ fontSize: 15, color: colors.foreground, fontWeight: "700" }}>No notes yet</Text>
                <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", lineHeight: 20 }}>
                  Send your partner a private note — encouraging words, gratitude, or just a little reminder you're thinking of them.
                </Text>
              </View>
            ) : (
              <ScrollView
                ref={notesScrollRef}
                showsVerticalScrollIndicator={false}
                style={{ flexGrow: 0 }}
                contentContainerStyle={{ gap: 10, paddingBottom: 4 }}
                onContentSizeChange={() => notesScrollRef.current?.scrollToEnd({ animated: false })}
              >
                {partnerNotes.map(note => {
                  const isMe = note.senderCode === user?.inviteCode;
                  return (
                    <View key={note.id} style={[S.noteMsgRow, isMe ? S.noteMsgRowMe : S.noteMsgRowThem]}>
                      <View style={[S.noteMsgBubble, isMe ? S.noteMsgBubbleMe : { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
                        {!isMe && (
                          <Text style={[S.noteMsgSender, { color: colors.primary }]}>{note.senderName}</Text>
                        )}
                        <Text style={[S.noteMsgText, { color: isMe ? "#fff" : colors.foreground }]}>{note.message}</Text>
                        <Text style={[S.noteMsgTime, { color: isMe ? "rgba(255,255,255,0.65)" : colors.mutedForeground }]}>
                          {formatNoteTime(note.timestamp)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
            <View style={[S.noteInputRow, { borderTopColor: colors.border + "40" }]}>
              <TextInput
                style={[S.noteInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border + "50" }]}
                placeholder="Write a note…"
                placeholderTextColor={colors.mutedForeground}
                value={noteReplyText}
                onChangeText={setNoteReplyText}
                multiline
                maxLength={500}
                returnKeyType="default"
              />
              <Pressable
                style={[S.noteSendBtn, (!noteReplyText.trim() || notesSending) && { opacity: 0.4 }]}
                onPress={submitNoteReply}
                disabled={!noteReplyText.trim() || notesSending}
              >
                <LinearGradient colors={[colors.primary, colors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={S.noteSendBtnGrad}>
                  <Ionicons name="send" size={16} color="#fff" />
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Streak Modal — the Relationship Streak card's full detail page.
          Deliberately minimal: two stats, one encouragement line, and the
          calendar as the primary focus — no title bar (X to close instead),
          no per-row stat clutter, no milestone list (milestones are now
          celebrated automatically as they're earned — see
          RelationshipStreakCard's MilestoneCelebration). ── */}
      <Modal visible={showStreakModal} animationType="slide" transparent onRequestClose={() => setShowStreakModal(false)}>
        <Pressable style={S.modalOverlay} onPress={() => setShowStreakModal(false)}>
          <Pressable style={[S.modalSheet, { gap: 0, maxHeight: "88%" }]} onPress={e => e.stopPropagation()}>
            <View style={S.modalHandle} />
            <Pressable
              onPress={() => setShowStreakModal(false)}
              hitSlop={10}
              style={{ position: "absolute", top: 16, right: 20, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="close" size={16} color={colors.mutedForeground} />
            </Pressable>

            {/* Content only mounts while the sheet is actually open, so the
                flame/trophy's idle animation loops fully stop (their
                useEffect cleanup runs on unmount) rather than continuing to
                tick in the background while the sheet is closed. */}
            {showStreakModal && (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 28, paddingBottom: 32, gap: 24 }}>
              {/* Stats row — current streak (left) / longest streak (right),
                  exactly two stats, generously spaced, nothing else. */}
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1, alignItems: "center", gap: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <AnimatedStreakFlame size={40} active={streak.personal > 0} celebrate={justCompletedToday} />
                    <Text style={{ fontSize: 34, fontWeight: "800", color: colors.foreground, letterSpacing: -1 }}>{streak.personal}</Text>
                  </View>
                  <Text style={{ fontSize: 13, color: colors.mutedForeground, fontWeight: "600" }}>Current Streak</Text>
                </View>
                <View style={{ width: 1, height: 44, backgroundColor: colors.border + "50" }} />
                <View style={{ flex: 1, alignItems: "center", gap: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <AnimatedStreakTrophy size={40} celebrate={justSetNewRecord} />
                    <Text style={{ fontSize: 34, fontWeight: "800", color: colors.foreground, letterSpacing: -1 }}>{displayedBest}</Text>
                  </View>
                  <Text style={{ fontSize: 13, color: colors.mutedForeground, fontWeight: "600" }}>Longest Streak</Text>
                </View>
              </View>

              {/* Encouragement banner — one subtle rotating line */}
              <View style={{
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
                backgroundColor: colors.primary + "0E", borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16,
              }}>
                <Text style={{ fontSize: 13 }}>{ENCOURAGEMENT_MESSAGES[Math.floor(Date.now() / 86_400_000) % ENCOURAGEMENT_MESSAGES.length].emoji}</Text>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.primary, textAlign: "center", flexShrink: 1 }}>
                  {ENCOURAGEMENT_MESSAGES[Math.floor(Date.now() / 86_400_000) % ENCOURAGEMENT_MESSAGES.length].text}
                </Text>
              </View>

              {/* Calendar — the primary, largest section of the sheet */}
              <MonthCalendar history={streak.history ?? []} colors={colors} />
            </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Oscar is now integrated inline in the scroll content above — no floating overlay */}

      {/* ── Hatching Ceremony — hidden in beta (companion XP still accumulates) ── */}
      {ENABLE_COMPANIONS && (
        <HatchingCeremony
          visible={
            mode === "paired" &&
            companionMode === "companion" &&
            !!compSpecies &&
            (
              (!compHatched && compCeremonyPhase !== null) ||
              shouldShowHatching
            )
          }
        />
      )}
    </View>
  );
}

// ── Saved Meal Card ────────────────────────────────────────────────────────────
function SavedMealCard({
  meal, expanded, onToggle, onUnsave, onGroceryList, colors, S,
}: {
  meal:          SavedMeal;
  expanded:      boolean;
  onToggle:      () => void;
  onUnsave:      () => void;
  onGroceryList: () => void;
  colors:        ThemeColors;
  S:             ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={S.smCard}>
      <Pressable style={S.smCardHeader} onPress={onToggle}>
        <View style={S.smCardLeft}>
          <Text style={{ fontSize: 34 }}>{meal.emoji ?? "🍽️"}</Text>
          <View style={{ flex: 1 }}>
            <Text style={S.smCardName}>{meal.name}</Text>
            <View style={S.smCardMeta}>
              {!!meal.prepTime && (
                <View style={S.smMetaBadge}>
                  <Ionicons name="time-outline" size={11} color={colors.mutedForeground} />
                  <Text style={S.smMetaText}>{meal.prepTime}</Text>
                </View>
              )}
              {meal.calories != null && (
                <View style={S.smMetaBadge}>
                  <Text style={S.smMetaText}>{meal.calories} cal</Text>
                </View>
              )}
              {meal.protein != null && (
                <View style={S.smMetaBadge}>
                  <Ionicons name="barbell-outline" size={11} color="#22C55E" />
                  <Text style={[S.smMetaText, { color: "#22C55E" }]}>{meal.protein}g protein</Text>
                </View>
              )}
            </View>
          </View>
        </View>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.mutedForeground} />
      </Pressable>

      {meal.categories.length > 0 && (
        <View style={S.smCatRow}>
          {meal.categories.map(cat => (
            <View key={cat} style={S.smCatPill}>
              <Text style={S.smCatText}>{cat.replace("-", " ")}</Text>
            </View>
          ))}
        </View>
      )}

      {!!meal.description && <Text style={S.smDesc}>{meal.description}</Text>}

      {expanded && (
        <View style={{ gap: 20 }}>
          {meal.ingredients.length > 0 && (
            <View>
              <Text style={S.smSectionLabel}>INGREDIENTS</Text>
              {meal.ingredients.map((ing, i) => (
                <View key={i} style={S.smIngRow}>
                  <View style={S.smIngDot} />
                  <Text style={S.smIngText}>{ing}</Text>
                </View>
              ))}
            </View>
          )}
          {meal.instructions.length > 0 && (
            <View>
              <Text style={S.smSectionLabel}>INSTRUCTIONS</Text>
              {meal.instructions.map((step, i) => (
                <View key={i} style={S.smStepRow}>
                  <View style={S.smStepNum}>
                    <Text style={S.smStepNumText}>{i + 1}</Text>
                  </View>
                  <Text style={S.smStepText}>{step}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      <View style={S.smCardActions}>
        {expanded && meal.ingredients.length > 0 && (
          <Pressable style={S.smActionBtn} onPress={onGroceryList}>
            <Ionicons name="list-outline" size={14} color={colors.primary} />
            <Text style={[S.smActionText, { color: colors.primary }]}>Grocery List</Text>
          </Pressable>
        )}
        <View style={{ flex: 1 }} />
        <Pressable style={S.smUnsaveBtn} onPress={onUnsave}>
          <Ionicons name="bookmark" size={14} color="#EF4444" />
          <Text style={S.smUnsaveText}>Remove</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ── Saved Meals Section ────────────────────────────────────────────────────────
function SavedMealsSection({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { savedMeals, unsaveMeal } = useSavedMeals();
  const S = useMemo(() => makeStyles(colors), [colors]);

  type Cat = "all" | MealCategory;
  const CATEGORIES: { id: Cat; label: string; emoji: string }[] = [
    { id: "all",          label: "All",          emoji: "✨" },
    { id: "breakfast",    label: "Breakfast",    emoji: "🌅" },
    { id: "lunch",        label: "Lunch",        emoji: "☀️" },
    { id: "dinner",       label: "Dinner",       emoji: "🌙" },
    { id: "snack",        label: "Snacks",       emoji: "🍎" },
    { id: "high-protein", label: "High Protein", emoji: "💪" },
    { id: "family",       label: "Family",       emoji: "👨‍👩‍👧" },
    { id: "budget",       label: "Budget",       emoji: "💰" },
  ];

  const [activeCategory,      setActiveCategory]      = useState<Cat>("all");
  const [expandedId,          setExpandedId]          = useState<string | null>(null);
  const [groceryMealId,       setGroceryMealId]       = useState<string | null>(null);
  const [checkedIngredients,  setCheckedIngredients]  = useState<Set<string>>(new Set());

  const filteredMeals = activeCategory === "all"
    ? savedMeals
    : savedMeals.filter(m => m.categories.includes(activeCategory));

  const groceryMeal = savedMeals.find(m => m.id === groceryMealId);

  const toggleIngredient = (ing: string) => {
    setCheckedIngredients(prev => {
      const next = new Set(prev);
      next.has(ing) ? next.delete(ing) : next.add(ing);
      return next;
    });
  };

  const goToCoach = () => {
    onBack();
    (router as any).push("/fitness");
  };

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 104 }}
      >
        <View style={[S.msHeader, { paddingTop: insets.top + 16 }]}>
          <Pressable onPress={onBack} style={S.msBackBtn}>
            <Ionicons name="arrow-back" size={20} color={colors.foreground} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={S.msTitle}>Saved Meals</Text>
            <Text style={S.msSub}>Recipes and meal ideas from your Us+ Coach</Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 16, gap: 8 }}
          style={{ marginBottom: 4 }}
        >
          {CATEGORIES.map(cat => {
            const active = activeCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[S.smCatTab, active && S.smCatTabActive]}
                onPress={() => setActiveCategory(cat.id)}
              >
                <Text style={[S.smCatTabText, active && S.smCatTabTextAct]}>
                  {cat.emoji} {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={S.msContent}>
          {filteredMeals.length === 0 ? (
            <View style={S.emptyState}>
              <LinearGradient colors={[colors.primary + "20", colors.accent + "20"]} style={S.emptyIcon}>
                <Ionicons name="bookmark-outline" size={32} color={colors.primary} />
              </LinearGradient>
              <Text style={S.emptyTitle}>No saved meals yet</Text>
              <Text style={S.emptySub}>
                {activeCategory === "all"
                  ? "Ask your coach for meal ideas and save your favorites here."
                  : `No ${CATEGORIES.find(c => c.id === activeCategory)?.label.toLowerCase()} meals saved yet.`}
              </Text>
              <Pressable style={S.emptyBtn} onPress={goToCoach}>
                <LinearGradient colors={[colors.primary, colors.accent]} style={S.emptyBtnGrad}>
                  <Ionicons name="sparkles-outline" size={16} color="#fff" />
                  <Text style={S.emptyBtnText}>Ask Coach For Recipes</Text>
                </LinearGradient>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 16 }}>
              {filteredMeals.map(meal => (
                <SavedMealCard
                  key={meal.id}
                  meal={meal}
                  expanded={expandedId === meal.id}
                  onToggle={() => setExpandedId(prev => prev === meal.id ? null : meal.id)}
                  onUnsave={() => {
                    unsaveMeal(meal.id);
                    if (expandedId === meal.id) setExpandedId(null);
                  }}
                  onGroceryList={() => {
                    setCheckedIngredients(new Set());
                    setGroceryMealId(meal.id);
                  }}
                  colors={colors}
                  S={S}
                />
              ))}
              <Pressable style={[S.emptyBtn, { marginTop: 8 }]} onPress={goToCoach}>
                <LinearGradient colors={[colors.primary, colors.accent]} style={S.emptyBtnGrad}>
                  <Ionicons name="sparkles-outline" size={16} color="#fff" />
                  <Text style={S.emptyBtnText}>Ask Coach For More Recipes</Text>
                </LinearGradient>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Grocery List Modal */}
      <Modal
        visible={!!groceryMealId}
        animationType="slide"
        transparent
        onRequestClose={() => setGroceryMealId(null)}
      >
        <Pressable style={S.modalOverlay} onPress={() => setGroceryMealId(null)}>
          <Pressable style={[S.modalSheet, { gap: 0 }]} onPress={e => e.stopPropagation()}>
            <View style={S.modalHandle} />
            <Text style={[S.modalTitle, { marginBottom: 4 }]}>
              {groceryMeal?.emoji ?? "🛒"} Grocery List
            </Text>
            <Text style={[S.msSub, { marginBottom: 16 }]}>{groceryMeal?.name}</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 360 }}>
              {(groceryMeal?.ingredients ?? []).map((ing, i) => (
                <Pressable key={i} style={S.glRow} onPress={() => toggleIngredient(ing)}>
                  <View style={[S.glCheckbox, checkedIngredients.has(ing) && S.glCheckboxChecked]}>
                    {checkedIngredients.has(ing) && (
                      <Ionicons name="checkmark" size={12} color="#fff" />
                    )}
                  </View>
                  <Text style={[S.glText, checkedIngredients.has(ing) && S.glTextDone]}>
                    {ing}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable style={[S.cancelBtn, { marginTop: 16 }]} onPress={() => setGroceryMealId(null)}>
              <Text style={S.cancelBtnText}>Done</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  // ── Home ──
  header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "flex-end", paddingHorizontal: 24, paddingBottom: 6 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatarStack: { flexDirection: "row", alignItems: "center" },
  avatarInitial: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: c.background, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarLetter: { fontSize: 16, fontWeight: "800", color: "#fff" },
  bellBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.card, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  content: { paddingHorizontal: 24, gap: 28 },
  connectBanner: { borderRadius: 18, borderWidth: 1, overflow: "hidden" },
  connectBannerGrad: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
  connectBannerTitle: { fontSize: 14, fontWeight: "800" },
  connectBannerSub: { fontSize: 12, lineHeight: 18, marginTop: 2 },
  scoreCard: { borderRadius: 24, padding: 22, shadowColor: c.primary, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 20, elevation: 8 },
  scorePill: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.2)", alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, gap: 6, marginBottom: 18 },
  scorePillText: { color: "#fff", fontSize: 11, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
  scoreRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  scoreValue: { fontSize: 50, fontWeight: "800", color: "#fff", lineHeight: 54 },
  scoreMax: { fontSize: 15, color: "rgba(255,255,255,0.8)", fontWeight: "500", marginBottom: 6 },
  scoreSubtitle: { color: "rgba(255,255,255,0.9)", fontSize: 13, fontWeight: "500", marginTop: 4 },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(255,255,255,0.15)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "600" },
  quickAction: { width: 96, alignItems: "center", paddingVertical: 14, paddingHorizontal: 8, backgroundColor: c.card, borderRadius: 16, gap: 8, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.03, shadowRadius: 12, elevation: 2 },
  qaIcon: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  qaLabel: { fontSize: 11, fontWeight: "600", color: c.foreground, textAlign: "center", lineHeight: 15 },
  checkFilled: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  checkEmpty: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: c.border },
  // Home meals preview
  mealsEmpty: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: c.card, borderRadius: 16, padding: 16, borderWidth: 1, borderStyle: "dashed", borderColor: c.border },
  mealsEmptyTitle: { fontSize: 14, fontWeight: "700", color: c.foreground },
  mealsEmptySub: { fontSize: 12, color: c.mutedForeground, marginTop: 2 },
  mealItem: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: c.card, borderRadius: 14, padding: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 8, elevation: 2 },
  mealIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  mealName: { fontSize: 14, fontWeight: "700", color: c.foreground },
  mealNote: { fontSize: 12, color: c.mutedForeground, marginTop: 1 },
  mealTime: { fontSize: 11, fontWeight: "600", color: c.mutedForeground },
  // Events
  eventCard: { width: 220, backgroundColor: c.card, borderRadius: 18, padding: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 14, elevation: 3, borderWidth: 1, borderColor: c.border + "50" },
  eventTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 },
  dayPill: { backgroundColor: c.surface, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  dayPillText: { fontSize: 11, fontWeight: "700", color: c.foreground },
  eventTitle: { fontSize: 15, fontWeight: "700", color: c.foreground, marginBottom: 4 },
  eventTime: { fontSize: 12, fontWeight: "500", color: c.mutedForeground },
  goalCard: { backgroundColor: c.card, borderRadius: 18, padding: 11, gap: 5, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 14, elevation: 2 },
  goalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  goalTitle: { fontSize: 15, fontWeight: "700", color: c.foreground, flexShrink: 1 },
  goalPct: { fontSize: 13, fontWeight: "700" },

  // ── Today's Priorities carousel card (Apple Music album-row style) ──
  // Always this one fixed dark charcoal, regardless of category or app
  // theme (same convention as the Today's Inspiration card) — color is
  // never a background fill here, only a ~12% tint behind the icon tile;
  // title/subtitle stay fixed white/soft-gray so every card reads
  // identically except for its icon and accent color. Soft shadow only, no
  // outer glow. Compact padding/type sizes so a square card sized for
  // ~2.3-per-row still has comfortable internal breathing room.
  // justify-between so the icon anchors the top and the title/subtitle
  // block anchors the bottom, regardless of the fixed card height.
  // Theme-aware surface: an elevated soft light card in light mode, the
  // unchanged fixed charcoal card in dark mode — see homeCard* tokens in
  // constants/semanticTokens.ts. The thin hairline border only appears in
  // light mode (homeCardBorderWidth = 0 in dark) so the dark card stays
  // borderless exactly as before.
  priorityCard: {
    backgroundColor: c.homeCardCheckInBg, borderRadius: 24, padding: 12,
    justifyContent: "space-between",
    borderWidth: c.homeCardBorderWidth, borderColor: c.homeCardBorderSoft,
    shadowColor: c.homeCardShadow, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 3,
  },
  priorityIconTile: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  // Bigger/bolder title vs. a smaller, lighter-weight, dimmer subtitle —
  // more size AND weight AND opacity contrast between the two than before,
  // matching Apple's typographic hierarchy (a clearly primary label over a
  // clearly secondary caption, not two similar-weight lines).
  priorityTitle:    { fontSize: 16, fontWeight: "800", color: c.homeCardText, letterSpacing: -0.2 },
  prioritySubtitle: { fontSize: 10, fontWeight: "400", color: c.homeCardSubtitle, marginTop: 2, lineHeight: 12.5 },

  // ── Weekly mini-bars on score card ──
  weeklyRow: { flexDirection: "row", gap: 4, marginTop: 16, height: 32 },
  weeklyCol: { flex: 1, alignItems: "center", gap: 4 },
  weeklyTrack: { flex: 1, width: "100%", backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 4, justifyContent: "flex-end", overflow: "hidden" },
  weeklyBar: { width: "100%", backgroundColor: "rgba(255,255,255,0.7)", borderRadius: 4 },
  weeklyLabel: { fontSize: 8, color: "rgba(255,255,255,0.6)", fontWeight: "600" },

  // ── Partner Status Card ──
  partnerCard: { backgroundColor: c.card, borderRadius: 20, padding: 18, gap: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 14, elevation: 2, borderWidth: 1, borderColor: c.border + "50" },
  partnerCardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  partnerCardIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  partnerCardTitle: { fontSize: 14, fontWeight: "700", color: c.foreground, flex: 1 },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#22C55E" },
  onlineText: { fontSize: 11, fontWeight: "600", color: "#22C55E" },
  partnerStatsGrid: { flexDirection: "row", alignItems: "center" },
  partnerStat: { flex: 1, alignItems: "center", gap: 2 },
  partnerStatValue: { fontSize: 15, fontWeight: "800", color: c.foreground },
  partnerStatLabel: { fontSize: 10, fontWeight: "600", color: c.mutedForeground, textAlign: "center" },
  partnerStatDivider: { width: 1, height: 32, backgroundColor: c.border + "80" },
  partnerEmptyText: { fontSize: 13, color: c.mutedForeground, textAlign: "center" },
  partnerPairBtn: { borderRadius: 14, overflow: "hidden" },
  partnerPairBtnGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14 },
  partnerPairBtnText: { fontSize: 14, fontWeight: "700", color: "#fff" },

  // ── Active Challenges Widget ──
  cwCard: { backgroundColor: c.card, borderRadius: 18, padding: 16, gap: 12, shadowColor: c.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 14, elevation: 4, borderWidth: 1, borderColor: c.accent + "22" },
  cwHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  cwIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  cwTitle: { flex: 1, fontSize: 14, fontWeight: "700", color: c.foreground },
  cwMore: { fontSize: 11, color: c.mutedForeground, fontWeight: "600" },
  cwName: { fontSize: 12, fontWeight: "600", color: c.foreground },
  cwProg: { fontSize: 12, color: c.mutedForeground },
  cwTrack: { height: 6, borderRadius: 3, backgroundColor: c.border + "60", overflow: "hidden" },
  cwFill: { height: 6, borderRadius: 3 },
  cwFooter: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  cwPill: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: c.surface, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  cwPillText: { fontSize: 11, color: c.mutedForeground, fontWeight: "500" },

  // ── Team Progress Card ──
  teamProgressCard: { backgroundColor: c.card, borderRadius: 20, padding: 18, gap: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 14, elevation: 2, borderWidth: 1, borderColor: c.border + "50" },
  teamProgressRow: { flexDirection: "row", alignItems: "center" },
  teamProgressStat: { flex: 1, alignItems: "center", gap: 4 },
  teamProgressValue: { fontSize: 22, fontWeight: "800" },
  teamProgressLabel: { fontSize: 10, fontWeight: "600", color: c.mutedForeground, textAlign: "center", lineHeight: 14 },
  teamProgressDivider: { width: 1, height: 40, backgroundColor: c.border + "80" },
  teamProgressDividerH: { height: 1, backgroundColor: c.border + "60" },
  activityGraph: { flexDirection: "row", gap: 4, height: 60 },
  activityCol: { flex: 1, alignItems: "center", gap: 4 },
  activityTrack: { flex: 1, width: "100%", backgroundColor: c.surface, borderRadius: 4, justifyContent: "flex-end", overflow: "hidden" },
  activityBar: { width: "100%", borderRadius: 4 },
  activityLabel: { fontSize: 9, color: c.mutedForeground, fontWeight: "600" },

  // ── Meals / Saved Meals Section ──
  msHeader:  { flexDirection: "row", alignItems: "center", paddingHorizontal: 24, paddingBottom: 20, gap: 12 },
  msBackBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.card, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  msTitle:   { fontSize: 22, fontWeight: "800", color: c.foreground },
  msSub:     { fontSize: 12, fontWeight: "500", color: c.mutedForeground, marginTop: 2 },
  msContent: { paddingHorizontal: 24, paddingBottom: 20 },
  emptyState:    { alignItems: "center", paddingVertical: 48, gap: 12 },
  emptyIcon:     { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" },
  emptyTitle:    { fontSize: 18, fontWeight: "800", color: c.foreground },
  emptySub:      { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 20, maxWidth: 260 },
  emptyBtn:      { borderRadius: 14, overflow: "hidden", marginTop: 4 },
  emptyBtnGrad:  { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 24, paddingVertical: 14 },
  emptyBtnText:  { fontSize: 15, fontWeight: "700", color: "#fff" },
  // Saved meal cards
  smCard:         { backgroundColor: c.card, borderRadius: 20, padding: 16, gap: 12, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 14, elevation: 2, borderWidth: 1, borderColor: c.border + "50" },
  smCardHeader:   { flexDirection: "row", alignItems: "flex-start" },
  smCardLeft:     { flexDirection: "row", alignItems: "flex-start", gap: 12, flex: 1 },
  smCardName:     { fontSize: 16, fontWeight: "800", color: c.foreground, lineHeight: 22, flexShrink: 1 },
  smCardMeta:     { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 5 },
  smMetaBadge:    { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: c.surface, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  smMetaText:     { fontSize: 11, fontWeight: "600", color: c.mutedForeground },
  smCatRow:       { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  smCatPill:      { backgroundColor: c.primary + "15", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  smCatText:      { fontSize: 10, fontWeight: "700", color: c.primary, textTransform: "uppercase", letterSpacing: 0.3 },
  smDesc:         { fontSize: 13, color: c.mutedForeground, lineHeight: 19, fontWeight: "500" },
  smSectionLabel: { fontSize: 10, fontWeight: "800", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 8 },
  smIngRow:       { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 6 },
  smIngDot:       { width: 6, height: 6, borderRadius: 3, backgroundColor: c.primary, marginTop: 7, flexShrink: 0 },
  smIngText:      { flex: 1, fontSize: 13, color: c.foreground, fontWeight: "500", lineHeight: 19 },
  smStepRow:      { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 8 },
  smStepNum:      { width: 22, height: 22, borderRadius: 11, backgroundColor: c.primary + "20", alignItems: "center", justifyContent: "center", marginTop: 1, flexShrink: 0 },
  smStepNumText:  { fontSize: 11, fontWeight: "800", color: c.primary },
  smStepText:     { flex: 1, fontSize: 13, color: c.foreground, fontWeight: "500", lineHeight: 20 },
  smCardActions:  { flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: c.border + "50", paddingTop: 10, marginTop: 4 },
  smActionBtn:    { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: c.primary + "12" },
  smActionText:   { fontSize: 12, fontWeight: "700" },
  smUnsaveBtn:    { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  smUnsaveText:   { fontSize: 12, fontWeight: "600", color: "#EF4444" },
  // Grocery list modal
  glRow:              { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.border + "40" },
  glCheckbox:         { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: c.border, alignItems: "center", justifyContent: "center", marginTop: 1, flexShrink: 0 },
  glCheckboxChecked:  { backgroundColor: "#22C55E", borderColor: "#22C55E" },
  glText:             { flex: 1, fontSize: 14, color: c.foreground, fontWeight: "500", lineHeight: 20 },
  glTextDone:         { textDecorationLine: "line-through" as const, color: c.mutedForeground },
  // Category filter tabs
  smCatTab:      { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: c.border + "60", backgroundColor: c.card },
  smCatTabActive: { backgroundColor: c.primary, borderColor: c.primary },
  smCatTabText:   { fontSize: 12, fontWeight: "700", color: c.mutedForeground },
  smCatTabTextAct: { color: "#fff" },
  // Modal
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  modalSheet: { backgroundColor: c.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, gap: 12 },
  // Today's Question trims the generous multi-step padding down ~15-20% —
  // one big centered question needs less chrome than a form-style step.
  modalSheetCompact: { paddingTop: 18, paddingBottom: 28 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, alignSelf: "center", marginBottom: 8 },
  modalTitle: { fontSize: 20, fontWeight: "800", color: c.foreground, marginBottom: 4 },
  fieldLabel: { fontSize: 12, fontWeight: "700", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5 },
  input: { backgroundColor: c.card, borderRadius: 14, padding: 14, fontSize: 15, color: c.foreground, borderWidth: 1, borderColor: c.border + "60" },
  modalBtns: { flexDirection: "row", gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, padding: 16, borderRadius: 14, backgroundColor: c.card, alignItems: "center", borderWidth: 1, borderColor: c.border + "60" },
  cancelBtnText: { fontSize: 15, fontWeight: "700", color: c.foreground },
  confirmBtn: { flex: 1, borderRadius: 14, overflow: "hidden" },
  confirmGrad: { padding: 16, alignItems: "center" },
  confirmBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
  // Coach welcome card
  coachWelcomeCard: { borderRadius: 20, padding: 18, flexDirection: "row", gap: 12, shadowColor: c.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 6 },
  coachWelcomeAvatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(255,255,255,0.25)", alignItems: "center", justifyContent: "center" },
  coachWelcomeName: { fontSize: 16, fontWeight: "800", color: "#fff", marginBottom: 4 },
  coachWelcomeMsg: { fontSize: 13, color: "rgba(255,255,255,0.9)", lineHeight: 19, marginBottom: 10 },
  coachWelcomeBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.22)", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, alignSelf: "flex-start" },
  coachWelcomeBtnText: { fontSize: 12, fontWeight: "700", color: "rgba(255,255,255,0.92)" },
  // ── Daily Check-In Card ──
  ciCard: { backgroundColor: c.card, borderRadius: 20, padding: 18, gap: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 14, elevation: 2, borderWidth: 1, borderColor: c.border + "50" },
  ciHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  ciHeaderIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  ciHeaderTitle: { flex: 1, fontSize: 15, fontWeight: "700", color: c.foreground },
  ciDoneBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#22C55E18", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99 },
  ciDoneBadgeText: { fontSize: 11, fontWeight: "700", color: "#22C55E" },
  ciPromptText: { fontSize: 14, color: c.mutedForeground, fontWeight: "500" },
  ciCheckInBtn: { borderRadius: 14, overflow: "hidden" },
  ciCheckInBtnGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14 },
  ciCheckInBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
  // Mood grid in modal
  ciMoodGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  ciMoodBtn: { flexBasis: "30%", flexGrow: 1, alignItems: "center", gap: 6, paddingVertical: 14, backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border + "50" },
  ciMoodLabel: { fontSize: 11, fontWeight: "700", color: c.foreground, textAlign: "center" },
  // Daily question in modal
  ciQuestionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  // No border/container — the question itself is the focal point.
  ciQuestionText:  { fontSize: 32, fontWeight: "800", lineHeight: 39, textAlign: "center", letterSpacing: -0.4, paddingHorizontal: 4, marginVertical: 6 },
  ciQuestionHint:  { fontSize: 13, textAlign: "center", lineHeight: 19 },
  // "Need a Little Extra Love?" screen — heading first, so the ask is
  // obvious before the eye even reaches the reassurance copy.
  loveHeading:     { fontSize: 21, fontWeight: "800", textAlign: "center", letterSpacing: -0.3 },
  loveKicker:      { fontSize: 13, fontWeight: "600", textAlign: "center", marginTop: 2 },
  loveQuestion:    { fontSize: 17, fontWeight: "600", lineHeight: 24, textAlign: "center", marginTop: 10 },
  loveReassurance: { fontSize: 12.5, lineHeight: 18, textAlign: "center", marginTop: 10 },
  loveSentWrap:    { alignItems: "center", paddingVertical: 20, gap: 8 },
  loveSentHeart:   { fontSize: 56 },
  loveSentText:    { fontSize: 16, fontWeight: "700", textAlign: "center", lineHeight: 22, paddingHorizontal: 12 },
  loveDoneText:    { fontSize: 13, fontWeight: "700" },
  // Both partners row
  ciBothRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  ciPersonBox: { flex: 1, alignItems: "center", gap: 6, padding: 12, backgroundColor: c.surface, borderRadius: 16 },
  ciPersonLabel: { fontSize: 11, fontWeight: "700", color: c.mutedForeground, textTransform: "uppercase", letterSpacing: 0.5 },
  ciMoodName: { fontSize: 13, fontWeight: "700", color: c.foreground },
  ciNoteText: { fontSize: 11, color: c.mutedForeground, textAlign: "center", lineHeight: 16 },
  ciDivider: { width: 1, backgroundColor: c.border + "60", alignSelf: "stretch" },
  ciWaitingText: { fontSize: 11, fontWeight: "600", color: c.mutedForeground, textAlign: "center" },
  // Suggestion banner
  ciSuggestionBanner: { flexDirection: "row", alignItems: "flex-start", gap: 8, backgroundColor: "#F59E0B12", borderWidth: 1, borderColor: "#F59E0B30", borderRadius: 12, padding: 12 },
  ciSuggestionText: { flex: 1, fontSize: 12, color: c.foreground, fontWeight: "600", lineHeight: 17 },

  // ── Check-in avatar row (standalone, no card) ──
  avatarRowWrap:   { flexDirection: "row", alignItems: "center", justifyContent: "center", width: "100%", marginTop: 2, marginBottom: 8 },
  // Softer, more diffused glow — low opacity, gentle offset, wider radius —
  // so the photos stand out from the background without reading as a hard,
  // "elevated card" drop-shadow.
  avatarRowShadow: { borderRadius: 50, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 14, elevation: 4 },
  // ~9% larger than before (92 → 100) and a touch thicker border (3 → 4px).
  avatarRowRing:   { width: 100, height: 100, borderRadius: 50, borderWidth: 4, overflow: "hidden", backgroundColor: c.card },
  avatarRowBadge:  { position: "absolute", top: -2, right: -2, width: 17, height: 17, borderRadius: 9, backgroundColor: "#EF4444", borderWidth: 2 },
  // ── Relationship Pulse Card ──
  // ── Relationship Snapshot Card ──
  rsCard: { backgroundColor: c.card, borderRadius: 20, padding: 14, gap: 10, shadowColor: c.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3, borderWidth: 1, borderColor: c.primary + "18" },
  rsHeaderTitle: { fontSize: 14, fontWeight: "800", color: c.foreground },
  // ── Household Balance Card ──
  hbCard: { backgroundColor: c.card, borderRadius: 18, padding: 14, gap: 10, shadowColor: "#22C55E", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 2, borderWidth: 1, borderColor: "#22C55E18" },
  hbHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  hbTitle: { flex: 1, fontSize: 14, fontWeight: "700", color: c.foreground },
  hbRow: { flexDirection: "row", gap: 16 },
  hbPerson: { flex: 1, gap: 4 },
  hbName: { fontSize: 12, fontWeight: "700", color: c.foreground },
  hbBarTrack: { height: 6, borderRadius: 3, backgroundColor: c.border + "60", overflow: "hidden" },
  hbBarFill: { height: 6, borderRadius: 3 },
  hbPct: { fontSize: 11, fontWeight: "600", color: c.mutedForeground },
  // ── Relationship Check-In Modal ──
  rciStepRow: { flexDirection: "row", gap: 5, alignSelf: "center" },
  rciStepDot: { width: 16, height: 3, borderRadius: 1.5, backgroundColor: c.border + "90" },
  rciStepDotActive: { backgroundColor: c.primary },
  rciDisclaimer: { fontSize: 13, color: c.mutedForeground, fontStyle: "italic", lineHeight: 18 },
  rciOptionRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: c.border + "60", backgroundColor: c.surface },
  rciOptionLabel: { flex: 1, fontSize: 15, fontWeight: "500", color: c.foreground },
  rciRadio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: c.border, alignItems: "center", justifyContent: "center" },
  rciRadioFill: { width: 10, height: 10, borderRadius: 5 },

  // ── Premium Home: Hero Card ──
  heroCard:          { backgroundColor: c.card, borderRadius: 28, padding: 26, overflow: "hidden", borderWidth: 1, borderColor: c.border + "60", shadowColor: c.primary, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.10, shadowRadius: 28, elevation: 8 },
  heroTopLabel:      { fontSize: 10, fontWeight: "800", letterSpacing: 1.8, textTransform: "uppercase" as const, color: c.mutedForeground, marginBottom: 20 },
  heroIconWrap:      { width: 72, height: 72, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  heroTitle:         { fontSize: 22, fontWeight: "800", letterSpacing: -0.5, marginBottom: 7 },
  heroDesc:          { fontSize: 13, fontWeight: "500", lineHeight: 20 },
  heroCta:           { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, paddingVertical: 15 },
  heroCtaText:       { fontSize: 15, fontWeight: "800", color: "#fff" },
  // ── Check-In Hero: Paired Partner Display ──
  heroPartnerRow:    { flexDirection: "row", alignItems: "flex-start", justifyContent: "center", gap: 16, marginBottom: 24, marginTop: 4 },
  heroPartnerItem:   { alignItems: "center", gap: 8, flex: 1 },
  heroPartnerAvatar: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center", borderWidth: 2.5, borderColor: c.border + "50", overflow: "hidden" as const },
  heroPartnerName:   { fontSize: 13, fontWeight: "700", textAlign: "center" as const },
  heroPartnerStatus: { fontSize: 11, fontWeight: "600", textAlign: "center" as const },
  heroQuestion:      { fontSize: 17, fontWeight: "700", textAlign: "center" as const, letterSpacing: -0.3, marginBottom: 22 },
  heroMicrocopy:     { fontSize: 13, fontWeight: "500", lineHeight: 20, textAlign: "center" as const, marginBottom: 20, paddingHorizontal: 8 },
  heroBigCta:        { borderRadius: 16, overflow: "hidden" as const },
  heroBigCtaGrad:    { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 17 },
  heroBigCtaText:    { fontSize: 16, fontWeight: "800", color: "#fff" },
  // ── Today's Journey Section ──
  journeyCard:    { backgroundColor: c.card, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: c.border + "50", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 12, elevation: 3 },
  journeyHeader:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between" as const, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 6 },
  journeyLabel:   { fontSize: 10, fontWeight: "800", letterSpacing: 1.4, textTransform: "uppercase" as const },
  journeyRow:     { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 18, paddingVertical: 13 },
  journeyIconWrap:{ width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  journeyTitle:   { fontSize: 14, fontWeight: "700" },
  journeyStatus:  { fontSize: 12, fontWeight: "600" },
  // ── Relationship Summary ──
  summaryCard:     { flexDirection: "row", backgroundColor: c.card, borderRadius: 20, paddingVertical: 22, paddingHorizontal: 8, borderWidth: 1, borderColor: c.border + "50", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 12, elevation: 3 },
  summaryItem:     { flex: 1, alignItems: "center", gap: 6 },
  summaryLabelRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 2 },
  // Compact stat pills (home screen)
  statPill:        { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1 },
  statPillValue:   { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  statPillLabel:   { fontSize: 10, fontWeight: "600", marginTop: 1 },
  summaryValue:    { fontSize: 26, fontWeight: "900", letterSpacing: -0.8 },
  summaryLabel:    { fontSize: 10, fontWeight: "700", textTransform: "uppercase" as const, letterSpacing: 0.4, textAlign: "center" as const },
  summaryDivider:  { width: 1, marginVertical: 10 },
  // ── Devotional entry card ──
  devotCard:          { borderRadius: 18, padding: 18, borderWidth: 1, overflow: "hidden", shadowColor: c.purple, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 4 },
  devotIcon:          { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  devotTitle:         { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  devotSub:           { fontSize: 12, fontWeight: "500" },
  devotProgressPip:   { height: 3, borderRadius: 2 },

  // ── Swipeable Goal Card ──
  swipeEdit:       { width: 80, backgroundColor: c.primary, alignItems: "center", justifyContent: "center", gap: 4, borderTopLeftRadius: 18, borderBottomLeftRadius: 18 },
  swipeArchive:    { width: 80, backgroundColor: "#F59E0B", alignItems: "center", justifyContent: "center", gap: 4 },
  swipeDelete:     { width: 80, backgroundColor: "#EF4444", alignItems: "center", justifyContent: "center", gap: 4, borderTopRightRadius: 18, borderBottomRightRadius: 18 },
  swipeActionText: { fontSize: 11, fontWeight: "700", color: "#fff" },

  // ── Goals Empty State ──
  goalsEmptyCard:    { backgroundColor: c.card, borderRadius: 20, padding: 24, alignItems: "center", gap: 10, borderWidth: 1, borderStyle: "dashed" as const, borderColor: c.border },
  goalsEmptyTitle:   { fontSize: 17, fontWeight: "800", color: c.foreground },
  goalsEmptySub:     { fontSize: 13, color: c.mutedForeground, textAlign: "center", lineHeight: 20 },
  goalsEmptyBtn:     { borderRadius: 14, overflow: "hidden", marginTop: 4 },
  goalsEmptyBtnGrad: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 24, paddingVertical: 14 },
  goalsEmptyBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
  goalCardPaused:  { opacity: 0.65 },
  goalPausedBadge: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 2 },
  goalPausedText:  { fontSize: 10, fontWeight: "700", color: "#F59E0B" },
  goalDueDateText: { fontSize: 11, color: c.mutedForeground, fontWeight: "500" },

  // ── Goal Action Sheet ──
  asOverlay:   { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  asSheet:     { backgroundColor: c.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 40, overflow: "hidden" },
  asHandle:    { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, alignSelf: "center", marginVertical: 14 },
  asHeader:    { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 14 },
  asTitle:     { fontSize: 16, fontWeight: "700", color: c.foreground, flex: 1 },
  asDivider:   { height: 1, backgroundColor: c.border + "60" },
  asRow:       { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  asRowText:   { fontSize: 16, fontWeight: "500" },
  asSeparator: { height: 8, backgroundColor: c.surface },
  asCancel:    { paddingVertical: 16, alignItems: "center" },
  asCancelText: { fontSize: 16, fontWeight: "700", color: c.foreground },

  // ── Delete Confirm Modal ──
  dmOverlay:    { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.5)", paddingHorizontal: 24 },
  dmBox:        { backgroundColor: c.background, borderRadius: 24, padding: 24, width: "100%", gap: 12, shadowColor: "#000", shadowOffset: { width: 0, height: 20 }, shadowOpacity: 0.2, shadowRadius: 40, elevation: 20 },
  dmIconWrap:   { width: 60, height: 60, borderRadius: 30, backgroundColor: "#EF444420", alignItems: "center", justifyContent: "center", alignSelf: "center" },
  dmTitle:      { fontSize: 20, fontWeight: "800", color: c.foreground, textAlign: "center" },
  dmMessage:    { fontSize: 14, color: c.mutedForeground, textAlign: "center", lineHeight: 20 },
  dmBtns:       { flexDirection: "row", gap: 12, marginTop: 8 },
  dmCancel:     { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: c.card, alignItems: "center", borderWidth: 1, borderColor: c.border + "60" },
  dmCancelText: { fontSize: 15, fontWeight: "700", color: c.foreground },
  dmConfirm:    { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "#EF4444", alignItems: "center" },
  dmConfirmText: { fontSize: 15, fontWeight: "700", color: "#fff" },

  // ── Quick Edit Chips ──
  qeChip:          { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: c.border + "60", backgroundColor: c.card },
  qeChipActive:    { backgroundColor: c.primary, borderColor: c.primary },
  qeChipText:      { fontSize: 13, fontWeight: "600", color: c.mutedForeground },
  qeChipTextActive: { color: "#fff" },
  // ── Partner Notes card ──
  notesCard:         { backgroundColor: c.card, borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: c.primary + "18", shadowColor: c.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3 },
  notesCardHeader:   { flexDirection: "row" as const, alignItems: "center", gap: 10 },
  notesCardIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: "#F4724A12", alignItems: "center" as const, justifyContent: "center" as const },
  notesCardTitle:    { flex: 1, fontSize: 15, fontWeight: "700" as const },
  notesBadge:        { backgroundColor: "#EF4444", borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  notesBadgeText:    { fontSize: 10, fontWeight: "800" as const, color: "#fff", letterSpacing: 0.5 },
  notesPreview:      { gap: 4 },
  notesPreviewMsg:   { fontSize: 14, fontWeight: "500" as const, lineHeight: 20, fontStyle: "italic" as const },
  notesPreviewMeta:  { fontSize: 12, fontWeight: "500" as const },
  notesEmpty:        { fontSize: 13, fontWeight: "500" as const, lineHeight: 19 },
  notesReplyBtn:     { borderRadius: 12, overflow: "hidden" as const },
  notesReplyBtnGrad: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 6, paddingVertical: 11 },
  notesReplyBtnText: { fontSize: 14, fontWeight: "700" as const, color: "#fff" },
  // Notes modal chat
  noteMsgRow:       { flexDirection: "row" as const },
  noteMsgRowMe:     { justifyContent: "flex-end" as const },
  noteMsgRowThem:   { justifyContent: "flex-start" as const },
  noteMsgBubble:    { maxWidth: "78%", borderRadius: 16, padding: 12, borderWidth: 1, gap: 4 },
  noteMsgBubbleMe:  { backgroundColor: c.primary, borderColor: c.primary },
  noteMsgSender:    { fontSize: 11, fontWeight: "700" as const },
  noteMsgText:      { fontSize: 14, fontWeight: "500" as const, lineHeight: 20 },
  noteMsgTime:      { fontSize: 11, fontWeight: "400" as const },
  noteInputRow:     { flexDirection: "row" as const, alignItems: "flex-end", gap: 10, paddingTop: 12, marginTop: 8, borderTopWidth: 1 },
  noteInput:        { flex: 1, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, maxHeight: 100 },
  noteSendBtn:      { width: 44, height: 44, borderRadius: 12, overflow: "hidden" as const },
  noteSendBtnGrad:  { flex: 1, alignItems: "center" as const, justifyContent: "center" as const },
  goalBackBtn:     { width: 36, height: 36, borderRadius: 10, backgroundColor: c.card, borderWidth: 1, borderColor: c.border + "50", alignItems: "center" as const, justifyContent: "center" as const },
});
