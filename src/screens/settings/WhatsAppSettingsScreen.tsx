import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Image,
    ActivityIndicator,
    ScrollView,
    Alert,
    Dimensions,
    Platform
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { WhatsappService, Session, SessionStatus } from '../../services/WhatsappService';
import { useResponsive } from '../../hooks/useResponsive';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import { isWhatsAppOn } from '../../utils/sellerAdmin';

const { width } = Dimensions.get('window');

export const WhatsAppSettingsScreen = ({ navigation }: any) => {
    const { isMobile } = useResponsive();
    const { userProfile } = useData();
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [session, setSession] = useState<Session | null>(null);
    const [qrCode, setQrCode] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState(false);

    const sessionId = "default";
    const waOn = isWhatsAppOn(userProfile, user?.email);

    useEffect(() => {
        if (userProfile && !waOn) {
            navigation.replace?.('MainSettings') || navigation.navigate('MainSettings');
        }
    }, [userProfile, waOn, navigation]);

    const loadStatus = async () => {
        if (!waOn) {
            setLoading(false);
            return;
        }
        try {
            const sessions = (await WhatsappService.getSessions()) || [];
            const existing = Array.isArray(sessions)
                ? sessions.find((s) => s.name === sessionId)
                : undefined;

            if (existing) {
                setSession(existing);
                if (existing.status === "qr_ready") {
                    const qr = await WhatsappService.getQRCode(existing.id);
                    setQrCode(qr?.qrCode ?? null);
                } else {
                    setQrCode(null);
                }
            } else {
                setSession(null);
                setQrCode(null);
            }
        } catch (error: any) {
            if (
                error?.name === "AbortError" ||
                /aborted/i.test(String(error?.message || ""))
            ) {
                return;
            }
            console.error("Failed to load WhatsApp status:", error);
        } finally {
            setLoading(false);
        }
    };

    // Poll gateway only when WhatsApp is enabled (avoids AbortError spam when OFF)
    useEffect(() => {
        if (!waOn) {
            setLoading(false);
            return;
        }
        let cancelled = false;
        const tick = async () => {
            if (cancelled) return;
            await loadStatus();
        };
        tick();
        const interval = setInterval(tick, 8000);
        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [waOn]);

    const handleConnect = async () => {
        setActionLoading(true);
        try {
            let currentSession = session;
            if (!currentSession) {
                currentSession = await WhatsappService.createSession(sessionId);
            }
            await WhatsappService.startSession(currentSession.id);
            await loadStatus();
        } catch (error) {
            Alert.alert("Erreur", "Impossible de démarrer la session WhatsApp.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleDisconnect = async () => {
        if (!session) return;
        
        const executeDisconnect = async () => {
            setActionLoading(true);
            try {
                // Try to stop first
                await WhatsappService.stopSession(session.id).catch(() => {});
                // Then delete
                await WhatsappService.deleteSession(session.id);
                setSession(null);
                setQrCode(null);
                await loadStatus();
            } catch (error) {
                Alert.alert("Erreur", "Impossible de déconnecter la session.");
            } finally {
                setActionLoading(false);
            }
        };

        if (Platform.OS === 'web') {
            if (window.confirm("Voulez-vous vraiment déconnecter votre compte WhatsApp ?")) {
                executeDisconnect();
            }
        } else {
            Alert.alert(
                "Déconnexion",
                "Voulez-vous vraiment déconnecter votre compte WhatsApp ?",
                [
                    { text: "Annuler", style: "cancel" },
                    { text: "Déconnecter", style: "destructive", onPress: executeDisconnect }
                ]
            );
        }
    };

    const getStatusColor = (status: SessionStatus) => {
        switch (status) {
            case 'ready': return '#4CAF50';
            case 'qr_ready': return '#FF9800';
            case 'failed': return '#F44336';
            case 'initializing': return '#2196F3';
            default: return '#9E9E9E';
        }
    };

    const getStatusText = (status: SessionStatus) => {
        switch (status) {
            case 'ready': return 'Connecté';
            case 'qr_ready': return 'En attente de scan';
            case 'failed': return 'Échec';
            case 'initializing': return 'Initialisation...';
            case 'authenticating': return 'Authentification...';
            case 'created': return 'Créé';
            case 'disconnected': return 'Déconnecté';
            default: return status;
        }
    };

    if (loading && !session) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color={Colors.primary} />
            </View>
        );
    }

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={[styles.card, !isMobile && styles.desktopCard]}>
                <View style={styles.header}>
                    <MaterialCommunityIcons name="whatsapp" size={48} color="#25D366" />
                    <View style={styles.headerText}>
                        <Text style={styles.title}>WhatsApp Gateway</Text>
                        <Text style={styles.subtitle}>Connectez votre compte pour envoyer des factures et notifications.</Text>
                    </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.statusSection}>
                    <View style={styles.statusRow}>
                        <Text style={styles.label}>Statut:</Text>
                        <View style={[styles.badge, { backgroundColor: getStatusColor(session?.status || 'disconnected') }]}>
                            <Text style={styles.badgeText}>{getStatusText(session?.status || 'disconnected')}</Text>
                        </View>
                    </View>
                    
                    {session?.phone && (
                        <View style={styles.statusRow}>
                            <Text style={styles.label}>Numéro:</Text>
                            <Text style={styles.value}>{session.phone}</Text>
                        </View>
                    )}
                </View>

                {session?.status === 'ready' ? (
                    <View style={styles.connectedView}>
                        <MaterialCommunityIcons name="check-circle" size={80} color="#4CAF50" />
                        <Text style={styles.connectedTitle}>Compte Connecté</Text>
                        <Text style={styles.connectedSub}>Votre robot WhatsApp est prêt à fonctionner.</Text>
                        
                        <TouchableOpacity 
                            style={styles.disconnectButton} 
                            onPress={handleDisconnect}
                            disabled={actionLoading}
                        >
                            {actionLoading ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <>
                                    <MaterialCommunityIcons name="logout" size={20} color="white" />
                                    <Text style={styles.buttonText}>Déconnecter</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                ) : qrCode ? (
                    <View style={styles.qrContainer}>
                        <Text style={styles.qrInstruction}>Scannez ce QR Code avec votre application WhatsApp mobile :</Text>
                        <View style={styles.qrFrame}>
                            <Image source={{ uri: qrCode }} style={styles.qrImage} />
                        </View>
                        <Text style={styles.qrStep}>1. Ouvrez WhatsApp sur votre téléphone</Text>
                        <Text style={styles.qrStep}>2. Allez dans Réglages {'>'} Appareils connectés</Text>
                        <Text style={styles.qrStep}>3. Appuyez sur Connecter un appareil</Text>
                    </View>
                ) : (
                    <View style={styles.setupView}>
                        <Text style={styles.setupText}>
                            Configurez la passerelle pour automatiser vos communications avec les locataires.
                        </Text>
                        <TouchableOpacity 
                            style={styles.connectButton} 
                            onPress={handleConnect}
                            disabled={actionLoading}
                        >
                            {actionLoading ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <>
                                    <MaterialCommunityIcons name="qrcode-scan" size={20} color="white" />
                                    <Text style={styles.buttonText}>Générer un QR Code</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                )}
            </View>
            
            <View style={[styles.card, styles.infoCard, !isMobile && styles.desktopCard]}>
                <Text style={styles.infoTitle}>Fonctionnalités incluses</Text>
                <View style={styles.featureItem}>
                    <MaterialCommunityIcons name="file-pdf-box" size={24} color={Colors.primary} />
                    <Text style={styles.featureText}>Envoi automatique des factures PDF</Text>
                </View>
                <View style={styles.featureItem}>
                    <MaterialCommunityIcons name="bell-ring" size={24} color={Colors.primary} />
                    <Text style={styles.featureText}>Rappels de paiement automatiques</Text>
                </View>
                <View style={styles.featureItem}>
                    <MaterialCommunityIcons name="chat-processing" size={24} color={Colors.primary} />
                    <Text style={styles.featureText}>Support client via l'Assistant IA</Text>
                </View>
                
                <TouchableOpacity 
                    style={styles.testButton} 
                    onPress={() => navigation.navigate('WhatsAppSendTest')}
                >
                    <MaterialCommunityIcons name="send" size={20} color={Colors.primary} />
                    <Text style={styles.testButtonText}>Tester l'envoi d'images</Text>
                </TouchableOpacity>
            </View>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F5F5F5',
    },
    content: {
        padding: 20,
        alignItems: 'center',
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    card: {
        backgroundColor: 'white',
        borderRadius: 16,
        padding: 24,
        width: '100%',
        maxWidth: 600,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 3,
        marginBottom: 20,
    },
    desktopCard: {
        padding: 32,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
    },
    headerText: {
        marginLeft: 16,
        flex: 1,
    },
    title: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#1A1A1A',
    },
    subtitle: {
        fontSize: 14,
        color: '#666',
        marginTop: 4,
    },
    divider: {
        height: 1,
        backgroundColor: '#EEE',
        marginBottom: 20,
    },
    statusSection: {
        marginBottom: 24,
        backgroundColor: '#F9F9F9',
        padding: 16,
        borderRadius: 12,
    },
    statusRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    label: {
        fontSize: 14,
        color: '#666',
        fontWeight: '500',
    },
    value: {
        fontSize: 14,
        color: '#1A1A1A',
        fontWeight: 'bold',
    },
    badge: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 20,
    },
    badgeText: {
        color: 'white',
        fontSize: 12,
        fontWeight: 'bold',
    },
    setupView: {
        alignItems: 'center',
        paddingVertical: 20,
    },
    setupText: {
        textAlign: 'center',
        color: '#666',
        marginBottom: 24,
        lineHeight: 20,
    },
    connectButton: {
        backgroundColor: Colors.primary,
        flexDirection: 'row',
        paddingHorizontal: 24,
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    disconnectButton: {
        backgroundColor: '#F44336',
        flexDirection: 'row',
        paddingHorizontal: 24,
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 20,
    },
    buttonText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16,
        marginLeft: 10,
    },
    connectedView: {
        alignItems: 'center',
        paddingVertical: 20,
    },
    connectedTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#4CAF50',
        marginTop: 16,
    },
    connectedSub: {
        color: '#666',
        marginTop: 8,
        textAlign: 'center',
    },
    qrContainer: {
        alignItems: 'center',
        paddingVertical: 10,
    },
    qrInstruction: {
        textAlign: 'center',
        color: '#333',
        marginBottom: 20,
        fontSize: 15,
        fontWeight: '500',
    },
    qrFrame: {
        padding: 10,
        backgroundColor: 'white',
        borderWidth: 1,
        borderColor: '#EEE',
        borderRadius: 12,
        marginBottom: 20,
    },
    qrImage: {
        width: 250,
        height: 250,
    },
    qrStep: {
        alignSelf: 'flex-start',
        color: '#666',
        fontSize: 14,
        marginBottom: 8,
        paddingLeft: 20,
    },
    infoCard: {
        backgroundColor: '#E8F5E9',
        borderWidth: 1,
        borderColor: '#C8E6C9',
    },
    infoTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#2E7D32',
        marginBottom: 16,
    },
    featureItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    featureText: {
        marginLeft: 12,
        color: '#444',
        fontSize: 15,
    },
    testButton: {
        marginTop: 20,
        backgroundColor: 'white',
        borderWidth: 1,
        borderColor: Colors.primary,
        borderRadius: 12,
        paddingVertical: 12,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10,
    },
    testButtonText: {
        color: Colors.primary,
        fontWeight: 'bold',
        fontSize: 15,
    }
});
