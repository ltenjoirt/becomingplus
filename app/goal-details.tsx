import React, { useState, useMemo, useEffect } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Modal,
  TextInput, Alert, ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useGoals, Goal } from "../context/GoalsContext";
import { useUser } from "../context/UserContext";
import { useTheme } from "../context/ThemeContext";
import { useNotifications } from "../context/NotificationsContext";
import { scheduleGoalSpecificReminder, cancelGoalReminder } from "../lib/notificationService";
import { ProgressBar } from "../components/ui";
import { ThemeColors } from "../constants/Themes";

function fmtTime(hour: number, minute: number): string {
  const ampm     = hour < 12 ? "AM" : "PM";
  const displayH = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  const displayM = String(minute).padStart(2, "0");
  return `${displayH}:${displayM} ${ampm}`;
}

function buildTimeSlots(startH: number, endH: number): { hour: number; minute: number }[] {
  const slots: { hour: number; minute: number }[] = [];
  for (let h = startH; h < endH; h++) {
    for (const m of [0, 15, 30, 45]) slots.push({ hour: h, minute: m });
  }
  return slots;
}

type DetailReminderPeriod = "morning" | "afternoon" | "evening" | "custom";

const DETAIL_REMINDER_PERIODS: {
  id: DetailReminderPeriod;
  label: string;
  icon: "sunny-outline" | "partly-sunny-outline" | "moon-outline" | "time-outline";
  defaultHour: number;
  startH: number; endH: number;
}[] = [
  { id: "morning",   label: "Morning",   icon: "sunny-outline",        defaultHour: 8,  startH: 5,  endH: 12 },
  { id: "afternoon", label: "Afternoon", icon: "partly-sunny-outline", defaultHour: 13, startH: 12, endH: 17 },
  { id: "evening",   label: "Evening",   icon: "moon-outline",         defaultHour: 19, startH: 17, endH: 24 },
  { id: "custom",    label: "Custom",    icon: "time-outline",         defaultHour: 9,  startH: 0,  endH: 24 },
];

function periodFromHour(h: number): DetailReminderPeriod {
  if (h >= 5 && h < 12)  return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17)            return "evening";
  return "custom";
}

function getStreak(goal: Goal): { value: number; label: string } | null {
  switch (goal.type) {
    case "prayer":
    case "meditation":
      return { value: goal.currentStreak ?? 0, label: "day streak" };
    case "date-night":
      return { value: goal.dateStreak ?? 0, label: "dates in a row" };
    case "walk":
      return { value: goal.walkStreak ?? 0, label: (goal.walkStreak ?? 0) === 1 ? "week" : "weeks" };
    default:
      return null;
  }
}

function formatDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function GoalDetailsScreen() {
  const { goalId } = useLocalSearchParams<{ goalId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { goals, updateGoalPlan, updateGoalReminder, archiveGoal, updateGoal,
          updateProgress, checkIn, initiateSharedGoal, logWalk, addContribution } = useGoals();
  const { user, mode } = useUser();
  const { preferences } = useNotifications();
  const S = useMemo(() => makeStyles(colors), [colors]);

  const goal = goals.find(g => g.id === goalId);

  const [generating, setGenerating]         = useState(false);
  const [showReminder, setShowReminder]     = useState(false);
  const [showEditModal, setShowEditModal]   = useState(false);
  const [showLogModal, setShowLogModal]     = useState(false);
  const [editTitle, setEditTitle]           = useState("");
  const [reminderPeriod, setReminderPeriod] = useState<DetailReminderPeriod>("morning");
  const [reminderHour,   setReminderHour]   = useState(8);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [contribution, setContribution] = useState("");

  useEffect(() => {
    if (goal && !goal.plan && !generating) {
      generatePlan();
    }
  }, [goal?.id]);

  const generatePlan = async () => {
    if (!goal || generating) return;
    setGenerating(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.EXPO_PUBLIC_ANTHROPIC_API_KEY ?? "",
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 500,
          messages: [{
            role: "user",
            content: `Create a brief roadmap for a couple's shared goal: "${goal.title}". Return JSON only with these fields:
- summary: Why this goal matters for a couple (2 sentences, max 70 words)
- steps: Array of exactly 5 specific action steps (each max 14 words)
- milestones: Array of exactly 3 milestone checkpoints to celebrate (each max 12 words)
No markdown. No explanation. Only valid JSON.`,
          }],
        }),
      });
      const json = await res.json();
      const text: string = json.content?.[0]?.text?.trim() ?? "";
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (parsed.summary && Array.isArray(parsed.steps) && Array.isArray(parsed.milestones)) {
          updateGoalPlan(goal.id, {
            summary:    parsed.summary,
            steps:      parsed.steps,
            milestones: parsed.milestones,
          });
        }
      }
    } catch {}
    setGenerating(false);
  };

  const handleSaveReminder = () => {
    if (!goal) return;
    updateGoalReminder(goal.id, { frequency: "daily", hour: reminderHour, minute: reminderMinute });
    const quiet = preferences.quietHoursEnabled
      ? { enabled: true, start: preferences.quietHoursStart, end: preferences.quietHoursEnd }
      : undefined;
    scheduleGoalSpecificReminder(
      { ...goal, reminder: { frequency: "daily", hour: reminderHour, minute: reminderMinute } },
      user?.name ?? "You",
      quiet,
    ).catch(() => {});
    setShowReminder(false);
  };

  const openReminderModal = () => {
    const r = goal?.reminder;
    const h = r?.hour ?? 8;
    const m = r?.minute ?? 0;
    setReminderHour(h);
    setReminderMinute(m);
    setReminderPeriod(periodFromHour(h));
    setShowReminder(true);
  };

  const openEditModal = () => {
    setEditTitle(goal?.title ?? "");
    setShowEditModal(true);
  };

  const handleSaveEdit = () => {
    if (!goal || !editTitle.trim()) return;
    updateGoal(goal.id, { title: editTitle.trim() });
    setShowEditModal(false);
  };

  const handleArchive = () => {
    Alert.alert("Archive Goal?", "This goal will be archived and removed from your active list.", [
      { text: "Cancel", style: "cancel" },
      { text: "Archive", style: "destructive", onPress: () => {
        archiveGoal(goal!.id);
        router.back();
      }},
    ]);
  };

  const handleLogProgress = () => {
    if (!goal) return;
    switch (goal.type) {
      case "prayer":
      case "meditation":
        checkIn(goal.id);
        Alert.alert("Logged!", "Great consistency. Keep it up!");
        break;
      case "date-night":
        initiateSharedGoal(goal.id);
        break;
      case "walk":
        logWalk(goal.id);
        Alert.alert("Walk Logged!", "Great job staying active!");
        break;
      default:
        setShowLogModal(true);
    }
  };

  if (!goal) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center", gap: 12 }}>
        <Text style={{ color: colors.mutedForeground, fontSize: 15 }}>Goal not found.</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 15 }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const streak = getStreak(goal);
  const hasReminder = goal.reminder?.frequency && goal.reminder.frequency !== "none";
  const reminderLabel = (() => {
    if (!hasReminder) return "Set Reminder";
    const h = goal.reminder!.hour ?? 8;
    const m = goal.reminder!.minute ?? 0;
    let p = "Evening";
    if (h >= 5 && h < 12)  p = "Morning";
    else if (h >= 12 && h < 17) p = "Afternoon";
    return `${p} • ${fmtTime(h, m)}`;
  })();
  const isSavings = goal.type === "savings";

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>

        {/* Hero */}
        <LinearGradient
          colors={goal.gradientColors as [string, string]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={[S.hero, { paddingTop: insets.top + 12 }]}
        >
          <View style={S.heroNav}>
            <Pressable onPress={() => router.back()} hitSlop={12} style={S.heroNavBtn}>
              <Ionicons name="chevron-back" size={22} color="rgba(255,255,255,0.9)" />
            </Pressable>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable onPress={openEditModal} style={S.heroNavBtn}>
                <Ionicons name="pencil-outline" size={18} color="rgba(255,255,255,0.9)" />
              </Pressable>
              <Pressable onPress={handleArchive} style={S.heroNavBtn}>
                <Ionicons name="archive-outline" size={18} color="rgba(255,255,255,0.9)" />
              </Pressable>
            </View>
          </View>

          <View style={S.heroBody}>
            <Text style={S.heroEmoji}>{goal.emoji}</Text>
            <Text style={S.heroTitle}>{goal.title}</Text>
            <View style={S.heroStats}>
              <View style={S.heroStat}>
                <Text style={S.heroStatVal}>{goal.type === "savings" ? `$${(goal.currentAmount ?? 0).toLocaleString()}` : `${goal.progress}%`}</Text>
                <Text style={S.heroStatLbl}>{goal.type === "savings" ? "saved" : "progress"}</Text>
              </View>
              {streak && (
                <View style={S.heroStat}>
                  <Text style={S.heroStatVal}>{streak.value}</Text>
                  <Text style={S.heroStatLbl}>{streak.label}</Text>
                </View>
              )}
              {(goal.type === "prayer" || goal.type === "meditation") && (
                <View style={S.heroStat}>
                  <Text style={S.heroStatVal}>{goal.totalSessions ?? 0}</Text>
                  <Text style={S.heroStatLbl}>sessions</Text>
                </View>
              )}
            </View>
            <View style={[S.heroProg, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
              <View style={[S.heroProgFill, { width: `${goal.progress}%` }]} />
            </View>
          </View>
        </LinearGradient>

        <View style={S.content}>

          {/* Game Plan */}
          <View style={[S.card, { borderColor: colors.border + "50" }]}>
            <View style={S.cardHead}>
              <Ionicons name="sparkles" size={18} color={goal.gradientColors[0]} />
              <Text style={[S.cardTitle, { color: colors.foreground }]}>Your Game Plan</Text>
              <View style={[S.aiBadge, { backgroundColor: goal.gradientColors[0] + "18" }]}>
                <Text style={[S.aiBadgeText, { color: goal.gradientColors[0] }]}>AI</Text>
              </View>
            </View>

            {generating ? (
              <View style={S.generatingBox}>
                <ActivityIndicator color={goal.gradientColors[0]} />
                <Text style={[S.generatingText, { color: colors.mutedForeground }]}>
                  Creating your personalized roadmap...
                </Text>
              </View>
            ) : goal.plan ? (
              <View style={{ gap: 14 }}>
                {/* Why This Matters */}
                <View style={[S.whyBox, { backgroundColor: goal.gradientColors[0] + "10", borderColor: goal.gradientColors[0] + "25" }]}>
                  <Text style={[S.whyLabel, { color: goal.gradientColors[0] }]}>Why This Matters</Text>
                  <Text style={[S.whyText, { color: colors.foreground }]}>{goal.plan.summary}</Text>
                </View>

                {/* Steps */}
                <View style={{ gap: 6 }}>
                  <Text style={[S.sectionLbl, { color: colors.mutedForeground }]}>Action Plan</Text>
                  {goal.plan.steps.map((step, i) => (
                    <View key={i} style={S.stepRow}>
                      <LinearGradient colors={goal.gradientColors as [string, string]} style={S.stepNum}>
                        <Text style={S.stepNumText}>{i + 1}</Text>
                      </LinearGradient>
                      <Text style={[S.stepText, { color: colors.foreground }]}>{step}</Text>
                    </View>
                  ))}
                </View>

                {/* Milestones */}
                {goal.plan.milestones.length > 0 && (
                  <View style={{ gap: 6 }}>
                    <Text style={[S.sectionLbl, { color: colors.mutedForeground }]}>Milestones</Text>
                    {goal.plan.milestones.map((m, i) => (
                      <View key={i} style={S.milestoneRow}>
                        <Text style={{ fontSize: 16 }}>🏆</Text>
                        <Text style={[S.milestoneText, { color: colors.foreground }]}>{m}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ) : (
              <View style={S.noplanBox}>
                <Text style={[S.noplanText, { color: colors.mutedForeground }]}>
                  Couldn't generate your plan. Tap below to try again.
                </Text>
                <Pressable
                  onPress={generatePlan}
                  style={[S.retryBtn, { backgroundColor: goal.gradientColors[0] + "15", borderColor: goal.gradientColors[0] + "30" }]}
                >
                  <Ionicons name="refresh" size={14} color={goal.gradientColors[0]} />
                  <Text style={[S.retryBtnText, { color: goal.gradientColors[0] }]}>Generate Plan</Text>
                </Pressable>
              </View>
            )}
          </View>

          {/* Progress History */}
          <View style={[S.card, { borderColor: colors.border + "50" }]}>
            <View style={S.cardHead}>
              <Ionicons name="time-outline" size={18} color={colors.primary} />
              <Text style={[S.cardTitle, { color: colors.foreground }]}>Progress History</Text>
            </View>
            <View style={{ gap: 0 }}>
              <HistoryRow label="Started" value={formatDate(goal.createdAt)} colors={colors} S={S} />
              <HistoryRow label="Last Activity" value={goal.lastActivityDate ? formatDate(goal.lastActivityDate) : "Not yet"} colors={colors} S={S} />
              {(goal.type === "prayer" || goal.type === "meditation") && (
                <>
                  <HistoryRow label="Total Sessions" value={String(goal.totalSessions ?? 0)} colors={colors} S={S} />
                  <HistoryRow label="Best Streak" value={`${goal.longestStreak ?? 0} days`} colors={colors} S={S} last />
                </>
              )}
              {goal.type === "date-night" && (
                <HistoryRow label="Dates Completed" value={String(goal.datesCompleted ?? 0)} colors={colors} S={S} last />
              )}
              {goal.type === "walk" && (
                <HistoryRow label="Total Walks" value={String(goal.totalWalks ?? 0)} colors={colors} S={S} last />
              )}
              {goal.type === "savings" && (
                <>
                  <HistoryRow label="Target Amount" value={`$${(goal.targetAmount ?? 0).toLocaleString()}`} colors={colors} S={S} />
                  <HistoryRow label="Remaining" value={`$${((goal.targetAmount ?? 0) - (goal.currentAmount ?? 0)).toLocaleString()}`} colors={colors} S={S} last />
                </>
              )}
              {goal.type === "standard" && (
                <HistoryRow label="Completion" value={`${goal.progress}%`} colors={colors} S={S} last />
              )}
            </View>
          </View>

          {/* Reminders */}
          <View style={[S.card, { borderColor: colors.border + "50" }]}>
            <View style={S.cardHead}>
              <Ionicons
                name={hasReminder ? "notifications" : "notifications-outline"}
                size={18}
                color={hasReminder ? "#F97316" : colors.mutedForeground}
              />
              <Text style={[S.cardTitle, { color: colors.foreground }]}>Reminders</Text>
            </View>
            <Pressable
              style={[S.reminderRow, { borderColor: colors.border + "50", backgroundColor: colors.surface ?? colors.card }]}
              onPress={openReminderModal}
            >
              <Text style={[S.reminderRowText, { color: hasReminder ? colors.foreground : colors.mutedForeground }]}>
                {reminderLabel}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
            </Pressable>
          </View>

        </View>
      </ScrollView>

      {/* Bottom bar */}
      <View style={[S.bottomBar, { paddingBottom: insets.bottom + 12, backgroundColor: colors.background, borderTopColor: colors.border + "40" }]}>
        <Pressable style={[S.editBtn, { borderColor: colors.border + "60", backgroundColor: colors.card }]} onPress={openEditModal}>
          <Ionicons name="pencil-outline" size={17} color={colors.foreground} />
          <Text style={[S.editBtnText, { color: colors.foreground }]}>Edit</Text>
        </Pressable>
        <Pressable style={S.logBtn} onPress={handleLogProgress}>
          <LinearGradient colors={goal.gradientColors as [string, string]} style={S.logBtnGrad}>
            <Ionicons name="checkmark-circle-outline" size={19} color="#fff" />
            <Text style={S.logBtnText}>Log Progress</Text>
          </LinearGradient>
        </Pressable>
      </View>

      {/* Reminder Modal */}
      <Modal visible={showReminder} animationType="slide" transparent>
        <Pressable style={S.overlay} onPress={() => setShowReminder(false)}>
          <Pressable style={[S.sheet, { backgroundColor: colors.background, maxHeight: "90%" }]} onPress={e => e.stopPropagation()}>
            <View style={[S.handle, { backgroundColor: colors.border }]} />
            <Text style={[S.sheetTitle, { color: colors.foreground }]}>{goal.emoji} Edit Reminder</Text>
            {hasReminder && (
              <Text style={{ fontSize: 13, color: colors.mutedForeground, marginTop: -8 }}>
                Currently: {reminderLabel}
              </Text>
            )}

            {/* 2×2 period grid */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              {DETAIL_REMINDER_PERIODS.map(opt => {
                const isActive = reminderPeriod === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    style={[S.reminderOptionBtn, {
                      backgroundColor: isActive ? colors.primary + "14" : colors.card,
                      borderColor:     isActive ? colors.primary        : colors.border + "50",
                      width: "47%",
                    }]}
                    onPress={() => {
                      setReminderPeriod(opt.id);
                      if (reminderPeriod !== opt.id) {
                        setReminderHour(opt.defaultHour);
                        setReminderMinute(0);
                      }
                    }}
                  >
                    <Ionicons name={opt.icon} size={20} color={isActive ? colors.primary : colors.mutedForeground} />
                    <Text style={{ fontSize: 11, fontWeight: "700", color: isActive ? colors.primary : colors.mutedForeground, textAlign: "center", marginTop: 4 }}>
                      {isActive ? `${opt.label}\n${fmtTime(reminderHour, reminderMinute)}` : opt.label}
                    </Text>
                    {isActive && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 4 }} />}
                  </Pressable>
                );
              })}
            </View>

            {/* Time slot scroll list */}
            <ScrollView style={{ maxHeight: 220, marginBottom: 16 }} showsVerticalScrollIndicator={false}>
              {buildTimeSlots(
                DETAIL_REMINDER_PERIODS.find(p => p.id === reminderPeriod)!.startH,
                DETAIL_REMINDER_PERIODS.find(p => p.id === reminderPeriod)!.endH,
              ).map(({ hour, minute }) => {
                const isSel = reminderHour === hour && reminderMinute === minute;
                return (
                  <Pressable
                    key={`${hour}:${minute}`}
                    style={[S.timeSlotRow, {
                      backgroundColor: isSel ? colors.primary + "12" : "transparent",
                      borderColor:     isSel ? colors.primary + "40" : "transparent",
                    }]}
                    onPress={() => { setReminderHour(hour); setReminderMinute(minute); }}
                  >
                    <Text style={[S.timeSlotText, {
                      color:      isSel ? colors.primary : colors.foreground,
                      fontWeight: isSel ? "800" : "500",
                    }]}>
                      {fmtTime(hour, minute)}
                    </Text>
                    {isSel && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={S.sheetBtns}>
              <Pressable style={[S.cancelBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={() => setShowReminder(false)}>
                <Text style={[S.cancelBtnText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable style={S.saveBtn} onPress={handleSaveReminder}>
                <LinearGradient colors={goal.gradientColors as [string, string]} style={S.saveBtnGrad}>
                  <Text style={S.saveBtnText}>Save Reminder</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Edit Goal Modal */}
      <Modal visible={showEditModal} animationType="slide" transparent>
        <Pressable style={S.overlay} onPress={() => setShowEditModal(false)}>
          <Pressable style={[S.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
            <View style={[S.handle, { backgroundColor: colors.border }]} />
            <Text style={[S.sheetTitle, { color: colors.foreground }]}>Edit Goal</Text>
            <Text style={[S.sectionLbl, { color: colors.mutedForeground }]}>Goal Title</Text>
            <TextInput
              style={[S.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border + "60" }]}
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="Goal title"
              placeholderTextColor={colors.mutedForeground}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleSaveEdit}
            />
            <View style={S.sheetBtns}>
              <Pressable style={[S.cancelBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={() => setShowEditModal(false)}>
                <Text style={[S.cancelBtnText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[S.saveBtn, !editTitle.trim() && { opacity: 0.4 }]}
                disabled={!editTitle.trim()}
                onPress={handleSaveEdit}
              >
                <LinearGradient colors={goal.gradientColors as [string, string]} style={S.saveBtnGrad}>
                  <Text style={S.saveBtnText}>Save</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Log Progress Modal (standard + savings) */}
      <Modal visible={showLogModal} animationType="slide" transparent>
        <Pressable style={S.overlay} onPress={() => setShowLogModal(false)}>
          <Pressable style={[S.sheet, { backgroundColor: colors.background }]} onPress={e => e.stopPropagation()}>
            <View style={[S.handle, { backgroundColor: colors.border }]} />
            <Text style={[S.sheetTitle, { color: colors.foreground }]}>
              {isSavings ? "Add Contribution" : "Log Progress"}
            </Text>

            {isSavings ? (
              <>
                <TextInput
                  style={[S.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border + "60" }]}
                  value={contribution}
                  onChangeText={setContribution}
                  placeholder="Amount (e.g. 200)"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="decimal-pad"
                  autoFocus
                />
                <View style={S.sheetBtns}>
                  <Pressable style={[S.cancelBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={() => { setShowLogModal(false); setContribution(""); }}>
                    <Text style={[S.cancelBtnText, { color: colors.foreground }]}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[S.saveBtn, !contribution.trim() && { opacity: 0.4 }]}
                    disabled={!contribution.trim()}
                    onPress={() => {
                      const n = parseFloat(contribution);
                      if (isNaN(n) || n <= 0) return;
                      addContribution(goal.id, n);
                      setShowLogModal(false);
                      setContribution("");
                    }}
                  >
                    <LinearGradient colors={["#F59E0B", "#F97316"]} style={S.saveBtnGrad}>
                      <Text style={S.saveBtnText}>Add ${contribution || "0"}</Text>
                    </LinearGradient>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={[S.sectionLbl, { color: colors.mutedForeground }]}>How far along are you?</Text>
                <View style={{ gap: 8 }}>
                  {[
                    { pct: 25, label: "Just getting started" },
                    { pct: 50, label: "Halfway there" },
                    { pct: 75, label: "Almost done" },
                    { pct: 100, label: "Completed!" },
                  ].map(({ pct, label }) => (
                    <Pressable
                      key={pct}
                      onPress={() => { updateProgress(goal.id, pct); setShowLogModal(false); }}
                      style={[S.listRow, {
                        borderColor: goal.progress >= pct ? goal.gradientColors[0] : colors.border + "60",
                        backgroundColor: goal.progress >= pct ? goal.gradientColors[0] + "12" : "transparent",
                      }]}
                    >
                      <View style={[S.logDot, { backgroundColor: goal.progress >= pct ? goal.gradientColors[0] : colors.border + "80" }]} />
                      <Text style={[S.listRowText, { color: goal.progress >= pct ? goal.gradientColors[0] : colors.foreground }]}>
                        {pct}% — {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable style={[S.cancelBtn, { backgroundColor: colors.card, borderColor: colors.border + "60" }]} onPress={() => setShowLogModal(false)}>
                  <Text style={[S.cancelBtnText, { color: colors.foreground }]}>Cancel</Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function HistoryRow({ label, value, colors, S, last }: {
  label: string; value: string;
  colors: ThemeColors; S: ReturnType<typeof makeStyles>;
  last?: boolean;
}) {
  return (
    <View style={[S.histRow, !last && { borderBottomWidth: 1, borderBottomColor: colors.border + "30" }]}>
      <Text style={[S.histLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[S.histValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  hero:         { paddingHorizontal: 24, paddingBottom: 28 },
  heroNav:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  heroNavBtn:   { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  heroBody:     { gap: 6 },
  heroEmoji:    { fontSize: 44 },
  heroTitle:    { fontSize: 24, fontWeight: "800", color: "#fff", lineHeight: 30 },
  heroStats:    { flexDirection: "row", gap: 28, marginTop: 6 },
  heroStat:     { alignItems: "flex-start" },
  heroStatVal:  { fontSize: 22, fontWeight: "900", color: "#fff" },
  heroStatLbl:  { fontSize: 11, color: "rgba(255,255,255,0.75)", fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.3 },
  heroProg:     { height: 6, borderRadius: 3, marginTop: 14, overflow: "hidden" },
  heroProgFill: { height: "100%", borderRadius: 3, backgroundColor: "rgba(255,255,255,0.88)" },
  content:      { padding: 20, gap: 16 },
  card:         { backgroundColor: c.card, borderRadius: 20, padding: 18, borderWidth: 1, gap: 14 },
  cardHead:     { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle:    { fontSize: 16, fontWeight: "800", flex: 1 },
  aiBadge:      { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  aiBadgeText:  { fontSize: 11, fontWeight: "800" },
  generatingBox:{ paddingVertical: 24, alignItems: "center", gap: 10 },
  generatingText:{ fontSize: 13, textAlign: "center" },
  whyBox:       { borderRadius: 14, padding: 14, borderWidth: 1, gap: 6 },
  whyLabel:     { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5 },
  whyText:      { fontSize: 14, lineHeight: 21, fontWeight: "500" },
  sectionLbl:   { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  stepRow:      { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  stepNum:      { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 },
  stepNumText:  { fontSize: 12, fontWeight: "800", color: "#fff" },
  stepText:     { fontSize: 14, lineHeight: 21, flex: 1, fontWeight: "500" },
  milestoneRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  milestoneText:{ fontSize: 13, lineHeight: 20, flex: 1, fontWeight: "500" },
  noplanBox:    { alignItems: "center", gap: 10, paddingVertical: 12 },
  noplanText:   { fontSize: 13, textAlign: "center" },
  retryBtn:     { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  retryBtnText: { fontSize: 13, fontWeight: "700" },
  histRow:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10 },
  histLabel:    { fontSize: 13, fontWeight: "600" },
  histValue:    { fontSize: 14, fontWeight: "700" },
  reminderRow:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1 },
  reminderRowText:{ fontSize: 14, fontWeight: "600" },
  bottomBar:    { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", gap: 12, paddingHorizontal: 20, paddingTop: 14, borderTopWidth: 1 },
  editBtn:      { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 16, borderWidth: 1 },
  editBtnText:  { fontSize: 15, fontWeight: "700" },
  logBtn:       { flex: 1, borderRadius: 16, overflow: "hidden" },
  logBtnGrad:   { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 15 },
  logBtnText:   { fontSize: 15, fontWeight: "800", color: "#fff" },
  overlay:      { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  sheet:        { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 44, gap: 14 },
  handle:       { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 4 },
  sheetTitle:   { fontSize: 20, fontWeight: "800" },
  sheetBtns:    { flexDirection: "row", gap: 12, marginTop: 4 },
  cancelBtn:    { flex: 1, padding: 15, borderRadius: 14, alignItems: "center", borderWidth: 1 },
  cancelBtnText:{ fontSize: 15, fontWeight: "700" },
  saveBtn:      { flex: 1, borderRadius: 14, overflow: "hidden" },
  saveBtnGrad:  { padding: 15, alignItems: "center" },
  saveBtnText:  { fontSize: 15, fontWeight: "700", color: "#fff" },
  listRow:      { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, padding: 12, borderWidth: 1.5 },
  listRowText:  { fontSize: 14, fontWeight: "500", flex: 1 },
  radio:        { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot:     { width: 9, height: 9, borderRadius: 5 },
  timeChip:     { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5 },
  timeChipText: { fontSize: 13, fontWeight: "700" },
  reminderOptionBtn: {
    borderRadius: 14, borderWidth: 1.5, paddingVertical: 14, paddingHorizontal: 8,
    alignItems: "center", justifyContent: "center", gap: 4,
  },
  timeSlotRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, marginBottom: 4, borderWidth: 1,
  },
  timeSlotText: { fontSize: 16 },
  playerBtn:    { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, borderWidth: 1.5 },
  playerBtnText:{ fontSize: 13, fontWeight: "700" },
  input:        { borderRadius: 14, padding: 14, fontSize: 15, borderWidth: 1 },
  logDot:       { width: 12, height: 12, borderRadius: 6, flexShrink: 0 },
});
