import React, { useState } from "react";
import { View, FlatList, StyleSheet, TouchableOpacity, Alert, Platform, ScrollView, Dimensions } from "react-native";
import { Text, Searchbar, Chip, FAB, Portal, Modal, TextInput, Button, IconButton, Surface, Menu, Checkbox, Dialog, Switch } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../../constants/Colors";
import { useData, getUnitFocusStatus } from "../../context/DataContext";
import { UnitFocusStatus, resolveFormContractDates } from "../../utils/paymentHelper";
import { Apartment } from "../../types";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ScreenHeader } from "../../components/layout/ScreenHeader";
import { ExportService } from "../../services/ExportService";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import i18n from "../../i18n";
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';
import { DeleteConfirmationDialog } from '../../components/DeleteConfirmationDialog';
import { CenteredNotification } from "../../components/CenteredNotification";
import { downloadTemplate, pickAndReadWorkbook, parseApartmentImport, showExcelImportErrors, formatImportErrors } from '../../utils/excelHelper';
import { ExcelImportBanner } from '../../components/ExcelImportBanner';
import { ExcelSyndicImportOptions } from '../../components/ExcelSyndicImportOptions';
import { formatQuotaLabel } from "../../utils/sellerAdmin";
import { PaymentMethod } from "../../types";
import { DEFAULT_PAYMENT_METHOD, PaymentMethodPicker, normalizePaymentMethod } from "../../components/PaymentMethodPicker";
import { paymentManagementParams } from "../../utils/paymentNav";

export const ApartmentListScreen = ({ route, navigation }: any) => {
  const buildingId = route?.params?.buildingId;
  const residenceId = route?.params?.residenceId;
  const { apartments, buildings, residences, payments, addApartment, updateApartment, deleteApartment, bulkAddApartments, includeRent, profileLoading, userProfile } = useData();
  const formScrollMaxH = Math.min(Dimensions.get("window").height * 0.72, 640);
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalVisible, setModalVisible] = useState(false);
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [excelFeedback, setExcelFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
  const [excelBusy, setExcelBusy] = useState(false);
  const [excelUseSyndicFromFile, setExcelUseSyndicFromFile] = useState(true);
  const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
    visible: false,
    message: '',
    type: 'success'
  });
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Global filters state
  const [overrideResidenceId, setOverrideResidenceId] = useState<string | null>(residenceId || null);
  const [overrideBuildingId, setOverrideBuildingId] = useState<string | null>(buildingId || null);
  const [showLateOnly, setShowLateOnly] = useState<boolean>(route?.params?.filterLateOnly || false);
  const [unitTypeFilter, setUnitTypeFilter] = useState<'all' | 'appartement' | 'bureau'>('all');

  // Dropdown visibility
  const [resMenuVisible, setResMenuVisible] = useState(false);
  const [bldMenuVisible, setBldMenuVisible] = useState(false);

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ visible: true, message, type });
  };
  const [menuVisible, setMenuVisible] = useState(false);

  const { isMobile, getColumns } = useResponsive();
  const numColumns = getColumns(1, 2, 3, 4);

  // Selection mode state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Edit mode state
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Delete confirmation state
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [apartmentToDelete, setApartmentToDelete] = useState<string | null>(null);

  // Form state
  const [newUnit, setNewUnit] = useState("");
  const [newTenant, setNewTenant] = useState("");
  const [newTenantContact, setNewTenantContact] = useState("");
  const [newFloor, setNewFloor] = useState("");
  const [newSyndicFee, setNewSyndicFee] = useState("");
  const [addRent, setAddRent] = useState(false);
  const [newRentFee, setNewRentFee] = useState("");
  const [newPaymentFrequency, setNewPaymentFrequency] = useState<"Monthly" | "Yearly">("Monthly");
  const [newIsVacant, setNewIsVacant] = useState(false);
  const [newUnitType, setNewUnitType] = useState<'appartement' | 'bureau'>('appartement');
  const [newPaymentMethod, setNewPaymentMethod] = useState<PaymentMethod>(DEFAULT_PAYMENT_METHOD);
  const [targetBldId, setTargetBldId] = useState(buildingId || buildings[0]?.id);
  const [targetBldMenuVisible, setTargetBldMenuVisible] = useState(false);
  const [floorMenuVisible, setFloorMenuVisible] = useState(false);

  const [newContractStartDate, setNewContractStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [newContractEndDate, setNewContractEndDate] = useState("");
  const [newContractFileUri, setNewContractFileUri] = useState<string | null>(null);
  const [newContractFileName, setNewContractFileName] = useState<string | null>(null);
  const [activeDatePicker, setActiveDatePicker] = useState<"start" | "end" | null>(null);
  const [tempDate, setTempDate] = useState(new Date().toISOString().split("T")[0]);

  const residenceBuildings = residenceId ? buildings.filter(b => b.residenceId === residenceId) : [];
  const resBldIds = residenceBuildings.map(b => b.id);

  const filteredApartments = apartments.filter((a) => {
    // 1. Context Match (Residence/Building)
    let matchesContext = true;
    if (overrideBuildingId) {
      matchesContext = a.buildingId === overrideBuildingId;
    } else if (overrideResidenceId) {
      const allowedBlds = buildings.filter(b => b.residenceId === overrideResidenceId).map(b => b.id);
      matchesContext = allowedBlds.includes(a.buildingId);
    }

    // 2. Search Match
    const matchesSearch = a.unitNumber.includes(searchQuery) ||
      a.tenantName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.tenantContact?.toLowerCase().includes(searchQuery.toLowerCase());

    // 3. Late Filter Match - current month late (main condition only)
    let matchesLate = true;
    if (showLateOnly) {
      matchesLate = getUnitFocusStatus(a, payments) === "late";
    }

    // 4. Unit Type Filter
    const matchesUnitType = unitTypeFilter === 'all'
      || (a.unitType ?? 'appartement') === unitTypeFilter;

    return matchesContext && matchesSearch && matchesLate && matchesUnitType;
  });

  const building = buildingId ? buildings.find((b) => b.id === buildingId) : null;
  const residence = residenceId ? residences.find((r) => r.id === residenceId) : null;

  const handleAdd = () => {
    if (!newUnit.trim()) {
      setNotification({ visible: true, message: i18n.t('errors.fieldRequired', { field: i18n.t('apartments.unitNumberLabel') }), type: 'error' });
      return;
    }

    const buildingApartments = apartments.filter(a => a.buildingId === targetBldId);

    if (!newIsVacant && !newTenant.trim()) {
      showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.tenant') }), 'error');
      return;
    }
    if (!newIsVacant && !newTenantContact.trim()) {
      showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.contact') }), 'error');
      return;
    }

    const processAdd = async () => {
      try {
        // Validate Apartment Quota
        if (userProfile && userProfile.maxApartments != null && userProfile.maxApartments >= 0 && !isEditMode) {
          const remainingApt = Math.max(0, userProfile.maxApartments - apartments.length);
          if (remainingApt <= 0) {
            showNotification(`Quota d'appartements dépassé ! Vous ne pouvez pas ajouter d'autre appartement (Quota admin: ${userProfile.maxApartments}, Utilisés: ${apartments.length}).`, 'error');
            return;
          }
        }

        // Uniqueness check: unit numbers within this building
        const isDuplicate = buildingApartments.some(a => a.unitNumber.toLowerCase() === newUnit.trim().toLowerCase());
        if (isDuplicate) {
          showNotification(i18n.t('errors.alreadyExists', { name: newUnit.trim() }), 'error');
          return;
        }

        // Calculate fees based on new logic
        const syndic = parseFloat(newSyndicFee) || 0;
        const rent = addRent ? (parseFloat(newRentFee) || 0) : 0;
        const total = syndic + rent;
        const contractDates = resolveFormContractDates(
          newContractStartDate,
          newContractEndDate,
          new Date().toISOString()
        );

        await addApartment({
          id: `apt-${Date.now()}`,
          buildingId: targetBldId,
          unitNumber: newUnit,
          tenantName: newIsVacant ? "" : newTenant,
          tenantContact: newIsVacant ? "" : newTenantContact,
          status: (newIsVacant || !newTenant.trim()) ? "Vacant" : "Occupied",
          floor: newFloor !== '' ? parseInt(newFloor) : 1,
          monthlyFee: total,
          yearlyFee: total * 12,
          paymentFrequency: newPaymentFrequency,
          hasSplitFees: addRent,
          syndicFees: syndic,
          rentFees: rent,
          contractStartDate: contractDates.contractStartDate,
          contractEndDate: contractDates.contractEndDate,
          contractFileUri: newContractFileUri || undefined,
          unitType: newUnitType,
          preferredPaymentMethod: newPaymentMethod,
        });
        setNewUnit("");
        setNewTenant("");
        setNewTenantContact("");
        setNewFloor("");
        setNewSyndicFee("");
        setAddRent(false);
        setNewRentFee("");
        setNewIsVacant(false);
        setNewPaymentMethod(DEFAULT_PAYMENT_METHOD);
        setNewContractStartDate(new Date().toISOString().split("T")[0]);
        setNewContractEndDate("");
        setNewContractFileUri(null);
        setNewContractFileName(null);
        setModalVisible(false);
        setNotification({ visible: true, message: i18n.t('apartments.unitAddedSuccessfully'), type: 'success' });
      } catch (error: any) {
        console.error("Error adding apartment:", error);
        showNotification(error?.message || "Limite appartements atteinte", 'error');
      }
    };

    if (!newIsVacant && !newTenant.trim()) {
      if (Platform.OS === 'web') {
        const confirmed = window.confirm(`${i18n.t('apartments.isVacantConfirmationTitle')}\n\n${i18n.t('apartments.isVacantConfirmationMessage')}`);
        if (confirmed) {
          processAdd();
        }
      } else {
        Alert.alert(
          i18n.t('apartments.isVacantConfirmationTitle'),
          i18n.t('apartments.isVacantConfirmationMessage'),
          [
            { text: i18n.t('common.cancel'), style: 'cancel' },
            {
              text: i18n.t('common.confirm'), onPress: () => {
                processAdd();
              }
            }
          ]
        );
      }
    } else {
      const contractDates = resolveFormContractDates(
        newContractStartDate,
        newContractEndDate,
        new Date().toISOString()
      );
      const startDate = new Date(contractDates.contractStartDate);
      const endDate = new Date(contractDates.contractEndDate);
      if (startDate > endDate) {
        setNotification({ visible: true, message: i18n.t('errors.invalidContractDates'), type: 'error' });
        return;
      }
      processAdd();
    }
  };

  const handleSave = () => {
    if (!newUnit.trim()) {
      showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.unitNumberLabel') }), 'error');
      return;
    }

    if (!newIsVacant && !newTenant.trim()) {
      showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.tenant') }), 'error');
      return;
    }
    if (!newIsVacant && !newTenantContact.trim()) {
      showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.contact') }), 'error');
      return;
    }

    const editingApt = isEditMode && editingId ? apartments.find((a) => a.id === editingId) : undefined;
    const contractDates = resolveFormContractDates(
      newContractStartDate,
      newContractEndDate,
      editingApt?.createdAt || new Date().toISOString()
    );
    const start = new Date(contractDates.contractStartDate);
    const end = new Date(contractDates.contractEndDate);
    if (start > end) {
      showNotification(i18n.t('errors.invalidContractDates'), 'error');
      return;
    }

    const processSave = async () => {
      try {
        const syndic = parseFloat(newSyndicFee) || 0;
        const rent = addRent ? (parseFloat(newRentFee) || 0) : 0;
        const total = syndic + rent;

        if (isEditMode && editingId) {
          // Uniqueness check: unit numbers within the target building (excluding self)
          const isDuplicate = apartments.some(a =>
            a.buildingId === targetBldId &&
            a.unitNumber.toLowerCase() === newUnit.trim().toLowerCase() &&
            a.id !== editingId
          );
          if (isDuplicate) {
            showNotification(i18n.t('errors.alreadyExists', { name: newUnit.trim() }), 'error');
            return;
          }

          await updateApartment({
            id: editingId,
            buildingId: targetBldId,
            unitNumber: newUnit.trim(),
            tenantName: newIsVacant ? "" : newTenant.trim(),
            tenantContact: newIsVacant ? "" : newTenantContact.trim(),
            status: (newIsVacant || !newTenant.trim()) ? "Vacant" : "Occupied",
            floor: newFloor !== '' ? parseInt(newFloor) : 1,
            monthlyFee: total,
            yearlyFee: total * 12,
            paymentFrequency: newPaymentFrequency,
            hasSplitFees: addRent,
            syndicFees: syndic,
            rentFees: rent,
            contractStartDate: contractDates.contractStartDate,
            contractEndDate: contractDates.contractEndDate,
            contractFileUri: newContractFileUri || undefined,
            unitType: newUnitType,
            preferredPaymentMethod: newPaymentMethod,
          });
          showNotification(i18n.t('apartments.unitUpdatedSuccessfully'));
        } else {
          // Uniqueness check: unit numbers within the target building
          const isDuplicate = apartments.some(a =>
            a.buildingId === targetBldId &&
            a.unitNumber.toLowerCase() === newUnit.trim().toLowerCase()
          );
          if (isDuplicate) {
            showNotification(i18n.t('errors.alreadyExists', { name: newUnit.trim() }), 'error');
            return;
          }

          await addApartment({
            id: `apt-${Date.now()}`,
            buildingId: targetBldId,
            unitNumber: newUnit.trim(),
            tenantName: newIsVacant ? "" : newTenant.trim(),
            tenantContact: newIsVacant ? "" : newTenantContact.trim(),
            status: (newIsVacant || !newTenant.trim()) ? "Vacant" : "Occupied",
            floor: newFloor !== '' ? parseInt(newFloor) : 1,
            monthlyFee: total,
            yearlyFee: total * 12,
            paymentFrequency: newPaymentFrequency,
            hasSplitFees: addRent,
            syndicFees: syndic,
            rentFees: rent,
            contractStartDate: contractDates.contractStartDate,
            contractEndDate: contractDates.contractEndDate,
            contractFileUri: newContractFileUri || undefined,
            unitType: newUnitType,
            preferredPaymentMethod: newPaymentMethod,
          });
          showNotification(i18n.t('apartments.unitAddedSuccessfully'));
        }

        setIsEditMode(false);
        setEditingId(null);
        resetForm();
        setModalVisible(false);
      } catch (error: any) {
        console.error("Error saving apartment:", error);
        showNotification(error?.message || "Limite appartements atteinte", 'error');
      }
    };

    if (!newIsVacant && !newTenant.trim()) {
      if (Platform.OS === 'web') {
        const confirmed = window.confirm(`${i18n.t('apartments.isVacantConfirmationTitle')}\n\n${i18n.t('apartments.isVacantConfirmationMessage')}`);
        if (confirmed) {
          processSave();
        }
      } else {
        Alert.alert(
          i18n.t('apartments.isVacantConfirmationTitle'),
          i18n.t('apartments.isVacantConfirmationMessage'),
          [
            { text: i18n.t('common.cancel'), style: 'cancel' },
            {
              text: i18n.t('common.confirm'), onPress: () => {
                processSave();
              }
            }
          ]
        );
      }
    } else {
      processSave();
    }
  };

  const handleEdit = (apt: any) => {
    setIsEditMode(true);
    setEditingId(apt.id);
    setNewUnit(apt.unitNumber);
    setNewTenant(apt.tenantName || "");
    setNewTenantContact(apt.tenantContact || "");
    setNewFloor(apt.floor.toString());
    setNewSyndicFee(apt.syndicFees?.toString() || "");
    setAddRent(apt.hasSplitFees || false);
    setNewRentFee(apt.rentFees?.toString() || "");
    setNewPaymentFrequency(apt.paymentFrequency || "Monthly");
    setNewIsVacant(apt.status === "Vacant");
    setNewUnitType(apt.unitType ?? 'appartement');
    setNewPaymentMethod(normalizePaymentMethod(apt.preferredPaymentMethod));
    setTargetBldId(apt.buildingId);
    setNewContractStartDate(apt.contractStartDate || new Date().toISOString().split("T")[0]);
    setNewContractEndDate(apt.contractEndDate || "");
    setNewContractFileUri(apt.contractFileUri || null);
    setNewContractFileName(apt.contractFileUri ? i18n.t('apartments.contractFile') : null);
    setNewContractFileName(apt.contractFileUri ? i18n.t('apartments.contractFile') : null);
    setIsBulkMode(false);
    setModalVisible(true);
  };

  const handleDeleteConfirm = (id: string) => {
    setApartmentToDelete(id);
    setDeleteDialogVisible(true);
  };

  const handleDelete = async () => {
    if (apartmentToDelete) {
      try {
        await deleteApartment(apartmentToDelete);
        showNotification(`${i18n.t("nav.units")} ${i18n.t("apartments.deletedSuccessfully")}`);
      } catch (error) {
        console.error("Error deleting apartment:", error);
        showNotification(i18n.t("errors.generic"), 'error');
      } finally {
        setDeleteDialogVisible(false);
        setApartmentToDelete(null);
      }
    }
  };

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
  };

  const handleBulkDelete = () => {
    Alert.alert(
      i18n.t("apartments.bulkDeleteTitle"),
      i18n.t("apartments.bulkDeleteMessage"),
      [
        { text: i18n.t("common.cancel"), style: "cancel" },
        {
          text: i18n.t("common.delete"),
          style: "destructive",
          onPress: async () => {
            try {
              for (const id of selectedIds) {
                await deleteApartment(id);
              }
              showNotification(`${selectedIds.length} ${i18n.t("nav.units")} ${i18n.t("apartments.deletedSuccessfully")}`);
            } catch (error) {
              console.error("Error bulk deleting apartments:", error);
              showNotification(i18n.t("errors.generic"), "error");
            } finally {
              setSelectedIds([]);
              setSelectionMode(false);
            }
          },
        },
      ]
    );
  };

  const handleBulkImport = async () => {
    setExcelFeedback(null);
    setExcelBusy(true);
    try {
      const workbook = await pickAndReadWorkbook();
      if (!workbook) return;

      const bld = buildings.find((b) => b.id === targetBldId);
      const parsedForm = parseFloat(newSyndicFee);
      const formSyndicAmount = Number.isFinite(parsedForm) && parsedForm >= 0
        ? parsedForm
        : (bld?.syndicAmount || 0);

      const { items, errors, duplicates } = parseApartmentImport(workbook, {
        buildings,
        apartments,
        fallbackBuildingId: targetBldId,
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
        setModalVisible(false);
        setIsBulkMode(false);
        setExcelFeedback(null);
        const msg = i18n.t("residences.importSuccess", { count: items.length });
        const detail = duplicates.length > 0 ? ` (${duplicates.length} ${i18n.t('errors.ignoredDuplicates')})` : "";
        setNotification({ visible: true, message: msg + detail, type: 'success' });
      } else if (duplicates.length > 0) {
        const msg = i18n.t('errors.alreadyExists', { name: duplicates.slice(0, 2).join(", ") + (duplicates.length > 2 ? "..." : "") });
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
        showNotification(i18n.t('common.success'), 'success');
      }
    } catch (error) {
      console.error("File Pick Error:", error);
      showNotification(i18n.t('errors.importError'), 'error');
    }
  };

  const resetForm = () => {
    setNewUnit("");
    setNewTenant("");
    setNewTenantContact("");
    setNewFloor("");
    setNewUnitType('appartement');
    setNewPaymentMethod(DEFAULT_PAYMENT_METHOD);
    setNewContractStartDate(new Date().toISOString().split("T")[0]);
    setNewContractEndDate("");
    setNewContractFileUri(null);
    setNewContractFileName(null);
  };


  const handleDownload = async (format: "PDF" | "EXCEL") => {
    setMenuVisible(false);
    const title = building ? `${building.name} ${i18n.t("nav.units")}` : i18n.t("apartments.allUnits");

    if (format === "PDF") {
      const columns = ["unitNumber", "tenantName", "tenantContact", "status", "monthlyFee"];
      await ExportService.exportToPDF(title, filteredApartments, columns);
    } else {
      // Enrichment for mapping
      const exportData = filteredApartments.map(a => {
        const bld = buildings.find(b => b.id === a.buildingId);
        return {
          ...a,
          buildingName: bld ? bld.name : "",
          tenantName: a.tenantName || i18n.t('apartments.vacantUnit')
        };
      });
      const columns = ["buildingName", "unitNumber", "tenantName", "paymentFrequency", "monthlyFee"];
      await ExportService.exportToExcel("liste_appartements", exportData, columns);
    }
  };

  const focusColors = (status: UnitFocusStatus) => {
    if (status === "late") return { main: Colors.error, chipBg: Colors.error, chipText: "white" as const };
    if (status === "too_late") return { main: "#111111", chipBg: "#111111", chipText: "white" as const };
    if (status === "to_pay") return { main: Colors.warning, chipBg: Colors.warning, chipText: "white" as const };
    return null;
  };

  const focusLabel = (status: UnitFocusStatus) => {
    if (status === "late") return `⚠ ${i18n.t("financial.late").toUpperCase()}`;
    if (status === "too_late") return i18n.t("financial.tooLate").toUpperCase();
    if (status === "to_pay") return i18n.t("apartments.toPay").toUpperCase();
    return null;
  };

  const renderItem = ({ item }: any) => {
    const isSelected = selectedIds.includes(item.id);
    const focus = getUnitFocusStatus(item, payments);
    const focusUi = focusColors(focus);
    const focusChip = focusLabel(focus);
    const isBureau = (item.unitType ?? 'appartement') === 'bureau';
    const bureauColor = '#7C4DFF';
    const accentColor = focusUi?.main ?? (isBureau ? bureauColor : (item.status === "Occupied" ? Colors.success : '#9E9E9E'));
    const displayFee = (!includeRent && item.hasSplitFees ? item.syndicFees : item.monthlyFee) || 0;

    return (
      <View style={[styles.cardWrapper, numColumns > 1 && { flex: 1 / numColumns }]}>
        <Surface style={[
          styles.modernCard,
          isSelected && styles.selectedCard,
          focus === "late" && styles.lateCard,
          focus === "too_late" && styles.tooLateCard,
          isBureau && styles.bureauCard,
        ]} elevation={2}>
          {selectionMode && (
            <View style={styles.checkboxContainer}>
              <Checkbox status={isSelected ? "checked" : "unchecked"} onPress={() => toggleSelection(item.id)} color={Colors.primary} />
            </View>
          )}

          {/* Main tappable area: header + body */}
          <TouchableOpacity
            onPress={() => selectionMode ? toggleSelection(item.id) : navigation.navigate("ApartmentDetail", { apartmentId: item.id })}
            onLongPress={() => { setSelectionMode(true); toggleSelection(item.id); }}
            activeOpacity={0.7}
          >
            {/* Card Header */}
            <View style={[styles.cardTopSection, { backgroundColor: accentColor + '14' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <MaterialCommunityIcons
                  name={isBureau ? 'briefcase-outline' : 'home-outline'}
                  size={14}
                  color={accentColor}
                />
                <View style={[styles.unitBadge, { backgroundColor: accentColor + '28' }]}>
                  <Text style={[styles.unitNumber, { color: accentColor }]}>{item.unitNumber}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                {isBureau && (
                  <Chip
                    style={{ backgroundColor: bureauColor + '22', height: 20 }}
                    textStyle={{ fontSize: 9, color: bureauColor, lineHeight: 12, fontWeight: 'bold' }}
                  >
                    {i18n.t('apartments.unitTypeBureau')}
                  </Chip>
                )}
                <Chip
                  style={[styles.statusChip, {
                    backgroundColor: focusUi
                      ? focusUi.chipBg
                      : (item.status === "Occupied" ? Colors.success + "22" : "#E5E5E5"),
                  }]}
                  textStyle={{
                    fontSize: 9,
                    color: focusUi ? focusUi.chipText : (item.status === "Occupied" ? Colors.success : '#666'),
                    lineHeight: 12,
                    fontWeight: "bold",
                  }}
                >
                  {focusChip || (item.status === "Occupied" ? "Occupé" : "Vacant")}
                </Chip>
              </View>
            </View>

            {/* Card Body */}
            <View style={styles.cardBodySection}>
              <Text variant="titleSmall" numberOfLines={1} style={{ fontWeight: "bold", color: focusUi?.main ?? Colors.textPrimary }}>
                {item.tenantName || i18n.t("apartments.vacantUnit")}
              </Text>
              <Text variant="bodySmall" style={{ color: Colors.textSecondary, marginTop: 2 }}>
                {item.floor === 0 ? 'RDC' : `Étage ${item.floor}`}
              </Text>
              <Text style={{ fontWeight: 'bold', color: accentColor, marginTop: 6, fontSize: 15 }}>
                {displayFee.toLocaleString()} MAD
              </Text>
            </View>
          </TouchableOpacity>

          {/* Card Footer: action buttons */}
          {!selectionMode && (
            <View style={styles.cardFooterActions}>
              <TouchableOpacity
                style={styles.footerActionBtn}
                onPress={() => navigation.navigate("BuildingPaymentScreen", paymentManagementParams({ buildingId: item.buildingId }))}
              >
                <MaterialCommunityIcons name="cash-multiple" size={16} color={Colors.success} />
              </TouchableOpacity>
              <View style={styles.footerActionDivider} />
              <TouchableOpacity style={styles.footerActionBtn} onPress={() => handleEdit(item)}>
                <MaterialCommunityIcons name="pencil" size={16} color={Colors.primary} />
              </TouchableOpacity>
              <View style={styles.footerActionDivider} />
              <TouchableOpacity style={styles.footerActionBtn} onPress={() => handleDeleteConfirm(item.id)}>
                <MaterialCommunityIcons name="delete" size={16} color={Colors.error} />
              </TouchableOpacity>
            </View>
          )}
        </Surface>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title={building ? `${building.name}` : (residence ? residence.name : i18n.t('apartments.allUnits'))}
        subtitle={selectionMode ? `${selectedIds.length} ${i18n.t('residences.selected')}` : i18n.t('nav.units')}
        onBack={() => navigation.goBack()}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {!isMobile && (
              <View style={styles.viewToggleContainer}>
                <IconButton
                  icon="view-grid"
                  iconColor={viewMode === 'grid' ? '#fff' : 'rgba(255,255,255,0.65)'}
                  containerColor={viewMode === 'grid' ? 'rgba(255,255,255,0.22)' : 'transparent'}
                  onPress={() => setViewMode('grid')}
                  size={20}
                />
                <IconButton
                  icon="format-list-bulleted"
                  iconColor={viewMode === 'table' ? '#fff' : 'rgba(255,255,255,0.65)'}
                  containerColor={viewMode === 'table' ? 'rgba(255,255,255,0.22)' : 'transparent'}
                  onPress={() => setViewMode('table')}
                  size={20}
                />
              </View>
            )}
            {selectionMode ? (
              <IconButton icon="close" iconColor="#fff" onPress={() => { setSelectionMode(false); setSelectedIds([]); }} />
            ) : (
              <Menu visible={menuVisible} onDismiss={() => setMenuVisible(false)} anchor={<IconButton icon="file-export-outline" mode="contained" containerColor="rgba(255,255,255,0.2)" iconColor="white" onPress={() => setMenuVisible(true)} />}>
                <Menu.Item onPress={() => handleDownload("PDF")} title={i18n.t("residences.exportAsPdf")} leadingIcon="file-pdf-box" />
                <Menu.Item onPress={() => handleDownload("EXCEL")} title={i18n.t("residences.exportAsExcel")} leadingIcon="file-excel" />
              </Menu>
            )}
          </View>
        }
      />
      <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
        <View style={styles.searchContainer}>
          <Searchbar placeholder={i18n.t("apartments.searchPlaceholder")} onChangeText={setSearchQuery} value={searchQuery} style={styles.searchBar} inputStyle={{ fontSize: 14 }} iconColor={Colors.primary} elevation={0} />

          <View style={styles.filterBar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
              {/* Residence Filter */}
              <Menu
                visible={resMenuVisible}
                onDismiss={() => setResMenuVisible(false)}
                anchor={
                  <TouchableOpacity style={styles.filterChip} onPress={() => setResMenuVisible(true)}>
                    <MaterialCommunityIcons name="home-city" size={16} color={Colors.primary} />
                    <Text style={styles.filterChipText}>
                      {overrideResidenceId ? residences.find(r => r.id === overrideResidenceId)?.name : i18n.t("residences.allResidences")}
                    </Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color={Colors.textSecondary} />
                  </TouchableOpacity>
                }
              >
                <Menu.Item onPress={() => { setOverrideResidenceId(null); setOverrideBuildingId(null); setResMenuVisible(false); }} title={i18n.t("residences.allResidences")} />
                {residences.map(res => (
                  <Menu.Item key={res.id} onPress={() => { setOverrideResidenceId(res.id); setOverrideBuildingId(null); setResMenuVisible(false); }} title={res.name} />
                ))}
              </Menu>

              {/* Building Filter */}
              <Menu
                visible={bldMenuVisible}
                onDismiss={() => setBldMenuVisible(false)}
                anchor={
                  <TouchableOpacity style={styles.filterChip} onPress={() => setBldMenuVisible(true)}>
                    <MaterialCommunityIcons name="office-building" size={16} color="#7C4DFF" />
                    <Text style={styles.filterChipText}>
                      {overrideBuildingId ? buildings.find(b => b.id === overrideBuildingId)?.name : i18n.t("buildings.allBuildings")}
                    </Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color={Colors.textSecondary} />
                  </TouchableOpacity>
                }
              >
                <Menu.Item onPress={() => { setOverrideBuildingId(null); setBldMenuVisible(false); }} title={i18n.t("buildings.allBuildings")} />
                {buildings.filter(b => !overrideResidenceId || b.residenceId === overrideResidenceId).map(bld => (
                  <Menu.Item key={bld.id} onPress={() => { setOverrideBuildingId(bld.id); setBldMenuVisible(false); }} title={bld.name} />
                ))}
              </Menu>

              {/* Unit Type Filter */}
              <TouchableOpacity
                style={[styles.filterChip, unitTypeFilter === 'appartement' && styles.activeFilterChip]}
                onPress={() => setUnitTypeFilter(prev => prev === 'appartement' ? 'all' : 'appartement')}
              >
                <MaterialCommunityIcons name="home-outline" size={16} color={unitTypeFilter === 'appartement' ? 'white' : Colors.primary} />
                <Text style={[styles.filterChipText, unitTypeFilter === 'appartement' && styles.activeFilterChipText]}>{i18n.t('apartments.filterAppartements')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterChip, unitTypeFilter === 'bureau' && { ...styles.activeFilterChip, backgroundColor: '#7C4DFF' }]}
                onPress={() => setUnitTypeFilter(prev => prev === 'bureau' ? 'all' : 'bureau')}
              >
                <MaterialCommunityIcons name="briefcase-outline" size={16} color={unitTypeFilter === 'bureau' ? 'white' : '#7C4DFF'} />
                <Text style={[styles.filterChipText, unitTypeFilter === 'bureau' && styles.activeFilterChipText]}>{i18n.t('apartments.filterBureaux')}</Text>
              </TouchableOpacity>

              {/* Late Toggle */}
              <TouchableOpacity
                style={[styles.filterChip, showLateOnly && styles.activeFilterChip]}
                onPress={() => setShowLateOnly(!showLateOnly)}
              >
                <MaterialCommunityIcons name={showLateOnly ? "clock-alert" : "clock-alert-outline"} size={16} color={showLateOnly ? "white" : Colors.error} />
                <Text style={[styles.filterChipText, showLateOnly && styles.activeFilterChipText]}>Retards</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>

        {viewMode === 'grid' || isMobile ? (
          <FlatList
            key={`apt-list-${numColumns}`}
            data={filteredApartments}
            renderItem={renderItem}
            numColumns={numColumns}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
            columnWrapperStyle={numColumns > 1 ? { gap: 15 } : null}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
            <Surface style={styles.tableCard} elevation={2}>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableHeaderText, { flex: 0.8 }]}>{i18n.t('apartments.unitNumberLabel')}</Text>
                <Text style={[styles.tableHeaderText, { flex: 2 }]}>{i18n.t('apartments.tenant')}</Text>
                <Text style={[styles.tableHeaderText, { flex: 1 }]}>{i18n.t('common.status')}</Text>
                <Text style={[styles.tableHeaderText, { flex: 1 }]}>{i18n.t('apartments.fee')}</Text>
                <Text style={[styles.tableHeaderText, { flex: 1, textAlign: 'right' }]}>{i18n.t('common.actions')}</Text>
              </View>
              {filteredApartments.map((item) => {
                const focus = getUnitFocusStatus(item, payments);
                const isLate = focus === "late";
                const isTooLate = focus === "too_late";
                const accent = isLate ? Colors.error : isTooLate ? "#111111" : (item.status === "Occupied" ? Colors.success : Colors.textSecondary);
                const statusLabel = isLate
                  ? i18n.t("financial.late").toUpperCase()
                  : isTooLate
                    ? i18n.t("financial.tooLate").toUpperCase()
                    : (item.status === "Occupied" ? "Occupé" : "Vacant");
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.tableRow}
                    onPress={() => selectionMode ? toggleSelection(item.id) : navigation.navigate("ApartmentDetail", { apartmentId: item.id })}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 0.8 }}>
                      <Surface style={[styles.tableUnitBadge, { backgroundColor: (isLate || isTooLate) ? accent + '15' : (item.status === "Occupied" ? Colors.success + "15" : "#EEE") }]}>
                        <Text style={{ fontWeight: 'bold', color: accent }}>{item.unitNumber}</Text>
                      </Surface>
                    </View>
                    <Text style={[styles.tableCell, { flex: 2, fontWeight: '500' }]}>{item.tenantName || i18n.t("apartments.vacantUnit")}</Text>
                    <View style={{ flex: 1 }}>
                      <Chip
                        style={[styles.smallChip, { backgroundColor: (isLate || isTooLate) ? accent : (item.status === "Occupied" ? Colors.success + "15" : "#EEE") }]}
                        textStyle={{ fontSize: 10, color: (isLate || isTooLate) ? "white" : (item.status === "Occupied" ? Colors.success : Colors.textSecondary) }}
                      >
                        {statusLabel}
                      </Chip>
                    </View>
                    <Text style={[styles.tableCell, { flex: 1 }]}>{(!includeRent && item.hasSplitFees ? item.syndicFees : item.monthlyFee)} MAD</Text>
                    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end' }}>
                      <IconButton icon="pencil" size={18} iconColor={Colors.primary} onPress={() => handleEdit(item)} />
                      <IconButton icon="delete" size={18} iconColor="#D32F2F" onPress={() => handleDeleteConfirm(item.id)} />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </Surface>
          </ScrollView>
        )}

        <Portal>
          <Modal visible={isModalVisible} onDismiss={() => { setModalVisible(false); setIsEditMode(false); setEditingId(null); resetForm(); }} contentContainerStyle={styles.modal}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: formScrollMaxH }}
              contentContainerStyle={{ paddingBottom: 8 }}
              keyboardShouldPersistTaps="handled"
            >
            <View style={styles.modalTabs}>
              <TouchableOpacity onPress={() => setIsBulkMode(false)} style={[styles.modalTab, !isBulkMode && styles.activeTab]}><Text style={[styles.tabText, !isBulkMode && styles.activeTabText]}>{isEditMode ? i18n.t("common.edit") : i18n.t("residences.singleAdd")}</Text></TouchableOpacity>
              {!isEditMode && (
                <TouchableOpacity
                  onPress={() => {
                    setIsBulkMode(true);
                    if (!newSyndicFee) {
                      const bld = buildings.find((b) => b.id === targetBldId);
                      if (bld?.syndicAmount != null) setNewSyndicFee(String(bld.syndicAmount));
                    }
                  }}
                  style={[styles.modalTab, isBulkMode && styles.activeTab]}
                >
                  <Text style={[styles.tabText, isBulkMode && styles.activeTabText]}>{i18n.t("residences.bulkImport")}</Text>
                </TouchableOpacity>
              )}
            </View>

            <Text variant="titleLarge" style={styles.modalMainTitle}>{isEditMode ? i18n.t("apartments.editUnit") : (isBulkMode ? i18n.t("residences.importExcelFile") : i18n.t("apartments.addUnitTitle"))}</Text>

            {/* ── Unit Type Toggle (Appartement / Bureau) ─ always visible when not bulk ── */}
            {!isBulkMode && (
              <View style={{ flexDirection: 'row', backgroundColor: '#F0F0F0', borderRadius: 8, padding: 2, marginBottom: 6 }}>
                <TouchableOpacity
                  onPress={() => setNewUnitType('appartement')}
                  style={[{ flex: 1, paddingVertical: 5, alignItems: 'center', borderRadius: 6, flexDirection: 'row', justifyContent: 'center', gap: 4 },
                    newUnitType === 'appartement' && { backgroundColor: 'white', elevation: 1 }]}
                >
                  <MaterialCommunityIcons name="home-outline" size={14} color={newUnitType === 'appartement' ? Colors.primary : '#999'} />
                  <Text style={{ fontWeight: 'bold', color: newUnitType === 'appartement' ? Colors.primary : '#999', fontSize: 11 }}>{i18n.t('apartments.unitTypeAppartement')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setNewUnitType('bureau')}
                  style={[{ flex: 1, paddingVertical: 5, alignItems: 'center', borderRadius: 6, flexDirection: 'row', justifyContent: 'center', gap: 4 },
                    newUnitType === 'bureau' && { backgroundColor: 'white', elevation: 1 }]}
                >
                  <MaterialCommunityIcons name="briefcase-outline" size={14} color={newUnitType === 'bureau' ? '#7C4DFF' : '#999'} />
                  <Text style={{ fontWeight: 'bold', color: newUnitType === 'bureau' ? '#7C4DFF' : '#999', fontSize: 11 }}>{i18n.t('apartments.unitTypeBureau')}</Text>
                </TouchableOpacity>
              </View>
            )}

            {!buildingId && !isEditMode && (
              <View style={{ marginBottom: 15, alignSelf: 'flex-start' }}>
                <Text variant="labelMedium" style={{ marginBottom: 5, color: Colors.textSecondary }}>Sélectionner un immeuble :</Text>
                <Menu
                  visible={targetBldMenuVisible}
                  onDismiss={() => setTargetBldMenuVisible(false)}
                  anchor={<Button mode="outlined" onPress={() => setTargetBldMenuVisible(true)} icon="office-building">{buildings.find(b => b.id === targetBldId)?.name || "Sélectionner"}</Button>}
                >
                  {buildings.map(b => (
                    <Menu.Item key={b.id} onPress={() => { setTargetBldId(b.id); setTargetBldMenuVisible(false); }} title={b.name} />
                  ))}
                </Menu>
              </View>
            )}

            {!isBulkMode ? (
              <View>
                {userProfile && (
                  <Surface style={{ padding: 10, borderRadius: 10, backgroundColor: '#E3F2FD', marginBottom: 12 }} elevation={0}>
                    <Text style={{ fontSize: 12, color: '#1565C0', fontWeight: 'bold', marginBottom: 3 }}>
                      📊 Quota d'appartements de votre compte :
                    </Text>
                    <Text style={{ fontSize: 11, color: '#1E88E5' }}>
                      • Appartements : {apartments.length} / {formatQuotaLabel(userProfile.maxApartments)} {(userProfile.maxApartments ?? 0) >= 0 ? `(Reste disponible : ${Math.max(0, (userProfile.maxApartments ?? 0) - apartments.length)})` : '(Illimité)'}
                    </Text>
                  </Surface>
                )}
                <View style={styles.formColumn}>
                    <View style={{ flexDirection: "row", gap: 8, marginBottom: 6, alignItems: "center" }}>
                      <TextInput label={newUnitType === 'bureau' ? i18n.t("apartments.officeNumberLabel") : i18n.t("apartments.unitNumberLabel")} value={newUnit} onChangeText={setNewUnit} style={{ flex: 1 }} mode="outlined" keyboardType="numeric" dense />
                      <View style={{ flex: 1 }}>
                        <Menu
                          visible={floorMenuVisible}
                          onDismiss={() => setFloorMenuVisible(false)}
                          anchor={
                            <TouchableOpacity onPress={() => setFloorMenuVisible(true)}>
                              <TextInput
                                label={i18n.t("buildings.floor")}
                                value={newFloor === '0' || newFloor === '' ? 'RDC' : `Étage ${newFloor}`}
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
                          {(() => {
                            const bld = buildings.find(b => b.id === (targetBldId || buildingId));
                            if (!bld) {
                              return (
                                <Menu.Item
                                  key="no-bld"
                                  title="Sélectionnez d'abord un immeuble"
                                  titleStyle={{ color: '#999', fontStyle: 'italic', fontSize: 12 }}
                                  onPress={() => setFloorMenuVisible(false)}
                                />
                              );
                            }
                            const floorCount = bld.floors || 0;
                            return Array.from({ length: floorCount + 1 }, (_, i) => (
                              <Menu.Item
                                key={i}
                                onPress={() => {
                                  setNewFloor(i.toString());
                                  setFloorMenuVisible(false);
                                }}
                                title={i === 0 ? "RDC" : `Étage ${i}`}
                              />
                            ));
                          })()}
                        </Menu>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={{ fontSize: 11, color: Colors.textSecondary }}>{i18n.t('apartments.markAsVacant')}</Text>
                        <Switch value={newIsVacant} onValueChange={setNewIsVacant} color={Colors.primary} style={{ transform: [{ scale: 0.7 }] }} />
                      </View>
                    </View>
                    <View style={{ flexDirection: "row", gap: 8, marginBottom: 6 }}>
                      <TextInput label={i18n.t("apartments.tenant")} value={newTenant} onChangeText={setNewTenant} style={[styles.input, { flex: 1, marginBottom: 0 }, newIsVacant && { opacity: 0.5 }]} mode="outlined" disabled={newIsVacant} dense />
                      <TextInput label={i18n.t("apartments.contact")} value={newTenantContact} onChangeText={setNewTenantContact} style={[styles.input, { flex: 1, marginBottom: 0 }, newIsVacant && { opacity: 0.5 }]} mode="outlined" keyboardType="phone-pad" disabled={newIsVacant} dense />
                    </View>
                    <View style={{ flexDirection: "row", gap: 8, marginBottom: 6, alignItems: "center" }}>
                      <TextInput
                        label={i18n.t('splitFees.syndicFees')}
                        value={newSyndicFee}
                        onChangeText={setNewSyndicFee}
                        style={[styles.input, { flex: 1, marginBottom: 0 }]}
                        mode="outlined"
                        keyboardType="numeric"
                        dense
                      />
                      <TouchableOpacity onPress={() => setAddRent(!addRent)} style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 4 }}>
                        <Checkbox.Android status={addRent ? 'checked' : 'unchecked'} onPress={() => setAddRent(!addRent)} color={Colors.primary} />
                        <Text style={{ fontSize: 11 }}>{i18n.t('splitFees.addRentFees')}</Text>
                      </TouchableOpacity>
                      {addRent && (
                        <TextInput
                          label={i18n.t('splitFees.rentFees')}
                          value={newRentFee}
                          onChangeText={setNewRentFee}
                          style={[styles.input, { flex: 1, marginBottom: 0 }]}
                          mode="outlined"
                          keyboardType="numeric"
                          dense
                        />
                      )}
                    </View>
                    <View style={{ flexDirection: "row", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                      <View style={styles.frequencyContainer}>
                        <Text style={styles.frequencyLabel}>{i18n.t("apartments.paymentFrequency")}</Text>
                        <View style={styles.frequencyButtons}>
                          <TouchableOpacity style={[styles.frequencyButton, newPaymentFrequency === "Monthly" && styles.activeFrequencyButton]} onPress={() => setNewPaymentFrequency("Monthly")}><Text style={[styles.frequencyButtonText, { fontSize: 11 }, newPaymentFrequency === "Monthly" && styles.activeFrequencyButtonText]}>{i18n.t("financial.monthly")}</Text></TouchableOpacity>
                          <TouchableOpacity style={[styles.frequencyButton, newPaymentFrequency === "Yearly" && styles.activeFrequencyButton]} onPress={() => setNewPaymentFrequency("Yearly")}><Text style={[styles.frequencyButtonText, { fontSize: 11 }, newPaymentFrequency === "Yearly" && styles.activeFrequencyButtonText]}>{i18n.t("financial.yearly")}</Text></TouchableOpacity>
                        </View>
                      </View>
                      <View style={{ flex: 1.5 }}>
                        <PaymentMethodPicker value={newPaymentMethod} onChange={setNewPaymentMethod} compact />
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
                      <TouchableOpacity style={{ flex: 1 }} onPress={() => { setTempDate(newContractStartDate || new Date().toISOString().split("T")[0]); setActiveDatePicker("start"); }}>
                        <TextInput label={i18n.t('apartments.contractStart') + ' *'} value={newContractStartDate} mode="outlined" editable={false} pointerEvents="none" dense right={<TextInput.Icon icon="calendar" />} />
                      </TouchableOpacity>
                      <TouchableOpacity style={{ flex: 1 }} onPress={() => { setTempDate(newContractEndDate || new Date().toISOString().split("T")[0]); setActiveDatePicker("end"); }}>
                        <TextInput label={i18n.t('apartments.contractEnd')} value={newContractEndDate} mode="outlined" editable={false} pointerEvents="none" dense right={<TextInput.Icon icon="calendar" />} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.contractUploadBtn}
                        onPress={handleFileUpload}
                      >
                        <MaterialCommunityIcons name={newContractFileUri ? "file-check" : "file-upload-outline"} size={18} color={Colors.primary} />
                      </TouchableOpacity>
                    </View>
                    <Text variant="labelSmall" style={{ color: Colors.textSecondary, marginTop: 4 }}>
                      {i18n.t('apartments.contractEndHint')}
                    </Text>
                </View>
                <View style={styles.modalActions}>
                  <Button
                    mode="contained"
                    onPress={isEditMode ? handleSave : handleAdd}
                    style={styles.flexBtn}
                    compact
                    disabled={profileLoading}
                    loading={profileLoading}
                  >
                    {profileLoading ? "Chargement profil…" : (isEditMode ? i18n.t("common.save") : i18n.t("common.add"))}
                  </Button>
                  <Button
                    onPress={() => {
                      setModalVisible(false);
                      resetForm();
                    }}
                    textColor="#666"
                    style={styles.flexBtn}
                    compact
                  >
                    {i18n.t("common.cancel")}
                  </Button>
                </View>
              </View>
            ) : (
              <View style={{ alignItems: "center", paddingVertical: 10 }}>
                <MaterialCommunityIcons name="file-excel" size={60} color={Colors.success} style={{ marginBottom: 12 }} />
                <Text style={{ textAlign: "center", color: "#1A1A1A", fontWeight: "bold", fontSize: 16, marginBottom: 5 }}>
                  Importer des Appartements via Excel
                </Text>
                <Text style={{ textAlign: "center", color: "#666", fontSize: 13, marginBottom: 15 }}>
                  Téléchargez le modèle et importez votre fichier. Pas besoin d'ID.
                </Text>
                <Button
                  mode="outlined"
                  icon="download"
                  onPress={() => downloadTemplate('apartments')}
                  style={{ width: '100%', marginBottom: 10, borderColor: Colors.success }}
                  textColor={Colors.success}
                >
                  Télécharger le modèle
                </Button>
                <Text variant="labelSmall" style={{ color: Colors.textSecondary, marginBottom: 15, alignSelf: 'flex-start' }}>
                  FR / EN / Darija : Immeuble, Appartement, Etage, Locataire, Contact, Montant Syndic, Frequence{"\n"}
                  عمارة، شقة، طابق، كاري…  —  RDC ou 0 jusqu’aux étages de l’immeuble. Lignes vides ignorées.
                </Text>
                <ExcelSyndicImportOptions
                  syndicAmount={newSyndicFee}
                  onChangeSyndicAmount={setNewSyndicFee}
                  useExcelPrice={excelUseSyndicFromFile}
                  onToggleUseExcel={() => setExcelUseSyndicFromFile((v) => !v)}
                />
                <ExcelImportBanner message={excelFeedback?.message} type={excelFeedback?.type} />
                <Button mode="contained" icon="upload" onPress={handleBulkImport} style={[styles.modalBtn, { width: "100%" }]} loading={excelBusy} disabled={excelBusy}>
                  {i18n.t("residences.pickExcelFile")}
                </Button>
                <Button onPress={() => setIsBulkMode(false)} textColor="#666" style={{ marginTop: 8 }}>
                  {i18n.t("common.cancel")}
                </Button>
              </View>
            )}
            </ScrollView>
          </Modal>

          <DeleteConfirmationDialog
            visible={deleteDialogVisible}
            onDismiss={() => setDeleteDialogVisible(false)}
            onConfirm={handleDelete}
            title={i18n.t("apartments.deleteConfirmTitle")}
            message={i18n.t("apartments.deleteConfirmMessage")}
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

      </SafeAreaView>
      {!selectionMode && <FAB
        icon={profileLoading ? "account-clock-outline" : "plus"}
        style={styles.fab}
        disabled={profileLoading}
        onPress={() => {
          if (profileLoading) {
            setNotification({ visible: true, message: "Chargement profil…", type: 'error' });
            return;
          }
          if (buildings.length === 0) {
            setNotification({ visible: true, message: "Vous devez d'abord créer une résidence et un immeuble.", type: 'error' });
            return;
          }
          setIsEditMode(false);
          setEditingId(null);
          resetForm();
          setTargetBldId(buildingId || overrideBuildingId || buildings[0]?.id);
          setModalVisible(true);
        }}
        color="white"
        label={profileLoading ? "Chargement profil…" : i18n.t("apartments.addUnitTitle")}
      />}
      {selectionMode && selectedIds.length > 0 && <FAB icon="delete" style={[styles.fab, { backgroundColor: "#D32F2F" }]} onPress={handleBulkDelete} color="white" label={`${i18n.t("common.delete")} (${selectedIds.length})`} />}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  searchContainer: { paddingHorizontal: 16, paddingTop: 12 },
  searchBar: { backgroundColor: "white", borderRadius: 12, borderWidth: 1, borderColor: "#F0F0F0" },
  viewToggleContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    padding: 2,
    marginRight: 6,
  },
  tableCard: {
    backgroundColor: 'white',
    borderRadius: 20,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  tableHeaderText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  tableCell: {
    fontSize: 14,
    color: Colors.textPrimary,
  },
  tableUnitBadge: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  smallChip: {
    height: 22,
    alignSelf: 'flex-start',
  },
  filterBar: {
    marginTop: 12,
  },
  filterScroll: {
    gap: 10,
    paddingRight: 20,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  activeFilterChip: {
    backgroundColor: Colors.error,
    borderColor: Colors.error,
  },
  filterChipText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  activeFilterChipText: {
    color: 'white',
  },
  cardWrapper: { marginBottom: 16 },
  modernCard: { backgroundColor: "white", borderRadius: 20, overflow: "hidden" },
  selectedCard: { borderWidth: 2, borderColor: Colors.primary },
  lateCard: { backgroundColor: "#FFF5F5", borderWidth: 2, borderColor: Colors.error, borderLeftWidth: 5 },
  tooLateCard: { backgroundColor: "#F5F5F5", borderWidth: 2, borderColor: "#111111", borderLeftWidth: 5 },
  bureauCard: { borderLeftWidth: 4, borderLeftColor: '#7C4DFF', backgroundColor: '#FAFAFF' },
  checkboxContainer: { position: "absolute", top: 10, right: 10, zIndex: 10, backgroundColor: "white", borderRadius: 20 },
  cardTopSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, paddingBottom: 10 },
  cardBodySection: { paddingHorizontal: 14, paddingBottom: 14 },
  cardFooterActions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  footerActionBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  footerActionDivider: { width: 1, backgroundColor: '#F0F0F0' },
  statusChip: { height: 24, paddingHorizontal: 0 },
  unitBadge: { width: 44, height: 44, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  unitNumber: { fontWeight: "bold", fontSize: 16 },
  fab: { position: "absolute", margin: 16, right: 0, bottom: 80, backgroundColor: Colors.primary, borderRadius: 24, elevation: 4 },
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
  modalTabs: { flexDirection: "row", backgroundColor: "#F5F5F5", borderRadius: 10, padding: 3, marginBottom: 6 },
  modalTab: { flex: 1, paddingVertical: 5, alignItems: "center", borderRadius: 8 },
  activeTab: { backgroundColor: "white", elevation: 2 },
  tabText: { color: "#666", fontWeight: "bold", fontSize: 12 },
  activeTabText: { color: Colors.primary },
  modalMainTitle: { fontWeight: "bold", marginBottom: 6, color: "#1A1A1A", fontSize: 16 },
  input: { marginBottom: 0, backgroundColor: "white" },
  modalBtn: { borderRadius: 10, paddingVertical: 2, marginTop: 4 },
  modalActions: { flexDirection: 'row-reverse', gap: 8, marginTop: 10 },
  flexBtn: { flex: 1, borderRadius: 10 },
  formColumn: { width: "100%", gap: 4 },
  formGrid: { flexDirection: "column", gap: 10 },
  formCol: { width: "100%" },
  frequencyContainer: { marginBottom: 0, flex: 1, minWidth: 120 },
  frequencyLabel: { color: "#666", marginBottom: 3, fontSize: 10, fontWeight: "600" },
  frequencyButtons: { flexDirection: "row", gap: 4 },
  frequencyButton: { flex: 1, paddingVertical: 5, alignItems: "center", borderRadius: 6, borderWidth: 1, borderColor: "#DDD" },
  activeFrequencyButton: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  frequencyButtonText: { color: "#666", fontWeight: "600" },
  activeFrequencyButtonText: { color: "white" },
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

  pickerModal: { backgroundColor: 'white', padding: 0, margin: 40, borderRadius: 16, maxHeight: 400, maxWidth: 400, width: '100%', alignSelf: 'center' },
  pickerTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', padding: 20, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  pickerItem: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f5f5f5' },
  activePickerItem: { backgroundColor: '#E3F2FD' },
  pickerText: { fontSize: 16, color: '#333', textAlign: 'center' },
  activePickerText: { color: Colors.primary, fontWeight: '600' },
});
