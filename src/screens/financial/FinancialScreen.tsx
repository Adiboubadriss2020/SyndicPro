import React, { useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Platform,
  ScrollView,
} from 'react-native';
import {
  Text,
  Surface,
  Chip,
  IconButton,
  Portal,
  Modal,
  Divider,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { useData } from '../../context/DataContext';
import { ScreenHeader } from '../../components/layout/ScreenHeader';
import i18n from '../../i18n';
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';
import DashboardPieChart from '../../components/charts/DashboardPieChart';
import ModernLineChart from '../../components/charts/ModernLineChart';
import ModernBarChart from '../../components/charts/ModernBarChart';
import { CountUpText } from '../../components/CountUpText';
import { InteractiveCard } from '../../components/InteractiveCard';
import { useNotifications } from '../../hooks/useNotifications';
import { useAuth } from '../../context/AuthContext';
import { useGuide } from '../../context/GuideContext';
import { HeaderActionsMenu } from '../../components/layout/HeaderActionsMenu';
import { UserAvatar } from '../../components/UserAvatar';
import {
  AgingBucketKey,
  buildPeriodCashAnalysis,
  FinancialPeriodMode,
  PeriodUnpaidItem,
} from '../../utils/financialMetrics';
import { paymentManagementParams } from '../../utils/paymentNav';

const CHART_COLORS = [
  Colors.primary,
  Colors.secondary,
  Colors.error,
  '#FB8C00',
  '#8E24AA',
  '#00ACC1',
  '#C0CA33',
  '#E91E63',
  '#3949AB',
  '#00897B',
];

const MONTH_KEYS = [
  'financial.months.jan',
  'financial.months.feb',
  'financial.months.mar',
  'financial.months.apr',
  'financial.months.may',
  'financial.months.jun',
  'financial.months.jul',
  'financial.months.aug',
  'financial.months.sep',
  'financial.months.oct',
  'financial.months.nov',
  'financial.months.dec',
] as const;

const AGING_LABEL_KEYS: Record<AgingBucketKey, string> = {
  '0_30': 'financial.aging0_30',
  '31_60': 'financial.aging31_60',
  '60_plus': 'financial.aging60plus',
};

const fmtMad = (n: number) => `${Math.round(n).toLocaleString()} MAD`;

const EmptyBlock = ({ icon, message }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; message: string }) => (
  <View style={styles.emptyBlock}>
    <MaterialCommunityIcons name={icon} size={28} color={Colors.textSecondary} />
    <Text style={styles.emptyText}>{message}</Text>
  </View>
);

export const FinancialScreen = ({ route }: any) => {
  const navigation = useNavigation<any>();
  const { user, logout } = useAuth();
  const { notifications } = useNotifications();
  const dashboardNotifications = useMemo(() => notifications.slice(0, 4), [notifications]);
  const {
    payments,
    residences,
    buildings,
    apartments,
    charges,
    includeRent,
  } = useData();
  const { isMobile, width: screenWidth } = useResponsive();
  const { showGuide } = useGuide();

  const now = new Date();
  const [periodMode, setPeriodMode] = useState<FinancialPeriodMode>('month');
  const [periodMonth, setPeriodMonth] = useState(now.getMonth());
  const [periodYear, setPeriodYear] = useState(now.getFullYear());

  const [activeResId, setActiveResId] = useState<string | null>(route?.params?.residenceId || null);
  const [activeBldId, setActiveBldId] = useState<string | null>(route?.params?.buildingId || null);
  const [isScoped, setIsScoped] = useState(!!(route?.params?.residenceId || route?.params?.buildingId));
  const [isSelectorVisible, setSelectorVisible] = useState(false);
  const [showNotifBox, setShowNotifBox] = useState(false);
  const [showAdminBox, setShowAdminBox] = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [yearPickerOpen, setYearPickerOpen] = useState(false);

  const locale = i18n.locale;
  const yearOptions = useMemo(() => {
    const y = now.getFullYear();
    return [y - 2, y - 1, y, y + 1];
  }, [now.getFullYear()]);

  const analysis = useMemo(
    () =>
      buildPeriodCashAnalysis({
        residences,
        buildings,
        apartments,
        payments,
        charges,
        includeRent,
        mode: periodMode,
        month: periodMonth,
        year: periodYear,
        scope: isScoped
          ? { residenceId: activeResId, buildingId: activeBldId }
          : {},
      }),
    [
      residences,
      buildings,
      apartments,
      payments,
      charges,
      includeRent,
      periodMode,
      periodMonth,
      periodYear,
      isScoped,
      activeResId,
      activeBldId,
      locale,
    ]
  );

  const monthShortLabels = useMemo(
    () => MONTH_KEYS.map((k) => i18n.t(k)),
    [locale]
  );

  const comparisonHasData = useMemo(
    () => analysis.monthlyComparison.some((p) => p.collected > 0 || p.expenses > 0),
    [analysis.monthlyComparison]
  );

  const comparisonChart = useMemo(() => {
    const revenues = analysis.monthlyComparison.map((p) => Math.round(p.collected));
    const expenses = analysis.monthlyComparison.map((p) => Math.round(p.expenses));
    // Avoid chart-kit crash on all-zero datasets
    const safeRev = revenues.every((v) => v === 0) ? revenues.map((_, i) => (i === 0 ? 0.01 : 0)) : revenues;
    const safeExp = expenses.every((v) => v === 0) ? expenses.map((_, i) => (i === 0 ? 0.01 : 0)) : expenses;
    return {
      labels: monthShortLabels.map((l) => l.slice(0, 3)),
      datasets: [
        {
          data: safeRev,
          color: (opacity = 1) => Colors.success,
          strokeWidth: 3,
        },
        {
          data: safeExp,
          color: (opacity = 1) => Colors.error,
          strokeWidth: 3,
        },
      ],
      legend: [i18n.t('financial.chartCollected'), i18n.t('financial.chartExpenses')],
    };
  }, [analysis.monthlyComparison, monthShortLabels, locale]);

  const expensePieData = useMemo(() => {
    if (analysis.expenseByCategory.length < 2) return [];
    return analysis.expenseByCategory.map((item, idx) => ({
      name: item.name,
      value: item.value,
      color: CHART_COLORS[idx % CHART_COLORS.length],
    }));
  }, [analysis.expenseByCategory]);

  const agingHasData = analysis.aging.some((b) => b.amount > 0 || b.count > 0);
  const agingBarData = analysis.aging.map((b) => ({
    label: i18n.t(AGING_LABEL_KEYS[b.key]),
    value: Math.round(b.amount),
  }));

  const targetProperty = activeBldId
    ? buildings.find((b) => b.id === activeBldId)
    : activeResId
      ? residences.find((r) => r.id === activeResId)
      : null;

  const displayPeriodLabel =
    periodMode === 'year'
      ? String(periodYear)
      : `${monthShortLabels[periodMonth]} ${periodYear}`;

  const openUnitPayment = (item: PeriodUnpaidItem) => {
    navigation.navigate('Properties', {
      screen: 'BuildingPaymentScreen',
      params: paymentManagementParams({
        buildingId: item.buildingId || null,
        apartmentId: item.apartmentId,
        paymentStatusFilter: item.status === 'late' ? 'late' : 'to_pay',
        filterMode: item.mode === 'yearly' ? 'yearly' : 'all',
        selectedMonth: item.periodMonth,
        selectedYear: item.periodYear,
      }),
    });
  };

  /** Outstanding / Late KPI → Payment Management (all unpaid for current period + site scope). */
  const openOutstandingPayments = () => {
    navigation.navigate('Properties', {
      screen: 'BuildingPaymentScreen',
      params: paymentManagementParams({
        paymentStatusFilter: 'all',
        filterMode: 'all',
        selectedMonth: periodMonth,
        selectedYear: periodYear,
        buildingId: isScoped && activeBldId ? activeBldId : null,
        residenceId: isScoped && !activeBldId && activeResId ? activeResId : null,
      }),
    });
  };

  const kpiCards = [
    {
      key: 'collected',
      label: i18n.t('financial.kpiCollected'),
      value: analysis.collected,
      color: Colors.success,
      icon: 'cash-check' as const,
      prefix: undefined as string | undefined,
      onPress: undefined as (() => void) | undefined,
    },
    {
      key: 'outstanding',
      label: i18n.t('financial.kpiOutstanding'),
      value: analysis.outstanding,
      color: Colors.error,
      icon: 'clock-alert-outline' as const,
      prefix: undefined,
      onPress: openOutstandingPayments,
    },
    {
      key: 'expenses',
      label: i18n.t('financial.kpiExpenses'),
      value: analysis.expenses,
      color: Colors.error,
      icon: 'cash-minus' as const,
      prefix: '-',
      onPress: undefined,
    },
    {
      key: 'net',
      label: i18n.t('financial.kpiNet'),
      value: analysis.net,
      color: analysis.net >= 0 ? Colors.success : Colors.error,
      icon: 'scale-balance' as const,
      prefix: undefined,
      onPress: undefined,
    },
  ];

  return (
    <View style={styles.container} key={locale}>
      <ScreenHeader
        title={isScoped && targetProperty ? targetProperty.name : i18n.t('nav.financial')}
        subtitle={i18n.t('financial.periodCashSubtitle', { period: displayPeriodLabel })}
        right={
          isMobile ? (
            <HeaderActionsMenu
              includeLanguage={false}
              items={[
                {
                  id: 'help',
                  icon: 'help-circle-outline',
                  label: i18n.t('common.help'),
                  onPress: showGuide,
                },
                {
                  id: 'notifs',
                  icon: 'bell-outline',
                  label: i18n.t('dashboard.notificationsAndFeed'),
                  onPress: () => setShowNotifBox(true),
                },
                {
                  id: 'profile',
                  icon: 'account-outline',
                  label: i18n.t('common.myProfile'),
                  onPress: () => navigation.navigate('Profile'),
                },
                {
                  id: 'settings',
                  icon: 'cog-outline',
                  label: i18n.t('nav.settings'),
                  onPress: () => navigation.navigate('Settings'),
                },
                {
                  id: 'logout',
                  icon: 'logout',
                  label: i18n.t('settings.logOut'),
                  onPress: () => logout(),
                  danger: true,
                },
              ]}
            />
          ) : (
            <View style={{ maxWidth: '100%' }}>
              {(showNotifBox || showAdminBox) && (
                <Portal>
                  <Pressable
                    style={
                      {
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        zIndex: 90000,
                        backgroundColor: 'transparent',
                      } as any
                    }
                    onPress={() => {
                      setShowNotifBox(false);
                      setShowAdminBox(false);
                    }}
                  />
                </Portal>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 100000 }}>
                <IconButton icon="help-circle-outline" iconColor="white" size={28} onPress={showGuide} />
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
                          <Text variant="titleMedium" style={{ fontWeight: 'bold', color: Colors.primary }}>
                            {i18n.t('dashboard.notificationsAndFeed')}
                          </Text>
                          <IconButton icon="close" size={20} onPress={() => setShowNotifBox(false)} />
                        </View>
                        <Divider />
                        <View style={{ maxHeight: 350 }}>
                          {dashboardNotifications.length > 0 ? (
                            dashboardNotifications.map((item, index) => (
                              <TouchableOpacity
                                key={item.id}
                                style={[
                                  styles.miniNotiItem,
                                  index !== dashboardNotifications.length - 1 && {
                                    borderBottomWidth: 1,
                                    borderBottomColor: '#f0f0f0',
                                  },
                                ]}
                                onPress={() => {
                                  setShowNotifBox(false);
                                  if (item.type === 'expense') {
                                    navigation.navigate('Expenses', { searchText: item.subtitle });
                                  }
                                }}
                              >
                                <View style={[styles.miniNotiIcon, { backgroundColor: item.color + '15' }]}>
                                  <MaterialCommunityIcons name={item.icon as any} size={16} color={item.color} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                  <Text variant="labelMedium" style={{ fontWeight: 'bold' }}>
                                    {item.title}
                                  </Text>
                                  <Text variant="bodySmall" style={{ color: Colors.textSecondary, fontSize: 11 }} numberOfLines={1}>
                                    {item.subtitle}
                                  </Text>
                                </View>
                              </TouchableOpacity>
                            ))
                          ) : (
                            <View style={{ padding: 20, alignItems: 'center' }}>
                              <Text style={{ color: Colors.textSecondary }}>{i18n.t('dashboard.noNotifications')}</Text>
                            </View>
                          )}
                        </View>
                      </Surface>
                    </Portal>
                  )}
                </View>
                <View style={{ position: 'relative', zIndex: 10001 }}>
                  <TouchableOpacity
                    onPress={() => {
                      setShowAdminBox(!showAdminBox);
                      setShowNotifBox(false);
                    }}
                  >
                    <UserAvatar size={40} />
                  </TouchableOpacity>
                  {showAdminBox && (
                    <Portal>
                      <Surface
                        style={[styles.popoverBox, { position: 'absolute', top: 70, right: isMobile ? 20 : 40, width: 220 }]}
                        elevation={5}
                      >
                        <View style={styles.popoverHeader}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <UserAvatar size={30} />
                            <Text variant="bodyMedium" style={{ fontWeight: 'bold' }}>
                              {user?.email?.split('@')[0] || i18n.t('common.admin')}
                            </Text>
                          </View>
                          <IconButton icon="close" size={18} onPress={() => setShowAdminBox(false)} />
                        </View>
                        <Divider />
                        <View style={{ padding: 5 }}>
                          <TouchableOpacity
                            style={styles.popoverLink}
                            onPress={() => {
                              setShowAdminBox(false);
                              navigation.navigate('Profile');
                            }}
                          >
                            <MaterialCommunityIcons name="account-outline" size={20} color={Colors.textPrimary} />
                            <Text style={styles.popoverLinkText}>{i18n.t('common.myProfile')}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.popoverLink}
                            onPress={() => {
                              setShowAdminBox(false);
                              navigation.navigate('Settings');
                            }}
                          >
                            <MaterialCommunityIcons name="cog-outline" size={20} color={Colors.textPrimary} />
                            <Text style={styles.popoverLinkText}>{i18n.t('nav.settings')}</Text>
                          </TouchableOpacity>
                          <Divider style={{ marginVertical: 5 }} />
                          <TouchableOpacity
                            style={styles.popoverLink}
                            onPress={() => {
                              setShowAdminBox(false);
                              logout();
                            }}
                          >
                            <MaterialCommunityIcons name="logout" size={20} color={Colors.error} />
                            <Text style={[styles.popoverLinkText, { color: Colors.error }]}>{i18n.t('settings.logOut')}</Text>
                          </TouchableOpacity>
                        </View>
                      </Surface>
                    </Portal>
                  )}
                </View>
              </View>
            </View>
          )
        }
      >
        <View style={styles.headerFilters}>
          <Chip
            selected={isScoped}
            onPress={() => (activeResId || activeBldId ? setIsScoped(!isScoped) : setSelectorVisible(true))}
            style={{ backgroundColor: isScoped ? 'white' : 'rgba(255,255,255,0.2)', flexShrink: 1 }}
            textStyle={{ color: isScoped ? Colors.primary : 'white' }}
            icon={isScoped ? (activeBldId ? 'office-building' : 'home-city') : 'earth'}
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
      </ScreenHeader>

      {isMobile && showNotifBox && (
        <Portal>
          <Pressable style={StyleSheet.absoluteFillObject as any} onPress={() => setShowNotifBox(false)} />
          <Surface
            style={[styles.popoverBox, { position: 'absolute', top: 90, right: 16, left: 16, maxWidth: 420, alignSelf: 'center' }]}
            elevation={5}
          >
            <View style={[styles.popoverHeader, { backgroundColor: Colors.primary + '05' }]}>
              <Text variant="titleMedium" style={{ fontWeight: 'bold', color: Colors.primary }}>
                {i18n.t('dashboard.notificationsAndFeed')}
              </Text>
              <IconButton icon="close" size={20} onPress={() => setShowNotifBox(false)} />
            </View>
            <Divider />
            <View style={{ maxHeight: 350 }}>
              {dashboardNotifications.length > 0 ? (
                dashboardNotifications.map((item, index) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.miniNotiItem,
                      index !== dashboardNotifications.length - 1 && { borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
                    ]}
                    onPress={() => {
                      setShowNotifBox(false);
                      if (item.type === 'expense') {
                        navigation.navigate('Expenses', { searchText: item.subtitle });
                      }
                    }}
                  >
                    <View style={[styles.miniNotiIcon, { backgroundColor: item.color + '15' }]}>
                      <MaterialCommunityIcons name={item.icon as any} size={16} color={item.color} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text variant="labelMedium" style={{ fontWeight: 'bold' }}>
                        {item.title}
                      </Text>
                      <Text variant="bodySmall" style={{ color: Colors.textSecondary, fontSize: 11 }} numberOfLines={1}>
                        {item.subtitle}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))
              ) : (
                <View style={{ padding: 20, alignItems: 'center' }}>
                  <Text style={{ color: Colors.textSecondary }}>{i18n.t('dashboard.noNotifications')}</Text>
                </View>
              )}
            </View>
          </Surface>
        </Portal>
      )}

      <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
        <ResponsiveLayout maxWidth={1200} contentContainerStyle={[styles.scrollContent, !isMobile && { paddingHorizontal: 20 }]}>
          {/* Period filter - single compact row */}
          <Surface style={styles.periodCard} elevation={1}>
            <View style={styles.periodRow}>
              <Text style={styles.sectionLabel}>{i18n.t('common.period')}</Text>
              <Chip
                compact
                selected={periodMode === 'month'}
                onPress={() => setPeriodMode('month')}
                style={periodMode === 'month' ? styles.chipSelected : styles.chipIdle}
                textStyle={periodMode === 'month' ? styles.chipSelectedText : styles.chipIdleText}
              >
                {i18n.t('financial.periodMonth')}
              </Chip>
              <Chip
                compact
                selected={periodMode === 'year'}
                onPress={() => setPeriodMode('year')}
                style={periodMode === 'year' ? styles.chipSelected : styles.chipIdle}
                textStyle={periodMode === 'year' ? styles.chipSelectedText : styles.chipIdleText}
              >
                {i18n.t('financial.periodYear')}
              </Chip>
              {periodMode === 'month' && (
                <TouchableOpacity
                  style={styles.pickerBtn}
                  onPress={() => {
                    setMonthPickerOpen(true);
                    setYearPickerOpen(false);
                  }}
                >
                  <Text style={styles.pickerBtnText}>{monthShortLabels[periodMonth]}</Text>
                  <MaterialCommunityIcons name="chevron-down" size={16} color={Colors.primary} />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.pickerBtn}
                onPress={() => {
                  setYearPickerOpen(true);
                  setMonthPickerOpen(false);
                }}
              >
                <Text style={styles.pickerBtnText}>{periodYear}</Text>
                <MaterialCommunityIcons name="chevron-down" size={16} color={Colors.primary} />
              </TouchableOpacity>
            </View>
            {monthPickerOpen && (
              <View style={styles.inlinePicker}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {monthShortLabels.map((label, idx) => (
                    <TouchableOpacity
                      key={label}
                      style={[styles.inlinePickerItem, idx === periodMonth && styles.inlinePickerItemActive]}
                      onPress={() => {
                        setPeriodMonth(idx);
                        setMonthPickerOpen(false);
                      }}
                    >
                      <Text style={idx === periodMonth ? styles.inlinePickerTextActive : styles.inlinePickerText}>{label}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
            {yearPickerOpen && (
              <View style={styles.inlinePicker}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {yearOptions.map((y) => (
                    <TouchableOpacity
                      key={y}
                      style={[styles.inlinePickerItem, y === periodYear && styles.inlinePickerItemActive]}
                      onPress={() => {
                        setPeriodYear(y);
                        setYearPickerOpen(false);
                      }}
                    >
                      <Text style={y === periodYear ? styles.inlinePickerTextActive : styles.inlinePickerText}>{y}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </Surface>

          {/* 4 KPIs - denser 2×2 on mobile */}
          <View style={[styles.kpiGrid, isMobile && styles.kpiGridMobile]}>
            {kpiCards.map((kpi) => (
              <InteractiveCard
                key={kpi.key}
                style={[styles.kpiCard, isMobile ? styles.kpiCardMobile : styles.kpiCardDesktop]}
                elevation={2}
                glowColor={kpi.color}
                onPress={kpi.onPress}
              >
                <View style={[styles.iconBox, isMobile && styles.iconBoxMobile, { backgroundColor: kpi.color + '15' }]}>
                  <MaterialCommunityIcons name={kpi.icon} size={isMobile ? 18 : 22} color={kpi.color} />
                </View>
                <View style={{ flex: 1, marginLeft: isMobile ? 8 : 10, minWidth: 0 }}>
                  <Text style={[styles.statLabel, isMobile && styles.statLabelMobile]} numberOfLines={1}>
                    {kpi.label}
                  </Text>
                  <CountUpText
                    value={kpi.value}
                    prefix={kpi.prefix}
                    suffix=" MAD"
                    style={[styles.statValue, isMobile && styles.statValueMobile, { color: kpi.color }]}
                  />
                </View>
              </InteractiveCard>
            ))}
          </View>

          {/* Aging */}
          <Surface style={styles.sectionCard} elevation={2}>
            <Text style={styles.chartTitle}>{i18n.t('financial.agingTitle')}</Text>
            {agingHasData ? (
              <>
                <ModernBarChart data={agingBarData} height={isMobile ? 96 : 140} />
                <View style={styles.agingMetaRow}>
                  {analysis.aging.map((b) => (
                    <Text key={b.key} style={styles.agingMeta}>
                      {i18n.t(AGING_LABEL_KEYS[b.key])}: {b.count} · {fmtMad(b.amount)}
                    </Text>
                  ))}
                </View>
              </>
            ) : (
              <EmptyBlock icon="calendar-remove" message={i18n.t('financial.agingEmpty')} />
            )}
          </Surface>

          {/* Collected vs expenses */}
          <Surface style={styles.sectionCard} elevation={2}>
            <Text style={styles.chartTitle}>
              {i18n.t('financial.collectedVsExpenses', { year: periodYear })}
            </Text>
            {comparisonHasData ? (
              <View style={{ width: '100%', alignItems: 'center' }}>
                <ModernLineChart
                  data={comparisonChart}
                  width={isMobile ? Math.max(screenWidth - 64, 280) : Math.min(screenWidth - 120, 1000)}
                  height={isMobile ? 150 : 220}
                />
                <View style={styles.legendRow}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: Colors.success }]} />
                    <Text style={styles.legendLabel}>{i18n.t('financial.chartCollected')}</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: Colors.error }]} />
                    <Text style={styles.legendLabel}>{i18n.t('financial.chartExpenses')}</Text>
                  </View>
                </View>
              </View>
            ) : (
              <EmptyBlock icon="chart-line-variant" message={i18n.t('financial.collectedVsExpensesEmpty')} />
            )}
          </Surface>

          {/* Expense by category */}
          <Surface style={styles.sectionCard} elevation={2}>
            <Text style={styles.chartTitle}>{i18n.t('financial.expenseByCategory')}</Text>
            {expensePieData.length >= 2 ? (
              <View style={{ alignItems: 'center', width: '100%' }}>
                <DashboardPieChart
                  data={expensePieData}
                  width={isMobile ? screenWidth - 56 : 380}
                  height={isMobile ? 132 : 150}
                  showLegend={false}
                />
              </View>
            ) : (
              <EmptyBlock icon="chart-pie" message={i18n.t('financial.expenseCategoryEmpty')} />
            )}
          </Surface>

          {/* Unpaid / to-chase list */}
          <Surface style={[styles.sectionCard, styles.unpaidSection]} elevation={2}>
            <View style={styles.listHeader}>
              <Text style={styles.chartTitle}>{i18n.t('financial.unpaidList')}</Text>
              <Text style={styles.listCount}>
                {analysis.unpaidItems.length}
              </Text>
            </View>
            {analysis.unpaidItems.length === 0 ? (
              <EmptyBlock icon="check-circle-outline" message={i18n.t('financial.unpaidEmpty')} />
            ) : (
              analysis.unpaidItems.map((item) => (
                <TouchableOpacity
                  key={`${item.apartmentId}-${item.periodLabel}-${item.mode}`}
                  style={styles.unpaidRow}
                  onPress={() => openUnitPayment(item)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.unpaidStatusDot, { backgroundColor: item.status === 'late' ? Colors.error : Colors.warning }]} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.unpaidTitle} numberOfLines={1}>
                      {i18n.t('financial.unitLabel', {
                        unit: item.unitNumber,
                        building: item.buildingName,
                      })}
                    </Text>
                    <Text style={styles.unpaidSub} numberOfLines={1}>
                      {item.tenantName || i18n.t('common.noResident')} ·{' '}
                      {item.mode === 'yearly'
                        ? String(item.periodYear)
                        : `${monthShortLabels[item.periodMonth]} ${item.periodYear}`}
                    </Text>
                  </View>
                  <View style={styles.unpaidRight}>
                    <Text style={[styles.unpaidAmount, { color: item.status === 'late' ? Colors.error : Colors.textPrimary }]}>
                      {fmtMad(item.amount)}
                    </Text>
                    <Text style={styles.unpaidStatus}>
                      {item.status === 'late'
                        ? i18n.t('financial.daysLate', { days: item.daysLate })
                        : i18n.t('apartments.toPay')}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={Colors.textSecondary} />
                </TouchableOpacity>
              ))
            )}
          </Surface>
        </ResponsiveLayout>
      </SafeAreaView>

      <Portal>
        <Modal visible={isSelectorVisible} onDismiss={() => setSelectorVisible(false)} contentContainerStyle={styles.modal}>
          <Text variant="headlineSmall" style={styles.modalTitle}>
            {i18n.t('common.selectSite')}
          </Text>
          <TouchableOpacity
            style={styles.selectorItem}
            onPress={() => {
              setActiveResId(null);
              setActiveBldId(null);
              setIsScoped(false);
              setSelectorVisible(false);
            }}
          >
            <MaterialCommunityIcons name="earth" size={20} color={Colors.primary} />
            <Text style={styles.selectorText}>{i18n.t('common.allSites')}</Text>
          </TouchableOpacity>
          {residences.map((res) => (
            <View key={res.id}>
              <TouchableOpacity
                style={styles.selectorItem}
                onPress={() => {
                  setActiveResId(res.id);
                  setActiveBldId(null);
                  setIsScoped(true);
                  setSelectorVisible(false);
                }}
              >
                <MaterialCommunityIcons name="home-city" size={20} color={Colors.primary} />
                <Text style={styles.selectorText}>{res.name}</Text>
              </TouchableOpacity>
              {buildings
                .filter((b) => b.residenceId === res.id)
                .map((bld) => (
                  <TouchableOpacity
                    key={bld.id}
                    style={[styles.selectorItem, styles.selectorItemNested]}
                    onPress={() => {
                      setActiveResId(res.id);
                      setActiveBldId(bld.id);
                      setIsScoped(true);
                      setSelectorVisible(false);
                    }}
                  >
                    <MaterialCommunityIcons name="office-building" size={18} color={Colors.textSecondary} />
                    <Text style={[styles.selectorText, { color: Colors.textSecondary }]}>{bld.name}</Text>
                  </TouchableOpacity>
                ))}
            </View>
          ))}
        </Modal>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  scrollContent: { paddingBottom: 72, paddingTop: 4 },
  headerFilters: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
    flexWrap: 'wrap',
  },
  periodCard: {
    marginHorizontal: 12,
    marginTop: 4,
    marginBottom: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: 'white',
  },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginRight: 2,
  },
  chipSelected: { backgroundColor: Colors.primary + '18', height: 32 },
  chipIdle: { backgroundColor: '#F1F3F5', height: 32 },
  chipSelectedText: { color: Colors.primary, fontWeight: '700', fontSize: 12 },
  chipIdleText: { fontSize: 12 },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FAFBFC',
  },
  pickerBtnText: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  inlinePicker: { marginTop: 6 },
  inlinePickerItem: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginRight: 5,
    backgroundColor: '#F1F3F5',
  },
  inlinePickerItemActive: { backgroundColor: Colors.primary },
  inlinePickerText: { fontSize: 12, color: Colors.textPrimary },
  inlinePickerTextActive: { fontSize: 12, color: 'white', fontWeight: '700' },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  kpiGridMobile: {
    gap: 6,
  },
  kpiCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  kpiCardDesktop: {
    flexGrow: 1,
    flexBasis: '22%',
    minWidth: 200,
    maxWidth: '24.5%',
    padding: 12,
  },
  kpiCardMobile: {
    width: '48.5%',
    flexGrow: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBoxMobile: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  statLabel: { fontSize: 12, color: Colors.textSecondary, marginBottom: 2 },
  statLabelMobile: { fontSize: 11, marginBottom: 1 },
  statValue: { fontSize: 16, fontWeight: 'bold' },
  statValueMobile: { fontSize: 13 },

  sectionCard: {
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'white',
  },
  unpaidSection: { marginBottom: 28 },
  chartTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: Colors.textPrimary,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  emptyBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 6,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 12,
    lineHeight: 16,
  },
  agingMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  agingMeta: { fontSize: 11, color: Colors.textSecondary },
  legendRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendLabel: { fontSize: 11, color: Colors.textSecondary },

  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  listCount: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    backgroundColor: Colors.primary + '15',
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  unpaidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EEF0F2',
    gap: 8,
  },
  unpaidStatusDot: { width: 7, height: 7, borderRadius: 4 },
  unpaidTitle: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  unpaidSub: { fontSize: 11, color: Colors.textSecondary, marginTop: 1 },
  unpaidRight: { alignItems: 'flex-end', marginRight: 2 },
  unpaidAmount: { fontSize: 13, fontWeight: '700' },
  unpaidStatus: { fontSize: 10, color: Colors.textSecondary, marginTop: 1 },

  modal: {
    backgroundColor: 'white',
    padding: 25,
    margin: 20,
    borderRadius: 20,
    maxWidth: 420,
    width: '90%',
    alignSelf: 'center',
    maxHeight: '80%',
  },
  modalTitle: { marginBottom: 16, fontWeight: 'bold', color: Colors.primary },
  selectorItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  selectorItemNested: { paddingLeft: 28 },
  selectorText: { fontSize: 15, color: Colors.textPrimary },

  popoverBox: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 0,
    overflow: 'hidden',
    zIndex: 1000000,
    ...Platform.select({
      web: {
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
        border: '1px solid #ddd',
      },
      default: { elevation: 10 },
    }),
  },
  popoverHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 5,
    backgroundColor: '#f8f9fa',
  },
  popoverLink: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
    borderRadius: 8,
  },
  popoverLinkText: { fontSize: 14, color: Colors.textPrimary, fontWeight: '500' },
  miniNotiItem: { flexDirection: 'row', padding: 12, alignItems: 'center' },
  miniNotiIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
