import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { PieChart } from 'react-native-chart-kit';
import { Colors } from '../../constants/Colors';

interface Props {
    data: {
        name: string;
        value: number;
        color: string;
    }[];
    width: number;
    height?: number;
    showLegend?: boolean;
}

const DashboardPieChart = ({ data, width, height = 160 }: Props) => {
    // Map data to react-native-chart-kit format
    const chartData = data.map(item => ({
        name: item.name,
        population: item.value,
        color: item.color,
        legendFontColor: '#7F7F7F',
        legendFontSize: 12
    }));

    console.log('DashboardPieChart data:', data); // Debug log

    return (
        <View style={{ alignItems: 'center', width: '100%' }}>
            <PieChart
                data={chartData}
                width={width}
                height={height}
                chartConfig={{ color: (opacity = 1) => `rgba(26, 255, 146, ${opacity})` }}
                accessor={"population"}
                backgroundColor={"transparent"}
                paddingLeft={"15"}
                absolute
            />
            {/* Custom Legend */}
            <View style={styles.legendContainer}>
                {data.map((item, index) => (
                    <View key={index} style={styles.legendItem}>
                        <View style={[styles.legendColor, { backgroundColor: item.color }]} />
                        <Text style={styles.legendText}>{item.name}</Text>
                    </View>
                ))}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    legendContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        marginTop: 8,
        paddingHorizontal: 10,
    },
    legendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginRight: 12,
        marginBottom: 8,
    },
    legendColor: {
        width: 12,
        height: 12,
        borderRadius: 6,
        marginRight: 6,
    },
    legendText: {
        fontSize: 11,
        color: '#666',
        fontWeight: '500',
    },
});

export default DashboardPieChart;
