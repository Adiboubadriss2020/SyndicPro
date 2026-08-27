import React, { useState } from "react";
import { ScrollView, View, StyleSheet, TouchableOpacity, Alert, Platform, Dimensions, ActivityIndicator } from "react-native";
import { Text, Card, Avatar, Button, Surface, Chip, Portal, Modal, TextInput, IconButton, HelperText, FAB, Switch, Checkbox, Menu } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../../constants/Colors";
import { useData, getUnitFocusStatus } from "../../context/DataContext";
import { Apartment, Building, PaymentFrequency, PaymentMethod } from "../../types";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ScreenHeader } from "../../components/layout/ScreenHeader";
import i18n from "../../i18n";
import { ExportService } from "../../services/ExportService";
import { DeleteConfirmationDialog } from "../../components/DeleteConfirmationDialog";
import { CenteredNotification } from "../../components/CenteredNotification";
import { useResponsive } from "../../hooks/useResponsive";
import { CountUpText } from "../../components/CountUpText";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from "expo-file-system";
import { Image } from "react-native";
import { DEFAULT_PAYMENT_METHOD, PaymentMethodPicker } from "../../components/PaymentMethodPicker";
import { resolveFormContractDates } from "../../utils/paymentHelper";
import { uploadImageAsync } from "../../services/cloudinaryUpload";
import { downloadTemplate, pickAndReadWorkbook, parseApartmentImport, showExcelImportErrors, formatImportErrors } from "../../utils/excelHelper";
import { ExcelImportBanner } from "../../components/ExcelImportBanner";
import { ExcelSyndicImportOptions } from "../../components/ExcelSyndicImportOptions";
import { paymentManagementParams } from "../../utils/paymentNav";

export const BuildingDetailScreen = ({ route, navigation }: any) => {
  const { buildingId } = route.params;
  const {
    residences,
    buildings,
    apartments,
    payments,
    updateBuilding,
    deleteBuilding,
    addApartment,
    bulkAddApartments,
    profileLoading,
  } = useData();
  const { isMobile } = useResponsive();
  const formScrollMaxH = Math.min(Dimensions.get('window').height * 0.72, 640);

  const building = buildings.find((b) => b.id === buildingId);
  const buildingApartments = apartments.filter(
    (a) => a.buildingId === buildingId,
  );
  const residence = residences.find((r) => r.id === building?.residenceId);

  const [isEditModalVisible, setEditModalVisible] = useState(false);
  const [isAddAptVisible, setAddAptVisible] = useState(false);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [isExportModalVisible, setExportModalVisible] = useState(false);
  const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
    visible: false,
    message: '',
    type: 'success'
  });

  // Form states
  const [editName, setEditName] = useState(building?.name || "");
  const [editFloors, setEditFloors] = useState(building?.floors.toString() || "");
  const [editAptCount, setEditAptCount] = useState(building?.totalApartments.toString() || "");
  const [editManagerName, setEditManagerName] = useState(building?.managerName || "");
  const [editManagerPhone, setEditManagerPhone] = useState(building?.managerPhone || "");
  const [editImage, setEditImage] = useState<string | null>(building?.image || null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [syndicAmount, setSyndicAmount] = useState(building?.syndicAmount?.toString() || "");

  const [newUnitNum, setNewUnitNum] = useState("");
  const [newTenant, setNewTenant] = useState("");
  const [newTenantContact, setNewTenantContact] = useState("");
  const [newFloor, setNewFloor] = useState("0");
  const [newFrequency, setNewFrequency] = useState<PaymentFrequency>("Monthly");
  const [newPaymentMethod, setNewPaymentMethod] = useState<PaymentMethod>(DEFAULT_PAYMENT_METHOD);
  const [newSyndicFee, setNewSyndicFee] = useState(building?.syndicAmount?.toString() || "");
  const [addRent, setAddRent] = useState(false);
  const [newRentFee, setNewRentFee] = useState("");
  const [newIsVacant, setNewIsVacant] = useState(false);
  const [newContractStartDate, setNewContractStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [newContractEndDate, setNewContractEndDate] = useState("");
  const [newContractFileUri, setNewContractFileUri] = useState<string | null>(null);
  const [newContractFileName, setNewContractFileName] = useState<string | null>(null);
  const [activeDatePicker, setActiveDatePicker] = useState<"start" | "end" | null>(null);
  const [tempDate, setTempDate] = useState(new Date().toISOString().split("T")[0]);
  const [floorMenuVisible, setFloorMenuVisible] = useState(false);
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [excelFeedback, setExcelFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
  const [excelBusy, setExcelBusy] = useState(false);
  const [excelUseSyndicFromFile, setExcelUseSyndicFromFile] = useState(true);

  if (!building) return null;

  const handleUpdate = () => {
    if (!editName) return;
    updateBuilding({
      ...building,
      name: editName,
      floors: parseInt(editFloors) || building.floors,
      totalApartments: parseInt(editAptCount) || building.totalApartments,
      managerName: editManagerName,
      managerPhone: editManagerPhone,
      address: residence?.address || building.address,
      image: editImage,
      syndicAmount: parseFloat(syndicAmount) || 0
    });
    setEditModalVisible(false);
    showSnackbar(i18n.t("buildings.buildingUpdated"));
  };

  const pickImage = async () => {
    if (uploadingImage) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (result.canceled) return;

    const previous = editImage;
    const localUri = result.assets[0].uri;
    setEditImage(localUri);
    setUploadingImage(true);
    try {
      const { secure_url } = await uploadImageAsync(localUri);
      setEditImage(secure_url);
    } catch (e) {
      console.error("Building detail image upload failed:", e);
      setEditImage(previous);
      setNotification({
        visible: true,
        message: i18n.t("errors.uploadFailed"),
        type: "error",
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDelete = () => {
    deleteBuilding(building.id);
    setDeleteDialogVisible(false);
    navigation.goBack();
  };

  const handleAddApt = () => {
    if (!newUnitNum.trim()) {
      showSnackbar(i18n.t('errors.fieldRequired', { field: i18n.t('buildings.unitNumberLabel') }), 'error');
      return;
    }

    const processAdd = async () => {
      // Uniqueness check: unit numbers within this building
      const isDuplicate = buildingApartments.some(a => a.unitNumber.toLowerCase() === newUnitNum.trim().toLowerCase());
      if (isDuplicate) {
        setNotification({ visible: true, message: i18n.t('errors.alreadyExists', { name: newUnitNum.trim() }), type: 'error' });
        return;
      }

      const syndic = parseFloat(newSyndicFee) || 0;
      const rent = addRent ? (parseFloat(newRentFee) || 0) : 0;
      const total = syndic + rent;
      const contractDates = resolveFormContractDates(
        newContractStartDate,
        newContractEndDate,
        new Date().toISOString()
      );

      try {
        await addApartment({
          id: `apt-${Date.now()}`,
          buildingId: building.id,
          unitNumber: newUnitNum,
          tenantName: newIsVacant ? "" : newTenant,
          tenantContact: newIsVacant ? "" : newTenantContact,
          status: (newIsVacant || !newTenant.trim()) ? "Vacant" : "Occupied",
          floor: parseInt(newFloor) || 1,
          paymentFrequency: newFrequency,
          monthlyFee: total,
          yearlyFee: total * 12,
          hasSplitFees: addRent,
          syndicFees: syndic,
          rentFees: rent,
          contractStartDate: contractDates.contractStartDate,
          contractEndDate: contractDates.contractEndDate,
          contractFileUri: newContractFileUri || undefined,
          preferredPaymentMethod: newPaymentMethod,
        });
      } catch (e: any) {
        showSnackbar(e?.message || "Limite appartements atteinte", 'error');
        return;
      }
      setNewUnitNum("");
      setNewTenant("");
      setNewTenantContact("");
      setNewFloor("0");
      setNewFrequency("Monthly");
      setNewPaymentMethod(DEFAULT_PAYMENT_METHOD);
      setNewSyndicFee(building?.syndicAmount?.toString() || "");
      setAddRent(false);
      setNewRentFee("");
      setNewIsVacant(false);
      setNewContractStartDate(new Date().toISOString().split("T")[0]);
      setNewContractEndDate("");
      setNewContractFileUri(null);
      setNewContractFileName(null);
      setAddAptVisible(false);
      showSnackbar(i18n.t("apartments.unitAddedSuccessfully"));
    };

    const syndicInt = parseFloat(newSyndicFee);
    const rentInt = parseFloat(newRentFee);

    if (isNaN(syndicInt) || syndicInt < 0) {
      showSnackbar(i18n.t('errors.fieldRequired', { field: i18n.t('splitFees.syndicFees') }), 'error');
      return;
    }
    if (addRent && (isNaN(rentInt) || rentInt < 0)) {
      showSnackbar(i18n.t('errors.fieldRequired', { field: i18n.t('splitFees.rentFees') }), 'error');
      return;
    }

    if (!newIsVacant && !newTenant.trim()) {
      showSnackbar(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.tenant') }), 'error');
      return;
    }
    if (!newIsVacant && !newTenantContact.trim()) {
      showSnackbar(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.contact') }), 'error');
      return;
    }

    const contractDates = resolveFormContractDates(
      newContractStartDate,
      newContractEndDate,
      new Date().toISOString()
    );
    const startDate = new Date(contractDates.contractStartDate);
    const endDate = new Date(contractDates.contractEndDate);
    if (startDate > endDate) {
      showSnackbar(i18n.t('errors.invalidContractDates'), 'error');
      return;
    }

    if (!newIsVacant && !newTenant.trim()) {
      if (Platform.OS === 'web') {
        const confirmed = window.confirm(`${i18n.t('apartments.isVacantConfirmationTitle')}\n\n${i18n.t('apartments.isVacantConfirmationMessage')}`);
        if (confirmed) processAdd();
      } else {
        Alert.alert(
          i18n.t('apartments.isVacantConfirmationTitle'),
          i18n.t('apartments.isVacantConfirmationMessage'),
          [
            { text: i18n.t('common.cancel'), style: 'cancel' },
            { text: i18n.t('common.confirm'), onPress: processAdd }
          ]
        );
      }
    } else {
      processAdd();
    }
  };

  const handleBulkImportApts = async () => {
    if (!building) return;
    setExcelFeedback(null);
    setExcelBusy(true);
    try {
      const workbook = await pickAndReadWorkbook();
      if (!workbook) return;

      const parsedForm = parseFloat(newSyndicFee);
      const formSyndicAmount = Number.isFinite(parsedForm) && parsedForm >= 0
        ? parsedForm
        : (building.syndicAmount || 0);

      const { items, errors, duplicates } = parseApartmentImport(workbook, {
        buildings,
        apartments,
        fallbackBuildingId: building.id,
        preferredPaymentMethod: DEFAULT_PAYMENT_METHOD,
        formSyndicAmount,
        useExcelSyndicAmount: excelUseSyndicFromFile,
      });

      if (errors.length > 0) {
        showExcelImportErrors(errors);
        setExcelFeedback({ type: 'error', message: formatImportErrors(errors) });
        return;
      }

      if (items.length > 0) {
        try {
          await bulkAddApartments(items);
        } catch (quotaErr: any) {
          const msg = quotaErr?.message || "Limite appartements atteinte";
          setExcelFeedback({ type: 'error', message: msg });
          setNotification({ visible: true, message: msg, type: 'error' });
          return;
        }
        setAddAptVisible(false);
        setIsBulkMode(false);
        setExcelFeedback(null);
        const msg = i18n.t("apartments.importSuccess", { count: items.length });
        const detail = duplicates.length > 0 ? ` (${duplicates.length} ${i18n.t('errors.ignoredDuplicates')})` : "";
        setNotification({ visible: true, message: msg + detail, type: 'success' });
      } else if (duplicates.length > 0) {
        const msg = i18n.t('errors.allDuplicates', { count: duplicates.length });
        setExcelFeedback({ type: 'error', message: msg });
        setNotification({ visible: true, message: msg, type: 'error' });
      } else {
        const msg = i18n.t('errors.excelNoValidRows');
        setExcelFeedback({ type: 'error', message: msg });
        setNotification({ visible: true, message: msg, type: 'error' });
      }
    } catch (e: any) {
      console.error("Bulk Import Error:", e);
      const msg = `${i18n.t('errors.importError')}: ${e.message}`;
      setExcelFeedback({ type: 'error', message: msg });
      setNotification({ visible: true, message: msg, type: 'error' });
    } finally {
      setExcelBusy(false);
    }
  };

  const handleFileUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });

      if (!result.canceled) {
        setNewContractFileUri(result.assets[0].uri);
        setNewContractFileName(result.assets[0].name);
        showSnackbar(i18n.t('common.success'), 'success');
      }
    } catch (error) {
      console.error("File Pick Error:", error);
      showSnackbar(i18n.t('errors.importError'), 'error');
    }
  };

  const showSnackbar = (msg: string, type: 'success' | 'error' = 'success') => {
    setNotification({ visible: true, message: msg, type });
  };

  const handlePrintApartmentPDF = async (apt: Apartment) => {
    try {
      const aptPayments = payments.filter(p => p.apartmentId === apt.id);
      const unpaidPayments = aptPayments.filter(p => p.status !== 'Paid');
      const bld = buildings.find(b => b.id === apt.buildingId);
      const res = residences.find(r => r.id === bld?.residenceId);
      const invoicesToGenerate: Array<{
        tenantName: string; unitNumber: string; amount: number; period: string;
        residenceName: string; buildingName: string;
        syndicAmount?: number; rentAmount?: number; isPaid: boolean;
      }> = [];

      const makeEntry = (amount: number, period: string, isPaid: boolean) => ({
        tenantName: apt.tenantName || 'Unité vacante',
        unitNumber: apt.unitNumber,
        amount,
        period,
        residenceName: res?.name || 'Résidence',
        buildingName: bld?.name || 'Immeuble',
        syndicAmount: apt.hasSplitFees ? apt.syndicFees : amount,
        rentAmount: apt.hasSplitFees ? apt.rentFees : 0,
        isPaid,
      });

      if (unpaidPayments.length > 0) {
        // All unpaid periods → FACTURE / NON PAYÉ
        unpaidPayments.forEach(p => {
          const total = apt.hasSplitFees ? (apt.syndicFees + apt.rentFees) : p.amount;
          invoicesToGenerate.push(makeEntry(total, p.period, false));
        });
      } else {
        // All paid → only current month/year → REÇU / PAYÉ
        const now = new Date();
        const currentMonthFR = now.toLocaleString('fr-FR', { month: 'long' }).toLowerCase();
        const currentYear = now.getFullYear().toString();
        const currentPaid = aptPayments.find(p =>
          p.status === 'Paid' && (
            (p.period.toLowerCase().includes(currentMonthFR) && p.period.includes(currentYear)) ||
            p.period.trim() === currentYear
          )
        ) || aptPayments.filter(p => p.status === 'Paid').slice(-1)[0];

        if (currentPaid) {
          const total = apt.hasSplitFees ? (apt.syndicFees + apt.rentFees) : currentPaid.amount;
          invoicesToGenerate.push(makeEntry(total, currentPaid.period, true));
        } else {
          // No payments yet - generate a placeholder unpaid for the current period
          const defaultPeriod = apt.paymentFrequency === 'Yearly'
            ? currentYear
            : `${currentMonthFR.charAt(0).toUpperCase() + currentMonthFR.slice(1)} ${currentYear}`;
          const total = apt.hasSplitFees ? (apt.syndicFees + apt.rentFees) : apt.monthlyFee;
          invoicesToGenerate.push(makeEntry(total, defaultPeriod, false));
        }
      }

      if (invoicesToGenerate.length === 0) {
        showSnackbar('Aucun document à générer', 'error');
        return;
      }
      showSnackbar(i18n.t('apartments.generatingInvoice'));
      if (invoicesToGenerate.length === 1) {
        const inv = invoicesToGenerate[0];
        await ExportService.generateFactor(
          inv.tenantName, inv.unitNumber, inv.amount, inv.period,
          inv.residenceName, inv.buildingName,
          { syndicAmount: inv.syndicAmount, rentAmount: inv.rentAmount },
          inv.isPaid
        );
      } else {
        await ExportService.generateBulkFactors(invoicesToGenerate);
      }
      showSnackbar(i18n.t('apartments.invoiceGenerated'));
    } catch (err: any) {
      console.error('PDF gen error:', err);
      showSnackbar(`Erreur: ${err.message}`, 'error');
    }
  };

  const handleDownload = () => {
    setExportModalVisible(true);
  };

  const confirmExport = async (format: "PDF" | "CSV") => {
    setExportModalVisible(false);
    try {
      if (format === "PDF") {
        const columns = ["unitNumber", "tenantName", "status", "monthlyFee"];
        await ExportService.exportToPDF(
          `${building.name} - ${i18n.t("nav.units")} `,
          buildingApartments,
          columns,
        );
      } else {
        const exportData = buildingApartments.map(a => ({ ...a, buildingName: building.name }));
        const columns = ["buildingName", "unitNumber", "tenantName", "paymentFrequency", "monthlyFee"];
        await ExportService.exportToExcel(
          `${building.name.replace(/\s/g, "_")}_appartements`,
          exportData,
          columns,
        );
      }
    } catch (error) {
      console.error("Export error:", error);
      showSnackbar("Export failed");
    }
  };

  const occupiedCount = buildingApartments.filter((a) => a.status === "Occupied").length;
  const totalCapacity = building.totalApartments > 0 ? building.totalApartments : buildingApartments.length;
  const occupancyRate = totalCapacity > 0 ? Math.round((occupiedCount / totalCapacity) * 100) : 0;

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={building.name}
        onBack={() => navigation.goBack()}
        right={
          <View style={{ flexDirection: "row" }}>
            <IconButton
              icon="pencil-outline"
              size={22}
              iconColor="white"
              onPress={() => {
                setEditName(building.name);
                setEditFloors(building.floors.toString());
                setEditAptCount(building.totalApartments.toString());
                setEditManagerName(building.managerName || "");
                setEditManagerPhone(building.managerPhone || "");
                setEditImage(building.image || null);
                setSyndicAmount(building.syndicAmount?.toString() || "");
                setEditModalVisible(true);
              }}
            />
            <IconButton
              icon="delete-outline"
              size={22}
              iconColor="white"
              onPress={() => setDeleteDialogVisible(true)}
            />
          </View>
        }
      />
      <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}
        >
          <View style={styles.content}>
            <View style={styles.webContainer}>
              {/* Summary Metrics (Widget Style) */}
              <Surface style={[styles.summaryCard, !isMobile && styles.webSummaryCard]} elevation={2}>
                <View style={[styles.summaryStats, !isMobile && styles.summaryStatsDesktop]}>
                  <View style={[styles.statWidget, styles.horizontalWidget]}>
                    <View style={[styles.statIconBox, isMobile && styles.mobileStatIconBox]}>
                      <MaterialCommunityIcons name="office-building" size={isMobile ? 22 : 26} color={Colors.secondary} />
                    </View>
                    <View style={styles.statTextCol}>
                      <Text style={styles.statLabel}>{i18n.t("buildings.units")}</Text>
                      <CountUpText
                        value={building.actualApartmentsCount || 0}
                        style={[styles.statValue, { color: Colors.secondary, fontSize: isMobile ? 16 : 20 }]}
                      />
                      {!isMobile && <Text style={styles.statSub}>Total Appartements</Text>}
                    </View>
                  </View>

                  {isMobile ? <View style={styles.dividerVertical} /> : <View style={styles.webDividerVertical} />}

                  {/* Occupancy */}
                  <View style={[styles.statWidget, styles.horizontalWidget]}>
                    <View style={[styles.statIconBox, isMobile && styles.mobileStatIconBox]}>
                      <MaterialCommunityIcons name="account-group" size={isMobile ? 22 : 26} color={Colors.secondary} />
                    </View>
                    <View style={styles.statTextCol}>
                      <Text style={styles.statLabel}>Occupation</Text>
                      <CountUpText
                        value={occupancyRate}
                        suffix="%"
                        style={[styles.statValue, { color: Colors.secondary, fontSize: isMobile ? 16 : 20 }]}
                      />
                      {!isMobile && <Text style={styles.statSub}>{occupiedCount} Occupés</Text>}
                    </View>
                  </View>

                  {isMobile ? <View style={styles.dividerVertical} /> : <View style={styles.webDividerVertical} />}

                  {/* Revenue */}
                  <View style={[styles.statWidget, styles.horizontalWidget]}>
                    <View style={[styles.statIconBox, isMobile && styles.mobileStatIconBox]}>
                      <MaterialCommunityIcons name="trending-up" size={isMobile ? 22 : 26} color={Colors.success} />
                    </View>
                    <View style={styles.statTextCol}>
                      <Text style={styles.statLabel}>{i18n.t('financial.revenue')}</Text>
                      <CountUpText
                        value={(building as any).financials.totalRevenue}
                        prefix="+"
                        suffix=" MAD"
                        style={[styles.statValue, { color: Colors.success, fontSize: isMobile ? 13 : 18 }]}
                      />
                      {!isMobile && <Text style={styles.statSub}>{i18n.t('financial.paid')}</Text>}
                    </View>
                  </View>
                </View>
              </Surface>

              {/* Quick Actions */}
              <View style={styles.section}>
                <Text variant="titleMedium" style={styles.sectionTitle}>
                  {i18n.t("buildings.buildingAnalytics")}
                </Text>
                <View style={styles.actionGrid}>
                  <ActionCard
                    icon="finance"
                    label={i18n.t("residenceDetail.financials")}
                    color="#4CAF50"
                    onPress={() => navigation.navigate("Financial", { buildingId: building.id })}
                  />
                  <ActionCard
                    icon="receipt"
                    label={i18n.t("residenceDetail.incidents")}
                    color="#FF9800"
                    onPress={() =>
                      navigation.navigate("Expenses", { buildingId: building.id })
                    }
                  />
                  <ActionCard
                    icon="file-download"
                    label={i18n.t("residenceDetail.export")}
                    color="#9C27B0"
                    onPress={handleDownload}
                  />
                </View>
              </View>

              {/* Details Section (Detail) - Now on top on PC too */}
              <View style={styles.section}>
                <Text variant="titleMedium" style={styles.sectionTitle}>
                  {i18n.t("common.details")}
                </Text>
                <Surface style={styles.infoCard} elevation={1}>
                  <InfoRow icon="map-marker" text={residence?.address || "-"} />
                  <InfoRow icon="office-building" text={`${i18n.t("buildings.residenceLabel")}: ${residence?.name} `} />
                  <InfoRow icon="stairs" text={`${building.floors} ${i18n.t("buildings.floors")} `} />
                  <InfoRow icon="door" text={`${building.totalApartments} ${i18n.t("buildings.totalApartments")} (Capacité)`} />
                  {building.managerName && <InfoRow icon="account-tie" text={`${i18n.t("buildings.managerName")}: ${building.managerName} `} />}
                  {building.managerPhone && (
                    <TouchableOpacity onPress={() => showSnackbar(i18n.t("apartments.calling"))}>
                      <InfoRow icon="phone" text={building.managerPhone} highlight />
                    </TouchableOpacity>
                  )}
                </Surface>
              </View>

              {/* Units List (Appartements) - Now on bottom */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text variant="titleMedium" style={styles.sectionTitle}>
                    {i18n.t("buildings.unitsTitle")}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      navigation.navigate("Apartments", {
                        buildingId: building.id,
                      })
                    }
                  >
                    <Text style={styles.seeAll}>
                      {i18n.t("residenceDetail.seeAll")}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Payment Management Button */}
                <Surface style={styles.paymentManagementCard} elevation={2}>
                  <TouchableOpacity
                    style={styles.paymentManagementButton}
                    onPress={() =>
                      navigation.navigate("BuildingPaymentScreen", paymentManagementParams({
                        buildingId: building.id,
                        residenceId: building.residenceId || null,
                      }))
                    }
                  >
                    <View style={styles.paymentButtonIcon}>
                      <MaterialCommunityIcons
                        name="credit-card-multiple-outline"
                        size={28}
                        color="#fff"
                      />
                    </View>
                    <View style={styles.paymentButtonContent}>
                      <Text
                        variant="titleMedium"
                        style={styles.paymentButtonTitle}
                      >
                        Gestion des Paiements
                      </Text>
                      <Text
                        variant="bodySmall"
                        style={styles.paymentButtonSubtitle}
                      >
                        Gérer les paiements de tous les appartements
                      </Text>
                    </View>
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={24}
                      color={Colors.primary}
                    />
                  </TouchableOpacity>
                </Surface>

                <View style={[styles.aptGrid, isMobile && styles.mobileAptGrid]}>
                  {buildingApartments.slice(0, 5).map((apt) => {
                    const focus = getUnitFocusStatus(apt, payments);
                    const isLate = focus === "late";
                    const isTooLate = focus === "too_late";
                    const accentColor = isLate
                      ? Colors.error
                      : isTooLate
                        ? "#111111"
                        : (apt.status === "Occupied" ? Colors.success : Colors.textSecondary);
                    const statusLabel = isLate
                      ? i18n.t("financial.late").toUpperCase()
                      : isTooLate
                        ? i18n.t("financial.tooLate").toUpperCase()
                        : (apt.status === "Occupied" ? "Occupé" : "Vacant");
                    return (
                      <Card
                        key={apt.id}
                        style={[
                          styles.aptCard,
                          isMobile && styles.mobileAptCard,
                          isLate && styles.lateAptCard,
                          isTooLate && styles.tooLateAptCard,
                        ]}
                        onPress={() =>
                          navigation.navigate("ApartmentDetail", {
                            apartmentId: apt.id,
                          })
                        }
                      >
                        <Card.Content style={[styles.aptContent, isMobile && styles.mobileAptContent]}>
                          <View style={[styles.aptHeader, isMobile && styles.mobileAptHeader]}>
                            <>
                              <Text
                                variant="titleMedium"
                                style={{ fontWeight: "bold", color: accentColor }}
                              >
                                {apt.unitNumber}
                              </Text>
                              <Chip
                                style={{
                                  backgroundColor: (isLate || isTooLate)
                                    ? accentColor
                                    : (apt.status === "Occupied" ? Colors.success + "20" : "#EEE"),
                                  height: 20,
                                }}
                                textStyle={{
                                  color: (isLate || isTooLate) ? "white" : accentColor,
                                  fontSize: 9,
                                  fontWeight: "bold",
                                  lineHeight: 12
                                }}
                              >
                                {statusLabel}
                              </Chip>
                            </>
                          </View>
                          <Text
                            variant="bodySmall"
                            numberOfLines={1}
                            style={{ color: (isLate || isTooLate) ? accentColor : Colors.textSecondary, marginTop: 4, textAlign: isMobile ? 'center' : 'left', fontWeight: (isLate || isTooLate) ? "bold" : "normal" }}
                          >
                            {(isLate || isTooLate) ? "⚠️ Voir Détails" : (apt.tenantName || "Vacant")}
                          </Text>
                          {!isMobile && (
                            <Text variant="bodySmall" style={{ color: Colors.textTertiary }}>
                              Etage {apt.floor}
                            </Text>
                          )}
                          <TouchableOpacity
                            onPress={(e) => { e.stopPropagation?.(); handlePrintApartmentPDF(apt); }}
                            style={{
                              marginTop: 6,
                              alignSelf: isMobile ? 'center' : 'flex-end',
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 4,
                              backgroundColor: payments.filter(p => p.apartmentId === apt.id).some(p => p.status !== 'Paid')
                                ? Colors.error + '15'
                                : Colors.success + '15',
                              paddingHorizontal: 8,
                              paddingVertical: 4,
                              borderRadius: 8,
                            }}
                          >
                            <MaterialCommunityIcons
                              name="file-pdf-box"
                              size={16}
                              color={
                                payments.filter(p => p.apartmentId === apt.id).some(p => p.status !== 'Paid')
                                  ? Colors.error
                                  : Colors.success
                              }
                            />
                            <Text
                              variant="labelSmall"
                              style={{
                                color: payments.filter(p => p.apartmentId === apt.id).some(p => p.status !== 'Paid')
                                  ? Colors.error
                                  : Colors.success,
                                fontWeight: 'bold',
                                fontSize: 9,
                              }}
                            >
                              {payments.filter(p => p.apartmentId === apt.id).some(p => p.status !== 'Paid')
                                ? 'Facture'
                                : 'Reçu'}
                            </Text>
                          </TouchableOpacity>
                        </Card.Content>
                      </Card>
                    );
                  })}
                </View>

              </View>
            </View>
          </View>
        </ScrollView>
        <FAB
          icon="plus"
          style={styles.fab}
          onPress={() => {
            setNewSyndicFee(building?.syndicAmount?.toString() || "");
            setAddAptVisible(true);
          }}
          color="white"
          label={i18n.t("buildings.addApartment")}
        />
      </SafeAreaView>

      {/* Modals */}
      <Portal>
        <Modal
          visible={isEditModalVisible}
          onDismiss={() => setEditModalVisible(false)}
          contentContainerStyle={styles.modal}
        >
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: formScrollMaxH }} keyboardShouldPersistTaps="handled">
            <Text variant="titleLarge" style={styles.modalMainTitle}>
              {i18n.t("buildings.editBuilding")}
            </Text>

            {editImage ? (
              <TouchableOpacity onPress={pickImage} disabled={uploadingImage} style={{ marginBottom: 15, alignItems: 'center' }}>
                <View style={{ width: '100%', height: 150, borderRadius: 12, overflow: 'hidden' }}>
                  <Image key={editImage} source={{ uri: editImage }} style={{ width: '100%', height: 150, borderRadius: 12 }} />
                  {uploadingImage && (
                    <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' }}>
                      <ActivityIndicator color="#fff" />
                      <Text style={{ color: '#fff', marginTop: 8, fontSize: 12 }}>{i18n.t('common.uploadingPhoto')}</Text>
                    </View>
                  )}
                </View>
                <Text style={{ marginTop: 5, color: Colors.primary }}>{i18n.t('residences.changePhoto')}</Text>
              </TouchableOpacity>
            ) : (
              <Button icon="camera" mode="outlined" onPress={pickImage} loading={uploadingImage} disabled={uploadingImage} style={{ marginBottom: 15 }}>
                {i18n.t('residences.addOptionalPhoto')}
              </Button>
            )}

            <TextInput
              label={i18n.t("buildings.buildingNameLabel")}
              value={editName}
              onChangeText={setEditName}
              mode="outlined"
              style={styles.input}
              dense
            />
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
              <TextInput
                label={i18n.t('buildings.floors')}
                value={editFloors}
                onChangeText={setEditFloors}
                style={{ flex: 1 }}
                mode="outlined"
                keyboardType="numeric"
                dense
              />
              <TextInput
                label={i18n.t('buildings.totalApartments')}
                value={editAptCount}
                onChangeText={setEditAptCount}
                style={{ flex: 1 }}
                mode="outlined"
                keyboardType="numeric"
                dense
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
              <TextInput
                label={i18n.t('buildings.managerName')}
                value={editManagerName}
                onChangeText={setEditManagerName}
                style={{ flex: 1 }}
                mode="outlined"
                dense
              />
              <TextInput
                label={i18n.t('buildings.managerPhone')}
                value={editManagerPhone}
                onChangeText={setEditManagerPhone}
                style={{ flex: 1 }}
                mode="outlined"
                keyboardType="phone-pad"
                dense
              />
            </View>

            <TextInput
              label={i18n.t('buildings.syndicAmount')}
              value={syndicAmount}
              onChangeText={setSyndicAmount}
              style={styles.input}
              mode="outlined"
              keyboardType="numeric"
              dense
            />

            <Button
              mode="contained"
              onPress={handleUpdate}
              style={styles.modalBtn}
              disabled={uploadingImage}
              loading={uploadingImage}
            >
              {i18n.t("common.update")}
            </Button>
            <Button
              onPress={() => setEditModalVisible(false)}
              textColor="#666"
              style={{ marginTop: 10 }}
            >
              {i18n.t("common.cancel")}
            </Button>
          </ScrollView>
        </Modal>

        <Modal
          visible={isAddAptVisible}
          onDismiss={() => {
            setAddAptVisible(false);
            setIsBulkMode(false);
            setNewUnitNum("");
            setNewTenant("");
            setNewTenantContact("");
            setNewSyndicFee(building?.syndicAmount?.toString() || "");
            setAddRent(false);
            setNewRentFee("");
          }}
          contentContainerStyle={styles.modal}
        >
          <View style={styles.modalTabs}>
            <TouchableOpacity onPress={() => setIsBulkMode(false)} style={[styles.modalTab, !isBulkMode && styles.activeTab]}>
              <Text style={[styles.tabText, !isBulkMode && styles.activeTabText]}>{i18n.t('residences.singleAdd')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setIsBulkMode(true)} style={[styles.modalTab, isBulkMode && styles.activeTab]}>
              <Text style={[styles.tabText, isBulkMode && styles.activeTabText]}>{i18n.t('residences.bulkImport')}</Text>
            </TouchableOpacity>
          </View>

          <Text variant="titleLarge" style={styles.modalMainTitle}>
            {isBulkMode ? i18n.t('residences.importExcelFile') : i18n.t("buildings.addApartment")}
          </Text>

          {!isBulkMode ? (
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: formScrollMaxH }} keyboardShouldPersistTaps="handled">
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 6 }}>
                <TextInput
                  label={i18n.t("buildings.unitNumberLabel")}
                  value={newUnitNum}
                  onChangeText={setNewUnitNum}
                  style={{ flex: 1 }}
                  mode="outlined"
                  keyboardType="numeric"
                  dense
                />
                <View style={{ flex: 1 }}>
                  <Menu
                    visible={floorMenuVisible}
                    onDismiss={() => setFloorMenuVisible(false)}
                    anchor={
                      <TouchableOpacity onPress={() => setFloorMenuVisible(true)}>
                        <TextInput
                          label={i18n.t("buildings.floor")}
                          value={newFloor === '0' ? 'RDC' : `Étage ${newFloor}`}
                          style={{ flex: 1 }}
                          mode="outlined"
                          editable={false}
                          pointerEvents="none"
                          dense
                          right={<TextInput.Icon icon="chevron-down" />}
                        />
                      </TouchableOpacity>
                    }
                  >
                    {Array.from({ length: (building.floors || 0) + 1 }, (_, i) => (
                      <Menu.Item
                        key={i}
                        onPress={() => {
                          setNewFloor(i.toString());
                          setFloorMenuVisible(false);
                        }}
                        title={i === 0 ? 'RDC' : `Étage ${i}`}
                      />
                    ))}
                  </Menu>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, justifyContent: 'space-between' }}>
                <Text variant="bodyMedium">{i18n.t('apartments.markAsVacant')}</Text>
                <Switch value={newIsVacant} onValueChange={setNewIsVacant} color={Colors.primary} style={{ transform: [{ scale: 0.8 }] }} />
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 6 }}>
                <TextInput
                  label={i18n.t("buildings.tenantNameLabel")}
                  value={newTenant}
                  onChangeText={setNewTenant}
                  style={[styles.input, { flex: 1, marginBottom: 0 }, newIsVacant && { opacity: 0.5 }]}
                  mode="outlined"
                  disabled={newIsVacant}
                  dense
                />
                <TextInput
                  label={i18n.t("apartments.contact")}
                  value={newTenantContact}
                  onChangeText={setNewTenantContact}
                  style={[styles.input, { flex: 1, marginBottom: 0 }, newIsVacant && { opacity: 0.5 }]}
                  mode="outlined"
                  keyboardType="phone-pad"
                  disabled={newIsVacant}
                  dense
                />
              </View>

              <TextInput
                label={i18n.t('splitFees.syndicFees')}
                value={newSyndicFee}
                onChangeText={setNewSyndicFee}
                style={[styles.input, { marginBottom: 4 }]}
                mode="outlined"
                keyboardType="numeric"
                placeholder="Syndic"
                dense
              />
              <Text variant="labelSmall" style={{ color: Colors.textSecondary, marginBottom: 8, marginLeft: 4 }}>
                {parseFloat(newSyndicFee) === building.syndicAmount
                  ? i18n.t('apartments.usingBuildingDefault')
                  : i18n.t('apartments.customFee')}
              </Text>

              {/* Add Rent Checkbox */}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, marginTop: 5 }}>
                <Checkbox.Android
                  status={addRent ? 'checked' : 'unchecked'}
                  onPress={() => setAddRent(!addRent)}
                  color={Colors.primary}
                />
                <Text variant="bodyMedium" style={{ marginLeft: 8 }}>{i18n.t('splitFees.addRentFees')}</Text>
              </View>

              {addRent && (
                <View>
                  <TextInput
                    label={i18n.t('splitFees.rentFees')}
                    value={newRentFee}
                    onChangeText={setNewRentFee}
                    style={[styles.input, { marginBottom: 8 }]}
                    mode="outlined"
                    keyboardType="numeric"
                    placeholder="Loyer"
                    dense
                  />
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: Colors.primary + '15',
                    padding: 10,
                    borderRadius: 8,
                    marginBottom: 8
                  }}>
                    <Text variant="bodySmall">{i18n.t('splitFees.totalAmount')} ({newFrequency === 'Yearly' ? i18n.t('financial.yearly') : i18n.t('financial.monthly')})</Text>
                    <Text variant="titleSmall" style={{ fontWeight: 'bold', color: Colors.primary }}>
                      {(((parseFloat(newSyndicFee) || 0) + (parseFloat(newRentFee) || 0)) * (newFrequency === 'Yearly' ? 12 : 1)).toLocaleString()} MAD
                    </Text>
                  </View>
                </View>
              )}

              <View style={{ flexDirection: "row", gap: 12, marginBottom: 6, alignItems: "flex-start" }}>
                <View style={{ flex: 1, minWidth: 140 }}>
                  <Text variant="labelSmall" style={{ color: "#666", marginBottom: 4, fontSize: 11, fontWeight: "600" }}>
                    {i18n.t("apartments.paymentFrequency")}
                  </Text>
                  <Surface style={{ flexDirection: "row", padding: 3, borderRadius: 8, backgroundColor: "#f0f0f0" }}>
                    <TouchableOpacity
                      onPress={() => setNewFrequency("Monthly")}
                      style={{
                        flex: 1,
                        paddingVertical: 6,
                        alignItems: "center",
                        borderRadius: 6,
                        backgroundColor: newFrequency === "Monthly" ? Colors.primary : "transparent",
                      }}
                    >
                      <Text style={{ color: newFrequency === "Monthly" ? "white" : "#666", fontWeight: "bold", fontSize: 11 }}>
                        {i18n.t("financial.monthly")}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setNewFrequency("Yearly")}
                      style={{
                        flex: 1,
                        paddingVertical: 6,
                        alignItems: "center",
                        borderRadius: 6,
                        backgroundColor: newFrequency === "Yearly" ? Colors.primary : "transparent",
                      }}
                    >
                      <Text style={{ color: newFrequency === "Yearly" ? "white" : "#666", fontWeight: "bold", fontSize: 11 }}>
                        {i18n.t("financial.yearly")}
                      </Text>
                    </TouchableOpacity>
                  </Surface>
                </View>
                <View style={{ flex: 1.4, minWidth: 160 }}>
                  <PaymentMethodPicker
                    value={newPaymentMethod}
                    onChange={setNewPaymentMethod}
                    compact
                  />
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end', marginBottom: 6 }}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => { setTempDate(newContractStartDate || new Date().toISOString().split("T")[0]); setActiveDatePicker("start"); }}>
                  <TextInput label={i18n.t('apartments.contractStart') + ' *'} value={newContractStartDate} mode="outlined" editable={false} pointerEvents="none" dense right={<TextInput.Icon icon="calendar" />} />
                </TouchableOpacity>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => { setTempDate(newContractEndDate || new Date().toISOString().split("T")[0]); setActiveDatePicker("end"); }}>
                  <TextInput label={i18n.t('apartments.contractEnd')} value={newContractEndDate} mode="outlined" editable={false} pointerEvents="none" dense right={<TextInput.Icon icon="calendar" />} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: Colors.primary, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', marginBottom: 2, backgroundColor: newContractFileUri ? Colors.primary + '10' : 'transparent' }}
                  onPress={handleFileUpload}
                >
                  <MaterialCommunityIcons name={newContractFileUri ? "file-check" : "file-upload-outline"} size={18} color={Colors.primary} />
                </TouchableOpacity>
              </View>
              <Text variant="labelSmall" style={{ color: Colors.textSecondary, marginBottom: 8, marginLeft: 4 }}>
                {i18n.t('apartments.contractEndHint')}
              </Text>
              <Button
                mode="contained"
                onPress={handleAddApt}
                style={styles.modalBtn}
                disabled={profileLoading}
                loading={profileLoading}
              >
                {profileLoading ? "Chargement profil…" : i18n.t("buildings.createUnit")}
              </Button>
            </ScrollView>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: formScrollMaxH }} keyboardShouldPersistTaps="handled">
            <View style={{ alignItems: "center", paddingVertical: 20 }}>
              <MaterialCommunityIcons name="file-excel" size={60} color={Colors.success} style={{ marginBottom: 15 }} />
              <Text style={{ textAlign: "center", color: "#666", marginBottom: 20 }}>
                {i18n.t("residences.uploadExcelMessage")} {'\n'}
                <Text style={{ fontWeight: "bold" }}>{i18n.t("apartments.excelColumns")}</Text>
              </Text>
              <Button
                mode="outlined"
                icon="download"
                onPress={() => downloadTemplate('apartments')}
                style={[styles.modalBtn, { width: "100%", marginBottom: 8 }]}
              >
                {i18n.t("residences.downloadTemplate")}
              </Button>
              <ExcelSyndicImportOptions
                syndicAmount={newSyndicFee}
                onChangeSyndicAmount={setNewSyndicFee}
                useExcelPrice={excelUseSyndicFromFile}
                onToggleUseExcel={() => setExcelUseSyndicFromFile((v) => !v)}
              />
              <ExcelImportBanner message={excelFeedback?.message} type={excelFeedback?.type} />
              <Button mode="contained" icon="upload" onPress={handleBulkImportApts} style={[styles.modalBtn, { width: "100%" }]} loading={excelBusy} disabled={excelBusy}>
                {i18n.t("residences.pickExcelFile")}
              </Button>
            </View>
            </ScrollView>
          )}
          <Button
            onPress={() => {
              setAddAptVisible(false);
              setIsBulkMode(false);
              setNewUnitNum("");
              setNewTenant("");
              setNewTenantContact("");
              setNewSyndicFee(building?.syndicAmount?.toString() || "");
              setAddRent(false);
              setNewRentFee("");
            }}
            textColor="#666"
            style={{ marginTop: 10 }}
          >
            {i18n.t("common.cancel")}
          </Button>
        </Modal>

        <DeleteConfirmationDialog
          visible={deleteDialogVisible}
          onDismiss={() => setDeleteDialogVisible(false)}
          onConfirm={handleDelete}
          title={i18n.t("buildings.deleteBuilding")}
          message={i18n.t("buildings.deleteConfirmation")}
        />

        <CenteredNotification
          visible={notification.visible}
          message={notification.message}
          type={notification.type}
          onDismiss={() => setNotification(prev => ({ ...prev, visible: false }))}
        />

        {/* Date Selector Modal */}
        <Modal visible={activeDatePicker !== null} onDismiss={() => setActiveDatePicker(null)} contentContainerStyle={styles.pickerModal}>
          <Text style={styles.pickerTitle}>{activeDatePicker === "start" ? i18n.t('apartments.contractStart') : i18n.t('apartments.contractEnd')}</Text>
          <View style={{ padding: 20 }}>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
              {/* Day */}
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, color: Colors.textSecondary, marginBottom: 5 }}>Jour</Text>
                <View style={{ height: 150, backgroundColor: '#F5F5F5', borderRadius: 8 }}>
                  <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map(d => {
                      const currentDay = parseInt(tempDate.split('-')[2]);
                      return (
                        <TouchableOpacity
                          key={d}
                          onPress={() => {
                            const parts = tempDate.split('-');
                            setTempDate(`${parts[0]}-${parts[1]}-${d.toString().padStart(2, '0')}`);
                          }}
                          style={{ padding: 10, alignItems: 'center', backgroundColor: currentDay === d ? Colors.primary + '20' : 'transparent' }}
                        >
                          <Text style={{ color: currentDay === d ? Colors.primary : '#333', fontWeight: currentDay === d ? 'bold' : 'normal' }}>{d}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>
              {/* Month */}
              <View style={{ flex: 1.5 }}>
                <Text style={{ fontSize: 12, color: Colors.textSecondary, marginBottom: 5 }}>Mois</Text>
                <View style={{ height: 150, backgroundColor: '#F5F5F5', borderRadius: 8 }}>
                  <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                    {["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Aoû", "Sep", "Oct", "Nov", "Déc"].map((m, i) => {
                      const currentMonth = parseInt(tempDate.split('-')[1]) - 1;
                      return (
                        <TouchableOpacity
                          key={i}
                          onPress={() => {
                            const parts = tempDate.split('-');
                            setTempDate(`${parts[0]}-${(i + 1).toString().padStart(2, '0')}-${parts[2]}`);
                          }}
                          style={{ padding: 10, alignItems: 'center', backgroundColor: currentMonth === i ? Colors.primary + '20' : 'transparent' }}
                        >
                          <Text style={{ color: currentMonth === i ? Colors.primary : '#333', fontWeight: currentMonth === i ? 'bold' : 'normal' }}>{m}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>
              {/* Year */}
              <View style={{ flex: 1.2 }}>
                <Text style={{ fontSize: 12, color: Colors.textSecondary, marginBottom: 5 }}>Année</Text>
                <View style={{ height: 150, backgroundColor: '#F5F5F5', borderRadius: 8 }}>
                  <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                    {[2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030].map(y => {
                      const currentYear = parseInt(tempDate.split('-')[0]);
                      return (
                        <TouchableOpacity
                          key={y}
                          onPress={() => {
                            const parts = tempDate.split('-');
                            setTempDate(`${y}-${parts[1]}-${parts[2]}`);
                          }}
                          style={{ padding: 10, alignItems: 'center', backgroundColor: currentYear === y ? Colors.primary + '20' : 'transparent' }}
                        >
                          <Text style={{ color: currentYear === y ? Colors.primary : '#333', fontWeight: currentYear === y ? 'bold' : 'normal' }}>{y}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>
            </View>
            <Button mode="contained" onPress={() => {
              if (activeDatePicker === "start") setNewContractStartDate(tempDate);
              else setNewContractEndDate(tempDate);
              setActiveDatePicker(null);
            }}>Confirmer</Button>
          </View>
        </Modal>
      </Portal>

      {/* Export Choice Modal */}
      <Portal>
        <Modal
          visible={isExportModalVisible}
          onDismiss={() => setExportModalVisible(false)}
          contentContainerStyle={styles.exportModal}
        >
          <View style={styles.exportIconHeader}>
            <MaterialCommunityIcons
              name="file-export-outline"
              size={48}
              color={Colors.primary}
            />
          </View>
          <Text variant="headlineSmall" style={styles.exportTitle}>
            {i18n.t("residenceDetail.export")}
          </Text>
          <Text style={styles.exportSubtitle}>
            {i18n.t("residences.pickFormat")}
          </Text>

          <View style={styles.exportOptions}>
            <TouchableOpacity
              style={styles.exportOption}
              onPress={() => confirmExport("PDF")}
            >
              <View
                style={[
                  styles.exportOptionIcon,
                  { backgroundColor: "#FFEBEE" },
                ]}
              >
                <MaterialCommunityIcons
                  name="file-pdf-box"
                  size={32}
                  color="#D32F2F"
                />
              </View>
              <Text style={styles.exportOptionText}>PDF Report</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.exportOption}
              onPress={() => confirmExport("CSV")}
            >
              <View
                style={[
                  styles.exportOptionIcon,
                  { backgroundColor: "#E8F5E9" },
                ]}
              >
                <MaterialCommunityIcons
                  name="file-excel"
                  size={32}
                  color="#2E7D32"
                />
              </View>
              <Text style={styles.exportOptionText}>CSV Data</Text>
            </TouchableOpacity>
          </View>

          <Button
            onPress={() => setExportModalVisible(false)}
            style={{ marginTop: 20 }}
          >
            {i18n.t("common.cancel")}
          </Button>
        </Modal>
      </Portal>

    </View>
  );
};

const ActionCard = ({ icon, label, color, onPress }: any) => {
  const styles = actionStyles;
  return (
    <TouchableOpacity style={styles.actionCard} onPress={onPress}>
      <View style={[styles.actionIcon, { backgroundColor: color + '15' }]}>
        <MaterialCommunityIcons name={icon} size={28} color={color} />
      </View>
      <Text variant="labelMedium" style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
};

const actionStyles = StyleSheet.create({
  actionCard: {
    width: 100,
    alignItems: 'center',
    paddingVertical: 15,
    backgroundColor: 'white',
    borderRadius: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionLabel: { color: Colors.textPrimary, textAlign: 'center', fontSize: 12, fontWeight: '500' },
});

const InfoRow = ({ icon, text, highlight = false }: any) => (
  <View style={infoRowStyles.infoRow}>
    <MaterialCommunityIcons name={icon} size={20} color={Colors.primary} />
    <Text style={[infoRowStyles.infoText, highlight && { color: Colors.primary, fontWeight: 'bold' }]}>{text}</Text>
  </View>
);

const infoRowStyles = StyleSheet.create({
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  infoText: { color: Colors.textPrimary, flex: 1, fontSize: 14 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10, alignItems: 'center' },
  webContainer: { width: '100%', maxWidth: 800 },
  summaryCard: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 20,
    padding: 12,
    marginBottom: 16,
    width: '100%',
  },
  webSummaryCard: { padding: 14 },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    gap: 12,
  },
  summaryStatsDesktop: {
    gap: 16,
  },
  statWidget: {
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: 'auto',
    paddingVertical: 2,
    minWidth: 0,
  },
  horizontalWidget: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statTextCol: {
    marginLeft: 8,
    minWidth: 0,
    flexShrink: 1,
  },
  statIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'white',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  mobileStatIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  statLabel: { color: Colors.textSecondary, fontSize: 10, fontWeight: '600', marginBottom: 1 },
  statValue: { fontWeight: 'bold', flexShrink: 1 },
  statSub: { fontSize: 10, color: Colors.textTertiary, marginTop: 1 },
  dividerVertical: { width: 1, height: 36, backgroundColor: '#EEE', marginHorizontal: 4 },
  webDividerVertical: { width: 1, height: 44, backgroundColor: '#F0F0F0', marginHorizontal: 8 },
  section: { marginBottom: 25, width: '100%' },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  sectionTitle: { fontWeight: "bold", color: Colors.textPrimary },
  seeAll: { color: Colors.primary, fontWeight: "600" },
  actionGrid: {
    flexDirection: "row",
    marginTop: 10,
    gap: 20,
    justifyContent: 'center'
  },
  infoCard: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 20,
    elevation: 1,
    width: '100%'
  },
  aptGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'flex-start' },
  mobileAptGrid: {},
  aptCard: {
    backgroundColor: "white",
    borderRadius: 16,
    marginBottom: 0,
    elevation: 2,
    width: Platform.OS === 'web' ? '31.5%' : '47.5%',
  },
  mobileAptCard: { width: '47.5%' },
  lateAptCard: { backgroundColor: "#FFF5F5", borderWidth: 2, borderColor: Colors.error },
  tooLateAptCard: { backgroundColor: "#F5F5F5", borderWidth: 2, borderColor: "#111111" },
  aptContent: { padding: 15 },
  mobileAptContent: { padding: 10, alignItems: 'center' },
  aptHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mobileAptHeader: { flexDirection: 'column', gap: 5 },
  addAptBtn: {
    marginTop: 10,
    borderRadius: 12,
    borderColor: Colors.primary,
  },
  paymentManagementCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    marginBottom: 20,
    overflow: "hidden",
  },
  paymentManagementButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  paymentButtonIcon: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  paymentButtonContent: {
    flex: 1,
  },
  paymentButtonTitle: {
    fontWeight: "bold",
    color: "#333",
  },
  paymentButtonSubtitle: {
    color: "#777",
    marginTop: 2,
  },
  modal: {
    backgroundColor: "white",
    padding: 20,
    marginHorizontal: 16,
    marginVertical: 16,
    borderRadius: 16,
    maxWidth: Platform.OS === "web" ? 680 : 560,
    width: "92%",
    alignSelf: "center",
  },
  modalMainTitle: { fontWeight: "bold", marginBottom: 10, color: "#1A1A1A", fontSize: 18 },
  input: { marginBottom: 6, backgroundColor: "white" },
  modalBtn: { borderRadius: 12, paddingVertical: 4, marginTop: 6 },
  modalTabs: { flexDirection: 'row', backgroundColor: '#F5F5F5', borderRadius: 10, padding: 3, marginBottom: 10 },
  modalTab: { flex: 1, paddingVertical: 6, alignItems: 'center', borderRadius: 8 },
    contractBox: {
    marginTop: 8,
    padding: 10,
    backgroundColor: "#f8f9fa",
    borderRadius: 10,
    borderStyle: "dashed",
    borderWidth: 1,
    borderColor: "#ddd",
    marginBottom: 8,
  },
  activeTab: { backgroundColor: 'white', elevation: 2 },
  tabText: { color: '#666', fontWeight: 'bold' },
  activeTabText: { color: Colors.primary },
  frequencyContainer: {
    marginBottom: 20,
  },
  frequencyLabel: {
    marginBottom: 10,
    color: "#666",
  },
  frequencyButtons: {
    flexDirection: "row",
    backgroundColor: "#F5F5F5",
    borderRadius: 10,
    padding: 4,
  },
  frequencyButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
  },
  activeFrequencyButton: {
    backgroundColor: "white",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  frequencyButtonText: {
    color: "#666",
    fontWeight: "500",
  },
  activeFrequencyButtonText: {
    color: Colors.primary,
    fontWeight: "bold",
  },
  exportModal: { backgroundColor: "white", padding: 30, margin: 20, borderRadius: 28, alignItems: 'center', maxWidth: 400, width: '100%', alignSelf: 'center' },
  exportIconHeader: { marginBottom: 15 },
  exportTitle: { fontWeight: "bold", color: "#1A1A1A", marginBottom: 5 },
  exportSubtitle: { color: "#666", marginBottom: 25, textAlign: 'center' },
  exportOptions: { flexDirection: "row", gap: 20, width: "100%", justifyContent: "center" },
  exportOption: { alignItems: "center", width: 100 },
  exportOptionIcon: { width: 64, height: 64, borderRadius: 16, justifyContent: "center", alignItems: "center", marginBottom: 8 },
  exportOptionText: { fontWeight: "600", color: "#333", fontSize: 13 },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.primary,
    borderRadius: 24,
    elevation: 4
  },
  pickerModal: {
    backgroundColor: 'white',
    margin: 20,
    borderRadius: 12,
    padding: 0,
    overflow: 'hidden'
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    padding: 15,
    backgroundColor: Colors.primary,
    color: 'white'
  }
});
