import React, { useState, useMemo, useEffect } from "react";
import { ScrollView, View, StyleSheet, TouchableOpacity, Animated, FlatList, Dimensions } from "react-native";
import { Text, Card, Surface, Button, Chip, Portal, Modal, IconButton, ProgressBar, Switch, Menu, Searchbar } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Colors } from "../../constants/Colors";
import { useData, isPaymentLate } from "../../context/DataContext";
import i18n from "../../i18n";
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';
import { CenteredNotification } from "../../components/CenteredNotification";

const { width } = Dimensions.get("window");

interface BuildingPaymentScreenProps {
  route: any;
  navigation: any;
}

export const BuildingPaymentScreen = ({ route, navigation }: BuildingPaymentScreenProps) => {
  const { buildingId, apartmentId } = route?.params || {};
  const { residences, buildings, apartments, payments, markPaymentReceived, bulkMarkPayments, includeRent } = useData();

  // Local filters
  const [overrideResidenceId, setOverrideResidenceId] = useState<string | null>(null);
  const [overrideBuildingId, setOverrideBuildingId] = useState<string | null>(buildingId || null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showLateOnly, setShowLateOnly] = useState(route?.params?.filterLateOnly || false);

  // Menu visibility
  const [resMenuVisible, setResMenuVisible] = useState(false);
  const [bldMenuVisible, setBldMenuVisible] = useState(false);

  const { isMobile, getColumns } = useResponsive();
  const numColumns = getColumns(1, 2, 3, 4);

  // Derive target apartment for initial state
  const targetApt = useMemo(() =>
    apartmentId ? apartments.find(a => a.id === apartmentId) : null
    , [apartmentId, apartments]);

  // State
  // Initialize filterMode and selection directly from params to avoid useEffect loops
  const [filterMode, setFilterMode] = useState<"monthly" | "yearly">(
    targetApt?.paymentFrequency === "Yearly" ? "yearly" : "monthly"
  );
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedApartments, setSelectedApartments] = useState<string[]>(
    apartmentId ? [apartmentId] : []
  );
  const [selectAll, setSelectAll] = useState(false);
  const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
    visible: false,
    message: '',
    type: 'success'
  });
  const [selectedMethod, setSelectedMethod] = useState<any>("Cash");
  const [bulkPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [isMonthDropdownVisible, setIsMonthDropdownVisible] = useState(false);
  const [isYearDropdownVisible, setIsYearDropdownVisible] = useState(false);

  const building = overrideBuildingId ? buildings.find((b) => b.id === overrideBuildingId) : null;

  const buildingApartments = useMemo(() => {
    return apartments.filter((a) => {
      let matchesContext = true;
      if (overrideBuildingId) {
        matchesContext = a.buildingId === overrideBuildingId;
      } else if (overrideResidenceId) {
        const resBlds = buildings.filter(b => b.residenceId === overrideResidenceId).map(b => b.id);
        matchesContext = resBlds.includes(a.buildingId);
      }

      const matchesSearch = a.unitNumber.includes(searchQuery) ||
        a.tenantName?.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesContext && matchesSearch;
    });
  }, [apartments, buildings, overrideBuildingId, overrideResidenceId, searchQuery]);

  const months = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

  const hasPaymentForPeriod = (apartment: any, targetMonth: number, targetYear: number, mode: "monthly" | "yearly") => {
    const targetMonthName = months[targetMonth].toLowerCase().trim();
    const targetYearStr = targetYear.toString();
    const targetMonthlyPeriod = `${targetMonthName} ${targetYearStr}`;

    return payments.some((p) => {
      if (p.apartmentId !== apartment.id || p.status !== "Paid") return false;
      const pPeriod = (p.period || "").toLowerCase().trim();
      if (pPeriod === targetMonthlyPeriod) return true;
      if (pPeriod === targetYearStr) return true;
      if (pPeriod.includes("year") && pPeriod.includes(targetYearStr)) return true;
      if (mode === "monthly" && pPeriod === targetYearStr) return true;
      return false;
    });
  };

  const isPeriodLate = (targetMonth: number, targetYear: number) => {
    if (filterMode === "yearly") {
      // For Yearly payments, late if past Jan 7th of the target year
      const deadline = new Date(targetYear, 0, 8); // Jan 8th corresponds to > 7 days after Jan 1st
      const now = new Date();
      return now >= deadline;
    }

    const paymentDate = new Date(targetYear, targetMonth, 1);
    const currentDate = new Date();
    paymentDate.setHours(0, 0, 0, 0);
    currentDate.setHours(0, 0, 0, 0);
    const diffTime = currentDate.getTime() - paymentDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 7;
  };

  const isCurrentPeriodLate = isPeriodLate(selectedMonth, selectedYear);

  const filteredApartments = useMemo(() => {
    return buildingApartments.filter((apt) => {
      const matchesFrequency = filterMode === "monthly" ? apt.paymentFrequency === "Monthly" : apt.paymentFrequency === "Yearly";
      const alreadyPaid = hasPaymentForPeriod(apt, selectedMonth, selectedYear, filterMode);

      let matchesLate = true;
      if (showLateOnly) {
        matchesLate = payments.some(p => p.apartmentId === apt.id && isPaymentLate(p));
      }

      return matchesFrequency && !alreadyPaid && matchesLate;
    });
  }, [buildingApartments, filterMode, selectedMonth, selectedYear, payments]);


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
  const years = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() + i);

  const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
    setNotification({ visible: true, message: msg, type });
  };

  const handleFilterChange = (mode: "monthly" | "yearly") => {
    setFilterMode(mode);
    setSelectedApartments([]);
    setSelectAll(false);
    setSelectedMonth(new Date().getMonth());
    setSelectedYear(new Date().getFullYear());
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
      showNotification("❌ Veuillez sélectionner au moins un appartement", 'error');
      return;
    }

    const targetMonthName = months[selectedMonth].toLowerCase().trim();
    const targetYearStr = selectedYear.toString();
    const targetMonthlyPeriod = `${targetMonthName} ${targetYearStr}`;
    const targetYearlyPeriod = targetYearStr;

    try {
      for (const apartmentId of selectedApartments) {
        const periodPayment = payments.find((p) => {
          if (p.apartmentId !== apartmentId || p.status === "Paid") return false;
          const pPeriod = (p.period || "").toLowerCase().trim();
          if (filterMode === "monthly") return pPeriod === targetMonthlyPeriod || pPeriod === targetYearlyPeriod;
          else return pPeriod === targetYearlyPeriod || (pPeriod.includes("year") && pPeriod.includes(targetYearStr));
        });

        if (periodPayment) {
          await markPaymentReceived(periodPayment.id, bulkPaymentDate, selectedMethod);
        } else {
          await bulkMarkPayments(apartmentId, 1, bulkPaymentDate, selectedMethod);
        }
      }

      const periodLabel = filterMode === "monthly" ? `${months[selectedMonth]} ${selectedYear}` : selectedYear.toString();
      showNotification(`✅ ${selectedApartments.length} paiement(s) enregistré(s) for ${periodLabel}`);
      setSelectedApartments([]);
      setSelectAll(false);
      closeDropdowns();
    } catch (error) {
      console.error("Error saving payments:", error);
      showNotification("❌ Erreur lors de l'enregistrement des paiements", 'error');
    }
  };

  const renderApartmentCard = ({ item: apartment }: { item: any }) => {
    const isSelected = selectedApartments.includes(apartment.id);
    return (
      <Surface style={[
        styles.apartmentCard,
        isSelected && styles.selectedCard,
        isCurrentPeriodLate && styles.lateApartmentCard,
        numColumns > 1 && { flex: 1 / numColumns }
      ]} elevation={2}>
        <TouchableOpacity style={styles.cardContent} onPress={() => { closeDropdowns(); toggleApartmentSelection(apartment.id); }} activeOpacity={0.7}>
          <View style={styles.selectionContainer}>
            <MaterialCommunityIcons
              name={isSelected ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"}
              size={24}
              color={isSelected ? Colors.primary : isCurrentPeriodLate ? Colors.error : "#ccc"}
            />
          </View>
          <View style={styles.apartmentInfo}>
            <View style={styles.apartmentHeader}>
              <Text variant="titleMedium" style={[styles.unitNumber, isCurrentPeriodLate && { color: Colors.error }]}>{apartment.unitNumber}</Text>
              {isCurrentPeriodLate && (
                <Chip style={styles.lateBadge} textStyle={styles.lateBadgeText}>EN RETARD</Chip>
              )}
            </View>
            <Text variant="bodySmall" style={styles.tenantName}>{apartment.tenantName || "Vacant"}</Text>
            <Text variant="bodySmall" style={[styles.nextPaymentLabel, isCurrentPeriodLate && { color: Colors.error }]}>
              {filterMode === "monthly"
                ? `${(!includeRent && apartment.hasSplitFees ? apartment.syndicFees : apartment.monthlyFee)?.toLocaleString()} MAD/mois`
                : `${(!includeRent && apartment.hasSplitFees ? (apartment.syndicFees * 12) : apartment.yearlyFee)?.toLocaleString()} MAD/an`}
            </Text>
          </View>
        </TouchableOpacity>
      </Surface>
    );
  };


  return (
    <View style={styles.container}>
      <LinearGradient colors={[Colors.primary, Colors.primary + "dd"]} style={styles.header}>
        <SafeAreaView edges={['top']}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, paddingHorizontal: 16 }}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={{
                marginRight: 15,
                backgroundColor: 'rgba(255,255,255,0.2)',
                borderRadius: 8,
                padding: 8
              }}
            >
              <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#fff' }}>Gestion de paiement</Text>
          </View>

          <View style={styles.globalFilterBar}>
            <View style={[styles.globalFilterScroll, isMobile && styles.globalFilterScrollMobile]}>
              {/* Residence Filter */}
              <Menu
                visible={resMenuVisible}
                onDismiss={() => setResMenuVisible(false)}
                anchor={
                  <TouchableOpacity style={[styles.globalFilterChip, isMobile && styles.globalFilterChipMobile]} onPress={() => setResMenuVisible(true)}>
                    <MaterialCommunityIcons name="home-city" size={16} color="#fff" />
                    <Text style={styles.globalFilterText}>
                      {overrideResidenceId ? residences.find(r => r.id === overrideResidenceId)?.name : "Toutes les résidences"}
                    </Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color="rgba(255,255,255,0.7)" />
                  </TouchableOpacity>
                }
              >
                <Menu.Item onPress={() => { setOverrideResidenceId(null); setOverrideBuildingId(null); setResMenuVisible(false); }} title="Toutes les résidences" />
                {residences.map(res => (
                  <Menu.Item key={res.id} onPress={() => { setOverrideResidenceId(res.id); setOverrideBuildingId(null); setResMenuVisible(false); }} title={res.name} />
                ))}
              </Menu>

              {/* Building Filter */}
              <Menu
                visible={bldMenuVisible}
                onDismiss={() => setBldMenuVisible(false)}
                anchor={
                  <TouchableOpacity style={[styles.globalFilterChip, isMobile && styles.globalFilterChipMobile]} onPress={() => setBldMenuVisible(true)}>
                    <MaterialCommunityIcons name="office-building" size={16} color="#fff" />
                    <Text style={styles.globalFilterText}>
                      {overrideBuildingId ? buildings.find(b => b.id === overrideBuildingId)?.name : "Tous les immeubles"}
                    </Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color="rgba(255,255,255,0.7)" />
                  </TouchableOpacity>
                }
              >
                <Menu.Item onPress={() => { setOverrideBuildingId(null); setBldMenuVisible(false); }} title="Tous les immeubles" />
                {buildings.filter(b => !overrideResidenceId || b.residenceId === overrideResidenceId).map(bld => (
                  <Menu.Item key={bld.id} onPress={() => { setOverrideBuildingId(bld.id); setBldMenuVisible(false); }} title={bld.name} />
                ))}
              </Menu>
            </View>
          </View>

          <Searchbar
            placeholder="Rechercher..."
            onChangeText={setSearchQuery}
            value={searchQuery}
            style={styles.headerSearch}
            inputStyle={{ fontSize: 13, minHeight: 0 }}
            iconColor="#fff"
            placeholderTextColor="rgba(255,255,255,0.6)"
            theme={{ colors: { text: '#fff' } }}
          />
          <View style={styles.filterContainer}>
            <Text variant="bodySmall" style={styles.filterMessage}>{filterMode === "monthly" ? "📅 Mois précédents et à venir" : "📅 Affichage des 6 prochaines années"}</Text>
            <View style={styles.filterToggle}>
              <TouchableOpacity style={[styles.filterButton, filterMode === "monthly" && styles.activeFilterButton]} onPress={() => handleFilterChange("monthly")}><Text style={[styles.filterButtonText, filterMode === "monthly" && styles.activeFilterText]}>Mensuel</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.filterButton, filterMode === "yearly" && styles.activeFilterButton]} onPress={() => handleFilterChange("yearly")}><Text style={[styles.filterButtonText, filterMode === "yearly" && styles.activeFilterText]}>Annuel</Text></TouchableOpacity>
            </View>
          </View>
          <View style={styles.periodContainer}>
            <View style={styles.periodRow}>
              <Text style={styles.periodLabel}>{filterMode === "monthly" ? "Mois:" : "Année:"}</Text>
              <TouchableOpacity style={styles.dropdownContainer} onPress={() => filterMode === "monthly" ? setIsMonthDropdownVisible(!isMonthDropdownVisible) : setIsYearDropdownVisible(!isYearDropdownVisible)}>
                <Text style={styles.dropdownText}>{filterMode === "monthly" ? `${months[selectedMonth]} ${selectedYear}` : selectedYear}</Text>
                <MaterialCommunityIcons name={isMonthDropdownVisible || isYearDropdownVisible ? "chevron-up" : "chevron-down"} size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <View style={styles.methodBar}>
        <Text style={styles.methodLabel}>Mode de paiement:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.methodScroll}>
          {["Cash", "Virement", "Chèque", "Autre"].map((m) => (
            <Chip
              key={m}
              selected={selectedMethod === m}
              onPress={() => setSelectedMethod(m)}
              style={[styles.methodChip, selectedMethod === m && styles.activeMethodChip]}
              textStyle={[styles.methodChipText, selectedMethod === m && styles.activeMethodChipText]}
              showSelectedOverlay
            >
              {m}
            </Chip>
          ))}
        </ScrollView>
      </View>

      <View style={[styles.selectionActions, !isMobile && styles.webSelectionActions]}>
        <View style={styles.selectAllContainer}><TouchableOpacity style={styles.selectAllButton} onPress={() => handleSelectAll(!selectAll)}><MaterialCommunityIcons name={selectAll ? "checkbox-marked" : "checkbox-blank-outline"} size={24} color={Colors.primary} /><Text style={styles.selectAllText}>Sélectionner tous ({filteredApartments.length})</Text></TouchableOpacity></View>
        <Button mode="contained" onPress={handleSave} disabled={selectedApartments.length === 0} style={[styles.saveButton, !isMobile && styles.webSaveButton]} icon="content-save">Enregistrer ({selectedApartments.length})</Button>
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
          <Text variant="titleLarge" style={styles.emptyStateTitle}>Tous les paiements sont à jour !</Text>
          <Text variant="bodyMedium" style={styles.emptyStateMessage}>{filterMode === "monthly" ? `Tous les appartements mensuels ont déjà payé pour ${months[selectedMonth]} ${selectedYear}` : `Tous les appartements annuels ont déjà payé pour ${selectedYear}`}</Text>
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
  header: { paddingHorizontal: 16, paddingBottom: 20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 },
  headerTitle: { color: "#fff", fontWeight: "bold", flex: 1, textAlign: "center" },
  buildingName: { color: "#fff", textAlign: "center", opacity: 0.9, marginBottom: 16 },
  filterContainer: { alignItems: "center", marginBottom: 12 },
  filterMessage: { color: "#fff", opacity: 0.9, fontSize: 13, textAlign: "center", marginBottom: 8, fontWeight: "500" },
  filterToggle: { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 20, padding: 4 },
  filterButton: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 16, minWidth: 80 },
  activeFilterButton: { backgroundColor: "#fff" },
  filterButtonText: { color: "#fff", fontSize: 14, fontWeight: "600", textAlign: "center" },
  activeFilterText: { color: Colors.primary },
  periodContainer: { marginTop: 10 },
  periodRow: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  periodLabel: { color: "#fff", marginRight: 10, fontSize: 14 },
  dropdownContainer: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.2)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  dropdownText: { color: "#fff", fontSize: 14, fontWeight: "bold", marginRight: 4 },
  globalFilterBar: {
    marginVertical: 10,
    paddingHorizontal: 16,
  },
  globalFilterScroll: {
    flexDirection: 'row',
    gap: 8,
  },
  globalFilterScrollMobile: {
    flexDirection: 'column',
    gap: 8,
  },
  globalFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  globalFilterChipMobile: {
    width: '100%',
  },
  globalFilterText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  activeGlobalFilterChip: {
    backgroundColor: Colors.error,
    borderColor: Colors.error,
  },
  activeGlobalFilterChipText: {
    color: 'white',
  },
  headerSearch: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    height: 38,
    maxWidth: 350,
    width: '90%',
    alignSelf: 'center',
    marginBottom: 10,
    elevation: 0,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  selectionActions: { flexDirection: "row", alignItems: "center", padding: 16, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#eee" },
  selectAllContainer: { flex: 1 },
  selectAllButton: { flexDirection: "row", alignItems: "center" },
  selectAllText: { marginLeft: 8, color: Colors.textPrimary, fontWeight: "500" },
  saveButton: { borderRadius: 8 },
  listContainer: { padding: 16 },
  apartmentCard: { backgroundColor: "#fff", borderRadius: 12, marginBottom: 12, overflow: "hidden" },
  selectedCard: { borderColor: Colors.primary, borderWidth: 1, backgroundColor: Colors.primary + "05" },
  cardContent: { flexDirection: "row", alignItems: "center", padding: 16 },
  selectionContainer: { marginRight: 16 },
  apartmentInfo: { flex: 1 },
  apartmentHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  unitNumber: { fontWeight: "bold", color: Colors.textPrimary },
  tenantName: { color: Colors.textSecondary, marginBottom: 4 },
  nextPaymentLabel: { color: Colors.primary, fontWeight: "bold" },
  lateApartmentCard: {
    backgroundColor: "#FFF5F5",
    borderColor: Colors.error,
    borderWidth: 1,
    borderLeftWidth: 5
  },
  lateBadge: { backgroundColor: Colors.error, height: 20, paddingHorizontal: 0 },
  lateBadgeText: { color: 'white', fontSize: 9, fontWeight: 'bold', lineHeight: 12 },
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
    width: '90%',
    alignSelf: 'center'
  },
  dropdownModalTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 16, color: Colors.textPrimary },
  dropdownModalScroll: { maxHeight: "100%" },
  dropdownModalItem: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#eee" },
  activeDropdownModalItem: { backgroundColor: Colors.primary + "10" },
  dropdownModalText: { fontSize: 16, color: Colors.textPrimary },
  activeDropdownModalText: { color: Colors.primary, fontWeight: "bold" },
  webSelectionActions: {
    paddingHorizontal: 40,
    justifyContent: 'center'
  },
  webSaveButton: {
    width: 'auto',
    minWidth: 200,
    maxWidth: 300
  },
  methodBar: {
    backgroundColor: '#fff',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  methodLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: Colors.textSecondary,
    textTransform: 'uppercase'
  },
  methodScroll: {
    gap: 8,
    paddingRight: 16
  },
  methodChip: {
    backgroundColor: '#f0f0f0',
    height: 32
  },
  activeMethodChip: {
    backgroundColor: Colors.primary
  },
  methodChipText: {
    fontSize: 12,
    color: Colors.textPrimary
  },
  activeMethodChipText: {
    color: '#fff'
  }
});
