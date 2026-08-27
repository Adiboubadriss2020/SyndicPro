import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text, TextInput, Checkbox } from 'react-native-paper';
import { Colors } from '../constants/Colors';
import i18n from '../i18n';
import { useLanguage } from '../context/LanguageContext';

type Props = {
  syndicAmount: string;
  onChangeSyndicAmount: (value: string) => void;
  useExcelPrice: boolean;
  onToggleUseExcel: () => void;
};

/** Syndic amount source for apartment Excel import: file vs form. */
export function ExcelSyndicImportOptions({
  syndicAmount,
  onChangeSyndicAmount,
  useExcelPrice,
  onToggleUseExcel,
}: Props) {
  const { language } = useLanguage();
  return (
    <View style={styles.wrap} key={language}>
      <TextInput
        label={i18n.t('apartments.excelFormSyndicAmount')}
        value={syndicAmount}
        onChangeText={onChangeSyndicAmount}
        mode="outlined"
        keyboardType="numeric"
        dense
        style={styles.input}
      />
      <TouchableOpacity style={styles.checkRow} onPress={onToggleUseExcel} activeOpacity={0.75}>
        <Checkbox.Android
          status={useExcelPrice ? 'checked' : 'unchecked'}
          onPress={onToggleUseExcel}
          color={Colors.primary}
        />
        <Text style={styles.checkLabel}>{i18n.t('apartments.excelUseSyndicFromFile')}</Text>
      </TouchableOpacity>
      <Text variant="labelSmall" style={styles.hint}>
        {useExcelPrice
          ? i18n.t('apartments.excelSyndicHintChecked')
          : i18n.t('apartments.excelSyndicHintUnchecked')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    marginBottom: 14,
    alignItems: 'stretch',
  },
  input: {
    backgroundColor: '#fff',
    marginBottom: 8,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: -8,
  },
  checkLabel: {
    flex: 1,
    fontSize: 13,
    color: Colors.textPrimary,
    fontWeight: '600',
  },
  hint: {
    color: Colors.textSecondary,
    marginTop: 2,
    marginLeft: 4,
    lineHeight: 16,
  },
});
