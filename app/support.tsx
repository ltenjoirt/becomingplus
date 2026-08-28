import React, { useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet, Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { LEGAL_URLS } from "../constants/legal";

const FAQ_ITEMS = [
  { q: "How do I connect with my partner?", a: "Go to your Profile tab and share your 4-digit invite code. Your partner enters it to pair." },
  { q: "How does the streak work?", a: "Complete any goal, challenge, or check-in each day to extend your streak. Missing a day resets it unless you have a freeze." },
  { q: "Do I need a partner to use Becoming+?", a: "No. Becoming+ is built for one person. Every goal, habit, reflection, and check-in works entirely on your own — there is nothing to unlock and no one to invite." },
  { q: "How do I disconnect from my partner?", a: "Go to Profile → your connection card → Disconnect. This cannot be undone without re-pairing." },
  { q: "Are my goals private?", a: "Goals and challenges are shared with your partner. Check-in moods are only visible to you." },
  { q: "How do challenge points work?", a: "Log progress in the Challenges tab. The first person to reach the target wins!" },
];

export default function SupportScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: 120 }}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient colors={["#0a120a", "#0d0d0d"]} style={[styles.hero, { paddingTop: insets.top + 16 }]}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="chevron-back" size={24} color="rgba(255,255,255,0.8)" />
          </Pressable>
          <Text style={styles.heroTitle}>Support</Text>
          <View style={{ width: 24 }} />
        </View>
        <Text style={styles.heroSub}>We're here to help. Find answers or reach out below. 🛟</Text>
      </LinearGradient>

      {/* Quick links */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>QUICK LINKS</Text>
        <View style={{ gap: 8 }}>
          {[
            { icon: "mail-outline",         label: "Contact Support",  action: () => Linking.openURL("mailto:support@usplus.app")   },
            { icon: "logo-github",           label: "Report a Bug",     action: () => router.push("/request-feature" as any)         },
            { icon: "document-text-outline", label: "Terms of Service", action: () => Linking.openURL(LEGAL_URLS.terms).catch(() => {})         },
            { icon: "lock-closed-outline",   label: "Privacy Policy",   action: () => Linking.openURL(LEGAL_URLS.privacy).catch(() => {})       },
            { icon: "trash-outline",         label: "Delete Account",   action: () => Linking.openURL(LEGAL_URLS.deleteAccount).catch(() => {}) },
          ].map(item => (
            <Pressable
              key={item.label}
              style={[styles.linkCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
              onPress={item.action}
            >
              <View style={[styles.linkIcon, { backgroundColor: colors.primary + "18" }]}>
                <Ionicons name={item.icon as any} size={18} color={colors.primary} />
              </View>
              <Text style={[styles.linkLabel, { color: colors.foreground }]}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
            </Pressable>
          ))}
        </View>
      </View>

      {/* FAQ */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>FREQUENTLY ASKED</Text>
        <View style={{ gap: 8 }}>
          {FAQ_ITEMS.map((item, i) => (
            <Pressable
              key={i}
              style={[styles.faqCard, { backgroundColor: colors.card, borderColor: colors.border + "50" }]}
              onPress={() => setOpenFaq(openFaq === i ? null : i)}
            >
              <View style={styles.faqRow}>
                <Text style={[styles.faqQ, { color: colors.foreground, flex: 1 }]}>{item.q}</Text>
                <Ionicons name={openFaq === i ? "chevron-up" : "chevron-down"} size={16} color={colors.mutedForeground} />
              </View>
              {openFaq === i && (
                <Text style={[styles.faqA, { color: colors.mutedForeground }]}>{item.a}</Text>
              )}
            </Pressable>
          ))}
        </View>
      </View>

      {/* Version */}
      <Text style={[styles.version, { color: colors.mutedForeground }]}>Becoming+ v1.0 · Made with ❤️</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero:        { paddingBottom: 24, paddingHorizontal: 20, gap: 12 },
  headerRow:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroTitle:   { fontSize: 20, fontWeight: "800", color: "#fff" },
  heroSub:     { fontSize: 13, color: "rgba(255,255,255,0.5)", lineHeight: 20 },
  section:     { padding: 20, gap: 12 },
  sectionTitle:{ fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  linkCard:    { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  linkIcon:    { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  linkLabel:   { flex: 1, fontSize: 14, fontWeight: "600" },
  faqCard:     { borderRadius: 14, padding: 14, gap: 10, borderWidth: 1 },
  faqRow:      { flexDirection: "row", alignItems: "center", gap: 10 },
  faqQ:        { fontSize: 14, fontWeight: "600", lineHeight: 20 },
  faqA:        { fontSize: 13, lineHeight: 20 },
  version:     { textAlign: "center", fontSize: 12, paddingBottom: 16 },
});
