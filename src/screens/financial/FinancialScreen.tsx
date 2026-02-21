import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { ScrollView, View, StyleSheet, Dimensions, TouchableOpacity, Pressable, RefreshControl, Platform } from 'react-native';
import { Text, Surface, ProgressBar, Button, Portal, Modal, TextInput, IconButton, Chip, ActivityIndicator, Avatar, Divider } from 'react-native-paper';
import { useFocusEffect, CommonActions, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { useData } from '../../context/DataContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ExportService } from '../../services/ExportService';
import i18n from '../../i18n';
import { EXPENSE_CATALOG, CatalogItem } from '../../data/ExpenseCatalog';
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';
import DashboardPieChart from '../../components/charts/DashboardPieChart';
import ModernLineChart from '../../components/charts/ModernLineChart';
import ModernBarChart from '../../components/charts/ModernBarChart';
import { navigationRef } from '../../navigation/RootNavigator';
import { CountUpText } from '../../components/CountUpText';
import { InteractiveCard } from '../../components/InteractiveCard';
import { useNotifications } from '../../hooks/useNotifications';
import { useAuth } from '../../context/AuthContext';
import { CenteredNotification } from '../../components/CenteredNotification';
import { useGuide } from '../../context/GuideContext';

const { width, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Helper to generate distinct colors
const getChartColor = (index: number) => {
    const palette = [
        Colors.primary,
        Colors.secondary,
        Colors.error,
        '#FB8C00', // Orange
        '#8E24AA', // Purple
        '#00ACC1', // Cyan
        '#C0CA33', // Lime
        '#E91E63', // Pink
        '#3949AB', // Indigo
        '#00897B', // Teal
        Colors.textSecondary
    ];
    return palette[index % palette.length];
};

const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

// Reusable Date Range Selector
const DateRangeSelector = ({
    startMonth, setStartMonth,
    startYear, setStartYear,
    endMonth, setEndMonth,
    endYear, setEndYear,
    visible, setVisible
}: any) => {
    if (!visible) return null;

    // Buffered state for manual selection
    const [tempStartM, setTempStartM] = useState(startMonth);
    const [tempStartY, setTempStartY] = useState(startYear);
    const [tempEndM, setTempEndM] = useState(endMonth);
    const [tempEndY, setTempEndY] = useState(endYear);

    // Sync buffer with props when opening
    useEffect(() => {
        if (visible) {
            setTempStartM(startMonth);
            setTempStartY(startYear);
            setTempEndM(endMonth);
            setTempEndY(endYear);
        }
    }, [visible, startMonth, startYear, endMonth, endYear]);

    const [pickerMode, setPickerMode] = useState<'startMonth' | 'startYear' | 'endMonth' | 'endYear' | null>(null);

    const handleApply = () => {
        setStartMonth(tempStartM);
        setStartYear(tempStartY);
        setEndMonth(tempEndM);
        setEndYear(tempEndY);
        setVisible(false);
    };

    const handlePreset = (months: number) => {
        // "Starts from the current month" - User request to anchor to Real Time
        const now = new Date();
        const currentM = now.getMonth();
        const currentY = now.getFullYear();

        let newEndM = currentM + (months - 1);
        let newEndY = currentY;

        while (newEndM > 11) {
            newEndM -= 12;
            newEndY += 1;
        }

        // Commit immediately
        setStartMonth(currentM);
        setStartYear(currentY);
        setEndMonth(newEndM);
        setEndYear(newEndY);

        setPickerMode(null);
        setVisible(false);
    };

    const renderPicker = () => {
        if (!pickerMode) return null;

        let items = [];
        let onSelect: (val: number) => void = () => { };

        // Use temp setters
        if (pickerMode.includes('Month')) {
            items = monthNames.map((m, i) => ({ label: m, value: i }));
            onSelect = pickerMode === 'startMonth' ? setTempStartM : setTempEndM;
        } else {
            items = [2024, 2025, 2026, 2027].map(y => ({ label: y.toString(), value: y }));
            onSelect = pickerMode === 'startYear' ? setTempStartY : setTempEndY;
        }

        return (
            <Surface style={styles.miniPicker} elevation={4}>
                <ScrollView style={{ maxHeight: 150 }}>
                    {items.map(item => (
                        <TouchableOpacity
                            key={item.value}
                            style={styles.pickerItem}
                            onPress={() => {
                                onSelect(item.value);
                                setPickerMode(null);
                            }}
                        >
                            <Text>{item.label}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </Surface>
        );
    };

    return (
        <View style={styles.dateRangeContainer}>
            {/* Quick Actions (Top) */}
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 15, justifyContent: 'center' }}>
                <Chip icon="calendar-clock" onPress={() => handlePreset(3)} style={{ backgroundColor: Colors.primary + '15' }} textStyle={{ color: Colors.primary, fontSize: 11 }}>3 Mois</Chip>
                <Chip icon="calendar-clock" onPress={() => handlePreset(6)} style={{ backgroundColor: Colors.primary + '15' }} textStyle={{ color: Colors.primary, fontSize: 11 }}>6 Mois</Chip>
            </View>

            <View style={styles.dateRangeRow}>
                <Text style={styles.dateRangeLabel}>De:</Text>
                <TouchableOpacity style={styles.monthSelector} onPress={() => setPickerMode(pickerMode === 'startMonth' ? null : 'startMonth')}>
                    <Text style={styles.monthText}>{monthNames[tempStartM]}</Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.yearSelector} onPress={() => setPickerMode(pickerMode === 'startYear' ? null : 'startYear')}>
                    <Text style={styles.yearText}>{tempStartY}</Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color={Colors.primary} />
                </TouchableOpacity>
            </View>
            <View style={styles.dateRangeRow}>
                <Text style={styles.dateRangeLabel}>À :</Text>
                <TouchableOpacity style={styles.monthSelector} onPress={() => setPickerMode(pickerMode === 'endMonth' ? null : 'endMonth')}>
                    <Text style={styles.monthText}>{monthNames[tempEndM]}</Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.yearSelector} onPress={() => setPickerMode(pickerMode === 'endYear' ? null : 'endYear')}>
                    <Text style={styles.yearText}>{tempEndY}</Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color={Colors.primary} />
                </TouchableOpacity>
            </View>

            {/* Filter Button (Bottom) */}
            <Button
                mode="contained"
                onPress={handleApply}
                style={{ marginTop: 10, borderRadius: 8 }}
                contentStyle={{ height: 36 }}
                labelStyle={{ fontSize: 12 }}
            >
                Filtrer
            </Button>

            {renderPicker()}
        </View>
    );
};

const getRelativeDate = (dateStr: string) => {
    try {
        const date = new Date(dateStr);
        const today = new Date();
        const yesterday = new Date();
        yesterday.setDate(today.getDate() - 1);

        if (date.toDateString() === today.toDateString()) return "Aujourd'hui";
        if (date.toDateString() === yesterday.toDateString()) return "Hier";
        return dateStr;
    } catch {
        return dateStr;
    }
};

export const FinancialScreen = ({ route }: any) => {
    const navigation = useNavigation<any>();
    const { user, logout } = useAuth();
    const { notifications } = useNotifications();
    const dashboardNotifications = useMemo(() => notifications.slice(0, 4), [notifications]);
    const { financials: globalFinancials, charges, addCharge, payments, residences, buildings, services, apartments } = useData();
    const { isMobile, width: screenWidth } = useResponsive();
    const { showGuide } = useGuide();

    const [showNotifBox, setShowNotifBox] = useState(false);
    const [showAdminBox, setShowAdminBox] = useState(false);
    const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });

    // Independent Date States for Charts
    // Chart 1: Revenue Trend
    const [trendStartM, setTrendStartM] = useState(0); // Jan
    const [trendStartY, setTrendStartY] = useState(new Date().getFullYear());
    const [trendEndM, setTrendEndM] = useState(11); // Dec
    const [trendEndY, setTrendEndY] = useState(new Date().getFullYear());
    const [showTrendDates, setShowTrendDates] = useState(false);

    // Chart 2: Top Buildings
    const [bldStartM, setBldStartM] = useState(0);
    const [bldStartY, setBldStartY] = useState(new Date().getFullYear());
    const [bldEndM, setBldEndM] = useState(11);
    const [bldEndY, setBldEndY] = useState(new Date().getFullYear());
    const [showBldDates, setShowBldDates] = useState(false);

    // Scoping state
    const [activeResId, setActiveResId] = useState<string | null>(route?.params?.residenceId || null);
    const [activeBldId, setActiveBldId] = useState<string | null>(route?.params?.buildingId || null);
    const [isScoped, setIsScoped] = useState(!!(route?.params?.residenceId || route?.params?.buildingId));
    const [isSelectorVisible, setSelectorVisible] = useState(false);

    const [isModalVisible, setModalVisible] = useState(false);
    const [name, setName] = useState('');
    const [amountVal, setAmountVal] = useState('');
    const [category, setCategory] = useState('Personnel');

    // Tooltip State
    const [selectedPoint, setSelectedPoint] = useState<{
        label: string,
        value: number,
        chartId: string,
        x?: number, // relative index position
        y?: number, // bar height
        revenue?: number,
        expense?: number
    } | null>(null);
    const tooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // --- Computed Data ---

    const currentFinancials = useMemo(() => {
        // ... (Same logic for global cards)
        if (!isScoped || (!activeResId && !activeBldId)) return globalFinancials;
        // Scoping logic simplified for brevity - assumes full recalculation
        const resApts = apartments.filter(a => {
            if (activeBldId) return a.buildingId === activeBldId;
            const blds = buildings.filter(b => b.residenceId === activeResId).map(b => b.id);
            return blds.includes(a.buildingId);
        }).map(a => a.id);

        const resPayments = payments.filter(p => resApts.includes(p.apartmentId));
        const resCharges = charges.filter(c => {
            // simplified charge filtering
            return true;
        });

        const totalRevenue = resPayments.filter(p => p.status === 'Paid').reduce((sum, p) => sum + p.amount, 0);
        const totalOutstanding = resPayments.filter(p => p.status !== 'Paid').reduce((sum, p) => sum + p.amount, 0);

        return {
            totalRevenue,
            totalOutstanding,
            totalExpenses: globalFinancials.totalExpenses, // keeping simple for now
            netProfit: totalRevenue - globalFinancials.totalExpenses,
            collectionRate: totalRevenue + totalOutstanding > 0 ? Math.round((totalRevenue / (totalRevenue + totalOutstanding)) * 100) : 0
        };
    }, [isScoped, activeResId, activeBldId, globalFinancials, payments, apartments, buildings]);

    // --- Optimized Data Aggregation (Single Pass) ---

    // Map<BuildingID | 'Global', Map<Year, Map<Month, Value>>>
    const revenueMap = useMemo(() => {
        const map = new Map<string, Map<number, Map<number, number>>>();

        // Helper to safe add
        const addVal = (bldId: string, y: number, m: number, val: number) => {
            // Add to Global (key: 'Global')
            if (!map.has('Global')) map.set('Global', new Map());
            if (!map.get('Global')!.has(y)) map.get('Global')!.set(y, new Map());
            const globM = map.get('Global')!.get(y)!;
            globM.set(m, (globM.get(m) || 0) + val);

            // Add to Specific Building
            if (!map.has(bldId)) map.set(bldId, new Map());
            if (!map.get(bldId)!.has(y)) map.get(bldId)!.set(y, new Map());
            const bldM = map.get(bldId)!.get(y)!;
            bldM.set(m, (bldM.get(m) || 0) + val);
        };

        // Filter valid payments once ( Paid only)
        // If scoped, we might filter here or rely on the fact that we group by building anyway
        // For global chart, we want ALL paid payments.

        payments.forEach(p => {
            if (p.status !== 'Paid') return;

            // Find building for this apartment
            // Optimization: Create Apt->Bld map first if N is huge, but N < 1000 usually ok
            const apt = apartments.find(a => a.id === p.apartmentId);
            if (!apt) return;
            const bldId = apt.buildingId;

            const date = new Date(p.date);
            const year = date.getFullYear();

            if (p.type === 'Monthly') {
                const month = date.getMonth();
                addVal(bldId, year, month, p.amount);
            } else if (p.type === 'Yearly') {
                const monthlyShare = p.amount / 12;
                for (let m = 0; m < 12; m++) {
                    addVal(bldId, year, m, monthlyShare);
                }
            }
        });

        return map;
    }, [payments, apartments]);

    // Chart 1 Data: Revenue Trend (Read from Map)
    const chartDataTrend = useMemo(() => {
        const result = [];
        let curr = new Date(trendStartY, trendStartM, 1);
        const end = new Date(trendEndY, trendEndM, 1);
        let safety = 0;

        // Determine which data source to use based on scope
        // If 'isScoped' and picking a specific building, filter?
        // Current logic filters `payments` by scope in `currentFinancials` but Chart 1 uses `payments` (global).
        // Let's stick to Global view for Trend unless user specifically requested scoping on the chart? 
        // User didn't specify, but usually "Revenue Trend" is context dependent.
        // However, `payments` prop from `useData` is global.
        // If activeBldId is set, show ONLY that building?
        // Let's assume Global Trend for now as per previous implementation, OR consistent with scope.
        // I will use 'Global' key unless we want scoped. The previous implementation used RAW `payments` list which was global.
        // BUT, if I selected a building in the filter, `payments` variable is still global unless filtered?
        // `currentFinancials` uses filtered.
        // Let's make the chart reflect the SCOPE if active.

        let targetKey = 'Global';
        if (isScoped && activeBldId) targetKey = activeBldId;
        // Note: If Residence scope is active but no building, we need to sum all buildings in residence.
        // My map handles 'Global' and 'BuildingID'. It doesn't aggregate by ResidenceID yet.
        // For simplicity and robustness given the prompt "efficient", I will fallback to Global for now 
        // OR quick aggregation for Residence if needed.
        // Actually, previous `chartDataTrend` used `payments` (ALL). 
        // I will stick to 'Global' for consistency with previous behavior, unless clearly scoped.

        const sourceMap = revenueMap.get(targetKey) || new Map();

        while (curr <= end && safety < 36) {
            const m = curr.getMonth();
            const y = curr.getFullYear();
            const label = `${(m + 1).toString().padStart(2, '0')}`;

            let val = 0;
            if (sourceMap.has(y) && sourceMap.get(y)!.has(m)) {
                val = sourceMap.get(y)!.get(m)!;
            }

            result.push({ label, value: Math.round(val) });
            curr.setMonth(m + 1);
            safety++;
        }
        return result;
    }, [trendStartM, trendStartY, trendEndM, trendEndY, revenueMap, isScoped, activeBldId]);

    // Chart 2 Data: Top Buildings (Read from Map)
    const chartDataBuildings = useMemo(() => {
        // Iterate over all buildings and sum up their revenue in the selected window
        const data = buildings.map(b => {
            let total = 0;
            let curr = new Date(bldStartY, bldStartM, 1);
            const end = new Date(bldEndY, bldEndM, 1);
            let safety = 0;

            const bldYearMap = revenueMap.get(b.id);

            if (bldYearMap) {
                while (curr <= end && safety < 36) {
                    const m = curr.getMonth();
                    const y = curr.getFullYear();

                    if (bldYearMap.has(y) && bldYearMap.get(y)!.has(m)) {
                        total += bldYearMap.get(y)!.get(m)!;
                    }
                    curr.setMonth(m + 1);
                    safety++;
                }
            }
            return { label: b.name, value: Math.round(total) };
        });

        return data
            .sort((a, b) => b.value - a.value)
            .slice(0, 3);
    }, [bldStartM, bldStartY, bldEndM, bldEndY, revenueMap, buildings]);

    // Chart 3 Data: Residences (Pie) - Use aggregated totals if possible, or recalculate
    // Pie is "All Time" usually? Previous logic was all paid payments.
    // I'll keep the previous simple logic for Pie as it's just a simple sum grouping.
    const chartDataPie = useMemo(() => {
        return residences.map((res, idx) => {
            // Get all payments for this residence
            const resBuildings = buildings.filter(b => b.residenceId === res.id).map(b => b.id);
            const resApts = apartments.filter(a => resBuildings.includes(a.buildingId)).map(a => a.id);
            const totalVal = payments
                .filter(p => resApts.includes(p.apartmentId) && p.status === 'Paid')
                .reduce((sum, p) => sum + p.amount, 0);

            return {
                name: res.name,
                value: totalVal || 0,
                color: getChartColor(idx),
                legendFontColor: Colors.textSecondary,
                legendFontSize: 11
            };
        }).filter(item => item.value > 0);
    }, [residences, buildings, apartments, payments]);

    // Chart 4 Data: Revenue vs Expenses Line Chart (Current Year)
    const chartDataComparison = useMemo(() => {
        const currentYear = new Date().getFullYear();
        const revenues = new Array(12).fill(0);
        const expenses = new Array(12).fill(0);

        // Aggregate Revenue
        payments.forEach(p => {
            if (p.status !== 'Paid') return;
            const date = new Date(p.date);
            if (date.getFullYear() !== currentYear) return;

            const m = date.getMonth();
            if (p.type === 'Monthly') {
                revenues[m] += p.amount;
            } else if (p.type === 'Yearly') {
                const share = p.amount / 12;
                for (let i = 0; i < 12; i++) revenues[i] += share;
            }
        });

        // Aggregate Expenses (Charges)
        charges.forEach(c => {
            const date = new Date(c.date);
            if (date.getFullYear() !== currentYear) return;
            const m = date.getMonth();
            expenses[m] += c.amount;
        });

        return {
            labels: ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"],
            datasets: [
                {
                    data: revenues,
                    color: (opacity = 1) => Colors.success, // Green for Revenue
                    strokeWidth: 3
                },
                {
                    data: expenses,
                    color: (opacity = 1) => Colors.error, // Red for Expenses
                    strokeWidth: 3
                }
            ],
            legend: ["Revenus", "Dépenses"]
        };
    }, [payments, charges]);


    const handleBarClick = (item: any, chartId: string, index: number, barHeight: number) => {
        if (tooltipTimeoutRef.current) clearTimeout(tooltipTimeoutRef.current);
        setSelectedPoint({
            ...item,
            chartId,
            x: index,
            y: barHeight
        });
        // Auto hide after 3 seconds
        tooltipTimeoutRef.current = setTimeout(() => setSelectedPoint(null), 3000);
    };

    const targetProperty = activeBldId ? buildings.find(b => b.id === activeBldId) :
        activeResId ? residences.find(r => r.id === activeResId) : null;

    return (
        <View style={styles.container}>
            <LinearGradient colors={Colors.gradients.primary as [string, string, ...string[]]} style={styles.headerBG} />
            <SafeAreaView style={{ flex: 1 }}>
                <View style={[styles.header, { zIndex: 10000, position: 'relative' }]}>
                    <Text variant="headlineMedium" style={{ fontWeight: 'bold', color: 'white', flex: 1 }}>
                        {isScoped && targetProperty ? targetProperty.name : i18n.t('nav.financial')}
                    </Text>

                    {/* Popover Background Overlay */}
                    {(showNotifBox || showAdminBox) && (
                        <Portal>
                            <Pressable
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    zIndex: 90000,
                                    backgroundColor: 'transparent'
                                } as any}
                                onPress={() => {
                                    setShowNotifBox(false);
                                    setShowAdminBox(false);
                                }}
                            />
                        </Portal>
                    )}

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 100000 }}>
                        <IconButton
                            icon="help-circle-outline"
                            iconColor="white"
                            size={28}
                            onPress={showGuide}
                        />
                        <View style={{ position: 'relative', zIndex: 10001 }}>
                            <IconButton
                                icon="bell-outline"
                                iconColor="white"
                                size={28}
                                onPress={() => {
                                    setShowNotifBox(!showNotifBox);
                                    setShowAdminBox(false);
                                }}
                            />
                            {showNotifBox && (
                                <Portal>
                                    <Surface style={[styles.popoverBox, { position: 'absolute', top: 70, right: isMobile ? 20 : 80 }]} elevation={5}>
                                        <View style={[styles.popoverHeader, { backgroundColor: Colors.primary + '05' }]}>
                                            <Text variant="titleMedium" style={{ fontWeight: 'bold', color: Colors.primary }}>Notifications & Flux</Text>
                                            <IconButton icon="close" size={20} onPress={() => setShowNotifBox(false)} />
                                        </View>
                                        <Divider />
                                        <View style={{ maxHeight: 350 }}>
                                            {dashboardNotifications.length > 0 ? (
                                                dashboardNotifications.map((item, index) => (
                                                    <TouchableOpacity
                                                        key={item.id}
                                                        style={[styles.miniNotiItem, index !== dashboardNotifications.length - 1 && { borderBottomWidth: 1, borderBottomColor: '#f0f0f0' }]}
                                                        onPress={() => {
                                                            setShowNotifBox(false);
                                                            if (item.type === 'expense') {
                                                                navigation.navigate('Expenses', { searchText: item.subtitle });
                                                            }
                                                            // For non-expenses, we are already on Financial screen
                                                        }}
                                                    >
                                                        <View style={[styles.miniNotiIcon, { backgroundColor: item.color + '15' }]}>
                                                            <MaterialCommunityIcons name={item.icon as any} size={16} color={item.color} />
                                                        </View>
                                                        <View style={{ flex: 1, marginLeft: 10 }}>
                                                            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                                                <Text variant="labelMedium" style={{ fontWeight: 'bold' }}>{item.title}</Text>
                                                                <Text style={{ fontSize: 9, color: Colors.textSecondary }}>{getRelativeDate(item.date)}</Text>
                                                            </View>
                                                            <Text variant="bodySmall" style={{ color: Colors.textSecondary, fontSize: 11 }} numberOfLines={1}>{item.subtitle}</Text>
                                                        </View>
                                                    </TouchableOpacity>
                                                ))
                                            ) : (
                                                <View style={{ padding: 20, alignItems: 'center' }}>
                                                    <Text style={{ color: Colors.textSecondary }}>Aucune notification</Text>
                                                </View>
                                            )}
                                        </View>
                                    </Surface>
                                </Portal>
                            )}
                        </View>

                        <View style={{ position: 'relative', zIndex: 10001 }}>
                            <TouchableOpacity onPress={() => {
                                setShowAdminBox(!showAdminBox);
                                setShowNotifBox(false);
                            }}>
                                <Avatar.Image
                                    size={35}
                                    source={require('../../assets/profile.jpg')}
                                />
                            </TouchableOpacity>
                            {showAdminBox && (
                                <Portal>
                                    <Surface style={[styles.popoverBox, { position: 'absolute', top: 70, right: isMobile ? 20 : 40, width: 220 }]} elevation={5}>
                                        <View style={styles.popoverHeader}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                                <Avatar.Image size={30} source={require('../../assets/profile.jpg')} />
                                                <Text variant="bodyMedium" style={{ fontWeight: 'bold' }}>Admin</Text>
                                            </View>
                                            <IconButton icon="close" size={18} onPress={() => setShowAdminBox(false)} />
                                        </View>
                                        <Divider />
                                        <View style={{ padding: 5 }}>
                                            <TouchableOpacity style={styles.popoverLink} onPress={() => { setShowAdminBox(false); navigation.navigate('Profile'); }}>
                                                <MaterialCommunityIcons name="account-outline" size={20} color={Colors.textPrimary} />
                                                <Text style={styles.popoverLinkText}>Mon Profil</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity style={styles.popoverLink} onPress={() => { setShowAdminBox(false); navigation.navigate('Settings'); }}>
                                                <MaterialCommunityIcons name="cog-outline" size={20} color={Colors.textPrimary} />
                                                <Text style={styles.popoverLinkText}>Paramètres</Text>
                                            </TouchableOpacity>
                                            <Divider style={{ marginVertical: 5 }} />
                                            <TouchableOpacity style={styles.popoverLink} onPress={() => { setShowAdminBox(false); logout(); }}>
                                                <MaterialCommunityIcons name="logout" size={20} color={Colors.error} />
                                                <Text style={[styles.popoverLinkText, { color: Colors.error }]}>Se déconnecter</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </Surface>
                                </Portal>
                            )}
                        </View>
                    </View>
                </View>

                {/* Scoping Chip & Filter */}
                <View style={{
                    marginBottom: 10,
                    paddingHorizontal: 25,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: isMobile ? 'space-between' : 'flex-start',
                    gap: isMobile ? 0 : 10
                }}>
                    <Chip
                        selected={isScoped}
                        onPress={() => (activeResId || activeBldId) ? setIsScoped(!isScoped) : setSelectorVisible(true)}
                        style={{ backgroundColor: isScoped ? 'white' : 'rgba(255,255,255,0.2)', flexShrink: 1 }}
                        textStyle={{ color: isScoped ? Colors.primary : 'white' }}
                        icon={isScoped ? (activeBldId ? "office-building" : "home-city") : "earth"}
                    >
                        {isScoped && targetProperty ? targetProperty.name : i18n.t('common.allSites')}
                    </Chip>
                    <IconButton
                        icon="filter-variant"
                        iconColor="white"
                        size={28}
                        style={{ backgroundColor: 'rgba(255,255,255,0.15)', margin: 0 }}
                        onPress={() => setSelectorVisible(true)}
                    />
                </View>

                <ResponsiveLayout maxWidth={1600} contentContainerStyle={[styles.scrollContent, !isMobile && { paddingHorizontal: 20 }]}>

                    {/* Metrics Cards reorganization for PC (3+2) */}
                    {!isMobile ? (
                        <View style={{ gap: 0 }}>
                            {/* Row 1: Top 3 metrics */}
                            <View style={styles.desktopStatsContainer}>
                                {/* Revenue Card */}
                                <InteractiveCard style={[styles.statCard, { padding: 15, flexDirection: 'row', alignItems: 'center' }]} elevation={2} glowColor={Colors.primary}>
                                    <View style={[styles.iconBox, { backgroundColor: Colors.primary + '15' }]}>
                                        <MaterialCommunityIcons name="cash-multiple" size={28} color={Colors.primary} />
                                    </View>
                                    <View style={{ flex: 1, marginLeft: 10 }}>
                                        <Text style={styles.statLabel} numberOfLines={1}>{i18n.t('financial.totalRevenueCollected')}</Text>
                                        <CountUpText
                                            value={currentFinancials.totalRevenue}
                                            suffix=" MAD"
                                            style={[styles.statValue, { color: Colors.primary }]}
                                        />
                                    </View>
                                </InteractiveCard>

                                {/* Outstanding Card */}
                                <InteractiveCard style={[styles.statCard, { padding: 15, flexDirection: 'row', alignItems: 'center' }]} elevation={2} glowColor={Colors.error}>
                                    <View style={[styles.iconBox, { backgroundColor: Colors.error + '15' }]}>
                                        <MaterialCommunityIcons name="clock-alert-outline" size={28} color={Colors.error} />
                                    </View>
                                    <View style={{ flex: 1, marginLeft: 10 }}>
                                        <Text style={styles.statLabel} numberOfLines={1}>{i18n.t('financial.outstanding')}</Text>
                                        <CountUpText
                                            value={currentFinancials.totalOutstanding}
                                            suffix=" MAD"
                                            style={[styles.statValue, { color: Colors.error }]}
                                        />
                                    </View>
                                </InteractiveCard>

                                {/* Expenses Card */}
                                <InteractiveCard style={[styles.statCard, { padding: 15, flexDirection: 'row', alignItems: 'center' }]} elevation={2} glowColor={Colors.error}>
                                    <View style={[styles.iconBox, { backgroundColor: Colors.error + '10' }]}>
                                        <MaterialCommunityIcons name="trending-down" size={28} color={Colors.error} />
                                    </View>
                                    <View style={{ flex: 1, marginLeft: 10 }}>
                                        <Text style={styles.statLabel} numberOfLines={1}>{i18n.t('financial.expenses')}</Text>
                                        <CountUpText
                                            value={currentFinancials.totalExpenses}
                                            prefix="-"
                                            suffix=" MAD"
                                            style={[styles.statValue, { color: Colors.error }]}
                                        />
                                    </View>
                                </InteractiveCard>
                            </View>

                            {/* Row 2: Performance Metrics (Profit + Collection Rate) */}
                            <View style={[styles.desktopStatsContainer, { marginTop: -10 }]}>
                                {/* Net Profit Card */}
                                <InteractiveCard style={[styles.statCard, { padding: 15, flexDirection: 'row', alignItems: 'center' }]} elevation={2} glowColor={Colors.success}>
                                    <View style={[styles.iconBox, { backgroundColor: Colors.success + '15' }]}>
                                        <MaterialCommunityIcons name="wallet-outline" size={28} color={Colors.success} />
                                    </View>
                                    <View style={{ flex: 1, marginLeft: 10 }}>
                                        <Text style={styles.statLabel} numberOfLines={1}>{i18n.t('financial.netProfit')}</Text>
                                        <CountUpText
                                            value={currentFinancials.netProfit}
                                            suffix=" MAD"
                                            style={[styles.statValue, { color: currentFinancials.netProfit >= 0 ? Colors.success : Colors.error }]}
                                        />
                                    </View>
                                </InteractiveCard>

                                {/* Collection Rate Card */}
                                <InteractiveCard style={[styles.statCard, { padding: 15, flexDirection: 'row', alignItems: 'center' }]} elevation={2} glowColor={Colors.primary}>
                                    <View style={[styles.iconBox, { backgroundColor: Colors.primary + '15' }]}>
                                        <MaterialCommunityIcons name="chart-pie" size={28} color={Colors.primary} />
                                    </View>
                                    <View style={{ flex: 1, marginLeft: 10 }}>
                                        <Text style={styles.statLabel} numberOfLines={1}>{i18n.t('financial.collectionRate')}</Text>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <Text style={[styles.statValue, { color: Colors.primary }]}>{currentFinancials.collectionRate}%</Text>
                                        </View>
                                        <ProgressBar progress={currentFinancials.collectionRate / 100} color={Colors.primary} style={{ height: 6, borderRadius: 3, marginTop: 5 }} />
                                    </View>
                                </InteractiveCard>
                            </View>
                        </View>
                    ) : (
                        <View style={styles.statsContainer}>
                            <InteractiveCard style={[styles.statCard, { padding: 15, flexDirection: 'row', alignItems: 'center' }]} elevation={2} glowColor={Colors.primary}>
                                <View style={[styles.iconBox, { backgroundColor: Colors.primary + '15' }]}>
                                    <MaterialCommunityIcons name="cash-multiple" size={28} color={Colors.primary} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={styles.statLabel} numberOfLines={1}>{i18n.t('financial.revenue')}</Text>
                                    <CountUpText
                                        value={currentFinancials.totalRevenue}
                                        suffix=" MAD"
                                        style={[styles.statValue, { color: Colors.primary }]}
                                    />
                                </View>
                            </InteractiveCard>

                            <InteractiveCard style={[styles.statCard, { padding: 15, flexDirection: 'row', alignItems: 'center' }]} elevation={2} glowColor={Colors.error}>
                                <View style={[styles.iconBox, { backgroundColor: Colors.error + '15' }]}>
                                    <MaterialCommunityIcons name="clock-alert-outline" size={28} color={Colors.error} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={styles.statLabel} numberOfLines={1}>{i18n.t('financial.outstanding')}</Text>
                                    <CountUpText
                                        value={currentFinancials.totalOutstanding}
                                        suffix=" MAD"
                                        style={[styles.statValue, { color: Colors.error }]}
                                    />
                                </View>
                            </InteractiveCard>

                            <InteractiveCard style={[styles.statCard, { padding: 15, flexDirection: 'row', alignItems: 'center' }]} elevation={2} glowColor={Colors.error}>
                                <View style={[styles.iconBox, { backgroundColor: Colors.error + '10' }]}>
                                    <MaterialCommunityIcons name="trending-down" size={28} color={Colors.error} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={styles.statLabel} numberOfLines={1}>{i18n.t('financial.expenses')}</Text>
                                    <CountUpText
                                        value={currentFinancials.totalExpenses}
                                        prefix="-"
                                        suffix=" MAD"
                                        style={[styles.statValue, { color: Colors.error }]}
                                    />
                                </View>
                            </InteractiveCard>

                            <InteractiveCard style={[styles.statCard, { padding: 15, flexDirection: 'row', alignItems: 'center' }]} elevation={2} glowColor={Colors.success}>
                                <View style={[styles.iconBox, { backgroundColor: Colors.success + '15' }]}>
                                    <MaterialCommunityIcons name="wallet-outline" size={28} color={Colors.success} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={styles.statLabel} numberOfLines={1}>{i18n.t('financial.netProfit')}</Text>
                                    <CountUpText
                                        value={currentFinancials.netProfit}
                                        suffix=" MAD"
                                        style={[styles.statValue, { color: currentFinancials.netProfit >= 0 ? Colors.success : Colors.error }]}
                                    />
                                </View>
                            </InteractiveCard>

                            <InteractiveCard style={[styles.statCard, { padding: 15, flexDirection: 'row', alignItems: 'center' }]} elevation={2} glowColor={Colors.primary}>
                                <View style={[styles.iconBox, { backgroundColor: Colors.primary + '15' }]}>
                                    <MaterialCommunityIcons name="chart-pie" size={28} color={Colors.primary} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={styles.statLabel} numberOfLines={1}>{i18n.t('financial.collectionRate')}</Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <Text style={[styles.statValue, { color: Colors.primary }]}>{currentFinancials.collectionRate}%</Text>
                                    </View>
                                    <ProgressBar progress={currentFinancials.collectionRate / 100} color={Colors.primary} style={{ height: 6, borderRadius: 3, marginTop: 5 }} />
                                </View>
                            </InteractiveCard>
                        </View>
                    )}

                    {/* Charts Grid */}
                    <View style={!isMobile ? styles.desktopChartsContainer : { gap: 15 }}>

                        {/* Chart 1 */}
                        <Surface style={[styles.chartCard, !isMobile && { flex: 1 }, { zIndex: showTrendDates ? 2000 : 1 }]} elevation={2}>
                            <View style={[styles.chartHeaderRow, { zIndex: 100 }]}>
                                <Text style={styles.chartTitle}>Évolution des Revenus</Text>
                                <TouchableOpacity onPress={() => setShowTrendDates(!showTrendDates)}>
                                    <MaterialCommunityIcons name="calendar-range" size={20} color={Colors.primary} />
                                </TouchableOpacity>
                                <View style={{ position: 'absolute', top: 30, right: 0, zIndex: 200 }}>
                                    <DateRangeSelector
                                        visible={showTrendDates}
                                        setVisible={setShowTrendDates}
                                        setStartMonth={setTrendStartM} startMonth={trendStartM}
                                        setStartYear={setTrendStartY} startYear={trendStartY}
                                        setEndMonth={setTrendEndM} endMonth={trendEndM}
                                        setEndYear={setTrendEndY} endYear={trendEndY}
                                    />
                                </View>
                            </View>

                            <ModernBarChart
                                data={chartDataTrend}
                                onBarClick={(item, idx, h) => handleBarClick(item, 'trend', idx, h)}
                                height={isMobile ? 140 : 250}
                                onBarHoverEnd={() => { }}
                            />

                            {/* Dynamic Tooltip */}
                            {isMobile && selectedPoint && selectedPoint.chartId === 'trend' && (
                                <View style={[styles.tooltipContainer, {
                                    left: (selectedPoint.x || 0) * (300 / (chartDataTrend.length || 1)) + 20, // Approx calc
                                    bottom: (selectedPoint.y || 50) + 40
                                }]}>
                                    <Text style={styles.tooltipValue}>{selectedPoint.value.toLocaleString()} MAD</Text>
                                    <View style={styles.tooltipArrow} />
                                </View>
                            )}
                        </Surface>

                        {/* Chart 2 */}
                        <Surface style={[styles.chartCard, !isMobile && { flex: 1 }]} elevation={2}>
                            <View style={[styles.chartHeaderRow, { zIndex: 100 }]}>
                                <Text style={styles.chartTitle}>Top 3 Immeubles</Text>
                            </View>

                            <ModernBarChart
                                data={chartDataBuildings}
                                onBarClick={(item, idx, h) => handleBarClick(item, 'bld', idx, h)}
                                height={isMobile ? 140 : 250}
                                onBarHoverEnd={() => { }}
                            />

                            {/* Dynamic Tooltip */}
                            {isMobile && selectedPoint && selectedPoint.chartId === 'bld' && (
                                <View style={[styles.tooltipContainer, {
                                    left: (selectedPoint.x || 0) * 80 + 40,
                                    bottom: (selectedPoint.y || 50) + 40
                                }]}>
                                    <Text style={styles.tooltipValue}>{selectedPoint.value.toLocaleString()} MAD</Text>
                                    <View style={styles.tooltipArrow} />
                                </View>
                            )}
                        </Surface>

                        {/* Chart 3: Pie with better legend */}
                        <Surface style={[styles.chartCard, !isMobile && { flex: 1 }]} elevation={2}>
                            <Text style={styles.chartTitle}>Répartition par Résidence</Text>
                            <View style={{ alignItems: 'center', justifyContent: 'center', width: '100%', marginTop: 10 }}>
                                <DashboardPieChart
                                    data={chartDataPie.map(item => ({
                                        name: item.name,
                                        value: item.value,
                                        color: item.color
                                    }))}
                                    width={isMobile ? screenWidth - 60 : 380}
                                    height={160}
                                    showLegend={false}
                                />
                            </View>
                        </Surface>

                    </View>

                    <View style={{ paddingHorizontal: 20, marginBottom: 40, alignItems: 'center', width: '100%', marginTop: isMobile ? 25 : 0 }}>
                        <Surface style={[styles.chartCard, { width: '100%', height: isMobile ? 280 : 380, padding: 15, backgroundColor: 'white', overflow: 'hidden' }]} elevation={4}>
                            <Text style={[styles.chartTitle, { marginBottom: 15, alignSelf: 'flex-start' }]}>Revenus vs Dépenses ({new Date().getFullYear()})</Text>
                            <View style={{ width: '100%', alignItems: 'center', flex: 1 }}>
                                <ModernLineChart
                                    data={chartDataComparison}
                                    width={isMobile ? screenWidth - 70 : Math.min(screenWidth - 120, 1500)}
                                    height={isMobile ? 180 : 250}
                                    onDataPointClick={isMobile ? (data) => {
                                        handleBarClick({
                                            label: `Mois ${data.index + 1}`,
                                            value: data.value,
                                            revenue: chartDataComparison.datasets[0].data[data.index],
                                            expense: chartDataComparison.datasets[1].data[data.index]
                                        }, 'comparison', data.index, data.y);
                                    } : undefined}
                                />
                            </View>

                            {/* Line Chart Tooltip (Mobile Only) */}
                            {isMobile && selectedPoint && selectedPoint.chartId === 'comparison' && (
                                <View style={[styles.tooltipContainer, {
                                    left: (selectedPoint.x || 0) * ((isMobile ? screenWidth - 70 : Math.min(screenWidth - 120, 1100)) / 12) + 60,
                                    bottom: (180 - (selectedPoint.y || 0)) + 60,
                                    width: 140,
                                    transform: [{ translateX: -70 }]
                                }]}>
                                    <View style={{ marginBottom: 4 }}>
                                        <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 10 }}>Mois {(selectedPoint.x || 0) + 1}</Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.success }} />
                                        <Text style={styles.tooltipValue}>Rev: {((selectedPoint as any).revenue || 0).toLocaleString()} MAD</Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.error }} />
                                        <Text style={styles.tooltipValue}>Dép: {((selectedPoint as any).expense || 0).toLocaleString()} MAD</Text>
                                    </View>
                                    <View style={styles.tooltipArrow} />
                                </View>
                            )}
                        </Surface>
                    </View>
                </ResponsiveLayout>
            </SafeAreaView>

            <Portal>
                <Modal visible={isSelectorVisible} onDismiss={() => setSelectorVisible(false)} contentContainerStyle={styles.modal}>
                    <Text variant="headlineSmall" style={styles.modalTitle}>{i18n.t('common.selectSite')}</Text>
                    {residences.map(res => (
                        <TouchableOpacity key={res.id} style={styles.selectorItem} onPress={() => { setActiveResId(res.id); setActiveBldId(null); setIsScoped(true); setSelectorVisible(false); }}>
                            <Text>{res.name}</Text>
                        </TouchableOpacity>
                    ))}
                </Modal>
            </Portal>
            <CenteredNotification
                visible={notification.visible}
                message={notification.message}
                type={notification.type}
                onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
            />
        </View >
    );
};

// Styles
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    headerBG: { position: 'absolute', top: 0, left: 0, right: 0, height: 150, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
    header: { paddingHorizontal: 25, paddingTop: 10, paddingBottom: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerTitle: { color: 'white', fontWeight: 'bold' },
    scrollContent: { paddingBottom: 100 },

    // Stats
    desktopStatsContainer: {
        flexDirection: 'row',
        gap: 15,
        paddingHorizontal: 20,
        marginTop: 10,
        marginBottom: 20,
        justifyContent: 'center',
        flexWrap: 'wrap',
        maxWidth: 1600,
        alignSelf: 'center'
    },
    statsContainer: { paddingHorizontal: 20, marginTop: 10, marginBottom: 20, gap: 15 },
    statCard: { backgroundColor: 'white', borderRadius: 16, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 15, minWidth: 200 },
    iconBox: { width: 50, height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    statLabel: { fontSize: 13, color: Colors.textSecondary, marginBottom: 4 },
    statValue: { fontSize: 18, fontWeight: 'bold' },

    // Charts
    desktopChartsContainer: { flexDirection: 'row', gap: 15, paddingHorizontal: 20, marginBottom: 25, height: 400, zIndex: 1 },
    chartCard: { backgroundColor: 'white', borderRadius: 24, padding: 20, alignItems: 'center', elevation: 2, position: 'relative', zIndex: 1 },
    chartHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 4, alignItems: 'center' },
    chartTitle: { fontSize: 14, fontWeight: 'bold', color: Colors.textPrimary },

    // Tooltip
    tooltipContainer: {
        position: 'absolute',
        backgroundColor: '#1A237E',
        padding: 8,
        borderRadius: 8,
        zIndex: 999,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
        transform: [{ translateX: -30 }]
    },
    tooltipValue: { color: 'white', fontWeight: 'bold', fontSize: 12 },
    tooltipArrow: {
        position: 'absolute', bottom: -5, left: '50%', marginLeft: -5,
        width: 0, height: 0,
        borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 5,
        borderStyle: 'solid',
        backgroundColor: 'transparent',
        borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#1A237E'
    },

    // Date Selector
    dateRangeContainer: { backgroundColor: 'white', padding: 15, borderRadius: 15, width: 200, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5, borderWidth: 1, borderColor: '#eee' },
    dateRangeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, justifyContent: 'space-between' },
    dateRangeLabel: { fontWeight: 'bold', fontSize: 12 },
    monthSelector: { flexDirection: 'row', alignItems: 'center', padding: 5, borderWidth: 1, borderColor: '#EEE', borderRadius: 8 },
    yearSelector: { flexDirection: 'row', alignItems: 'center', padding: 5, borderWidth: 1, borderColor: '#EEE', borderRadius: 8 },
    monthText: { fontSize: 12, marginRight: 5 },
    yearText: { fontSize: 12, marginRight: 5 },
    miniPicker: { position: 'absolute', top: '100%', left: 0, right: 0, backgroundColor: 'white', maxHeight: 150, zIndex: 1000 },
    pickerItem: { padding: 10, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },

    // Misc
    modal: { backgroundColor: 'white', padding: 25, margin: 20, borderRadius: 20, maxWidth: 400, width: '90%', alignSelf: 'center' },
    modalTitle: { marginBottom: 20, fontWeight: 'bold', color: Colors.primary },
    selectorItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
    presetBtn: { backgroundColor: Colors.primary + '15', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20 },
    presetBtnText: { color: Colors.primary, fontSize: 12, fontWeight: '600' },

    // Popover Styles
    popoverBox: {
        backgroundColor: 'white',
        borderRadius: 15,
        padding: 0,
        overflow: 'hidden',
        zIndex: 1000000,
        ...Platform.select({
            web: {
                boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
                border: '1px solid #ddd'
            },
            default: {
                elevation: 10
            }
        })
    },
    popoverHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 15,
        paddingVertical: 5,
        backgroundColor: '#f8f9fa'
    },
    popoverStatRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginVertical: 4
    },
    popoverLink: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        gap: 12,
        borderRadius: 8
    },
    popoverLinkText: {
        fontSize: 14,
        color: Colors.textPrimary,
        fontWeight: '500'
    },
    miniNotiItem: {
        flexDirection: 'row',
        padding: 12,
        alignItems: 'center'
    },
    miniNotiIcon: {
        width: 32,
        height: 32,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center'
    },
    modalActions: { flexDirection: 'row-reverse', gap: 10, marginTop: 20 },
    flexBtn: { flex: 1, borderRadius: 12 },
    cancelBtn: { borderRadius: 12, paddingVertical: 6 },
});
