import React, { useState } from "react";
import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text, Surface, ProgressBar, Chip, Portal, Modal, Button } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Colors } from "../constants/Colors";
import { CountUpText } from "./CountUpText";
import { MonthCollectionSnapshot, UnitCollectionItem, ContractExpiryItem } from "../utils/dashboardMetrics";
import i18n from "../i18n";

type MetricInfo = {
  title: string;
  description: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  color: string;
  value?: string;
  actionLabel?: string;
  onAction?: () => void;
};

type GoalSummary = {
  amount: number;
  period: "monthly" | "yearly";
  type: "revenue" | "profit";
  percentage: number;
  actualValue: number;
};

type Props = {
  snapshot: MonthCollectionSnapshot;
  isMobile: boolean;
  onOpenPayments: (filter: "late" | "to_pay" | "all") => void;
  onOpenUnit: (apartmentId: string) => void;
  onOpenResidence?: (residenceId: string) => void;
  onOpenIncidents: () => void;
  onExportMonth: () => void;
  goal?: GoalSummary;
  onEditGoal?: () => void;
  historical?: {
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
  };
  /** Desktop header chips - kept beside Objectif/Rapport */
  occupancyRate?: number;
  onOpenOccupancy?: () => void;
  onGenerateReceipts?: () => void;
};

const fmt = (n: number) => `${Math.round(n).toLocaleString()} MAD`;

const GOLD = "#C5A059";
const GOLD_BRIGHT = "#D4AF37";
const GOLD_SOFT = "#F3E6C4";

type MetricKey =
  | "expected"
  | "collected"
  | "rate"
  | "paidUnits"
  | "toPay"
  | "late"
  | "openIncidents"
  | "monthExpenses"
  | "reportPdf"
  | "priorities"
  | "contractsExpiring"
  | "histRevenue"
  | "histExpenses"
  | "histNet";

const METRIC_META: Record<
  MetricKey,
  {
    titleKey: string;
    descKey: string;
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    color: string;
  }
> = {
  expected: { titleKey: "dashboard.metrics.expected", descKey: "dashboard.metrics.expectedDesc", icon: "calendar-clock", color: Colors.textPrimary },
  collected: { titleKey: "dashboard.metrics.collected", descKey: "dashboard.metrics.collectedDesc", icon: "cash-check", color: Colors.success },
  rate: { titleKey: "dashboard.metrics.rate", descKey: "dashboard.metrics.rateDesc", icon: "percent", color: Colors.primary },
  paidUnits: { titleKey: "dashboard.metrics.paidUnits", descKey: "dashboard.metrics.paidUnitsDesc", icon: "check-circle", color: Colors.success },
  toPay: { titleKey: "apartments.toPay", descKey: "dashboard.metrics.toPayDesc", icon: "clock-outline", color: Colors.warning },
  late: { titleKey: "financial.late", descKey: "dashboard.metrics.lateDesc", icon: "clock-alert", color: Colors.error },
  openIncidents: { titleKey: "dashboard.metrics.openIncidents", descKey: "dashboard.metrics.openIncidentsDesc", icon: "alert-circle-outline", color: Colors.primary },
  monthExpenses: { titleKey: "dashboard.metrics.monthExpenses", descKey: "dashboard.metrics.monthExpensesDesc", icon: "cash-minus", color: Colors.error },
  reportPdf: { titleKey: "dashboard.metrics.reportPdf", descKey: "dashboard.metrics.reportPdfDesc", icon: "file-pdf-box", color: Colors.primary },
  priorities: { titleKey: "dashboard.metrics.priorities", descKey: "dashboard.metrics.prioritiesDesc", icon: "format-list-checks", color: Colors.primary },
  contractsExpiring: { titleKey: "dashboard.metrics.contractsExpiring", descKey: "dashboard.metrics.contractsExpiringDesc", icon: "calendar-alert", color: Colors.warning },
  histRevenue: { titleKey: "dashboard.metrics.histRevenue", descKey: "dashboard.metrics.histRevenueDesc", icon: "safe", color: Colors.primary },
  histExpenses: { titleKey: "dashboard.metrics.histExpenses", descKey: "dashboard.metrics.histExpensesDesc", icon: "trending-down", color: Colors.error },
  histNet: { titleKey: "dashboard.metrics.histNet", descKey: "dashboard.metrics.histNetDesc", icon: "bank-outline", color: Colors.success },
};

export const CollectionCockpit: React.FC<Props> = ({
  snapshot,
  isMobile,
  onOpenPayments,
  onOpenUnit,
  onOpenIncidents,
  onExportMonth,
  goal,
  onEditGoal,
  historical,
  occupancyRate,
  onOpenOccupancy,
  onGenerateReceipts,
}) => {
  const [info, setInfo] = useState<MetricInfo | null>(null);
  // Force re-read when language changes if parent re-renders with locale
  const locale = i18n.locale;

  const explain = (key: MetricKey, value?: string, action?: { label: string; run: () => void }) => {
    const m = METRIC_META[key];
    setInfo({
      title: i18n.t(m.titleKey),
      description: i18n.t(m.descKey),
      icon: m.icon,
      color: m.color,
      value,
      actionLabel: action?.label,
      onAction: action
        ? () => {
            setInfo(null);
            action.run();
          }
        : undefined,
    });
  };

  const openGoalPopup = () => {
    if (!goal) return;
    const isDeficit = goal.actualValue < 0;
    const color = isDeficit ? Colors.error : GOLD_BRIGHT;
    const periodLabel =
      goal.period === "monthly" ? i18n.t("financial.monthly") : i18n.t("financial.yearly");
    const typeLabel =
      goal.type === "revenue" ? i18n.t("dashboard.goal.revenue") : i18n.t("dashboard.goal.profit");
    const hasGoal = goal.amount > 0;
    const status = !hasGoal
      ? i18n.t("dashboard.goal.notSet")
      : isDeficit
        ? i18n.t("dashboard.goal.deficit")
        : goal.percentage >= 100
          ? i18n.t("dashboard.goal.reached")
          : i18n.t("dashboard.goal.inProgress");
    const valueLine = hasGoal
      ? i18n.t("dashboard.goal.valueLine", {
          percent: goal.percentage,
          actual: Math.round(goal.actualValue).toLocaleString(),
          target: goal.amount.toLocaleString(),
        })
      : "-";

    setInfo({
      title: i18n.t("dashboard.goal.title", { period: periodLabel }),
      description: `${typeLabel}. ${status}`,
      icon: isDeficit ? "trending-down" : "target",
      color,
      value: valueLine,
      actionLabel: hasGoal ? i18n.t("dashboard.goal.edit") : i18n.t("dashboard.goal.configure"),
      onAction: onEditGoal
        ? () => {
            setInfo(null);
            onEditGoal();
          }
        : undefined,
    });
  };

  const goalColor =
    !goal || goal.amount === 0
      ? GOLD_BRIGHT
      : goal.actualValue < 0
        ? Colors.error
        : GOLD_BRIGHT;
  const goalBg = goal && goal.actualValue < 0 && goal.amount > 0 ? Colors.error + "18" : GOLD_SOFT;
  const goalBorder = goal && goal.actualValue < 0 && goal.amount > 0 ? Colors.error + "55" : GOLD;

  return (
    <View style={styles.wrap} key={locale}>
      <View style={[styles.topSplit, isMobile && styles.topSplitMobile]}>
        <View style={[styles.topSplitLeft, isMobile && styles.topSplitLeftMobile]}>
          {historical ? (
            <Surface style={styles.histCard} elevation={1}>
              <View style={styles.histHead}>
                <Text style={styles.histTitle} numberOfLines={1}>
                  {i18n.t("dashboard.metrics.historical")}
                </Text>
                <Text style={styles.histHint} numberOfLines={1}>
                  {i18n.t("dashboard.metrics.historicalHint")}
                </Text>
              </View>
              <View style={styles.histKpiRow}>
                <MetricTap style={styles.histKpi} onPress={() => explain("histRevenue", fmt(historical.totalRevenue))}>
                  <Text style={styles.kpiLabel}>{i18n.t("financial.revenue")}</Text>
                  <CountUpText value={historical.totalRevenue} suffix=" MAD" style={[styles.kpiValueSm, { color: Colors.primary }]} />
                </MetricTap>
                <MetricTap style={styles.histKpi} onPress={() => explain("histExpenses", fmt(historical.totalExpenses))}>
                  <Text style={styles.kpiLabel}>{i18n.t("financial.expenses")}</Text>
                  <CountUpText value={historical.totalExpenses} suffix=" MAD" style={[styles.kpiValueSm, { color: Colors.error }]} />
                </MetricTap>
                <MetricTap style={styles.histKpi} onPress={() => explain("histNet", fmt(historical.netProfit))}>
                  <Text style={styles.kpiLabel}>{i18n.t("financial.netProfit")}</Text>
                  <CountUpText
                    value={historical.netProfit}
                    suffix=" MAD"
                    style={[styles.kpiValueSm, { color: historical.netProfit >= 0 ? Colors.success : Colors.error }]}
                  />
                </MetricTap>
              </View>
            </Surface>
          ) : null}
        </View>

        <View style={[styles.topSplitRight, isMobile && styles.topSplitRightMobile]}>
          {(occupancyRate != null || onGenerateReceipts) && !isMobile ? (
            <View style={styles.actionsRow}>
              {occupancyRate != null && onOpenOccupancy ? (
                <TouchableOpacity onPress={onOpenOccupancy} activeOpacity={0.8} style={styles.occupChip}>
                  <MaterialCommunityIcons name="account-group" size={18} color="#10B981" />
                  <View>
                    <Text style={styles.occupValue}>{occupancyRate}%</Text>
                    <Text style={styles.occupLabel}>{i18n.t("dashboard.occupancyShort")}</Text>
                  </View>
                </TouchableOpacity>
              ) : null}
              {onGenerateReceipts ? (
                <TouchableOpacity onPress={onGenerateReceipts} activeOpacity={0.8} style={styles.receiptsChip}>
                  <MaterialCommunityIcons name="file-document-multiple-outline" size={18} color={Colors.success} />
                  <Text style={styles.receiptsText}>{i18n.t("dashboard.generateReceipts")}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
          <View style={styles.actionsRow}>
            {goal ? (
              <TouchableOpacity
                style={[
                  styles.goalBtn,
                  {
                    backgroundColor: goalBg,
                    borderColor: goalBorder,
                    shadowColor: goalColor,
                  },
                ]}
                onPress={openGoalPopup}
                activeOpacity={0.75}
                accessibilityLabel={i18n.t("dashboard.goal.financial")}
              >
                <View style={[styles.goalIconRing, { backgroundColor: goalColor + "22" }]}>
                  <MaterialCommunityIcons
                    name={goal.amount === 0 ? "plus-circle" : goal.actualValue < 0 ? "trending-down" : "target"}
                    size={22}
                    color={goalColor}
                  />
                </View>
                <View style={styles.goalBtnTextCol}>
                  <Text style={[styles.goalBtnLabel, { color: goalColor }]}>{i18n.t("dashboard.goal.label")}</Text>
                  <Text style={[styles.goalBtnValue, { color: goalColor }]}>
                    {goal.amount > 0 ? `${goal.percentage}%` : "-"}
                  </Text>
                </View>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.exportBtn}
              onPress={() =>
                explain("reportPdf", undefined, {
                  label: i18n.t("dashboard.metrics.generatePdf"),
                  run: onExportMonth,
                })
              }
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="file-pdf-box" size={18} color={Colors.primary} />
              <Text style={styles.exportText}>{i18n.t("dashboard.metrics.report")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={styles.monthHead}
        onPress={() =>
          explain(
            "priorities",
            i18n.t("dashboard.metrics.unitsCount", { count: snapshot.toPayCount + snapshot.lateCount }),
            {
              label: i18n.t("dashboard.metrics.openPayments"),
              run: () => onOpenPayments("all"),
            }
          )
        }
        activeOpacity={0.75}
      >
        <Text style={styles.kicker}>{i18n.t("dashboard.metrics.collectionMonth").toUpperCase()}</Text>
        <Text style={styles.title} numberOfLines={1}>{snapshot.periodLabel}</Text>
      </TouchableOpacity>

      <Surface style={styles.card} elevation={2}>
        <View style={[styles.kpiRow, isMobile && styles.kpiRowMobile]}>
          <MetricTap style={styles.kpi} onPress={() => explain("expected", fmt(snapshot.expectedAmount))}>
            <Text style={styles.kpiLabel}>{i18n.t("dashboard.metrics.expected")}</Text>
            <CountUpText value={snapshot.expectedAmount} suffix=" MAD" style={[styles.kpiValue, { color: Colors.textPrimary }]} />
          </MetricTap>
          <MetricTap style={styles.kpi} onPress={() => explain("collected", fmt(snapshot.collectedAmount))}>
            <Text style={styles.kpiLabel}>{i18n.t("dashboard.metrics.collected")}</Text>
            <CountUpText value={snapshot.collectedAmount} suffix=" MAD" style={[styles.kpiValue, { color: Colors.success }]} />
          </MetricTap>
          <MetricTap style={styles.kpi} onPress={() => explain("rate", `${snapshot.collectionRate}%`)}>
            <Text style={styles.kpiLabel}>{i18n.t("dashboard.metrics.rate")}</Text>
            <Text style={[styles.kpiValue, { color: Colors.primary }]}>{snapshot.collectionRate}%</Text>
          </MetricTap>
        </View>

        <TouchableOpacity activeOpacity={0.8} onPress={() => explain("rate", `${snapshot.collectionRate}%`)}>
          <ProgressBar
            progress={Math.min(1, snapshot.collectionRate / 100)}
            color={snapshot.collectionRate >= 80 ? Colors.success : snapshot.collectionRate >= 50 ? Colors.warning : Colors.error}
            style={styles.progress}
          />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() =>
            explain(
              "paidUnits",
              i18n.t("dashboard.metrics.paidCount", { count: snapshot.paidCount })
            )
          }
        >
          <Text style={styles.hint}>
            {i18n.t("dashboard.metrics.statusLine", {
              paid: snapshot.paidCount,
              toPay: snapshot.toPayCount,
              late: snapshot.lateCount,
            })}
          </Text>
        </TouchableOpacity>

        <View style={styles.badgeRow}>
          <TouchableOpacity
            style={[styles.statusBadge, { backgroundColor: Colors.warning + "18", borderColor: Colors.warning + "55" }]}
            onPress={() =>
              explain("toPay", `${snapshot.toPayCount} · ${fmt(snapshot.toPayAmount)}`, {
                label: i18n.t("dashboard.metrics.viewList"),
                run: () => onOpenPayments("to_pay"),
              })
            }
          >
            <MaterialCommunityIcons name="clock-outline" size={16} color={Colors.warning} />
            <View>
              <Text style={[styles.badgeCount, { color: Colors.warning }]}>{snapshot.toPayCount}</Text>
              <Text style={styles.badgeLabel}>{i18n.t("apartments.toPay")}</Text>
            </View>
            <Text style={[styles.badgeAmount, { color: Colors.warning }]}>{fmt(snapshot.toPayAmount)}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statusBadge, { backgroundColor: Colors.error + "12", borderColor: Colors.error + "44" }]}
            onPress={() =>
              explain("late", `${snapshot.lateCount} · ${fmt(snapshot.lateAmount)}`, {
                label: i18n.t("dashboard.metrics.viewList"),
                run: () => onOpenPayments("late"),
              })
            }
          >
            <MaterialCommunityIcons name="clock-alert" size={16} color={Colors.error} />
            <View>
              <Text style={[styles.badgeCount, { color: Colors.error }]}>{snapshot.lateCount}</Text>
              <Text style={styles.badgeLabel}>{i18n.t("financial.late")}</Text>
            </View>
            <Text style={[styles.badgeAmount, { color: Colors.error }]}>{fmt(snapshot.lateAmount)}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.metaRow}>
          <TouchableOpacity
            style={styles.metaChip}
            onPress={() =>
              explain("openIncidents", String(snapshot.openIncidents), {
                label: i18n.t("dashboard.metrics.seeIncidents"),
                run: onOpenIncidents,
              })
            }
          >
            <MaterialCommunityIcons name="alert-circle-outline" size={14} color={Colors.primary} />
            <Text style={styles.metaText}>
              {i18n.t("dashboard.metrics.openIncidentsLabel", { count: snapshot.openIncidents })}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.metaChip}
            onPress={() => explain("monthExpenses", fmt(snapshot.monthExpenses))}
          >
            <MaterialCommunityIcons name="cash-minus" size={14} color={Colors.error} />
            <Text style={styles.metaText}>
              {i18n.t("dashboard.metrics.expensesLabel", { amount: fmt(snapshot.monthExpenses) })}
            </Text>
          </TouchableOpacity>
        </View>
      </Surface>

      <View style={styles.sectionHead}>
        <TouchableOpacity
          onPress={() =>
            explain("priorities", undefined, {
              label: i18n.t("nav.paymentManagement"),
              run: () => onOpenPayments("all"),
            })
          }
        >
          <Text style={styles.sectionTitle}>{i18n.t("dashboard.metrics.priorities")}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onOpenPayments("all")}>
          <Text style={styles.link}>{i18n.t("nav.paymentManagement")}</Text>
        </TouchableOpacity>
      </View>
      <Surface style={styles.card} elevation={1}>
        {snapshot.actionUnits.length === 0 ? (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="check-circle" size={28} color={Colors.success} />
            <Text style={styles.emptyText}>{i18n.t("dashboard.metrics.allUpToDate")}</Text>
          </View>
        ) : (
          snapshot.actionUnits.map((u) => (
            <ActionRow key={u.apartmentId} unit={u} onPress={() => onOpenUnit(u.apartmentId)} />
          ))
        )}
      </Surface>

      {snapshot.expiringContracts.length > 0 && (
        <>
          <View style={styles.sectionHead}>
            <TouchableOpacity
              onPress={() =>
                explain(
                  "contractsExpiring",
                  i18n.t("dashboard.metrics.contractsCount", { count: snapshot.expiringContracts.length })
                )
              }
            >
              <Text style={styles.sectionTitle}>{i18n.t("dashboard.metrics.contractsExpiring")}</Text>
            </TouchableOpacity>
          </View>
          <Surface style={styles.card} elevation={1}>
            {snapshot.expiringContracts.map((c) => (
              <ExpiryRow key={c.apartmentId} item={c} onPress={() => onOpenUnit(c.apartmentId)} />
            ))}
          </Surface>
        </>
      )}

      <MetricExplainModal info={info} onDismiss={() => setInfo(null)} />
    </View>
  );
};

const MetricTap = ({
  children,
  onPress,
  style,
}: {
  children: React.ReactNode;
  onPress: () => void;
  style?: any;
}) => (
  <TouchableOpacity style={style} onPress={onPress} activeOpacity={0.7}>
    {children}
  </TouchableOpacity>
);

const MetricExplainModal = ({
  info,
  onDismiss,
}: {
  info: MetricInfo | null;
  onDismiss: () => void;
}) => {
  if (!info) return null;

  return (
    <Portal>
      <Modal visible={!!info} onDismiss={onDismiss} contentContainerStyle={styles.modalWrap}>
        <View style={styles.modalCard}>
          <View style={[styles.modalIconRing, { backgroundColor: info.color + "18" }]}>
            <MaterialCommunityIcons name={info.icon} size={36} color={info.color} />
          </View>
          <Text style={styles.modalTitle}>{info.title}</Text>
          {info.value ? (
            <View style={[styles.modalValuePill, { backgroundColor: info.color + "14" }]}>
              <Text style={[styles.modalValue, { color: info.color }]}>{info.value}</Text>
            </View>
          ) : null}
          <Text style={styles.modalDesc}>{info.description}</Text>
          <View style={styles.modalActions}>
            {info.onAction && info.actionLabel ? (
              <Button
                mode="contained"
                onPress={info.onAction}
                buttonColor={info.color}
                style={styles.modalBtn}
                contentStyle={{ height: 44 }}
                labelStyle={{ fontWeight: "700" }}
              >
                {info.actionLabel}
              </Button>
            ) : null}
            <Button
              mode="outlined"
              onPress={onDismiss}
              style={styles.modalBtn}
              contentStyle={{ height: 44 }}
              textColor={Colors.textSecondary}
            >
              {i18n.t("common.close")}
            </Button>
          </View>
        </View>
      </Modal>
    </Portal>
  );
};

const ActionRow = ({ unit, onPress }: { unit: UnitCollectionItem; onPress: () => void }) => {
  const isLate = unit.status === "late";
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.dot, { backgroundColor: isLate ? Colors.error : Colors.warning }]} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={styles.rowTop}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {unit.unitType === "bureau" ? i18n.t("common.officeShort") : i18n.t("common.apartmentShort")} {unit.unitNumber}
            {unit.tenantName ? ` · ${unit.tenantName}` : ""}
          </Text>
          <Chip
            compact
            style={{ backgroundColor: isLate ? Colors.error : Colors.warning, height: 22 }}
            textStyle={{ color: "white", fontSize: 9, fontWeight: "700", marginVertical: 0, lineHeight: 12 }}
          >
            {isLate ? i18n.t("financial.late") : i18n.t("apartments.toPay")}
          </Chip>
        </View>
        <Text style={styles.rowSub} numberOfLines={1}>
          {unit.residenceName} · {unit.buildingName} · {unit.dueDate || "-"}
        </Text>
      </View>
      <Text style={[styles.rowAmount, { color: isLate ? Colors.error : Colors.warning }]}>{fmt(unit.amount)}</Text>
      <MaterialCommunityIcons name="chevron-right" size={18} color={Colors.textTertiary} />
    </TouchableOpacity>
  );
};

const ExpiryRow = ({ item, onPress }: { item: ContractExpiryItem; onPress: () => void }) => (
  <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
    <MaterialCommunityIcons
      name="calendar-alert"
      size={20}
      color={item.daysLeft <= 14 ? Colors.error : Colors.warning}
    />
    <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
      <Text style={styles.rowTitle} numberOfLines={1}>
        {item.unitNumber}{item.tenantName ? ` · ${item.tenantName}` : ""}
      </Text>
      <Text style={styles.rowSub} numberOfLines={1}>
        {item.residenceName} · {item.contractEndDate}
      </Text>
    </View>
    <Text style={[styles.rowAmount, { color: item.daysLeft <= 14 ? Colors.error : Colors.warning, fontSize: 12 }]}>
      {item.daysLeft} j
    </Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  topSplit: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    width: "100%",
  },
  topSplitMobile: {
    flexWrap: "wrap",
    alignItems: "stretch",
  },
  topSplitLeft: {
    flex: 1.4,
    minWidth: 0,
  },
  topSplitLeftMobile: {
    flexBasis: "100%",
    flexGrow: 1,
  },
  topSplitRight: {
    flex: 1,
    flexDirection: "column",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 6,
    minWidth: 0,
  },
  topSplitRightMobile: {
    flexBasis: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
    flexWrap: "wrap",
  },
  histCard: {
    backgroundColor: "white",
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#EDF2F7",
  },
  histHead: { marginBottom: 6 },
  histTitle: { fontSize: 14, fontWeight: "800", color: Colors.textPrimary },
  histHint: { fontSize: 11, color: Colors.textSecondary, marginTop: 1 },
  histKpiRow: { flexDirection: "row", gap: 6 },
  histKpi: { flex: 1, minWidth: 0 },
  occupChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#10B98110",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: "#10B98120",
  },
  occupValue: { fontSize: 13, fontWeight: "bold", color: "#10B981", lineHeight: 14 },
  occupLabel: {
    fontSize: 8,
    color: Colors.textSecondary,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  receiptsChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.success + "15",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.success + "30",
  },
  receiptsText: { fontSize: 13, fontWeight: "bold", color: Colors.success },
  monthHead: { marginTop: 2, marginBottom: 2 },
  kicker: { fontSize: 11, fontWeight: "700", color: Colors.textSecondary, letterSpacing: 0.8 },
  title: { fontSize: 19, fontWeight: "800", color: Colors.textPrimary },
  goalBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 6,
    paddingRight: 12,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1.5,
    minHeight: 40,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 5,
    elevation: 4,
  },
  goalIconRing: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  goalBtnTextCol: {
    justifyContent: "center",
  },
  goalBtnLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    lineHeight: 12,
  },
  goalBtnValue: {
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 18,
  },
  exportBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.primary + "12",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  exportText: { color: Colors.primary, fontWeight: "700", fontSize: 13 },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#EDF2F7",
  },
  kpiRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  kpiRowMobile: { gap: 6 },
  kpi: { flex: 1, minWidth: 0 },
  kpiLabel: { fontSize: 10, color: Colors.textSecondary, fontWeight: "600", marginBottom: 2, textTransform: "uppercase" },
  kpiValue: { fontSize: 15, fontWeight: "800", width: "100%" },
  kpiValueSm: { fontSize: 13, fontWeight: "800", width: "100%" },
  progress: { height: 6, borderRadius: 3, marginTop: 10, backgroundColor: "#F1F5F9" },
  hint: { fontSize: 11, color: Colors.textSecondary, marginTop: 8 },
  badgeRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  statusBadge: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  badgeCount: { fontSize: 16, fontWeight: "800", lineHeight: 18 },
  badgeLabel: { fontSize: 10, color: Colors.textSecondary, fontWeight: "600" },
  badgeAmount: { marginLeft: "auto", fontSize: 11, fontWeight: "700" },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  metaText: { fontSize: 11, color: Colors.textSecondary, fontWeight: "500" },
  sectionHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: 6,
    marginBottom: 2,
    gap: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: Colors.textPrimary },
  subHint: { fontSize: 11, color: Colors.textSecondary },
  link: { fontSize: 12, fontWeight: "700", color: Colors.primary },
  emptyBox: { alignItems: "center", paddingVertical: 16, gap: 6 },
  emptyText: { color: Colors.textSecondary, fontSize: 13, textAlign: "center" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F1F5F9",
    gap: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  rowTitle: { fontSize: 13, fontWeight: "700", color: Colors.textPrimary, flex: 1 },
  rowSub: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  rowAmount: { fontSize: 12, fontWeight: "800" },
  modalWrap: {
    marginHorizontal: 24,
    maxWidth: 420,
    width: "100%",
    alignSelf: "center",
  },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  modalIconRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: Colors.textPrimary,
    textAlign: "center",
    marginBottom: 8,
  },
  modalValuePill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 12,
  },
  modalValue: {
    fontSize: 16,
    fontWeight: "800",
  },
  modalDesc: {
    fontSize: 14,
    lineHeight: 21,
    color: Colors.textSecondary,
    textAlign: "center",
    marginBottom: 20,
  },
  modalActions: {
    width: "100%",
    gap: 8,
  },
  modalBtn: {
    borderRadius: 12,
    width: "100%",
  },
});
