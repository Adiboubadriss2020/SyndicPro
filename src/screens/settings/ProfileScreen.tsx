import React from 'react';
import { View, StyleSheet, ScrollView, Linking } from 'react-native';
import { Text, Avatar, List, Surface, Button, IconButton, Portal, Modal, TextInput } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import i18n from '../../i18n';
import { useResponsive } from '../../hooks/useResponsive';

import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../context/AuthContext';
import { CenteredNotification } from '../../components/CenteredNotification';

export const ProfileScreen = () => {
    const { logout, user, updateUserProfile } = useAuth();
    const { isMobile } = useResponsive();
    const navigation = useNavigation<any>();
    const [notification, setNotification] = React.useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });
    const [isEditNameModalVisible, setEditNameModalVisible] = React.useState(false);
    const [editName, setEditName] = React.useState(user?.displayName || "");

    const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const pickImage = async () => {
        try {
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
                const newImage = result.assets[0].uri;
                await updateUserProfile(user?.displayName || "Admin", newImage);
                showNotification("✅ Photo de profil mise à jour !");
            }
        } catch (error) {
            console.error("Error picking image:", error);
            showNotification("❌ Erreur lors de la mise à jour de l'image");
        }
    };

    const handleUpdateName = async () => {
        if (!editName.trim()) {
            showNotification("Le nom ne peut pas être vide", 'error');
            return;
        }
        try {
            await updateUserProfile(editName, user?.photoURL || undefined);
            setEditNameModalVisible(false);
            showNotification("✅ Nom mis à jour !");
        } catch (error) {
            console.error("Error updating name:", error);
            showNotification("❌ Erreur lors de la mise à jour du nom", 'error');
        }
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={[Colors.primary, Colors.primary + "dd", Colors.primary + "99"]}
                style={styles.headerBG}
                locations={[0, 0.6, 1]}
            />
            <SafeAreaView style={{ flex: 1 }}>
                <View style={styles.header}>
                    <Text variant="headlineMedium" style={styles.headerTitle}>Mon Profil</Text>
                </View>

                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <Surface style={styles.profileCard} elevation={2}>
                        <View style={styles.avatarContainer}>
                            <Avatar.Icon
                                size={100}
                                icon="account"
                            />
                            <IconButton
                                icon="camera"
                                mode="contained"
                                containerColor={Colors.primary}
                                iconColor="white"
                                size={20}
                                style={styles.cameraBtn}
                                onPress={pickImage}
                            />
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text variant="headlineSmall" style={styles.userName}>{user?.displayName || (user?.email ? user.email.split('@')[0] : 'Utilisateur')}</Text>
                            <IconButton 
                                icon="pencil-outline" 
                                size={20} 
                                iconColor={Colors.primary} 
                                onPress={() => {
                                    setEditName(user?.displayName || "");
                                    setEditNameModalVisible(true);
                                }} 
                            />
                        </View>
                        <Text variant="bodyMedium" style={styles.userRole}>Syndic Authentifié</Text>
                    </Surface>

                    <Surface style={styles.infoCard} elevation={1}>
                        <List.Section>
                            <List.Subheader>Informations Personnelles</List.Subheader>
                            <List.Item
                                title="Email"
                                description={user?.email || "Non renseigné"}
                                left={props => <List.Icon {...props} icon="email-outline" />}
                            />
                        </List.Section>
                    </Surface>

                    <Surface style={styles.infoCard} elevation={1}>
                        <List.Section>
                            <List.Subheader>Paramètres du Compte</List.Subheader>
                            <List.Item
                                title="Contacter l'administrateur"
                                left={props => <List.Icon {...props} icon="help-circle-outline" />}
                                right={props => <List.Icon {...props} icon="chevron-right" />}
                                onPress={() => Linking.openURL('tel:0642210368')}
                            />
                            <List.Item
                                title="Notifications"
                                left={props => <List.Icon {...props} icon="bell-outline" />}
                                right={props => <List.Icon {...props} icon="chevron-right" />}
                                onPress={() => navigation.navigate('Dashboard', { screen: 'NotificationHistory' })}
                            />
                        </List.Section>
                    </Surface>

                    <View style={!isMobile && styles.webLogoutWrapper}>
                        <Button
                            mode="outlined"
                            onPress={logout}
                            style={styles.logoutBtn}
                            textColor={Colors.error}
                            icon="logout"
                        >
                            Se déconnecter
                        </Button>
                    </View>
                </ScrollView>
            </SafeAreaView>

            <Portal>
                <Modal
                    visible={isEditNameModalVisible}
                    onDismiss={() => setEditNameModalVisible(false)}
                    contentContainerStyle={styles.modal}
                >
                    <Text variant="titleLarge" style={styles.modalTitle}>Modifier le Nom</Text>
                    <TextInput
                        label="Nom de l'administrateur"
                        value={editName}
                        onChangeText={setEditName}
                        mode="outlined"
                        style={styles.input}
                        outlineColor={Colors.primary}
                        activeOutlineColor={Colors.primary}
                    />
                    <View style={styles.modalActions}>
                        <Button 
                            mode="text" 
                            onPress={() => setEditNameModalVisible(false)}
                            textColor={Colors.textSecondary}
                        >
                            Annuler
                        </Button>
                        <Button 
                            mode="contained" 
                            onPress={handleUpdateName}
                            style={styles.saveBtn}
                        >
                            Enregistrer
                        </Button>
                    </View>
                </Modal>
            </Portal>

            <CenteredNotification
                visible={notification.visible}
                onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
                message={notification.message}
                type={notification.type}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    headerBG: { position: 'absolute', top: 0, left: 0, right: 0, height: 160, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
    header: { paddingHorizontal: 25, paddingTop: 10, paddingBottom: 20 },
    headerTitle: { color: 'white', fontWeight: 'bold' },
    scrollContent: { padding: 20, paddingBottom: 100 },
    profileCard: {
        backgroundColor: 'white',
        borderRadius: 24,
        padding: 25,
        alignItems: 'center',
        marginBottom: 20,
    },
    avatarContainer: {
        position: 'relative',
        marginBottom: 15,
    },
    cameraBtn: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        margin: 0,
    },
    userName: { fontWeight: 'bold', color: Colors.textPrimary },
    userRole: { color: Colors.textSecondary, marginTop: 4 },
    infoCard: {
        backgroundColor: 'white',
        borderRadius: 16,
        marginBottom: 15,
        overflow: 'hidden',
    },
    logoutBtn: {
        marginTop: 10,
        borderRadius: 12,
        borderColor: Colors.error,
    },
    webLogoutWrapper: {
        alignItems: 'center',
        marginTop: 20,
    },
    modal: {
        backgroundColor: 'white',
        padding: 24,
        margin: 20,
        borderRadius: 20,
        maxWidth: 500,
        alignSelf: 'center',
        width: '90%',
    },
    modalTitle: {
        marginBottom: 20,
        fontWeight: 'bold',
        textAlign: 'center',
    },
    input: {
        marginBottom: 20,
        backgroundColor: 'white',
    },
    modalActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 10,
    },
    saveBtn: {
        borderRadius: 10,
        backgroundColor: Colors.primary,
    }
});
