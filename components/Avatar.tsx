import React, { useState, useEffect, useRef } from "react";
import { Animated, Image, Text } from "react-native";

// In-session cache of URLs that have been successfully prefetched.
// Shared across all Avatar instances — if any screen already fetched a URL,
// every subsequent Avatar render for that URL is instant (no skeleton shown).
const prefetchedUrls = new Set<string>();

type Props = {
  uri?: string | null;
  name: string;
  textSize?: number;
  textColor?: string;
};

// Drop-in replacement for the {profilePicture ? <Image/> : <Text>initial</Text>} pattern.
// Renders the inner fill of an avatar circle — wrap it in whatever outer <View> you like.
// Behaviour:
//   • When a new uri arrives, prefetch it first, then swap in — old photo stays visible
//     during the load (stale-while-revalidate), avoiding a flash of blank space.
//   • While loading with no prior photo, shows a pulsing skeleton instead of initials so
//     the correct initial is never shown alongside a photo that is about to appear.
//   • Initials are only rendered when there is genuinely no profile photo URL.
export default function Avatar({ uri, name, textSize = 28, textColor = "#fff" }: Props) {
  // shownUri: what is currently painted. Stays at the previous value while a new uri
  // prefetches (stale-while-revalidate), so the old photo stays on screen during updates.
  const [shownUri, setShownUri] = useState<string | undefined>(
    uri && prefetchedUrls.has(uri) ? uri : undefined
  );
  // loading: true only when uri is truthy but the image is not yet ready to display.
  const [loading, setLoading] = useState(!!uri && !prefetchedUrls.has(uri));

  const shimmer = useRef(new Animated.Value(0.3)).current;
  const shimmerLoop = useRef<Animated.CompositeAnimation | null>(null);
  // Fades the photo in the first time it appears (skeleton/initials → photo).
  // Starts pre-filled to 1 when already cached this session, so a re-render
  // of an already-loaded avatar never re-fades.
  const photoFade = useRef(new Animated.Value(uri && prefetchedUrls.has(uri) ? 1 : 0)).current;

  useEffect(() => {
    if (loading) {
      shimmerLoop.current = Animated.loop(
        Animated.sequence([
          Animated.timing(shimmer, { toValue: 0.7, duration: 700, useNativeDriver: true }),
          Animated.timing(shimmer, { toValue: 0.3, duration: 700, useNativeDriver: true }),
        ])
      );
      shimmerLoop.current.start();
    } else {
      shimmerLoop.current?.stop();
    }
    return () => shimmerLoop.current?.stop();
  }, [loading]);

  useEffect(() => {
    if (!uri) {
      // Photo removed — clear immediately and stop loading.
      setShownUri(undefined);
      setLoading(false);
      return;
    }

    if (prefetchedUrls.has(uri)) {
      // Already cached this session — instant display, no skeleton.
      setShownUri(uri);
      setLoading(false);
      return;
    }

    // New URL: keep showing shownUri (previous photo or undefined) while prefetching.
    // Only show skeleton if there is no previous photo to display.
    setLoading(prev => !shownUri || prev);

    Image.prefetch(uri)
      .then(() => {
        prefetchedUrls.add(uri);
        setShownUri(uri);
      })
      .catch(() => {
        // Prefetch failed (e.g. offline). Display anyway — RN Image will retry.
        setShownUri(uri);
      })
      .finally(() => setLoading(false));
  }, [uri]);

  const hasFadedRef = useRef(!!(uri && prefetchedUrls.has(uri)));
  useEffect(() => {
    if (shownUri && !hasFadedRef.current) {
      hasFadedRef.current = true;
      Animated.timing(photoFade, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    }
  }, [shownUri]);

  const initial = (name || "?")[0].toUpperCase();

  if (shownUri) {
    return (
      <Animated.Image
        source={{ uri: shownUri }}
        style={{ width: "100%", height: "100%", borderRadius: 9999, opacity: photoFade }}
        onError={() => {
          prefetchedUrls.delete(shownUri);
          setShownUri(undefined);
        }}
      />
    );
  }

  if (loading) {
    return (
      <Animated.View
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 9999,
          backgroundColor: "rgba(255,255,255,0.25)",
          opacity: shimmer,
        }}
      />
    );
  }

  return (
    <Text style={{ fontSize: textSize, fontWeight: "800", color: textColor }}>
      {initial}
    </Text>
  );
}
