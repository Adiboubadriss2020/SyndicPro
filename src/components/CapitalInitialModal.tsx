import React, { useMemo, useState } from "react";
import { View, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { Modal, Portal, Text, TextInput, Button, Surface, Divider, IconButton } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Colors } from "../constants/Colors";
import { useData } from "../context/DataContext";
import i18n from "../i18n";
import {
  splitCapitalBuckets,
  hoursUntilHistory,
  CAPITAL_HISTORY_HOURS,
} from "../utils/capitalEntries";
import { CapitalEntry } from "../types";

type Props = {
  visible: boolean;
  onDismiss: () => void;
};

export function CapitalInitialModal({ visible, onDismiss }: Props) {
  const {
    capitalEntries,
    initialCapital,
    addCapitalEntry,
    updateCapitalEntry,
    deleteCapitalEntry,
  } = useData();

  const [amountText, setAmountText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { pending, history } = useMemo(
    () => splitCapitalBuckets(capitalEntries),
    [capitalEntries]
  );

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  const handleAdd = async () => {
    setError(null);
    const amount = parseFloat(amountText.replace(",", "."));
    if (isNaN(amount) || amount === 0) {
      setError(i18n.t("dashboard.capitalInvalidAmount"));
      return;
    }
    setBusy(true);
    try {
      await addCapitalEntry(amount, noteText.trim() || undefined);
      setAmountText("");
      setNoteText("");
    } catch (e) {
      console.error(e);
      setError(i18n.t("common.error") || "Erreur");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (entry: CapitalEntry) => {
    const amount = parseFloat(editAmount.replace(",", "."));
    if (isNaN(amount) || amount === 0) {
      setError(i18n.t("dashboard.capitalInvalidAmount"));
      return;
    }
    setBusy(true);
    try {
      await updateCapitalEntry(entry.id, amount);
      setEditingId(null);
      setEditAmount("");
    } catch (e) {
      console.error(e);
      setError(i18n.t("common.error") || "Erreur");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await deleteCapitalEntry(id);
      if (editingId === id) {
        setEditingId(null);
        setEditAmount("");
      }
    } catch (e) {
      console.error(e);
      setError(i18n.t("common.error") || "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={styles.overlay}
      >
        <Surface style={styles.card} elevation={4}>
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <MaterialCommunityIcons name="wallet-outline" size={22} color={Colors.secondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{i18n.t("financial.initialCapital")}</Text>
              <Text style={styles.subtitle}>
                {i18n.t("financial.startingBalance")}:{" "}
                <Text style={styles.total}>{initialCapital.toLocaleString()} MAD</Text>
              </Text>
            </View>
            <IconButton icon="close" size={20} onPress={onDismiss} />
          </View>

          {/* Cumulative history pinned at top - first content the user sees */}
          <View style={styles.historyTop}>
            <Text style={styles.historyTitle}>
              {i18n.t("dashboard.metrics.historical")}
            </Text>
            <Text style={styles.historySubtitle}>
              {i18n.t("dashboard.metrics.historicalHint")}
            </Text>
            <ScrollView
              style={styles.historyList}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
            >
              {history.length === 0 ? (
                <Text style={styles.empty}>
                  {i18n.t("dashboard.capitalHistoryEmpty")}
                </Text>
              ) : (
                history.map((entry) => (
                  <View key={entry.id} style={[styles.row, styles.historyRow]}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.rowAmount}>
                        {entry.amount.toLocaleString()} MAD
                      </Text>
                      <Text style={styles.rowMeta}>{formatDate(entry.createdAt)}</Text>
                      {!!entry.note && (
                        <Text style={styles.rowNote} numberOfLines={1}>
                          {entry.note}
                        </Text>
                      )}
                    </View>
                    <IconButton
                      icon="delete-outline"
                      iconColor={Colors.error}
                      size={18}
                      onPress={() => handleDelete(entry.id)}
                      disabled={busy}
                    />
                  </View>
                ))
              )}
            </ScrollView>
          </View>

          <Divider />

          <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
            <Text style={styles.desc}>
              {i18n.t("dashboard.capitalDesc")}
            </Text>
            <Text style={styles.hint}>
              {i18n.t("dashboard.capitalHistoryHint", {
                hours: CAPITAL_HISTORY_HOURS,
              })}
            </Text>

            <Text style={styles.sectionLabel}>
              {i18n.t("dashboard.capitalAdd")}
            </Text>
            <TextInput
              label={i18n.t("dashboard.capitalAmountLabel")}
              value={amountText}
              onChangeText={setAmountText}
              keyboardType="numeric"
              mode="outlined"
              dense
              style={styles.input}
              outlineColor={Colors.secondary}
              activeOutlineColor={Colors.secondary}
              left={<TextInput.Icon icon="cash" color={Colors.secondary} />}
            />
            <TextInput
              label={i18n.t("dashboard.capitalNoteOptional")}
              value={noteText}
              onChangeText={setNoteText}
              mode="outlined"
              dense
              style={styles.input}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button
              mode="contained"
              onPress={handleAdd}
              loading={busy}
              disabled={busy}
              style={styles.addBtn}
              buttonColor={Colors.secondary}
            >
              {i18n.t("common.add")}
            </Button>

            {pending.length > 0 && (
              <>
                <Text style={[styles.sectionLabel, { marginTop: 18 }]}>
                  {i18n.t("dashboard.capitalPending")}
                </Text>
                {pending.map((entry) => {
                  const hrs = hoursUntilHistory(entry);
                  const hoursLeft = hrs < 1 ? "<1" : String(Math.ceil(hrs));
                  const isEditing = editingId === entry.id;
                  return (
                    <View key={entry.id} style={styles.row}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        {isEditing ? (
                          <TextInput
                            value={editAmount}
                            onChangeText={setEditAmount}
                            keyboardType="numeric"
                            mode="outlined"
                            dense
                            style={{ backgroundColor: "white" }}
                          />
                        ) : (
                          <>
                            <Text style={styles.rowAmount}>
                              {entry.amount.toLocaleString()} MAD
                            </Text>
                            <Text style={styles.rowMeta}>
                              {formatDate(entry.createdAt)}
                              {" · "}
                              {i18n.t("dashboard.capitalPendingMeta", {
                                hours: hoursLeft,
                              })}
                            </Text>
                            {!!entry.note && (
                              <Text style={styles.rowNote} numberOfLines={1}>
                                {entry.note}
                              </Text>
                            )}
                          </>
                        )}
                      </View>
                      {isEditing ? (
                        <View style={styles.rowActions}>
                          <IconButton
                            icon="check"
                            iconColor={Colors.success}
                            size={20}
                            onPress={() => handleSaveEdit(entry)}
                            disabled={busy}
                          />
                          <IconButton
                            icon="close"
                            size={20}
                            onPress={() => {
                              setEditingId(null);
                              setEditAmount("");
                            }}
                          />
                        </View>
                      ) : (
                        <View style={styles.rowActions}>
                          <IconButton
                            icon="pencil"
                            iconColor={Colors.primary}
                            size={18}
                            onPress={() => {
                              setEditingId(entry.id);
                              setEditAmount(String(entry.amount));
                              setError(null);
                            }}
                          />
                          <IconButton
                            icon="delete-outline"
                            iconColor={Colors.error}
                            size={18}
                            onPress={() => handleDelete(entry.id)}
                            disabled={busy}
                          />
                        </View>
                      )}
                    </View>
                  );
                })}
              </>
            )}
          </ScrollView>

          <Divider />
          <Button mode="text" onPress={onDismiss} style={{ marginTop: 4 }}>
            {i18n.t("common.close")}
          </Button>
        </Surface>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    marginHorizontal: 16,
    maxWidth: 480,
    alignSelf: "center",
    width: "100%",
  },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    paddingBottom: 8,
    maxHeight: "90%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingTop: 8,
    gap: 8,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.secondary + "18",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  total: {
    fontWeight: "700",
    color: Colors.secondary,
  },
  historyTop: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    backgroundColor: "#F7F8FA",
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: Colors.textPrimary,
    letterSpacing: 0.2,
  },
  historySubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: 10,
  },
  historyList: {
    maxHeight: 200,
  },
  historyRow: {
    backgroundColor: "white",
  },
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    maxHeight: 280,
  },
  desc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 6,
    lineHeight: 17,
  },
  hint: {
    fontSize: 11,
    color: Colors.primary,
    backgroundColor: Colors.primary + "10",
    padding: 8,
    borderRadius: 8,
    marginBottom: 12,
    overflow: "hidden",
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  input: {
    marginBottom: 8,
    backgroundColor: "white",
  },
  addBtn: {
    marginTop: 4,
    borderRadius: 10,
  },
  error: {
    color: Colors.error,
    fontSize: 12,
    marginBottom: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F7F8FA",
    borderRadius: 12,
    paddingVertical: 8,
    paddingLeft: 12,
    marginBottom: 8,
  },
  rowAmount: {
    fontWeight: "700",
    fontSize: 15,
    color: Colors.textPrimary,
  },
  rowMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  rowNote: {
    fontSize: 11,
    color: Colors.textTertiary,
    marginTop: 2,
    fontStyle: "italic",
  },
  rowActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  empty: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontStyle: "italic",
    marginBottom: 12,
  },
});
