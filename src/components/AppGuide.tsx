import React, { useState } from 'react';
import { View, StyleSheet, Dimensions, ScrollView, Animated } from 'react-native';
import { Text, Portal, Modal, Button, IconButton, Surface } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../constants/Colors';
import { useGuide } from '../context/GuideContext';
import { useResponsive } from '../hooks/useResponsive';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const GUIDE_STEPS = [
    {
        title: "Bienvenue sur SyndicPro 🚀",
        description: "Votre solution complète pour la gestion de copropriété. Ce guide vous aidera à maîtriser l'application en quelques étapes.",
        icon: "hand-wave",
        color: "#6366F1",
    },
    {
        title: "Tableau de Bord 📊",
        description: "Suivez vos performances financières en temps réel : revenus, dépenses et bénéfices nets en un coup d'œil.",
        icon: "view-dashboard",
        color: "#10B981",
    },
    {
        title: "Gestion du Patrimoine 🏢",
        description: "Organisez vos résidences, immeubles et appartements. Gérez les occupants et les informations techniques facilement.",
        icon: "office-building",
        color: "#3B82F6",
    },
    {
        title: "Suivi Financier 💰",
        description: "Enregistrez les paiements, suivez les arriérés et générez des rapports PDF/Excel pour une transparence totale.",
        icon: "finance",
        color: "#F59E0B",
    },
    {
        title: "Incidents & Dépenses 🛠️",
        description: "Déclarez les pannes et suivez les dépenses de maintenance pour chaque immeuble ou résidence.",
        icon: "alert-octagon",
        color: "#EF4444",
    },
];

export const AppGuide = () => {
    const { isGuideVisible, hideGuide } = useGuide();
    const { isMobile } = useResponsive();
    const [currentStep, setCurrentStep] = useState(0);
    const fadeAnim = React.useRef(new Animated.Value(1)).current;

    const handleNext = () => {
        if (currentStep < GUIDE_STEPS.length - 1) {
            animateStep(() => setCurrentStep(currentStep + 1));
        } else {
            handleClose();
        }
    };

    const handlePrev = () => {
        if (currentStep > 0) {
            animateStep(() => setCurrentStep(currentStep - 1));
        }
    };

    const animateStep = (callback: () => void) => {
        Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
        }).start(() => {
            callback();
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 300,
                useNativeDriver: true,
            }).start();
        });
    };

    const handleClose = () => {
        hideGuide();
        setTimeout(() => setCurrentStep(0), 300);
    };

    const step = GUIDE_STEPS[currentStep];

    return (
        <Portal>
            <Modal
                visible={isGuideVisible}
                onDismiss={handleClose}
                contentContainerStyle={styles.modalContainer}
            >
                <Surface style={[styles.card, isMobile && styles.mobileCard]} elevation={5}>
                    <LinearGradient
                        colors={[step.color, step.color + 'dd']}
                        style={[styles.headerGradient, isMobile && styles.mobileHeader]}
                    >
                        <View style={styles.headerContent}>
                            <MaterialCommunityIcons name={step.icon as any} size={isMobile ? 48 : 64} color="white" />
                            <IconButton
                                icon="close"
                                iconColor="white"
                                size={24}
                                style={styles.closeButton}
                                onPress={handleClose}
                            />
                        </View>
                    </LinearGradient>

                    <Animated.View style={[styles.content, isMobile && styles.mobileContent, { opacity: fadeAnim }]}>
                        <Text variant={isMobile ? "titleLarge" : "headlineSmall"} style={styles.title}>{step.title}</Text>
                        <Text variant={isMobile ? "bodyMedium" : "bodyLarge"} style={[styles.description, isMobile && styles.mobileDescription]}>{step.description}</Text>

                        <View style={styles.indicatorContainer}>
                            {GUIDE_STEPS.map((_, index) => (
                                <View
                                    key={index}
                                    style={[
                                        styles.indicator,
                                        { backgroundColor: index === currentStep ? step.color : '#E2E8F0' },
                                        index === currentStep && { width: 24 }
                                    ]}
                                />
                            ))}
                        </View>
                    </Animated.View>

                    <View style={[styles.footer, isMobile && styles.mobileFooter]}>
                        <Button
                            mode="text"
                            onPress={handlePrev}
                            disabled={currentStep === 0}
                            labelStyle={{ color: currentStep === 0 ? '#CBD5E1' : '#64748B' }}
                        >
                            Précédent
                        </Button>
                        <Button
                            mode="contained"
                            onPress={handleNext}
                            style={[styles.nextButton, { backgroundColor: step.color }]}
                            labelStyle={isMobile ? { fontSize: 13 } : undefined}
                        >
                            {currentStep === GUIDE_STEPS.length - 1 ? "Terminer" : "Suivant"}
                        </Button>
                    </View>
                </Surface>
            </Modal>
        </Portal>
    );
};

const styles = StyleSheet.create({
    modalContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    card: {
        width: Math.min(screenWidth * 0.9, 450),
        backgroundColor: 'white',
        borderRadius: 32,
        overflow: 'hidden',
    },
    mobileCard: {
        width: screenWidth * 0.8,
        borderRadius: 24,
    },
    headerGradient: {
        height: 200,
        justifyContent: 'center',
        alignItems: 'center',
    },
    mobileHeader: {
        height: 120,
    },
    headerContent: {
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
    },
    closeButton: {
        position: 'absolute',
        top: 10,
        right: 10,
        backgroundColor: 'rgba(0,0,0,0.1)',
    },
    content: {
        padding: 32,
        alignItems: 'center',
        minHeight: 250,
    },
    mobileContent: {
        padding: 16,
        paddingHorizontal: 20,
        minHeight: 160,
    },
    title: {
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: 16,
        color: '#1E293B',
    },
    description: {
        textAlign: 'center',
        lineHeight: 26,
        color: '#64748B',
        marginBottom: 32,
    },
    mobileDescription: {
        lineHeight: 20,
        marginBottom: 16,
        fontSize: 14,
    },
    indicatorContainer: {
        flexDirection: 'row',
        gap: 8,
        justifyContent: 'center',
    },
    indicator: {
        height: 8,
        width: 8,
        borderRadius: 4,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        padding: 24,
        paddingTop: 0,
        alignItems: 'center',
    },
    mobileFooter: {
        padding: 16,
        paddingTop: 0,
    },
    nextButton: {
        borderRadius: 16,
        paddingHorizontal: 16,
    }
});
