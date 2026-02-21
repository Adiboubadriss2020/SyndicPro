import React, { useState } from "react";
import {
    View,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    TouchableOpacity,
} from "react-native";
import {
    Text,
    TextInput,
    Button,
    Surface,
    Avatar,
    ActivityIndicator,
    Portal,
} from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Colors } from "../../constants/Colors";
import { useAuth } from "../../context/AuthContext";
import { useResponsive } from "../../hooks/useResponsive";
import { CenteredNotification } from "../../components/CenteredNotification";

export const CompleteProfileScreen = () => {
    const { user, updateUserProfile } = useAuth();
    const { isMobile } = useResponsive();

    const [fullName, setFullName] = useState("");
    const [image, setImage] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });

    const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (status !== 'granted') {
            showNotification("Permission d'accéder à la galerie requise");
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.7,
        });

        if (!result.canceled) {
            setImage(result.assets[0].uri);
        }
    };

    const handleSaveProfile = async () => {
        if (!fullName.trim()) {
            showNotification("Veuillez entrer votre nom complet", 'error');
            return;
        }

        setLoading(true);
        try {
            await updateUserProfile(fullName, image || undefined);
            // Navigation is handled by RootNavigator observing user change
        } catch (error: any) {
            console.error(error);
            showNotification("Erreur lors de la mise à jour du profil", 'error');
            setLoading(false);
        }
    };

    const renderContent = () => (
        <Surface style={[styles.formCard, !isMobile && styles.webFormCard]} elevation={4}>
            <Text variant="headlineSmall" style={styles.formTitle}>
                Complétez votre profil
            </Text>
            <Text variant="bodyMedium" style={styles.formSubtitle}>
                Dernière étape avant d'accéder à votre espace
            </Text>

            <View style={styles.avatarSection}>
                <TouchableOpacity onPress={pickImage} style={styles.avatarWrapper}>
                    {image ? (
                        <Avatar.Image size={120} source={{ uri: image }} />
                    ) : (
                        <Avatar.Text
                            size={120}
                            label={fullName ? fullName.substring(0, 2).toUpperCase() : "??"}
                            style={{ backgroundColor: Colors.primary + '15' }}
                            color={Colors.primary}
                        />
                    )}
                    <View style={styles.editBadge}>
                        <MaterialCommunityIcons name="camera" size={20} color="#fff" />
                    </View>
                </TouchableOpacity>
                <Text variant="bodySmall" style={styles.photoHint}>
                    Photo de profil (Optionnel)
                </Text>
            </View>

            <View style={styles.formContent}>
                <TextInput
                    label="Email"
                    value={user?.email || ""}
                    disabled
                    style={styles.input}
                    mode="outlined"
                    left={<TextInput.Icon icon="email-outline" />}
                />

                <TextInput
                    label="Nom complet *"
                    value={fullName}
                    onChangeText={setFullName}
                    style={styles.input}
                    mode="outlined"
                    placeholder="Ex: Jean Dupont"
                    left={<TextInput.Icon icon="account-outline" />}
                />

                <Button
                    mode="contained"
                    onPress={handleSaveProfile}
                    loading={loading}
                    disabled={loading}
                    style={styles.saveButton}
                    contentStyle={styles.saveButtonContent}
                >
                    Terminer la configuration
                </Button>
            </View>
        </Surface>
    );

    return (
        <SafeAreaView style={styles.container}>
            <LinearGradient
                colors={[Colors.primary, Colors.primary + "dd", "#f8f9fa"]}
                style={styles.gradient}
                locations={[0, 0.4, 1]}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                    style={styles.keyboardAvoid}
                >
                    <ScrollView
                        contentContainerStyle={[styles.scrollContent, !isMobile && styles.webScrollContent]}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        {renderContent()}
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
        paddingVertical: 60,
        justifyContent: 'center',
        alignItems: 'center',
    },
    webScrollContent: {
        paddingVertical: 100,
    },
    formCard: {
        borderRadius: 28,
        padding: 30,
        width: '100%',
        maxWidth: 500,
        backgroundColor: "#fff",
    },
    webFormCard: {
        padding: 50,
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
        marginBottom: 40,
    },
    avatarSection: {
        alignItems: 'center',
        marginBottom: 40,
    },
    avatarWrapper: {
        position: 'relative',
        marginBottom: 12,
    },
    editBadge: {
        position: 'absolute',
        bottom: 5,
        right: 5,
        backgroundColor: Colors.primary,
        borderRadius: 20,
        padding: 6,
        borderWidth: 3,
        borderColor: '#fff',
    },
    photoHint: {
        color: '#888',
    },
    formContent: {
        width: "100%",
    },
    input: {
        marginBottom: 16,
        backgroundColor: "#fff",
    },
    saveButton: {
        borderRadius: 12,
        marginTop: 10,
    },
    saveButtonContent: {
        paddingVertical: 8,
    },
});
