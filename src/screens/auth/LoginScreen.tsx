import React, { useEffect, useRef, useState } from "react";
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  ImageBackground,
  Animated,
} from "react-native";
import {
  Text,
  TextInput,
  Button,
  Surface,
  Portal,
} from "react-native-paper";
import { CenteredNotification } from "../../components/CenteredNotification";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Colors } from "../../constants/Colors";
import { useAuth } from "../../context/AuthContext";
import { useResponsive } from "../../hooks/useResponsive";

const LOGO_URL = "https://res.cloudinary.com/df112e0ze/image/upload/v1786463169/syndikna.png";
const LOGIN_HERO_URL =
  "https://res.cloudinary.com/df112e0ze/image/upload/v1786464893/Gemini_Generated_Image_sxugmsxugmsxugms.png";
/** Intrinsic PNG size — must drive Image layout (not a square box). */
const LOGO_ASPECT = 808 / 252;

interface LoginScreenProps {
  navigation: any;
}

export const LoginScreen = ({ navigation }: LoginScreenProps) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{
    visible: boolean;
    message: string;
    type: "success" | "error";
  }>({
    visible: false,
    message: "",
    type: "success",
  });

  const { login } = useAuth();
  const { isMobile } = useResponsive();
  const formOpacity = useRef(new Animated.Value(0)).current;
  const formTranslate = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(formOpacity, {
        toValue: 1,
        duration: 480,
        useNativeDriver: true,
      }),
      Animated.timing(formTranslate, {
        toValue: 0,
        duration: 480,
        useNativeDriver: true,
      }),
    ]).start();
  }, [formOpacity, formTranslate]);

  const showNotification = (msg: string, type: "success" | "error" = "success") => {
    setNotification({ visible: true, message: msg, type });
  };

  const handleLogin = async () => {
    if (!email || !password) {
      showNotification("Veuillez remplir tous les champs", "error");
      return;
    }

    setLoading(true);

    try {
      await login(email, password);
    } catch (error: any) {
      console.error(error);
      let message = "Email ou mot de passe incorrect";
      if (error.code === "auth/invalid-credential") {
        message =
          "Identifiants invalides. Veuillez contacter votre administrateur pour obtenir vos accès.";
      }
      showNotification(message, "error");
      setLoading(false);
    }
  };

  // Landscape logo — width drives height via aspectRatio so contain does not leave
  // empty vertical space inside a square Image box (the previous "huge gap").
  const logoWidth = isMobile ? 220 : 260;

  const brandBlock = (
    <View style={styles.brandStack}>
      <Image
        source={{ uri: LOGO_URL }}
        style={{ width: logoWidth, aspectRatio: LOGO_ASPECT }}
        resizeMode="contain"
      />
      <Text variant="bodyMedium" style={styles.appSubtitle}>
        Gestion Immobilière Intelligente
      </Text>
      <Surface
        style={[styles.formCard, !isMobile && styles.webFormCard]}
        elevation={isMobile ? 2 : 0}
      >
        <Text variant="headlineSmall" style={styles.formTitle}>
          Connexion
        </Text>
        <Text variant="bodyMedium" style={styles.formSubtitle}>
          Accédez à votre espace de gestion
        </Text>

        <View style={styles.formContent}>
          <TextInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            style={styles.input}
            mode="outlined"
            outlineColor={Colors.border}
            activeOutlineColor={Colors.primary}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            left={<TextInput.Icon icon="email-outline" color={Colors.primary} />}
            placeholder="votre-email@exemple.com"
          />

          <TextInput
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            style={styles.input}
            mode="outlined"
            outlineColor={Colors.border}
            activeOutlineColor={Colors.primary}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="password"
            left={<TextInput.Icon icon="lock-outline" color={Colors.primary} />}
            right={
              <TextInput.Icon
                icon={showPassword ? "eye-off" : "eye"}
                onPress={() => setShowPassword(!showPassword)}
              />
            }
            placeholder="Votre mot de passe"
          />

          <Button
            mode="contained"
            onPress={handleLogin}
            loading={loading}
            disabled={loading}
            buttonColor={Colors.primary}
            style={styles.loginButton}
            contentStyle={styles.loginButtonContent}
            labelStyle={styles.loginButtonLabel}
          >
            {loading ? "Connexion..." : "Se connecter"}
          </Button>

          <View style={styles.helpSection}>
            <Button
              mode="text"
              onPress={() => showNotification("Veuillez contacter l'administrateur")}
              textColor={Colors.primary}
              style={styles.helpButton}
            >
              Mot de passe oublié ?
            </Button>
          </View>
        </View>
      </Surface>
    </View>
  );

  const notificationPortal = (
    <Portal>
      <CenteredNotification
        visible={notification.visible}
        onDismiss={() => setNotification((prev) => ({ ...prev, visible: false }))}
        message={notification.message}
        type={notification.type}
      />
    </Portal>
  );

  if (!isMobile) {
    return (
      <View style={styles.container}>
        <View style={styles.webSplit}>
          <ImageBackground
            source={{ uri: LOGIN_HERO_URL }}
            style={styles.webHeroPane}
            imageStyle={styles.webHeroImage}
            resizeMode="cover"
          >
            <LinearGradient
              colors={["rgba(7, 24, 40, 0.15)", "rgba(21, 61, 109, 0.55)", "rgba(7, 24, 40, 0.72)"]}
              locations={[0, 0.55, 1]}
              style={styles.webHeroOverlay}
            >
              <View style={styles.webHeroCaption}>
                <View style={styles.webHeroAccent} />
                <Text style={styles.webHeroTitle}>PropTech au service du syndic</Text>
                <Text style={styles.webHeroBody}>
                  Visualisez, pilotez et gérez votre patrimoine avec clarté.
                </Text>
              </View>
            </LinearGradient>
          </ImageBackground>

          <View style={styles.webFormPane}>
            <Animated.View
              style={[
                styles.webFormInner,
                {
                  opacity: formOpacity,
                  transform: [{ translateY: formTranslate }],
                },
              ]}
            >
              {brandBlock}
            </Animated.View>
          </View>
        </View>
        {notificationPortal}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoid}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.mobileHero}>
            <Image
              source={{ uri: LOGIN_HERO_URL }}
              style={styles.mobileHeroImage}
              resizeMode="cover"
            />
            <LinearGradient
              colors={["rgba(248, 249, 250, 0)", "#F8F9FA", "#F8F9FA"]}
              locations={[0, 0.72, 1]}
              style={styles.mobileHeroFade}
            />
          </View>

          <Animated.View
            style={[
              styles.mobileBrandWrap,
              {
                opacity: formOpacity,
                transform: [{ translateY: formTranslate }],
              },
            ]}
          >
            {brandBlock}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
      {notificationPortal}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "flex-start",
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  mobileHero: {
    height: 168,
    marginHorizontal: -20,
    marginBottom: 0,
    overflow: "hidden",
  },
  mobileHeroImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  mobileHeroFade: {
    ...StyleSheet.absoluteFillObject,
  },
  mobileBrandWrap: {
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-start",
  },
  /** Single top-aligned column: logo → tagline → form (no flex spacer). */
  brandStack: {
    width: "100%",
    maxWidth: 420,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  appSubtitle: {
    color: Colors.textSecondary,
    textAlign: "center",
    opacity: 0.9,
    letterSpacing: 0.2,
    marginTop: 4,
    marginBottom: 8,
  },
  formCard: {
    width: "100%",
    borderRadius: 16,
    padding: 28,
    marginTop: 0,
    marginBottom: 20,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  webFormCard: {
    maxWidth: 420,
    borderRadius: 16,
    padding: 36,
    backgroundColor: Colors.surface,
    shadowColor: Colors.primaryDarker,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
  },
  formTitle: {
    fontWeight: "700",
    color: Colors.textPrimary,
    textAlign: "center",
    marginBottom: 8,
  },
  formSubtitle: {
    color: Colors.textSecondary,
    textAlign: "center",
    marginBottom: 28,
  },
  formContent: {
    width: "100%",
  },
  input: {
    marginBottom: 16,
    backgroundColor: Colors.surface,
  },
  loginButton: {
    borderRadius: 10,
    marginTop: 8,
    marginBottom: 12,
  },
  loginButtonContent: {
    paddingVertical: 8,
  },
  loginButtonLabel: {
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  helpSection: {
    alignItems: "center",
  },
  helpButton: {
    borderRadius: 8,
  },
  webSplit: {
    flex: 1,
    flexDirection: "row",
  },
  webHeroPane: {
    flex: 1.15,
    minWidth: 0,
  },
  webHeroImage: {
    // cover handled by resizeMode
  },
  webHeroOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 40,
    paddingBottom: 48,
  },
  webHeroCaption: {
    maxWidth: 420,
  },
  webHeroAccent: {
    width: 40,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#FFFFFF",
    marginBottom: 16,
    opacity: 0.9,
  },
  webHeroTitle: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: 0.2,
    marginBottom: 10,
  },
  webHeroBody: {
    color: "rgba(255, 255, 255, 0.88)",
    fontSize: 15,
    lineHeight: 22,
  },
  webFormPane: {
    flex: 1,
    backgroundColor: "#F7F9FC",
    justifyContent: "flex-start",
    alignItems: "center",
    paddingHorizontal: 40,
    paddingTop: 16,
    paddingBottom: 32,
  },
  webFormInner: {
    width: "100%",
    maxWidth: 420,
    alignItems: "center",
    justifyContent: "flex-start",
  },
});
