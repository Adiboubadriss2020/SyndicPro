import React from "react";
import { View, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { Text } from "react-native-paper";
import { Colors } from "../constants/Colors";
import { PaymentMethod } from "../types";
import i18n from "../i18n";

export const PAYMENT_METHODS: PaymentMethod[] = ["Cash", "Virement", "Chèque", "Autre"];

export const DEFAULT_PAYMENT_METHOD: PaymentMethod = "Cash";

export function normalizePaymentMethod(method?: string | null): PaymentMethod {
  if (method === "Cash" || method === "Virement" || method === "Chèque" || method === "Autre") {
    return method;
  }
  return DEFAULT_PAYMENT_METHOD;
}

export function paymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case "Cash":
      return i18n.t("apartments.paymentMethodCash");
    case "Virement":
      return i18n.t("apartments.paymentMethodTransfer");
    case "Chèque":
      return i18n.t("apartments.paymentMethodCheck");
    case "Autre":
      return i18n.t("apartments.paymentMethodOther");
    default:
      return method;
  }
}

type Props = {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  label?: string;
  compact?: boolean;
};

/** Shared selector for Cash / Virement / Chèque / Autre (create, edit, filters). */
export const PaymentMethodPicker: React.FC<Props> = ({
  value,
  onChange,
  label,
  compact = false,
}) => {
  const selected = normalizePaymentMethod(value);

  return (
    <View style={[styles.wrap, compact && { marginBottom: 4 }]}>
      <Text variant="labelSmall" style={styles.label}>
        {label || i18n.t("apartments.paymentMethod")}
      </Text>
      <ScrollView horizontal={false} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {PAYMENT_METHODS.map((m) => {
          const active = selected === m;
          return (
            <TouchableOpacity
              key={m}
              onPress={() => onChange(m)}
              style={[styles.chip, active && styles.chipActive]}
              activeOpacity={0.75}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {paymentMethodLabel(m)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginBottom: 6, flex: 1, minWidth: 120 },
  label: { color: "#666", marginBottom: 4, fontWeight: "600", fontSize: 11 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DDD",
    backgroundColor: "#fff",
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: { fontSize: 11, fontWeight: "700", color: "#666" },
  chipTextActive: { color: "#fff" },
});
