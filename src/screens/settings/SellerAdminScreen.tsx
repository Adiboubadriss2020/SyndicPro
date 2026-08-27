import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Alert,
  Platform,
} from "react-native";
import {
  Text,
  TextInput,
  Button,
  Switch,
  Divider,
  Surface,
  ActivityIndicator,
  IconButton,
} from "react-native-paper";
import { ScreenHeader } from "../../components/layout/ScreenHeader";
import { Colors } from "../../constants/Colors";
import { useAuth } from "../../context/AuthContext";
import { isSellerAdmin } from "../../utils/sellerAdmin";
import {
  ClientAccountRow,
  createClientAccount,
  listClientAccounts,
  sendClientPasswordReset,
  setClientWhatsApp,
  updateClientPlan,
} from "../../services/sellerAdminApi";
import { useResponsive } from "../../hooks/useResponsive";

function errMsg(e: any): string {
  return (
    e?.message ||
    e?.code ||
    (typeof e === "string" ? e : "Une erreur est survenue")
  );
}

export const SellerAdminScreen = ({ navigation }: any) => {
  const { user } = useAuth();
  const { isMobile } = useResponsive();
  const allowed = isSellerAdmin(user?.email);

  const [clients, setClients] = useState<ClientAccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  // Create form
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [maxResidences, setMaxResidences] = useState("5");
  const [maxBuildings, setMaxBuildings] = useState("20");
  const [maxApartments, setMaxApartments] = useState("100");
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);

  // Edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editMaxR, setEditMaxR] = useState("");
  const [editMaxB, setEditMaxB] = useState("");
  const [editMaxA, setEditMaxA] = useState("");
  const [editWa, setEditWa] = useState(false);

  const load = useCallback(async () => {
    if (!allowed) return;
    try {
      const list = await listClientAccounts();
      setClients(list);
      setStatus(null);
    } catch (e) {
      setStatus(errMsg(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [allowed]);

  useEffect(() => {
    load();
  }, [load]);

  if (!allowed) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Seller Admin" />
        <Text style={styles.denied}>Accès refusé.</Text>
        <Button onPress={() => navigation.goBack()}>Retour</Button>
      </View>
    );
  }

  const onCreate = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const caps = {
        maxResidences: Math.floor(Number(maxResidences)),
        maxBuildings: Math.floor(Number(maxBuildings)),
        maxApartments: Math.floor(Number(maxApartments)),
      };
      if (
        [caps.maxResidences, caps.maxBuildings, caps.maxApartments].some(
          (n) => !Number.isFinite(n) || n < -1
        )
      ) {
        setStatus("Plafonds invalides (entier ≥ -1, -1 = illimité).");
        setBusy(false);
        return;
      }
      await createClientAccount({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
        ...caps,
        whatsappEnabled,
      });
      setDisplayName("");
      setEmail("");
      setPassword("");
      setMaxResidences("5");
      setMaxBuildings("20");
      setMaxApartments("100");
      setWhatsappEnabled(false);
      setStatus(
        `Compte créé - max ${caps.maxResidences} rés. / ${caps.maxBuildings} imm. / ${caps.maxApartments} app. · WhatsApp ${whatsappEnabled ? "ON" : "OFF"}`
      );
      await load();
    } catch (e) {
      setStatus(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (c: ClientAccountRow) => {
    const uid = c.uid || c.id;
    setEditingId(uid);
    setEditName(c.displayName || "");
    setEditMaxR(String(c.maxResidences ?? 5));
    setEditMaxB(String(c.maxBuildings ?? 20));
    setEditMaxA(String(c.maxApartments ?? 100));
    setEditWa(Boolean(c.whatsappEnabled));
  };

  const saveEdit = async () => {
    if (!editingId) return;
    setBusy(true);
    try {
      const caps = {
        maxResidences: Math.floor(Number(editMaxR)),
        maxBuildings: Math.floor(Number(editMaxB)),
        maxApartments: Math.floor(Number(editMaxA)),
      };
      if (
        [caps.maxResidences, caps.maxBuildings, caps.maxApartments].some(
          (n) => !Number.isFinite(n) || n < -1
        )
      ) {
        setStatus("Plafonds invalides (entier ≥ -1).");
        setBusy(false);
        return;
      }
      await updateClientPlan({
        uid: editingId,
        displayName: editName.trim(),
        ...caps,
        whatsappEnabled: editWa,
      });
      setEditingId(null);
      setStatus(
        `Plan mis à jour - max ${caps.maxResidences} rés. / ${caps.maxBuildings} imm. / ${caps.maxApartments} app. · WhatsApp ${editWa ? "ON (visible sidebar)" : "OFF (masqué)"}`
      );
      await load();
    } catch (e) {
      setStatus(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const sendResetEmail = async (clientEmail?: string) => {
    if (!clientEmail) {
      setStatus("Email client manquant.");
      return;
    }
    const run = async () => {
      setBusy(true);
      try {
        await sendClientPasswordReset(clientEmail);
        setStatus(`Email de réinitialisation envoyé à ${clientEmail}`);
      } catch (e) {
        setStatus(errMsg(e));
      } finally {
        setBusy(false);
      }
    };
    if (Platform.OS === "web") {
      await run();
      return;
    }
    Alert.alert(
      "Réinitialiser le mot de passe",
      `Envoyer un lien de réinitialisation à ${clientEmail} ?`,
      [
        { text: "Annuler", style: "cancel" },
        { text: "Envoyer", onPress: () => { void run(); } },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <ScreenHeader title="Comptes clients" />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          !isMobile && { maxWidth: 720, alignSelf: "center", width: "100%" },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
      >
        <Text style={styles.hint}>
          Création : email + mot de passe + plafonds exacts. WhatsApp ON = visible
          dans la sidebar du client (temps réel) ; OFF = masqué. Reset MDP =
          email de lien.
        </Text>

        {status ? <Text style={styles.status}>{status}</Text> : null}

        <Surface style={styles.card} elevation={1}>
          <Text variant="titleMedium" style={styles.cardTitle}>
            Nouveau client
          </Text>
          <TextInput
            label="Nom"
            value={displayName}
            onChangeText={setDisplayName}
            mode="outlined"
            style={styles.input}
          />
          <TextInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            mode="outlined"
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />
          <TextInput
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            mode="outlined"
            secureTextEntry
            style={styles.input}
          />
          <View style={styles.row}>
            <TextInput
              label="Max résidences"
              value={maxResidences}
              onChangeText={setMaxResidences}
              mode="outlined"
              keyboardType="number-pad"
              style={[styles.input, styles.third]}
            />
            <TextInput
              label="Max immeubles"
              value={maxBuildings}
              onChangeText={setMaxBuildings}
              mode="outlined"
              keyboardType="number-pad"
              style={[styles.input, styles.third]}
            />
            <TextInput
              label="Max appartements"
              value={maxApartments}
              onChangeText={setMaxApartments}
              mode="outlined"
              keyboardType="number-pad"
              style={[styles.input, styles.third]}
            />
          </View>
          <Text style={styles.miniHint}>-1 = illimité</Text>
          <View style={styles.switchRow}>
            <Text>WhatsApp Gateway</Text>
            <Switch value={whatsappEnabled} onValueChange={setWhatsappEnabled} />
          </View>
          <Button
            mode="contained"
            onPress={onCreate}
            loading={busy}
            disabled={busy}
            style={{ marginTop: 8 }}
          >
            Créer le compte
          </Button>
        </Surface>

        <Text variant="titleMedium" style={styles.listTitle}>
          Clients ({clients.length})
        </Text>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 24 }} />
        ) : clients.length === 0 ? (
          <Text style={styles.empty}>Aucun client pour le moment.</Text>
        ) : (
          clients.map((c) => {
            const uid = c.uid || c.id;
            const isEditing = editingId === uid;
            return (
              <Surface key={uid} style={styles.card} elevation={1}>
                <View style={[styles.clientHeader, isMobile && { flexDirection: 'column', alignItems: 'flex-start', gap: 10 }]}>
                  <View style={{ flex: 1, width: '100%' }}>
                    <Text style={styles.clientName}>
                      {c.displayName || "-"}
                    </Text>
                    <Text style={styles.clientEmail}>{c.email}</Text>
                    <Text style={styles.clientMeta}>
                      Résidences: {c.maxResidences ?? "∞"} · Immeubles: {c.maxBuildings ?? "∞"} · Appartements: {c.maxApartments ?? "∞"} · WA: {c.whatsappEnabled ? "ON" : "OFF"}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: isMobile ? 'flex-end' : 'center' }}>
                    <View style={{ alignItems: 'center', marginRight: 4 }}>
                      <Text style={{ fontSize: 10, color: Colors.textSecondary }}>WA</Text>
                      <Switch
                        value={Boolean(c.whatsappEnabled)}
                        onValueChange={(value) => {
                          void (async () => {
                            const uid = c.uid || c.id;
                            setBusy(true);
                            setStatus(null);
                            try {
                              await setClientWhatsApp(uid, value);
                              setStatus(
                                value
                                  ? `WhatsApp ACTIVÉ pour ${c.email} - visible dans sa sidebar.`
                                  : `WhatsApp DÉSACTIVÉ pour ${c.email} - masqué.`
                              );
                              await load();
                            } catch (e) {
                              setStatus(errMsg(e));
                              await load();
                            } finally {
                              setBusy(false);
                            }
                          })();
                        }}
                        disabled={busy}
                        color="#25D366"
                      />
                    </View>
                    <IconButton icon="pencil" onPress={() => startEdit(c)} />
                    <IconButton
                      icon="email-lock"
                      onPress={() => sendResetEmail(c.email)}
                    />
                  </View>
                </View>

                {isEditing && (
                  <View style={styles.editBox}>
                    <Text style={{ fontWeight: '700', fontSize: 14, marginBottom: 10, color: Colors.primary }}>
                      ✏️ Modifier les quotas du client
                    </Text>
                    <TextInput
                      label="Nom du client"
                      value={editName}
                      onChangeText={setEditName}
                      mode="outlined"
                      style={styles.input}
                    />
                    <View style={isMobile ? { flexDirection: 'column' } : styles.row}>
                      <TextInput
                        label="Max résidences"
                        value={editMaxR}
                        onChangeText={setEditMaxR}
                        mode="outlined"
                        keyboardType="number-pad"
                        style={[styles.input, !isMobile && styles.third]}
                      />
                      <TextInput
                        label="Max immeubles"
                        value={editMaxB}
                        onChangeText={setEditMaxB}
                        mode="outlined"
                        keyboardType="number-pad"
                        style={[styles.input, !isMobile && styles.third]}
                      />
                      <TextInput
                        label="Max appartements"
                        value={editMaxA}
                        onChangeText={setEditMaxA}
                        mode="outlined"
                        keyboardType="number-pad"
                        style={[styles.input, !isMobile && styles.third]}
                      />
                    </View>
                    <Text style={styles.miniHint}>💡 Entrez -1 pour un quota illimité (∞).</Text>
                    <View style={styles.switchRow}>
                      <Text style={{ fontWeight: '500' }}>WhatsApp Gateway (Sidebar)</Text>
                      <Switch value={editWa} onValueChange={setEditWa} color="#25D366" />
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
                      <Button onPress={() => setEditingId(null)} textColor="#666">Annuler</Button>
                      <Button mode="contained" onPress={saveEdit} loading={busy} style={{ borderRadius: 8 }}>
                        Enregistrer
                      </Button>
                    </View>
                  </View>
                )}
              </Surface>
            );
          })
        )}
        <Divider style={{ marginVertical: 24 }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 16, paddingBottom: 80 },
  hint: { color: Colors.textSecondary, marginBottom: 12, fontSize: 13 },
  miniHint: { color: Colors.textSecondary, fontSize: 11, marginBottom: 4 },
  status: {
    backgroundColor: Colors.primary + "18",
    color: Colors.primary,
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    fontWeight: "600",
  },
  card: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: "#fff",
  },
  cardTitle: { fontWeight: "700", marginBottom: 8, color: Colors.textPrimary },
  input: { marginBottom: 8, backgroundColor: "#fff" },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  third: { flex: 1, minWidth: 90 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginVertical: 8,
  },
  listTitle: { fontWeight: "700", marginTop: 8, marginBottom: 8 },
  empty: { color: Colors.textSecondary, textAlign: "center", marginTop: 16 },
  clientHeader: { flexDirection: "row", alignItems: "center" },
  clientName: { fontWeight: "700", fontSize: 16, color: Colors.textPrimary },
  clientEmail: { color: Colors.textSecondary, fontSize: 13 },
  clientMeta: { color: Colors.textSecondary, fontSize: 12, marginTop: 2 },
  editBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#ddd",
  },
  denied: { textAlign: "center", margin: 24, color: Colors.error },
});
