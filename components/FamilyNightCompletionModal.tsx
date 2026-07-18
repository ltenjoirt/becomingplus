import React, { useEffect, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { FullThemeColors } from "../context/ThemeContext";
import { FamilyNightEvent } from "../context/FamilyNightContext";

// Prompts both parents for one photo (+ optional "favorite part") right after
// a scheduled Family Night's date has passed — saved straight into the
// app-wide Memories feature (lib/familyNightMemoryService.ts).

interface Props {
  visible: boolean;
  colors:  FullThemeColors;
  event:   FamilyNightEvent | null;
  onSkip:  () => void;
  onSave:  (photoUri: string | undefined, favoritePart: string) => Promise<void> | void;
}

export function FamilyNightCompletionModal({ visible, colors, event, onSkip, onSave }: Props) {
  const [photoUri, setPhotoUri]         = useState<string | undefined>(undefined);
  const [favoritePart, setFavoritePart] = useState("");
  const [saving, setSaving]             = useState(false);
  const S = makeStyles(colors);

  useEffect(() => { if (visible) { setPhotoUri(undefined); setFavoritePart(""); setSaving(false); } }, [visible]);

  if (!event) return null;

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("Permission needed", "Allow photo library access to add a photo."); return; }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] as any, quality: 0.75 });
    if (!r.canceled) setPhotoUri(r.assets[0].uri);
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { Alert.alert("Permission needed", "Allow camera access to take a photo."); return; }
    const r = await ImagePicker.launchCameraAsync({ quality: 0.75 });
    if (!r.canceled) setPhotoUri(r.assets[0].uri);
  };

  const save = async () => {
    setSaving(true);
    await onSave(photoUri, favoritePart);
    setSaving(false);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onSkip}>
      <View style={S.overlay}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ width: "100%" }}>
          <View style={[S.sheet, { backgroundColor: colors.background }]}>
            <View style={[S.handle, { backgroundColor: colors.border + "80" }]} />
            <Text style={{ fontSize: 30, textAlign: "center" }}>🎉</Text>
            <Text style={[S.title, { color: colors.foreground }]}>How was{"\n"}{event.title}?</Text>
            <Text style={[S.sub, { color: colors.mutedForeground }]}>Save a photo to remember it by</Text>

            <Pressable onPress={photoUri ? pickPhoto : () => Alert.alert("Add Photo", "", [
              { text: "Camera Roll", onPress: pickPhoto },
              { text: "Take Photo",  onPress: takePhoto },
              { text: "Cancel", style: "cancel" },
            ])} style={[S.photoBox, { backgroundColor: colors.card, borderColor: colors.border + "40" }]}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={S.photoImg} />
              ) : (
                <View style={{ alignItems: "center", gap: 6 }}>
                  <Ionicons name="camera-outline" size={26} color={colors.mutedForeground} />
                  <Text style={{ fontSize: 12.5, fontWeight: "700", color: colors.mutedForeground }}>Add a photo</Text>
                </View>
              )}
            </Pressable>

            <TextInput
              style={[S.notesInput, { backgroundColor: colors.card, borderColor: colors.border + "40", color: colors.foreground }]}
              value={favoritePart}
              onChangeText={setFavoritePart}
              placeholder="What was your favorite part?"
              placeholderTextColor={colors.mutedForeground}
              multiline
            />

            <Pressable disabled={saving} onPress={save} style={{ borderRadius: 18, overflow: "hidden", marginTop: 4 }}>
              <LinearGradient colors={[colors.primary, colors.purple]} style={S.saveBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={S.saveBtnText}>{saving ? "Saving…" : "Save to Memories"}</Text>
              </LinearGradient>
            </Pressable>
            <Pressable disabled={saving} onPress={onSkip} style={{ marginTop: 10, alignItems: "center" }}>
              <Text style={{ fontSize: 13.5, fontWeight: "700", color: colors.mutedForeground }}>Skip</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const makeStyles = (c: FullThemeColors) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, gap: 12 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 4 },
  title: { fontSize: 20, fontWeight: "800", textAlign: "center", lineHeight: 26 },
  sub: { fontSize: 13.5, fontWeight: "500", textAlign: "center", marginBottom: 6 },

  photoBox: { height: 160, borderRadius: 18, borderWidth: 1.5, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  photoImg: { width: "100%", height: "100%" },

  notesInput: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, fontWeight: "500", minHeight: 60, textAlignVertical: "top" },

  saveBtn: { paddingVertical: 16, alignItems: "center" },
  saveBtnText: { fontSize: 15.5, fontWeight: "800", color: "#fff" },
});
