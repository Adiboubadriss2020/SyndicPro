import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Modal,
    TextInput,
    ScrollView,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Alert
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import { DeepSeekService, ChatMessage, ChatAction } from '../services/DeepSeekService';
import { useData } from '../context/DataContext';
import { ExportService } from '../services/ExportService';
import { navigationRef } from '../navigation/RootNavigator';
import { CommonActions } from '@react-navigation/native';
import { useResponsive } from '../hooks/useResponsive';

export const ChatBot = () => {
    const { isMobile } = useResponsive();
    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([
        { role: 'assistant', content: "Bonjour ! Je suis l'assistant SyndicPro. Je peux vous aider à naviguer, générer des rapports ou répondre à vos questions. Que souhaitez-vous faire ?" }
    ]);
    const scrollViewRef = useRef<ScrollView>(null);
    // const navigation = useNavigation(); // Removed in favor of global ref
    const dataContext = useData();

    const toggleChat = () => setIsOpen(!isOpen);

    // Prepare light context for the AI
    const getContextSync = () => {
        return {
            stats: dataContext.financials,
            counts: {
                residences: dataContext.residences.length,
                buildings: dataContext.buildings.length,
                apartments: dataContext.apartments.length,
                incidents: dataContext.incidents.length
            },
            residenceNames: dataContext.residences.map(r => r.name),
            // We can expose more data if needed, but keeping it light for token limits
        };
    };

    const executeAction = async (action: ChatAction): Promise<string | void> => {
        console.log("Executing Action:", action);
        try {
            switch (action.type) {
                case 'NAVIGATE':
                    if (action.payload?.screen && navigationRef.isReady()) {
                        let route = action.payload.screen;
                        if (route === 'Properties') route = 'Properties';
                        navigationRef.navigate(route as never);
                        return `Navigation vers ${route}...`;
                    }
                    break;

                case 'PDF':
                    if (action.payload?.title && action.payload?.data && action.payload?.columns) {
                        await ExportService.exportToPDF(
                            action.payload.title,
                            action.payload.data,
                            action.payload.columns
                        );
                        return "PDF généré avec succès.";
                    }
                    break;

                case 'EXCEL':
                    if (action.payload?.filename && action.payload?.data && action.payload?.columns) {
                        await ExportService.exportToExcel(
                            action.payload.filename,
                            action.payload.data,
                            action.payload.columns
                        );
                        return "Excel généré avec succès.";
                    }
                    break;

                case 'INVOICE':
                    const { scope, identifier, period } = action.payload;

                    if (scope === 'APARTMENT') {
                        const apt = dataContext.apartments.find(a =>
                            (a.unitNumber && a.unitNumber.includes(identifier)) ||
                            (a.tenantName && a.tenantName.toLowerCase().includes(identifier.toLowerCase()))
                        );

                        if (!apt) {
                            return `Je ne trouve pas d'appartement correspondant à "${identifier}".`;
                        }

                        const payment = dataContext.payments.find(p =>
                            p.apartmentId === apt.id &&
                            p.period.toLowerCase().includes(period.toLowerCase())
                        );

                        if (!payment) {
                            return `Aucun paiement trouvé pour l'appartement ${apt.unitNumber} en "${period}".`;
                        }

                        // Generate
                        const building = dataContext.buildings.find(b => b.id === apt.buildingId);
                        const residence = dataContext.residences.find(r => r.id === building?.residenceId);

                        await ExportService.generateFactor(
                            apt.tenantName || "Locataire Inconnu",
                            apt.unitNumber,
                            payment.amount,
                            payment.period,
                            residence?.name,
                            building?.name,
                            undefined,
                            payment.status === 'Paid'
                        );
                        return `Facture pour l'appartement ${apt.unitNumber} (${period}) générée.`;

                    } else if (scope === 'BUILDING') {
                        // Smart Matching for Residence/Building
                        let targetBuildings: any[] = [];
                        let residenceNameForAlert = identifier;
                        let matchedName = "";

                        const normalizedId = identifier.toLowerCase().trim();

                        // Priority 1: Exact Residence Match
                        let residence = dataContext.residences.find(r => r.name.toLowerCase().trim() === normalizedId);

                        // Priority 2: Starts With Residence Match
                        if (!residence) {
                            residence = dataContext.residences.find(r => r.name.toLowerCase().trim().startsWith(normalizedId));
                        }

                        // Priority 3: Includes Residence Match (only if length > 3 to avoid noise)
                        if (!residence && normalizedId.length > 3) {
                            residence = dataContext.residences.find(r => r.name.toLowerCase().includes(normalizedId));
                        }

                        if (residence) {
                            targetBuildings = dataContext.buildings.filter(b => b.residenceId === residence.id);
                            residenceNameForAlert = residence.name;
                            matchedName = residence.name;
                        } else {
                            // Try Building Match
                            const building = dataContext.buildings.find(b => b.name.toLowerCase().includes(normalizedId));
                            if (building) {
                                targetBuildings = [building];
                                residenceNameForAlert = building.name;
                                matchedName = building.name;
                            }
                        }

                        if (targetBuildings.length === 0) {
                            return `Je n'ai pas trouvé de résidence ou d'immeuble correspondant à "${identifier}".`;
                        }

                        // Verify match logic validity to user if fuzzy
                        // msg: `Recherche pour "${matchedName}"...`

                        const aptIds = dataContext.apartments
                            .filter(a => targetBuildings.some(b => b.id === a.buildingId))
                            .map(a => a.id);

                        const paidPayments = dataContext.payments.filter(p =>
                            aptIds.includes(p.apartmentId) &&
                            p.status === 'Paid' &&
                            p.period.toLowerCase().includes(period.toLowerCase())
                        );

                        if (paidPayments.length === 0) {
                            return `Aucune facture payée trouvée pour ${residenceNameForAlert} en ${period}.`;
                        }

                        const invoiceData = paidPayments.map(p => {
                            const apt = dataContext.apartments.find(a => a.id === p.apartmentId);
                            const bld = dataContext.buildings.find(b => b.id === apt?.buildingId);
                            const res = dataContext.residences.find(r => r.id === bld?.residenceId);

                            return {
                                tenantName: apt?.tenantName || "Inconnu",
                                unitNumber: apt?.unitNumber || "",
                                amount: p.amount,
                                period: p.period,
                                residenceName: res?.name,
                                buildingName: bld?.name,
                                isPaid: true
                            };
                        });

                        await ExportService.generateBulkFactors(invoiceData);
                        return `Facture groupée générée pour ${residenceNameForAlert} (${period}) avec ${paidPayments.length} paiements.`;

                    } else if (scope === 'GLOBAL') {
                        const paidPayments = dataContext.payments.filter(p =>
                            p.status === 'Paid' &&
                            p.period.toLowerCase().includes(period.toLowerCase())
                        );

                        if (paidPayments.length === 0) {
                            return `Aucune facture payée trouvée pour toutes les résidences en ${period}.`;
                        }

                        const invoiceData = paidPayments.map(p => {
                            const apt = dataContext.apartments.find(a => a.id === p.apartmentId);
                            const bld = dataContext.buildings.find(b => b.id === apt?.buildingId);
                            const res = dataContext.residences.find(r => r.id === bld?.residenceId);

                            return {
                                tenantName: apt?.tenantName || "Inconnu",
                                unitNumber: apt?.unitNumber || "",
                                amount: p.amount,
                                period: p.period,
                                residenceName: res?.name || "Inconnu",
                                buildingName: bld?.name || "",
                                isPaid: true
                            };
                        });

                        await ExportService.generateBulkFactors(invoiceData);
                        return `Facture globale générée pour toutes les résidences (${period}) avec ${paidPayments.length} paiements.`;
                    }
                    break;

                default:
                    return "Action inconnue.";
            }
        } catch (error) {
            console.error("Action Execution Error:", error);
            return "Une erreur est survenue lors de l'exécution de l'action.";
        }
    };

    const sendMessage = async () => {
        if (!input.trim()) return;

        const userMsg: ChatMessage = { role: 'user', content: input };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setIsLoading(true);

        try {
            const context = getContextSync();
            const result = await DeepSeekService.sendMessage([...messages, userMsg], context);

            // Add Assistant Message (even if empty, though prompt says JSON at END, usually there's intro text)
            // If message is empty but there IS an action, we might skip adding an empty bubble
            if (result.message && result.message.trim()) {
                setMessages(prev => [...prev, { role: 'assistant', content: result.message }]);
            }

            if (result.action) {
                const actionResult = await executeAction(result.action);
                if (actionResult) {
                    // Append action result as a system/bot message
                    setMessages(prev => [...prev, { role: 'assistant', content: actionResult }]);
                }
            } else if (!result.message || !result.message.trim()) {
                // Fallback if AI returned nothing at all
                setMessages(prev => [...prev, { role: 'assistant', content: "Je n'ai pas compris, pouvez-vous reformuler ?" }]);
            }

        } catch (error) {
            setMessages(prev => [...prev, { role: 'assistant', content: "Désolé, j'ai eu un problème de connexion." }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleQuickAction = (text: string) => {
        setInput(text);
    };

    useEffect(() => {
        if (isOpen) {
            setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
        }
    }, [messages, isOpen]);

    if (!isOpen) {
        return (
            <TouchableOpacity style={styles.fab} onPress={toggleChat}>
                <MaterialCommunityIcons name="robot" size={30} color="white" />
            </TouchableOpacity>
        );
    }

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={[
                styles.container,
                isMobile && { width: 300, height: 420 }
            ]}
        >
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Assistant SyndicPro</Text>
                <TouchableOpacity onPress={toggleChat}>
                    <MaterialCommunityIcons name="close" size={24} color="white" />
                </TouchableOpacity>
            </View>

            <ScrollView
                ref={scrollViewRef}
                style={styles.chatContainer}
                contentContainerStyle={styles.chatContent}
            >
                {messages.map((msg, index) => (
                    <View key={index} style={[
                        styles.bubble,
                        msg.role === 'user' ? styles.userBubble : styles.botBubble
                    ]}>
                        <Text style={[
                            styles.text,
                            msg.role === 'user' ? styles.userText : styles.botText
                        ]}>{msg.content}</Text>
                    </View>
                ))}
                {isLoading && (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="small" color={Colors.primary} />
                        <Text style={styles.thinkingText}>IA réfléchit...</Text>
                    </View>
                )}
            </ScrollView>

            <View style={styles.quickActionsWrapper}>
                <View style={styles.quickActionsGrid}>
                    <TouchableOpacity style={[styles.chip, styles.chipWide, { backgroundColor: Colors.secondary }]} onPress={() => handleQuickAction("Facture globale pour toutes les résidences pour ")}>
                        <Text style={styles.chipText}>📄 Facture Globale</Text>
                    </TouchableOpacity>
                    {dataContext.residences.slice(0, 5).map(r => (
                        <TouchableOpacity key={r.id} style={[styles.chip, styles.chipWide]} onPress={() => handleQuickAction(`Facture pour ${r.name} pour `)}>
                            <Text style={styles.chipText} numberOfLines={1}>🏢 {r.name}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </View>


            <View style={styles.inputContainer}>
                <TextInput
                    style={styles.input}
                    value={input}
                    onChangeText={setInput}
                    placeholder="Posez une question..."
                    onSubmitEditing={sendMessage}
                />
                <TouchableOpacity style={styles.sendButton} onPress={sendMessage}>
                    <MaterialCommunityIcons name="send" size={24} color="white" />
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    fab: {
        position: 'absolute',
        bottom: 170, // Moved up further
        right: 20,
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: Colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 4.65,
        zIndex: 1000,
    },
    container: {
        position: 'absolute',
        bottom: 170,
        right: 20,
        width: 350,
        height: 500,
        backgroundColor: 'white',
        borderRadius: 20,
        elevation: 10,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.34,
        shadowRadius: 6.27,
        zIndex: 1000,
        overflow: 'hidden',
        borderColor: '#eee',
        borderWidth: 1,
    },
    header: {
        backgroundColor: Colors.primary,
        padding: 15,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    headerTitle: {
        color: 'white',
        fontSize: 18,
        fontWeight: 'bold',
    },
    chatContainer: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    chatContent: {
        padding: 15,
    },
    bubble: {
        padding: 10,
        borderRadius: 15,
        marginBottom: 10,
        maxWidth: '80%',
    },
    userBubble: {
        backgroundColor: Colors.primary,
        alignSelf: 'flex-end',
        borderBottomRightRadius: 2,
    },
    botBubble: {
        backgroundColor: 'white',
        alignSelf: 'flex-start',
        borderBottomLeftRadius: 2,
        borderWidth: 1,
        borderColor: '#e0e0e0',
    },
    text: {
        fontSize: 14,
    },
    userText: {
        color: 'white',
    },
    botText: {
        color: '#333',
    },
    inputContainer: {
        flexDirection: 'row',
        padding: 10,
        borderTopWidth: 1,
        borderTopColor: '#eee',
        backgroundColor: 'white',
    },
    quickActions: {
        paddingHorizontal: 10,
    },
    quickActionsWrapper: {
        backgroundColor: '#f5f5f5',
        paddingVertical: 8,
        paddingHorizontal: 10,
        maxHeight: 90,
    },
    quickActionsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    quickActionsContent: {
        alignItems: 'center',
        paddingRight: 20,
    },
    chip: {
        backgroundColor: Colors.primary,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        marginRight: 8,
        height: 32,
        justifyContent: 'center',
    },
    chipWide: {
        flex: 1,
        minWidth: '47%',
        marginRight: 0,
    },
    chipText: {
        color: 'white',
        fontSize: 12,
        fontWeight: 'bold',
    },
    input: {
        flex: 1,
        backgroundColor: '#f0f0f0',
        borderRadius: 20,
        paddingHorizontal: 15,
        paddingVertical: 8,
        marginRight: 10,
    },
    sendButton: {
        backgroundColor: Colors.primary,
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 10,
        marginLeft: 10,
    },
    thinkingText: {
        marginLeft: 10,
        fontSize: 12,
        color: '#999',
        fontStyle: 'italic',
    }
});
