import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, ActivityIndicator, Modal, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, FullThemeColors } from "../context/ThemeContext";
import { useUser } from "../context/UserContext";
import { useDrawTogetherGallery, DrawTogetherArtwork } from "../lib/drawTogether/service";
import { SketchCanvas } from "../components/sketch/SketchCanvas";

// ── Draw Together Gallery ─────────────────────────────────────────────────────
// The couple's shared, permanent collection of every finished collaborative
// drawing. Reads the durable artwork docs (couples/{id}/drawTogetherGallery), so
// both partners see the same artworks and can reopen any of them — rendered
// exactly as they were when the game ended — after restarting the app.
// ──────────────────────────────────────────────────────────────────────────────

function fmtDate(iso?: string): string {
  if (!iso) return "";
  try { return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  catch { return ""; }
}

export default function DrawTogetherGalleryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const { coupleId } = useUser();
  const S = makeStyles(colors);
  const { entries, loading } = useDrawTogetherGallery(coupleId ?? null);
  const [open, setOpen] = useState<DrawTogetherArtwork | null>(null);

  return (
    <View style={[S.root, { backgroundColor: colors.background }]}>
      <View style={[S.nav, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[S.navTitle, { color: colors.foreground }]}>Draw Together Gallery</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={S.center}><ActivityIndicator color={colors.primary} /></View>
      ) : entries.length === 0 ? (
        <View style={S.center}>
          <Text style={{ fontSize: 46 }}>🎨</Text>
          <Text style={[S.emptyTitle, { color: colors.foreground }]}>No drawings yet</Text>
          <Text style={[S.emptySub, { color: colors.mutedForeground }]}>Finish a Draw Together game and your artwork will be saved here for both of you.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
          <Text style={[S.intro, { color: colors.mutedForeground }]}>Every drawing you've made together — tap any to view it full-size.</Text>
          <View style={S.grid}>
            {entries.map(e => (
              <Pressable key={e.id} onPress={() => setOpen(e)} style={[S.thumb, { borderColor: colors.border + "50" }]} accessibilityRole="button" accessibilityLabel={`Open ${e.prompt}`}>
                <View style={S.thumbCanvas}>
                  <SketchCanvas strokes={e.strokes ?? []} remoteLive={null} onChange={() => {}} color="#1E1E1E" size={4} tool="pen" disabled />
                </View>
                <View style={S.thumbFoot}>
                  <Text style={[S.thumbPrompt, { color: colors.foreground }]} numberOfLines={1}>{e.prompt}</Text>
                  <Text style={[S.thumbMeta, { color: colors.mutedForeground }]} numberOfLines={1}>
                    {e.category ? `${e.category} · ` : ""}{fmtDate(e.completedAt)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      <ArtworkViewer artwork={open} colors={colors} S={S} onClose={() => setOpen(null)} insetsTop={insets.top} insetsBottom={insets.bottom} />
    </View>
  );
}

function ArtworkViewer({ artwork, colors, S, onClose, insetsTop, insetsBottom }: {
  artwork: DrawTogetherArtwork | null; colors: FullThemeColors; S: any; onClose: () => void; insetsTop: number; insetsBottom: number;
}) {
  const { width } = useWindowDimensions();
  const side = Math.min(width - 32, 520);
  return (
    <Modal visible={!!artwork} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <View style={[S.root, { backgroundColor: colors.background }]}>
        <View style={[S.nav, { paddingTop: insetsTop + 8 }]}>
          <Pressable onPress={onClose} hitSlop={16} style={S.navBtn} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={[S.navTitle, { color: colors.foreground }]} numberOfLines={1}>{artwork?.prompt ?? ""}</Text>
          <View style={{ width: 40 }} />
        </View>
        {!!artwork && (
          <ScrollView contentContainerStyle={{ alignItems: "center", padding: 16, paddingBottom: insetsBottom + 30 }}>
            <View style={[S.viewerCanvas, { width: side, height: side, borderColor: colors.border + "70" }]}>
              <SketchCanvas strokes={artwork.strokes ?? []} remoteLive={null} onChange={() => {}} color="#1E1E1E" size={4} tool="pen" disabled />
            </View>
            <Text style={[S.viewerMeta, { color: colors.mutedForeground }]}>
              {artwork.category ? `${artwork.category}` : "Draw Together"}
              {artwork.modifier ? ` · ${artwork.modifier}` : ""}
            </Text>
            <Text style={[S.viewerMeta, { color: colors.mutedForeground }]}>{fmtDate(artwork.completedAt)}</Text>
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.border + "30" },
  navBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, fontSize: 16, fontWeight: "800", textAlign: "center" },

  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: "800", textAlign: "center", marginTop: 4 },
  emptySub: { fontSize: 14, fontWeight: "500", textAlign: "center", lineHeight: 20 },

  intro: { fontSize: 13.5, fontWeight: "500", lineHeight: 19, marginBottom: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 12 },
  thumb: { width: "47%", borderRadius: 16, borderWidth: 1, overflow: "hidden", marginBottom: 4 },
  thumbCanvas: { aspectRatio: 1, backgroundColor: "#FFFFFF" },
  thumbFoot: { padding: 10, gap: 2 },
  thumbPrompt: { fontSize: 13.5, fontWeight: "800" },
  thumbMeta: { fontSize: 11.5, fontWeight: "600" },

  viewerCanvas: { borderRadius: 20, borderWidth: 1, overflow: "hidden", backgroundColor: "#FFFFFF" },
  viewerMeta: { fontSize: 13, fontWeight: "700", textAlign: "center", marginTop: 10 },
});
