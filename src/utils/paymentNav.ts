import { PaymentFilterMode } from "./paymentHelper";

export type BuildingPaymentParams = {
  paymentStatusFilter: "late" | "to_pay" | "all";
  filterLateOnly?: boolean;
  buildingId: string | null;
  residenceId: string | null;
  apartmentId: string | null;
  filterMode: PaymentFilterMode;
  selectedMonth: number;
  selectedYear: number;
  resetFilters: boolean;
  navStamp: number;
};

/**
 * Always send a full params object so leftover residence/building/frequency
 * filters from a previous visit cannot hide payers.
 */
export function paymentManagementParams(
  overrides: Partial<BuildingPaymentParams> = {}
): BuildingPaymentParams {
  const now = new Date();
  return {
    paymentStatusFilter: "all",
    buildingId: null,
    residenceId: null,
    apartmentId: null,
    filterMode: "all",
    selectedMonth: now.getMonth(),
    selectedYear: now.getFullYear(),
    resetFilters: true,
    navStamp: Date.now(),
    ...overrides,
  };
}
