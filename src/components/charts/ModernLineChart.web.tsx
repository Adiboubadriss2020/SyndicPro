import React from 'react';
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer
} from 'recharts';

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
    width: number | string;
    height: number;
}

const ModernLineChart = ({ data, height }: Props) => {
    // Transform data to Recharts format
    const rechartsData = data.labels.map((label, index) => {
        const item: any = { name: label };
        data.legend.forEach((legendName, datasetIndex) => {
            item[legendName] = data.datasets[datasetIndex].data[index];
        });
        return item;
    });

    const [isMounted, setIsMounted] = React.useState(false);

    React.useEffect(() => {
        setIsMounted(true);
    }, []);

    if (!isMounted) {
        return <div style={{ height }} />;
    }

    return (
        <div style={{ width: '100%', height, minHeight: height, marginTop: '10px' }}>
            <ResponsiveContainer width="100%" height="100%" minHeight={height}>
                <LineChart
                    data={rechartsData}
                    margin={{
                        top: 5,
                        right: 30,
                        left: 20,
                        bottom: 5,
                    }}
                >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                    <XAxis
                        dataKey="name"
                        stroke="#999"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                    />
                    <YAxis
                        stroke="#999"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(value) => `${value}`}
                    />
                    <Tooltip
                        contentStyle={{
                            backgroundColor: '#fff',
                            borderRadius: '8px',
                            border: 'none',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                            color: '#333'
                        }}
                    />
                    <Legend
                        verticalAlign="top"
                        align="right"
                        height={36}
                        formatter={(value) => <span style={{ color: '#666', fontSize: '12px' }}>{value}</span>}
                    />
                    {data.legend.map((legendName, index) => (
                        <Line
                            key={legendName}
                            type="monotone"
                            dataKey={legendName}
                            stroke={data.datasets[index].color()}
                            strokeWidth={3}
                            dot={{ r: 4, strokeWidth: 2, fill: data.datasets[index].color() }}
                            activeDot={{ r: 8 }}
                            animationDuration={1500}
                        />
                    ))}
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
};

export default ModernLineChart;
