import React, { useEffect, useState } from 'react';
import { Text, StyleProp, TextStyle, Platform } from 'react-native';

interface CountUpTextProps {
    value: number;
    duration?: number;
    style?: StyleProp<TextStyle>;
    variant?: string;
    prefix?: string;
    suffix?: string;
    decimalPlaces?: number;
}

/**
 * Compact value display - content-sized (never full-width).
 * Uses RN Text so it doesn't create a sprawling TextInput box on web.
 */
export const CountUpText: React.FC<CountUpTextProps> = ({
    value,
    duration = 800,
    style,
    prefix = '',
    suffix = '',
    decimalPlaces = 0,
}) => {
    const [display, setDisplay] = useState(0);

    useEffect(() => {
        // Skip animation on web / instant paint for layout stability
        if (Platform.OS === 'web' || duration <= 0) {
            setDisplay(value);
            return;
        }
        let frame = 0;
        const start = display;
        const diff = value - start;
        const steps = Math.max(12, Math.floor(duration / 16));
        let cancelled = false;

        const tick = () => {
            if (cancelled) return;
            frame += 1;
            const t = Math.min(1, frame / steps);
            // ease-out
            const eased = 1 - Math.pow(1 - t, 3);
            setDisplay(start + diff * eased);
            if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value, duration]);

    const formatted = Number(display).toLocaleString(undefined, {
        minimumFractionDigits: decimalPlaces,
        maximumFractionDigits: decimalPlaces,
    });

    return (
        <Text
            style={[
                {
                    fontWeight: 'bold',
                    padding: 0,
                    margin: 0,
                    includeFontPadding: false,
                },
                style,
            ]}
            numberOfLines={1}
        >
            {`${prefix}${formatted}${suffix}`}
        </Text>
    );
};
