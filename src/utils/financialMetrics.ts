import {
  Apartment,
  Building,
  Charge,
  Payment,
  Residence,
} from "../types";
import {
  FRENCH_MONTHS,
  getDueDateForPeriod,
  getUnpaidStatusForPeriod,
  paymentModeForApartment,
  UnpaidStatus,
} from "./paymentHelper";

export type FinancialPeriodMode = "month" | "year";

export type AgingBucketKey = "0_30" | "31_60" | "60_plus";

export interface PeriodUnpaidItem {
  apartmentId: string;
  unitNumber: string;
  unitType?: string;
  tenantName?: string;
  buildingId: string;
  buildingName: string;
  residenceId: string;
  residenceName: string;
  amount: number;
  status: "to_pay" | "late";
  daysLate: number;
  dueDate: string;
  periodLabel: string;
  mode: "monthly" | "yearly";
  periodMonth: number;
  periodYear: number;
}

export interface AgingBucket {
  key: AgingBucketKey;
  amount: number;
  count: number;
}

export interface ExpenseCategorySlice {
  name: string;
  value: number;
}

export interface MonthlyCashPoint {
  month: number;
  collected: number;
  expenses: number;
}

export interface PeriodCashAnalysis {
  mode: FinancialPeriodMode;
  month: number;
  year: number;
  periodLabel: string;
  collected: number;
  outstanding: number;
  lateAmount: number;
  toPayAmount: number;
  expenses: number;
  net: number;
  expected: number;
  unpaidItems: PeriodUnpaidItem[];
  aging: AgingBucket[];
  expenseByCategory: ExpenseCategorySlice[];
  monthlyComparison: MonthlyCashPoint[];
}

export interface FinancialScope {
  residenceId?: string | null;
  buildingId?: string | null;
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

function daysPastDue(dueDate: Date | null, now: Date): number {
  if (!dueDate) return 0;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const diff = Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

function periodLabelFor(month: number, year: number, mode: "monthly" | "yearly"): string {
  if (mode === "yearly") return String(year);
  return `${FRENCH_MONTHS[month]} ${year}`;
}

function emptyAging(): AgingBucket[] {
  return [
    { key: "0_30", amount: 0, count: 0 },
    { key: "31_60", amount: 0, count: 0 },
    { key: "60_plus", amount: 0, count: 0 },
  ];
}

function bumpAging(aging: AgingBucket[], daysLate: number, amount: number) {
  const bucket =
    daysLate <= 30 ? aging[0] : daysLate <= 60 ? aging[1] : aging[2];
  bucket.amount += amount;
  bucket.count += 1;
}

export function filterApartmentsByScope(
  apartments: Apartment[],
  buildings: Building[],
  scope: FinancialScope
): Apartment[] {
  if (scope.buildingId) {
    return apartments.filter((a) => a.buildingId === scope.buildingId);
  }
  if (scope.residenceId) {
    const bldIds = new Set(
      buildings.filter((b) => b.residenceId === scope.residenceId).map((b) => b.id)
    );
    return apartments.filter((a) => bldIds.has(a.buildingId));
  }
  return apartments;
}

export function filterChargesByScope(
  charges: Charge[],
  buildings: Building[],
  scope: FinancialScope
): Charge[] {
  if (!scope.residenceId && !scope.buildingId) return charges;

  if (scope.buildingId) {
    const bld = buildings.find((b) => b.id === scope.buildingId);
    return charges.filter((c) => {
      if (c.targetId === scope.buildingId) return true;
      if (bld && c.targetType === "residence" && c.targetId === bld.residenceId) return true;
      return false;
    });
  }

  const bldIds = new Set(
    buildings.filter((b) => b.residenceId === scope.residenceId).map((b) => b.id)
  );
  return charges.filter((c) => {
    if (c.targetId === scope.residenceId) return true;
    if (bldIds.has(c.targetId)) return true;
    return false;
  });
}

function chargeInMonth(c: Charge, month: number, year: number): boolean {
  const d = new Date(c.date);
  return !isNaN(d.getTime()) && d.getMonth() === month && d.getFullYear() === year;
}

function chargeInYear(c: Charge, year: number): boolean {
  const d = new Date(c.date);
  return !isNaN(d.getTime()) && d.getFullYear() === year;
}

/**
 * Month-mode unit contribution - mirrors dashboard cockpit rules for the selected month:
 * Monthly: that calendar month. Yearly: paid/to_pay only in due month; late always until paid.
 */
function collectForApartmentMonth(
  apt: Apartment,
  payments: Payment[],
  month: number,
  year: number,
  includeRent: boolean,
  now: Date
): {
  expected: number;
  collected: number;
  outstanding: number;
  lateAmount: number;
  toPayAmount: number;
  unpaid: PeriodUnpaidItem | null;
} | null {
  const mode = paymentModeForApartment(apt);
  const status = getUnpaidStatusForPeriod(apt, payments, month, year, mode, now);
  if (!status) return null;

  const dueDate = getDueDateForPeriod(apt, month, year, mode);
  if (!dueDate) return null;

  if (mode === "yearly") {
    if (status === "paid" || status === "to_pay") {
      if (dueDate.getMonth() !== month || dueDate.getFullYear() !== year) return null;
    }
    // status === late → include in selected month (ongoing overdue yearly fee)
  }

  const amount = feeForUnit(apt, mode, includeRent);
  const daysLate = status === "late" ? daysPastDue(dueDate, now) : 0;

  let unpaid: PeriodUnpaidItem | null = null;
  if (status === "to_pay" || status === "late") {
    unpaid = {
      apartmentId: apt.id,
      unitNumber: apt.unitNumber,
      unitType: apt.unitType,
      tenantName: apt.tenantName,
      buildingId: "",
      buildingName: "",
      residenceId: "",
      residenceName: "",
      amount,
      status,
      daysLate,
      dueDate: formatDateISO(dueDate),
      periodLabel: periodLabelFor(month, year, mode),
      mode,
      periodMonth: mode === "yearly" ? dueDate.getMonth() : month,
      periodYear: year,
    };
  }

  return {
    expected: amount,
    collected: status === "paid" ? amount : 0,
    outstanding: status !== "paid" ? amount : 0,
    lateAmount: status === "late" ? amount : 0,
    toPayAmount: status === "to_pay" ? amount : 0,
    unpaid,
  };
}

function collectForApartmentYear(
  apt: Apartment,
  payments: Payment[],
  year: number,
  includeRent: boolean,
  now: Date
): {
  expected: number;
  collected: number;
  outstanding: number;
  lateAmount: number;
  toPayAmount: number;
  unpaidItems: PeriodUnpaidItem[];
} {
  let expected = 0;
  let collected = 0;
  let outstanding = 0;
  let lateAmount = 0;
  let toPayAmount = 0;
  const unpaidItems: PeriodUnpaidItem[] = [];

  if (paymentModeForApartment(apt) === "yearly") {
    const status = getUnpaidStatusForPeriod(apt, payments, 0, year, "yearly", now);
    if (!status) {
      return { expected, collected, outstanding, lateAmount, toPayAmount, unpaidItems };
    }
    const amount = feeForUnit(apt, "yearly", includeRent);
    expected += amount;
    if (status === "paid") {
      collected += amount;
    } else {
      outstanding += amount;
      if (status === "late") lateAmount += amount;
      if (status === "to_pay") toPayAmount += amount;
      const dueDate = getDueDateForPeriod(apt, 0, year, "yearly");
      unpaidItems.push({
        apartmentId: apt.id,
        unitNumber: apt.unitNumber,
        unitType: apt.unitType,
        tenantName: apt.tenantName,
        buildingId: "",
        buildingName: "",
        residenceId: "",
        residenceName: "",
        amount,
        status,
        daysLate: status === "late" ? daysPastDue(dueDate, now) : 0,
        dueDate: dueDate ? formatDateISO(dueDate) : "",
        periodLabel: periodLabelFor(0, year, "yearly"),
        mode: "yearly",
        periodMonth: dueDate?.getMonth() ?? 0,
        periodYear: year,
      });
    }
    return { expected, collected, outstanding, lateAmount, toPayAmount, unpaidItems };
  }

  if (paymentModeForApartment(apt) !== "monthly") {
    return { expected, collected, outstanding, lateAmount, toPayAmount, unpaidItems };
  }

  for (let month = 0; month < 12; month++) {
    const status = getUnpaidStatusForPeriod(apt, payments, month, year, "monthly", now);
    if (!status) continue;
    const amount = feeForUnit(apt, "monthly", includeRent);
    expected += amount;
    if (status === "paid") {
      collected += amount;
      continue;
    }
    outstanding += amount;
    if (status === "late") lateAmount += amount;
    if (status === "to_pay") toPayAmount += amount;
    const dueDate = getDueDateForPeriod(apt, month, year, "monthly");
    unpaidItems.push({
      apartmentId: apt.id,
      unitNumber: apt.unitNumber,
      unitType: apt.unitType,
      tenantName: apt.tenantName,
      buildingId: "",
      buildingName: "",
      residenceId: "",
      residenceName: "",
      amount,
      status,
      daysLate: status === "late" ? daysPastDue(dueDate, now) : 0,
      dueDate: dueDate ? formatDateISO(dueDate) : "",
      periodLabel: periodLabelFor(month, year, "monthly"),
      mode: "monthly",
      periodMonth: month,
      periodYear: year,
    });
  }

  return { expected, collected, outstanding, lateAmount, toPayAmount, unpaidItems };
}

function monthCollectedForApt(
  apt: Apartment,
  payments: Payment[],
  month: number,
  year: number,
  includeRent: boolean,
  now: Date
): number {
  const freq = apt.paymentFrequency;
  if (freq === "Monthly") {
    const status = getUnpaidStatusForPeriod(apt, payments, month, year, "monthly", now);
    if (status === "paid") return feeForUnit(apt, "monthly", includeRent);
    return 0;
  }
  if (freq === "Yearly") {
    const due = getDueDateForPeriod(apt, month, year, "yearly");
    if (!due || due.getMonth() !== month || due.getFullYear() !== year) return 0;
    const status = getUnpaidStatusForPeriod(apt, payments, month, year, "yearly", now);
    if (status === "paid") return feeForUnit(apt, "yearly", includeRent);
  }
  return 0;
}

/**
 * Period cash analysis for Financial screen (not a Dashboard cockpit clone).
 * Month mode → one calendar month. Year mode → full calendar year.
 * Site scope filters apartments + charges.
 */
export function buildPeriodCashAnalysis(params: {
  residences: Residence[];
  buildings: Building[];
  apartments: Apartment[];
  payments: Payment[];
  charges: Charge[];
  includeRent: boolean;
  mode: FinancialPeriodMode;
  month: number;
  year: number;
  scope?: FinancialScope;
  now?: Date;
  unpaidLimit?: number;
}): PeriodCashAnalysis {
  const {
    residences,
    buildings,
    payments,
    includeRent,
    mode,
    month,
    year,
    scope = {},
    now = new Date(),
    unpaidLimit = 80,
  } = params;

  const buildingMap = new Map(buildings.map((b) => [b.id, b]));
  const residenceMap = new Map(residences.map((r) => [r.id, r]));
  const scopedApts = filterApartmentsByScope(params.apartments, buildings, scope);
  const scopedCharges = filterChargesByScope(params.charges, buildings, scope);

  let expected = 0;
  let collected = 0;
  let outstanding = 0;
  let lateAmount = 0;
  let toPayAmount = 0;
  const unpaidItems: PeriodUnpaidItem[] = [];
  const aging = emptyAging();

  const enrichUnpaid = (item: PeriodUnpaidItem, apt: Apartment) => {
    const building = buildingMap.get(apt.buildingId);
    const residenceId = building?.residenceId || "_unknown";
    const residence = residenceMap.get(residenceId);
    item.buildingId = apt.buildingId;
    item.buildingName = building?.name || "-";
    item.residenceId = residenceId;
    item.residenceName = residence?.name || "-";
    return item;
  };

  for (const apt of scopedApts) {
    if (mode === "month") {
      const row = collectForApartmentMonth(apt, payments, month, year, includeRent, now);
      if (!row) continue;
      expected += row.expected;
      collected += row.collected;
      outstanding += row.outstanding;
      lateAmount += row.lateAmount;
      toPayAmount += row.toPayAmount;
      if (row.unpaid) {
        const item = enrichUnpaid(row.unpaid, apt);
        unpaidItems.push(item);
        if (item.status === "late" && item.daysLate > 0) {
          bumpAging(aging, item.daysLate, item.amount);
        }
      }
    } else {
      const row = collectForApartmentYear(apt, payments, year, includeRent, now);
      expected += row.expected;
      collected += row.collected;
      outstanding += row.outstanding;
      lateAmount += row.lateAmount;
      toPayAmount += row.toPayAmount;
      for (const u of row.unpaidItems) {
        const item = enrichUnpaid(u, apt);
        unpaidItems.push(item);
        if (item.status === "late" && item.daysLate > 0) {
          bumpAging(aging, item.daysLate, item.amount);
        }
      }
    }
  }

  unpaidItems.sort((a, b) => {
    if (a.status !== b.status) return a.status === "late" ? -1 : 1;
    if (a.daysLate !== b.daysLate) return b.daysLate - a.daysLate;
    return b.amount - a.amount;
  });

  const expenses =
    mode === "month"
      ? scopedCharges.filter((c) => chargeInMonth(c, month, year)).reduce((s, c) => s + (c.amount || 0), 0)
      : scopedCharges.filter((c) => chargeInYear(c, year)).reduce((s, c) => s + (c.amount || 0), 0);

  const categoryMap = new Map<string, number>();
  const expenseCharges =
    mode === "month"
      ? scopedCharges.filter((c) => chargeInMonth(c, month, year))
      : scopedCharges.filter((c) => chargeInYear(c, year));
  for (const c of expenseCharges) {
    const cat = (c.category || "").trim() || "-";
    categoryMap.set(cat, (categoryMap.get(cat) || 0) + (c.amount || 0));
  }
  const expenseByCategory: ExpenseCategorySlice[] = Array.from(categoryMap.entries())
    .map(([name, value]) => ({ name, value }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value);

  const chartYear = year;
  const monthlyComparison: MonthlyCashPoint[] = [];
  for (let m = 0; m < 12; m++) {
    let mCollected = 0;
    for (const apt of scopedApts) {
      mCollected += monthCollectedForApt(apt, payments, m, chartYear, includeRent, now);
    }
    const mExpenses = scopedCharges
      .filter((c) => chargeInMonth(c, m, chartYear))
      .reduce((s, c) => s + (c.amount || 0), 0);
    monthlyComparison.push({ month: m, collected: mCollected, expenses: mExpenses });
  }

  const periodLabel =
    mode === "year"
      ? String(year)
      : `${FRENCH_MONTHS[month]} ${year}`;

  return {
    mode,
    month,
    year,
    periodLabel,
    collected,
    outstanding,
    lateAmount,
    toPayAmount,
    expenses,
    net: collected - expenses,
    expected,
    unpaidItems: unpaidItems.slice(0, unpaidLimit),
    aging,
    expenseByCategory,
    monthlyComparison,
  };
}

/** Status label helper - keep UI-facing copy in i18n. */
export function unpaidStatusKey(status: UnpaidStatus | "to_pay" | "late"): string {
  if (status === "paid") return "financial.paid";
  if (status === "to_pay") return "apartments.toPay";
  return "financial.late";
}
