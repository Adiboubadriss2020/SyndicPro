import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { ScrollView, View, StyleSheet, Dimensions, TouchableOpacity, RefreshControl, Pressable, Platform, Switch, Image } from 'react-native';
import { Text, Card, Avatar, Button, Surface, ActivityIndicator, IconButton, Divider, TextInput, Portal, Badge, Modal, Searchbar } from 'react-native-paper';
import Animated, { useAnimatedStyle, withRepeat, withSequence, withTiming, withDelay, useSharedValue, runOnJS, FadeInDown, FadeOutUp } from 'react-native-reanimated';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { useData } from '../../context/DataContext';
import { MetricCard } from '../../components/MetricCard';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DashboardPieChart from '../../components/charts/DashboardPieChart';
import { LinearGradient } from 'expo-linear-gradient';
import i18n from '../../i18n';
import { useNotifications } from '../../hooks/useNotifications';
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';
import { navigationRef } from '../../navigation/RootNavigator';
import { CommonActions } from '@react-navigation/native';
import { ExportService } from '../../services/ExportService';
import { CountUpText } from '../../components/CountUpText';
import { InteractiveCard } from '../../components/InteractiveCard';
import { useAuth } from '../../context/AuthContext';
import { CenteredNotification } from '../../components/CenteredNotification';
import { useGuide } from '../../context/GuideContext';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';

const { width: defaultWidth } = Dimensions.get('window');

export const DashboardScreen = () => {
    const navigation = useNavigation<any>();
    const { user } = useAuth();
    const { showGuide, checkFirstTime } = useGuide();
    const {
        financials,
        services,
        residences,
        buildings,
        apartments,
        payments,
        charges,
        goal,
        updateGoal,
        includeRent,
        lastNotificationSeenAt,
        markNotificationsAsSeen,
        initialCapital,
        updateInitialCapital
    } = useData();

    const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });

    // Responsive Logic
    const { width, isMobile, isTablet } = useResponsive();
    const screenWidth = width;
    const shouldUseWebLayout = width >= 1100;

    const [languageVersion, setLanguageVersion] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const [showNotifBox, setShowNotifBox] = useState(false);
    const [showAdminBox, setShowAdminBox] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    useEffect(() => {
        checkFirstTime();
    }, []);

    useEffect(() => {
        if (searchQuery.trim().length > 1) {
            setIsSearching(true);
            const query = searchQuery.toLowerCase();
            const results: any[] = [];

            // Search Apartments
            apartments.forEach(apt => {
                if (apt.unitNumber.toLowerCase().includes(query) || (apt.tenantName && apt.tenantName.toLowerCase().includes(query))) {
                    results.push({ ...apt, type: 'apartment', title: `Appt ${apt.unitNumber}`, subtitle: apt.tenantName || 'Sans résident', icon: 'home-variant' });
                }
            });

            // Search Buildings
            buildings.forEach(bld => {
                if (bld.name.toLowerCase().includes(query)) {
                    results.push({ ...bld, type: 'building', title: bld.name, subtitle: 'Immeuble', icon: 'office-building', image: bld.image });
                }
            });

            // Search Residences
            residences.forEach(res => {
                if (res.name.toLowerCase().includes(query)) {
                    results.push({ ...res, type: 'residence', title: res.name, subtitle: 'Résidence', icon: 'home-group', image: res.image });
                }
            });

            setSearchResults(results.slice(0, 10));
        } else {
            setIsSearching(false);
            setSearchResults([]);
        }
    }, [searchQuery, apartments, buildings, residences]);

    const [visibleNotifCount, setVisibleNotifCount] = useState(6);
    const [loadingMoreNotifs, setLoadingMoreNotifs] = useState(false);
    const { logout } = useAuth();
    const pulseAnim = useSharedValue(1);
    const latePulseAnim = useSharedValue(1);

    useEffect(() => {
        if (goal.amount === 0) {
            pulseAnim.value = withRepeat(
                withSequence(
                    withTiming(1.2, { duration: 1000 }),
                    withTiming(1, { duration: 1000 })
                ),
                -1
            );
        } else {
            pulseAnim.value = 1;
        }
    }, [goal.amount]);

    useEffect(() => {
        if (financials.latePaymentsCount > 0) {
            latePulseAnim.value = withRepeat(
                withSequence(
                    withTiming(1.1, { duration: 800 }),
                    withTiming(1, { duration: 800 })
                ),
                -1
            );
        } else {
            latePulseAnim.value = 1;
        }
    }, [financials.latePaymentsCount]);

    const animatedIconStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseAnim.value }],
    }));

    const lateAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: latePulseAnim.value }],
    }));

    // Goal editing state
    const [isEditingGoal, setIsEditingGoal] = useState(false);
    const [goalAmount, setGoalAmount] = useState(goal.amount.toString());
    const [isEditingCapital, setIsEditingCapital] = useState(false);
    const [capitalValue, setCapitalValue] = useState(initialCapital.toString());
    const [hasShownGoalSuccess, setHasShownGoalSuccess] = useState(false);
    const [isGoalSuccessModalVisible, setIsGoalSuccessModalVisible] = useState(false);

    // Update local state when context changes
    useEffect(() => {
        setCapitalValue(initialCapital.toString());
    }, [initialCapital]);

    const handleUpdateCapital = () => {
        const value = parseFloat(capitalValue) || 0;
        updateInitialCapital(value);
        setIsEditingCapital(false);
    };
    const [isBulkModalVisible, setIsBulkModalVisible] = useState(false);
    const [bulkScope, setBulkScope] = useState<'all' | 'residence' | 'building' | 'search'>('all');
    const [selectedBulkAptIds, setSelectedBulkAptIds] = useState<string[]>([]);
    const [bulkTargetId, setBulkTargetId] = useState<string>('');
    const [bulkSearchQuery, setBulkSearchQuery] = useState('');
    const [confirmBulkVisible, setConfirmBulkVisible] = useState(false);
    const { bulkMarkPaymentsByScope, bulkMarkPaymentsByIds } = useData();



    // Widget Info Modal State
    const [selectedWidget, setSelectedWidget] = useState<{ title: string; description: string; icon: string; color: string; route?: string } | null>(null);
    const [infoModalVisible, setInfoModalVisible] = useState(false);
    const scaleAnim = useSharedValue(0.8);
    const opacityAnim = useSharedValue(0);

    const showWidgetInfo = (title: string, description: string, icon: string, color: string, route?: string) => {
        setSelectedWidget({ title, description, icon, color, route });
        setInfoModalVisible(true);
        scaleAnim.value = withSequence(withTiming(1.05, { duration: 200 }), withTiming(1, { duration: 150 }));
        opacityAnim.value = withTiming(1, { duration: 300 });
    };

    const hideWidgetInfo = () => {
        scaleAnim.value = withTiming(0.8, { duration: 200 });
        opacityAnim.value = withTiming(0, { duration: 200 }, () => {
            runOnJS(setInfoModalVisible)(false);
            runOnJS(setSelectedWidget)(null);
        });
    };

    const animatedModalStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scaleAnim.value }],
        opacity: opacityAnim.value
    }));

    useFocusEffect(
        useCallback(() => {
            setRefreshing(true);
            const timer = setTimeout(() => setRefreshing(false), 500);
            return () => clearTimeout(timer);
        }, [])
    );

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour >= 18 || hour < 5) return "Bonsoir";
        return "Bonjour";
    };

    const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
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

    const handleDownload = async () => {
        showNotification(i18n.t('dashboard.generatingOverviewReport'));

        try {
            const reportData = [
                { category: i18n.t('financial.revenue'), amount: financials.totalRevenue, status: i18n.t('financial.paid') },
                { category: i18n.t('financial.expenses'), amount: financials.totalExpenses, status: i18n.t('financial.expenses') },
                { category: i18n.t('financial.netProfit'), amount: financials.netProfit, status: financials.netProfit >= 0 ? "Positif" : "Négatif" }
            ];

            const columns = ['category', 'amount', 'status'];
            await ExportService.exportToPDF(
                `${i18n.t('dashboard.overview')} - ${new Date().toLocaleDateString()}`,
                reportData,
                columns
            );

            showNotification(i18n.t('dashboard.portfolioReportDownloaded'));
        } catch (error) {
            console.error("PDF Export failed:", error);
            showNotification("Erreur lors de la génération du PDF", 'error');
        }
    };

    const filteredAptsForBulk = useMemo(() => {
        if (bulkScope === 'all') return apartments;
        if (bulkScope === 'residence' && bulkTargetId) {
            const resBlds = buildings.filter(b => b.residenceId === bulkTargetId).map(b => b.id);
            return apartments.filter(a => resBlds.includes(a.buildingId));
        }
        if (bulkScope === 'building' && bulkTargetId) {
            return apartments.filter(a => a.buildingId === bulkTargetId);
        }
        if (bulkScope === 'search') {
            return apartments.filter(a => selectedBulkAptIds.includes(a.id));
        }
        return apartments;
    }, [bulkScope, bulkTargetId, selectedBulkAptIds, apartments, buildings]);

    const bulkSearchResults = useMemo(() => {
        if (bulkSearchQuery.trim().length === 0) return [];
        const q = bulkSearchQuery.toLowerCase();
        return apartments.filter(a => 
            a.unitNumber.toLowerCase().includes(q) || 
            (a.tenantName && a.tenantName.toLowerCase().includes(q))
        ).slice(0, 10);
    }, [bulkSearchQuery, apartments]);

    const toggleBulkAptSelection = (id: string) => {
        setSelectedBulkAptIds(prev => 
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const handleGenerateBulkReceipts = async () => {
        if (filteredAptsForBulk.length === 0) {
            showNotification("Veuillez sélectionner au moins un appartement", 'error');
            return;
        }
        setIsBulkModalVisible(false);
        setConfirmBulkVisible(true);
    };

    const confirmGenerateBulkReceipts = async () => {
        showNotification(i18n.t('dashboard.generatingOverviewReport'));
        setConfirmBulkVisible(false);

        try {
            const currentMonthYear = `${new Date().toLocaleString('fr-FR', { month: 'long' })} ${new Date().getFullYear()}`;

            // 1. Mark as paid
            const targetAptIds = filteredAptsForBulk.map(a => a.id);
            await bulkMarkPaymentsByIds(targetAptIds, currentMonthYear);

            // 2. Filter payments for receipts
            const invoices = filteredAptsForBulk.map(apt => {
                const p = payments.find(pay => pay.apartmentId === apt.id && pay.period === currentMonthYear);
                const bld = buildings.find(b => b.id === apt.buildingId);
                const res = residences.find(r => r.id === bld?.residenceId);

                return {
                    tenantName: apt.tenantName || i18n.t('apartments.vacantUnit'),
                    unitNumber: apt.unitNumber,
                    amount: p ? p.amount : (apt.monthlyFee || 0),
                    period: currentMonthYear,
                    residenceName: res?.name,
                    buildingName: bld?.name,
                    syndicAmount: apt.hasSplitFees ? apt.syndicFees : undefined,
                    rentAmount: apt.hasSplitFees ? apt.rentFees : undefined,
                    isPaid: true
                };
            }).filter(inv => inv.amount > 0) as any;

            if (invoices.length === 0) {
                showNotification("Aucun reçu à générer pour cette sélection", 'error');
                return;
            }

            await ExportService.generateBulkFactors(invoices);
            showNotification(i18n.t('dataManagement.bulkModalSuccess'));
        } catch (error) {
            console.error("Bulk Receipt generation failed:", error);
            showNotification("Erreur lors de la génération des reçus", 'error');
        }
    };


    const { notifications } = useNotifications();
    const unreadNotificationsCount = useMemo(() => {
        return notifications.filter(n => new Date(n.timestamp) > new Date(lastNotificationSeenAt)).length;
    }, [notifications, lastNotificationSeenAt]);

    const dashboardNotifications = useMemo(() => notifications.slice(0, 4), [notifications]);
    const popoverNotifications = useMemo(() => notifications.slice(0, visibleNotifCount), [notifications, visibleNotifCount]);

    const chartWidth = isMobile ? screenWidth - 100 : Math.min(screenWidth * 0.35, 450);

    // Goal Calculation Logic
    const goalMetrics = useMemo(() => {
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth();

        const filteredPayments = payments.filter(p => {
            if (p.status !== 'Paid') return false;
            const pDate = new Date(p.date);
            if (goal.period === 'monthly') {
                return pDate.getFullYear() === currentYear && pDate.getMonth() === currentMonth;
            }
            return pDate.getFullYear() === currentYear;
        });

        const filteredCharges = charges.filter(c => {
            const cDate = new Date(c.date);
            if (goal.period === 'monthly') {
                return cDate.getFullYear() === currentYear && cDate.getMonth() === currentMonth;
            }
            return cDate.getFullYear() === currentYear;
        });

        const actualRevenue = filteredPayments.reduce((sum, p) => {
            let amount = p.amount;
            if (!includeRent) {
                const apt = apartments.find(a => a.id === p.apartmentId);
                if (apt?.hasSplitFees) {
                    const maxSyndic = p.type === 'Yearly' ? (apt.syndicFees * 12) : apt.syndicFees;
                    amount = Math.min(amount, maxSyndic);
                }
            }
            return sum + amount;
        }, 0);
        const actualExpenses = filteredCharges.reduce((sum, c) => sum + c.amount, 0);
        const actualValue = goal.type === 'revenue' ? actualRevenue : (actualRevenue - actualExpenses);

        const percentage = goal.amount > 0 ? Math.round((actualValue / goal.amount) * 100) : 0;
        const progress = goal.amount > 0 ? Math.max(0, Math.min(actualValue / goal.amount, 1.2)) : 0;

        return { actualValue, progress, percentage };
    }, [payments, charges, goal, includeRent, apartments]);

    // Monitor Goal Success
    useEffect(() => {
        if (goalMetrics.percentage >= 100 && goal.amount > 0 && !hasShownGoalSuccess) {
            setIsGoalSuccessModalVisible(true);
            setHasShownGoalSuccess(true);
        } else if (goalMetrics.percentage < 100) {
            setHasShownGoalSuccess(false);
        }
    }, [goalMetrics.percentage, goal.amount, hasShownGoalSuccess]);

    const handleNavigate = (routeName: string, params?: any) => {
        console.log(`Dashboard navigating to: ${routeName}`);
        navigation.navigate(routeName, params);
    };


    return (
        <View style={styles.container}>
            <LinearGradient
                colors={Colors.gradients.primary as [string, string, ...string[]]}
                style={[styles.headerBackground, !isMobile && { height: 120 }]}
            />

            <SafeAreaView style={{ flex: 1, zIndex: 1000 }}>
                {!isMobile && <View style={{ height: 20 }} />}
                <View style={[styles.header, { zIndex: 10000, position: 'relative' }, !isMobile && { paddingHorizontal: 40, marginBottom: 10 }]}>
                    <View>
                        <Text variant="headlineSmall" style={styles.greeting}>
                            {getGreeting()}, {user?.displayName?.split(' ')[0] || i18n.t('common.syndic')}
                        </Text>
                        <Text variant="bodyMedium" style={styles.subtitle}>{i18n.t('dashboard.overview')}</Text>
                    </View>

                    {!isMobile && (
                        <View style={styles.headerRightCompact}>
                            <Searchbar
                                placeholder={i18n.t('common.searchPlaceholder')}
                                onChangeText={setSearchQuery}
                                value={searchQuery}
                                style={styles.headerSearch}
                                inputStyle={{ fontSize: 13, minHeight: 0, color: 'white' }}
                                iconColor="white"
                                placeholderTextColor="rgba(255,255,255,0.6)"
                                clearIcon={() => <MaterialCommunityIcons name="close" size={16} color="white" />}
                            />
                            {searchResults.length > 0 && (
                                <Portal>
                                    <Animated.View
                                        entering={FadeInDown.springify().damping(15)}
                                        exiting={FadeOutUp.duration(200)}
                                        style={{
                                            position: 'absolute',
                                            top: 75,
                                            left: screenWidth * 0.35,
                                            zIndex: 1000005, // High z-index to ensure it's on top
                                            width: 400
                                        }}
                                    >
                                        <Surface style={[styles.searchResultsBox, { position: 'relative', top: 0, left: 0, width: '100%' }]}>
                                            <ScrollView style={{ maxHeight: 400 }}>
                                                {searchResults.map((item, index) => (
                                                    <TouchableOpacity
                                                        key={`${item.type}-${item.id}`}
                                                        style={styles.searchResultItem}
                                                        onPress={() => {
                                                            setSearchQuery('');
                                                            if (item.type === 'apartment') {
                                                                navigation.navigate('Properties', {
                                                                    screen: 'ApartmentDetail',
                                                                    params: { apartmentId: item.id }
                                                                });
                                                            } else if (item.type === 'building') {
                                                                navigation.navigate('Properties', {
                                                                    screen: 'BuildingDetail',
                                                                    params: { buildingId: item.id }
                                                                });
                                                            } else if (item.type === 'residence') {
                                                                navigation.navigate('Properties', {
                                                                    screen: 'ResidenceDetail',
                                                                    params: { residenceId: item.id }
                                                                });
                                                            }
                                                        }}
                                                    >
                                                        <View style={[styles.notiIconBg, { backgroundColor: Colors.primary + '10', width: 32, height: 32, overflow: 'hidden' }]}>
                                                            {item.image ? (
                                                                <Image source={{ uri: item.image }} style={{ width: '100%', height: '100%' }} />
                                                            ) : (
                                                                <MaterialCommunityIcons name={item.icon} size={18} color={Colors.primary} />
                                                            )}
                                                        </View>
                                                        <View style={{ marginLeft: 12 }}>
                                                            <Text variant="labelLarge" style={{ fontWeight: 'bold' }}>{item.title}</Text>
                                                            <Text variant="bodySmall" style={{ color: Colors.textSecondary }}>{item.subtitle}</Text>
                                                        </View>
                                                    </TouchableOpacity>
                                                ))}
                                            </ScrollView>
                                        </Surface>
                                    </Animated.View>
                                </Portal>
                            )}
                            <View style={styles.headerMetricsRow}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => navigation.navigate('Properties', {
                                        screen: 'BuildingPaymentScreen',
                                        params: { filterLateOnly: true }
                                    })}
                                >
                                    <Animated.View style={[
                                        styles.headerMetricBadge,
                                        { backgroundColor: Colors.error },
                                        lateAnimatedStyle
                                    ]}>
                                        <MaterialCommunityIcons name="clock-alert" size={16} color="white" />
                                        <Text style={[styles.headerMetricText, { color: 'white' }]}>{financials.latePaymentsCount}</Text>
                                        <Text style={[styles.headerMetricLabel, { color: 'white' }]}>En retard</Text>
                                    </Animated.View>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}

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
                        <LanguageSwitcher onLanguageChange={() => setLanguageVersion(v => v + 1)} />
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
                                    if (!showNotifBox) {
                                        markNotificationsAsSeen();
                                    }
                                    setShowNotifBox(!showNotifBox);
                                    setShowAdminBox(false);
                                }}
                            />
                            {unreadNotificationsCount > 0 && (
                                <Badge
                                    size={16}
                                    style={{ position: 'absolute', top: 8, right: 8, backgroundColor: Colors.error }}
                                >
                                    {unreadNotificationsCount}
                                </Badge>
                            )}
                            {showNotifBox && (
                                <Portal>
                                    <Surface style={[styles.popoverBox, { position: 'absolute', top: 70, right: isMobile ? 20 : 80 }]} elevation={5}>
                                        <View style={[styles.popoverHeader, { backgroundColor: Colors.primary + '05' }]}>
                                            <Text variant="titleMedium" style={{ fontWeight: 'bold', color: Colors.primary }}>{i18n.t('dashboard.notificationsAndFeed')}</Text>
                                            <IconButton icon="close" size={20} onPress={() => setShowNotifBox(false)} />
                                        </View>
                                        <Divider />
                                        <View style={{ maxHeight: 350 }}>
                                            {popoverNotifications.length > 0 ? (
                                                <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
                                                    {popoverNotifications.map((item, index) => (
                                                        <TouchableOpacity
                                                            key={item.id}
                                                            style={[styles.miniNotiItem, index !== popoverNotifications.length - 1 && { borderBottomWidth: 1, borderBottomColor: '#f0f0f0' }]}
                                                            onPress={() => {
                                                                setShowNotifBox(false);
                                                                if (item.type === 'expense') {
                                                                    handleNavigate('Expenses', { searchText: item.subtitle });
                                                                } else if (item.apartmentId) {
                                                                    navigation.navigate('Properties', {
                                                                        screen: 'ApartmentDetail',
                                                                        params: { apartmentId: item.apartmentId }
                                                                    });
                                                                } else {
                                                                    handleNavigate('Financial');
                                                                }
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
                                                    ))}
                                                </ScrollView>
                                            ) : (
                                                <View style={{ padding: 20, alignItems: 'center' }}>
                                                    <Text style={{ color: Colors.textSecondary }}>{i18n.t('dashboard.noNotifications')}</Text>
                                                </View>
                                            )}
                                            {visibleNotifCount < notifications.length && (
                                                <>
                                                    <Divider />
                                                    <TouchableOpacity
                                                        style={[styles.popoverSeeMore, { justifyContent: 'center' }]}
                                                        onPress={() => {
                                                            setLoadingMoreNotifs(true);
                                                            setTimeout(() => {
                                                                setVisibleNotifCount(prev => prev + 6);
                                                                setLoadingMoreNotifs(false);
                                                            }, 500);
                                                        }}
                                                        disabled={loadingMoreNotifs}
                                                    >
                                                        {loadingMoreNotifs ? (
                                                            <ActivityIndicator size="small" color={Colors.primary} />
                                                        ) : (
                                                            <Text style={{ color: Colors.primary, fontWeight: 'bold', fontSize: 13 }}>{i18n.t('dashboard.loadMore')}</Text>
                                                        )}
                                                    </TouchableOpacity>
                                                </>
                                            )}
                                            <Divider />
                                            <TouchableOpacity
                                                style={styles.popoverSeeMore}
                                                onPress={() => {
                                                    setShowNotifBox(false);
                                                    handleNavigate('Financial');
                                                }}
                                            >
                                                <Text style={{ color: Colors.primary, fontWeight: 'bold', fontSize: 13 }}>Afficher tous les détails financiers</Text>
                                                <MaterialCommunityIcons name="chevron-right" size={18} color={Colors.primary} />
                                            </TouchableOpacity>
                                            <Divider />
                                            <TouchableOpacity
                                                style={styles.popoverSeeMore}
                                                onPress={() => {
                                                    setShowNotifBox(false);
                                                    handleNavigate('Expenses', { resetFilter: true });
                                                }}
                                            >
                                                <Text style={{ color: Colors.primary, fontWeight: 'bold', fontSize: 13 }}>Voir tous les détails des dépenses</Text>
                                                <MaterialCommunityIcons name="chevron-right" size={18} color={Colors.primary} />
                                            </TouchableOpacity>
                                            <Divider />
                                            <TouchableOpacity
                                                style={styles.popoverSeeMore}
                                                onPress={() => {
                                                    setShowNotifBox(false);
                                                    handleNavigate('Dashboard', { screen: 'NotificationHistory' });
                                                }}
                                            >
                                                <Text style={{ color: Colors.primary, fontWeight: 'bold', fontSize: 13 }}>{i18n.t('dashboard.seeAll')}</Text>
                                                <MaterialCommunityIcons name="chevron-right" size={18} color={Colors.primary} />
                                            </TouchableOpacity>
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
                                <Avatar.Icon
                                    size={40}
                                    icon="account"
                                />
                            </TouchableOpacity>
                            {showAdminBox && (
                                <Portal>
                                    <Surface style={[styles.popoverBox, { position: 'absolute', top: 70, right: isMobile ? 20 : 40, width: 220 }]} elevation={5}>
                                        <View style={styles.popoverHeader}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                                <Avatar.Icon size={30} icon="account" />
                                                <Text variant="bodyMedium" style={{ fontWeight: 'bold' }}>{i18n.t('common.admin')}</Text>
                                            </View>
                                            <IconButton icon="close" size={18} onPress={() => setShowAdminBox(false)} />
                                        </View>
                                        <Divider />
                                        <View style={{ padding: 5 }}>
                                            <TouchableOpacity style={styles.popoverLink} onPress={() => { setShowAdminBox(false); handleNavigate('Profile'); }}>
                                                <MaterialCommunityIcons name="account-outline" size={20} color={Colors.textPrimary} />
                                                <Text style={styles.popoverLinkText}>Mon Profil</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity style={styles.popoverLink} onPress={() => { setShowAdminBox(false); handleNavigate('Settings'); }}>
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

                <ResponsiveLayout
                    contentContainerStyle={[
                        styles.scrollContent,
                        !isMobile && {
                            paddingHorizontal: 40,
                            maxWidth: 1600,
                            alignSelf: 'center',
                            width: '100%'
                        }
                    ]}
                >
                    {/* NEW: Two-column container for PC/Web */}
                    <View style={shouldUseWebLayout ? styles.webLayoutContainer : null}>
                        {/* Left Column: Metrics and Management */}
                        <View style={shouldUseWebLayout ? styles.webLeftColumn : null}>
                            {/* Key Metrics */}
                            <View style={[styles.metricsContainer, !isMobile && { marginTop: 0, paddingHorizontal: 0 }]}>
                                <Surface
                                    style={[
                                        styles.summaryCard,
                                        !isMobile && {
                                            borderRadius: 24,
                                            padding: 24,
                                            backgroundColor: 'white',
                                            borderColor: '#EDF2F7',
                                            borderWidth: 1.2,
                                            elevation: 3,
                                            shadowColor: '#000',
                                            shadowOffset: { width: 0, height: 6 },
                                            shadowOpacity: 0.04,
                                            shadowRadius: 15,
                                        },
                                        isMobile && { elevation: 3, borderRadius: 20 }
                                    ]}
                                    elevation={!isMobile ? 0 : 3}
                                >
                                    <View style={styles.summaryHeader}>
                                        <View>
                                            <Text style={[styles.summaryTitle, !isMobile && { fontSize: 20 }]}>{i18n.t('dashboard.revenuePerformance')}</Text>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                                                <MaterialCommunityIcons name="circle" size={8} color={Colors.success} />
                                                <Text variant="bodySmall" style={{ color: Colors.textSecondary, marginLeft: 6 }}>Temps réel</Text>
                                            </View>
                                        </View>
                                        {!isMobile && (
                                            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                                                <TouchableOpacity
                                                    onPress={() => showWidgetInfo("Taux d'occupation", "Pourcentage d'unités occupées sur l'ensemble du parc immobilier.", "account-group-outline", "#10B981", 'Properties')}
                                                    style={{ marginRight: 2 }}
                                                >
                                                    <View style={{
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        backgroundColor: '#10B98110',
                                                        paddingHorizontal: 10,
                                                        paddingVertical: 8,
                                                        borderRadius: 12,
                                                        gap: 6,
                                                        borderWidth: 1,
                                                        borderColor: '#10B98120'
                                                    }}>
                                                        <MaterialCommunityIcons name="account-group" size={18} color="#10B981" />
                                                        <View>
                                                            <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#10B981', lineHeight: 14 }}>{financials.globalOccupancyRate}%</Text>
                                                            <Text style={{ fontSize: 8, color: Colors.textSecondary, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }}>Occup.</Text>
                                                        </View>
                                                    </View>
                                                </TouchableOpacity>

                                                <TouchableOpacity onPress={() => setIsBulkModalVisible(true)}>
                                                    <View style={{
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        backgroundColor: Colors.success + '15',
                                                        paddingHorizontal: 12,
                                                        paddingVertical: 8,
                                                        borderRadius: 12,
                                                        gap: 6,
                                                        borderWidth: 1,
                                                        borderColor: Colors.success + '30'
                                                    }}>
                                                        <MaterialCommunityIcons name="file-document-multiple-outline" size={18} color={Colors.success} />
                                                        <Text style={{ fontSize: 13, fontWeight: 'bold', color: Colors.success }}>Generer recus</Text>
                                                    </View>
                                                </TouchableOpacity>
                                            </View>
                                        )}
                                    </View>

                                    <View style={[styles.summaryStats, !isMobile && { gap: 30 }]}>
                                        {/* Revenue Item */}
                                        <TouchableOpacity
                                            activeOpacity={0.7}
                                            onPress={() => showWidgetInfo(i18n.t('financial.revenue'), "Recettes totales collectées (Frais de syndic + Loyer).", "safe", Colors.primary, 'Financial')}
                                            style={[styles.statItem, !isMobile && styles.webStatItem]}
                                        >
                                            {!isMobile ? (
                                                <View style={[styles.statIconBox, { backgroundColor: Colors.primary + '10' }]}>
                                                    <MaterialCommunityIcons name="safe" size={30} color={Colors.primary} />
                                                </View>
                                            ) : (
                                                <MaterialCommunityIcons name="arrow-up-circle" size={20} color={Colors.primary} style={{ marginBottom: 5 }} />
                                            )}
                                            <View style={!isMobile ? { marginLeft: 15 } : { alignItems: 'center' }}>
                                                <Text style={[styles.statLabel, !isMobile && { fontSize: 13 }]} numberOfLines={1}>{i18n.t('financial.revenue')}</Text>
                                                <CountUpText
                                                    value={financials.totalRevenue}
                                                    prefix="+"
                                                    suffix=" MAD"
                                                    style={[styles.statValue, { color: Colors.primary, fontSize: isMobile ? 14 : 22, textAlign: isMobile ? 'center' : 'left' }]}
                                                />
                                            </View>
                                        </TouchableOpacity>

                                        {isMobile ? <View style={styles.dividerVertical} /> : <View style={styles.webDividerVertical} />}

                                        {/* Expenses Item */}
                                        <TouchableOpacity
                                            activeOpacity={0.7}
                                            onPress={() => showWidgetInfo(i18n.t('financial.expenses'), "Total des dépenses opérationnelles enregistrées.", "credit-card-outline", Colors.error, 'Expenses')}
                                            style={[styles.statItem, !isMobile && styles.webStatItem]}
                                        >
                                            {!isMobile ? (
                                                <View style={[styles.statIconBox, { backgroundColor: Colors.error + '10' }]}>
                                                    <MaterialCommunityIcons name="credit-card-outline" size={30} color={Colors.error} />
                                                </View>
                                            ) : (
                                                <MaterialCommunityIcons name="arrow-down-circle" size={20} color={Colors.error} style={{ marginBottom: 5 }} />
                                            )}
                                            <View style={!isMobile ? { marginLeft: 15 } : { alignItems: 'center' }}>
                                                <Text style={[styles.statLabel, !isMobile && { fontSize: 13 }]} numberOfLines={1}>{i18n.t('financial.expenses')}</Text>
                                                <CountUpText
                                                    value={financials.totalExpenses}
                                                    prefix="-"
                                                    suffix=" MAD"
                                                    style={[styles.statValue, { color: Colors.error, fontSize: isMobile ? 14 : 22, textAlign: isMobile ? 'center' : 'left' }]}
                                                />
                                            </View>
                                        </TouchableOpacity>

                                        {isMobile ? <View style={styles.dividerVertical} /> : <View style={styles.webDividerVertical} />}

                                        {/* Net Profit Item */}
                                        <TouchableOpacity
                                            activeOpacity={0.7}
                                            onPress={() => showWidgetInfo(i18n.t('financial.netProfit'), "Solde net (Total Recettes - Total Dépenses).", "bank-outline", Colors.success, 'Financial')}
                                            style={[styles.statItem, !isMobile && styles.webStatItem]}
                                        >
                                            {!isMobile ? (
                                                <View style={[styles.statIconBox, { backgroundColor: Colors.success + '10' }]}>
                                                    <MaterialCommunityIcons name="bank-outline" size={30} color={Colors.success} />
                                                </View>
                                            ) : (
                                                <MaterialCommunityIcons name="check-decagram" size={20} color={Colors.success} style={{ marginBottom: 5 }} />
                                            )}
                                            <View style={!isMobile ? { marginLeft: 15 } : { alignItems: 'center' }}>
                                                <Text style={[styles.statLabel, !isMobile && { fontSize: 13 }]} numberOfLines={1}>{i18n.t('financial.netProfit')}</Text>
                                                <CountUpText
                                                    value={financials.netProfit}
                                                    suffix=" MAD"
                                                    style={[styles.statValue, { color: financials.netProfit >= 0 ? Colors.success : Colors.error, fontSize: isMobile ? 14 : 22, textAlign: isMobile ? 'center' : 'left' }]}
                                                />
                                            </View>
                                        </TouchableOpacity>
                                    </View>
                                </Surface>
                            </View>

                            {/* Capital Initial Widget */}
                            <View style={[styles.section, !isMobile && { paddingHorizontal: 0, marginTop: 10 }]}>
                                <InteractiveCard
                                    onPress={() => setIsEditingCapital(true)}
                                    style={[styles.capitalCard, isMobile && { padding: 12 }]}
                                    elevation={2}
                                    glowColor={Colors.secondary}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                            <View style={[styles.goalIconBg, { backgroundColor: Colors.secondary + '15', width: isMobile ? 36 : 48, height: isMobile ? 36 : 48 }]}>
                                                <MaterialCommunityIcons name="wallet-outline" size={isMobile ? 20 : 24} color={Colors.secondary} />
                                            </View>
                                            <View style={{ marginLeft: 12 }}>
                                                <Text variant={isMobile ? "bodySmall" : "titleMedium"} style={{ fontWeight: 'bold' }}>{i18n.t('financial.initialCapital')}</Text>
                                                <Text variant="bodySmall" style={{ color: Colors.textSecondary, fontSize: isMobile ? 10 : 12 }}>{i18n.t('financial.startingBalance')}</Text>
                                            </View>
                                        </View>
                                        <View style={{ alignItems: 'flex-end' }}>
                                            <Text variant={isMobile ? "titleSmall" : "titleLarge"} style={{ fontWeight: 'bold', color: Colors.secondary }}>
                                                {initialCapital.toLocaleString()} MAD
                                            </Text>
                                            <TouchableOpacity onPress={() => setIsEditingCapital(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                                                <Text style={{ fontSize: 10, color: Colors.textSecondary }}>Modifier</Text>
                                                <MaterialCommunityIcons name="pencil" size={12} color={Colors.textSecondary} />
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </InteractiveCard>
                            </View>


                            {/* Goal Progress Section & Occupancy */}
                            <View style={[styles.section, !isMobile && { paddingHorizontal: 0 }]}>
                                <View style={{ flexDirection: 'column' }}>

                                    {/* Goal Widget */}
                                    <InteractiveCard
                                        onPress={() => showWidgetInfo("Objectif Financier", "Statut de progression vers votre objectif financier (Mensuel/Annuel).", "target", "#C5A059", 'Settings')}
                                        style={[styles.goalCard, { flex: 1 }, isMobile && { padding: 12 }]}
                                        elevation={3}
                                        glowColor={goalMetrics.actualValue < 0 ? Colors.error : "#C5A059"}
                                    >
                                        <View style={styles.goalHeader}>
                                            <View style={styles.goalTitleRow}>
                                                <View style={[styles.goalIconBg, { backgroundColor: (goalMetrics.actualValue < 0 ? Colors.error : "#C5A059") + '15' }, isMobile && { width: 36, height: 36, borderRadius: 10 }]}>
                                                    <MaterialCommunityIcons
                                                        name={goalMetrics.actualValue < 0 ? "trending-down" : "target"}
                                                        size={isMobile ? 18 : 24}
                                                        color={goalMetrics.actualValue < 0 ? Colors.error : "#C5A059"}
                                                    />
                                                </View>
                                                <View>
                                                    <Text variant={isMobile ? "bodySmall" : "titleMedium"} style={{ fontWeight: 'bold', fontSize: isMobile ? 11 : undefined }} numberOfLines={1}>
                                                        Objectif {goal.period === 'monthly' ? 'Mens.' : 'Ann.'}
                                                    </Text>
                                                    <Text variant="bodySmall" style={{ color: Colors.textSecondary, fontSize: isMobile ? 8 : 10 }}>
                                                        {goal.type === 'revenue' ? 'Recettes' : 'Bénéfice'}
                                                    </Text>
                                                </View>
                                            </View>
                                            <View style={styles.goalValueRow}>
                                                <TouchableOpacity onPress={() => setIsEditingGoal(true)}>
                                                    <Animated.View style={[goal.amount === 0 ? animatedIconStyle : null, { marginRight: 10 }]}>
                                                        <MaterialCommunityIcons
                                                            name={goal.amount === 0 ? "plus-circle" : "cog"}
                                                            size={24}
                                                            color={goal.amount === 0 ? "#FFD700" : Colors.textSecondary}
                                                        />
                                                    </Animated.View>
                                                </TouchableOpacity>
                                                <Text variant={isMobile ? "titleMedium" : "titleLarge"} style={{ fontWeight: 'bold', fontSize: isMobile ? 18 : undefined, color: goalMetrics.actualValue < 0 ? Colors.error : "#C5A059" }}>
                                                    {goal.amount > 0 ? `${goalMetrics.percentage}%` : "--%"}
                                                </Text>
                                            </View>
                                        </View>

                                        <View style={styles.progressSection}>
                                            {goal.amount > 0 ? (
                                                <>
                                                    <View style={styles.progressBarBg}>
                                                        <LinearGradient
                                                            colors={goalMetrics.actualValue < 0 ? [Colors.error, '#ff4d4d'] : ['#D4AF37', '#C5A059']}
                                                            start={{ x: 0, y: 0 }}
                                                            end={{ x: 1, y: 0 }}
                                                            style={[styles.progressBarFill, { width: `${Math.min(goalMetrics.progress * 100, 100)}%` }]}
                                                        />
                                                    </View>
                                                    <View style={styles.goalFooter}>
                                                        <Text variant="bodySmall" style={[styles.goalStatus, { fontSize: isMobile ? 10 : 12 }, goalMetrics.actualValue < 0 && { color: Colors.error }]}>
                                                            {goalMetrics.actualValue.toLocaleString()} / {goal.amount.toLocaleString()} MAD
                                                        </Text>
                                                        <Text variant="bodySmall" style={[
                                                            styles.goalLabel,
                                                            { fontSize: isMobile ? 9 : 11 },
                                                            { color: goalMetrics.actualValue < 0 ? Colors.error : (goalMetrics.percentage >= 100 ? Colors.success : Colors.textSecondary) }
                                                        ]}>
                                                            {goalMetrics.actualValue < 0 ? "Déficit ⚠️" : (goalMetrics.percentage >= 100 ? "Atteint ! 🎉" : "En cours...")}
                                                        </Text>
                                                    </View>
                                                </>
                                            ) : (
                                                <View style={styles.emptyGoalBox}>
                                                    <Text variant="bodyMedium" style={styles.emptyGoalText}>
                                                        Aucun objectif défini. Cliquez pour configurer.
                                                    </Text>
                                                </View>
                                            )}
                                        </View>
                                    </InteractiveCard>
                                </View>
                            </View>

                            {/* Quick Access */}
                            <View style={[styles.section, !isMobile && { paddingHorizontal: 0 }]}>
                                <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('dashboard.propertyManagement')}</Text>
                                <View style={[styles.quickGrid, !isMobile && { gap: 20, justifyContent: 'flex-start', flexWrap: 'nowrap' }]}>
                                    <QuickAction
                                        icon="home-city"
                                        label={i18n.t('residences.title')}
                                        color={Colors.primary}
                                        count={residences.length.toString()}
                                        onPress={() => handleNavigate('Properties')}
                                        width={isMobile ? '31%' : undefined}
                                        isMobile={isMobile}
                                    />
                                    <QuickAction
                                        icon="office-building"
                                        label={i18n.t('nav.buildings')}
                                        color="#7C4DFF"
                                        count={buildings.length.toString()}
                                        onPress={() => handleNavigate('Properties', { screen: 'Buildings' })}
                                        width={isMobile ? '31%' : undefined}
                                        isMobile={isMobile}
                                    />
                                    <QuickAction
                                        icon="home-variant"
                                        label={i18n.t('nav.units')}
                                        color="#00BCD4"
                                        count={apartments.length.toString()}
                                        onPress={() => handleNavigate('Properties', { screen: 'Apartments' })}
                                        width={isMobile ? '31%' : undefined}
                                        isMobile={isMobile}
                                    />
                                </View>
                            </View>
                        </View>

                        {/* Right Column: Visual and Feed (Web Only) */}
                        {!isMobile && (
                            <View style={styles.webRightColumn}>
                                {/* Portfolio Balance Chart */}
                                <View style={[styles.section, { marginTop: 0, paddingHorizontal: 0 }]}>
                                    <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('dashboard.portfolioBalance')}</Text>
                                    <Card style={[styles.chartCard, { height: 'auto', paddingVertical: 20 }]}>
                                        <View style={{ alignItems: 'center', width: '100%' }}>
                                            <DashboardPieChart
                                                data={[
                                                    { name: i18n.t('financial.revenue'), value: financials.totalRevenue, color: Colors.primary },
                                                    { name: i18n.t('financial.expenses'), value: financials.totalExpenses, color: Colors.error },
                                                    { name: i18n.t('financial.netProfit'), value: financials.netProfit > 0 ? financials.netProfit : 0, color: Colors.success },
                                                ]}
                                                width={chartWidth}
                                                height={210}
                                            />
                                        </View>
                                    </Card>
                                </View>

                                {/* Recent Activities */}
                                <View style={[styles.section, { marginTop: 20, paddingHorizontal: 0 }]}>
                                    <View style={styles.sectionHeader}>
                                        <Text variant="titleMedium" style={styles.sectionTitle}>Notifications & Flux</Text>
                                        <TouchableOpacity onPress={() => handleNavigate('Dashboard', { screen: 'NotificationHistory' })}>
                                            <Text style={styles.seeAll}>{i18n.t('residenceDetail.seeAll')}</Text>
                                        </TouchableOpacity>
                                    </View>

                                    <View style={{ gap: 0, position: 'relative' }}>
                                        {/* Timeline Line */}
                                        <View style={styles.timelineLine} />

                                        {dashboardNotifications.map((item, index) => (
                                            <View key={item.id} style={styles.timelineItem}>
                                                <View style={styles.timelineDotContainer}>
                                                    <View style={[styles.timelineDot, { backgroundColor: item.color }]} />
                                                </View>
                                                <Surface style={[styles.activityCard, { flex: 1, marginBottom: 15, elevation: 1 }]} elevation={1}>
                                                    <View style={styles.activityContent}>
                                                        <View style={[styles.notiIconBg, { backgroundColor: item.color + '15' }]}>
                                                            <MaterialCommunityIcons name={item.icon as any} size={22} color={item.color} />
                                                        </View>
                                                        <View style={{ flex: 1, marginLeft: 15 }}>
                                                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                <Text variant="titleSmall" style={{ fontWeight: 'bold', color: '#333' }}>{item.title}</Text>
                                                                <Text style={styles.notiDate}>{getRelativeDate(item.date)}</Text>
                                                            </View>
                                                            <Text variant="bodySmall" style={{ color: Colors.textSecondary }} numberOfLines={1}>{item.subtitle}</Text>
                                                        </View>
                                                    </View>
                                                </Surface>
                                            </View>
                                        ))}
                                    </View>
                                </View>
                            </View>
                        )}
                    </View>

                    {/* Mobile Only: Chart and Activities (as they were originally) */}
                    {isMobile && (
                        <>
                            {/* Portfolio Balance Chart */}
                            <View style={[styles.section, !isMobile && { marginTop: 15 }]}>
                                <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('dashboard.portfolioBalance')}</Text>
                                <Card style={[styles.chartCard, { height: 'auto', paddingVertical: 20 }]}>
                                    <View style={{ alignItems: 'center', width: '100%' }}>
                                        <DashboardPieChart
                                            data={[
                                                { name: i18n.t('financial.revenue'), value: financials.totalRevenue, color: Colors.primary },
                                                { name: i18n.t('financial.expenses'), value: financials.totalExpenses, color: Colors.error },
                                                { name: i18n.t('financial.netProfit'), value: financials.netProfit > 0 ? financials.netProfit : 0, color: Colors.success },
                                            ]}
                                            width={chartWidth}
                                            height={isMobile ? 150 : 210}
                                        />
                                    </View>
                                </Card>
                            </View>

                            {/* Recent Activities */}
                            <View style={[styles.section, !isMobile && { marginTop: 20 }]}>
                                <View style={styles.sectionHeader}>
                                    <Text variant="titleMedium" style={styles.sectionTitle}>Notifications & Flux</Text>
                                    <TouchableOpacity onPress={() => handleNavigate('Dashboard', { screen: 'NotificationHistory' })}>
                                        <Text style={styles.seeAll}>{i18n.t('residenceDetail.seeAll')}</Text>
                                    </TouchableOpacity>
                                </View>

                                <View style={!isMobile ? { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } : null}>
                                    {dashboardNotifications.map(item => (
                                        <TouchableOpacity
                                            key={item.id}
                                            activeOpacity={0.7}
                                            style={!isMobile ? { width: '48.5%', marginBottom: 10 } : { width: '100%', marginBottom: 10 }}
                                            onPress={() => {
                                                if (item.apartmentId) {
                                                    navigation.navigate('Properties', {
                                                        screen: 'ApartmentDetail',
                                                        params: { apartmentId: item.apartmentId }
                                                    });
                                                }
                                            }}
                                        >
                                            <Surface style={styles.activityCard} elevation={1}>
                                                <View style={styles.activityContent}>
                                                    <View style={[styles.notiIconBg, { backgroundColor: item.color + '15' }]}>
                                                        <MaterialCommunityIcons name={item.icon as any} size={22} color={item.color} />
                                                    </View>
                                                    <View style={{ flex: 1, marginLeft: 15 }}>
                                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <Text variant="titleSmall" style={{ fontWeight: 'bold', color: '#333' }}>{item.title}</Text>
                                                            <Text style={styles.notiDate}>{getRelativeDate(item.date)}</Text>
                                                        </View>
                                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                                                            <Text variant="bodySmall" style={{ color: Colors.textSecondary }} numberOfLines={1}>{item.subtitle}</Text>
                                                            {item.amount && (
                                                                <Text variant="bodySmall" style={{ fontWeight: 'bold', color: item.color }}>{item.amount}</Text>
                                                            )}
                                                        </View>
                                                    </View>
                                                </View>
                                            </Surface>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        </>
                    )}
                </ResponsiveLayout>
            </SafeAreaView >

            {/* Widget Info Animated Modal */}
            <Portal>
                {
                    selectedWidget && (
                        <Modal
                            visible={infoModalVisible}
                            onDismiss={hideWidgetInfo}
                            contentContainerStyle={{ alignItems: 'center', justifyContent: 'center' }}
                        >
                            <Animated.View style={[
                                { backgroundColor: 'white', borderRadius: 24, padding: 30, width: isMobile ? '85%' : 400, alignItems: 'center', elevation: 5 },
                                animatedModalStyle
                            ]}>
                                <View style={{ marginBottom: 20, backgroundColor: selectedWidget.color + '15', padding: 20, borderRadius: 50 }}>
                                    <MaterialCommunityIcons name={selectedWidget.icon as any} size={40} color={selectedWidget.color} />
                                </View>
                                <Text variant="headlineSmall" style={{ fontWeight: 'bold', marginBottom: 10, textAlign: 'center' }}>{selectedWidget.title}</Text>
                                <Text variant="bodyMedium" style={{ textAlign: 'center', color: Colors.textSecondary, marginBottom: 25, lineHeight: 22 }}>
                                    {selectedWidget.description}
                                </Text>

                                <View style={{ width: '100%' }}>
                                    <Button mode="outlined" onPress={hideWidgetInfo} style={{ width: '100%', borderColor: Colors.border }}>Fermer</Button>
                                </View>
                            </Animated.View>
                        </Modal>
                    )
                }
            </Portal >

            {/* Bulk Receipts Modal */}
            < Portal >
                <Modal
                    visible={isBulkModalVisible}
                    onDismiss={() => setIsBulkModalVisible(false)}
                    contentContainerStyle={styles.modal}
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
                        <View style={[styles.goalIconBg, { backgroundColor: Colors.success + '15', marginRight: 15 }]}>
                            <MaterialCommunityIcons name="file-document-multiple" size={24} color={Colors.success} />
                        </View>
                        <View>
                            <Text variant="titleLarge" style={{ fontWeight: 'bold' }}>{i18n.t('dataManagement.bulkModalTitle')}</Text>
                            <Text variant="bodySmall" style={{ color: Colors.textSecondary }}>{i18n.t('dataManagement.bulkModalDescription')}</Text>
                        </View>
                    </View>

                    <Divider style={{ marginBottom: 20 }} />

                    <Text variant="labelLarge" style={{ marginBottom: 8, fontWeight: 'bold' }}>{i18n.t('dashboard.selectScope')}</Text>
                    <View style={styles.modalTabs}>
                        <TouchableOpacity
                            onPress={() => { setBulkScope('all'); setBulkTargetId(''); }}
                            style={[styles.modalTab, bulkScope === 'all' && styles.activeTab]}
                        >
                            <Text style={[styles.tabText, bulkScope === 'all' && styles.activeTabText]}>Tous les Appts</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => { setBulkScope('residence'); setBulkTargetId(''); }}
                            style={[styles.modalTab, bulkScope === 'residence' && styles.activeTab]}
                        >
                            <Text style={[styles.tabText, bulkScope === 'residence' && styles.activeTabText]}>{i18n.t('nav.residences')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => { setBulkScope('search'); setBulkTargetId(''); }}
                            style={[styles.modalTab, bulkScope === 'search' && styles.activeTab]}
                        >
                            <Text style={[styles.tabText, bulkScope === 'search' && styles.activeTabText]}>Recherche</Text>
                        </TouchableOpacity>
                    </View>

                    {bulkScope === 'search' && (
                        <View style={{ marginTop: 10 }}>
                            {/* Selected Chips */}
                            {selectedBulkAptIds.length > 0 && (
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 15 }}>
                                    {selectedBulkAptIds.map(id => {
                                        const apt = apartments.find(a => a.id === id);
                                        return (
                                            <Surface key={id} style={{ 
                                                flexDirection: 'row', 
                                                alignItems: 'center', 
                                                backgroundColor: Colors.primary + '15', 
                                                paddingHorizontal: 10, 
                                                paddingVertical: 5, 
                                                borderRadius: 20,
                                                borderWidth: 1,
                                                borderColor: Colors.primary + '30'
                                            }}>
                                                <Text style={{ fontSize: 11, color: Colors.primary, fontWeight: 'bold' }}>
                                                    {apt?.tenantName || `Appt ${apt?.unitNumber}`}
                                                </Text>
                                                <TouchableOpacity onPress={() => toggleBulkAptSelection(id)} style={{ marginLeft: 6 }}>
                                                    <MaterialCommunityIcons name="close-circle" size={14} color={Colors.primary} />
                                                </TouchableOpacity>
                                            </Surface>
                                        );
                                    })}
                                    <TouchableOpacity onPress={() => setSelectedBulkAptIds([])} style={{ alignSelf: 'center', marginLeft: 5 }}>
                                        <Text style={{ fontSize: 11, color: Colors.error, textDecorationLine: 'underline' }}>Tout effacer</Text>
                                    </TouchableOpacity>
                                </View>
                            )}

                            <Searchbar
                                placeholder="Rechercher par N° ou Nom..."
                                onChangeText={setBulkSearchQuery}
                                value={bulkSearchQuery}
                                style={{
                                    backgroundColor: '#FFFFFF',
                                    elevation: 0,
                                    borderRadius: 12,
                                    borderWidth: 1.5,
                                    borderColor: '#E2E8F0',
                                    marginBottom: 5,
                                    height: 45
                                }}
                                inputStyle={{ fontSize: 14, minHeight: 0 }}
                                placeholderTextColor="#94A3B8"
                                iconColor={Colors.primary}
                            />
                            
                            <View style={{ maxHeight: 180, marginTop: 5 }}>
                                <ScrollView showsVerticalScrollIndicator={false}>
                                    {bulkSearchResults.length > 0 ? (
                                        bulkSearchResults.map(apt => {
                                            const isSelected = selectedBulkAptIds.includes(apt.id);
                                            return (
                                                <TouchableOpacity
                                                    key={apt.id}
                                                    style={[
                                                        styles.miniNotiItem,
                                                        { 
                                                            paddingVertical: 10, 
                                                            borderRadius: 12, 
                                                            marginBottom: 4,
                                                            backgroundColor: isSelected ? Colors.primary + '08' : 'transparent',
                                                            borderWidth: 1,
                                                            borderColor: isSelected ? Colors.primary + '20' : 'transparent'
                                                        }
                                                    ]}
                                                    onPress={() => toggleBulkAptSelection(apt.id)}
                                                >
                                                    <View style={[styles.miniNotiIcon, { 
                                                        backgroundColor: isSelected ? Colors.primary : Colors.primary + '10', 
                                                        width: 32, 
                                                        height: 32 
                                                    }]}>
                                                        <MaterialCommunityIcons 
                                                            name={isSelected ? "check" : "home-outline"} 
                                                            size={16} 
                                                            color={isSelected ? "white" : Colors.primary} 
                                                        />
                                                    </View>
                                                    <View style={{ flex: 1, marginLeft: 12 }}>
                                                        <Text variant="labelLarge" style={{ 
                                                            fontWeight: '900', 
                                                            color: isSelected ? Colors.primary : Colors.textPrimary,
                                                            fontSize: 15
                                                        }}>
                                                            {apt.tenantName || `Appt ${apt.unitNumber}`}
                                                        </Text>
                                                        <Text variant="bodySmall" style={{ color: Colors.textSecondary, fontWeight: '500' }}>
                                                            {apt.tenantName ? `Appt ${apt.unitNumber}` : 'Unité Vacante'}
                                                        </Text>
                                                    </View>
                                                    {isSelected && (
                                                        <MaterialCommunityIcons name="checkbox-marked-circle" size={20} color={Colors.primary} />
                                                    )}
                                                </TouchableOpacity>
                                            );
                                        })
                                    ) : (
                                        bulkSearchQuery.length > 0 && (
                                            <View style={{ padding: 20, alignItems: 'center' }}>
                                                <MaterialCommunityIcons name="magnify-close" size={32} color="#CBD5E1" />
                                                <Text style={{ color: Colors.textSecondary, marginTop: 8, fontSize: 13 }}>
                                                    Aucun appartement trouvé
                                                </Text>
                                            </View>
                                        )
                                    )}
                                </ScrollView>
                            </View>
                        </View>
                    )}

                    {bulkScope === 'residence' && (
                        <ScrollView style={{ maxHeight: 150, marginTop: 10 }}>
                            {residences.map(res => (
                                <TouchableOpacity
                                    key={res.id}
                                    style={[styles.miniNotiItem, bulkTargetId === res.id && { backgroundColor: Colors.primary + '10' }]}
                                    onPress={() => setBulkTargetId(res.id)}
                                >
                                    <Text style={{ color: bulkTargetId === res.id ? Colors.primary : '#333', fontWeight: bulkTargetId === res.id ? 'bold' : 'normal' }}>{res.name}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    )}

                    <View style={{ backgroundColor: '#F0F9FF', padding: 15, borderRadius: 16, marginTop: 20, borderLeftWidth: 4, borderLeftColor: Colors.primary }}>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                            <MaterialCommunityIcons name="information" size={20} color={Colors.primary} style={{ marginRight: 8, marginTop: 2 }} />
                            <Text variant="bodySmall" style={{ color: '#0369A1', flex: 1, lineHeight: 18 }}>
                                {i18n.t('dashboard.bulkReceiptsReminder', { month: new Date().toLocaleString(i18n.locale, { month: 'long', year: 'numeric' }) })}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.modalActions}>
                        <Button
                            mode="contained"
                            onPress={handleGenerateBulkReceipts}
                            style={styles.flexBtn}
                            buttonColor={Colors.success}
                            icon="file-document-check"
                            disabled={bulkScope === 'residence' && !bulkTargetId}
                        >
                            Générer Reçus ({filteredAptsForBulk.length})
                        </Button>
                        <Button
                            mode="text"
                            onPress={() => setIsBulkModalVisible(false)}
                            textColor={Colors.textSecondary}
                        >
                            Annuler
                        </Button>
                    </View>
                </Modal>

                {/* Goal Editing Modal */}
                <Modal visible={isEditingGoal} onDismiss={() => setIsEditingGoal(false)} contentContainerStyle={styles.modal}>
                    <View style={styles.goalModal}>
                        <Text variant="titleLarge" style={styles.modalTitle}>Paramétrer l'objectif</Text>

                        <TextInput
                            label="Montant de l'objectif (MAD)"
                            value={goalAmount}
                            onChangeText={setGoalAmount}
                            keyboardType="numeric"
                            mode="outlined"
                            style={styles.modalInput}
                        />

                        <View style={styles.chipContainer}>
                            <Text variant="labelLarge">Période :</Text>
                            <View style={styles.row}>
                                <Button
                                    mode={goal.period === 'monthly' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, period: 'monthly' })}
                                    style={styles.chip}
                                >Mensuel</Button>
                                <Button
                                    mode={goal.period === 'yearly' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, period: 'yearly' })}
                                    style={styles.chip}
                                >Annuel</Button>
                            </View>
                        </View>

                        <View style={styles.chipContainer}>
                            <Text variant="labelLarge">Basé sur :</Text>
                            <View style={styles.row}>
                                <Button
                                    mode={goal.type === 'revenue' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, type: 'revenue' })}
                                    style={styles.chip}
                                >Recettes</Button>
                                <Button
                                    mode={goal.type === 'profit' ? 'contained' : 'outlined'}
                                    onPress={() => updateGoal({ ...goal, type: 'profit' })}
                                    style={styles.chip}
                                >Bénéfice</Button>
                            </View>
                        </View>

                        <View style={[styles.row, { justifyContent: 'flex-end', marginTop: 20 }]}>
                            <Button onPress={() => setIsEditingGoal(false)}>Annuler</Button>
                            <Button mode="contained" onPress={() => {
                                updateGoal({ ...goal, amount: parseInt(goalAmount) || 0 });
                                setIsEditingGoal(false);
                            }}>Enregistrer</Button>
                        </View>
                    </View>
                </Modal>

                {/* Capital Initial Modal */}
                <Modal
                    visible={isEditingCapital}
                    onDismiss={() => setIsEditingCapital(false)}
                    contentContainerStyle={styles.goalOverlay}
                >
                    <View style={styles.goalModal}>
                        <Text variant="titleLarge" style={styles.modalTitle}>{i18n.t('financial.initialCapital')}</Text>
                        <Text variant="bodySmall" style={{ textAlign: 'center', color: Colors.textSecondary, marginBottom: 20 }}>
                            Définissez le montant du capital restant de l'exercice précédent pour l'inclure dans vos calculs financiers.
                        </Text>

                        <TextInput
                            label="Montant du Capital (MAD)"
                            value={capitalValue}
                            onChangeText={setCapitalValue}
                            keyboardType="numeric"
                            mode="outlined"
                            style={styles.modalInput}
                            outlineColor={Colors.secondary}
                            activeOutlineColor={Colors.secondary}
                            left={<TextInput.Icon icon="cash" color={Colors.secondary} />}
                        />

                        <View style={{ flexDirection: 'row', gap: 10 }}>
                            <Button
                                mode="outlined"
                                onPress={() => setIsEditingCapital(false)}
                                style={{ flex: 1 }}
                                textColor={Colors.textSecondary}
                            >
                                Annuler
                            </Button>
                            <Button
                                mode="contained"
                                onPress={handleUpdateCapital}
                                style={{ flex: 1, backgroundColor: Colors.secondary }}
                            >
                                Enregistrer
                            </Button>
                        </View>

                        <TouchableOpacity
                            style={{ marginTop: 20, alignItems: 'center' }}
                            onPress={() => {
                                setCapitalValue('0');
                                updateInitialCapital(0);
                                setIsEditingCapital(false);
                            }}
                        >
                            <Text style={{ color: Colors.error, fontSize: 13, textDecorationLine: 'underline' }}>Réinitialiser à zéro</Text>
                        </TouchableOpacity>
                    </View>
                </Modal>

                {/* Goal Success Modal */}
                <Modal
                    visible={isGoalSuccessModalVisible}
                    onDismiss={() => setIsGoalSuccessModalVisible(false)}
                    contentContainerStyle={styles.goalOverlay}
                >
                    <View style={[styles.goalModal, { borderTopWidth: 5, borderTopColor: Colors.success }]}>
                        <View style={{ position: 'absolute', top: -30, alignSelf: 'center', backgroundColor: 'white', borderRadius: 30, padding: 5, elevation: 4 }}>
                            <View style={{ backgroundColor: Colors.success, borderRadius: 25, width: 50, height: 50, justifyContent: 'center', alignItems: 'center' }}>
                                <MaterialCommunityIcons name="trophy" size={30} color="white" />
                            </View>
                        </View>
                        
                        <Text variant="headlineSmall" style={{ fontWeight: 'bold', textAlign: 'center', marginTop: 25, color: '#1E293B' }}>Félicitations !</Text>
                        <Text variant="titleMedium" style={{ fontWeight: '600', textAlign: 'center', color: Colors.success, marginBottom: 10 }}>Objectif Atteint à 100%</Text>
                        
                        <Text variant="bodyMedium" style={{ textAlign: 'center', color: Colors.textSecondary, marginBottom: 25, lineHeight: 22 }}>
                            Superbe travail ! Vous avez atteint votre objectif financier. Souhaitez-vous en définir un nouveau pour continuer à progresser ?
                        </Text>

                        <View style={{ flexDirection: 'row', gap: 12 }}>
                            <Button
                                mode="outlined"
                                onPress={() => setIsGoalSuccessModalVisible(false)}
                                style={{ flex: 1, borderColor: Colors.border }}
                                textColor={Colors.textSecondary}
                            >
                                Plus tard
                            </Button>
                            <Button
                                mode="contained"
                                onPress={() => {
                                    setIsGoalSuccessModalVisible(false);
                                    setIsEditingGoal(true);
                                }}
                                style={{ flex: 1, backgroundColor: Colors.success }}
                                icon="plus-circle"
                            >
                                Nouveau
                            </Button>
                        </View>
                    </View>
                </Modal>

                {/* Bulk Confirmation Modal */}
                <Modal
                    visible={confirmBulkVisible}
                    onDismiss={() => setConfirmBulkVisible(false)}
                    contentContainerStyle={styles.modal}
                >
                    <View style={{ alignItems: 'center', padding: 10 }}>
                        <View style={{ backgroundColor: Colors.success + '15', padding: 20, borderRadius: 40, marginBottom: 15 }}>
                            <MaterialCommunityIcons name="help-circle-outline" size={40} color={Colors.success} />
                        </View>
                        <Text variant="headlineSmall" style={{ fontWeight: 'bold', marginBottom: 10, textAlign: 'center' }}>Confirmer la génération</Text>
                        <Text variant="bodyMedium" style={{ textAlign: 'center', color: Colors.textSecondary, marginBottom: 25, lineHeight: 22 }}>
                            Vous êtes sur le point de générer <Text style={{ fontWeight: 'bold', color: Colors.primary }}>{filteredAptsForBulk.length}</Text> reçus pour la période actuelle. 
                            Ces appartements seront également marqués comme payés.
                        </Text>
                        
                        <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
                            <Button 
                                mode="outlined" 
                                onPress={() => {
                                    setConfirmBulkVisible(false);
                                    setIsBulkModalVisible(true);
                                }} 
                                style={{ flex: 1 }}
                            >
                                Retour
                            </Button>
                            <Button 
                                mode="contained" 
                                onPress={confirmGenerateBulkReceipts} 
                                style={{ flex: 1, backgroundColor: Colors.success }}
                            >
                                Confirmer
                            </Button>
                        </View>
                    </View>
                </Modal>

                <CenteredNotification
                    visible={notification.visible}
                    message={notification.message}
                    type={notification.type}
                    onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
                />
            </Portal >
        </View >
    );
};

const QuickAction = ({ icon, label, color, count, hideCount, onPress, width, isMobile }: any) => {
    return (
        <View style={[
            styles.quickAction, 
            width ? { width } : (!isMobile && { flex: 0, width: '31%', minWidth: 200 }), 
            !isMobile && { marginBottom: 0 }
        ]}>
            <InteractiveCard
                onPress={onPress}
                style={[styles.quickActionSurface, isMobile ? { padding: 8 } : { padding: 20 }]}
                elevation={2}
                glowColor={color}
            >
                {icon && (
                    <View style={[
                        styles.quickIcon,
                        { backgroundColor: color + '15' },
                        isMobile && { width: 34, height: 34, borderRadius: 10, marginRight: 8 }
                    ]}>
                        <MaterialCommunityIcons name={icon as any} size={isMobile ? 18 : 26} color={color} />
                    </View>
                )}
                <View style={{ flex: 1, justifyContent: 'center', alignItems: !icon ? 'center' : 'flex-start' }}>
                    <Text variant={isMobile ? "bodySmall" : "titleSmall"} style={{ fontWeight: 'bold', fontSize: isMobile ? 10 : undefined }} numberOfLines={1}>{label}</Text>
                    {!hideCount && (
                        <Text style={{ color: Colors.textSecondary, fontSize: isMobile ? 9 : 11 }} numberOfLines={1}>{count}</Text>
                    )}
                </View>
            </InteractiveCard>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    modal: { backgroundColor: 'white', padding: 25, margin: 20, borderRadius: 24, elevation: 5, maxWidth: 500, width: '100%', alignSelf: 'center' },
    modalTabs: { 
        flexDirection: 'row', 
        justifyContent: 'space-between',
        gap: 8, 
        marginBottom: 15,
        width: '100%' 
    },
    modalTab: { 
        flex: 1, 
        paddingVertical: 12, 
        paddingHorizontal: 4,
        alignItems: 'center', 
        justifyContent: 'center',
        borderRadius: 12, 
        backgroundColor: '#F1F5F9',
        minHeight: 45
    },
    activeTab: { backgroundColor: Colors.primary },
    tabText: { fontWeight: '700', color: Colors.textSecondary, fontSize: 12, textAlign: 'center' },
    activeTabText: { color: 'white' },
    modalActions: { flexDirection: 'row', gap: 12, marginTop: 25, alignItems: 'center' },
    flexBtn: { flex: 2 },
    headerBackground: { position: 'absolute', top: 0, left: 0, right: 0, height: 180, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 25, paddingTop: 10, paddingBottom: 20 },
    greeting: { color: 'white', fontWeight: 'bold' },
    subtitle: { color: 'rgba(255,255,255,0.8)' },
    avatar: { backgroundColor: 'white' },
    scrollContent: { paddingBottom: 100 },
    metricsContainer: { paddingHorizontal: 20, marginTop: 10 },
    summaryCard: { backgroundColor: 'white', borderRadius: 24, padding: 20, elevation: 5 },
    summaryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    summaryTitle: { fontWeight: 'bold', color: Colors.textPrimary, fontSize: 16 },
    summaryStats: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
    statItem: { alignItems: 'center', flex: 1 },
    webStatItem: { 
        flex: 1, 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'flex-start',
        maxWidth: 300, // Limit width on PC
    },
    statIconBox: { width: 56, height: 56, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    statLabel: { color: Colors.textSecondary, fontSize: 12, marginBottom: 4 },
    statValue: { fontSize: 18, fontWeight: 'bold', color: Colors.primary },
    statSub: { fontSize: 10, marginTop: 2 },
    dividerVertical: { width: 1, height: 40, backgroundColor: '#EEE' },
    webDividerVertical: { width: 1, height: 60, backgroundColor: '#F0F0F0' },
    section: { marginTop: 25, paddingHorizontal: 20 },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    sectionTitle: { fontWeight: 'bold', color: Colors.textPrimary },
    seeAll: { color: Colors.primary, fontWeight: '600' },
    quickGrid: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
    quickAction: {
        width: '48%',
        marginBottom: 15,
        ...Platform.select({
            web: {
                cursor: 'pointer'
            }
        })
    },
    proGrid: {
        flexDirection: 'row',
        gap: 20,
        justifyContent: 'space-between',
        width: '100%',
        paddingHorizontal: 0,
    },
    proGridMobile: {
        flexDirection: 'row',
        gap: 12,
        paddingVertical: 10,
    },
    proCard: {
        backgroundColor: 'white',
        borderRadius: 18,
        padding: 12,
        paddingVertical: 14,
        minHeight: 85,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 6,
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    proCardWeb: {
        flex: 1,
    },
    proCardMobile: {
        width: '48%',
        flex: 0,
    },
    proIconBox: {
        width: 32,
        height: 32,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 6,
    },
    proTextCol: {
        alignItems: 'center',
        gap: 0,
    },
    proLabel: {
        fontSize: 9,
        color: Colors.textSecondary,
        fontWeight: '600',
        textAlign: 'center',
    },
    proValue: {
        fontSize: 16,
        fontWeight: 'bold',
        color: Colors.textPrimary,
        textAlign: 'center',
    },
    quickActionSurface: { 
        backgroundColor: 'white', 
        borderRadius: 24, 
        padding: 20, 
        flexDirection: 'row', 
        alignItems: 'center',
        flex: 1,
    },
    quickIcon: { width: 56, height: 56, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
    chartCard: {
        backgroundColor: 'white',
        borderRadius: 24,
        padding: 24,
        marginBottom: 10,
        height: 200, // Shorter height
        justifyContent: 'center',
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04,
        shadowRadius: 12,
        borderWidth: 1,
        borderColor: '#EDF2F7',
    },
    activityCard: {
        backgroundColor: 'white',
        borderRadius: 16,
        marginBottom: 10,
        padding: 14, // Slimmer padding
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.02,
        shadowRadius: 5,
        borderWidth: 1,
        borderColor: '#F8FAFC',
    },
    activityContent: { flexDirection: 'row', alignItems: 'center' },
    notiIconBg: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    notiDate: { fontSize: 11, color: Colors.textSecondary, fontWeight: '500' },
    capitalCard: {
        backgroundColor: 'white',
        borderRadius: 24,
        padding: 20,
        borderColor: Colors.secondary + '20',
        borderWidth: 1,
    },
    goalCard: {
        backgroundColor: 'white',
        borderRadius: 24,
        padding: 20,
    },
    goalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    goalTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    goalIconBg: {
        width: 48,
        height: 48,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    goalValueRow: {
        alignItems: 'flex-end',
    },
    progressSection: {
        width: '100%',
    },
    progressBarBg: {
        height: 12,
        backgroundColor: '#f0f0f0',
        borderRadius: 6,
        overflow: 'hidden',
        marginBottom: 12,
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 6,
    },
    goalFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    goalStatus: {
        fontWeight: 'bold',
        color: '#333',
    },
    goalLabel: {
        fontWeight: '600',
    },
    emptyGoalBox: {
        paddingVertical: 10,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#eee',
        borderStyle: 'dashed',
        borderRadius: 12,
    },
    emptyGoalText: {
        color: '#888',
        fontStyle: 'italic',
    },
    goalOverlay: {
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
    },
    goalModal: {
        backgroundColor: 'white',
        width: '90%',
        maxWidth: 400,
        padding: 25,
        borderRadius: 20,
    },
    modalTitle: {
        fontWeight: 'bold',
        marginBottom: 20,
        textAlign: 'center',
    },
    modalInput: {
        marginBottom: 20,
    },
    chipContainer: {
        marginBottom: 15,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
    },
    chip: {
        marginRight: 10,
    },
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
    popoverContent: {
        padding: 15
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
    popoverSeeMore: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        backgroundColor: '#fff'
    },
    webLayoutContainer: {
        flexDirection: 'row',
        gap: 40,
        paddingHorizontal: 0,
        alignItems: 'flex-start',
        marginTop: 20,
    },
    webLeftColumn: {
        flex: 1.8, // Slightly more dominant
    },
    webRightColumn: {
        flex: 1,
    },
    timelineLine: {
        position: 'absolute',
        left: 8,
        top: 20,
        bottom: 40,
        width: 2,
        backgroundColor: '#E2E8F0',
        zIndex: 0,
    },
    timelineItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        position: 'relative',
        zIndex: 1,
    },
    timelineDotContainer: {
        width: 18,
        height: 50,
        alignItems: 'center',
        paddingTop: 18,
        marginRight: 10,
    },
    timelineDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        borderWidth: 2,
        borderColor: 'white',
        zIndex: 2,
    },
    headerRightCompact: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 20,
        marginHorizontal: 30,
    },
    headerSearch: {
        flex: 1,
        maxWidth: 400,
        backgroundColor: 'rgba(255,255,255,0.15)',
        borderRadius: 12,
        height: 40,
        elevation: 0,
    },
    headerMetricsRow: {
        flexDirection: 'row',
        gap: 12,
    },
    headerMetricBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(255,255,255,0.1)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
    },
    headerMetricText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 15,
    },
    headerMetricLabel: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 10,
        fontWeight: '500',
    },
    searchResultsBox: {
        position: 'absolute',
        width: 400,
        backgroundColor: 'white',
        borderRadius: 15,
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        zIndex: 1000000,
        overflow: 'hidden',
    },
    searchResultItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    }
});
