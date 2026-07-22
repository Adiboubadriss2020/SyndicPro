import React, { useState } from "react";
import { View, FlatList, StyleSheet, TouchableOpacity, Alert, Platform, ScrollView } from "react-native";
import { Text, Searchbar, Chip, FAB, Portal, Modal, TextInput, Button, IconButton, Surface, Menu, Checkbox, Dialog, Switch } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../../constants/Colors";
import { useData, isPaymentLate } from "../../context/DataContext";
import { Apartment } from "../../types";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ExportService } from "../../services/ExportService";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as XLSX from "xlsx";
import i18n from "../../i18n";
import { useResponsive } from '../../hooks/useResponsive';
import { ResponsiveLayout } from '../../components/layout/ResponsiveLayout';
import { DeleteConfirmationDialog } from '../../components/DeleteConfirmationDialog';
import { CenteredNotification } from "../../components/CenteredNotification";
import { getRowValue, downloadTemplate } from '../../utils/excelHelper';

export const ApartmentListScreen = ({ route, navigation }: any) => {
  const buildingId = route?.params?.buildingId;
  const residenceId = route?.params?.residenceId;
  const { apartments, buildings, residences, payments, addApartment, updateApartment, deleteApartment, bulkAddApartments, includeRent } = useData();
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalVisible, setModalVisible] = useState(false);
  const [isBulkMode, setIsBulkMode] = useState(false);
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

    // 3. Late Filter Match
    let matchesLate = true;
    if (showLateOnly) {
      matchesLate = payments.some(p => p.apartmentId === a.id && isPaymentLate(p));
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
          contractStartDate: newContractStartDate,
          contractEndDate: newContractEndDate,
          contractFileUri: newContractFileUri || undefined,
          unitType: newUnitType,
        });
        setNewUnit("");
        setNewTenant("");
        setNewTenantContact("");
        setNewFloor("");
        setNewSyndicFee("");
        setAddRent(false);
        setNewRentFee("");
        setNewIsVacant(false);
        setNewContractStartDate(new Date().toISOString().split("T")[0]);
        setNewContractEndDate("");
        setNewContractFileUri(null);
        setNewContractFileName(null);
        setModalVisible(false);
        setNotification({ visible: true, message: i18n.t('apartments.unitAddedSuccessfully'), type: 'success' });
      } catch (error: any) {
        console.error("Error adding apartment:", error);
        showNotification(i18n.t('errors.generic') || "Une erreur est survenue", 'error');
      }
    };

    if (!newIsVacant && !newTenant.trim()) {
      if (Platform.OS === 'web') {
        const confirmed = window.confirm(`${i18n.t('apartments.isVacantConfirmationTitle')}\n\n${i18n.t('apartments.isVacantConfirmationMessage')}`);
        if (confirmed) {
          if (!newContractStartDate || !newContractEndDate) {
            setNotification({ visible: true, message: i18n.t('errors.fieldRequired', { field: i18n.t('apartments.contractDates') }), type: 'error' });
            return;
          }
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
                if (!newContractStartDate || !newContractEndDate) {
                  setNotification({ visible: true, message: i18n.t('errors.fieldRequired', { field: i18n.t('apartments.contractDates') }), type: 'error' });
                  return;
                }
                processAdd();
              }
            }
          ]
        );
      }
    } else {
      if (!newContractStartDate || !newContractEndDate) {
        setNotification({ visible: true, message: i18n.t('errors.fieldRequired', { field: i18n.t('apartments.contractDates') }), type: 'error' });
        return;
      }
      const startDate = new Date(newContractStartDate);
      const endDate = new Date(newContractEndDate);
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

    if (newContractStartDate && newContractEndDate) {
      const start = new Date(newContractStartDate);
      const end = new Date(newContractEndDate);
      if (start > end) {
        showNotification(i18n.t('errors.invalidContractDates'), 'error');
        return;
      }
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
            contractStartDate: newContractStartDate,
            contractEndDate: newContractEndDate,
            contractFileUri: newContractFileUri || undefined,
            unitType: newUnitType,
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
            contractStartDate: newContractStartDate,
            contractEndDate: newContractEndDate,
            contractFileUri: newContractFileUri || undefined,
            unitType: newUnitType,
          });
          showNotification(i18n.t('apartments.unitAddedSuccessfully'));
        }

        setIsEditMode(false);
        setEditingId(null);
        resetForm();
        setModalVisible(false);
      } catch (error: any) {
        console.error("Error saving apartment:", error);
        showNotification(i18n.t('errors.generic') || "Une erreur est survenue", 'error');
      }
    };

    if (!newIsVacant && !newTenant.trim()) {
      if (Platform.OS === 'web') {
        const confirmed = window.confirm(`${i18n.t('apartments.isVacantConfirmationTitle')}\n\n${i18n.t('apartments.isVacantConfirmationMessage')}`);
        if (confirmed) {
          if (!newContractStartDate || !newContractEndDate) {
            showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.contractDates') }), 'error');
            return;
          }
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
                if (!newContractStartDate || !newContractEndDate) {
                  showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.contractDates') }), 'error');
                  return;
                }
                processSave();
              }
            }
          ]
        );
      }
    } else {
      if (!newContractStartDate || !newContractEndDate) {
        showNotification(i18n.t('errors.fieldRequired', { field: i18n.t('apartments.contractDates') }), 'error');
        return;
      }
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
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "text/csv"],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const uri = result.assets[0].uri;
      let workbook;

      if (Platform.OS === "web") {
        const response = await fetch(uri);
        const arrayBuffer = await response.arrayBuffer();
        workbook = XLSX.read(arrayBuffer, { type: "array" });
      } else {
        const b64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" });
        workbook = XLSX.read(b64, { type: "base64" });
      }

      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rawData: any[] = XLSX.utils.sheet_to_json(sheet);

      // Filter out completely empty or blank rows to prevent crashes
      const data = rawData.filter(row => {
        return Object.values(row).some(val => val !== null && val !== undefined && val.toString().trim() !== "");
      });

      if (data.length === 0) {
        setNotification({ visible: true, message: i18n.t('errors.fileEmpty'), type: 'error' });
        return;
      }

      const unitsByBuilding: Record<string, number> = {};
      const existingUnits = new Set(apartments.map(a => `${a.buildingId}-${a.unitNumber.toLowerCase()}`));
      const newAptsToImport: Apartment[] = [];
      const duplicates: string[] = [];

      data.forEach((row: any, index: number) => {
        // Flexible building lookup: match by name from the row, or fall back to currently selected building
        const bldName = getRowValue(row, ['immeuble', 'building', 'nom_immeuble', 'nomimmeuble', 'batiment']).toLowerCase();
        const targetBld = bldName
          ? buildings.find(b => b.name.toLowerCase() === bldName)
          : buildings.find(b => b.id === targetBldId);

        if (!targetBld) {
          throw new Error(`Immeuble "${bldName || 'sélectionné'}" introuvable (Rangée ${index + 1}). Vérifiez le nom dans votre fichier.`);
        }

        const unitNum = getRowValue(row, ['numero', 'numero_appartement', 'unit', 'appartement', 'apt', 'number'], `${index + 1}`).toString().trim();
        if (existingUnits.has(`${targetBld.id}-${unitNum.toLowerCase()}`)) {
          duplicates.push(`${targetBld.name} - Apt ${unitNum}`);
          return;
        }
        existingUnits.add(`${targetBld.id}-${unitNum.toLowerCase()}`);

        unitsByBuilding[targetBld.id] = (unitsByBuilding[targetBld.id] || 0) + 1;
        const currentCount = apartments.filter(a => a.buildingId === targetBld.id).length;
        if (targetBld.totalApartments > 0 && (currentCount + unitsByBuilding[targetBld.id] > targetBld.totalApartments)) {
          throw new Error(`Capacité dépassée pour "${targetBld.name}" (Rangée ${index + 1}). Limite autorisée: ${targetBld.totalApartments} appartements.`);
        }

        const freqRaw = getRowValue(row, ['frequence', 'frequence_paiement', 'frequency', 'periodicite'], 'mensuel').toLowerCase();
        const frequency = (freqRaw === 'annuel' || freqRaw === 'yearly' || freqRaw === 'annual') ? 'Yearly' : 'Monthly';

        const amount = parseFloat(getRowValue(row, ['frais', 'fee', 'amount', 'syndic', 'frais_syndic', 'syndicfees', 'syndic_fees'], '0')) || targetBld.syndicAmount || 0;
        const tenantName = getRowValue(row, ['locataire', 'tenant', 'nom_locataire', 'nomlocataire', 'occupant']);

        newAptsToImport.push({
          id: `apt-bulk-${Date.now()}-${index}`,
          buildingId: targetBld.id,
          unitNumber: unitNum,
          tenantName,
          tenantContact: getRowValue(row, ['contact', 'phone', 'telephone', 'tel']),
          status: (tenantName ? 'Occupied' : 'Vacant') as any,
          floor: parseInt(getRowValue(row, ['etage', 'floor', 'niveau'], '0')) || 0,
          paymentFrequency: frequency as any,
          monthlyFee: frequency === 'Monthly' ? amount : Math.round(amount / 12),
          yearlyFee: frequency === 'Yearly' ? amount : amount * 12,
          hasSplitFees: false,
          syndicFees: frequency === 'Monthly' ? amount : Math.round(amount / 12),
          rentFees: 0,
          contractStartDate: getRowValue(row, ['debut_contrat', 'contract_start', 'contractstart', 'date_debut'], new Date().toISOString().split('T')[0]),
          contractEndDate: getRowValue(row, ['fin_contrat', 'contract_end', 'contractend', 'date_fin'], ''),
        });
      });

      if (newAptsToImport.length > 0) {
        bulkAddApartments(newAptsToImport);
        setModalVisible(false);
        setIsBulkMode(false);
        const msg = i18n.t("residences.importSuccess", { count: newAptsToImport.length });
        const detail = duplicates.length > 0 ? ` (${duplicates.length} ${i18n.t('errors.ignoredDuplicates')})` : "";
        setNotification({ visible: true, message: msg + detail, type: 'success' });
      } else if (duplicates.length > 0) {
        setNotification({
          visible: true,
          message: i18n.t('errors.alreadyExists', { name: duplicates.slice(0, 2).join(", ") + (duplicates.length > 2 ? "..." : "") }),
          type: 'error'
        });
      }
    } catch (e: any) {
      console.error("Bulk Import Error:", e);
      setNotification({ visible: true, message: `${i18n.t('errors.importError')}: ${e.message}`, type: 'error' });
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

  const renderItem = ({ item }: any) => {
    const isSelected = selectedIds.includes(item.id);
    const hasLatePayment = payments.some(p => p.apartmentId === item.id && isPaymentLate(p));
    const isBureau = (item.unitType ?? 'appartement') === 'bureau';
    const bureauColor = '#7C4DFF';
    const accentColor = hasLatePayment ? Colors.error : (isBureau ? bureauColor : (item.status === "Occupied" ? Colors.success : '#9E9E9E'));
    const displayFee = (!includeRent && item.hasSplitFees ? item.syndicFees : item.monthlyFee) || 0;

    return (
      <View style={[styles.cardWrapper, numColumns > 1 && { flex: 1 / numColumns }]}>
        <Surface style={[styles.modernCard, isSelected && styles.selectedCard, hasLatePayment && styles.lateCard, isBureau && styles.bureauCard]} elevation={2}>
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
                  style={[styles.statusChip, { backgroundColor: hasLatePayment ? Colors.error : (item.status === "Occupied" ? Colors.success + "22" : "#E5E5E5") }]}
                  textStyle={{ fontSize: 9, color: hasLatePayment ? "white" : (item.status === "Occupied" ? Colors.success : '#666'), lineHeight: 12, fontWeight: "bold" }}
                >
                  {hasLatePayment ? "⚠ RETARD" : (item.status === "Occupied" ? "Occupé" : "Vacant")}
                </Chip>
              </View>
            </View>

            {/* Card Body */}
            <View style={styles.cardBodySection}>
              <Text variant="titleSmall" numberOfLines={1} style={{ fontWeight: "bold", color: hasLatePayment ? Colors.error : Colors.textPrimary }}>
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
                onPress={() => navigation.navigate("BuildingPaymentScreen", { buildingId: item.buildingId })}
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
      <LinearGradient colors={["#FFFFFF", "#F2F4F8"]} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 15 }}><MaterialCommunityIcons name="arrow-left" size={24} color={Colors.primary} /></TouchableOpacity>
            <View>
              <Text variant="headlineSmall" style={styles.headerTitle}>
                {building ? `${building.name}` : (residence ? residence.name : i18n.t('apartments.allUnits'))}
              </Text>
              <Text variant="bodySmall" style={styles.headerSub}>
                {selectionMode ? `${selectedIds.length} ${i18n.t('residences.selected')}` : i18n.t('nav.units')}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {!isMobile && (
              <View style={styles.viewToggleContainer}>
                <IconButton
                  icon="view-grid"
                  iconColor={viewMode === 'grid' ? Colors.primary : '#666'}
                  containerColor={viewMode === 'grid' ? Colors.primary + '15' : 'transparent'}
                  onPress={() => setViewMode('grid')}
                  size={20}
                />
                <IconButton
                  icon="format-list-bulleted"
                  iconColor={viewMode === 'table' ? Colors.primary : '#666'}
                  containerColor={viewMode === 'table' ? Colors.primary + '15' : 'transparent'}
                  onPress={() => setViewMode('table')}
                  size={20}
                />
              </View>
            )}
            {selectionMode ? (
              <IconButton icon="close" iconColor="#666" onPress={() => { setSelectionMode(false); setSelectedIds([]); }} />
            ) : (
              <Menu visible={menuVisible} onDismiss={() => setMenuVisible(false)} anchor={<IconButton icon="file-export-outline" mode="contained" containerColor={Colors.primary} iconColor="white" onPress={() => setMenuVisible(true)} />}>
                <Menu.Item onPress={() => handleDownload("PDF")} title={i18n.t("residences.exportAsPdf")} leadingIcon="file-pdf-box" />
                <Menu.Item onPress={() => handleDownload("EXCEL")} title={i18n.t("residences.exportAsExcel")} leadingIcon="file-excel" />
              </Menu>
            )}
          </View>
        </View>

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
                      {overrideResidenceId ? residences.find(r => r.id === overrideResidenceId)?.name : "Toutes les résidences"}
                    </Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color={Colors.textSecondary} />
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
                  <TouchableOpacity style={styles.filterChip} onPress={() => setBldMenuVisible(true)}>
                    <MaterialCommunityIcons name="office-building" size={16} color="#7C4DFF" />
                    <Text style={styles.filterChipText}>
                      {overrideBuildingId ? buildings.find(b => b.id === overrideBuildingId)?.name : "Tous les immeubles"}
                    </Text>
                    <MaterialCommunityIcons name="chevron-down" size={16} color={Colors.textSecondary} />
                  </TouchableOpacity>
                }
              >
                <Menu.Item onPress={() => { setOverrideBuildingId(null); setBldMenuVisible(false); }} title="Tous les immeubles" />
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
                const hasLatePayment = payments.some(p => p.apartmentId === item.id && isPaymentLate(p));
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.tableRow}
                    onPress={() => selectionMode ? toggleSelection(item.id) : navigation.navigate("ApartmentDetail", { apartmentId: item.id })}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 0.8 }}>
                      <Surface style={[styles.tableUnitBadge, { backgroundColor: hasLatePayment ? Colors.error + '15' : (item.status === "Occupied" ? Colors.success + "15" : "#EEE") }]}>
                        <Text style={{ fontWeight: 'bold', color: hasLatePayment ? Colors.error : (item.status === "Occupied" ? Colors.success : Colors.textSecondary) }}>{item.unitNumber}</Text>
                      </Surface>
                    </View>
                    <Text style={[styles.tableCell, { flex: 2, fontWeight: '500' }]}>{item.tenantName || i18n.t("apartments.vacantUnit")}</Text>
                    <View style={{ flex: 1 }}>
                      <Chip
                        style={[styles.smallChip, { backgroundColor: hasLatePayment ? Colors.error : (item.status === "Occupied" ? Colors.success + "15" : "#EEE") }]}
                        textStyle={{ fontSize: 10, color: hasLatePayment ? "white" : (item.status === "Occupied" ? Colors.success : Colors.textSecondary) }}
                      >
                        {hasLatePayment ? "RETARD" : (item.status === "Occupied" ? "Occupé" : "Vacant")}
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
            <View style={styles.modalTabs}>
              <TouchableOpacity onPress={() => setIsBulkMode(false)} style={[styles.modalTab, !isBulkMode && styles.activeTab]}><Text style={[styles.tabText, !isBulkMode && styles.activeTabText]}>{isEditMode ? i18n.t("common.edit") : i18n.t("residences.singleAdd")}</Text></TouchableOpacity>
              {!isEditMode && <TouchableOpacity onPress={() => setIsBulkMode(true)} style={[styles.modalTab, isBulkMode && styles.activeTab]}><Text style={[styles.tabText, isBulkMode && styles.activeTabText]}>{i18n.t("residences.bulkImport")}</Text></TouchableOpacity>}
            </View>

            <Text variant="titleLarge" style={styles.modalMainTitle}>{isEditMode ? i18n.t("apartments.editUnit") : (isBulkMode ? i18n.t("residences.importExcelFile") : i18n.t("apartments.addUnitTitle"))}</Text>

            {/* ── Unit Type Toggle (Appartement / Bureau) ─ always visible when not bulk ── */}
            {!isBulkMode && (
              <View style={{ flexDirection: 'row', backgroundColor: '#F0F0F0', borderRadius: 10, padding: 4, marginBottom: 14 }}>
                <TouchableOpacity
                  onPress={() => setNewUnitType('appartement')}
                  style={[{ flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 8, flexDirection: 'row', justifyContent: 'center', gap: 6 },
                    newUnitType === 'appartement' && { backgroundColor: 'white', elevation: 2 }]}
                >
                  <MaterialCommunityIcons name="home-outline" size={16} color={newUnitType === 'appartement' ? Colors.primary : '#999'} />
                  <Text style={{ fontWeight: 'bold', color: newUnitType === 'appartement' ? Colors.primary : '#999', fontSize: 13 }}>{i18n.t('apartments.unitTypeAppartement')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setNewUnitType('bureau')}
                  style={[{ flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 8, flexDirection: 'row', justifyContent: 'center', gap: 6 },
                    newUnitType === 'bureau' && { backgroundColor: 'white', elevation: 2 }]}
                >
                  <MaterialCommunityIcons name="briefcase-outline" size={16} color={newUnitType === 'bureau' ? '#7C4DFF' : '#999'} />
                  <Text style={{ fontWeight: 'bold', color: newUnitType === 'bureau' ? '#7C4DFF' : '#999', fontSize: 13 }}>{i18n.t('apartments.unitTypeBureau')}</Text>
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
                <View style={{ flexDirection: "row", gap: 10, marginBottom: 8 }}>
                  <TextInput label={newUnitType === 'bureau' ? i18n.t("apartments.officeNumberLabel") : i18n.t("apartments.unitNumberLabel")} value={newUnit} onChangeText={setNewUnit} style={{ flex: 1 }} mode="outlined" keyboardType="numeric" dense />
                  <View style={{ flex: 1 }}>
                    <Menu
                      visible={floorMenuVisible}
                      onDismiss={() => setFloorMenuVisible(false)}
                      anchor={
                        <TouchableOpacity onPress={() => setFloorMenuVisible(true)}>
                          <TextInput
                            label={i18n.t("buildings.floor")}
                            value={newFloor === '0' || newFloor === '' ? 'RDC' : newFloor}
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
                        const bld = buildings.find(b => b.id === targetBldId);
                        const floorCount = bld?.floors || 0;
                        return Array.from({ length: floorCount + 1 }, (_, i) => (
                          <Menu.Item
                            key={i}
                            onPress={() => {
                              setNewFloor(i.toString());
                              setFloorMenuVisible(false);
                            }}
                            title={i === 0 ? "RDC" : i.toString()}
                          />
                        ));
                      })()}
                    </Menu>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, justifyContent: 'space-between' }}>
                  <Text variant="bodyMedium">{i18n.t('apartments.markAsVacant')}</Text>
                  <Switch value={newIsVacant} onValueChange={setNewIsVacant} color={Colors.primary} style={{ transform: [{ scale: 0.8 }] }} />
                </View>
                <TextInput label={i18n.t("apartments.tenant")} value={newTenant} onChangeText={setNewTenant} style={[styles.input, { marginBottom: 8 }, newIsVacant && { opacity: 0.5 }]} mode="outlined" disabled={newIsVacant} dense />
                <TextInput label={i18n.t("apartments.contact")} value={newTenantContact} onChangeText={setNewTenantContact} style={[styles.input, { marginBottom: 8 }, newIsVacant && { opacity: 0.5 }]} mode="outlined" keyboardType="phone-pad" placeholder="ex: +212 6 12 34 56 78" left={<TextInput.Icon icon="phone" />} disabled={newIsVacant} dense />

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
                  {(() => {
                    const bld = buildings.find(b => b.id === targetBldId);
                    return parseFloat(newSyndicFee) === bld?.syndicAmount
                      ? i18n.t('apartments.usingBuildingDefault')
                      : i18n.t('apartments.customFee');
                  })()}
                </Text>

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
                      padding: 12,
                      borderRadius: 8,
                      marginBottom: 12
                    }}>
                      <Text variant="bodyMedium">{i18n.t('splitFees.totalAmount')} ({newPaymentFrequency === 'Yearly' ? i18n.t('financial.yearly') : i18n.t('financial.monthly')})</Text>
                      <Text variant="titleMedium" style={{ fontWeight: 'bold', color: Colors.primary }}>
                        {(((parseFloat(newSyndicFee) || 0) + (parseFloat(newRentFee) || 0)) * (newPaymentFrequency === 'Yearly' ? 12 : 1)).toLocaleString()} MAD
                      </Text>
                    </View>
                  </View>
                )}

                <View style={[styles.frequencyContainer, { marginBottom: 8, marginTop: 0 }]}>
                  <Text variant="labelSmall" style={styles.frequencyLabel}>{i18n.t("apartments.paymentFrequency")}</Text>
                  <View style={[styles.frequencyButtons, { height: 35 }]}>
                    <TouchableOpacity style={[styles.frequencyButton, newPaymentFrequency === "Monthly" && styles.activeFrequencyButton]} onPress={() => setNewPaymentFrequency("Monthly")}><Text style={[styles.frequencyButtonText, { fontSize: 12 }, newPaymentFrequency === "Monthly" && styles.activeFrequencyButtonText]}>{i18n.t("financial.monthly")}</Text></TouchableOpacity>
                    <TouchableOpacity style={[styles.frequencyButton, newPaymentFrequency === "Yearly" && styles.activeFrequencyButton]} onPress={() => setNewPaymentFrequency("Yearly")}><Text style={[styles.frequencyButtonText, { fontSize: 12 }, newPaymentFrequency === "Yearly" && styles.activeFrequencyButtonText]}>{i18n.t("financial.yearly")}</Text></TouchableOpacity>
                  </View>
                </View>

                {/* Contract Section */}
                <View style={{ marginTop: 10, padding: 15, backgroundColor: '#f8f9fa', borderRadius: 12, borderStyle: 'dashed', borderWidth: 1, borderColor: '#ddd' }}>
                  <Text variant="titleSmall" style={{ fontWeight: 'bold', marginBottom: 10, color: Colors.primary }}>{i18n.t('apartments.contractDates')} *</Text>

                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TouchableOpacity
                      style={{ flex: 1 }}
                      onPress={() => {
                        setTempDate(newContractStartDate || new Date().toISOString().split("T")[0]);
                        setActiveDatePicker("start");
                      }}
                    >
                      <TextInput
                        label={i18n.t('apartments.contractStart')}
                        value={newContractStartDate}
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
                        setTempDate(newContractEndDate || new Date().toISOString().split("T")[0]);
                        setActiveDatePicker("end");
                      }}
                    >
                      <TextInput
                        label={i18n.t('apartments.contractEnd')}
                        value={newContractEndDate}
                        mode="outlined"
                        editable={false}
                        pointerEvents="none"
                        dense
                        right={<TextInput.Icon icon="calendar" />}
                      />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={{
                      marginTop: 15,
                      padding: 12,
                      borderWidth: 1,
                      borderColor: Colors.primary,
                      borderRadius: 8,
                      borderStyle: 'dashed',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: newContractFileUri ? Colors.primary + '10' : 'transparent'
                    }}
                    onPress={handleFileUpload}
                  >
                    <MaterialCommunityIcons name={newContractFileUri ? "file-check" : "file-upload-outline"} size={20} color={Colors.primary} />
                    <Text style={{ marginLeft: 8, color: Colors.primary, fontWeight: 'bold', fontSize: 13 }}>
                      {newContractFileName || i18n.t('apartments.uploadContract')}
                    </Text>
                  </TouchableOpacity>
                  {newContractFileUri && (
                    <TouchableOpacity onPress={() => { setNewContractFileUri(null); setNewContractFileName(null); }} style={{ alignSelf: 'center', marginTop: 5 }}>
                      <Text style={{ color: Colors.error, fontSize: 11 }}>{i18n.t('common.delete')}</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <View style={styles.modalActions}>
                  <Button mode="contained" onPress={isEditMode ? handleSave : handleAdd} style={styles.flexBtn}>
                    {isEditMode ? i18n.t("common.save") : i18n.t("common.add")}
                  </Button>
                  <Button
                    onPress={() => {
                      setModalVisible(false);
                      resetForm();
                    }}
                    textColor="#666"
                    style={styles.flexBtn}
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
                  Colonnes : Numero, Immeuble*, Etage, Locataire, Contact, Frais, Frequence, Debut Contrat, Fin Contrat{"\n"}* Si vous êtes déjà dans un immeuble, la colonne Immeuble est optionnelle.
                </Text>
                <Button mode="contained" icon="upload" onPress={handleBulkImport} style={[styles.modalBtn, { width: "100%" }]}>
                  {i18n.t("residences.pickExcelFile")}
                </Button>
                <Button onPress={() => setIsBulkMode(false)} textColor="#666" style={{ marginTop: 8 }}>
                  {i18n.t("common.cancel")}
                </Button>
              </View>
            )}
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
      {!selectionMode && <FAB icon="plus" style={styles.fab} onPress={() => { 
        if (buildings.length === 0) {
          setNotification({ visible: true, message: "Vous devez d'abord créer une résidence et un immeuble.", type: 'error' });
          return;
        }
        setIsEditMode(false); 
        setEditingId(null); 
        resetForm(); 
        setTargetBldId(buildingId || overrideBuildingId || buildings[0]?.id);
        setModalVisible(true); 
      }} color="white" label={i18n.t("apartments.addUnitTitle")} />}
      {selectionMode && selectedIds.length > 0 && <FAB icon="delete" style={[styles.fab, { backgroundColor: "#D32F2F" }]} onPress={handleBulkDelete} color="white" label={`${i18n.t("common.delete")} (${selectedIds.length})`} />}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 25, paddingTop: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  headerTitle: { fontWeight: "bold", color: "#1A1A1A", letterSpacing: -0.5 },
  headerSub: { color: "#666", marginTop: -2 },
  searchContainer: { padding: 20 },
  searchBar: { backgroundColor: "white", borderRadius: 12, borderWidth: 1, borderColor: "#F0F0F0" },
  viewToggleContainer: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    padding: 2,
    marginRight: 10,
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
  modal: { backgroundColor: "white", padding: 24, margin: 20, borderRadius: 28, maxWidth: 400, width: '100%', alignSelf: 'center' },
  modalTabs: { flexDirection: "row", backgroundColor: "#F5F5F5", borderRadius: 12, padding: 4, marginBottom: 20 },
  modalTab: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: 10 },
  activeTab: { backgroundColor: "white", elevation: 2 },
  tabText: { color: "#666", fontWeight: "bold" },
  activeTabText: { color: Colors.primary },
  modalMainTitle: { fontWeight: "bold", marginBottom: 20, color: "#1A1A1A" },
  input: { marginBottom: 12, backgroundColor: "white" },
  modalBtn: { borderRadius: 12, paddingVertical: 6, marginTop: 10 },
  modalActions: { flexDirection: 'row-reverse', gap: 10, marginTop: 20 },
  flexBtn: { flex: 1, borderRadius: 12 },
  frequencyContainer: { marginBottom: 15 },
  frequencyLabel: { color: "#666", marginBottom: 10 },
  frequencyButtons: { flexDirection: "row", gap: 10 },
  frequencyButton: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 8, borderWidth: 1, borderColor: "#DDD" },
  activeFrequencyButton: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  frequencyButtonText: { color: "#666", fontWeight: "600" },
  activeFrequencyButtonText: { color: "white" },
  pickerModal: { backgroundColor: 'white', padding: 0, margin: 40, borderRadius: 16, maxHeight: 400, maxWidth: 400, width: '100%', alignSelf: 'center' },
  pickerTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', padding: 20, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  pickerItem: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f5f5f5' },
  activePickerItem: { backgroundColor: '#E3F2FD' },
  pickerText: { fontSize: 16, color: '#333', textAlign: 'center' },
  activePickerText: { color: Colors.primary, fontWeight: '600' },
});
