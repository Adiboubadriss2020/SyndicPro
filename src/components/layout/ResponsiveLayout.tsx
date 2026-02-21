import React from 'react';
import { View, StyleSheet, ScrollView, ViewStyle, StyleProp } from 'react-native';
import { useResponsive } from '../../hooks/useResponsive';

interface ResponsiveLayoutProps {
    children: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    contentContainerStyle?: StyleProp<ViewStyle>;
    scrollable?: boolean;
    maxWidth?: number;
}

export const ResponsiveLayout: React.FC<ResponsiveLayoutProps> = ({
    children,
    style,
    contentContainerStyle,
    scrollable = true,
    maxWidth = 1200,
}) => {
    const { isMobile, width } = useResponsive();

    const containerStyle = [
        styles.container,
        style,
    ];

    const innerContent = (
        <View style={[
            styles.innerContainer,
            !isMobile && { maxWidth, alignSelf: 'center', width: '100%' },
            contentContainerStyle
        ]}>
            {children}
        </View>
    );

    if (scrollable) {
        return (
            <ScrollView
                style={containerStyle}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {innerContent}
            </ScrollView>
        );
    }

    return (
        <View style={containerStyle}>
            {innerContent}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'transparent',
    },
    scrollContent: {
        flexGrow: 1,
    },
    innerContainer: {
        flex: 1,
        paddingHorizontal: 0,
    }
});
