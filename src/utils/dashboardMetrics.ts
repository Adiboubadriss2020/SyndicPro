import {
  Apartment,
  Building,
  Charge,
  Incident,
  Payment,
  Residence,
} from "../types";
import {
  FRENCH_MONTHS,
  getDueDateForPeriod,
  getUnpaidStatusForPeriod,
  hasPaidForPeriod,
  normalizePaymentFrequency,
  paymentModeForApartment,
  PaymentFilterMode,
  UnpaidStatus,
  resolveContractEndDate,
} from "./paymentHelper";

export type PaymentStatusFilter = "late" | "to_pay" | "all";

export interface UnitCollectionItem {
  apartmentId: string;
  unitNumber: string;
  unitType?: string;
  tenantName?: string;
  buildingId: string;
  buildingName: string;
  residenceId: string;
  residenceName: string;
  status: "to_pay" | "late";
  amount: number;
  dueDate: string;
  frequency: "Monthly" | "Yearly";
  mode: "monthly" | "yearly";
}

export interface ResidenceHealth {
  residenceId: string;
  name: string;
  lateCount: number;
  toPayCount: number;
  paidCount: number;
  lateAmount: number;
  toPayAmount: number;
  collectedAmount: number;
  expectedAmount: number;
  collectionRate: number;
  occupiedUnits: number;
  totalUnits: number;
}

export interface ContractExpiryItem {
  apartmentId: string;
  unitNumber: string;
  tenantName?: string;
  buildingName: string;
  residenceName: string;
  contractEndDate: string;
  daysLeft: number;
}

export interface MonthCollectionSnapshot {
  month: number;
  year: number;
  periodLabel: string;
  /** Fees expected this calendar month (monthly units + yearly if due this month). */
  expectedAmount: number;
  /** Amount actually paid for this month's periods. */
  collectedAmount: number;
  collectionRate: number;
  paidCount: number;
  toPayCount: number;
  lateCount: number;
  toPayAmount: number;
  lateAmount: number;
  openIncidents: number;
  actionUnits: UnitCollectionItem[];
  residencesHealth: ResidenceHealth[];
  expiringContracts: ContractExpiryItem[];
  monthExpenses: number;
}

function feeForUnit(
  apartment: Apartment,
  mode: "monthly" | "yearly",
  includeRent: boolean
): number {
  if (mode === "yearly") {
    if (!includeRent && apartment.hasSplitFees) return apartment.syndicFees * 12 || 0;
    return apartment.yearlyFee || 0;
  }
  if (!includeRent && apartment.hasSplitFees) return apartment.syndicFees || 0;
  return apartment.monthlyFee || 0;
}

function formatDateISO(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Current-cockpit status for a unit.
 * Monthly: this calendar month.
 * Yearly: status for current year; "to_pay" only if due is this month; "late" always until paid.
 */
export function getCockpitStatusForUnit(
  apartment: Apartment,
  payments: Payment[],
  month: number,
  year: number
): { status: UnpaidStatus; mode: "monthly" | "yearly"; dueDate: Date | null } | null {
  if (normalizePaymentFrequency(apartment.paymentFrequency) === "Monthly") {
    const status = getUnpaidStatusForPeriod(apartment, payments, month, year, "monthly");
    if (!status) return null;
    const dueDate = getDueDateForPeriod(apartment, month, year, "monthly");
    return { status, mode: "monthly", dueDate };
  }

  if (normalizePaymentFrequency(apartment.paymentFrequency) === "Yearly") {
    const status = getUnpaidStatusForPeriod(apartment, payments, month, year, "yearly");
    if (!status) return null;
    const dueDate = getDueDateForPeriod(apartment, month, year, "yearly");
    if (status === "paid") return { status, mode: "yearly", dueDate };
    if (status === "late") return { status, mode: "yearly", dueDate };
    // to_pay: only surface in cockpit when due month is the current month
    if (dueDate && dueDate.getMonth() === month && dueDate.getFullYear() === year) {
      return { status: "to_pay", mode: "yearly", dueDate };
    }
    return null;
  }

  return null;
}

export function buildMonthCollectionSnapshot(params: {
  residences: Residence[];
  buildings: Building[];
  apartments: Apartment[];
  payments: Payment[];
  charges: Charge[];
  incidents: Incident[];
  includeRent: boolean;
  expiryHorizonDays?: number;
  actionLimit?: number;
}): MonthCollectionSnapshot {
  const {
    residences,
    buildings,
    apartments,
    payments,
    charges,
    incidents,
    includeRent,
    expiryHorizonDays = 60,
    actionLimit = 12,
  } = params;

  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();
  const periodLabel = `${FRENCH_MONTHS[month]} ${year}`;

  const buildingMap = new Map(buildings.map((b) => [b.id, b]));
  const residenceMap = new Map(residences.map((r) => [r.id, r]));

  let expectedAmount = 0;
  let collectedAmount = 0;
  let paidCount = 0;
  let toPayCount = 0;
  let lateCount = 0;
  let toPayAmount = 0;
  let lateAmount = 0;

  const actionUnits: UnitCollectionItem[] = [];

  type ResAgg = {
    lateCount: number;
    toPayCount: number;
    paidCount: number;
    lateAmount: number;
    toPayAmount: number;
    collectedAmount: number;
    expectedAmount: number;
    occupiedUnits: number;
    totalUnits: number;
  };
  const byResidence = new Map<string, ResAgg>();

  const ensureRes = (residenceId: string): ResAgg => {
    if (!byResidence.has(residenceId)) {
      byResidence.set(residenceId, {
        lateCount: 0,
        toPayCount: 0,
        paidCount: 0,
        lateAmount: 0,
        toPayAmount: 0,
        collectedAmount: 0,
        expectedAmount: 0,
        occupiedUnits: 0,
        totalUnits: 0,
      });
    }
    return byResidence.get(residenceId)!;
  };

  for (const apt of apartments) {
    const building = buildingMap.get(apt.buildingId);
    const residenceId = building?.residenceId || "_unknown";
    const residence = residenceMap.get(residenceId);
    const resAgg = ensureRes(residenceId);
    resAgg.totalUnits += 1;
    if (apt.status === "Occupied") resAgg.occupiedUnits += 1;

    const cockpit = getCockpitStatusForUnit(apt, payments, month, year);
    if (!cockpit) continue;

    const amount = feeForUnit(apt, cockpit.mode, includeRent);
    expectedAmount += amount;
    resAgg.expectedAmount += amount;

    if (cockpit.status === "paid") {
      paidCount += 1;
      collectedAmount += amount;
      resAgg.paidCount += 1;
      resAgg.collectedAmount += amount;
      continue;
    }

    if (cockpit.status === "to_pay") {
      toPayCount += 1;
      toPayAmount += amount;
      resAgg.toPayCount += 1;
      resAgg.toPayAmount += amount;
    } else if (cockpit.status === "late") {
      lateCount += 1;
      lateAmount += amount;
      resAgg.lateCount += 1;
      resAgg.lateAmount += amount;
    }

    actionUnits.push({
      apartmentId: apt.id,
      unitNumber: apt.unitNumber,
      unitType: apt.unitType,
      tenantName: apt.tenantName,
      buildingId: apt.buildingId,
      buildingName: building?.name || "-",
      residenceId,
      residenceName: residence?.name || "-",
      status: cockpit.status,
      amount,
      dueDate: cockpit.dueDate ? formatDateISO(cockpit.dueDate) : "",
      frequency: normalizePaymentFrequency(apt.paymentFrequency),
      mode: cockpit.mode,
    });
  }

  // Late first, then higher amount
  actionUnits.sort((a, b) => {
    if (a.status !== b.status) return a.status === "late" ? -1 : 1;
    return b.amount - a.amount;
  });

  const residencesHealth: ResidenceHealth[] = residences
    .map((r) => {
      const agg = byResidence.get(r.id) || {
        lateCount: 0,
        toPayCount: 0,
        paidCount: 0,
        lateAmount: 0,
        toPayAmount: 0,
        collectedAmount: 0,
        expectedAmount: 0,
        occupiedUnits: 0,
        totalUnits: 0,
      };
      const collectionRate =
        agg.expectedAmount > 0
          ? Math.round((agg.collectedAmount / agg.expectedAmount) * 100)
          : 100;
      return {
        residenceId: r.id,
        name: r.name,
        lateCount: agg.lateCount,
        toPayCount: agg.toPayCount,
        paidCount: agg.paidCount,
        lateAmount: agg.lateAmount,
        toPayAmount: agg.toPayAmount,
        collectedAmount: agg.collectedAmount,
        expectedAmount: agg.expectedAmount,
        collectionRate,
        occupiedUnits: agg.occupiedUnits,
        totalUnits: agg.totalUnits,
      };
    })
    .sort((a, b) => b.lateAmount - a.lateAmount || b.toPayAmount - a.toPayAmount);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiringContracts: ContractExpiryItem[] = [];

  for (const apt of apartments) {
    const endIso = resolveContractEndDate(apt);
    const end = new Date(endIso);
    if (isNaN(end.getTime())) continue;
    end.setHours(0, 0, 0, 0);
    const diff = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff < 0 || diff > expiryHorizonDays) continue;
    const building = buildingMap.get(apt.buildingId);
    const residence = building ? residenceMap.get(building.residenceId) : undefined;
    expiringContracts.push({
      apartmentId: apt.id,
      unitNumber: apt.unitNumber,
      tenantName: apt.tenantName,
      buildingName: building?.name || "-",
      residenceName: residence?.name || "-",
      contractEndDate: endIso,
      daysLeft: diff,
    });
  }
  expiringContracts.sort((a, b) => a.daysLeft - b.daysLeft);

  const monthExpenses = charges
    .filter((c) => {
      const d = new Date(c.date);
      return !isNaN(d.getTime()) && d.getMonth() === month && d.getFullYear() === year;
    })
    .reduce((sum, c) => sum + (c.amount || 0), 0);

  const openIncidents = incidents.filter(
    (i) => i.status === "Pending" || i.status === "In Progress"
  ).length;

  const collectionRate =
    expectedAmount > 0 ? Math.round((collectedAmount / expectedAmount) * 100) : 100;

  return {
    month,
    year,
    periodLabel,
    expectedAmount,
    collectedAmount,
    collectionRate,
    paidCount,
    toPayCount,
    lateCount,
    toPayAmount,
    lateAmount,
    openIncidents,
    actionUnits: actionUnits.slice(0, actionLimit),
    residencesHealth,
    expiringContracts: expiringContracts.slice(0, 8),
    monthExpenses,
  };
}

/**
 * Gestion paiement filters follow the **selected** period status only.
 * "En retard" / "À payer" are evaluated for that month (main app focus when set to current month).
 * Past unpaid months are still "unpaid" for the selected past period (shown as too_late in UI),
 * and map to filter "late" only when that period's due date has passed (status === late).
 */
export function matchesPaymentStatusFilter(
  apartment: Apartment,
  payments: Payment[],
  targetMonth: number,
  targetYear: number,
  mode: PaymentFilterMode,
  filter: PaymentStatusFilter | undefined
): boolean {
  if (!filter || filter === "all") return true;
  const aptMode = paymentModeForApartment(apartment);
  if (mode !== "all" && aptMode !== mode) return false;
  const status = getUnpaidStatusForPeriod(
    apartment,
    payments,
    targetMonth,
    targetYear,
    aptMode
  );
  return status === filter;
}

export function isPaidThisMonth(
  apartmentId: string,
  payments: Payment[],
  month: number,
  year: number
): boolean {
  return hasPaidForPeriod(apartmentId, payments, month, year, "monthly");
}
