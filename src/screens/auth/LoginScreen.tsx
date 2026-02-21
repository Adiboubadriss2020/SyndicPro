import React, { useState } from "react";
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Dimensions,
} from "react-native";
import {
  Text,
  TextInput,
  Button,
  Surface,
  IconButton,
  Portal,
} from "react-native-paper";
import { CenteredNotification } from "../../components/CenteredNotification";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Colors } from "../../constants/Colors";
import i18n from "../../i18n";
import { useAuth } from "../../context/AuthContext";
import { useResponsive } from "../../hooks/useResponsive";

interface LoginScreenProps {
  navigation: any;
}

export const LoginScreen = ({ navigation }: LoginScreenProps) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
    visible: false,
    message: '',
    type: 'success'
  });

  const { login } = useAuth();
  const { isMobile } = useResponsive();

  const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
    setNotification({ visible: true, message: msg, type });
  };


  const handleLogin = async () => {
    if (!email || !password) {
      showNotification("Veuillez remplir tous les champs", 'error');
      return;
    }

    setLoading(true);

    try {
      await login(email, password);
    } catch (error: any) {
      console.error(error);
      let message = "Email ou mot de passe incorrect";
      if (error.code === "auth/invalid-credential") {
        message = "Identifiants invalides. Veuillez contacter votre administrateur pour obtenir vos accès.";
      }
      showNotification(message, 'error');
      setLoading(false);
    }
  };

  const renderLogo = () => (
    <View style={styles.logoSection}>
      <View style={styles.logoContainer}>
        <MaterialCommunityIcons
          name="office-building"
          size={isMobile ? 60 : 80}
          color="#fff"
        />
      </View>
      <Text variant={isMobile ? "headlineMedium" : "displaySmall"} style={[styles.appTitle, !isMobile && { fontSize: 48 }]}>
        SyndicPro
      </Text>
      <Text variant="bodyLarge" style={styles.appSubtitle}>
        Gestion Immobilière Intelligente
      </Text>
    </View>
  );

  const renderLoginForm = () => (
    <Surface style={[styles.formCard, !isMobile && styles.webFormCard]} elevation={isMobile ? 5 : 4}>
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
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          left={<TextInput.Icon icon="email-outline" />}
          placeholder="votre-email@exemple.com"
        />

        <TextInput
          label="Mot de passe"
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          mode="outlined"
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoComplete="password"
          left={<TextInput.Icon icon="lock-outline" />}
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
          style={styles.loginButton}
          contentStyle={styles.loginButtonContent}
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
  );


  if (!isMobile) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={[Colors.primary, Colors.primary + "dd", Colors.primary + "99"]}
          style={styles.webContainer}
          locations={[0, 0.6, 1]}
        >
          <View style={styles.webContent}>
            <View style={styles.webLeftPane}>
              {renderLogo()}
            </View>
            <View style={styles.webRightPane}>
              <View style={styles.webFormWrapper}>
                {renderLoginForm()}
              </View>
            </View>
          </View>

          {/* Decorative background shapes for web - matching splash style */}
          <View style={[styles.webCircle, { top: -100, right: -100, width: 350, height: 350, backgroundColor: 'rgba(255,255,255,0.05)' }]} />
          <View style={[styles.webCircle, { bottom: -50, left: -50, width: 250, height: 250, backgroundColor: 'rgba(255,255,255,0.08)' }]} />
        </LinearGradient>

        <Portal>
          <CenteredNotification
            visible={notification.visible}
            onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
            message={notification.message}
            type={notification.type}
          />
        </Portal>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={[Colors.primary, Colors.primary + "dd", "#f8f9fa"]} // Mobile continues to use its own mobile-specific gradient bottom
        style={styles.gradient}
        locations={[0, 0.6, 1]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardAvoid}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {renderLogo()}
            {renderLoginForm()}
          </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>

      <Portal>
        <CenteredNotification
          visible={notification.visible}
          onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
          message={notification.message}
          type={notification.type}
        />
      </Portal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingVertical: 40,
  },
  logoSection: {
    alignItems: "center",
    marginBottom: 40,
    paddingTop: 40,
  },
  logoContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)",
  },
  appTitle: {
    color: "#fff",
    fontWeight: "bold",
    marginBottom: 8,
    textAlign: "center",
  },
  appSubtitle: {
    color: "rgba(255,255,255,0.95)",
    textAlign: "center",
    opacity: 0.9,
  },
  formCard: {
    borderRadius: 20,
    padding: 30,
    marginBottom: 20,
    backgroundColor: "#fff",
  },
  webFormCard: {
    width: 450,
    borderRadius: 28,
    padding: 40,
  },
  formTitle: {
    fontWeight: "bold",
    color: "#1a1a1a",
    textAlign: "center",
    marginBottom: 8,
  },
  formSubtitle: {
    color: "#666",
    textAlign: "center",
    marginBottom: 30,
  },
  formContent: {
    width: "100%",
  },
  input: {
    marginBottom: 16,
    backgroundColor: "#fff",
  },
  loginButton: {
    borderRadius: 12,
    marginTop: 8,
    marginBottom: 20,
  },
  loginButtonContent: {
    paddingVertical: 8,
  },
  googleButton: {
    borderRadius: 12,
    marginBottom: 20,
    borderColor: '#ddd',
  },
  helpSection: {
    alignItems: "center",
  },
  helpButton: {
    borderRadius: 8,
  },
  snackbar: {
    backgroundColor: Colors.primary,
  },
  // Web specific styles
  webContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    overflow: 'hidden',
  },
  webContent: {
    flexDirection: "row",
    width: "90%",
    maxWidth: 1100,
    height: "85%",
    backgroundColor: "transparent",
    alignItems: "center",
    zIndex: 2,
  },
  webLeftPane: {
    flex: 1.2,
    paddingRight: 50,
    justifyContent: "center",
    alignItems: "center",
  },
  webRightPane: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  webFormWrapper: {
    width: "100%",
    alignItems: "center",
  },
  webCircle: {
    position: 'absolute',
    borderRadius: 999,
    zIndex: 1,
  }
});
