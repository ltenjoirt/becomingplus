import { useRef, useEffect } from "react";
import { View, Animated } from "react-native";
import { Tabs, usePathname } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "../../context/ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// The route group, with no tab bar and no menu.
//
// `index` is CARRY IT WITH YOU — the app opens on today's identity content
// rather than on a dashboard describing it. Because that is settled by the
// ROUTE, no launch-time rule is needed to send anyone there, and none exists.
//
// The one control that leaves Carry is the four-square button drawn by the
// screen itself, and it has exactly one destination: /today, the Foundation.
//
// ── Nothing was deleted to do that ───────────────────────────────────────────
//
// The former Home dashboard is `home.tsx`, whole and unedited. Grow, Me,
// Journey, Wisdom and Challenges are all still registered screens with their
// paths unchanged. What they do NOT currently have is an entry point: the
// bottom bar held them, and this change removes it without replacing it,
// deliberately — see the note in the handover. Wiring them back up is a
// navigation decision that has not been made yet, not an accident.
// ─────────────────────────────────────────────────────────────────────────────

const TAB_MEMORY_KEY = "@usplus_last_tab";



export default function TabsLayout() {
  const pathname = usePathname();
  const { colors } = useTheme();

  // Subtle opacity flash on every tab change (unchanged behavior)
  const contentOp   = useRef(new Animated.Value(1)).current;
  const firstMount  = useRef(true);
  useEffect(() => {
    if (firstMount.current) { firstMount.current = false; return; }
    Animated.sequence([
      Animated.timing(contentOp, { toValue: 0.88, duration: 60,  useNativeDriver: true }),
      Animated.timing(contentOp, { toValue: 1.0,  duration: 200, useNativeDriver: true }),
    ]).start();
  }, [pathname]);

  // ── The tab memory is retired ────────────────────────────────────────────
  //
  // This stored the last tab and `router.replace`d back to it on launch. That
  // made sense when a bottom bar existed. It does not now: `index` is the only
  // tab with an entry point and the rest are registered `href: null`, so anyone
  // whose saved value was `goals` or `me` — from any older build — was replaced
  // onto a screen with no tab bar and no way back out.
  //
  // The key is CLEARED once rather than merely ignored, so a user already
  // carrying a stale value is fixed on their next launch instead of keeping a
  // dead pointer forever. Nothing writes it again.
  useEffect(() => {
    AsyncStorage.removeItem(TAB_MEMORY_KEY).catch(() => {});
  }, []);

  // Both wrappers and the tab scenes are painted explicitly.
  //
  // The tab-change flash dips this Animated.View to 0.88 opacity, and a
  // translucent view shows whatever is behind it — so while these were
  // unpainted, every tab change washed 12% of the navigator's default LIGHT
  // background over the screen, and any frame where a scene had not yet drawn
  // showed it outright. `sceneStyle` does the same job for the tab scenes that
  // `contentStyle` does for the root stack's cards.
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Animated.View style={{ flex: 1, backgroundColor: colors.background, opacity: contentOp }}>
        <Tabs
          tabBar={() => null}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: colors.background },
          }}
        >
          <Tabs.Screen name="index" />
          {/* The former Home dashboard. Kept whole and still routable — it was
              not redesigned or deleted, it simply stopped being what the app
              opens on. */}
          <Tabs.Screen name="home"  options={{ href: null }} />
          <Tabs.Screen name="goals" options={{ href: null }} />
          <Tabs.Screen name="me"    options={{ href: null }} />
          {/* Registered so these still resolve, but href: null keeps them out
              of the tab bar. Nothing about the screens themselves changed. */}
          <Tabs.Screen name="journey"    options={{ href: null }} />
          <Tabs.Screen name="wisdom"     options={{ href: null }} />
          <Tabs.Screen name="challenges" options={{ href: null }} />
        </Tabs>
      </Animated.View>

    </View>
  );
}
