// Persistence for the Weekly Reflection / Monthly Growth Check periods.
// Split from lib/reflectionSchedule so the period maths there stays pure and
// testable without a React Native environment.
//
// Local-only for now. These are personal reflections with no cross-device
// urgency; when the reflection content itself lands this can move under
// users/{accountId} alongside everything else.

import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ReflectionPeriods } from "./reflectionSchedule";

const KEY = "beforeplus_reflection_periods_v1";

export async function loadReflectionPeriods(): Promise<ReflectionPeriods> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ReflectionPeriods) : {};
  } catch {
    return {};
  }
}

export async function saveReflectionPeriods(p: ReflectionPeriods): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
}
