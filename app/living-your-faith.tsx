import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../constants/Themes";
import { useLivingFaith } from "../context/LivingFaithContext";
import { MissionDraft, draftFromRecord, hasRequiredForComplete, badgeCollectionForYear } from "../lib/livingFaith/model";
import { useCoupleMissions } from "../lib/livingFaith/service";
import { uploadMissionPhoto } from "../lib/livingFaith/photos";
import { completionMessage, nextMissionCountdownLabel } from "../lib/livingFaith/reminders";
import { devTodayStr, getAppNow } from "../lib/devClock";
import { CalendarPickerModal, fmtDateFull } from "../components/CalendarPickerModal";
import { haptic } from "../lib/playTogetherHaptics";

// ── Living Your Faith — Monthly Mission screen ────────────────────────────────
// ONE route for the whole feature. What it shows is derived from the shared
// couple record's status (no duplicate routes):
//   Not Started       → introduction → this month's mission ("I'm Ready")
//   In Progress       → resume the mission → "Document the Experience"
//   Ready to Complete → the documentation form (draft resumes for both partners)
//   Completed         → the completed mission summary (becomes the Memory: Phase 3)
// Peaceful, encouraging, faith-centered. No emojis.
// ──────────────────────────────────────────────────────────────────────────────

const ACCENT = "#6366F1", ACCENT2 = "#818CF8";

type Step = "intro" | "mission" | "form" | "edit" | "complete";
type PhotoItem = { id: string; localUri: string; url: string | null; status: "uploading" | "done" | "error" };

function stepForStatus(status: string): Step {
  if (status === "completed") return "complete";
  if (status === "ready_to_complete") return "form";
  if (status === "in_progress") return "mission";
  return "intro";
}

export default function LivingYourFaithScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const S = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const lf = useLivingFaith();

  const [step, setStep] = useState<Step>(stepForStatus(lf.status));
  const [celebrate, setCelebrate] = useState(false);

  const header = (
    <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      </Pressable>
      <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>Live Your Faith</Text>
      <Pressable onPress={() => router.push("/faith-badges" as any)} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Badge collection">
        <Ionicons name="ribbon-outline" size={22} color={colors.foreground} />
      </Pressable>
    </View>
  );

  // ── Not available (e.g. opened without a paired faith account) ──
  if (!lf.available) {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        {header}
        <View style={S.center}>
          <View style={[S.iconTile, { backgroundColor: ACCENT + "1A" }]}>
            <Ionicons name="compass-outline" size={30} color={ACCENT} />
          </View>
          <Text style={[S.h1, { color: colors.foreground, textAlign: "center" }]}>Monthly Mission</Text>
          <Text style={[S.body, { color: colors.mutedForeground, textAlign: "center" }]}>
            Live Your Faith missions are for paired couples. Once you're connected with your partner, this month's mission will be here.
          </Text>
        </View>
      </View>
    );
  }

  if (lf.loading) {
    return <View style={[S.root, { backgroundColor: colors.background }]}>{header}<View style={S.center}><ActivityIndicator size="large" color={ACCENT} /></View></View>;
  }

  if (step === "complete") return <CompletedView lf={lf} S={S} colors={colors} insets={insets} header={header} celebrate={celebrate} onDone={() => router.back()} onEdit={() => setStep("edit")} onBadges={() => router.push("/faith-badges" as any)} />;
  if (step === "form")     return <DocumentationForm mode="complete" lf={lf} S={S} colors={colors} insets={insets} header={header} onDone={() => { setCelebrate(true); setStep("complete"); }} onCancel={() => router.back()} />;
  if (step === "edit")     return <DocumentationForm mode="edit" lf={lf} S={S} colors={colors} insets={insets} header={header} onDone={() => setStep("complete")} onCancel={() => setStep("complete")} />;

  // ── INTRODUCTION ──
  if (step === "intro") {
    return (
      <View style={[S.root, { backgroundColor: colors.background }]}>
        {header}
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
          <View style={[S.iconTile, { backgroundColor: ACCENT + "1A", alignSelf: "flex-start" }]}>
            <Ionicons name="compass-outline" size={28} color={ACCENT} />
          </View>
          <Text style={[S.h1, { color: colors.foreground, marginTop: 18 }]}>Live Your Faith</Text>
          <Text style={[S.subtitle, { color: ACCENT }]}>Faith grows when it's lived out.</Text>
          <Text style={[S.body, { color: colors.mutedForeground, marginTop: 14 }]}>
            Each month, you'll receive one mission designed to help you put your faith into action together. These missions are not about
            checking a box. They are opportunities to serve others, grow closer to God, and create meaningful memories as a couple.
          </Text>

          <Pressable style={[S.primaryWrap, { marginTop: 28 }]} onPress={() => { haptic("light"); setStep("mission"); }} accessibilityRole="button" accessibilityLabel="View this month's mission">
            <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
              <Text style={S.primaryTxt}>View This Month's Mission</Text>
            </LinearGradient>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  // ── CURRENT MISSION ──
  const m = lf.mission;
  const notStarted = lf.status === "not_started";

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        {/* Mission artwork header */}
        <View style={S.artwork} accessible accessibilityLabel={`${m.title} mission artwork`}>
          <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={S.artworkGlyph}>
            <Ionicons name={m.icon as any} size={40} color="#fff" />
          </View>
        </View>

        <View style={[S.metaRow, { marginTop: 18 }]}>
          <Text style={[S.month, { color: ACCENT }]}>{lf.monthLabel}</Text>
          <View style={[S.statusPill, { backgroundColor: ACCENT + "14", borderColor: ACCENT + "40" }]}>
            <Text style={[S.statusPillTxt, { color: ACCENT }]}>{lf.statusLabel}</Text>
          </View>
        </View>

        <Text style={[S.h1, { color: colors.foreground, marginTop: 6 }]}>{m.title}</Text>
        <Text style={[S.body, { color: colors.foreground, marginTop: 10 }]}>{m.description}</Text>

        <Text style={[S.h2, { color: colors.foreground }]}>Why this matters</Text>
        <Text style={[S.body, { color: colors.mutedForeground }]}>{m.whyItMatters}</Text>

        <Text style={[S.h2, { color: colors.foreground }]}>Practical ideas</Text>
        <View style={{ gap: 10, marginTop: 2 }}>
          {m.practicalIdeas.map((idea, i) => (
            <View key={i} style={S.ideaRow}>
              <View style={[S.ideaDot, { backgroundColor: ACCENT }]} />
              <Text style={[S.body, { color: colors.foreground, flex: 1 }]}>{idea}</Text>
            </View>
          ))}
        </View>

        <View style={[S.infoCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
          <Ionicons name="time-outline" size={18} color={ACCENT} />
          <Text style={[S.infoLabel, { color: colors.mutedForeground }]}>Estimated time</Text>
          <Text style={[S.infoValue, { color: colors.foreground }]}>{m.estimatedTime}</Text>
        </View>

        <View style={[S.scriptureCard, { backgroundColor: ACCENT + "0F", borderColor: ACCENT + "30" }]}>
          <Text style={[S.scriptureLabel, { color: ACCENT }]}>Scripture of the month</Text>
          <Text style={[S.scriptureText, { color: colors.foreground }]}>&ldquo;{m.scripture.text}&rdquo;</Text>
          <Text style={[S.scriptureRef, { color: colors.mutedForeground }]}>{m.scripture.reference}</Text>
        </View>

        {/* Actions */}
        {notStarted ? (
          <View style={{ gap: 10, marginTop: 24 }}>
            <StartButton lf={lf} S={S} />
            <Pressable style={S.ghostBtn} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Maybe later">
              <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Maybe Later</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ gap: 10, marginTop: 24 }}>
            <View style={[S.startedBanner, { backgroundColor: colors.card, borderColor: ACCENT + "40" }]}>
              <Ionicons name="checkmark-circle-outline" size={20} color={ACCENT} />
              <Text style={[S.startedTxt, { color: colors.foreground }]}>
                You've started this mission together. When you've completed it, document the experience below.
              </Text>
            </View>
            <Pressable style={S.primaryWrap} onPress={() => { haptic("light"); setStep("form"); }} accessibilityRole="button" accessibilityLabel="Document the experience">
              <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                <Text style={S.primaryTxt}>Document the Experience</Text>
              </LinearGradient>
            </Pressable>
            <Pressable style={S.ghostBtn} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to home">
              <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Back to Home</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// "I'm Ready" — starts the mission (In Progress). Disabled + spinner while saving
// so a double tap can't fire twice.
function StartButton({ lf, S }: { lf: ReturnType<typeof useLivingFaith>; S: any }) {
  const [starting, setStarting] = useState(false);
  const onReady = async () => {
    if (starting) return;
    setStarting(true);
    haptic("medium");
    await lf.startMission();
    setStarting(false);
  };
  return (
    <Pressable style={S.primaryWrap} onPress={onReady} disabled={starting} accessibilityRole="button" accessibilityLabel="I'm ready">
      <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
        {starting ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>I'm Ready</Text>}
      </LinearGradient>
    </Pressable>
  );
}

// ── Documentation form (mode: "complete" first-time, "edit" a completed memory) ─
function DocumentationForm({ mode, lf, S, colors, insets, header, onDone, onCancel }: {
  mode: "complete" | "edit";
  lf: ReturnType<typeof useLivingFaith>; S: any; colors: ThemeColors; insets: any;
  header: React.ReactNode; onDone: () => void; onCancel: () => void;
}) {
  const isEdit = mode === "edit";
  const init = useMemo(() => draftFromRecord(lf.record, devTodayStr()), []); // hydrate once from the shared draft
  const [reflection, setReflection] = useState(init.reflection);
  const [location, setLocation]     = useState(init.location);
  const [lesson, setLesson]         = useState(init.lesson);
  const [prayer, setPrayer]         = useState(init.prayer);
  const [completionDate, setCompletionDate] = useState(init.completionDate);
  const [photos, setPhotos] = useState<PhotoItem[]>(init.photoRefs.map((url, i) => ({ id: `existing_${i}`, localUri: url, url, status: "done" })));
  const [showCal, setShowCal] = useState(false);
  const [busy, setBusy] = useState<null | "draft" | "complete" | "save">(null);
  const [error, setError] = useState<string | null>(null);
  const photoSeq = useRef(0);

  const buildDraft = (): MissionDraft => ({
    reflection, location, lesson, prayer, completionDate,
    photoRefs: photos.filter(p => p.status === "done" && p.url).map(p => p.url as string),
  });

  const uploadsPending = photos.some(p => p.status === "uploading");
  const uploadsFailed  = photos.some(p => p.status === "error");

  const doUpload = async (item: PhotoItem) => {
    if (!lf.coupleId) { setPhotos(p => p.map(x => x.id === item.id ? { ...x, status: "error" } : x)); return; }
    const url = await uploadMissionPhoto(lf.coupleId, lf.monthKey, item.localUri, `${Date.now()}_${item.id}`);
    setPhotos(p => p.map(x => x.id === item.id ? { ...x, url, status: url ? "done" : "error" } : x));
  };

  const addPhotos = async () => {
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { setError("Photo access is needed to add pictures. You can enable it in Settings."); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] as any, allowsMultipleSelection: true, quality: 0.7 });
    if (res.canceled) return;
    const items: PhotoItem[] = res.assets.map(a => ({ id: `new_${photoSeq.current++}`, localUri: a.uri, url: null, status: "uploading" }));
    setPhotos(p => [...p, ...items]);
    items.forEach(doUpload);
  };

  const retry = (item: PhotoItem) => { setPhotos(p => p.map(x => x.id === item.id ? { ...x, status: "uploading" } : x)); doUpload({ ...item, status: "uploading" }); };
  const removePhoto = (id: string) => setPhotos(p => p.filter(x => x.id !== id));

  const onSaveDraft = async () => {
    if (busy) return;
    if (uploadsPending) { setError("Please wait for your photos to finish uploading."); return; }
    setBusy("draft"); setError(null);
    haptic("light");
    const ok = await lf.saveDraft(buildDraft());
    setBusy(null);
    if (ok) onCancel();                                   // draft saved + synced → return home
    else setError("We couldn't save your draft just now. Please try again.");
  };

  const onComplete = async () => {
    if (busy) return;
    const draft = buildDraft();
    if (!hasRequiredForComplete(draft)) { setError("Please add a short reflection before completing."); return; }
    if (uploadsPending) { setError("Please wait for your photos to finish uploading."); return; }
    setBusy("complete"); setError(null);
    haptic("medium");
    const res = await lf.completeMission(draft);
    setBusy(null);
    if (res.ok) onDone();
    else if (res.reason === "incomplete") setError("Please add a short reflection before completing.");
    else setError("We couldn't complete the mission just now. Please try again.");
  };

  const onSaveEdit = async () => {
    if (busy) return;
    const draft = buildDraft();
    if (!hasRequiredForComplete(draft)) { setError("Please keep a short reflection."); return; }
    if (uploadsPending) { setError("Please wait for your photos to finish uploading."); return; }
    setBusy("save"); setError(null);
    haptic("light");
    const res = await lf.updateDocumentation(draft);
    setBusy(null);
    if (res.ok) onDone();
    else setError("We couldn't save your changes just now. Please try again.");
  };

  const field = (label: string, prompt: string, value: string, setValue: (s: string) => void, lines = 4) => (
    <View style={{ marginTop: 18 }}>
      <Text style={[S.fieldLabel, { color: colors.foreground }]}>{label}</Text>
      <TextInput
        value={value} onChangeText={setValue} placeholder={prompt} placeholderTextColor={colors.mutedForeground}
        multiline numberOfLines={lines} textAlignVertical="top"
        style={[S.input, { backgroundColor: colors.card, borderColor: colors.border + "70", color: colors.foreground, minHeight: 22 * lines }]}
        accessibilityLabel={label}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView style={[S.root, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={[S.h1, { color: colors.foreground }]}>{isEdit ? "Edit your memory" : "Document your mission"}</Text>
        <Text style={[S.body, { color: colors.mutedForeground, marginTop: 8 }]}>{lf.monthLabel} · {lf.mission.title}</Text>

        {/* Photos */}
        <Text style={[S.fieldLabel, { color: colors.foreground, marginTop: 22 }]}>Photos</Text>
        <View style={S.photoGrid}>
          {photos.map(p => (
            <View key={p.id} style={S.photoWrap}>
              <Image source={{ uri: p.localUri }} style={S.photo} accessibilityLabel="Mission photo" />
              {p.status === "uploading" && <View style={S.photoOverlay}><ActivityIndicator color="#fff" /></View>}
              {p.status === "error" && (
                <Pressable style={[S.photoOverlay, { backgroundColor: "#00000088" }]} onPress={() => retry(p)} accessibilityRole="button" accessibilityLabel="Retry upload">
                  <Ionicons name="refresh" size={20} color="#fff" />
                  <Text style={S.retryTxt}>Retry</Text>
                </Pressable>
              )}
              <Pressable style={S.photoRemove} onPress={() => removePhoto(p.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove photo">
                <Ionicons name="close" size={14} color="#fff" />
              </Pressable>
            </View>
          ))}
          <Pressable style={[S.addPhoto, { borderColor: ACCENT + "60", backgroundColor: ACCENT + "0D" }]} onPress={addPhotos} accessibilityRole="button" accessibilityLabel="Add photos">
            <Ionicons name="camera-outline" size={24} color={ACCENT} />
            <Text style={[S.addPhotoTxt, { color: ACCENT }]}>Add</Text>
          </Pressable>
        </View>

        {field("Your reflection", "How did you complete this mission? What stood out to you?", reflection, setReflection, 5)}
        {field("Where you served", "Where did you complete this mission?", location, setLocation, 2)}
        {field("What you learned", "What did God teach you through this?", lesson, setLesson, 4)}
        {field("Prayer or takeaway", "What would you like to remember?", prayer, setPrayer, 4)}

        {/* Completion date — editable when first documenting; preserved (read-only) when editing */}
        <Text style={[S.fieldLabel, { color: colors.foreground, marginTop: 18 }]}>Completion date</Text>
        <Pressable
          style={[S.dateBtn, { backgroundColor: colors.card, borderColor: colors.border + "70", opacity: isEdit ? 0.7 : 1 }]}
          onPress={() => { if (!isEdit) setShowCal(true); }} disabled={isEdit}
          accessibilityRole="button" accessibilityLabel="Completion date"
        >
          <Ionicons name="calendar-outline" size={18} color={ACCENT} />
          <Text style={[S.dateTxt, { color: colors.foreground }]}>{fmtDateFull(completionDate)}</Text>
        </Pressable>

        {uploadsFailed && <Text style={[S.warnTxt, { color: "#E0603A" }]}>Some photos didn't upload. Tap a photo to retry, or remove it.</Text>}
        {!!error && <Text style={[S.warnTxt, { color: "#E0603A" }]}>{error}</Text>}

        {/* Actions */}
        <View style={{ gap: 10, marginTop: 26 }}>
          {isEdit ? (
            <Pressable style={S.primaryWrap} onPress={onSaveEdit} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Save changes">
              <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                {busy === "save" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Save Changes</Text>}
              </LinearGradient>
            </Pressable>
          ) : (
            <>
              <Pressable style={S.primaryWrap} onPress={onComplete} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Complete mission">
                <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
                  {busy === "complete" ? <ActivityIndicator color="#fff" /> : <Text style={S.primaryTxt}>Complete Mission</Text>}
                </LinearGradient>
              </Pressable>
              <Pressable style={[S.secondaryBtn, { borderColor: colors.border + "90" }]} onPress={onSaveDraft} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Save draft">
                {busy === "draft" ? <ActivityIndicator color={colors.foreground} /> : <Text style={[S.secondaryTxt, { color: colors.foreground }]}>Save Draft</Text>}
              </Pressable>
            </>
          )}
          <Pressable style={S.ghostBtn} onPress={onCancel} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Cancel">
            <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Cancel</Text>
          </Pressable>
        </View>
      </ScrollView>

      <CalendarPickerModal
        visible={showCal} onClose={() => setShowCal(false)}
        onSave={(r) => { if (r.dates[0]) setCompletionDate(r.dates[0]); setShowCal(false); }}
        initialDates={[completionDate]} title="Completion date" accentColor={ACCENT} colors={colors}
      />
    </KeyboardAvoidingView>
  );
}

// ── Completed mission Memory view (opened from the completed card) ─────────────
// The rich, editable Memory for this month's mission. Shows the full documented
// experience + the earned badge, and lets the couple edit their reflection /
// photos later. The same content is saved to the shared Memories scrapbook.
function CompletedView({ lf, S, colors, insets, header, celebrate, onDone, onEdit, onBadges }: {
  lf: ReturnType<typeof useLivingFaith>; S: any; colors: ThemeColors; insets: any;
  header: React.ReactNode; celebrate: boolean; onDone: () => void; onEdit: () => void; onBadges: () => void;
}) {
  const r = lf.record;
  const m = lf.mission;
  const photos = r?.photoRefs ?? [];
  const dateLabel = r?.completionDate ? fmtDateFull(r.completionDate) : "";

  // Whether this completion also finished all 12 missions this year.
  const { records } = useCoupleMissions(lf.coupleId);
  const yearlyEarned = useMemo(() => badgeCollectionForYear(records, lf.year).yearlyEarned, [records, lf.year]);

  // Simple badge reveal — the badge scales + fades in when the memory opens.
  const badgeAnim = useRef(new Animated.Value(celebrate ? 0 : 1)).current;
  useEffect(() => {
    if (!celebrate) { badgeAnim.setValue(1); return; }
    badgeAnim.setValue(0);
    Animated.spring(badgeAnim, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }).start();
  }, [celebrate, badgeAnim]);

  const section = (label: string, value?: string | null) => value ? (
    <View style={{ marginTop: 14 }}>
      <Text style={[S.memoSectionLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[S.body, { color: colors.foreground, marginTop: 3 }]}>{value}</Text>
    </View>
  ) : null;

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: "center" }}>
          <View style={[S.iconTile, { backgroundColor: ACCENT + "1A", marginTop: 4 }]}>
            <Ionicons name="checkmark-done" size={30} color={ACCENT} />
          </View>
          <Text style={[S.h1, { color: colors.foreground, textAlign: "center", marginTop: 14 }]}>Mission Complete</Text>
          <Text style={[S.body, { color: ACCENT, textAlign: "center", marginTop: 6, fontWeight: "700" }]}>{completionMessage(lf.month)}</Text>
        </View>

        <View style={[S.summaryCard, { backgroundColor: colors.card, borderColor: colors.border + "60" }]}>
          {/* Clear Living Your Faith label */}
          <View style={[S.lyfChip, { backgroundColor: ACCENT + "18" }]}>
            <Ionicons name="compass-outline" size={12} color={ACCENT} />
            <Text style={[S.lyfChipTxt, { color: ACCENT }]}>Live Your Faith · Monthly Mission</Text>
          </View>
          <Text style={[S.summaryMonth, { color: ACCENT, marginTop: 10 }]}>{lf.monthLabel}{dateLabel ? ` · ${dateLabel}` : ""}</Text>
          <Text style={[S.summaryTitle, { color: colors.foreground }]}>{m.title}</Text>

          {photos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }} contentContainerStyle={{ gap: 8 }}>
              {photos.map((uri, i) => <Image key={i} source={{ uri }} style={S.memoPhoto} accessibilityLabel="Mission photo" />)}
            </ScrollView>
          )}

          {section("Your reflection", r?.reflection)}
          {section("Where you served", r?.location)}
          {section("What you learned", r?.lesson)}
          {section("Prayer or takeaway", r?.prayer)}

          {/* Earned badge (reveal animation on fresh completion) */}
          <View style={[S.badgeRow, { borderTopColor: colors.border + "50" }]}>
            <Animated.View style={[S.badgeCircle, { backgroundColor: ACCENT + "18", borderColor: ACCENT + "50", opacity: badgeAnim, transform: [{ scale: badgeAnim }] }]}>
              <Ionicons name={m.icon as any} size={22} color={ACCENT} />
            </Animated.View>
            <View style={{ flex: 1 }}>
              <Text style={[S.memoSectionLabel, { color: colors.mutedForeground }]}>Badge earned</Text>
              <Text style={[S.badgeName, { color: colors.foreground }]}>{m.badgeName}</Text>
            </View>
          </View>

          {/* Scripture */}
          <View style={[S.scriptureCard, { backgroundColor: ACCENT + "0F", borderColor: ACCENT + "30", marginTop: 16 }]}>
            <Text style={[S.scriptureText, { color: colors.foreground }]}>&ldquo;{m.scripture.text}&rdquo;</Text>
            <Text style={[S.scriptureRef, { color: colors.mutedForeground }]}>{m.scripture.reference}</Text>
          </View>
        </View>

        {/* Countdown to next month's mission */}
        <View style={S.countdownRow}>
          <Ionicons name="hourglass-outline" size={15} color={colors.mutedForeground} />
          <Text style={[S.countdownTxt, { color: colors.mutedForeground }]}>{nextMissionCountdownLabel(getAppNow())}</Text>
        </View>

        {/* Yearly badge celebration — only when this completion finished all 12 */}
        {celebrate && yearlyEarned && (
          <View style={[S.yearlyCelebrate, { backgroundColor: ACCENT + "12", borderColor: ACCENT + "50" }]}>
            <Ionicons name="flame" size={26} color={ACCENT} />
            <Text style={[S.yearlyCelebrateTitle, { color: colors.foreground }]}>Faith in Action</Text>
            <Text style={[S.body, { color: colors.mutedForeground, textAlign: "center", marginTop: 2 }]}>
              You completed all 12 missions this year. What a testament to a faith lived out together.
            </Text>
          </View>
        )}

        <View style={{ gap: 10, marginTop: 22 }}>
          <Pressable style={S.primaryWrap} onPress={onBadges} accessibilityRole="button" accessibilityLabel="View badge collection">
            <LinearGradient colors={[ACCENT, ACCENT2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={S.primary}>
              <Ionicons name="ribbon-outline" size={18} color="#fff" />
              <Text style={S.primaryTxt}>View Badge Collection</Text>
            </LinearGradient>
          </Pressable>
          <Pressable style={[S.secondaryBtn, { borderColor: ACCENT + "80", flexDirection: "row", justifyContent: "center", gap: 8 }]} onPress={onEdit} accessibilityRole="button" accessibilityLabel="Edit memory">
            <Ionicons name="create-outline" size={18} color={ACCENT} />
            <Text style={[S.secondaryTxt, { color: ACCENT }]}>Edit Reflection & Photos</Text>
          </Pressable>
          <Pressable style={S.ghostBtn} onPress={onDone} accessibilityRole="button" accessibilityLabel="Continue">
            <Text style={[S.ghostTxt, { color: colors.mutedForeground }]}>Continue</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingBottom: 10 },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { fontSize: 16, fontWeight: "800" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 12 },

  iconTile: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  h1: { fontSize: 26, fontWeight: "900", letterSpacing: -0.6 },
  h2: { fontSize: 16, fontWeight: "800", marginTop: 22, marginBottom: 8 },
  subtitle: { fontSize: 15, fontWeight: "700", marginTop: 8 },
  body: { fontSize: 15, fontWeight: "500", lineHeight: 22 },

  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  month: { fontSize: 13, fontWeight: "900", letterSpacing: 1, textTransform: "uppercase" },
  statusPill: { borderRadius: 999, borderWidth: 1, paddingVertical: 5, paddingHorizontal: 12 },
  statusPillTxt: { fontSize: 12, fontWeight: "800" },

  ideaRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  ideaDot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },

  infoCard: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 16, borderWidth: 1, padding: 14, marginTop: 22 },
  infoLabel: { fontSize: 13, fontWeight: "700" },
  infoValue: { fontSize: 14, fontWeight: "800", marginLeft: "auto" },

  scriptureCard: { borderRadius: 18, borderWidth: 1, padding: 18, marginTop: 14, gap: 8 },
  scriptureLabel: { fontSize: 11.5, fontWeight: "900", letterSpacing: 0.8, textTransform: "uppercase" },
  scriptureText: { fontSize: 16, fontWeight: "600", lineHeight: 25, fontStyle: "italic" },
  scriptureRef: { fontSize: 13, fontWeight: "700" },

  startedBanner: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 16, borderWidth: 1, padding: 16 },
  startedTxt: { fontSize: 14, fontWeight: "600", lineHeight: 20, flex: 1 },

  // form
  fieldLabel: { fontSize: 14, fontWeight: "800" },
  input: { borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 15, marginTop: 8, lineHeight: 21 },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 },
  photoWrap: { width: 84, height: 84, borderRadius: 14, overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
  photoOverlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: "#00000055", gap: 3 },
  retryTxt: { color: "#fff", fontSize: 11, fontWeight: "700" },
  photoRemove: { position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: "#000000AA", alignItems: "center", justifyContent: "center" },
  addPhoto: { width: 84, height: 84, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", alignItems: "center", justifyContent: "center", gap: 2 },
  addPhotoTxt: { fontSize: 12, fontWeight: "800" },
  dateBtn: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 14, padding: 14, marginTop: 8 },
  dateTxt: { fontSize: 15, fontWeight: "700" },
  warnTxt: { fontSize: 13.5, fontWeight: "600", marginTop: 14, lineHeight: 19 },

  // completed summary
  summaryCard: { width: "100%", borderRadius: 20, borderWidth: 1, padding: 18, marginTop: 24 },
  summaryMonth: { fontSize: 12.5, fontWeight: "900", letterSpacing: 0.6, textTransform: "uppercase" },
  summaryTitle: { fontSize: 20, fontWeight: "900", letterSpacing: -0.4, marginTop: 4 },
  summaryPhoto: { width: "100%", height: 200, borderRadius: 14, marginTop: 14 },
  lyfChip: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  lyfChipTxt: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.3 },
  memoSectionLabel: { fontSize: 11.5, fontWeight: "800", letterSpacing: 0.5, textTransform: "uppercase" },
  memoPhoto: { width: 150, height: 150, borderRadius: 14 },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 18, paddingTop: 16, borderTopWidth: 1 },
  badgeCircle: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  badgeName: { fontSize: 16, fontWeight: "900", marginTop: 2 },
  yearlyCelebrate: { alignItems: "center", borderRadius: 20, borderWidth: 1.5, padding: 20, marginTop: 20, gap: 4 },
  yearlyCelebrateTitle: { fontSize: 20, fontWeight: "900", letterSpacing: -0.4, marginTop: 6 },
  artwork: { height: 130, borderRadius: 22, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  artworkGlyph: { width: 76, height: 76, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  countdownRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 16 },
  countdownTxt: { fontSize: 13, fontWeight: "600" },

  primaryWrap: { borderRadius: 16, overflow: "hidden" },
  primary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  primaryTxt: { fontSize: 16, fontWeight: "800", color: "#fff" },
  secondaryBtn: { borderWidth: 1.5, borderRadius: 16, paddingVertical: 15, alignItems: "center" },
  secondaryTxt: { fontSize: 15.5, fontWeight: "800" },
  ghostBtn: { paddingVertical: 12, alignItems: "center" },
  ghostTxt: { fontSize: 14.5, fontWeight: "700" },
});
