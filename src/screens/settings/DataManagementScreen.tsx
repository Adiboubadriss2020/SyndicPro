import React, { useState } from 'react';
import { ScrollView, View, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Text, Card, List, Button, Surface, Divider, Portal, Modal, TextInput, IconButton, Switch } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { useData, isPaymentLate } from '../../context/DataContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ExportService } from '../../services/ExportService';
import i18n from '../../i18n';
import { useResponsive } from '../../hooks/useResponsive';
import { CenteredNotification } from '../../components/CenteredNotification';

export const DataManagementScreen = ({ navigation }: any) => {
    const { buildings, apartments, bulkAddApartments, payments, charges, markPaymentReceived, allowPDFForLate, setAllowPDFForLate } = useData();
    const { isMobile } = useResponsive();
    const [notification, setNotification] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success'
    });
    const [isImportModalVisible, setImportModalVisible] = useState(false);
    const [isFactorModalVisible, setFactorModalVisible] = useState(false);
    const [importData, setImportData] = useState('');
    const [selectedApt, setSelectedApt] = useState<any>(null);
    const [factorMonth, setFactorMonth] = useState('Janvier 2026');
    const [aptSearch, setAptSearch] = useState('');
    const [showPeriodPicker, setShowPeriodPicker] = useState(false);

    const months = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
    const currentYear = new Date().getFullYear();
    const years = [currentYear - 1, currentYear, currentYear + 1];

    const showSnackbar = (msg: string, type: 'success' | 'error' = 'success') => {
        setNotification({ visible: true, message: msg, type });
    };

    const handleExportPortfolio = async (format: 'PDF' | 'CSV') => {
        const columns = ['name', 'address', 'totalApartments'];
        if (format === 'PDF') {
            await ExportService.exportToPDF('Rapport de Portefeuille', buildings, columns);
        } else {
            await ExportService.exportToExcel('rapport_portefeuille', buildings, columns);
        }
    };

    const handleExportFinancials = async (format: 'PDF' | 'CSV') => {
        const columns = ['period', 'amount', 'date', 'status'];
        if (format === 'PDF') {
            await ExportService.exportToPDF('Audit Financier', payments, columns);
        } else {
            await ExportService.exportToExcel('audit_financier', payments, columns);
        }
    };

    const handleGenerateSingleFactor = async (apt: any, isPaid: boolean = true) => {
        await ExportService.generateFactor(
            apt.tenantName || 'Tenant',
            apt.unitNumber,
            apt.monthlyFee,
            factorMonth,
            undefined,
            undefined,
            undefined,
            isPaid
        );
        showSnackbar(`Facture générée pour ${apt.unitNumber}`);
    };

    const handleBulkImport = () => {
        try {
            const lines = importData.trim().split('\n');
            if (lines.length < 1) throw new Error('Empty data');

            const newApts = lines.map((line, index) => {
                const parts = line.split(',');
                const bldName = parts[0]?.trim();
                const building = buildings.find(b => b.name?.toLowerCase() === bldName?.toLowerCase());

                const freqRaw = parts[3]?.trim()?.toLowerCase();
                if (freqRaw !== 'mensuel' && freqRaw !== 'annuel') {
                    throw new Error(`Fréquence invalide: "${parts[3]}". Utilisez "Mensuel" ou "Annuel".`);
                }
                const frequency = freqRaw === 'annuel' ? 'Yearly' : 'Monthly';
                const amount = parseInt(parts[4]) || 500;

                return {
                    id: `apt-bulk-${Date.now()}-${index}`,
                    buildingId: building?.id || buildings[0]?.id || 'bld-1',
                    unitNumber: parts[1]?.trim() || `A-${index}`,
                    tenantName: parts[2]?.trim() || 'Nouveau Locataire',
                    status: 'Occupied' as any,
                    floor: 1,
                    size: 85,
                    rooms: 3,
                    paymentFrequency: frequency as any,
                    monthlyFee: frequency === 'Monthly' ? amount : Math.round(amount / 12),
                    yearlyFee: frequency === 'Yearly' ? amount : amount * 12,
                    hasSplitFees: false,
                    syndicFees: 0,
                    rentFees: 0
                };
            });

            bulkAddApartments(newApts);
            setImportData('');
            setImportModalVisible(false);
            showSnackbar(i18n.t('apartments.importSuccess', { count: newApts.length }));
        } catch (e) {
            setNotification({ visible: true, message: i18n.t('dataManagement.importErrorMsg'), type: 'error' });
        }
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={Colors.gradients.primary as [string, string, ...string[]]}
                style={styles.headerBG}
            />
            <SafeAreaView style={{ flex: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                        <MaterialCommunityIcons name="arrow-left" size={24} color="white" />
                    </TouchableOpacity>
                    <Text variant="headlineSmall" style={styles.headerTitle}>{i18n.t('dataManagement.title')}</Text>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                    <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('dataManagement.bulkExport')}</Text>
                    <Surface style={styles.card} elevation={2}>
                        <List.Item
                            title={i18n.t('dataManagement.portfolioPdf')}
                            left={props => <List.Icon {...props} icon="file-pdf-box" color={Colors.error} />}
                            onPress={() => handleExportPortfolio('PDF')}
                        />
                        <Divider />
                        <List.Item
                            title={i18n.t('dataManagement.portfolioExcel')}
                            left={props => <List.Icon {...props} icon="file-excel" color={Colors.success} />}
                            onPress={() => handleExportPortfolio('CSV')}
                        />
                        <Divider />
                        <List.Item
                            title={i18n.t('dataManagement.financialAuditPdf')}
                            left={props => <List.Icon {...props} icon="finance" color={Colors.primary} />}
                            onPress={() => handleExportFinancials('PDF')}
                        />
                    </Surface>

                    <Text variant="titleMedium" style={[styles.sectionTitle, { marginTop: 25 }]}>{i18n.t('dataManagement.bulkImport')}</Text>
                    <Surface style={styles.card} elevation={2}>
                        <List.Item
                            title={i18n.t('dataManagement.importExcel')}
                            left={props => <List.Icon {...props} icon="upload" color={Colors.primary} />}
                            onPress={() => setImportModalVisible(true)}
                        />
                        <Divider />
                        <List.Item
                            title={i18n.t('dataManagement.importGuide')}
                            description={i18n.t('dataManagement.excelColumnRequirements')}
                            left={props => <List.Icon {...props} icon="book-open-page-variant" color={Colors.accent} />}
                            onPress={() => navigation.navigate('ExcelGuide')}
                            right={props => <List.Icon {...props} icon="chevron-right" />}
                        />
                    </Surface>

                    <Text variant="titleMedium" style={[styles.sectionTitle, { marginTop: 25 }]}>{i18n.t('dataManagement.tenantFactors')}</Text>
                    <Card style={styles.invoiceCard}>
                        <Card.Content>
                            <Text variant="bodyMedium" style={{ marginBottom: 15 }}>{i18n.t('dataManagement.invoiceHelp')}</Text>
                            <Button mode="contained" icon="printer" onPress={() => setFactorModalVisible(true)}>{i18n.t('dataManagement.generateFactor')}</Button>
                        </Card.Content>
                    </Card>
                </ScrollView>
            </SafeAreaView>

            <Portal>
                <Modal visible={isImportModalVisible} onDismiss={() => setImportModalVisible(false)} contentContainerStyle={styles.modal}>
                    <Text variant="headlineSmall" style={styles.modalTitle}>{i18n.t('dataManagement.bulkImportApts')}</Text>
                    <TextInput placeholder={i18n.t('dataManagement.importPlaceholder')} value={importData} onChangeText={setImportData} style={styles.input} mode="outlined" multiline numberOfLines={5} />
                    <Button mode="contained" onPress={handleBulkImport} style={styles.modalBtn}>{i18n.t('common.import')}</Button>
                </Modal>

                <Modal
                    visible={isFactorModalVisible}
                    onDismiss={() => setFactorModalVisible(false)}
                    contentContainerStyle={[
                        styles.modal,
                        isMobile ? { width: '95%', margin: 10 } : { maxWidth: 850, width: '90%', alignSelf: 'center' }
                    ]}
                >
                    <View style={styles.modalHeaderRow}>
                        <Text variant="headlineSmall" style={styles.modalTitle}>Générer Factures</Text>
                        <IconButton icon="close" onPress={() => setFactorModalVisible(false)} />
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 15, paddingHorizontal: 5, justifyContent: 'space-between' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <MaterialCommunityIcons name="file-pdf-box" size={24} color={Colors.primary} style={{ marginRight: 8 }} />
                            <Text variant="bodyMedium" style={{ fontWeight: 'bold' }}>Autoriser PDF pour les impayés</Text>
                        </View>
                        <Switch value={allowPDFForLate} onValueChange={setAllowPDFForLate} color={Colors.primary} />
                    </View>

                    <View style={styles.factorControls}>
                        <TouchableOpacity
                            style={[styles.input, styles.periodBtn]}
                            onPress={() => setShowPeriodPicker(true)}
                        >
                            <MaterialCommunityIcons name="calendar-month" size={20} color={Colors.primary} />
                            <Text style={styles.periodBtnText}>{factorMonth}</Text>
                        </TouchableOpacity>
                        <TextInput
                            placeholder="Rechercher appartement..."
                            value={aptSearch}
                            onChangeText={setAptSearch}
                            style={[styles.input, { flex: 2, marginBottom: 0, marginLeft: 10 }]}
                            mode="outlined"
                            dense
                            left={<TextInput.Icon icon="magnify" />}
                        />
                    </View>

                    {/* Grid Table Header */}
                    <View style={styles.tableHeader}>
                        <Text style={[styles.colText, styles.colUnit]}>Appartement</Text>
                        <Text style={[styles.colText, styles.colTenant]}>Locataire</Text>
                        <Text style={[styles.colText, styles.colStatus]}>Statut</Text>
                        <Text style={[styles.colText, styles.colAction]}>Fact.</Text>
                        <Text style={[styles.colText, styles.colAction]}>Enc.</Text>
                    </View>

                    <ScrollView style={{ maxHeight: 400 }}>
                        {apartments
                            .filter(apt =>
                                (apt.unitNumber?.toLowerCase() || '').includes(aptSearch.toLowerCase()) ||
                                (apt.tenantName?.toLowerCase() || '').includes(aptSearch.toLowerCase())
                            )
                            .map(apt => {
                                const payment = payments.find(p => p.apartmentId === apt.id && p.period === factorMonth);
                                const isPaid = payment?.status === 'Paid';
                                const isLate = payment ? isPaymentLate(payment) : false;
                                const canPrint = true;

                                return (
                                    <View key={apt.id} style={styles.tableRow}>
                                        <Text style={[styles.colText, styles.colUnit]}>{apt.unitNumber}</Text>
                                        <View style={styles.colTenant}>
                                            <Text style={styles.colText} numberOfLines={1}>{apt.tenantName || 'N/A'}</Text>
                                            <Text style={styles.residenceLabel} numberOfLines={1}>
                                                {buildings.find(b => b.id === apt.buildingId)?.name || ''}
                                            </Text>
                                        </View>
                                        <View style={styles.colStatus}>
                                            <Text style={{
                                                fontSize: 10,
                                                color: isPaid ? Colors.success : Colors.error,
                                                fontWeight: 'bold',
                                            }}>
                                                {isPaid ? 'PAYÉ' : 'À PAYER'}
                                            </Text>
                                        </View>
                                        <View style={styles.colAction}>
                                            <IconButton
                                                icon="printer-outline"
                                                size={18}
                                                iconColor={canPrint ? Colors.primary : '#ccc'}
                                                disabled={!canPrint}
                                                style={styles.actionBtn}
                                                onPress={() => handleGenerateSingleFactor(apt, isPaid)}
                                            />
                                        </View>
                                        <View style={styles.colAction}>
                                            {!isPaid && (
                                                <IconButton
                                                    icon="check-circle-outline"
                                                    size={18}
                                                    iconColor={Colors.success}
                                                    style={styles.actionBtn}
                                                    onPress={() => {
                                                        if (payment) {
                                                            markPaymentReceived(payment.id);
                                                        }
                                                    }}
                                                />
                                            )}
                                        </View>
                                    </View>
                                );
                            })
                        }
                    </ScrollView>
                    <Button mode="outlined" onPress={() => setFactorModalVisible(false)} style={{ marginTop: 15 }}>Fermer</Button>
                </Modal>

                {/* Month/Year Picker Modal */}
                <Modal visible={showPeriodPicker} onDismiss={() => setShowPeriodPicker(false)} contentContainerStyle={styles.pickerModal}>
                    <Text style={styles.pickerTitle}>Sélectionner la période</Text>
                    <View style={styles.pickerLayout}>
                        <View style={styles.pickerCol}>
                            <Text style={styles.pickerLabel}>Mois</Text>
                            <ScrollView style={{ maxHeight: 200 }}>
                                {months.map((m, i) => (
                                    <TouchableOpacity
                                        key={i}
                                        style={[styles.pickerItem, factorMonth.startsWith(m) && styles.activePickerItem]}
                                        onPress={() => {
                                            const year = factorMonth.split(' ')[1];
                                            setFactorMonth(`${m} ${year}`);
                                        }}
                                    >
                                        <Text style={[styles.pickerText, factorMonth.startsWith(m) && styles.activePickerText]}>{m}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>
                        <View style={styles.pickerCol}>
                            <Text style={styles.pickerLabel}>Année</Text>
                            <ScrollView style={{ maxHeight: 200 }}>
                                {years.map(y => (
                                    <TouchableOpacity
                                        key={y}
                                        style={[styles.pickerItem, factorMonth.endsWith(y.toString()) && styles.activePickerItem]}
                                        onPress={() => {
                                            const month = factorMonth.split(' ')[0];
                                            setFactorMonth(`${month} ${y}`);
                                        }}
                                    >
                                        <Text style={[styles.pickerText, factorMonth.endsWith(y.toString()) && styles.activePickerText]}>{y}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>
                    </View>
                    <Button mode="contained" onPress={() => setShowPeriodPicker(false)} style={{ margin: 15 }}>Confirmer</Button>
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
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    headerBG: { position: 'absolute', top: 0, left: 0, right: 0, height: 120, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
    header: { paddingHorizontal: 20, paddingTop: 10, flexDirection: 'row', alignItems: 'center' },
    headerTitle: { color: 'white', fontWeight: 'bold', marginLeft: 15 },
    backBtn: { padding: 8 },
    content: { padding: 20, paddingBottom: 100 },
    sectionTitle: { fontWeight: 'bold', color: Colors.textPrimary, marginBottom: 10 },
    card: { backgroundColor: 'white', borderRadius: 15, overflow: 'hidden' },
    invoiceCard: { backgroundColor: 'white', borderRadius: 15, elevation: 2 },
    modal: { backgroundColor: 'white', padding: 25, margin: 20, borderRadius: 20 },
    modalTitle: { marginBottom: 10, fontWeight: 'bold', color: Colors.primary },
    input: { marginBottom: 15, backgroundColor: '#F9F9F9' },
    modalBtn: { marginTop: 10, borderRadius: 10, paddingVertical: 5 },
    modalHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    factorControls: { flexDirection: 'row', marginBottom: 20, alignItems: 'center' },
    tableHeader: {
        flexDirection: 'row',
        backgroundColor: '#F0F2F5',
        paddingVertical: 10,
        paddingHorizontal: 5,
        borderTopLeftRadius: 8,
        borderTopRightRadius: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#DDD'
    },
    tableRow: {
        flexDirection: 'row',
        paddingVertical: 12,
        paddingHorizontal: 5,
        borderBottomWidth: 1,
        borderBottomColor: '#EEE',
        alignItems: 'center'
    },
    col: { flex: 1 },
    colText: { fontSize: 13, color: Colors.textPrimary },
    colUnit: { flex: 1, fontWeight: 'bold' },
    colTenant: { flex: 1.6 },
    colStatus: { flex: 1.2, alignItems: 'center' },
    colAction: { flex: 0.6, alignItems: 'center' },
    residenceLabel: {
        fontSize: 10,
        color: Colors.textSecondary,
        opacity: 0.8
    },
    actionBtn: { margin: 0 },
    // Custom Picker Styles
    periodBtn: {
        flex: 1.2,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#79747e', // Match Paper outlined color
        borderRadius: 4,
        height: 40,
    },
    periodBtnText: {
        marginLeft: 8,
        fontSize: 14,
        color: '#1d1b20',
    },
    pickerModal: {
        backgroundColor: 'white',
        padding: 0,
        margin: 40,
        borderRadius: 16,
        maxWidth: 400,
        width: '90%',
        alignSelf: 'center',
    },
    pickerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
        textAlign: 'center',
    },
    pickerLayout: {
        flexDirection: 'row',
        padding: 10,
    },
    pickerCol: {
        flex: 1,
        paddingHorizontal: 5,
    },
    pickerLabel: {
        fontSize: 12,
        color: '#666',
        textAlign: 'center',
        marginBottom: 10,
        fontWeight: 'bold',
    },
    pickerItem: {
        paddingVertical: 12,
        paddingHorizontal: 10,
        borderRadius: 8,
        marginBottom: 4,
        alignItems: 'center',
    },
    activePickerItem: {
        backgroundColor: Colors.primary + '15',
    },
    pickerText: {
        fontSize: 14,
        color: '#333',
    },
    activePickerText: {
        color: Colors.primary,
        fontWeight: 'bold',
    }
});
