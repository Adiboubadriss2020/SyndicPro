import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated, Dimensions } from "react-native";
import { Text } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Colors } from "../../constants/Colors";
import { useResponsive } from "../../hooks/useResponsive";

interface SplashScreenProps {
  navigation: any;
}

export const SplashScreen = ({ navigation }: SplashScreenProps) => {
  const { width, isMobile } = useResponsive();
  const logoScale = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const progressWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    startAnimations();
  }, []);

  const startAnimations = () => {
    // Logo animation
    Animated.sequence([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    // Text animations with delay
    setTimeout(() => {
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();
    }, 800);

    setTimeout(() => {
      Animated.timing(subtitleOpacity, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();
    }, 1200);

    // Progress bar animation
    const targetWidth = isMobile ? width * 0.7 : 300;
    setTimeout(() => {
      Animated.timing(progressWidth, {
        toValue: targetWidth,
        duration: 2000,
        useNativeDriver: false,
      }).start(() => {
        // Navigate to Auth after animations complete
        setTimeout(() => {
          navigation.replace("Login");
        }, 500);
      });
    }, 1600);
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={[Colors.primary, Colors.primary + "dd", Colors.primary + "99"]}
        style={styles.gradient}
        locations={[0, 0.6, 1]}
      >
        <View style={styles.content}>
          {/* Logo Section */}
          <Animated.View
            style={[
              styles.logoContainer,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <View style={styles.logoCircle}>
              <MaterialCommunityIcons
                name="office-building"
                size={isMobile ? 80 : 100}
                color="#fff"
              />
            </View>
          </Animated.View>

          {/* App Title */}
          <Animated.View
            style={[styles.titleContainer, { opacity: textOpacity }]}
          >
            <Text variant={isMobile ? "displaySmall" : "displayMedium"} style={styles.appTitle}>
              SyndicPro
            </Text>
          </Animated.View>

          {/* Subtitle */}
          <Animated.View
            style={[styles.subtitleContainer, { opacity: subtitleOpacity }]}
          >
            <Text variant="headlineSmall" style={styles.appSubtitle}>
              Gestion Immobilière
            </Text>
            <Text variant="titleMedium" style={styles.appTagline}>
              Intelligente & Moderne
            </Text>
          </Animated.View>

          {/* Progress Bar */}
          <View style={styles.progressContainer}>
            <View style={[styles.progressBackground, !isMobile && { width: 300 }]}>
              <Animated.View
                style={[styles.progressBar, { width: progressWidth }]}
              />
            </View>
            <Text variant="bodySmall" style={styles.loadingText}>
              Chargement...
            </Text>
          </View>

          {/* Bottom Info */}
          <View style={styles.bottomInfo}>
            <Text variant="bodySmall" style={styles.versionText}>
              Version 1.0.0
            </Text>
            <Text variant="bodySmall" style={styles.copyrightText}>
              © 2026 SyndicPro
            </Text>
          </View>
        </View>

        {/* Decorative elements */}
        {!isMobile && (
          <>
            <View style={[styles.decorativeCircle1, { top: -100, right: -100, width: 300, height: 300, borderRadius: 150 }]} />
            <View style={[styles.decorativeCircle2, { bottom: -50, left: -50, width: 200, height: 200, borderRadius: 100 }]} />
          </>
        )}
        {isMobile && (
          <>
            <View style={styles.decorativeCircle1} />
            <View style={styles.decorativeCircle2} />
            <View style={styles.decorativeCircle3} />
          </>
        )}
      </LinearGradient>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
    position: "relative",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 40,
  },
  logoCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.3)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  titleContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  appTitle: {
    color: "#fff",
    fontWeight: "bold",
    textAlign: "center",
    letterSpacing: 2,
    textShadowColor: "rgba(0,0,0,0.3)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitleContainer: {
    alignItems: "center",
    marginBottom: 80,
  },
  appSubtitle: {
    color: "rgba(255,255,255,0.95)",
    textAlign: "center",
    fontWeight: "600",
    marginBottom: 4,
    textShadowColor: "rgba(0,0,0,0.2)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  appTagline: {
    color: "rgba(255,255,255,0.8)",
    textAlign: "center",
    fontWeight: "300",
    letterSpacing: 1,
  },
  progressContainer: {
    alignItems: "center",
    width: "100%",
    marginBottom: 60,
  },
  progressBackground: {
    height: 4,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 2,
    marginBottom: 16,
    overflow: "hidden",
  },
  progressBar: {
    height: 4,
    backgroundColor: "#fff",
    borderRadius: 2,
    shadowColor: "#fff",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 4,
  },
  loadingText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    letterSpacing: 0.5,
  },
  bottomInfo: {
    position: "absolute",
    bottom: 40,
    alignItems: "center",
  },
  versionText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    marginBottom: 4,
  },
  copyrightText: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 12,
  },
  decorativeCircle1: {
    position: "absolute",
    top: -50,
    right: -50,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  decorativeCircle2: {
    position: "absolute",
    bottom: -30,
    left: -30,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  decorativeCircle3: {
    position: "absolute",
    top: "20%",
    left: -20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
});
