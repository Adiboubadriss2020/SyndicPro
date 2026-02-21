import React from 'react';
import { ScrollView, View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text, Card, Divider, DataTable } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import i18n from '../../i18n';

export const ExcelGuideScreen = ({ navigation }: any) => {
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
                    <Text variant="headlineSmall" style={styles.headerTitle}>{i18n.t('excelGuide.title')}</Text>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
                    <Card style={styles.guideCard}>
                        <Card.Content>
                            <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('excelGuide.residencesTemplate')}</Text>
                            <Text variant="bodySmall" style={styles.helpText}>{i18n.t('excelGuide.matchExactly')}</Text>
                            <DataTable>
                                <DataTable.Header>
                                    <DataTable.Title>Colonne Excel</DataTable.Title>
                                    <DataTable.Title>Type</DataTable.Title>
                                    <DataTable.Title>Obligatoire</DataTable.Title>
                                </DataTable.Header>
                                <DataTable.Row><DataTable.Cell>nom</DataTable.Cell><DataTable.Cell>Texte</DataTable.Cell><DataTable.Cell>Oui</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>description</DataTable.Cell><DataTable.Cell>Texte</DataTable.Cell><DataTable.Cell>Non</DataTable.Cell></DataTable.Row>
                            </DataTable>
                        </Card.Content>
                    </Card>

                    <Card style={styles.guideCard}>
                        <Card.Content>
                            <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('excelGuide.buildingsTemplate')}</Text>
                            <DataTable>
                                <DataTable.Header>
                                    <DataTable.Title>Colonne Excel</DataTable.Title>
                                    <DataTable.Title>Type</DataTable.Title>
                                    <DataTable.Title>Obligatoire</DataTable.Title>
                                </DataTable.Header>
                                <DataTable.Row><DataTable.Cell>nom_residence</DataTable.Cell><DataTable.Cell>Texte</DataTable.Cell><DataTable.Cell>Oui</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>nom</DataTable.Cell><DataTable.Cell>Texte</DataTable.Cell><DataTable.Cell>Oui</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>adresse</DataTable.Cell><DataTable.Cell>Texte</DataTable.Cell><DataTable.Cell>Oui</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>etages</DataTable.Cell><DataTable.Cell>Nombre</DataTable.Cell><DataTable.Cell>Oui</DataTable.Cell></DataTable.Row>
                            </DataTable>
                        </Card.Content>
                    </Card>

                    <Card style={styles.guideCard}>
                        <Card.Content>
                            <Text variant="titleMedium" style={styles.sectionTitle}>{i18n.t('excelGuide.apartmentsTemplate')}</Text>
                            <DataTable>
                                <DataTable.Header>
                                    <DataTable.Title>Colonne Excel</DataTable.Title>
                                    <DataTable.Title>Type</DataTable.Title>
                                    <DataTable.Title>Obligatoire</DataTable.Title>
                                </DataTable.Header>
                                <DataTable.Row><DataTable.Cell>nom_immeuble</DataTable.Cell><DataTable.Cell>Texte</DataTable.Cell><DataTable.Cell>Oui</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>numero_appartement</DataTable.Cell><DataTable.Cell>Texte</DataTable.Cell><DataTable.Cell>Oui</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>nom_locataire</DataTable.Cell><DataTable.Cell>Texte</DataTable.Cell><DataTable.Cell>Non</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>frequence_paiement</DataTable.Cell><DataTable.Cell>"Mensuel" ou "Annuel"</DataTable.Cell><DataTable.Cell>Oui</DataTable.Cell></DataTable.Row>
                                <DataTable.Row><DataTable.Cell>frais</DataTable.Cell><DataTable.Cell>Nombre</DataTable.Cell><DataTable.Cell>Oui</DataTable.Cell></DataTable.Row>
                            </DataTable>
                        </Card.Content>
                    </Card>

                    <View style={styles.tipContainer}>
                        <MaterialCommunityIcons name="information" size={24} color={Colors.primary} />
                        <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={styles.tipText}>
                                {i18n.t('excelGuide.tip')}
                            </Text>
                            <Text style={[styles.tipText, { marginTop: 5, fontWeight: 'bold' }]}>
                                Note: Fréquence de paiement doit être 'Mensuel' ou 'Annuel'.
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
    headerBG: { position: 'absolute', top: 0, left: 0, right: 0, height: 120, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
    header: { paddingHorizontal: 20, paddingTop: 10, flexDirection: 'row', alignItems: 'center' },
    headerTitle: { color: 'white', fontWeight: 'bold', marginLeft: 15 },
    backBtn: { padding: 8 },
    content: { padding: 20, paddingBottom: 50 },
    guideCard: { marginBottom: 20, borderRadius: 15, elevation: 2 },
    sectionTitle: { fontWeight: 'bold', color: Colors.primary, marginBottom: 5 },
    helpText: { color: Colors.textSecondary, marginBottom: 10 },
    tipContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.primary + '10', padding: 15, borderRadius: 15, marginTop: 10 },
    tipText: { flex: 1, marginLeft: 10, color: Colors.primary, fontSize: 13 },
});
