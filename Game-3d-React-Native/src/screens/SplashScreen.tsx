import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

interface SplashScreenProps {
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const carSlide = useRef(new Animated.Value(-260)).current;
  const logoScale = useRef(new Animated.Value(0.7)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const streakAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(streakAnim, {
        toValue: 1,
        duration: 750,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ).start();

    Animated.parallel([
      Animated.spring(carSlide, {
        toValue: 0,
        friction: 6,
        tension: 45,
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 5,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 650,
        useNativeDriver: true,
      }),
      Animated.timing(progress, {
        toValue: 1,
        duration: 2400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();

    const timer = setTimeout(onFinish, 2600);
    return () => clearTimeout(timer);
  }, [carSlide, logoOpacity, logoScale, onFinish, progress, streakAnim]);

  const streakTranslate = streakAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [280, -280],
  });

  const barWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <LinearGradient
      colors={["#050914", "#0f172a", "#1e1b4b"]}
      style={styles.container}
    >
      {/* Animated Speed Streaks */}
      {[0, 1, 2, 3, 4].map((idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.speedLine,
            {
              top: 120 + idx * 115,
              width: 90 + idx * 24,
              opacity: 0.16 + idx * 0.04,
              transform: [{ translateX: streakTranslate }],
            },
          ]}
        />
      ))}

      {/* Speeding Car Badge */}
      <Animated.View
        style={[styles.carStage, { transform: [{ translateX: carSlide }] }]}
      >
        <View style={styles.nitroTrail} />
        <View style={styles.carCircle}>
          <Image
            source={require("../../assets/icon.png")}
            style={styles.carIconImg}
          />
        </View>
        <View style={styles.speedDotTrail} />
      </Animated.View>

      {/* Title Reveal */}
      <Animated.View
        style={[
          styles.titleWrap,
          { opacity: logoOpacity, transform: [{ scale: logoScale }] },
        ]}
      >
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            NO LIMITS • PURE ADRENALINE • 30 STAGES
          </Text>
        </View>
        <Text style={styles.title}>
          APEX <Text style={styles.titleAccent}>VELOCITY</Text>
        </Text>
        {/* <Text style={styles.credit}>
          Developed by -{' '}
          <Text style={styles.creditName}>
            {[
              { ch: 'P', col: '#facc15' },
              { ch: 'r', col: '#fb923c' },
              { ch: 'i', col: '#f472b6' },
              { ch: 'n', col: '#c084fc' },
              { ch: 'c', col: '#60a5fa' },
              { ch: 'e', col: '#38bdf8' },
            ].map((item, i) => (
              <Text key={i} style={{ color: item.col }}>
                {item.ch}
              </Text>
            ))}
          </Text>
        </Text> */}
      </Animated.View>

      {/* Turbo Loader */}
      <View style={styles.loaderWrap}>
        <Text style={styles.loaderLabel}>IGNITING 3D ENGINE...</Text>
        <View style={styles.loaderTrack}>
          <Animated.View style={[styles.loaderFill, { width: barWidth }]} />
        </View>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    overflow: "hidden",
  },
  speedLine: {
    position: "absolute",
    height: 3,
    backgroundColor: "#38bdf8",
    borderRadius: 99,
  },
  carStage: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  nitroTrail: {
    width: 68,
    height: 10,
    borderRadius: 99,
    backgroundColor: "#f97316",
    marginRight: -16,
    opacity: 0.85,
  },
  speedDotTrail: {
    width: 18,
    height: 4,
    borderRadius: 99,
    backgroundColor: "#38bdf8",
    marginLeft: 6,
  },
  carCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: "rgba(56, 189, 248, 0.14)",
    borderWidth: 2,
    borderColor: "#38bdf8",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  carIconImg: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  titleWrap: {
    alignItems: "center",
  },
  badge: {
    backgroundColor: "rgba(56, 189, 248, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.4)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 12,
  },
  badgeText: {
    color: "#38bdf8",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  title: {
    fontSize: 38,
    fontWeight: "900",
    color: "#f8fafc",
    letterSpacing: 1,
  },
  titleAccent: {
    color: "#38bdf8",
  },
  credit: {
    marginTop: 6,
    fontSize: 13,
    color: "#94a3b8",
    fontWeight: "600",
  },
  creditName: {
    fontFamily: Platform.select({
      ios: "Snell Roundhand",
      android: "serif",
      web: "'Apple Chancery', 'Brush Script MT', 'Segoe Script', Georgia, serif",
    }),
    color: "#facc15",
    fontSize: 24,
    fontWeight: "800",
    fontStyle: "italic",
    letterSpacing: 1,
    textShadowColor: "rgba(250, 204, 21, 0.55)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  loaderWrap: {
    position: "absolute",
    bottom: 52,
    width: "78%",
    maxWidth: 320,
    alignItems: "center",
  },
  loaderLabel: {
    color: "#94a3b8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  loaderTrack: {
    width: "100%",
    height: 7,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 99,
    overflow: "hidden",
  },
  loaderFill: {
    height: "100%",
    backgroundColor: "#38bdf8",
    borderRadius: 99,
  },
});
