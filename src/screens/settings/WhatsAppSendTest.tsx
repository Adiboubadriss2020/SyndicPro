import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    ScrollView,
    Image,
    Platform
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { WhatsappService } from '../../services/WhatsappService';
import { useResponsive } from '../../hooks/useResponsive';

export const WhatsAppSendTest = () => {
    const { isMobile } = useResponsive();
    const [msgType, setMsgType] = useState<'text' | 'image'>('text');
    const [phone, setPhone] = useState('');
    const [text, setText] = useState('Bonjour de SyndicPro ! Ceci est un test de message simple. 👋');
    const [imageUrl, setImageUrl] = useState('https://picsum.photos/800/600');
    const [caption, setCaption] = useState('Image de test SyndicPro 🚀');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<any>(null);

    const handleSend = async () => {
        if (!phone) {
            Alert.alert("Erreur", "Veuillez entrer un numéro de téléphone.");
            return;
        }

        setLoading(true);
        setResult(null);
        try {
            const sessions = await WhatsappService.getSessions();
            const session = sessions.find(s => s.name === "default");
            
            if (!session) {
                throw new Error("Session 'default' introuvable. Veuillez la créer d'abord.");
            }

            if (session.status !== 'ready') {
                throw new Error(`La session n'est pas prête (Statut: ${session.status}).`);
            }

            const cleanPhone = phone.replace(/\D/g, '');
            const chatId = cleanPhone.includes('@') ? cleanPhone : `${cleanPhone}@c.us`;
            
            let response;
            if (msgType === 'text') {
                response = await WhatsappService.sendText(session.id, chatId, text);
            } else {
                response = await WhatsappService.sendImage(session.id, chatId, { url: imageUrl, caption });
            }
            
            setResult(response);
            Alert.alert("Succès", "Message envoyé avec succès !");
        } catch (error: any) {
            console.error("Failed to send message:", error);
            setResult({ error: error.message || "Unknown error" });
            Alert.alert("Erreur", "Échec de l'envoi.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={[styles.card, !isMobile && styles.desktopCard]}>
                <View style={styles.header}>
                    <MaterialCommunityIcons name="send-circle" size={40} color={Colors.primary} />
                    <Text style={styles.title}>Tester l'envoi WhatsApp</Text>
                </View>

                <View style={styles.typeSelector}>
                    <TouchableOpacity 
                        style={[styles.typeButton, msgType === 'text' && styles.typeButtonActive]} 
                        onPress={() => setMsgType('text')}
                    >
                        <MaterialCommunityIcons name="format-text" size={20} color={msgType === 'text' ? 'white' : '#666'} />
                        <Text style={[styles.typeButtonText, msgType === 'text' && styles.typeButtonTextActive]}>Message Texte</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                        style={[styles.typeButton, msgType === 'image' && styles.typeButtonActive]} 
                        onPress={() => setMsgType('image')}
                    >
                        <MaterialCommunityIcons name="image" size={20} color={msgType === 'image' ? 'white' : '#666'} />
                        <Text style={[styles.typeButtonText, msgType === 'image' && styles.typeButtonTextActive]}>Image + Légende</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Numéro de téléphone (ex: 21266100...)</Text>
                    <TextInput
                        style={styles.input}
                        value={phone}
                        onChangeText={setPhone}
                        placeholder="2126..."
                        keyboardType="phone-pad"
                    />
                </View>

                {msgType === 'text' ? (
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Contenu du message</Text>
                        <TextInput
                            style={[styles.input, styles.textArea]}
                            value={text}
                            onChangeText={setText}
                            placeholder="Écrivez votre message ici..."
                            multiline
                            numberOfLines={4}
                        />
                    </View>
                ) : (
                    <>
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>Lien de l'image (URL)</Text>
                            <TextInput
                                style={styles.input}
                                value={imageUrl}
                                onChangeText={setImageUrl}
                                placeholder="https://..."
                            />
                        </View>

                        {imageUrl ? (
                            <View style={styles.previewContainer}>
                                <Image source={{ uri: imageUrl }} style={styles.previewImage} resizeMode="contain" />
                            </View>
                        ) : null}

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>Légende</Text>
                            <TextInput
                                style={[styles.input, { height: 60 }]}
                                value={caption}
                                onChangeText={setCaption}
                                placeholder="Légende de l'image..."
                                multiline
                            />
                        </View>
                    </>
                )}

                <TouchableOpacity 
                    style={[styles.sendButton, loading && styles.disabledButton]} 
                    onPress={handleSend}
                    disabled={loading}
                >
                    {loading ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <>
                            <MaterialCommunityIcons name="whatsapp" size={24} color="white" />
                            <Text style={styles.buttonText}>
                                {msgType === 'text' ? "Envoyer le texte" : "Envoyer l'image"}
                            </Text>
                        </>
                    )}
                </TouchableOpacity>

                {result && (
                    <View style={[styles.resultBox, result.error ? styles.errorBox : styles.successBox]}>
                        <Text style={styles.resultTitle}>
                            {result.error ? "❌ Erreur" : "✅ Réponse du serveur :"}
                        </Text>
                        <Text style={styles.resultText}>
                            {JSON.stringify(result, null, 2)}
                        </Text>
                    </View>
                )}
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
    },
    desktopCard: {
        padding: 32,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 24,
        gap: 12,
    },
    title: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1A1A1A',
    },
    typeSelector: {
        flexDirection: 'row',
        backgroundColor: '#F0F0F0',
        borderRadius: 12,
        padding: 4,
        marginBottom: 24,
    },
    typeButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        gap: 8,
        borderRadius: 10,
    },
    typeButtonActive: {
        backgroundColor: Colors.primary,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 3,
    },
    typeButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#666',
    },
    typeButtonTextActive: {
        color: 'white',
    },
    inputGroup: {
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#444',
        marginBottom: 8,
    },
    input: {
        backgroundColor: '#F9F9F9',
        borderWidth: 1,
        borderColor: '#DDD',
        borderRadius: 10,
        paddingHorizontal: 15,
        paddingVertical: 12,
        fontSize: 16,
    },
    textArea: {
        height: 80,
        textAlignVertical: 'top',
    },
    hint: {
        fontSize: 12,
        color: '#888',
        marginTop: 4,
    },
    previewContainer: {
        marginBottom: 20,
        alignItems: 'center',
    },
    previewImage: {
        width: '100%',
        height: 200,
        borderRadius: 10,
        backgroundColor: '#EEE',
    },
    sendButton: {
        backgroundColor: '#25D366',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        borderRadius: 12,
        gap: 10,
        marginTop: 10,
    },
    disabledButton: {
        opacity: 0.6,
    },
    buttonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: 'bold',
    },
    resultBox: {
        marginTop: 24,
        padding: 16,
        borderRadius: 10,
        backgroundColor: '#F0F0F0',
    },
    successBox: {
        backgroundColor: '#E8F5E9',
        borderColor: '#C8E6C9',
        borderWidth: 1,
    },
    errorBox: {
        backgroundColor: '#FFEBEE',
        borderColor: '#FFCDD2',
        borderWidth: 1,
    },
    resultTitle: {
        fontWeight: 'bold',
        marginBottom: 8,
        fontSize: 14,
    },
    resultText: {
        fontSize: 12,
        fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
        color: '#333',
    }
});
