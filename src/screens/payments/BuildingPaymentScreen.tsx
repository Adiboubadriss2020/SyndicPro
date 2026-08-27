import React, { useState, useMemo, useEffect } from "react";
import { ScrollView, View, StyleSheet, TouchableOpacity, Animated, FlatList, Dimensions } from "react-native";
import { Text, Card, Surface, Button, Chip, Portal, Modal, IconButton, ProgressBar, Switch, Menu, Searchbar } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScreenHeader } from "../../components/layout/ScreenHeader";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Colors } from "../../constants/Colors";
import {
  getPeriodFocusStatus,
  hasPaidForPeriod,
  paymentModeForApartment,
  PaymentFilterMode,
  FRENCH_MONTHS,
} from "../../utils/paymentHelper";
import { matchesPaymentStatusFilter, PaymentStatusFilter } from "../../utils/dashboardMetrics";
import { useData } from "../../context/DataContext";
import { useLanguage } from "../../context/LanguageContext";
import i18n from "../../i18n";
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';
import { CenteredNotification } from "../../components/CenteredNotification";
import { PaymentMethod } from "../../types";
import {
  PAYMENT_METHODS,
  normalizePaymentMethod,
  paymentMethodLabel,
} from "../../components/PaymentMethodPicker";

const { width } = Dimensions.get("window");

interface BuildingPaymentScreenProps {
  route: any;
  navigation: any;
}

export const BuildingPaymentScreen = ({ route, navigation }: BuildingPaymentScreenProps) => {
  const {
    buildingId,
    residenceId,
    apartmentId,
    paymentStatusFilter,
    filterLateOnly,
    selectedMonth: paramMonth,
    selectedYear: paramYear,
    filterMode: paramFilterMode,
  } = route?.params || {};
  const { residences, buildings, apartments, payments, markPaymentReceived, bulkMarkPayments, includeRent } = useData();
  const { language } = useLanguage();

  // Local filters
  const [overrideResidenceId, setOverrideResidenceId] = useState<string | null>(residenceId || null);
  const [overrideBuildingId, setOverrideBuildingId] = useState<string | null>(buildingId || null);
  const [searchQuery, setSearchQuery] = useState("");
  const initialStatus: PaymentStatusFilter =
    paymentStatusFilter === "late" || paymentStatusFilter === "to_pay" || paymentStatusFilter === "all"
      ? paymentStatusFilter
      : filterLateOnly
        ? "late"
        : "all";
  const [statusFilter, setStatusFilter] = useState<PaymentStatusFilter>(initialStatus);

  // Menu visibility
  const [resMenuVisible, setResMenuVisible] = useState(false);
  const [bldMenuVisible, setBldMenuVisible] = useState(false);

  const { isMobile, getColumns } = useResponsive();
  const numColumns = getColumns(1, 2, 3, 4);

  const initialFilterMode: PaymentFilterMode =
    paramFilterMode === "monthly" || paramFilterMode === "yearly" || paramFilterMode === "all"
      ? paramFilterMode
      : "all";
  const initialMonth =
    typeof paramMonth === "number" && paramMonth >= 0 && paramMonth <= 11
      ? paramMonth
      : new Date().getMonth();
  const initialYear =
    typeof paramYear === "number" && paramYear > 2000
      ? paramYear
      : new Date().getFullYear();

  // State
  // Initialize filterMode and selection directly from params to avoid useEffect loops
  const [filterMode, setFilterMode] = useState<PaymentFilterMode>(initialFilterMode);
  const focusApartmentId = apartmentId || null;
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [selectedYear, setSelectedYear] = useState(initialYear);
  const [selectedApartments, setSelectedApartments] = useState<string[]>(
    apartmentId ? [apartmentId] : []
  );
  const [selectAll, setSelectAll] = useState(false);
  const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
    visible: false,
    message: '',
    type: 'success'
  });
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | "all">("all");
  const [bulkPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [isMonthDropdownVisible, setIsMonthDropdownVisible] = useState(false);
  const [isYearDropdownVisible, setIsYearDropdownVisible] = useState(false);

  const building = overrideBuildingId ? buildings.find((b) => b.id === overrideBuildingId) : null;

  const buildingApartments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return apartments.filter((a) => {
      // Clicked payer from dashboard/navbar must never be dropped by scope/search.
      if (focusApartmentId && a.id === focusApartmentId) return true;

      let matchesContext = true;
      if (overrideBuildingId) {
        matchesContext = a.buildingId === overrideBuildingId;
      } else if (overrideResidenceId) {
        const resBlds = buildings.filter(b => b.residenceId === overrideResidenceId).map(b => b.id);
        matchesContext = resBlds.includes(a.buildingId);
      }

      if (!query) return matchesContext;
      const unit = (a.unitNumber || "").toLowerCase();
      const tenant = (a.tenantName || "").toLowerCase();
      return matchesContext && (unit.includes(query) || tenant.includes(query));
    });
  }, [apartments, buildings, overrideBuildingId, overrideResidenceId, searchQuery, focusApartmentId]);

  const months = useMemo(
    () => [
      i18n.t("financial.months.jan"),
      i18n.t("financial.months.feb"),
      i18n.t("financial.months.mar"),
      i18n.t("financial.months.apr"),
      i18n.t("financial.months.may"),
      i18n.t("financial.months.jun"),
      i18n.t("financial.months.jul"),
      i18n.t("financial.months.aug"),
      i18n.t("financial.months.sep"),
      i18n.t("financial.months.oct"),
      i18n.t("financial.months.nov"),
      i18n.t("financial.months.dec"),
    ],
    [language]
  );

  /** Payment modes present on apartments in current scope (from Firebase preferredPaymentMethod). */
  const availableMethods = useMemo(() => {
    const counts = new Map<PaymentMethod, number>();
    buildingApartments.forEach((apt) => {
      const m = normalizePaymentMethod(apt.preferredPaymentMethod);
      counts.set(m, (counts.get(m) || 0) + 1);
    });
    return PAYMENT_METHODS
      .filter((m) => counts.has(m))
      .map((m) => ({ method: m, count: counts.get(m) || 0 }));
  }, [buildingApartments]);

  const allMethodsTotal = useMemo(
    () => buildingApartments.length,
    [buildingApartments]
  );

  // Keep selected mode valid as list of methods changes (residence/building filter, data load)
  useEffect(() => {
    if (selectedMethod === "all") return;
    if (availableMethods.length === 0) {
      setSelectedMethod("all");
      return;
    }
    if (!availableMethods.some((m) => m.method === selectedMethod)) {
      setSelectedMethod("all");
      setSelectedApartments([]);
      setSelectAll(false);
    }
  }, [availableMethods, selectedMethod]);

  const filteredApartments = useMemo(() => {
    const list = buildingApartments.filter((apt) => {
      if (focusApartmentId && apt.id === focusApartmentId) return true;

      const aptMode = paymentModeForApartment(apt);
      const matchesFrequency = filterMode === "all" || aptMode === filterMode;
      const alreadyPaid = hasPaidForPeriod(apt.id, payments, selectedMonth, selectedYear, aptMode);
      const matchesStatus = matchesPaymentStatusFilter(
        apt,
        payments,
        selectedMonth,
        selectedYear,
        filterMode,
        statusFilter
      );
      const matchesMethod =
        selectedMethod === "all" ||
        normalizePaymentMethod(apt.preferredPaymentMethod) === selectedMethod;

      return matchesFrequency && !alreadyPaid && matchesStatus && matchesMethod;
    });
    if (!focusApartmentId) return list;
    return [...list].sort((a, b) => {
      if (a.id === focusApartmentId) return -1;
      if (b.id === focusApartmentId) return 1;
      return 0;
    });
  }, [buildingApartments, filterMode, selectedMonth, selectedYear, payments, statusFilter, selectedMethod, focusApartmentId]);

  // Keep filters in sync when navigating from dashboard / financial KPIs / navbar
  useEffect(() => {
    const params = route?.params || {};
    const reset = params.resetFilters === true || params.navStamp != null;

    const next = params.paymentStatusFilter;
    if (next === "late" || next === "to_pay" || next === "all") {
      setStatusFilter(next);
    } else if (params.filterLateOnly) {
      setStatusFilter("late");
    } else if (reset) {
      setStatusFilter("all");
    }

    if (params.buildingId !== undefined) {
      setOverrideBuildingId(params.buildingId || null);
    } else if (reset) {
      setOverrideBuildingId(null);
    }

    if (params.residenceId !== undefined) {
      setOverrideResidenceId(params.residenceId || null);
    } else if (reset) {
      setOverrideResidenceId(null);
    }

    const mode = params.filterMode;
    if (mode === "monthly" || mode === "yearly" || mode === "all") {
      setFilterMode(mode);
    } else if (reset) {
      setFilterMode("all");
    }

    const month = params.selectedMonth;
    if (typeof month === "number" && month >= 0 && month <= 11) {
      setSelectedMonth(month);
    } else if (reset) {
      setSelectedMonth(new Date().getMonth());
    }

    const year = params.selectedYear;
    if (typeof year === "number" && year > 2000) {
      setSelectedYear(year);
    } else if (reset) {
      setSelectedYear(new Date().getFullYear());
    }

    if (reset) {
      setSearchQuery("");
      setSelectedMethod("all");
      setSelectAll(false);
      setSelectedApartments(params.apartmentId ? [params.apartmentId] : []);
    } else if (params.apartmentId) {
      setSelectedApartments([params.apartmentId]);
    }
  }, [
    route?.params?.navStamp,
    route?.params?.resetFilters,
    route?.params?.paymentStatusFilter,
    route?.params?.filterLateOnly,
    route?.params?.buildingId,
    route?.params?.residenceId,
    route?.params?.apartmentId,
    route?.params?.filterMode,
    route?.params?.selectedMonth,
    route?.params?.selectedYear,
  ]);


  const generateMonthsAhead = () => {
    const currentDate = new Date();
    const allMonths = [];
    // Include 12 months in the past
    for (let i = -12; i <= 6; i++) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth() + i);
      allMonths.push({ month: date.getMonth(), year: date.getFullYear(), label: `${months[date.getMonth()]} ${date.getFullYear()}` });
    }
    return allMonths;
  };

  const monthsAhead = generateMonthsAhead();
  const years = Array.from({ length: 8 }, (_, i) => new Date().getFullYear() - 2 + i);

  const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
    setNotification({ visible: true, message: msg, type });
  };

  const handleFilterChange = (mode: PaymentFilterMode) => {
    setFilterMode(mode);
    setSelectedApartments([]);
    setSelectAll(false);
  };

  const handleMethodChange = (method: PaymentMethod | "all") => {
    setSelectedMethod(method);
    setSelectedApartments([]);
    setSelectAll(false);
  };

  const handleSelectAll = (checked: boolean) => {
    setSelectAll(checked);
    if (checked) setSelectedApartments(filteredApartments.map((apt) => apt.id));
    else setSelectedApartments([]);
  };

  const toggleApartmentSelection = (apartmentId: string) => {
    setSelectedApartments((prev) => {
      const newSelection = prev.includes(apartmentId) ? prev.filter((id) => id !== apartmentId) : [...prev, apartmentId];
      setSelectAll(newSelection.length === filteredApartments.length);
      return newSelection;
    });
  };

  const closeDropdowns = () => {
    setIsMonthDropdownVisible(false);
    setIsYearDropdownVisible(false);
  };

  const handleSave = async () => {
    if (selectedApartments.length === 0) {
      showNotification(i18n.t("paymentMgmt.selectAtLeastOne"), 'error');
      return;
    }

    const targetMonthName = FRENCH_MONTHS[selectedMonth].toLowerCase().trim();
    const targetYearStr = selectedYear.toString();
    const targetMonthlyPeriod = `${targetMonthName} ${targetYearStr}`;
    const targetYearlyPeriod = targetYearStr;

    try {
      for (const apartmentId of selectedApartments) {
        const apt = apartments.find((a) => a.id === apartmentId);
        // When "all" is selected, use each unit's preferred method from Firebase
        const methodForSave: PaymentMethod =
          selectedMethod === "all"
            ? normalizePaymentMethod(apt?.preferredPaymentMethod)
            : selectedMethod;

        const aptMode = apt ? paymentModeForApartment(apt) : "monthly";
        const periodPayment = payments.find((p) => {
          if (p.apartmentId !== apartmentId || p.status === "Paid") return false;
          const pPeriod = (p.period || "").toLowerCase().trim();
          if (aptMode === "yearly") {
            return pPeriod === targetYearlyPeriod || (pPeriod.includes("year") && pPeriod.includes(targetYearStr));
          }
          return pPeriod === targetMonthlyPeriod;
        });

        if (periodPayment) {
          await markPaymentReceived(periodPayment.id, bulkPaymentDate, methodForSave);
        } else {
          await bulkMarkPayments(apartmentId, 1, bulkPaymentDate, methodForSave);
        }
      }

      const periodLabel = filterMode === "yearly" ? selectedYear.toString() : `${months[selectedMonth]} ${selectedYear}`;
      showNotification(i18n.t("paymentMgmt.savedForPeriod", { count: selectedApartments.length, period: periodLabel }));
      setSelectedApartments([]);
      setSelectAll(false);
      closeDropdowns();
    } catch (error) {
      console.error("Error saving payments:", error);
      showNotification(i18n.t("paymentMgmt.saveFailed"), 'error');
    }
  };

  const navigateToApartment = (id: string) => {
    closeDropdowns();
    navigation.navigate("ApartmentDetail", { apartmentId: id });
  };

  const renderApartmentCard = ({ item: apartment }: { item: any }) => {
    const isSelected = selectedApartments.includes(apartment.id);
    const isBureau = apartment.unitType === "bureau";
    // Selected period: current month late/to_pay; past unpaid months → too_late (black)
    const aptMode = paymentModeForApartment(apartment);
    const focus = getPeriodFocusStatus(apartment, payments, selectedMonth, selectedYear, aptMode);
    const isFocused = focusApartmentId === apartment.id;
    const isLate = focus === "late";
    const isTooLate = focus === "too_late";
    const isToPay = focus === "to_pay";
    const statusColor = isLate ? Colors.error : isTooLate ? "#111111" : isToPay ? Colors.warning : Colors.textPrimary;
    return (
      <Surface style={[
        styles.apartmentCard,
        isSelected && styles.selectedCard,
        isLate && styles.lateApartmentCard,
        isTooLate && styles.tooLateApartmentCard,
        isToPay && styles.toPayApartmentCard,
        isFocused && styles.focusedApartmentCard,
        numColumns > 1 && { flex: 1 / numColumns }
      ]} elevation={2}>
        <View style={styles.cardContent}>
          <TouchableOpacity
            style={styles.selectionContainer}
            onPress={() => { closeDropdowns(); toggleApartmentSelection(apartment.id); }}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons
              name={isSelected ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"}
              size={24}
              color={isSelected ? Colors.primary : (isLate || isTooLate || isToPay) ? statusColor : "#ccc"}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.apartmentInfo}
            onPress={() => navigateToApartment(apartment.id)}
            activeOpacity={0.7}
          >
            <View style={styles.apartmentHeader}>
              <Text variant="titleMedium" style={[styles.unitNumber, (isLate || isTooLate || isToPay) && { color: statusColor }]}>{apartment.unitNumber}</Text>
              {isLate && (
                <Chip style={styles.lateBadge} textStyle={styles.lateBadgeText}>{i18n.t('financial.late').toUpperCase()}</Chip>
              )}
              {isTooLate && (
                <Chip style={styles.tooLateBadge} textStyle={styles.tooLateBadgeText}>{i18n.t('financial.tooLate').toUpperCase()}</Chip>
              )}
              {isToPay && (
                <Chip style={styles.toPayBadge} textStyle={styles.toPayBadgeText}>{i18n.t('apartments.toPay').toUpperCase()}</Chip>
              )}
            </View>
            <Text variant="bodySmall" style={styles.tenantName}>{apartment.tenantName || "Vacant"}</Text>
            <Text variant="bodySmall" style={{ color: Colors.textSecondary, marginTop: 2 }}>
              {i18n.t("apartments.paymentMethod")}: {paymentMethodLabel(normalizePaymentMethod(apartment.preferredPaymentMethod))}
            </Text>
            <Text variant="bodySmall" style={[styles.nextPaymentLabel, (isLate || isTooLate || isToPay) && { color: statusColor }]}>
              {aptMode === "yearly"
                ? `${(!includeRent && apartment.hasSplitFees ? (apartment.syndicFees * 12) : apartment.yearlyFee)?.toLocaleString()} MAD/an`
                : `${(!includeRent && apartment.hasSplitFees ? apartment.syndicFees : apartment.monthlyFee)?.toLocaleString()} MAD/mois`}
            </Text>
          </TouchableOpacity>
          <IconButton
            icon={isBureau ? "briefcase-outline" : "home-account"}
            size={22}
            iconColor={Colors.primary}
            onPress={() => navigateToApartment(apartment.id)}
            style={styles.profileButton}
          />
        </View>
      </Surface>
    );
  };


  return (
    <View style={styles.container}>
      <ScreenHeader
        title={i18n.t("nav.paymentManagement")}
        onBack={() => navigation.goBack()}
        compact
      >
        <View style={[styles.headerStack, !isMobile && styles.headerStackDesktop]}>
          {/* Row 1: scope filters + search (PC keeps them compact, side by side) */}
          <View style={[styles.headerRow, isMobile && styles.headerRowMobile, !isMobile && styles.headerRowDesktop]}>
            <Menu
              visible={resMenuVisible}
              onDismiss={() => setResMenuVisible(false)}
              anchor={
                <TouchableOpacity style={[styles.scopeChip, isMobile && styles.scopeChipFull, !isMobile && styles.scopeChipDesktop]} onPress={() => setResMenuVisible(true)}>
                  <MaterialCommunityIcons name="home-city" size={15} color="#fff" />
                  <Text style={styles.scopeChipText} numberOfLines={1}>
                    {overrideResidenceId ? residences.find(r => r.id === overrideResidenceId)?.name : i18n.t("residences.allResidences")}
                  </Text>
                  <MaterialCommunityIcons name="chevron-down" size={16} color="rgba(255,255,255,0.75)" />
                </TouchableOpacity>
              }
            >
              <Menu.Item onPress={() => { setOverrideResidenceId(null); setOverrideBuildingId(null); setResMenuVisible(false); }} title={i18n.t("residences.allResidences")} />
              {residences.map(res => (
                <Menu.Item key={res.id} onPress={() => { setOverrideResidenceId(res.id); setOverrideBuildingId(null); setResMenuVisible(false); }} title={res.name} />
              ))}
            </Menu>

            <Menu
              visible={bldMenuVisible}
              onDismiss={() => setBldMenuVisible(false)}
              anchor={
                <TouchableOpacity style={[styles.scopeChip, isMobile && styles.scopeChipFull, !isMobile && styles.scopeChipDesktop]} onPress={() => setBldMenuVisible(true)}>
                  <MaterialCommunityIcons name="office-building" size={15} color="#fff" />
                  <Text style={styles.scopeChipText} numberOfLines={1}>
                    {overrideBuildingId ? buildings.find(b => b.id === overrideBuildingId)?.name : i18n.t("buildings.allBuildings")}
                  </Text>
                  <MaterialCommunityIcons name="chevron-down" size={16} color="rgba(255,255,255,0.75)" />
                </TouchableOpacity>
              }
            >
              <Menu.Item onPress={() => { setOverrideBuildingId(null); setBldMenuVisible(false); }} title={i18n.t("buildings.allBuildings")} />
              {buildings.filter(b => !overrideResidenceId || b.residenceId === overrideResidenceId).map(bld => (
                <Menu.Item key={bld.id} onPress={() => { setOverrideBuildingId(bld.id); setBldMenuVisible(false); }} title={bld.name} />
              ))}
            </Menu>

            <Searchbar
              placeholder={i18n.t("common.searchPlaceholder")}
              onChangeText={setSearchQuery}
              value={searchQuery}
              style={[styles.headerSearch, isMobile && styles.headerSearchMobile, !isMobile && styles.headerSearchDesktop]}
              inputStyle={{ fontSize: 13, minHeight: 0, color: "#fff" }}
              iconColor="#fff"
              placeholderTextColor="rgba(255,255,255,0.6)"
            />
          </View>

          {/* Row 2: frequency + period + status */}
          <View style={[styles.headerRow, isMobile && styles.headerRowMobile, !isMobile && styles.headerRowDesktop]}>
            <View style={styles.freqRow}>
              {([
                { id: "all" as const, label: i18n.t("apartments.filterAll") },
                { id: "monthly" as const, label: i18n.t("financial.monthly") },
                { id: "yearly" as const, label: i18n.t("financial.yearly") },
              ]).map((opt, idx) => (
                <React.Fragment key={opt.id}>
                  {idx > 0 ? <View style={styles.freqSpacer} /> : null}
                  <TouchableOpacity
                    style={[
                      styles.freqBtn,
                      filterMode === opt.id && styles.freqBtnActive,
                    ]}
                    onPress={() => handleFilterChange(opt.id)}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.freqBtnText, filterMode === opt.id && styles.freqBtnTextActive]} numberOfLines={1}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                </React.Fragment>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.periodChip, !isMobile && styles.periodChipDesktop]}
              onPress={() => filterMode === "yearly" ? setIsYearDropdownVisible(true) : setIsMonthDropdownVisible(true)}
            >
              <MaterialCommunityIcons name="calendar-month" size={15} color="#fff" />
              <Text style={styles.periodChipText} numberOfLines={1}>
                {filterMode === "yearly" ? `${selectedYear}` : `${months[selectedMonth]} ${selectedYear}`}
              </Text>
              <MaterialCommunityIcons name="chevron-down" size={16} color="rgba(255,255,255,0.75)" />
            </TouchableOpacity>

            <View style={[styles.statusFilterRow, !isMobile && styles.statusFilterRowDesktop]}>
              {([
                { id: "all" as const, label: i18n.t("apartments.filterAll") },
                { id: "to_pay" as const, label: i18n.t("apartments.toPay") },
                { id: "late" as const, label: i18n.t("financial.late") },
              ]).map((opt) => (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.statusFilterChip, statusFilter === opt.id && styles.statusFilterChipActive]}
                  onPress={() => setStatusFilter(opt.id)}
                >
                  <Text style={[styles.statusFilterText, statusFilter === opt.id && styles.statusFilterTextActive]}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </ScreenHeader>

      <View style={[styles.methodBar, isMobile && styles.methodBarMobile]}>
        <Text style={styles.methodLabel}>{i18n.t("apartments.paymentMethod")}</Text>
        <View style={styles.methodChipsWrap}>
          <TouchableOpacity
            onPress={() => handleMethodChange("all")}
            style={[styles.methodChip, selectedMethod === "all" && styles.activeMethodChip]}
            activeOpacity={0.8}
          >
            <Text style={[styles.methodChipText, selectedMethod === "all" && styles.activeMethodChipText]}>
              {i18n.t("apartments.filterAll")}
            </Text>
            <View style={[styles.methodCount, selectedMethod === "all" && styles.methodCountActive]}>
              <Text style={[styles.methodCountText, selectedMethod === "all" && styles.methodCountTextActive]}>
                {allMethodsTotal}
              </Text>
            </View>
          </TouchableOpacity>
          {availableMethods.map(({ method, count }) => {
            const active = selectedMethod === method;
            return (
              <TouchableOpacity
                key={method}
                onPress={() => handleMethodChange(method)}
                style={[styles.methodChip, active && styles.activeMethodChip]}
                activeOpacity={0.8}
              >
                <Text style={[styles.methodChipText, active && styles.activeMethodChipText]}>
                  {paymentMethodLabel(method)}
                </Text>
                <View style={[styles.methodCount, active && styles.methodCountActive]}>
                  <Text style={[styles.methodCountText, active && styles.methodCountTextActive]}>{count}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.selectionActions}>
        <TouchableOpacity
          style={styles.selectAllButton}
          onPress={() => handleSelectAll(!selectAll)}
          activeOpacity={0.75}
        >
          <MaterialCommunityIcons
            name={selectAll ? "checkbox-marked" : "checkbox-blank-outline"}
            size={18}
            color={Colors.primary}
          />
          <Text style={styles.selectAllText}>
            {i18n.t("paymentMgmt.selectAll", { count: filteredApartments.length })}
          </Text>
        </TouchableOpacity>
        <Button
          mode="contained"
          compact
          onPress={handleSave}
          disabled={selectedApartments.length === 0}
          style={styles.saveButton}
          labelStyle={styles.saveButtonLabel}
          contentStyle={styles.saveButtonContent}
          icon="content-save"
        >
          {i18n.t("paymentMgmt.saveCount", { count: selectedApartments.length })}
        </Button>
      </View>

      {filteredApartments.length > 0 ? (
        <FlatList
          key={`payment-list-${numColumns}`}
          data={filteredApartments}
          renderItem={renderApartmentCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? { gap: 15 } : null}
          onScrollBeginDrag={closeDropdowns}
        />
      ) : (
        <View style={styles.emptyStateContainer}>
          <MaterialCommunityIcons name="check-circle-outline" size={80} color={Colors.success} />
          <Text variant="titleLarge" style={styles.emptyStateTitle}>{i18n.t("paymentMgmt.allUpToDate")}</Text>
          <Text variant="bodyMedium" style={styles.emptyStateMessage}>
            {filterMode === "yearly"
              ? i18n.t("paymentMgmt.yearlyAlreadyPaid", { year: selectedYear })
              : i18n.t("paymentMgmt.monthlyAlreadyPaid", { period: `${months[selectedMonth]} ${selectedYear}` })}
          </Text>
        </View>
      )}

      <Portal>
        <Modal visible={isMonthDropdownVisible} onDismiss={() => setIsMonthDropdownVisible(false)} contentContainerStyle={styles.dropdownModal}>
          <Text style={styles.dropdownModalTitle}>Sélectionner le mois</Text>
          <ScrollView style={styles.dropdownModalScroll}>{monthsAhead.map((monthData, index) => (
            <TouchableOpacity key={index} style={[styles.dropdownModalItem, selectedMonth === monthData.month && selectedYear === monthData.year && styles.activeDropdownModalItem]} onPress={() => { setSelectedMonth(monthData.month); setSelectedYear(monthData.year); setIsMonthDropdownVisible(false); }}>
              <Text style={[styles.dropdownModalText, selectedMonth === monthData.month && selectedYear === monthData.year && styles.activeDropdownModalText]}>{monthData.label}</Text>
            </TouchableOpacity>
          ))}</ScrollView>
        </Modal>
        <Modal visible={isYearDropdownVisible} onDismiss={() => setIsYearDropdownVisible(false)} contentContainerStyle={styles.dropdownModal}>
          <Text style={styles.dropdownModalTitle}>Sélectionner l'année</Text>
          <ScrollView style={styles.dropdownModalScroll}>{years.map((year) => (
            <TouchableOpacity key={year} style={[styles.dropdownModalItem, selectedYear === year && styles.activeDropdownModalItem]} onPress={() => { setSelectedYear(year); setIsYearDropdownVisible(false); }}>
              <Text style={[styles.dropdownModalText, selectedYear === year && styles.activeDropdownModalText]}>{year}</Text>
            </TouchableOpacity>
          ))}</ScrollView>
        </Modal>
      </Portal>
      <CenteredNotification
        visible={notification.visible}
        message={notification.message}
        type={notification.type}
        onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8f9fa" },
  headerStack: {
    gap: 8,
    width: "100%",
  },
  headerStackDesktop: {
    gap: 8,
    maxWidth: 920,
    alignSelf: "flex-start",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    width: "100%",
    flexWrap: "wrap",
  },
  headerRowDesktop: {
    width: "auto",
    maxWidth: "100%",
    alignSelf: "flex-start",
  },
  headerRowMobile: {
    flexDirection: "column",
    alignItems: "stretch",
  },
  scopeChip: {
    flex: 1,
    minWidth: 0,
    maxWidth: 220,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
  },
  scopeChipDesktop: {
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: "auto",
    width: "auto",
    maxWidth: 200,
    minWidth: 140,
  },
  scopeChipFull: {
    flex: 0,
    width: "100%",
    maxWidth: "100%",
  },
  scopeChipText: {
    flexShrink: 1,
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  headerSearch: {
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 10,
    height: 36,
    elevation: 0,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  headerSearchDesktop: {
    width: 220,
    maxWidth: 220,
    flexGrow: 0,
    flexShrink: 0,
  },
  headerSearchMobile: {
    width: "100%",
  },
  freqRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "nowrap",
    flexGrow: 0,
    flexShrink: 0,
  },
  freqSpacer: {
    width: 6,
  },
  freqBtn: {
    minWidth: 72,
    height: 36,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  freqBtnActive: {
    backgroundColor: "#fff",
    borderColor: "#fff",
  },
  freqBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  freqBtnTextActive: {
    color: Colors.primary,
  },
  periodChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    flexGrow: 0,
    flexShrink: 0,
  },
  periodChipDesktop: {
    width: "auto",
    alignSelf: "flex-start",
  },
  periodChipText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  statusFilterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    flexGrow: 0,
    flexShrink: 0,
  },
  statusFilterRowDesktop: {
    width: "auto",
    marginLeft: 4,
  },
  statusFilterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  statusFilterChipActive: {
    backgroundColor: "#fff",
  },
  statusFilterText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 12,
    fontWeight: "600",
  },
  statusFilterTextActive: {
    color: Colors.primary,
  },
  methodBar: {
    backgroundColor: "#fff",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  methodBarMobile: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8,
  },
  methodLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  methodChipsWrap: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    alignItems: "center",
  },
  methodChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F0F2F5",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E4E7EC",
  },
  activeMethodChip: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  methodChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  activeMethodChipText: {
    color: "#fff",
  },
  methodCount: {
    minWidth: 18,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: "rgba(0,0,0,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  methodCountActive: {
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  methodCountText: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.textSecondary,
  },
  methodCountTextActive: {
    color: "#fff",
  },
  methodEmpty: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  selectionActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    alignSelf: "flex-start",
    flexWrap: "wrap",
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    gap: 10,
  },
  selectAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  selectAllText: {
    fontSize: 12,
    color: Colors.textPrimary,
    fontWeight: "600",
  },
  saveButton: {
    borderRadius: 8,
    minWidth: 0,
    elevation: 0,
  },
  saveButtonContent: {
    height: 32,
    paddingHorizontal: 4,
  },
  saveButtonLabel: {
    fontSize: 12,
    marginVertical: 0,
    marginHorizontal: 4,
  },
  listContainer: { padding: 16, paddingBottom: 120 },
  apartmentCard: { backgroundColor: "#fff", borderRadius: 12, marginBottom: 12, overflow: "hidden" },
  selectedCard: { borderColor: Colors.primary, borderWidth: 1, backgroundColor: Colors.primary + "05" },
  focusedApartmentCard: { borderColor: Colors.primary, borderWidth: 2, shadowColor: Colors.primary, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
  cardContent: { flexDirection: "row", alignItems: "center", padding: 16 },
  selectionContainer: { marginRight: 16 },
  apartmentInfo: { flex: 1 },
  profileButton: { margin: 0 },
  apartmentHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  unitNumber: { fontWeight: "bold", color: Colors.textPrimary },
  tenantName: { color: Colors.textSecondary, marginBottom: 4 },
  nextPaymentLabel: { color: Colors.primary, fontWeight: "bold" },
  lateApartmentCard: {
    backgroundColor: "#FFF5F5",
    borderColor: Colors.error,
    borderWidth: 1,
    borderLeftWidth: 5,
  },
  tooLateApartmentCard: {
    backgroundColor: "#F5F5F5",
    borderColor: "#111111",
    borderWidth: 1,
    borderLeftWidth: 5,
  },
  toPayApartmentCard: {
    backgroundColor: "#FFFBF5",
    borderColor: Colors.warning,
    borderWidth: 1,
    borderLeftWidth: 5,
  },
  lateBadge: { backgroundColor: Colors.error, height: 20, paddingHorizontal: 0 },
  lateBadgeText: { color: "white", fontSize: 9, fontWeight: "bold", lineHeight: 12 },
  tooLateBadge: { backgroundColor: "#111111", height: 20, paddingHorizontal: 0 },
  tooLateBadgeText: { color: "white", fontSize: 9, fontWeight: "bold", lineHeight: 12 },
  toPayBadge: { backgroundColor: Colors.warning, height: 20, paddingHorizontal: 0 },
  toPayBadgeText: { color: "white", fontSize: 9, fontWeight: "bold", lineHeight: 12 },
  emptyStateContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyStateTitle: { fontWeight: "bold", color: Colors.textPrimary, marginTop: 16, textAlign: "center" },
  emptyStateMessage: { color: Colors.textSecondary, textAlign: "center", marginTop: 8 },
  dropdownModal: {
    backgroundColor: "#fff",
    padding: 20,
    margin: 20,
    borderRadius: 16,
    maxHeight: Dimensions.get("window").height * 0.7,
    maxWidth: 400,
    width: "90%",
    alignSelf: "center",
  },
  dropdownModalTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 16, color: Colors.textPrimary },
  dropdownModalScroll: { maxHeight: "100%" },
  dropdownModalItem: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#eee" },
  activeDropdownModalItem: { backgroundColor: Colors.primary + "10" },
  dropdownModalText: { fontSize: 16, color: Colors.textPrimary },
  activeDropdownModalText: { color: Colors.primary, fontWeight: "bold" },
});
