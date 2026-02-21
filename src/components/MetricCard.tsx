import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text, Surface } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';

interface MetricCardProps {
    title: string;
    value: string | number;
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    color?: string;
    trend?: string;
    trendColor?: string;
    onPress?: () => void;
}

export const MetricCard = ({ title, value, icon, color = Colors.primary, trend, trendColor, onPress }: MetricCardProps) => {
    return (
        <Surface style={styles.surface} elevation={1}>
            <TouchableOpacity onPress={onPress}>
                <View style={styles.header}>
                    <View style={[styles.iconContainer, { backgroundColor: color + '15' }]}>
                        <MaterialCommunityIcons name={icon} size={22} color={color} />
                    </View>
                    {trend && (
                        <Text style={{ color: trendColor, fontSize: 12, fontWeight: '700' }}>{trend}</Text>
                    )}
                </View>
                <Text style={styles.value}>{value}</Text>
                <Text style={styles.title}>{title}</Text>
            </TouchableOpacity>
        </Surface>
    );
};

const styles = StyleSheet.create({
    surface: {
        padding: 16,
        borderRadius: 20, // Modern rounded corners
        backgroundColor: 'white',
        flex: 1,
        margin: 6,
        minWidth: 100,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    iconContainer: {
        padding: 10,
        borderRadius: 12,
    },
    value: {
        fontWeight: '800', // Extract bold
        fontSize: 22,
        marginBottom: 4,
        color: Colors.textPrimary,
    },
    title: {
        color: Colors.textSecondary,
        fontSize: 13,
        fontWeight: '500',
    },
});
