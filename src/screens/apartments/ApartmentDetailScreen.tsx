import React, { useState, useEffect } from "react";
import { ScrollView, View, StyleSheet, TouchableOpacity, Alert, Linking, Platform } from "react-native";
import { Text, Card, Avatar, Button, Surface, Chip, Portal, Modal, TextInput, IconButton, HelperText, Switch, Checkbox, Menu } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../../constants/Colors";
import { getPaymentOverdueKind, resolveContractEndDate, resolveFormContractDates } from "../../utils/paymentHelper";
import { useData } from "../../context/DataContext";
import { Payment, PaymentMethod } from "../../types";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ScreenHeader } from "../../components/layout/ScreenHeader";
import i18n from "../../i18n";
import { ExportService } from "../../services/ExportService";
import * as DocumentPicker from "expo-document-picker";
import { DeleteConfirmationDialog } from "../../components/DeleteConfirmationDialog";
import { useResponsive } from "../../hooks/useResponsive";
import { CountUpText } from "../../components/CountUpText";
import { CenteredNotification } from "../../components/CenteredNotification";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import { Paths } from "expo-file-system";
import { PaymentMethodPicker, normalizePaymentMethod, paymentMethodLabel } from "../../components/PaymentMethodPicker";
import { paymentManagementParams } from "../../utils/paymentNav";

// Utility function to safely add opacity to colors
const addOpacityToColor = (color: string, opacity: string) => {
  if (color === Colors.success) return Colors.success + opacity;
  if (color === "#f44336") return `rgba(244, 67, 54, 0.${opacity})`;
  if (color === "#ff9800") return `rgba(255, 152, 0, 0.${opacity})`;
  if (color.length === 7) return color + opacity;
  return color;
};

export const ApartmentDetailScreen = ({ route, navigation }: any) => {
  const { apartmentId } = route.params;
  const {
    residences,
    buildings,
    apartments,
    payments,
    updateApartment,
    deleteApartment,
    updatePayment,
    markPaymentReceived,
    revertPayment,
    bulkMarkPayments,
    includeRent,
    setIncludeRent,
    allowPDFForLate,
  } = useData();
  const { isMobile } = useResponsive();

  const apartment = apartments.find((a) => a.id === apartmentId);
  const apartmentPayments = payments.filter((p) => p.apartmentId === apartmentId);
  const building = buildings.find((b) => b.id === apartment?.buildingId);
  const residence = residences.find((r) => r.id === building?.residenceId);

  const [isEditModalVisible, setEditModalVisible] = useState(false);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
    visible: false,
    message: '',
    type: 'success'
  });

  // Sync form state when modal opens or apartment changes
  useEffect(() => {
    if (isEditModalVisible && apartment) {
      setEditUnitNumber(apartment.unitNumber);
      setEditTenant(apartment.tenantName || "");
      setEditTenantContact(apartment.tenantContact || "");
      setEditFloor(apartment.floor?.toString() || "");
      setEditMonthlyFee(apartment.monthlyFee?.toString() || "");
      setEditIsVacant(apartment.status === "Vacant");
      setEditPaymentFrequency(apartment.paymentFrequency || "Monthly");
      setEditHasSplitFees(apartment.hasSplitFees || false);
      setEditSyndicFees(apartment.hasSplitFees ? apartment.syndicFees?.toString() || "" : apartment.monthlyFee?.toString() || "");
      setEditRentFees(apartment.hasSplitFees ? apartment.rentFees?.toString() || "" : "");
      setEditContractStartDate(apartment.contractStartDate || new Date().toISOString().split("T")[0]);
      setEditContractEndDate(apartment.contractEndDate || "");
      setEditContractFileUri(apartment.contractFileUri || null);
      setEditContractFileName(apartment.contractFileUri ? i18n.t('apartments.contractFile') : null);
      setEditUnitType(apartment.unitType || "appartement");
      setEditPaymentMethod(normalizePaymentMethod(apartment.preferredPaymentMethod));
    }
  }, [isEditModalVisible, apartment]);

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ visible: true, message, type });
  };

  const [editTenant, setEditTenant] = useState(apartment?.tenantName || "");
  const [editTenantContact, setEditTenantContact] = useState(apartment?.tenantContact || "");
  const [editUnitNumber, setEditUnitNumber] = useState(apartment?.unitNumber || "");
  const [editFloor, setEditFloor] = useState(apartment?.floor?.toString() || "");
  const [editMonthlyFee, setEditMonthlyFee] = useState(apartment?.monthlyFee?.toString() || "");
  const [editIsVacant, setEditIsVacant] = useState(apartment?.status === "Vacant");
  const [editPaymentFrequency, setEditPaymentFrequency] = useState(apartment?.paymentFrequency || "Monthly");
  const [editHasSplitFees, setEditHasSplitFees] = useState(apartment?.hasSplitFees || false);
  const [editSyndicFees, setEditSyndicFees] = useState(apartment?.hasSplitFees ? apartment?.syndicFees?.toString() || "" : apartment?.monthlyFee?.toString() || "");
  const [editRentFees, setEditRentFees] = useState(apartment?.hasSplitFees ? apartment?.rentFees?.toString() || "" : "");
  const [editContractStartDate, setEditContractStartDate] = useState(apartment?.contractStartDate || new Date().toISOString().split("T")[0]);
  const [editContractEndDate, setEditContractEndDate] = useState(apartment?.contractEndDate || "");
  const [editContractFileUri, setEditContractFileUri] = useState<string | null>(apartment?.contractFileUri || null);
  const [editContractFileName, setEditContractFileName] = useState<string | null>(apartment?.contractFileUri ? i18n.t('apartments.contractFile') : null);
  const [editUnitType, setEditUnitType] = useState<"appartement" | "bureau">(apartment?.unitType || "appartement");
  const [editPaymentMethod, setEditPaymentMethod] = useState<PaymentMethod>(
    normalizePaymentMethod(apartment?.preferredPaymentMethod)
  );
  const [activeDatePicker, setActiveDatePicker] = useState<"start" | "end" | null>(null);
  const [tempDate, setTempDate] = useState(new Date().toISOString().split("T")[0]);
  const [deletePaymentDialogVisible, setDeletePaymentDialogVisible] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<any>(null);
  const [bulkPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [floorMenuVisible, setFloorMenuVisible] = useState(false);

  if (!apartment) return null;

  const handleUpdate = () => {
    if (!editUnitNumber.trim()) {
      showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.unitNumberLabel') }), 'error');
      return;
    }

    if (!editIsVacant && !editTenant.trim()) {
      showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.tenant') }), 'error');
      return;
    }
    if (!editIsVacant && !editTenantContact.trim()) {
      showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.contact') }), 'error');
      return;
    }

    const cleanInt = (val: string) => parseInt(val.replace(/[^0-9]/g, "")) || 0;
    const feeInt = cleanInt(editMonthlyFee);
    const syndicInt = cleanInt(editSyndicFees);
    const rentInt = cleanInt(editRentFees);

    if (isNaN(feeInt) || feeInt <= 0) {
      showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.monthlyFee') }), 'error');
      return;
    }

    const contractDates = resolveFormContractDates(
      editContractStartDate,
      editContractEndDate,
      apartment.createdAt || new Date().toISOString()
    );
    const start = new Date(contractDates.contractStartDate);
    const end = new Date(contractDates.contractEndDate);
    if (start > end) {
      showNotification(i18n.t('errors.invalidContractDates'), 'error');
      return;
    }

    const processUpdate = () => {
      // Calculate fees based on split or single
      // Calculate fees based on split or single
      const syndicFeesValue = editHasSplitFees ? syndicInt : feeInt;
      const rentFeesValue = editHasSplitFees ? rentInt : 0;

      // Total fee is the sum of split components or just the single fee
      const totalMonthlyFee = editHasSplitFees ? (syndicInt + rentInt) : feeInt;

      updateApartment({
        ...apartment,
        unitNumber: editUnitNumber,
        unitType: editUnitType,
        tenantName: editIsVacant ? "" : editTenant,
        tenantContact: editIsVacant ? "" : editTenantContact,
        floor: editFloor !== '' ? parseInt(editFloor) : apartment.floor,
        monthlyFee: totalMonthlyFee,
        yearlyFee: totalMonthlyFee * 12,
        paymentFrequency: editPaymentFrequency as "Monthly" | "Yearly",
        status: (editIsVacant || !editTenant.trim()) ? "Vacant" : "Occupied",
        hasSplitFees: editHasSplitFees,
        syndicFees: syndicFeesValue,
        rentFees: rentFeesValue,
        contractStartDate: contractDates.contractStartDate,
        contractEndDate: contractDates.contractEndDate,
        contractFileUri: editContractFileUri || undefined,
        preferredPaymentMethod: editPaymentMethod,
      });
      setEditModalVisible(false);
      showNotification(i18n.t("apartments.unitUpdatedSuccessfully"));
    };

    if (!editIsVacant && !editTenant.trim()) {
      if (Platform.OS === 'web') {
        const confirmed = window.confirm(`${i18n.t('apartments.isVacantConfirmationTitle')}\n\n${i18n.t('apartments.isVacantConfirmationMessage')}`);
        if (confirmed) processUpdate();
      } else {
        Alert.alert(
          i18n.t('apartments.isVacantConfirmationTitle'),
          i18n.t('apartments.isVacantConfirmationMessage'),
          [
            { text: i18n.t('common.cancel'), style: 'cancel' },
            { text: i18n.t('common.confirm'), onPress: processUpdate }
          ]
        );
      }
    } else {
      processUpdate();
    }
  };

  const handleDelete = () => {
    deleteApartment(apartment.id);
    setDeleteDialogVisible(false);
    navigation.goBack();
  };

  const handleMarkPaymentReceived = (paymentId: string) => {
    markPaymentReceived(paymentId, bulkPaymentDate);
    showNotification(i18n.t('apartments.paymentMarkedReceived'));
  };

  const handleDirectContractUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });

      if (!result.canceled) {
        const uri = result.assets[0].uri;
        updateApartment({
          ...apartment,
          contractFileUri: uri
        });
        showNotification(i18n.t('common.success'), 'success');
      }
    } catch (error) {
      console.error("File Pick Error:", error);
      showNotification(i18n.t('errors.importError'), 'error');
    }
  };

  const handleRemoveContract = () => {
    if (Platform.OS === 'web') {
      const confirmed = window.confirm(i18n.t('residenceDetail.deleteContractConfirm'));
      if (confirmed) {
        updateApartment({
          ...apartment,
          contractFileUri: undefined
        });
        showNotification(i18n.t('common.success'));
      }
    } else {
      Alert.alert(
        i18n.t('common.confirm'),
        i18n.t('residenceDetail.deleteContractConfirm'),
        [
          { text: i18n.t('common.cancel'), style: 'cancel' },
          {
            text: i18n.t('common.delete'),
            style: 'destructive',
            onPress: () => {
              updateApartment({
                ...apartment,
                contractFileUri: undefined
              });
              showNotification(i18n.t('common.success'));
            }
          }
        ]
      );
    }
  };

  const handleDownloadContract = async () => {
    if (!apartment.contractFileUri) return;

    if (Platform.OS === 'web') {
      // For web, create a temporary anchor to trigger download
      const link = document.createElement('a');
      link.href = apartment.contractFileUri;
      link.download = `Contrat_${apartment.unitNumber}_${apartment.tenantName || 'locataire'}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      try {
        const fileUri = apartment.contractFileUri;
        const isSharingAvailable = await Sharing.isAvailableAsync();

        if (!isSharingAvailable) {
          Alert.alert(i18n.t('common.error'), i18n.t('errors.sharingNotAvailable'));
          return;
        }

        // Check if it's a remote URL or local file
        if (fileUri.startsWith('http')) {
          const downloadRes = await FileSystem.downloadAsync(
            fileUri,
            Paths.document.uri + `Contrat_${apartment.id}.pdf`
          );
          await Sharing.shareAsync(downloadRes.uri);
        } else {
          // If it's already a local file (e.g. cached from picker), share it directly
          await Sharing.shareAsync(fileUri);
        }
      } catch (error) {
        console.error("Download Error:", error);
        showNotification(i18n.t('errors.downloadError'), 'error');
      }
    }
  };

  const handleFileUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });

      if (!result.canceled) {
        setEditContractFileUri(result.assets[0].uri);
        setEditContractFileName(result.assets[0].name);
        showNotification(i18n.t('common.success'), 'success');
      }
    } catch (error) {
      console.error("File Pick Error:", error);
      showNotification(i18n.t('errors.importError'), 'error');
    }
  };

  const markReceived = (paymentId: string) => {
    handleMarkPaymentReceived(paymentId);
  };

  const handleDeletePayment = (paymentId: string) => {
    const payment = apartmentPayments.find((p) => p.id === paymentId);
    if (!payment) return;
    setPaymentToDelete(payment);
    setDeletePaymentDialogVisible(true);
  };

  const confirmDeletePayment = () => {
    if (!paymentToDelete) return;
    const updatedPayment = { ...paymentToDelete, status: "Expected" as const };
    updatePayment(updatedPayment);
    setDeletePaymentDialogVisible(false);
    setPaymentToDelete(null);
    showNotification(i18n.t('apartments.paymentMarkedUnpaid'));
  };

  const handleDownloadInvoice = async (payment: any) => {
    try {
      showNotification(i18n.t('apartments.generatingInvoice'));
      const syndicAmount = apartment.hasSplitFees ? apartment.syndicFees : payment.amount;
      const rentAmount = (apartment.hasSplitFees && includeRent) ? apartment.rentFees : 0;
      const totalAmount = apartment.hasSplitFees ? (syndicAmount + rentAmount) : payment.amount;

      await ExportService.generateFactor(
        apartment.tenantName || i18n.t("apartments.vacantUnit"),
        apartment.unitNumber,
        totalAmount,
        payment.period,
        residence?.name || "Residence",
        building?.name || "Building",
        {
          syndicAmount: syndicAmount,
          rentAmount: rentAmount
        },
        payment.status === "Paid"
      );
      showNotification(i18n.t('apartments.invoiceGenerated'));
    } catch (error: any) {
      showNotification(`${i18n.t('apartments.invoiceFailed')}: ${error.message} `, 'error');
    }
  };

  const handleCall = async () => {
    if (!apartment.tenantContact) return;
    const phoneNumber = apartment.tenantContact.replace(/\s+/g, "");
    Linking.openURL(`tel:${phoneNumber} `);
  };

  const handleWhatsApp = async () => {
    if (!apartment.tenantContact) return;
    let phoneNumber = apartment.tenantContact.replace(/[\s\-\(\)\.]/g, "");
    if (phoneNumber.startsWith("0")) phoneNumber = "212" + phoneNumber.substring(1);
    else if (!phoneNumber.startsWith("212") && !phoneNumber.startsWith("+")) phoneNumber = "212" + phoneNumber;
    Linking.openURL(`https://wa.me/${phoneNumber.replace('+', '')}`);
  };


  const paidPayments = apartmentPayments.filter(p => p.status === 'Paid');
  const totalPaid = paidPayments.reduce((acc, p) => {
    let amount = p.amount;
    // If we want to exclude rent and the apartment has split fees
    if (!includeRent && apartment.hasSplitFees) {
      const maxSyndic = p.type === "Yearly" ? (apartment.syndicFees * 12) : apartment.syndicFees;
      // Assume Syndic fees are paid first/prioritized
      amount = Math.min(amount, maxSyndic);
    }
    return acc + amount;
  }, 0);
  const outstandingPayments = apartmentPayments.filter(p => p.status !== 'Paid');
  const totalOutstanding = outstandingPayments.reduce((acc, p) => {
    let amount = p.amount;
    if (!includeRent && apartment.hasSplitFees) {
      const maxSyndic = p.type === "Yearly" ? (apartment.syndicFees * 12) : apartment.syndicFees;
      amount = Math.min(amount, maxSyndic);
    }
    return acc + amount;
  }, 0);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={`${i18n.t("buildings.units")} ${apartment.unitNumber}`}
        onBack={() => navigation.goBack()}
        right={
          <View style={{ flexDirection: "row" }}>
            <IconButton icon="pencil-outline" size={22} iconColor="white" onPress={() => setEditModalVisible(true)} />
            <IconButton icon="delete-outline" size={22} iconColor="white" onPress={() => setDeleteDialogVisible(true)} />
          </View>
        }
      />
      <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
        <View style={{ flex: 1 }}>
          <ScrollView
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={true}
            contentContainerStyle={{ paddingBottom: 150, flexGrow: 1 }}
          >
          <View style={styles.content}>
            <View style={styles.webContainer}>
              {/* Header Widget Style */}
              <Surface style={[styles.mainCard, !isMobile && styles.webMainCard]} elevation={2}>
                <View style={!isMobile ? { flexDirection: 'row', alignItems: 'center' } : null}>
                  <View style={styles.tenantSection}>
                    <Avatar.Text
                      size={isMobile ? 60 : 80}
                      label={apartment.tenantName?.split(" ").map(n => n[0]).join("") || "V"}
                      style={{ backgroundColor: Colors.primary }}
                    />
                    <View style={{ marginLeft: 15, flex: 1 }}>
                      <Text variant={isMobile ? "titleLarge" : "headlineSmall"} style={{ fontWeight: "bold" }}>
                        {apartment.tenantName || i18n.t("apartments.vacantUnit")}
                      </Text>
                      <View style={styles.statusRow}>
                        <MaterialCommunityIcons name="map-marker" size={16} color={Colors.textSecondary} />
                        <Text style={{ color: Colors.textSecondary }}>{building?.name}, {apartment.floor === 0 ? 'RDC' : `Étage ${apartment.floor}`}</Text>
                      </View>
                      {apartment.tenantContact && (
                        <View style={[styles.statusRow, { marginTop: 2 }]}>
                          <MaterialCommunityIcons name="phone" size={16} color={Colors.primary} />
                          <Text style={{ color: Colors.primary, fontWeight: "bold" }}>{apartment.tenantContact}</Text>
                        </View>
                      )}
                      {/* Unit Type badge + toggle */}
                      <View style={[styles.statusRow, { marginTop: 6 }]}>
                        <TouchableOpacity
                          onPress={() => updateApartment({ ...apartment, unitType: apartment.unitType === 'bureau' ? 'appartement' : 'bureau' })}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 6,
                            backgroundColor: apartment.unitType === 'bureau' ? '#EDE7F6' : Colors.primary + '15',
                            paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}
                        >
                          <MaterialCommunityIcons
                            name={apartment.unitType === 'bureau' ? 'briefcase-outline' : 'home-outline'}
                            size={14}
                            color={apartment.unitType === 'bureau' ? '#7C4DFF' : Colors.primary}
                          />
                          <Text style={{ fontSize: 12, fontWeight: 'bold',
                            color: apartment.unitType === 'bureau' ? '#7C4DFF' : Colors.primary }}>
                            {apartment.unitType === 'bureau' ? i18n.t('apartments.unitTypeBureau') : i18n.t('apartments.unitTypeAppartement')}
                          </Text>
                          <MaterialCommunityIcons name="pencil-outline" size={11} color={apartment.unitType === 'bureau' ? '#7C4DFF' : Colors.primary} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  {apartment.tenantName && (
                    <View style={[styles.contactActions, !isMobile && { marginTop: 0, marginLeft: 20, flex: 1, justifyContent: 'flex-start' }]}>
                      <Button mode="contained-tonal" icon="phone" style={[styles.contactBtn, !isMobile && styles.webContactBtn]} onPress={handleCall}>{i18n.t("apartments.call")}</Button>
                      <Button mode="contained-tonal" icon="whatsapp" style={[styles.contactBtn, { marginLeft: 10 }, !isMobile && styles.webContactBtn]} onPress={handleWhatsApp}>WhatsApp</Button>
                    </View>
                  )}
                </View>
              </Surface>

              {/* Metrics Row */}
              <Surface style={[styles.metricsCard, !isMobile && styles.webMetricsCard]} elevation={1}>
                <View style={[styles.summaryStats, !isMobile && styles.summaryStatsDesktop]}>
                  <View style={[styles.statWidget, styles.horizontalWidget]}>
                    <View style={[styles.statIconBox, isMobile && styles.mobileStatIconBox]}>
                      <MaterialCommunityIcons name="calendar-clock" size={isMobile ? 20 : 24} color={Colors.primary} />
                    </View>
                    <View style={styles.statTextCol}>
                      <Text style={styles.statLabel}>{i18n.t('apartments.frequency')}</Text>
                      <Text style={[styles.statValue, { fontSize: isMobile ? 15 : 18 }]}>
                        {apartment.paymentFrequency === "Monthly" ? i18n.t('financial.monthly') : i18n.t('financial.yearly')}
                      </Text>
                      <Text style={styles.statSub}>
                        {paymentMethodLabel(normalizePaymentMethod(apartment.preferredPaymentMethod))}
                      </Text>
                    </View>
                  </View>
                  <View style={isMobile ? styles.dividerVertical : styles.webDividerVertical} />
                  <View style={[styles.statWidget, styles.horizontalWidget]}>
                    <View style={[styles.statIconBox, isMobile && styles.mobileStatIconBox]}>
                      <MaterialCommunityIcons name="cash-multiple" size={isMobile ? 20 : 24} color={Colors.secondary} />
                    </View>
                    <View style={styles.statTextCol}>
                      <Text style={styles.statLabel}>{i18n.t('splitFees.totalAmount')}</Text>
                      <CountUpText
                        value={apartment.monthlyFee}
                        suffix=" MAD"
                        style={[styles.statValue, { color: Colors.secondary, fontSize: isMobile ? 15 : 18 }]}
                      />
                      {apartment.hasSplitFees ? (
                        <Text style={styles.statSub}>
                          {i18n.t('splitFees.syndicFees')}: {(apartment.syndicFees || 0).toLocaleString()} · {i18n.t('splitFees.rentFees')}: {(apartment.rentFees || 0).toLocaleString()}
                        </Text>
                      ) : (
                        !isMobile && <Text style={styles.statSub}>{i18n.t('apartments.baseRent')}</Text>
                      )}
                    </View>
                  </View>
                  <View style={isMobile ? styles.dividerVertical : styles.webDividerVertical} />
                  <View style={[styles.statWidget, styles.horizontalWidget]}>
                    <View style={[styles.statIconBox, isMobile && styles.mobileStatIconBox]}>
                      <MaterialCommunityIcons name="check-decagram" size={isMobile ? 20 : 24} color={Colors.success} />
                    </View>
                    <View style={styles.statTextCol}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={styles.statLabel}>{i18n.t('apartments.totalPaid')}</Text>
                        {apartment.hasSplitFees && (
                          <View style={{ transform: [{ scale: 0.65 }] }}>
                            <Switch value={includeRent} onValueChange={setIncludeRent} color={Colors.success} />
                          </View>
                        )}
                      </View>
                      <CountUpText
                        value={totalPaid}
                        suffix=" MAD"
                        style={[styles.statValue, { color: Colors.success, fontSize: isMobile ? 15 : 18 }]}
                      />
                      {apartment.hasSplitFees && (
                        <Text style={styles.statSub}>
                          {i18n.t('splitFees.syndicFees')}: {paidPayments.reduce((sum, p) => {
                            const maxSyndic = p.type === "Yearly" ? (Number(apartment.syndicFees || 0) * 12) : Number(apartment.syndicFees || 0);
                            return sum + Math.min(Number(p.amount || 0), maxSyndic);
                          }, 0).toLocaleString()} MAD
                          {includeRent ? ` · ${i18n.t('splitFees.rentFees')}: ${paidPayments.reduce((sum, p) => {
                            const maxSyndic = p.type === "Yearly" ? (Number(apartment.syndicFees || 0) * 12) : Number(apartment.syndicFees || 0);
                            return sum + Math.max(0, Number(p.amount || 0) - maxSyndic);
                          }, 0).toLocaleString()} MAD` : ''}
                        </Text>
                      )}
                    </View>
                  </View>
                </View>
              </Surface>

              {/* Quick Analysis (Detail) - Now on top on PC too */}
              <View style={styles.section}>
                <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('apartments.quickAnalysis')}</Text>
                <Surface style={styles.infoCard} elevation={1}>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>{i18n.t('apartments.pendingPaymentsCount')}</Text>
                    <Text style={[styles.infoValue, { color: Colors.error }]}>{outstandingPayments.length}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>{i18n.t('apartments.amountToCollect')}</Text>
                    <Text style={[styles.infoValue, { color: Colors.error }]}>{totalOutstanding.toLocaleString()} MAD</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>{i18n.t('apartments.lastPayment')}</Text>
                    <Text style={styles.infoValue}>{paidPayments[0]?.date || 'N/A'}</Text>
                  </View>
                </Surface>
              </View>

              {/* Contract Information */}
              <View style={styles.section}>
                <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('apartments.contractDates')}</Text>
                <Surface style={styles.infoCard} elevation={1}>
                  <View style={styles.infoRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.infoLabel}>{i18n.t('apartments.contractStart')}</Text>
                      <Text style={styles.infoValue}>{apartment.contractStartDate || 'N/A'}</Text>
                    </View>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      <Text style={styles.infoLabel}>{i18n.t('apartments.contractEnd')}</Text>
                      <Text style={[styles.infoValue, { color: Colors.primary }]}>{resolveContractEndDate(apartment)}</Text>
                    </View>
                  </View>
                  <View style={{ marginTop: 15, borderTopWidth: 1, borderTopColor: '#EEE', paddingTop: 15 }}>
                    {apartment.contractFileUri ? (
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <Button
                          mode="contained-tonal"
                          icon="eye"
                          style={{ flex: 1, borderRadius: 10 }}
                          onPress={() => Linking.openURL(apartment.contractFileUri!)}
                        >
                          {i18n.t('common.view')}
                        </Button>
                        <Button
                          mode="contained-tonal"
                          icon="download"
                          style={{ flex: 1, borderRadius: 10, backgroundColor: Colors.primary + '15' }}
                          textColor={Colors.primary}
                          onPress={handleDownloadContract}
                        >
                          {i18n.t('common.download')}
                        </Button>
                        <IconButton
                          icon="trash-can-outline"
                          iconColor={Colors.error}
                          size={20}
                          style={{ backgroundColor: '#FFEBEE', borderRadius: 10, margin: 0 }}
                          onPress={handleRemoveContract}
                        />
                      </View>
                    ) : (
                      <Button
                        mode="contained"
                        onPress={handleDirectContractUpload}
                        icon="upload"
                        style={{ borderRadius: 10, width: '100%' }}
                      >
                        {i18n.t('apartments.uploadContract')}
                      </Button>
                    )}
                  </View>
                </Surface>
              </View>

              {/* Payment History (Appartements/List) - Now on bottom */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('apartments.paymentHistory')}</Text>
                  <Button mode="contained" compact icon="cash-multiple" onPress={() => navigation.navigate('BuildingPaymentScreen', paymentManagementParams({ buildingId: apartment.buildingId, apartmentId: apartment.id }))} style={{ borderRadius: 8 }}>{i18n.t('apartments.manage')}</Button>
                </View>
                {apartmentPayments.length > 0 ? (
                  [...apartmentPayments]
                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                    .map((payment) => {
                      const overdueKind = getPaymentOverdueKind(payment);
                      const isLate = overdueKind === "late";
                      const isTooLate = overdueKind === "too_late";
                      const statusColor =
                        payment.status === "Paid"
                          ? Colors.success
                          : isLate
                            ? Colors.error
                            : isTooLate
                              ? "#111111"
                              : "#ff9800";
                      const statusIcon =
                        payment.status === "Paid"
                          ? "check-circle"
                          : isLate || isTooLate
                            ? "alert-circle"
                            : "clock-outline";
                      const statusText =
                        payment.status === "Paid"
                          ? i18n.t("financial.paid")
                          : isLate
                            ? i18n.t("financial.late")
                            : isTooLate
                              ? i18n.t("financial.tooLate")
                              : i18n.t("apartments.toPay");

                      return (
                        <Surface
                          key={payment.id}
                          style={[
                            styles.paymentCard,
                            isLate && payment.status !== "Paid" && styles.latePaymentCard,
                            isTooLate && payment.status !== "Paid" && styles.tooLatePaymentCard,
                          ]}
                          elevation={1}
                        >
                          <View style={styles.paymentContent}>
                            <View style={[styles.paymentIcon, { backgroundColor: addOpacityToColor(statusColor, "15") }]}>
                              <MaterialCommunityIcons name={statusIcon} size={24} color={statusColor} />
                            </View>
                            <View style={{ flex: 1, marginLeft: 15 }}>
                              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                                <Text variant="titleSmall" style={{ fontWeight: "bold" }}>{payment.period}</Text>
                                <Chip style={{ backgroundColor: addOpacityToColor(statusColor, "20"), height: 24 }} textStyle={{ color: statusColor, fontSize: 10, fontWeight: "bold" }}>{statusText}</Chip>
                              </View>
                              <Text variant="bodySmall" style={{ color: (isLate || isTooLate) ? statusColor : Colors.textSecondary, marginTop: 2, fontWeight: (isLate || isTooLate) ? "bold" : "normal" }}>
                                {payment.status === "Paid"
                                  ? i18n.t("apartments.paidOn")
                                  : isLate || isTooLate
                                    ? i18n.t("apartments.lateWarning")
                                    : i18n.t("apartments.scheduledFor")
                                }: {payment.date}
                              </Text>
                              <Text variant="titleMedium" style={{ fontWeight: "bold", color: statusColor, marginTop: 4 }}>
                                {(() => {
                                  let amount = payment.amount;
                                  if (!includeRent && apartment.hasSplitFees) {
                                    const maxSyndic = payment.type === "Yearly" ? (apartment.syndicFees * 12) : apartment.syndicFees;
                                    amount = Math.min(amount, maxSyndic);
                                  }
                                  return amount.toLocaleString();
                                })()} MAD
                              </Text>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              <View style={{ alignItems: 'center', marginLeft: 10 }}>
                                <Switch
                                  value={payment.status === 'Paid'}
                                  onValueChange={(val) => {
                                    if (val) {
                                      markPaymentReceived(payment.id);
                                      showNotification(i18n.t('apartments.paymentMarkedReceived'));
                                    } else {
                                      revertPayment(payment.id);
                                      showNotification(i18n.t('apartments.paymentMarkedUnpaid'));
                                    }
                                  }}
                                  color={Colors.success}
                                />
                                <Text variant="labelSmall" style={{ fontSize: 9, color: Colors.textSecondary, marginTop: 2 }}>
                                  {payment.status === 'Paid' ? i18n.t('financial.paid') : i18n.t('financial.unpaid')}
                                </Text>
                              </View>

                              <TouchableOpacity onPress={() => handleDownloadInvoice(payment)} style={[styles.downloadBtn, { marginLeft: 5 }]}>
                                <MaterialCommunityIcons name="file-download-outline" size={22} color={Colors.primary} />
                              </TouchableOpacity>
                            </View>
                          </View>
                        </Surface>
                      );
                    })
                ) : (
                  <Text style={styles.emptyText}>{i18n.t('apartments.noHistory')}</Text>
                )}
              </View>
            </View>
          </View>
        </ScrollView >
      </View>
      </SafeAreaView >

      <Portal>
        <Modal visible={isEditModalVisible} onDismiss={() => setEditModalVisible(false)} contentContainerStyle={styles.modal}>
          <Text variant="titleLarge" style={styles.modalMainTitle}>{i18n.t("apartments.editUnit")}</Text>
          <View>
          
          {/* Unit Type Toggle (Appartement / Bureau) */}
          <View style={{ flexDirection: 'row', backgroundColor: '#F0F0F0', borderRadius: 10, padding: 3, marginBottom: 8 }}>
            <TouchableOpacity
              onPress={() => setEditUnitType('appartement')}
              style={[{ flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 8, flexDirection: 'row', justifyContent: 'center', gap: 6 },
                editUnitType === 'appartement' && { backgroundColor: 'white', elevation: 2 }]}
            >
              <MaterialCommunityIcons name="home-outline" size={16} color={editUnitType === 'appartement' ? Colors.primary : '#999'} />
              <Text style={{ fontWeight: 'bold', color: editUnitType === 'appartement' ? Colors.primary : '#999', fontSize: 13 }}>{i18n.t('apartments.unitTypeAppartement')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setEditUnitType('bureau')}
              style={[{ flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 8, flexDirection: 'row', justifyContent: 'center', gap: 6 },
                editUnitType === 'bureau' && { backgroundColor: 'white', elevation: 2 }]}
            >
              <MaterialCommunityIcons name="briefcase-outline" size={16} color={editUnitType === 'bureau' ? '#7C4DFF' : '#999'} />
              <Text style={{ fontWeight: 'bold', color: editUnitType === 'bureau' ? '#7C4DFF' : '#999', fontSize: 13 }}>{i18n.t('apartments.unitTypeBureau')}</Text>
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: "row", gap: 10, marginBottom: 8 }}>
            <TextInput label={editUnitType === 'bureau' ? i18n.t("apartments.officeNumberLabel") : i18n.t("apartments.unitNumberLabel")} value={editUnitNumber} onChangeText={setEditUnitNumber} style={{ flex: 1 }} mode="outlined" dense />
            <View style={{ flex: 1 }}>
              <Menu
                visible={floorMenuVisible}
                onDismiss={() => setFloorMenuVisible(false)}
                anchor={
                  <TouchableOpacity onPress={() => setFloorMenuVisible(true)}>
                    <TextInput
                      label={i18n.t("buildings.floor")}
                      value={editFloor === '0' ? 'RDC' : editFloor}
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
                {Array.from({ length: (building?.floors || 0) + 1 }, (_, i) => (
                  <Menu.Item
                    key={i}
                    onPress={() => {
                      setEditFloor(i.toString());
                      setFloorMenuVisible(false);
                    }}
                    title={i === 0 ? "RDC" : i.toString()}
                  />
                ))}
              </Menu>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, justifyContent: 'space-between' }}>
            <Text variant="bodyMedium">{i18n.t('apartments.markAsVacant')}</Text>
            <Switch value={editIsVacant} onValueChange={setEditIsVacant} color={Colors.primary} style={{ transform: [{ scale: 0.8 }] }} />
          </View>
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 6 }}>
            <TextInput label={i18n.t("apartments.tenant")} value={editTenant} onChangeText={setEditTenant} style={[{ flex: 1 }, editIsVacant && { opacity: 0.5 }]} mode="outlined" disabled={editIsVacant} dense />
            <TextInput label={i18n.t("apartments.contact")} value={editTenantContact} onChangeText={setEditTenantContact} style={[{ flex: 1 }, editIsVacant && { opacity: 0.5 }]} mode="outlined" keyboardType="phone-pad" disabled={editIsVacant} dense />
          </View>

          {/* Split Fees Checkbox */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6, marginTop: 0 }}>
            <Checkbox
              status={editHasSplitFees ? 'checked' : 'unchecked'}
              onPress={() => setEditHasSplitFees(!editHasSplitFees)}
              color={Colors.primary}
            />
            <Text variant="bodyMedium" style={{ marginLeft: 8 }}>{i18n.t('splitFees.splitFeesLabel')}</Text>
          </View>

          {editHasSplitFees ? (
            <View>
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 8 }}>
                <TextInput
                  label={i18n.t('splitFees.syndicFees')}
                  value={editSyndicFees}
                  onChangeText={setEditSyndicFees}
                  style={{ flex: 1 }}
                  mode="outlined"
                  keyboardType="numeric"
                  placeholder="Syndic"
                  dense
                />
                <TextInput
                  label={i18n.t('splitFees.rentFees')}
                  value={editRentFees}
                  onChangeText={setEditRentFees}
                  style={{ flex: 1 }}
                  mode="outlined"
                  keyboardType="numeric"
                  placeholder="Loyer"
                  dense
                />
              </View>

              <Text variant="labelSmall" style={{ color: Colors.textSecondary, marginBottom: 8, marginLeft: 4 }}>
                {(() => {
                  return parseFloat(editSyndicFees) === building?.syndicAmount
                    ? i18n.t('apartments.usingBuildingDefault')
                    : i18n.t('apartments.customFee');
                })()}
              </Text>

              {/* Show calculated total */}
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: Colors.primary + '15',
                padding: 6,
                borderRadius: 8,
                marginBottom: 4
              }}>
                <Text variant="bodySmall">{i18n.t('splitFees.totalAmount')} ({editPaymentFrequency === 'Yearly' ? i18n.t('financial.yearly') : i18n.t('financial.monthly')})</Text>
                <Text variant="titleSmall" style={{ fontWeight: 'bold', color: Colors.primary }}>
                  {((
                    (parseInt(editSyndicFees.replace(/[^0-9]/g, '')) || 0) +
                    (parseInt(editRentFees.replace(/[^0-9]/g, '')) || 0)
                  ) * (editPaymentFrequency === 'Yearly' ? 12 : 1)).toLocaleString()} MAD
                </Text>
              </View>
            </View>
          ) : (
            <View>
              <TextInput label={i18n.t("apartments.monthlyFee")} value={editMonthlyFee} onChangeText={setEditMonthlyFee} style={{ marginBottom: 4 }} mode="outlined" keyboardType="numeric" dense />
              <Text variant="labelSmall" style={{ color: Colors.textSecondary, marginBottom: 8, marginLeft: 4 }}>
                {(() => {
                  return parseFloat(editMonthlyFee) === building?.syndicAmount
                    ? i18n.t('apartments.usingBuildingDefault')
                    : i18n.t('apartments.customFee');
                })()}
              </Text>
            </View>
          )}

          <View style={{ flexDirection: "row", gap: 12, marginBottom: 6, alignItems: "flex-start" }}>
            <View style={styles.frequencyContainer}>
              <Text variant="labelSmall" style={styles.frequencyLabel}>{i18n.t("apartments.paymentFrequency")}</Text>
              <View style={styles.frequencyButtons}>
                <TouchableOpacity
                  style={[styles.frequencyButton, editPaymentFrequency === "Monthly" && styles.activeFrequencyButton]}
                  onPress={() => setEditPaymentFrequency("Monthly")}
                >
                  <Text style={[styles.frequencyButtonText, { fontSize: 11 }, editPaymentFrequency === "Monthly" && styles.activeFrequencyButtonText]}>
                    {i18n.t("financial.monthly")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.frequencyButton, editPaymentFrequency === "Yearly" && styles.activeFrequencyButton]}
                  onPress={() => setEditPaymentFrequency("Yearly")}
                >
                  <Text style={[styles.frequencyButtonText, { fontSize: 11 }, editPaymentFrequency === "Yearly" && styles.activeFrequencyButtonText]}>
                    {i18n.t("financial.yearly")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={{ flex: 1.4, minWidth: 160 }}>
              <PaymentMethodPicker
                value={editPaymentMethod}
                onChange={setEditPaymentMethod}
                compact
              />
            </View>
          </View>

          {/* Contract Section in Edit Modal */}
          <View style={styles.contractBox}>
            <Text variant="labelLarge" style={{ fontWeight: 'bold', marginBottom: 6, color: Colors.primary, fontSize: 12 }}>{i18n.t('apartments.contractDates')}</Text>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={{ flex: 1 }}
                onPress={() => {
                  setTempDate(editContractStartDate || new Date().toISOString().split("T")[0]);
                  setActiveDatePicker("start");
                }}
              >
                <TextInput
                  label={i18n.t('apartments.contractStart')}
                  value={editContractStartDate}
                  mode="outlined"
                  editable={false}
                  pointerEvents="none"
                  dense
                  right={<TextInput.Icon icon="calendar" />}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={{ flex: 1 }}
                onPress={() => {
                  setTempDate(editContractEndDate || new Date().toISOString().split("T")[0]);
                  setActiveDatePicker("end");
                }}
              >
                <TextInput
                  label={i18n.t('apartments.contractEnd')}
                  value={editContractEndDate}
                  mode="outlined"
                  editable={false}
                  pointerEvents="none"
                  dense
                  right={<TextInput.Icon icon="calendar" />}
                />
              </TouchableOpacity>
            </View>
            <Text variant="labelSmall" style={{ color: Colors.textSecondary, marginTop: 4 }}>
              {i18n.t('apartments.contractEndHint')}
            </Text>

            <TouchableOpacity
              style={{
                marginTop: 8,
                padding: 8,
                borderWidth: 1,
                borderColor: Colors.primary,
                borderRadius: 8,
                borderStyle: 'dashed',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: editContractFileUri ? Colors.primary + '10' : 'transparent'
              }}
              onPress={handleFileUpload}
            >
              <MaterialCommunityIcons name={editContractFileUri ? "file-check" : "file-document-edit-outline"} size={18} color={Colors.primary} />
              <Text style={{ marginLeft: 8, color: Colors.primary, fontWeight: 'bold', fontSize: 12 }}>
                {editContractFileName || i18n.t('apartments.uploadContract')}
              </Text>
            </TouchableOpacity>
            {editContractFileUri && (
              <TouchableOpacity onPress={() => { setEditContractFileUri(null); setEditContractFileName(null); }} style={{ alignSelf: 'center', marginTop: 5 }}>
                <Text style={{ color: Colors.error, fontSize: 11 }}>{i18n.t('common.delete')}</Text>
              </TouchableOpacity>
            )}
          </View>

          <Button mode="contained" onPress={handleUpdate} style={{ marginTop: 12, marginBottom: 4 }}>{i18n.t("common.update")}</Button>
          </View>
        </Modal>

        <DeleteConfirmationDialog visible={deleteDialogVisible} onDismiss={() => setDeleteDialogVisible(false)} onConfirm={handleDelete} title={i18n.t("apartments.deleteUnit")} message={i18n.t("residences.deleteMessage")} />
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
              if (activeDatePicker === "start") setEditContractStartDate(tempDate);
              else setEditContractEndDate(tempDate);
              setActiveDatePicker(null);
            }}>Confirmer</Button>
          </View>
        </Modal>
      </Portal>
    </View >
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10, alignItems: 'center' },
  webContainer: { width: '100%', maxWidth: 800 },
  mainCard: { backgroundColor: "white", borderRadius: 24, padding: 20, marginBottom: 20, width: '100%' },
  webMainCard: { padding: 30 },
  tenantSection: { flexDirection: "row", alignItems: "center", flex: 1 },
  input: {
    marginBottom: 10,
  },
  statusRow: { flexDirection: "row", alignItems: "center", marginTop: 4, gap: 5 },
  contactActions: { flexDirection: "row", marginTop: 20 },
  contactBtn: { flex: 1, borderRadius: 12 },
  metricsCard: { backgroundColor: "rgba(255,255,255,0.9)", borderRadius: 20, padding: 12, marginBottom: 20, width: '100%' },
  webMetricsCard: { padding: 14 },
  summaryStats: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
    gap: 12,
    flexWrap: "wrap",
  },
  summaryStatsDesktop: {
    gap: 16,
  },
  statWidget: {
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: "auto",
    paddingVertical: 2,
    minWidth: 0,
  },
  horizontalWidget: {
    flexDirection: "row",
    alignItems: "center",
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
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "white",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  mobileStatIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  statLabel: { fontSize: 10, color: Colors.textSecondary, fontWeight: "600", marginBottom: 1 },
  statValue: { fontWeight: "bold", color: Colors.textPrimary, flexShrink: 1 },
  statSub: { fontSize: 10, color: Colors.textTertiary, marginTop: 1 },
  dividerVertical: { width: 1, height: 36, backgroundColor: "#EEE", marginHorizontal: 4 },
  webDividerVertical: { width: 1, height: 44, backgroundColor: "#F0F0F0", marginHorizontal: 8 },
  section: { marginBottom: 25, width: '100%' },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 15 },
  sectionTitle: { fontWeight: "bold", color: Colors.textPrimary },
  paymentCard: { backgroundColor: "white", borderRadius: 16, marginBottom: 12, padding: 15, elevation: 1 },
  paymentContent: { flexDirection: "row", alignItems: "center" },
  paymentIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  downloadBtn: { padding: 10, backgroundColor: Colors.primary + '10', borderRadius: 10, marginLeft: 10 },
  latePaymentCard: {
    backgroundColor: "#FFF5F5",
    borderWidth: 2,
    borderColor: Colors.error,
    borderLeftWidth: 6,
  },
  tooLatePaymentCard: {
    backgroundColor: "#F5F5F5",
    borderWidth: 2,
    borderColor: "#111111",
    borderLeftWidth: 6,
  },
  infoCard: { backgroundColor: "white", borderRadius: 20, padding: 20, width: '100%' },
  infoRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 15 },
  infoLabel: { color: Colors.textSecondary, fontSize: 13 },
  infoValue: { fontWeight: "bold", color: Colors.textPrimary },
  emptyText: { textAlign: "center", color: Colors.textSecondary, marginTop: 10 },
  modal: {
    backgroundColor: "white",
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 16,
    borderRadius: 16,
    maxWidth: 760,
    width: "96%",
    alignSelf: "center",
  },
  modalMainTitle: { fontWeight: "bold", marginBottom: 6, color: "#1A1A1A", fontSize: 16 },
  formGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  formCol: { flex: 1, minWidth: 280 },
  contractUploadBtn: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  webContactBtn: {
    flex: 0,
    minWidth: 120,
    maxWidth: 200,
  },
  pickerModal: { backgroundColor: 'white', padding: 0, margin: 40, borderRadius: 16, maxHeight: 400, maxWidth: 400, width: '100%', alignSelf: 'center' },
  pickerTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', padding: 20, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  contractBox: {
    marginTop: 8,
    padding: 10,
    backgroundColor: "#f8f9fa",
    borderRadius: 10,
    borderStyle: "dashed",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  frequencyContainer: { marginBottom: 0, flex: 1, minWidth: 140 },
  frequencyLabel: { color: "#666", marginBottom: 4, fontSize: 11, fontWeight: "600" },
  frequencyButtons: { flexDirection: "row", gap: 6 },
  frequencyButton: { flex: 1, paddingVertical: 6, alignItems: "center", borderRadius: 8, borderWidth: 1, borderColor: "#DDD" },
  activeFrequencyButton: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  frequencyButtonText: { color: "#666", fontWeight: "600" },
  activeFrequencyButtonText: { color: "white" },
});
