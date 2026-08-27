import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { Text, Surface, Portal } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';

interface CenteredNotificationProps {
    visible: boolean;
    message: string;
    onDismiss: () => void;
    duration?: number;
    icon?: string;
    type?: 'success' | 'error';
}

export const CenteredNotification: React.FC<CenteredNotificationProps> = ({
    visible,
    message,
    onDismiss,
    duration,
    icon,
    type = 'success'
}) => {
    const isError = type === 'error';
    const defaultIcon = isError ? 'alert-circle-outline' : 'check-circle-outline';
    const iconColor = isError ? Colors.error : Colors.success;
    const hideAfter = duration ?? (isError ? 7000 : 2500);
    const [shouldRender, setShouldRender] = useState(visible);
    const fadeAnim = React.useRef(new Animated.Value(0)).current;
    const scaleAnim = React.useRef(new Animated.Value(0.9)).current;

    useEffect(() => {
        if (visible) {
            setShouldRender(true);
            Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: true,
                }),
                Animated.spring(scaleAnim, {
                    toValue: 1,
                    friction: 8,
                    tension: 40,
                    useNativeDriver: true,
                })
            ]).start();

            const timer = setTimeout(() => {
                hide();
            }, hideAfter);

            return () => clearTimeout(timer);
        }
    }, [visible, message]);

    const hide = () => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 0,
                duration: 300,
                useNativeDriver: true,
            }),
            Animated.timing(scaleAnim, {
                toValue: 0.9,
                duration: 300,
                useNativeDriver: true,
            })
        ]).start(() => {
            setShouldRender(false);
            onDismiss();
        });
    };

    if (!shouldRender) return null;

    return (
        <Portal>
            <View style={styles.overlay} pointerEvents="box-none">
                <View style={styles.container} pointerEvents="none">
                    <Animated.View style={[
                        styles.content,
                        {
                            opacity: fadeAnim,
                            transform: [{ scale: scaleAnim }]
                        }
                    ]}>
                        <Surface style={styles.surface} elevation={5}>
                            <MaterialCommunityIcons name={(icon || defaultIcon) as any} size={32} color={iconColor} />
                            <Text variant="titleMedium" style={styles.text}>{message}</Text>
                        </Surface>
                    </Animated.View>
                </View>
            </View>
        </Portal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 99999,
        elevation: 99999,
    },
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'transparent',
    },
    content: {
        maxWidth: '86%',
    },
    surface: {
        padding: 24,
        borderRadius: 20,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
    },
    text: {
        marginTop: 12,
        textAlign: 'center',
        fontWeight: '600',
        color: '#1A1A1A',
    }
});
