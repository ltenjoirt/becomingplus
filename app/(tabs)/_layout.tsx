import { useRef, useEffect } from "react";
import { View, Animated } from "react-native";
import { Tabs, useRouter, usePathname } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BottomTabBar } from "../../components/BottomTabBar";

// ─────────────────────────────────────────────────────────────────────────────
// Bottom tabs — a floating glass capsule tab bar with equal, drift-proof slots.
//
// Appearance, the five equal slots, the slot-contained active pill, badges,
// spacing, and safe-area handling all live in components/BottomTabBar (a custom
// tab bar rendered ONCE here). This layout just registers the routes (order
// matters), keeps the last-tab memory and the tab-change opacity flash, and
// hands rendering to BottomTabBar. Routes and navigation behavior are unchanged.
// ─────────────────────────────────────────────────────────────────────────────

// Phase 2: "workload" (Shared Workload) and "us" (the couple dashboard) were
// deleted — both existed only to coordinate two people. The Before+ navigation
// is redesigned deliberately in a later phase; nothing was invented to fill
// the two empty slots.
const TAB_ROUTES = ["index", "goals", "challenges"] as const;
type TabRoute = typeof TAB_ROUTES[number];

const TAB_MEMORY_KEY = "@usplus_last_tab";

function routeToHref(route: TabRoute): string {
  return route === "index" ? "/(tabs)/" : `/(tabs)/${route}`;
}

function pathnameToIdx(pathname: string): number {
  // Expo Router exposes pathnames like "/", "/(tabs)/goals", "/goals", etc.
  if (pathname === "/" || pathname === "/(tabs)" || pathname === "/(tabs)/" || pathname.endsWith("/index")) return 0;
  for (let i = TAB_ROUTES.length - 1; i >= 1; i--) {
    if (pathname.includes(TAB_ROUTES[i])) return i;
  }
  return 0;
}

export default function TabsLayout() {
  const router   = useRouter();
  const pathname = usePathname();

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

  // Persist last tab across app restarts (unchanged)
  useEffect(() => {
    AsyncStorage.setItem(TAB_MEMORY_KEY, pathname).catch(() => {});
  }, [pathname]);

  // Restore last tab on first mount, only if different from default (unchanged)
  useEffect(() => {
    AsyncStorage.getItem(TAB_MEMORY_KEY).then(saved => {
      if (!saved) return;
      const savedIdx = pathnameToIdx(saved);
      if (savedIdx > 0) {
        router.replace(routeToHref(TAB_ROUTES[savedIdx]) as any);
      }
    }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ flex: 1 }}>
      <Animated.View style={{ flex: 1, opacity: contentOp }}>
        <Tabs
          tabBar={(props) => <BottomTabBar {...props} />}
          screenOptions={{ headerShown: false }}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="goals" />
          <Tabs.Screen name="challenges" />
        </Tabs>
      </Animated.View>
    </View>
  );
}
