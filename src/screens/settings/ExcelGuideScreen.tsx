import React from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { Text, Card, DataTable } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import i18n from '../../i18n';
import { ScreenHeader } from '../../components/layout/ScreenHeader';
import { useLanguage } from '../../context/LanguageContext';

export const ExcelGuideScreen = ({ navigation }: any) => {
    const { language } = useLanguage();
    const yes = i18n.t('excelGuide.yes');
    const no = i18n.t('excelGuide.no');
    const text = i18n.t('excelGuide.typeText');
    const number = i18n.t('excelGuide.typeNumber');
    const date = i18n.t('excelGuide.typeDate');
    const frequency = i18n.t('excelGuide.typeFrequency');

    return (
        <View style={styles.container} key={language}>
            <ScreenHeader
                title={i18n.t('excelGuide.title')}
                onBack={() => navigation.goBack()}
            />
            <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                    <Card style={styles.guideCard}>
                        <Card.Content>
                            <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('excelGuide.residencesTemplate')}</Text>
                            <Text variant="bodySmall" style={styles.helpText}>{i18n.t('excelGuide.matchExactly')}</Text>
                            <DataTable>
                                <DataTable.Header>
                                    <DataTable.Title>{i18n.t('excelGuide.headerNames')}</DataTable.Title>
                                    <DataTable.Title>{i18n.t('excelGuide.type')}</DataTable.Title>
                                    <DataTable.Title>{i18n.t('excelGuide.required')}</DataTable.Title>
                                </DataTable.Header>
                                <DataTable.Row><DataTable.Cell>Nom / Name / سمية</DataTable.Cell><DataTable.Cell>{text}</DataTable.Cell><DataTable.Cell>{yes}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Adresse / Address / عنوان</DataTable.Cell><DataTable.Cell>{text}</DataTable.Cell><DataTable.Cell>{yes}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Immeubles / Buildings / عمارات</DataTable.Cell><DataTable.Cell>{number}</DataTable.Cell><DataTable.Cell>{no}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Description / وصف</DataTable.Cell><DataTable.Cell>{text}</DataTable.Cell><DataTable.Cell>{no}</DataTable.Cell></DataTable.Row>
                            </DataTable>
                        </Card.Content>
                    </Card>

                    <Card style={styles.guideCard}>
                        <Card.Content>
                            <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('excelGuide.buildingsTemplate')}</Text>
                            <DataTable>
                                <DataTable.Header>
                                    <DataTable.Title>{i18n.t('excelGuide.headerColumn')}</DataTable.Title>
                                    <DataTable.Title>{i18n.t('excelGuide.type')}</DataTable.Title>
                                    <DataTable.Title>{i18n.t('excelGuide.required')}</DataTable.Title>
                                </DataTable.Header>
                                <DataTable.Row><DataTable.Cell>Nom / Name / عمارة</DataTable.Cell><DataTable.Cell>{text}</DataTable.Cell><DataTable.Cell>{yes}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Etages / Floors / طوابق</DataTable.Cell><DataTable.Cell>{number}</DataTable.Cell><DataTable.Cell>{yes}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Appartements / Apartments / شقق</DataTable.Cell><DataTable.Cell>{number}</DataTable.Cell><DataTable.Cell>{no}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Adresse / Address / عنوان</DataTable.Cell><DataTable.Cell>{text}</DataTable.Cell><DataTable.Cell>{no}</DataTable.Cell></DataTable.Row>
                            </DataTable>
                        </Card.Content>
                    </Card>

                    <Card style={styles.guideCard}>
                        <Card.Content>
                            <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('excelGuide.apartmentsTemplate')}</Text>
                            <DataTable>
                                <DataTable.Header>
                                    <DataTable.Title>{i18n.t('excelGuide.headerColumn')}</DataTable.Title>
                                    <DataTable.Title>{i18n.t('excelGuide.type')}</DataTable.Title>
                                    <DataTable.Title>{i18n.t('excelGuide.required')}</DataTable.Title>
                                </DataTable.Header>
                                <DataTable.Row><DataTable.Cell>Immeuble / Building / عمارة</DataTable.Cell><DataTable.Cell>{text}</DataTable.Cell><DataTable.Cell>{`${yes}*`}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Appartement / Unit / شقة</DataTable.Cell><DataTable.Cell>{text}</DataTable.Cell><DataTable.Cell>{yes}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Etage / Floor / طابق</DataTable.Cell><DataTable.Cell>0–N / RDC</DataTable.Cell><DataTable.Cell>{yes}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Locataire / Tenant / كاري</DataTable.Cell><DataTable.Cell>{text}</DataTable.Cell><DataTable.Cell>{no}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Mensuel / Monthly / شهري</DataTable.Cell><DataTable.Cell>{frequency}</DataTable.Cell><DataTable.Cell>{no}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>Montant Syndic / Fee / واجبات</DataTable.Cell><DataTable.Cell>{number}</DataTable.Cell><DataTable.Cell>{`${no}*`}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>{i18n.t('excelGuide.contractStartCol')}</DataTable.Cell><DataTable.Cell>{date}</DataTable.Cell><DataTable.Cell>{no}</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>{i18n.t('excelGuide.contractEndCol')}</DataTable.Cell><DataTable.Cell>{date}</DataTable.Cell><DataTable.Cell>{no}</DataTable.Cell></DataTable.Row>
                            </DataTable>
                            <Text variant="bodySmall" style={styles.helpText}>{i18n.t('apartments.contractEndHint')}</Text>
                            <Text variant="bodySmall" style={styles.helpText}>{i18n.t('apartments.excelSyndicHintUnchecked')}</Text>
                        </Card.Content>
                    </Card>

                    <View style={styles.tipContainer}>
                        <MaterialCommunityIcons name="information" size={24} color={Colors.primary} />
                        <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={styles.tipText}>
                                {i18n.t('excelGuide.tip')}
                            </Text>
                            <Text style={[styles.tipText, { marginTop: 5, fontWeight: 'bold' }]}>
                                {i18n.t('excelGuide.matchExactly')}
                            </Text>
                        </View>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FA' },
    content: { padding: 20, paddingBottom: 50 },
    guideCard: { marginBottom: 20, borderRadius: 15, elevation: 2 },
    sectionTitle: { fontWeight: 'bold', color: Colors.primary, marginBottom: 5 },
    helpText: { color: Colors.textSecondary, marginBottom: 10 },
    tipContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.primary + '10', padding: 15, borderRadius: 15, marginTop: 10 },
    tipText: { flex: 1, marginLeft: 10, color: Colors.primary, fontSize: 13 },
});
