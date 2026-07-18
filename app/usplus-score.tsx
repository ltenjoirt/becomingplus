import React, { useEffect, useRef } from "react";
import {
  Animated, ScrollView, Text, View, Pressable,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "../context/ThemeContext";
import {
  useUsScore,
  SCORE_EVENTS,
  SCORE_TIERS,
  getTier,
  type ScoreEventType,
} from "../context/UsScoreContext";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const RING_SIZE    = 220;
const RING_STROKE  = 16;
const RING_RADIUS  = (RING_SIZE - RING_STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_BAR_HEIGHT = 80;

function dayLabel(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return "Today";
  const d = new Date(dateStr + "T12:00:00");
  return DAYS[d.getDay()];
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function UsPlusScoreScreen() {
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useTheme();
  const { score, todayDelta, todayEvents, tier, weeklyData, loading } = useUsScore();

  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    animValue.setValue(0);
    Animated.timing(animValue, {
      toValue: 1,
      duration: 1400,
      useNativeDriver: false,
    }).start();
  }, [score]);

  const strokeDashoffset = animValue.interpolate({
    inputRange:  [0, 1],
    outputRange: [CIRCUMFERENCE, CIRCUMFERENCE * (1 - score / 100)],
  });

  const today = new Date().toISOString().split("T")[0];

  const positiveEvents = Object.entries(SCORE_EVENTS).filter(([, v]) => v.delta > 0) as [ScoreEventType, typeof SCORE_EVENTS[ScoreEventType]][];
  const negativeEvents = Object.entries(SCORE_EVENTS).filter(([, v]) => v.delta < 0) as [ScoreEventType, typeof SCORE_EVENTS[ScoreEventType]][];

  const weekHigh = weeklyData.length > 0 ? Math.max(...weeklyData.map(d => d.score)) : score;
  const weekLow  = weeklyData.length > 0 ? Math.min(...weeklyData.filter(d => d.score > 0).map(d => d.score)) : score;
  const weekAvg  = weeklyData.length > 0
    ? Math.round(weeklyData.reduce((s, d) => s + d.score, 0) / weeklyData.length)
    : score;

  const netTotal = todayEvents.reduce((s, e) => s + e.delta, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={{
        paddingTop: insets.top + 8,
        paddingBottom: 12,
        paddingHorizontal: 20,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.card,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}>
        <Pressable
          onPress={() => router.back()}
          style={{ padding: 8, marginRight: 8, marginLeft: -8 }}
          hitSlop={8}
        >
          <Text style={{ fontSize: 22, color: colors.foreground }}>←</Text>
        </Pressable>
        <Text style={{ flex: 1, fontSize: 18, fontWeight: "700", color: colors.foreground }}>
          Us+ Score
        </Text>
        <Text style={{ fontSize: 22 }}>❤️</Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Score Ring Hero */}
        <View style={{ alignItems: "center", paddingTop: 36, paddingBottom: 28 }}>
          <Svg width={RING_SIZE} height={RING_SIZE}>
            {/* Track circle */}
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={colors.border + "40"}
              strokeWidth={RING_STROKE}
              fill="none"
            />
            {/* Animated filled arc */}
            <AnimatedCircle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={tier.color}
              strokeWidth={RING_STROKE}
              fill="none"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              rotation="-90"
              origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
            />
          </Svg>

          {/* Center text overlaid */}
          <View style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: RING_SIZE,
            alignItems: "center",
            justifyContent: "center",
          }}>
            <Text style={{ fontSize: 58, fontWeight: "800", color: colors.foreground, lineHeight: 64 }}>
              {score}
            </Text>
            <Text style={{ fontSize: 16, color: colors.mutedForeground, fontWeight: "500", marginTop: -4 }}>
              /100
            </Text>
          </View>

          {/* Tier badge */}
          <View style={{
            marginTop: 16,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            backgroundColor: tier.color + "18",
            borderRadius: 20,
            paddingHorizontal: 16,
            paddingVertical: 7,
            borderWidth: 1,
            borderColor: tier.color + "40",
          }}>
            <Text style={{ fontSize: 18 }}>{tier.emoji}</Text>
            <Text style={{ fontSize: 15, fontWeight: "700", color: tier.color }}>
              {tier.label}
            </Text>
          </View>

          {/* Delta indicator */}
          <View style={{ marginTop: 12 }}>
            {todayDelta > 0 ? (
              <Text style={{ fontSize: 15, fontWeight: "600", color: "#22C55E" }}>
                ⬆️ +{todayDelta} Today
              </Text>
            ) : todayDelta < 0 ? (
              <Text style={{ fontSize: 15, fontWeight: "600", color: "#EF4444" }}>
                ⬇️ {todayDelta} Today
              </Text>
            ) : (
              <Text style={{ fontSize: 14, color: colors.mutedForeground }}>
                No change today
              </Text>
            )}
          </View>
        </View>

        {/* Weekly Trend */}
        <View style={{
          marginHorizontal: 20,
          marginBottom: 20,
          backgroundColor: colors.card,
          borderRadius: 20,
          padding: 20,
          shadowColor: "#000",
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 3,
        }}>
          <Text style={{
            fontSize: 11,
            fontWeight: "700",
            letterSpacing: 1.2,
            color: colors.mutedForeground,
            marginBottom: 18,
          }}>
            THIS WEEK
          </Text>

          <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
            {weeklyData.map((item, i) => {
              const isToday = item.date === today;
              const barH = item.score > 0 ? Math.max(4, (item.score / 100) * MAX_BAR_HEIGHT) : 4;
              const barTier = getTier(item.score);
              return (
                <View key={item.date} style={{ alignItems: "center", flex: 1 }}>
                  {item.score > 0 && (
                    <Text style={{
                      fontSize: 10,
                      fontWeight: "700",
                      color: barTier.color,
                      marginBottom: 4,
                    }}>
                      {item.score}
                    </Text>
                  )}
                  <View style={{
                    width: isToday ? 28 : 22,
                    height: barH,
                    borderRadius: 6,
                    backgroundColor: item.score > 0 ? barTier.color : colors.border,
                    ...(isToday ? {
                      shadowColor: barTier.color,
                      shadowOpacity: 0.5,
                      shadowRadius: 8,
                      shadowOffset: { width: 0, height: 0 },
                      elevation: 4,
                    } : {}),
                  }} />
                  <Text style={{
                    marginTop: 6,
                    fontSize: 10,
                    fontWeight: isToday ? "700" : "500",
                    color: isToday ? colors.foreground : colors.mutedForeground,
                  }}>
                    {dayLabel(item.date, today)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Today's Changes */}
        <View style={{
          marginHorizontal: 20,
          marginBottom: 20,
          backgroundColor: colors.card,
          borderRadius: 20,
          padding: 20,
          shadowColor: "#000",
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 3,
        }}>
          <Text style={{
            fontSize: 11,
            fontWeight: "700",
            letterSpacing: 1.2,
            color: colors.mutedForeground,
            marginBottom: 16,
          }}>
            TODAY'S CHANGES
          </Text>

          {todayEvents.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 16 }}>
              <Text style={{ fontSize: 24, marginBottom: 8 }}>📋</Text>
              <Text style={{ fontSize: 14, color: colors.mutedForeground, textAlign: "center" }}>
                No changes yet today
              </Text>
              <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: "center", marginTop: 4 }}>
                Start with your daily check-in to earn +3 points
              </Text>
            </View>
          ) : (
            <>
              {todayEvents.map((event, i) => (
                <View key={i} style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingVertical: 10,
                  borderBottomWidth: i < todayEvents.length - 1 ? 1 : 0,
                  borderBottomColor: colors.border,
                  gap: 12,
                }}>
                  <View style={{
                    minWidth: 44,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: event.delta >= 0 ? "#22C55E18" : "#EF444418",
                    borderRadius: 10,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                  }}>
                    <Text style={{
                      fontSize: 13,
                      fontWeight: "700",
                      color: event.delta >= 0 ? "#22C55E" : "#EF4444",
                    }}>
                      {event.delta >= 0 ? `+${event.delta}` : event.delta}
                    </Text>
                  </View>
                  <Text style={{ flex: 1, fontSize: 14, fontWeight: "500", color: colors.foreground }}>
                    {event.label}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
                    {formatTime(event.ts)}
                  </Text>
                </View>
              ))}

              <View style={{
                marginTop: 14,
                paddingTop: 14,
                borderTopWidth: 1,
                borderTopColor: colors.border,
                flexDirection: "row",
                justifyContent: "flex-end",
                alignItems: "center",
              }}>
                <Text style={{
                  fontSize: 15,
                  fontWeight: "700",
                  color: netTotal >= 0 ? "#22C55E" : "#EF4444",
                }}>
                  Net: {netTotal >= 0 ? `+${netTotal}` : netTotal} Today
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Score Breakdown */}
        <View style={{
          marginHorizontal: 20,
          marginBottom: 20,
          backgroundColor: colors.card,
          borderRadius: 20,
          padding: 20,
          shadowColor: "#000",
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 3,
        }}>
          <Text style={{
            fontSize: 11,
            fontWeight: "700",
            letterSpacing: 1.2,
            color: colors.mutedForeground,
            marginBottom: 16,
          }}>
            HOW SCORES ARE EARNED
          </Text>

          <Text style={{
            fontSize: 13,
            fontWeight: "700",
            color: "#22C55E",
            marginBottom: 10,
          }}>
            Positive Actions
          </Text>
          {positiveEvents.map(([, def], i) => (
            <View key={i} style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingVertical: 9,
              borderBottomWidth: i < positiveEvents.length - 1 ? 1 : 0,
              borderBottomColor: colors.border,
            }}>
              <Text style={{ fontSize: 14, color: colors.foreground, flex: 1 }}>
                {def.label}
              </Text>
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#22C55E" }}>
                +{def.delta}
              </Text>
            </View>
          ))}

          <View style={{ height: 20 }} />

          <Text style={{
            fontSize: 13,
            fontWeight: "700",
            color: "#F97316",
            marginBottom: 10,
          }}>
            Negative Actions
          </Text>
          {negativeEvents.map(([, def], i) => (
            <View key={i} style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingVertical: 9,
              borderBottomWidth: i < negativeEvents.length - 1 ? 1 : 0,
              borderBottomColor: colors.border,
            }}>
              <Text style={{ fontSize: 14, color: colors.foreground, flex: 1 }}>
                {def.label}
              </Text>
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#EF4444" }}>
                {def.delta}
              </Text>
            </View>
          ))}
        </View>

        {/* All-Time Stats */}
        {weeklyData.length > 0 && (
          <View style={{
            marginHorizontal: 20,
            marginBottom: 20,
            backgroundColor: colors.card,
            borderRadius: 20,
            padding: 20,
            shadowColor: "#000",
            shadowOpacity: 0.06,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
            elevation: 3,
          }}>
            <Text style={{
              fontSize: 11,
              fontWeight: "700",
              letterSpacing: 1.2,
              color: colors.mutedForeground,
              marginBottom: 16,
            }}>
              THIS WEEK'S STATS
            </Text>

            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View style={{ alignItems: "center", flex: 1 }}>
                <Text style={{ fontSize: 26, fontWeight: "800", color: "#22C55E" }}>
                  {weekHigh}
                </Text>
                <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>
                  Highest
                </Text>
              </View>
              <View style={{
                width: 1,
                backgroundColor: colors.border,
                marginVertical: 4,
              }} />
              <View style={{ alignItems: "center", flex: 1 }}>
                <Text style={{ fontSize: 26, fontWeight: "800", color: colors.foreground }}>
                  {weekAvg}
                </Text>
                <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>
                  Average
                </Text>
              </View>
              <View style={{
                width: 1,
                backgroundColor: colors.border,
                marginVertical: 4,
              }} />
              <View style={{ alignItems: "center", flex: 1 }}>
                <Text style={{ fontSize: 26, fontWeight: "800", color: "#EF4444" }}>
                  {weekLow}
                </Text>
                <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>
                  Lowest
                </Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
