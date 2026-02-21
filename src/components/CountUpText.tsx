import React, { useEffect } from 'react';
import { Text } from 'react-native-paper';
import Animated, {
    useSharedValue,
    useAnimatedProps,
    withTiming,
    Easing,
    useDerivedValue
} from 'react-native-reanimated';
import { TextInput } from 'react-native';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

interface CountUpTextProps {
    value: number;
    duration?: number;
    style?: any;
    variant?: string;
    prefix?: string;
    suffix?: string;
    decimalPlaces?: number;
}

export const CountUpText: React.FC<CountUpTextProps> = ({
    value,
    duration = 2000,
    style,
    variant = 'headlineMedium',
    prefix = '',
    suffix = '',
    decimalPlaces = 0
}) => {
    const animatedValue = useSharedValue(0);

    useEffect(() => {
        animatedValue.value = withTiming(value, {
            duration,
            easing: Easing.out(Easing.exp),
        });
    }, [value]);

    const animatedProps = useAnimatedProps(() => {
        const formattedValue = animatedValue.value.toLocaleString(undefined, {
            minimumFractionDigits: decimalPlaces,
            maximumFractionDigits: decimalPlaces,
        });

        return {
            text: `${prefix}${formattedValue}${suffix}`,
        } as any;
    });

    // Animated text is tricky in RN without a custom view or Reanimated 3+ features
    // Using a derived value to trigger re-renders or an Animated.Text with animatedProps
    // On Web, Reanimated might need specific handling for 'text' prop on TextInput

    return (
        <AnimatedTextInput
            underlineColorAndroid="transparent"
            editable={false}
            value={`${prefix}${value}${suffix}`}
            style={[
                style,
                {
                    backgroundColor: 'transparent',
                    borderWidth: 0,
                    padding: 0,
                    margin: 0
                }
            ]}
            animatedProps={animatedProps}
        />
    );
};
