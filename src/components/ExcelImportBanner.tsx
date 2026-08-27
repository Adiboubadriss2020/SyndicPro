import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';

export function ExcelImportBanner({
  message,
  type,
}: {
  message: string | null | undefined;
  type?: 'error' | 'success';
}) {
  if (!message) return null;
  const isError = type !== 'success';
  return (
    <View style={[styles.box, isError ? styles.error : styles.success]}>
      <Text style={[styles.text, isError ? styles.errorText : styles.successText]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: '100%',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  error: { backgroundColor: '#FFEBEE', borderWidth: 1, borderColor: '#EF9A9A' },
  success: { backgroundColor: '#E8F5E9', borderWidth: 1, borderColor: '#A5D6A7' },
  text: { fontSize: 13, lineHeight: 18 },
  errorText: { color: '#B71C1C' },
  successText: { color: '#1B5E20' },
});
