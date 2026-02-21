import React from 'react';
import { View } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { Colors } from '../../constants/Colors';

interface Props {
    data: {
        labels: string[];
        datasets: {
            data: number[];
            color: (opacity?: number) => string;
            strokeWidth: number;
        }[];
        legend: string[];
    };
    width: number;
    height: number;
    onDataPointClick?: (data: any) => void;
}

const ModernLineChart = ({ data, width, height, onDataPointClick }: Props) => {
    return (
        <LineChart
            data={data}
            width={width}
            height={height}
            onDataPointClick={onDataPointClick}
            chartConfig={{
                backgroundColor: 'transparent',
                backgroundGradientFrom: '#ffffff',
                backgroundGradientTo: '#ffffff',
                backgroundGradientFromOpacity: 0,
                backgroundGradientToOpacity: 0,
                fillShadowGradientOpacity: 0,
                decimalPlaces: 0,
                color: (opacity = 1) => Colors.primary,
                labelColor: (opacity = 1) => Colors.textSecondary,
                style: { borderRadius: 16 },
                propsForDots: { r: "4", strokeWidth: "2", stroke: Colors.primary },
                propsForBackgroundLines: { stroke: "#f0f0f0", strokeDasharray: "" }
            }}
            bezier
            style={{ marginVertical: 8, borderRadius: 16 }}
        />
    );
};

export default ModernLineChart;
