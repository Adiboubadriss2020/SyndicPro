import React from 'react';
import { View, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface Props {
    data: { label: string; value: number }[];
    height?: number;
    onBarClick?: (item: any, index: number, barHeight: number) => void;
    onBarHoverEnd?: () => void;
}

const ModernBarChart = ({ data, height = 140, onBarClick, onBarHoverEnd }: Props) => {
    const maxVal = Math.max(...data.map(d => d.value)) * 1.2 || 100;

    const getChartColor = (index: number) => {
        const palette = [
            '#6366f1', // Indigo
            '#8b5cf6', // Purple
            '#ec4899', // Pink
            '#f59e0b', // Amber
            '#10b981', // Emerald
            '#3b82f6', // Blue
        ];
        return palette[index % palette.length];
    };

    return (
        <View style={{ width: '100%', paddingVertical: 5, alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', width: '100%' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', width: '100%', paddingBottom: 15, height: height + 30 }}>
                    {data.map((item, index) => {
                        const barHeight = (item.value / maxVal) * height;
                        return (
                            <View key={index} style={{ alignItems: 'center', flex: 1, marginHorizontal: 2 }}>
                                <View style={{ width: 20, height, backgroundColor: '#F5F7FA', borderRadius: 10, justifyContent: 'flex-end', overflow: 'hidden' }}>
                                    <LinearGradient
                                        colors={[getChartColor(index), getChartColor(index) + '99']}
                                        style={{ width: '100%', height: Math.max(barHeight, 5), borderRadius: 10 }}
                                    />
                                </View>
                                <Text style={{ marginTop: 8, fontSize: 10, color: '#6B7280', fontWeight: '600', width: '100%', textAlign: 'center' }} numberOfLines={1}>
                                    {item.label}
                                </Text>
                            </View>
                        );
                    })}
                </View>
            </View>
        </View>
    );
};

export default ModernBarChart;
