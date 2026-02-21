import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface Props {
    data: { label: string; value: number }[];
    height?: number;
}

const ModernBarChart = ({ data, height = 250 }: Props) => {
    const [isMounted, setIsMounted] = React.useState(false);

    React.useEffect(() => {
        setIsMounted(true);
    }, []);

    // Transform data to Recharts format
    const rechartsData = data.map(item => ({
        name: item.label,
        value: item.value
    }));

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

    if (!isMounted) {
        return <div style={{ height }} />;
    }

    return (
        <div style={{ width: '100%', height, minHeight: height, marginTop: '10px' }}>
            <ResponsiveContainer width="100%" height="100%" minHeight={height}>
                <BarChart
                    data={rechartsData}
                    margin={{
                        top: 5,
                        right: 10,
                        left: 0,
                        bottom: 5,
                    }}
                >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                    <XAxis
                        dataKey="name"
                        stroke="#999"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                    />
                    <YAxis
                        stroke="#999"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        width={50}
                    />
                    <Tooltip
                        contentStyle={{
                            backgroundColor: '#fff',
                            borderRadius: '8px',
                            border: 'none',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                            color: '#333'
                        }}
                        formatter={(value: any) => [`${value.toLocaleString()} MAD`, 'Montant']}
                    />
                    <Bar
                        dataKey="value"
                        radius={[10, 10, 0, 0]}
                        activeBar={{ fill: 'rgba(99, 102, 241, 0.8)', stroke: 'white', strokeWidth: 2 }}
                        animationDuration={1500}
                    >
                        {rechartsData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={getChartColor(index)} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};

export default ModernBarChart;
