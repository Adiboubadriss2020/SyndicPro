import React from 'react';
import { Pressable, StyleSheet, Platform, View } from 'react-native';
import { Surface } from 'react-native-paper';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming
} from 'react-native-reanimated';
import { Colors } from '../constants/Colors';

interface InteractiveCardProps {
    children: React.ReactNode;
    onPress?: () => void;
    style?: any;
    elevation?: number;
    glowColor?: string;
}

export const InteractiveCard: React.FC<InteractiveCardProps> = ({
    children,
    onPress,
    style,
    elevation = 1,
    glowColor = Colors.primary
}) => {
    const scale = useSharedValue(1);
    const glowOpacity = useSharedValue(0);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{ scale: scale.value }],
            shadowColor: glowColor,
            shadowOpacity: glowOpacity.value,
            shadowRadius: withSpring(glowOpacity.value * 20),
            shadowOffset: { width: 0, height: withSpring(glowOpacity.value * 10) },
            // Glow effect for Web and iOS
            ...(Platform.OS === 'web' || Platform.OS === 'ios' ? {
                boxShadow: `0 0 ${glowOpacity.value * 25}px ${glowColor}${Math.floor(glowOpacity.value * 255).toString(16).padStart(2, '0')}`
            } : {}),
        } as any;
    });

    const handleIn = () => {
        scale.value = withSpring(1.02);
        glowOpacity.value = withTiming(0.4, { duration: 200 });
    };

    const handleOut = () => {
        scale.value = withSpring(1);
        glowOpacity.value = withTiming(0, { duration: 200 });
    };

    return (
        <Pressable
            onPress={onPress}
            onPressIn={handleIn}
            onPressOut={handleOut}
            // @ts-ignore - Web only
            onMouseEnter={Platform.OS === 'web' ? handleIn : undefined}
            // @ts-ignore - Web only
            onMouseLeave={Platform.OS === 'web' ? handleOut : undefined}
        >
            <Animated.View style={[animatedStyle]}>
                <Surface
                    style={[styles.card, style]}
                    elevation={elevation as any}
                >
                    {children}
                </Surface>
            </Animated.View>
        </Pressable>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: 'white',
        borderRadius: 16,
        overflow: 'hidden',
    }
});
