import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, Sector, PieLabelRenderProps, PieSectorShapeProps } from 'recharts';

interface Props {
    data: {
        name: string;
        value: number;
        color: string;
    }[];
    showLegend?: boolean;
}

const RADIAN = Math.PI / 180;

const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: PieLabelRenderProps) => {
    if (cx == null || cy == null || innerRadius == null || outerRadius == null) {
        return null;
    }
    // Convert cx/cy to numbers for calculations
    const ncx = Number(cx || 0);
    const ncy = Number(cy || 0);
    const nInner = Number(innerRadius || 0);
    const nOuter = Number(outerRadius || 0);

    const radius = nInner + (nOuter - nInner) * 0.5;
    const x = ncx + radius * Math.cos(-(midAngle ?? 0) * RADIAN);
    const y = ncy + radius * Math.sin(-(midAngle ?? 0) * RADIAN);

    return (
        <text
            x={x}
            y={y}
            fill="white"
            textAnchor={x > ncx ? 'start' : 'end'}
            dominantBaseline="central"
            style={{ fontSize: '12px', fontWeight: 'bold' }}
        >
            {`${((percent ?? 1) * 100).toFixed(0)}%`}
        </text>
    );
};

const CustomActiveShape = (props: PieSectorShapeProps) => {
    // Only use the sector shape from Recharts
    return <Sector {...props} />;
};

const DashboardPieChart = ({ data, showLegend = true }: Props) => {
    const [isMounted, setIsMounted] = React.useState(false);

    React.useEffect(() => {
        setIsMounted(true);
    }, []);

    // Filter out zero values for better pie visualization
    const filteredData = data.filter(item => item.value > 0);

    if (!isMounted || filteredData.length === 0) {
        return <div style={{ height: 250 }} />;
    }

    return (
        <div style={{ width: '100%', height: 280, minHeight: 280, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <ResponsiveContainer width="100%" height="100%" minHeight={280} debounce={50}>
                <PieChart>
                    <Pie
                        data={filteredData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={renderCustomizedLabel}
                        outerRadius={105}
                        innerRadius={50}
                        dataKey="value"
                        animationBegin={0}
                        animationDuration={1000}
                        shape={CustomActiveShape}
                    >
                        {filteredData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                        ))}
                    </Pie>
                    <Tooltip
                        contentStyle={{
                            borderRadius: '12px',
                            border: 'none',
                            boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
                            fontSize: '13px',
                            padding: '8px 12px'
                        }}
                    />
                    {showLegend && (
                        <Legend
                            verticalAlign="bottom"
                            align="center"
                            iconType="circle"
                            wrapperStyle={{ paddingTop: '5px', paddingBottom: '5px' }}
                            formatter={(value) => <span style={{ color: '#444', fontSize: '11px', fontWeight: '500' }}>{value}</span>}
                        />
                    )}
                </PieChart>
            </ResponsiveContainer>
        </div>
    );
};

export default DashboardPieChart;
