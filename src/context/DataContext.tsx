import React, { createContext, useContext, useState, useMemo } from "react";
import {
  Residence,
  Building,
  Apartment,
  Payment,
  Service,
  Charge,
  Incident,
  FinancialSummary,
} from "../types";

export interface FinancialGoal {
  amount: number;
  period: 'monthly' | 'yearly';
  type: 'revenue' | 'profit';
}
import i18n from "../i18n";

import {
  Residences as InitialResidences,
  Buildings as InitialBuildings,
  Apartments as InitialApartments,
  Payments as InitialPayments,
  Services as InitialServices,
  Charges as InitialCharges,
  Incidents as InitialIncidents,
} from "../data/MockData";

// Helper function to generate expected payments
const generateExpectedPayments = (apartment: Apartment): Payment[] => {
  const payments: Payment[] = [];
  const currentDate = new Date();

  // If no contract dates, we can't safely generate expected payments
  if (!apartment.contractStartDate) return [];

  const contractStart = new Date(apartment.contractStartDate);
  const contractEnd = apartment.contractEndDate ? new Date(apartment.contractEndDate) : null;

  if (isNaN(contractStart.getTime())) return [];

  const paymentDay = contractStart.getDate();

  const months = [
    "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
    "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
  ];

  // Always start from contract start date
  const startMonth = contractStart.getMonth();
  const startYear = contractStart.getFullYear();

  // Calculate how many months ahead to generate (up to 6 months in the future from today)
  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();
  const maxFutureMonths = (currentYear - startYear) * 12 + (currentMonth - startMonth) + 6;

  for (let i = 0; i <= maxFutureMonths; i++) {
    const targetDate = new Date(startYear, startMonth + i, 1);
    const year = targetDate.getFullYear();
    const monthIndex = targetDate.getMonth();

    // Handle end-of-month dates (e.g. 31st)
    const lastDayOfMonth = new Date(year, monthIndex + 1, 0).getDate();
    const actualDay = Math.min(paymentDay, lastDayOfMonth);

    const paymentDateStr = `${year}-${(monthIndex + 1).toString().padStart(2, "0")}-${actualDay.toString().padStart(2, "0")}`;
    const paymentDateObj = new Date(paymentDateStr);

    // Filter: Is this payment date within contract?
    if (paymentDateObj < contractStart) continue;
    if (contractEnd && paymentDateObj > contractEnd) break;

    // Stop if we've gone more than 6 months into the future
    const monthsDiff = (year - currentYear) * 12 + (monthIndex - currentMonth);
    if (monthsDiff > 6) break;

    if (apartment.paymentFrequency === "Monthly") {
      payments.push({
        id: `expected-${apartment.id}-${year}-${monthIndex}`,
        apartmentId: apartment.id,
        amount: apartment.monthlyFee,
        period: `${months[monthIndex]} ${year}`,
        date: paymentDateStr,
        status: "Expected",
        type: "Monthly",
      });
    } else if (apartment.paymentFrequency === "Yearly" && i === 0) {
      // For Yearly, we check if the current year (start of contract year) is valid
      // Usually yearly is paid at the start of contract year
      payments.push({
        id: `expected-${apartment.id}-${year}`,
        apartmentId: apartment.id,
        amount: apartment.yearlyFee,
        period: year.toString(),
        date: paymentDateStr,
        status: "Expected",
        type: "Yearly",
      });
    }
  }

  return payments;
};

// Helper to check if a date is within apartment's contract period
export const isDateWithinContract = (dateStr: string, apartment: Apartment): boolean => {
  if (!apartment.contractStartDate) return false;
  const date = new Date(dateStr);
  const start = new Date(apartment.contractStartDate);
  const end = apartment.contractEndDate ? new Date(apartment.contractEndDate) : null;

  if (isNaN(date.getTime()) || isNaN(start.getTime())) return false;

  if (date < start) return false;
  if (end && date > end) return false;

  return true;
};

// Helper function to check if payment is late (Exported for UI consistency)
export const isPaymentLate = (payment: Payment): boolean => {
  if (payment.status !== "Expected" && payment.status !== "Unpaid" && payment.status !== "Late") return false;

  const paymentDate = new Date(payment.date);
  const currentDate = new Date();

  // Reset time part for accurate day comparison
  paymentDate.setHours(0, 0, 0, 0);
  currentDate.setHours(0, 0, 0, 0);

  const diffTime = currentDate.getTime() - paymentDate.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  return diffDays >= 3;
};

interface DataContextType {
  residences: Residence[];
  buildings: Building[];
  apartments: Apartment[];
  payments: Payment[];
  services: Service[];
  charges: Charge[];
  incidents: Incident[];
  financials: FinancialSummary;

  // CRUD Operations
  addResidence: (res: Residence) => void;
  updateResidence: (res: Residence) => void;
  deleteResidence: (id: string) => void;
  bulkAddResidences: (resList: Residence[]) => void;

  addBuilding: (bld: Building) => void;
  updateBuilding: (bld: Building) => void;
  deleteBuilding: (id: string) => void;
  bulkAddBuildings: (bldList: Building[]) => void;

  addApartment: (apt: Apartment) => void;
  updateApartment: (apt: Apartment) => void;
  deleteApartment: (id: string) => void;
  bulkAddApartments: (aptList: Apartment[]) => void;

  addPayment: (p: Payment) => void;
  updatePayment: (p: Payment) => void;
  deletePayment: (id: string) => void;
  markPaymentReceived: (id: string, receivedDate?: string) => void;
  revertPayment: (id: string) => void;
  bulkMarkPayments: (
    apartmentId: string,
    count: number,
    receivedDate?: string,
  ) => void;
  generateExpectedPaymentsForApartment: (apartment: Apartment) => void;
  bulkMarkPaymentsByScope: (
    scope: 'all' | 'residence' | 'building',
    id?: string,
    monthYear?: string
  ) => void;

  addCharge: (c: Charge) => void;
  updateCharge: (c: Charge) => void;
  deleteCharge: (id: string) => void;

  addIncident: (i: Incident) => void;
  updateIncident: (i: Incident) => void;
  deleteIncident: (id: string) => void;

  updateService: (s: Service) => void;
  deleteService: (id: string) => void;

  // Goal Operations
  goal: FinancialGoal;
  updateGoal: (g: FinancialGoal) => void;

  // Global Settings
  includeRent: boolean;
  setIncludeRent: (include: boolean) => void;

  // Notification State
  lastNotificationSeenAt: string;
  markNotificationsAsSeen: () => void;
  // Language
  language: string;
  setAppLanguage: (lang: string) => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [residences, setResidences] = useState<Residence[]>(InitialResidences);
  const [buildings, setBuildings] = useState<Building[]>(InitialBuildings);
  const [apartments, setApartments] = useState<Apartment[]>(InitialApartments);
  const [payments, setPayments] = useState<Payment[]>(() => {
    // 1. Filter initial payments from MockData (ONLY if they are within contract)
    const validInitialPayments = InitialPayments.filter(p => {
      const apt = InitialApartments.find(a => a.id === p.apartmentId);
      if (!apt) return false;
      return isDateWithinContract(p.date, apt);
    });

    // 2. Generate expected payments for all apartments on init (respecting contract periods)
    const generatedPayments: Payment[] = [];
    InitialApartments.forEach((apartment) => {
      generatedPayments.push(...generateExpectedPayments(apartment));
    });

    // 3. Filter out generated payments that already exist in validInitialPayments
    const newPayments = generatedPayments.filter((generated) => {
      const genDate = new Date(generated.date);
      const genYear = genDate.getFullYear();
      const genMonth = genDate.getMonth();

      return !validInitialPayments.some((existing) => {
        if (existing.apartmentId !== generated.apartmentId) return false;
        if (existing.type !== generated.type) return false;

        const exDate = new Date(existing.date);
        if (generated.type === "Monthly") {
          return (
            exDate.getFullYear() === genYear && exDate.getMonth() === genMonth
          );
        } else {
          // Yearly
          return exDate.getFullYear() === genYear;
        }
      });
    });

    const allPayments = [...validInitialPayments, ...newPayments].map(p => {
      // Auto-update status if late (dynamic check)
      if (p.status === 'Expected' && isPaymentLate(p)) {
        return { ...p, status: 'Late' as 'Late' };
      }
      return p;
    });

    return allPayments;
  });
  const [services, setServices] = useState<Service[]>(InitialServices);
  const [charges, setCharges] = useState<Charge[]>(InitialCharges);
  const [incidents, setIncidents] = useState<Incident[]>(InitialIncidents);
  const [goal, setGoal] = useState<FinancialGoal>({
    amount: 0,
    period: 'monthly',
    type: 'revenue'
  });
  const [includeRent, setIncludeRent] = useState(true);
  const [lastNotificationSeenAt, setLastNotificationSeenAt] = useState<string>(new Date().toISOString());
  const [language, setLanguage] = useState(i18n.locale);

  const markNotificationsAsSeen = () => {
    setLastNotificationSeenAt(new Date().toISOString());
  };

  // CRUD Implementations
  const addResidence = (res: Residence) =>
    setResidences((prev) => [...prev, res]);
  const updateResidence = (res: Residence) =>
    setResidences((prev) => prev.map((r) => (r.id === res.id ? res : r)));
  const deleteResidence = (id: string) => {
    setResidences((prev) => prev.filter((r) => r.id !== id));
    setBuildings((prev) => prev.filter((b) => b.residenceId !== id));
  };
  const bulkAddResidences = (resList: Residence[]) =>
    setResidences((prev) => [...prev, ...resList]);

  const addBuilding = (bld: Building) => setBuildings((prev) => [...prev, bld]);
  const updateBuilding = (bld: Building) =>
    setBuildings((prev) => prev.map((b) => (b.id === bld.id ? bld : b)));
  const deleteBuilding = (id: string) => {
    setBuildings((prev) => prev.filter((b) => b.id !== id));
    setApartments((prev) => prev.filter((a) => a.buildingId !== id));
  };
  const bulkAddBuildings = (bldList: Building[]) =>
    setBuildings((prev) => [...prev, ...bldList]);

  const addApartment = (apt: Apartment) => {
    setApartments((prev) => [...prev, apt]);
    // Generate expected payments for the new apartment
    const newPayments = generateExpectedPayments(apt);
    setPayments((prev) => [...prev, ...newPayments]);
  };
  const updateApartment = (apt: Apartment) => {
    const oldApartment = apartments.find(a => a.id === apt.id);
    const contractDatesChanged = oldApartment && (
      oldApartment.contractStartDate !== apt.contractStartDate ||
      oldApartment.contractEndDate !== apt.contractEndDate
    );

    setApartments((prev) => prev.map((a) => (a.id === apt.id ? apt : a)));

    // If contract dates changed, regenerate all expected payments
    if (contractDatesChanged) {
      setPayments((prev) => {
        // Remove all existing Expected/Late/Unpaid payments for this apartment
        const filteredPayments = prev.filter(p =>
          p.apartmentId !== apt.id || p.status === 'Paid'
        );
        // Generate new expected payments based on updated contract
        const newPayments = generateExpectedPayments(apt);
        return [...filteredPayments, ...newPayments];
      });
    } else {
      // Update all existing payments to reflect new fees (ensures breakdown works for history)
      setPayments((prev) => prev.map(p => {
        if (p.apartmentId === apt.id) {
          const newAmount = p.type === 'Yearly' ? Number(apt.yearlyFee) : Number(apt.monthlyFee);
          if (Number(p.amount) !== newAmount) {
            return { ...p, amount: newAmount };
          }
        }
        return p;
      }));
    }
  };
  const deleteApartment = (id: string) =>
    setApartments((prev) => prev.filter((a) => a.id !== id));
  const bulkAddApartments = (aptList: Apartment[]) =>
    setApartments((prev) => [...prev, ...aptList]);

  const addPayment = (p: Payment) => setPayments((prev) => [...prev, p]);
  const updatePayment = (p: Payment) =>
    setPayments((prev) => prev.map((pay) => (pay.id === p.id ? p : pay)));
  const deletePayment = (id: string) =>
    setPayments((prev) => prev.filter((p) => p.id !== id));

  const markPaymentReceived = (id: string, receivedDate?: string) => {
    const today = receivedDate || new Date().toISOString().split("T")[0];
    setPayments((prev) =>
      prev.map((pay) => {
        if (pay.id === id) {
          const apt = apartments.find(a => a.id === pay.apartmentId);
          if (apt) {
            const newAmount = pay.type === 'Yearly' ? Number(apt.yearlyFee) : Number(apt.monthlyFee);
            return { ...pay, status: "Paid", date: today, amount: newAmount, createdAt: new Date().toISOString() };
          }
          return { ...pay, status: "Paid", date: today, createdAt: new Date().toISOString() };
        }
        return pay;
      }),
    );
  };

  const revertPayment = (id: string) => {
    console.log(`Reverting payment: ${id}`);
    setPayments((prev) =>
      prev.map((pay) => {
        if (pay.id === id) {
          let originalDate = pay.date;

          // Try to restore from ID first (common for generated payments)
          if (id.startsWith('expected-')) {
            const parts = id.split('-');

            if (pay.type === 'Yearly') {
              // Format: expected-ID-YEAR. Last part is year.
              const year = parts[parts.length - 1];
              originalDate = `${year}-01-01`;
            } else {
              // Format: expected-ID-YEAR-MONTH. Last part is month, 2nd last is year.
              const monthIndex = parts[parts.length - 1];
              const year = parts[parts.length - 2];
              originalDate = `${year}-${(parseInt(monthIndex) + 1).toString().padStart(2, "0")}-01`;
            }
          }
          // Fallback: Parse from Period string (e.g., "Janvier 2026")
          else if (pay.period && pay.period.includes(" ")) {
            const [monthName, yearStr] = pay.period.split(" ");
            const months = [
              "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
              "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
            ];
            const monthIndex = months.indexOf(monthName);
            if (monthIndex !== -1 && yearStr) {
              originalDate = `${yearStr}-${(monthIndex + 1).toString().padStart(2, "0")}-01`;
            }
          }

          return { ...pay, status: "Expected", date: originalDate };
        }
        return pay;
      })
    );
  };

  const bulkMarkPayments = (
    apartmentId: string,
    count: number,
    receivedDate?: string,
  ) => {
    const today = receivedDate || new Date().toISOString().split("T")[0];
    setPayments((prev) => {
      const apartmentPayments = prev
        .filter(
          (p) =>
            p.apartmentId === apartmentId &&
            (p.status === "Expected" ||
              p.status === "Unpaid" ||
              p.status === "Late"),
        )
        .slice(0, count);

      return prev.map((pay) => {
        const matchingAptPayment = apartmentPayments.find((ap) => ap.id === pay.id);
        if (matchingAptPayment) {
          const apt = apartments.find(a => a.id === pay.apartmentId);
          if (apt) {
            const newAmount = pay.type === 'Yearly' ? Number(apt.yearlyFee) : Number(apt.monthlyFee);
            return { ...pay, status: "Paid", date: today, amount: newAmount };
          }
          return { ...pay, status: "Paid", date: today };
        }
        return pay;
      });
    });
  };

  const generateExpectedPaymentsForApartment = (apartment: Apartment) => {
    const expectedPayments = generateExpectedPayments(apartment).map(p => ({
      ...p,
      createdAt: new Date().toISOString()
    }));
    setPayments((prev) => [...prev, ...expectedPayments]);
  };

  const bulkMarkPaymentsByScope = (
    scope: 'all' | 'residence' | 'building',
    id?: string,
    monthYear?: string
  ) => {
    const today = new Date().toISOString().split("T")[0];
    const targetMonthYear = monthYear || `${new Date().toLocaleString('fr-FR', { month: 'long' })} ${new Date().getFullYear()}`;

    setPayments((prev) => {
      let targetAptIds: string[] = [];
      if (scope === 'all') {
        targetAptIds = apartments.map(a => a.id);
      } else if (scope === 'residence' && id) {
        const resBlds = buildings.filter(b => b.residenceId === id).map(b => b.id);
        targetAptIds = apartments.filter(a => resBlds.includes(a.buildingId)).map(a => a.id);
      } else if (scope === 'building' && id) {
        targetAptIds = apartments.filter(a => a.buildingId === id).map(a => a.id);
      }

      return prev.map((pay) => {
        if (targetAptIds.includes(pay.apartmentId) && pay.period === targetMonthYear) {
          if (pay.status === "Expected" || pay.status === "Unpaid" || pay.status === "Late") {
            const apt = apartments.find(a => a.id === pay.apartmentId);
            const amt = pay.type === 'Yearly' ? Number(apt?.yearlyFee || pay.amount) : Number(apt?.monthlyFee || pay.amount);
            return { ...pay, status: "Paid" as const, date: today, amount: amt, createdAt: new Date().toISOString() };
          }
        }
        return pay;
      });
    });
  };

  const addCharge = (c: Charge) => setCharges((prev) => [...prev, { ...c, createdAt: new Date().toISOString() }]);
  const updateCharge = (c: Charge) =>
    setCharges((prev) => prev.map((ch) => (ch.id === c.id ? c : ch)));
  const deleteCharge = (id: string) =>
    setCharges((prev) => prev.filter((c) => c.id !== id));

  const addIncident = (i: Incident) => setIncidents((prev) => [...prev, i]);
  const updateIncident = (inc: Incident) =>
    setIncidents((prev) => prev.map((i) => (i.id === inc.id ? inc : i)));
  const deleteIncident = (id: string) =>
    setIncidents((prev) => prev.filter((i) => i.id !== id));

  const addService = (s: Service) => setServices((prev) => [...prev, s]);
  const updateService = (serv: Service) =>
    setServices((prev) => prev.map((s) => (s.id === serv.id ? serv : s)));
  const deleteService = (id: string) =>
    setServices((prev) => prev.filter((s) => s.id !== id));

  // Dynamic Financials calculation
  const financials = useMemo(() => {
    const totalRevenue = payments
      .filter((p) => p.status === "Paid")
      .reduce((sum, p) => {
        let amount = p.amount;
        if (!includeRent) {
          const apt = apartments.find(a => a.id === p.apartmentId);
          if (apt?.hasSplitFees) {
            const maxSyndic = p.type === "Yearly" ? (apt.syndicFees * 12) : apt.syndicFees;
            amount = Math.min(amount, maxSyndic);
          }
        }
        return sum + amount;
      }, 0);

    const totalOutstanding = payments
      .filter((p) => {
        if (p.status === "Paid") return false;
        // Include if explicitly Unpaid/Late OR if Expected but date has passed
        return p.status === "Unpaid" || p.status === "Late" || (p.status === "Expected" && new Date(p.date) <= new Date());
      })
      .reduce((sum, p) => {
        let amount = p.amount;
        if (!includeRent) {
          const apt = apartments.find(a => a.id === p.apartmentId);
          if (apt?.hasSplitFees) {
            const maxSyndic = p.type === "Yearly" ? (apt.syndicFees * 12) : apt.syndicFees;
            amount = Math.min(amount, maxSyndic);
          }
        }
        return sum + amount;
      }, 0);

    const totalExpenses = charges.reduce((sum, c) => sum + c.amount, 0);

    const netProfit = totalRevenue - totalExpenses;
    const collectionRate =
      totalRevenue + totalOutstanding > 0
        ? Math.round((totalRevenue / (totalRevenue + totalOutstanding)) * 100)
        : 0;

    // Additional Dashboard Metrics
    const unpaidPayments = payments.filter((p) => {
      if (p.status === "Paid") return false;
      return p.status === "Unpaid" || p.status === "Late" || (p.status === "Expected" && new Date(p.date) <= new Date());
    });
    const latePaymentsCount = unpaidPayments.length;
    const totalLateAmount = unpaidPayments.reduce((sum: number, p) => {
      let amount = p.amount;
      if (!includeRent) {
        const apt = apartments.find(a => a.id === p.apartmentId);
        if (apt?.hasSplitFees) {
          const maxSyndic = p.type === 'Yearly' ? (apt.syndicFees * 12) : apt.syndicFees;
          amount = Math.min(amount, maxSyndic);
        }
      }
      return sum + amount;
    }, 0);

    const occupiedUnits = apartments.filter((a) => a.status === "Occupied").length;
    const globalOccupancyRate = apartments.length > 0
      ? Math.round((occupiedUnits / apartments.length) * 100)
      : 0;

    return {
      totalRevenue,
      totalOutstanding,
      totalExpenses,
      netProfit,
      collectionRate,
      latePaymentsCount,
      totalLateAmount,
      globalOccupancyRate,
      totalApartments: apartments.length
    };
  }, [payments, charges, services, apartments, includeRent]);

  // Dynamic buildings calculation (Real Apt counts + Financials)
  const enrichedBuildings = useMemo(() => {
    return buildings.map((bld) => {
      const bldApartments = apartments.filter((a) => a.buildingId === bld.id);
      const bldAptIds = bldApartments.map((a) => a.id);

      // Scoped Financials
      const bldPayments = payments.filter((p) =>
        bldAptIds.includes(p.apartmentId),
      );
      const bldCharges = charges.filter((c) => c.targetId === bld.id);
      const bldServices = services.filter((s) => s.targetId === bld.id);

      const totalRevenue = bldPayments
        .filter((p) => p.status === "Paid")
        .reduce((sum, p) => {
          let amount = p.amount;
          if (!includeRent) {
            const apt = apartments.find(a => a.id === p.apartmentId);
            if (apt?.hasSplitFees) {
              const maxSyndic = p.type === "Yearly" ? (apt.syndicFees * 12) : apt.syndicFees;
              amount = Math.min(amount, maxSyndic);
            }
          }
          return sum + amount;
        }, 0);
      const totalOutstanding = bldPayments
        .filter((p) => p.status !== "Paid")
        .reduce((sum, p) => {
          let amount = p.amount;
          if (!includeRent) {
            const apt = apartments.find(a => a.id === p.apartmentId);
            if (apt?.hasSplitFees) {
              const maxSyndic = p.type === "Yearly" ? (apt.syndicFees * 12) : apt.syndicFees;
              amount = Math.min(amount, maxSyndic);
            }
          }
          return sum + amount;
        }, 0);
      const totalExpenses =
        bldCharges.reduce((sum, c) => sum + c.amount, 0) +
        bldServices
          .filter((s) => s.isActive)
          .reduce((sum, s) => sum + s.cost, 0);

      return {
        ...bld,
        // Preserve capacity from the building object itself
        totalApartments: bld.totalApartments,
        actualApartmentsCount: bldApartments.length,
        financials: {
          totalRevenue,
          totalOutstanding,
          totalExpenses,
          netProfit: totalRevenue - totalExpenses,
        },
      };
    });
  }, [buildings, apartments, payments, charges, services, includeRent]);

  // Dynamic residences calculation (Real Building/Apt counts + Financials)
  const enrichedResidences = useMemo(() => {
    return residences.map((res) => {
      const resBuildings = enrichedBuildings.filter(
        (b) => b.residenceId === res.id,
      );
      const buildingIds = resBuildings.map((b) => b.id);
      const resApartments = apartments.filter((a) =>
        buildingIds.includes(a.buildingId),
      );

      // Scoped Financials (Self charges + all building charges)
      const resPayments = payments.filter((p) =>
        resApartments.map((a) => a.id).includes(p.apartmentId),
      );
      const resCharges = charges.filter(
        (c) => c.targetId === res.id || buildingIds.includes(c.targetId),
      );
      const resServices = services.filter(
        (s) => s.targetId === res.id || buildingIds.includes(s.targetId),
      );

      const totalRevenue = resPayments
        .filter((p) => p.status === "Paid")
        .reduce((sum, p) => {
          let amount = p.amount;
          if (!includeRent) {
            const apt = apartments.find(a => a.id === p.apartmentId);
            if (apt?.hasSplitFees) {
              const maxSyndic = p.type === "Yearly" ? (apt.syndicFees * 12) : apt.syndicFees;
              amount = Math.min(amount, maxSyndic);
            }
          }
          return sum + amount;
        }, 0);
      const totalOutstanding = resPayments
        .filter((p) => p.status !== "Paid")
        .reduce((sum, p) => {
          let amount = p.amount;
          if (!includeRent) {
            const apt = apartments.find(a => a.id === p.apartmentId);
            if (apt?.hasSplitFees) {
              const maxSyndic = p.type === "Yearly" ? (apt.syndicFees * 12) : apt.syndicFees;
              amount = Math.min(amount, maxSyndic);
            }
          }
          return sum + amount;
        }, 0);
      const totalExpenses =
        resCharges.reduce((sum, c) => sum + c.amount, 0) +
        resServices
          .filter((s) => s.isActive)
          .reduce((sum, s) => sum + s.cost, 0);

      // Calculate real occupancy rate
      const occupiedCount = resApartments.filter(
        (a) => a.status === "Occupied",
      ).length;
      const occupancyRate =
        resApartments.length > 0
          ? Math.round((occupiedCount / resApartments.length) * 100)
          : 0;

      return {
        ...res,
        // Preserve capacity from the residence object itself
        totalBuildings: res.totalBuildings,
        actualBuildingsCount: resBuildings.length,
        actualApartmentsCount: resApartments.length,
        occupancyRate: occupancyRate,
        financials: {
          totalRevenue,
          totalOutstanding,
          totalExpenses,
          netProfit: totalRevenue - totalExpenses,
          collectionRate:
            totalRevenue + totalOutstanding > 0
              ? Math.round(
                (totalRevenue / (totalRevenue + totalOutstanding)) * 100,
              )
              : 0,
        },
      };
    });
  }, [residences, enrichedBuildings, apartments, payments, charges, services, includeRent]);

  const value = {
    residences: enrichedResidences,
    buildings: enrichedBuildings,
    apartments,
    payments,
    services,
    charges,
    incidents,
    financials,
    addResidence,
    updateResidence,
    deleteResidence,
    bulkAddResidences,
    addBuilding,
    updateBuilding,
    deleteBuilding,
    bulkAddBuildings,
    addApartment,
    updateApartment,
    deleteApartment,
    bulkAddApartments,
    addPayment,
    updatePayment,
    deletePayment,
    markPaymentReceived,
    revertPayment,
    bulkMarkPayments,
    generateExpectedPaymentsForApartment,
    addCharge,
    updateCharge,
    deleteCharge,
    addIncident,
    updateIncident,
    deleteIncident,
    addService,
    updateService,
    deleteService,
    goal,
    updateGoal: setGoal,
    includeRent,
    setIncludeRent,
    lastNotificationSeenAt,
    markNotificationsAsSeen,
    bulkMarkPaymentsByScope,
    language,
    setAppLanguage: (lang: string) => {
      i18n.locale = lang;
      setLanguage(lang);
    },
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export const useData = () => {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error("useData must be used within a DataProvider");
  }
  return context;
};
