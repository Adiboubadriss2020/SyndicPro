import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated, Image } from "react-native";
import { Text } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Colors } from "../../constants/Colors";
import { useResponsive } from "../../hooks/useResponsive";

const LOGO_URL = 'https://res.cloudinary.com/df112e0ze/image/upload/v1786463169/syndikna.png';

interface SplashScreenProps {
  navigation: any;
}

export const SplashScreen = ({ navigation }: SplashScreenProps) => {
  const { width, isMobile } = useResponsive();
  const logoScale = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const progressWidth = useRef(new Animated.Value(0)).current;
  const logoSize = isMobile ? 260 : 340;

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
    }, 1000);
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={["#FFFFFF", "#F7F9FC", "#EEF3F8"]}
        style={styles.gradient}
        locations={[0, 0.55, 1]}
      >
        <View style={styles.content}>
          {/* Logo as centered hero brand mark */}
          <Animated.View
            style={[
              styles.logoContainer,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <Image
              source={{ uri: LOGO_URL }}
              style={[styles.logoImage, { width: logoSize, height: logoSize }]}
              resizeMode="contain"
            />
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
              © 2026 Syndikna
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
    marginBottom: 64,
  },
  logoImage: {
    // width & height set dynamically inline
  },
  progressContainer: {
    alignItems: "center",
    width: "100%",
    marginBottom: 60,
  },
  progressBackground: {
    height: 4,
    backgroundColor: Colors.primary + "22",
    borderRadius: 2,
    marginBottom: 16,
    overflow: "hidden",
  },
  progressBar: {
    height: 4,
    backgroundColor: Colors.primary,
    borderRadius: 2,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 4,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 14,
    letterSpacing: 0.5,
  },
  bottomInfo: {
    position: "absolute",
    bottom: 40,
    alignItems: "center",
  },
  versionText: {
    color: Colors.textTertiary,
    fontSize: 12,
    marginBottom: 4,
  },
  copyrightText: {
    color: Colors.textTertiary,
    fontSize: 12,
  },
  decorativeCircle1: {
    position: "absolute",
    top: -50,
    right: -50,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.primary + "0A",
  },
  decorativeCircle2: {
    position: "absolute",
    bottom: -30,
    left: -30,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primary + "0D",
  },
  decorativeCircle3: {
    position: "absolute",
    top: "20%",
    left: -20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primary + "0A",
  },
});
