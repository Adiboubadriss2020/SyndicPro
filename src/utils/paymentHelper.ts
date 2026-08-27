import { Apartment, Payment } from "../types";

export const FRENCH_MONTHS = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
];

/** Primary statuses for a single calendar period (month or year). */
export type UnpaidStatus = "paid" | "to_pay" | "late";

/** Frequency filter used by Gestion de paiement (Tous = monthly + yearly). */
export type PaymentFilterMode = "monthly" | "yearly" | "all";

export function foldText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function normalizePaymentFrequency(value: unknown): "Monthly" | "Yearly" {
  const raw = foldText(String(value || ""));
  if (
    raw.includes("year") ||
    raw.includes("annuel") ||
    raw.includes("سنو") ||
    raw.includes("عام")
  ) {
    return "Yearly";
  }
  return "Monthly";
}

export function paymentModeForApartment(
  apartment: Pick<Apartment, "paymentFrequency">
): "monthly" | "yearly" {
  return normalizePaymentFrequency(apartment.paymentFrequency) === "Yearly"
    ? "yearly"
    : "monthly";
}

function parseFlexibleDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "object") {
    const anyVal = value as { toDate?: () => Date; seconds?: number };
    if (typeof anyVal.toDate === "function") {
      const d = anyVal.toDate();
      return d instanceof Date && !isNaN(d.getTime()) ? d : null;
    }
    if (typeof anyVal.seconds === "number") {
      const d = new Date(anyVal.seconds * 1000);
      return isNaN(d.getTime()) ? null : d;
    }
  }
  if (typeof value === "string") {
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function toIsoDateOnly(value: unknown): string | null {
  const d = parseFlexibleDate(value);
  if (!d) return null;
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const DEFAULT_CONTRACT_YEARS = 5;

/** +5 years from creation (or contract start / today). Used when end date is omitted. */
export function defaultContractEndDate(startIso?: string | null, createdAt?: string): string {
  const base =
    toIsoDateOnly(createdAt) ||
    toIsoDateOnly(startIso) ||
    toIsoDateOnly(new Date()) ||
    new Date().toISOString().split("T")[0];
  const d = parseFlexibleDate(base) || new Date();
  d.setFullYear(d.getFullYear() + DEFAULT_CONTRACT_YEARS);
  return toIsoDateOnly(d) || base;
}

export function resolveContractEndDate(
  apartment: Pick<Apartment, "contractEndDate" | "contractStartDate" | "createdAt">
): string {
  return toIsoDateOnly(apartment.contractEndDate) || defaultContractEndDate(apartment.contractStartDate, apartment.createdAt);
}

export function withDefaultContractDates<T extends Pick<Apartment, "contractStartDate" | "contractEndDate" | "createdAt">>(
  apt: T
): T {
  const start =
    toIsoDateOnly(apt.contractStartDate) ||
    toIsoDateOnly(apt.createdAt) ||
    toIsoDateOnly(new Date()) ||
    new Date().toISOString().split("T")[0];
  const end = toIsoDateOnly(apt.contractEndDate) || defaultContractEndDate(start, apt.createdAt);
  return { ...apt, contractStartDate: start, contractEndDate: end };
}

export function resolveFormContractDates(
  start?: string,
  end?: string,
  createdAt?: string
): { contractStartDate: string; contractEndDate: string } {
  return withDefaultContractDates({
    contractStartDate: start,
    contractEndDate: end,
    createdAt,
  });
}

/**
 * Unit card focus: always driven by the **current** calendar month/year first.
 * - late: current period due date (contract day) has passed and still unpaid
 * - to_pay: current period due not yet passed
 * - too_late: older periods still unpaid (not the main "en retard" signal)
 * - paid / ok: no action on current focus
 */
export type UnitFocusStatus = "paid" | "to_pay" | "late" | "too_late" | "ok";

function getAnchorDate(apartment: Apartment): Date | null {
  return parseFlexibleDate(apartment.contractStartDate) || parseFlexibleDate(apartment.createdAt);
}

function periodKey(year: number, month: number): number {
  return year * 12 + month;
}

export function isCalendarPeriodBefore(
  month: number,
  year: number,
  refMonth: number,
  refYear: number
): boolean {
  return periodKey(year, month) < periodKey(refYear, refMonth);
}

export function isCurrentCalendarMonth(month: number, year: number, now = new Date()): boolean {
  return month === now.getMonth() && year === now.getFullYear();
}

/** Due date from contract / creation day (same logic as expected payment generation). */
export function getDueDateForPeriod(
  apartment: Apartment,
  targetMonth: number,
  targetYear: number,
  mode: "monthly" | "yearly" = "monthly"
): Date | null {
  const anchor = getAnchorDate(apartment);
  const paymentDay = anchor?.getDate() ?? 1;

  if (mode === "yearly") {
    const paymentMonth = anchor?.getMonth() ?? 0;
    const lastDay = new Date(targetYear, paymentMonth + 1, 0).getDate();
    const actualDay = Math.min(paymentDay, lastDay);
    const dueDate = new Date(targetYear, paymentMonth, actualDay);
    dueDate.setHours(0, 0, 0, 0);
    return dueDate;
  }

  const lastDayOfMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const actualDay = Math.min(paymentDay, lastDayOfMonth);
  const dueDate = new Date(targetYear, targetMonth, actualDay);
  dueDate.setHours(0, 0, 0, 0);
  return dueDate;
}

export function isDueDatePassed(dueDate: Date, now = new Date()): boolean {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  return today > due;
}

export function isApartmentActiveForPeriod(
  apartment: Apartment,
  targetMonth: number,
  targetYear: number,
  mode: "monthly" | "yearly" = "monthly"
): boolean {
  const anchor = getAnchorDate(apartment);
  // Missing contract/creation date must not hide the payer from lists/filters.
  if (!anchor) return true;

  const contractStart = new Date(anchor);
  contractStart.setHours(0, 0, 0, 0);
  if (isNaN(contractStart.getTime())) return true;

  if (mode === "yearly") {
    const dueDate = getDueDateForPeriod(apartment, targetMonth, targetYear, "yearly");
    if (!dueDate || dueDate < contractStart) return false;
  } else {
    const periodEnd = new Date(targetYear, targetMonth + 1, 0);
    periodEnd.setHours(0, 0, 0, 0);
    if (periodEnd < contractStart) return false;
  }

  const contractEnd = parseFlexibleDate(resolveContractEndDate(apartment));
  if (contractEnd) {
    contractEnd.setHours(0, 0, 0, 0);
    const periodStart =
      mode === "yearly"
        ? getDueDateForPeriod(apartment, targetMonth, targetYear, "yearly")
        : new Date(targetYear, targetMonth, 1);
    if (periodStart && periodStart > contractEnd) return false;
  }

  return true;
}

/** Matches BuildingPaymentScreen paid-period logic. */
export function hasPaidForPeriod(
  apartmentId: string,
  payments: Payment[],
  targetMonth: number,
  targetYear: number,
  mode: "monthly" | "yearly" = "monthly"
): boolean {
  const targetYearStr = targetYear.toString();
  const targetMonthlyPeriod = foldText(`${FRENCH_MONTHS[targetMonth]} ${targetYearStr}`);

  return payments.some((p) => {
    if (p.apartmentId !== apartmentId || p.status !== "Paid") return false;
    const pPeriod = foldText(p.period || "");
    if (mode === "yearly") {
      if (pPeriod === targetYearStr) return true;
      if (pPeriod.includes("year") && pPeriod.includes(targetYearStr)) return true;
      return false;
    }
    return pPeriod === targetMonthlyPeriod;
  });
}

/**
 * Status for one period only.
 * Late = unpaid and calendar day is after the contract due day for that period.
 */
export function getUnpaidStatusForPeriod(
  apartment: Apartment,
  payments: Payment[],
  targetMonth: number,
  targetYear: number,
  mode: "monthly" | "yearly" = "monthly",
  now = new Date()
): UnpaidStatus | null {
  const expectedFrequency = mode === "monthly" ? "Monthly" : "Yearly";
  if (normalizePaymentFrequency(apartment.paymentFrequency) !== expectedFrequency) return null;
  if (!isApartmentActiveForPeriod(apartment, targetMonth, targetYear, mode)) return null;
  if (hasPaidForPeriod(apartment.id, payments, targetMonth, targetYear, mode)) return "paid";

  const dueDate = getDueDateForPeriod(apartment, targetMonth, targetYear, mode);
  if (!dueDate) return null;

  return isDueDatePassed(dueDate, now) ? "late" : "to_pay";
}

/**
 * Main app condition: current calendar month (monthly units) or current year (yearly units).
 */
export function getCurrentPeriodStatus(
  apartment: Apartment,
  payments: Payment[],
  now = new Date()
): UnpaidStatus | null {
  const month = now.getMonth();
  const year = now.getFullYear();
  return getUnpaidStatusForPeriod(
    apartment,
    payments,
    month,
    year,
    paymentModeForApartment(apartment),
    now
  );
}

/**
 * True if any period strictly before the current calendar month (or year for yearly)
 * is still unpaid. Those periods are "too late" - not the main red "en retard".
 */
export function hasPastArrears(
  apartment: Apartment,
  payments: Payment[],
  now = new Date()
): boolean {
  const curMonth = now.getMonth();
  const curYear = now.getFullYear();

  if (paymentModeForApartment(apartment) === "monthly") {
    const anchor = getAnchorDate(apartment);
    if (!anchor) return false;

    let y = anchor.getFullYear();
    let m = anchor.getMonth();
    const startKey = periodKey(y, m);
    const endKey = periodKey(curYear, curMonth); // exclusive: only months before current

    for (let key = startKey; key < endKey; key++) {
      const month = key % 12;
      const year = Math.floor(key / 12);
      const status = getUnpaidStatusForPeriod(apartment, payments, month, year, "monthly", now);
      if (status === "to_pay" || status === "late") return true;
    }
    return false;
  }

  if (paymentModeForApartment(apartment) === "yearly") {
    const anchor = getAnchorDate(apartment);
    if (!anchor) return false;
    const startYear = anchor.getFullYear();
    for (let year = startYear; year < curYear; year++) {
      const status = getUnpaidStatusForPeriod(apartment, payments, 0, year, "yearly", now);
      if (status === "to_pay" || status === "late") return true;
    }
    return false;
  }

  return false;
}

/**
 * Display priority for unit lists / gestion:
 * 1) current period late (red)  2) past arrears too_late (black)  3) current to_pay  4) paid / ok
 */
export function getUnitFocusStatus(
  apartment: Apartment,
  payments: Payment[],
  now = new Date()
): UnitFocusStatus {
  const current = getCurrentPeriodStatus(apartment, payments, now);
  if (current === "late") return "late";
  if (hasPastArrears(apartment, payments, now)) return "too_late";
  if (current === "to_pay") return "to_pay";
  if (current === "paid") return "paid";
  return "ok";
}

/**
 * Status of a period for UI coloring when the user selected a month/year in Gestion.
 * Current month → late/to_pay as usual.
 * Past period unpaid → too_late (black). Future period unpaid → to_pay.
 */
export function getPeriodFocusStatus(
  apartment: Apartment,
  payments: Payment[],
  targetMonth: number,
  targetYear: number,
  mode: "monthly" | "yearly" = "monthly",
  now = new Date()
): UnitFocusStatus | null {
  const status = getUnpaidStatusForPeriod(apartment, payments, targetMonth, targetYear, mode, now);
  if (!status) return null;
  if (status === "paid") return "paid";

  if (mode === "monthly") {
    if (isCurrentCalendarMonth(targetMonth, targetYear, now)) {
      return status; // to_pay | late
    }
    if (isCalendarPeriodBefore(targetMonth, targetYear, now.getMonth(), now.getFullYear())) {
      return "too_late";
    }
    return "to_pay";
  }

  // yearly: current year uses real late/to_pay; prior years unpaid = too_late
  if (targetYear < now.getFullYear()) return "too_late";
  if (targetYear > now.getFullYear()) return "to_pay";
  return status;
}

export function countUnpaidUnitsForCurrentMonthByStatus(
  apartments: Apartment[],
  payments: Payment[],
  now = new Date()
): { toPay: number; late: number } {
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  let toPay = 0;
  let late = 0;

  for (const apt of apartments) {
    const status = getUnpaidStatusForPeriod(apt, payments, currentMonth, currentYear, "monthly", now);
    if (status === "to_pay") toPay++;
    else if (status === "late") late++;
  }

  return { toPay, late };
}

/** @deprecated Use countUnpaidUnitsForCurrentMonthByStatus instead. */
export function countUnpaidUnitsForCurrentMonth(
  apartments: Apartment[],
  payments: Payment[]
): number {
  const { toPay, late } = countUnpaidUnitsForCurrentMonthByStatus(apartments, payments);
  return toPay + late;
}

/**
 * Individual payment row: overdue in current calendar month → late;
 * overdue in a past month → too_late (black).
 * Used by detail screens and re-exported as isPaymentLate for "current late only".
 */
export function isPaymentPastDue(payment: Payment, now = new Date()): boolean {
  if (payment.status === "Paid") return false;
  if (payment.status !== "Expected" && payment.status !== "Unpaid" && payment.status !== "Late") {
    return false;
  }

  const paymentDate = new Date(payment.date);
  if (isNaN(paymentDate.getTime())) return false;
  paymentDate.setHours(0, 0, 0, 0);
  return isDueDatePassed(paymentDate, now);
}

/** Current calendar month overdue installment (main "en retard"). */
export function isPaymentLateCurrentMonth(payment: Payment, now = new Date()): boolean {
  if (!isPaymentPastDue(payment, now)) return false;
  const paymentDate = new Date(payment.date);
  return (
    paymentDate.getMonth() === now.getMonth() && paymentDate.getFullYear() === now.getFullYear()
  );
}

/** Past calendar months still unpaid and past due ("trop tard"). */
export function isPaymentTooLate(payment: Payment, now = new Date()): boolean {
  if (!isPaymentPastDue(payment, now)) return false;
  const paymentDate = new Date(payment.date);
  return isCalendarPeriodBefore(
    paymentDate.getMonth(),
    paymentDate.getFullYear(),
    now.getMonth(),
    now.getFullYear()
  );
}

export function getPaymentOverdueKind(
  payment: Payment,
  now = new Date()
): "none" | "late" | "too_late" {
  if (isPaymentLateCurrentMonth(payment, now)) return "late";
  if (isPaymentTooLate(payment, now)) return "too_late";
  return "none";
}
