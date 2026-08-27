import React from 'react';
import { View, StyleSheet, ScrollView, Linking, ActivityIndicator } from 'react-native';
import { Text, Avatar, List, Surface, Button, IconButton, Portal, Modal, TextInput } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import i18n from '../../i18n';
import { useResponsive } from '../../hooks/useResponsive';

import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { CenteredNotification } from '../../components/CenteredNotification';
import { ScreenHeader } from '../../components/layout/ScreenHeader';
import { isRemoteImageUrl, uploadImageAsync } from '../../services/cloudinaryUpload';

export const ProfileScreen = () => {
    const { logout, user, updateUserProfile } = useAuth();
    const { userProfile, patchUserProfileLocal } = useData();
    const { isMobile } = useResponsive();
    const navigation = useNavigation<any>();
    const [notification, setNotification] = React.useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });
    const [isEditNameModalVisible, setEditNameModalVisible] = React.useState(false);
    const [editName, setEditName] = React.useState(userProfile?.displayName || user?.displayName || "");
    const [uploadingPhoto, setUploadingPhoto] = React.useState(false);
    const [previewUri, setPreviewUri] = React.useState<string | null>(null);

    const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const profilePhotoURL = userProfile?.photoURL || user?.photoURL || null;
    const displayPhotoUri = previewUri || profilePhotoURL;

    const pickImage = async () => {
        if (uploadingPhoto) return;
        try {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

            if (status !== 'granted') {
                showNotification(i18n.t('common.galleryPermissionRequired'), 'error');
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.7,
            });

            if (result.canceled) return;

            const localUri = result.assets[0].uri;
            setPreviewUri(localUri);
            setUploadingPhoto(true);

            const { secure_url } = await uploadImageAsync(localUri, {
                fileName: `avatar_${user?.uid || 'user'}.jpg`,
            });

            await updateUserProfile(
                userProfile?.displayName || user?.displayName || 'Admin',
                secure_url
            );
            patchUserProfileLocal({ photoURL: secure_url });
            setPreviewUri(secure_url);
            showNotification(i18n.t('common.photoUpdated'));
        } catch (error) {
            console.error('Error picking/uploading image:', error);
            setPreviewUri(profilePhotoURL);
            showNotification(i18n.t('common.photoUploadFailed'), 'error');
        } finally {
            setUploadingPhoto(false);
        }
    };

    const handleUpdateName = async () => {
        if (!editName.trim()) {
            showNotification("Le nom ne peut pas être vide", 'error');
            return;
        }
        try {
            await updateUserProfile(editName, profilePhotoURL || undefined);
            patchUserProfileLocal({ displayName: editName.trim() });
            setEditNameModalVisible(false);
            showNotification("✅ Nom mis à jour !");
        } catch (error) {
            console.error("Error updating name:", error);
            showNotification("❌ Erreur lors de la mise à jour du nom", 'error');
        }
    };

    return (
        <View style={styles.container}>
            <ScreenHeader title={i18n.t('settings.profile') || 'Mon Profil'} />
            <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <Surface style={styles.profileCard} elevation={2}>
                        <View style={styles.avatarContainer}>
                            {displayPhotoUri && (isRemoteImageUrl(displayPhotoUri) || previewUri) ? (
                                <Avatar.Image size={100} source={{ uri: displayPhotoUri }} />
                            ) : (
                                <Avatar.Icon size={100} icon="account" />
                            )}
                            {uploadingPhoto && (
                                <View style={styles.uploadOverlay}>
                                    <ActivityIndicator color="#fff" />
                                </View>
                            )}
                            <IconButton
                                icon="camera"
                                mode="contained"
                                containerColor={Colors.primary}
                                iconColor="white"
                                size={20}
                                style={styles.cameraBtn}
                                onPress={pickImage}
                                disabled={uploadingPhoto}
                            />
                        </View>
                        {uploadingPhoto && (
                            <Text variant="bodySmall" style={styles.uploadingHint}>
                                {i18n.t('common.uploadingPhoto')}
                            </Text>
                        )}
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text variant="headlineSmall" style={styles.userName}>
                                {userProfile?.displayName || user?.displayName || (user?.email ? user.email.split('@')[0] : 'Utilisateur')}
                            </Text>
                            <IconButton
                                icon="pencil-outline"
                                size={20}
                                iconColor={Colors.primary}
                                onPress={() => {
                                    setEditName(userProfile?.displayName || user?.displayName || "");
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
    uploadOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.45)',
        borderRadius: 50,
        alignItems: 'center',
        justifyContent: 'center',
    },
    uploadingHint: {
        color: Colors.textSecondary,
        marginBottom: 8,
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
