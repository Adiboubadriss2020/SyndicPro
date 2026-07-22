import React, { createContext, useContext, useState, useMemo } from "react";
import {
  Residence,
  Building,
  Apartment,
  Payment,
  PaymentStatus,
  PaymentFrequency,
  Service,

  Charge,
  Incident,
  FinancialSummary,
  UserProfile,
  FinancialGoalPref,
  TargetType,
  PaymentMethod,
} from "../types";

export type FinancialGoal = FinancialGoalPref;

import i18n from "../i18n";
import { db } from "../config/firebase";
import { 
  collection, 
  doc, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  setDoc,
  writeBatch,
  serverTimestamp
} from "firebase/firestore";
import { useAuth } from "./AuthContext";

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
  userProfile: UserProfile | null;
  initialCapital: number;
  updateInitialCapital: (amount: number) => Promise<void>;

  // CRUD Operations
  addResidence: (res: Residence) => Promise<void>;
  updateResidence: (res: Residence) => Promise<void>;
  deleteResidence: (id: string) => Promise<void>;
  bulkAddResidences: (resList: Residence[]) => Promise<void>;

  addBuilding: (bld: Building) => Promise<void>;
  updateBuilding: (bld: Building) => Promise<void>;
  deleteBuilding: (id: string) => Promise<void>;
  bulkAddBuildings: (bldList: Building[]) => Promise<void>;

  addApartment: (apt: Apartment) => Promise<void>;
  updateApartment: (apt: Apartment) => Promise<void>;
  deleteApartment: (id: string) => Promise<void>;
  bulkAddApartments: (aptList: Apartment[]) => Promise<void>;

  addPayment: (p: Payment) => Promise<void>;
  updatePayment: (p: Payment) => Promise<void>;
  deletePayment: (id: string) => Promise<void>;
  markPaymentReceived: (id: string, receivedDate?: string, method?: PaymentMethod) => Promise<void>;
  revertPayment: (id: string) => Promise<void>;
  bulkMarkPayments: (
    apartmentId: string,
    count: number,
    receivedDate?: string,
    method?: PaymentMethod
  ) => Promise<void>;
  generateExpectedPaymentsForApartment: (apartment: Apartment) => Promise<void>;
  bulkMarkPaymentsByScope: (
    scope: 'all' | 'residence' | 'building',
    id?: string,
    monthYear?: string
  ) => Promise<void>;
  bulkMarkPaymentsByIds: (
    ids: string[],
    monthYear?: string
  ) => Promise<void>;

  addCharge: (c: Charge) => Promise<void>;
  updateCharge: (c: Charge) => Promise<void>;
  deleteCharge: (id: string) => Promise<void>;

  addIncident: (i: Incident) => Promise<void>;
  updateIncident: (i: Incident) => Promise<void>;
  deleteIncident: (id: string) => Promise<void>;

  addService: (s: Service) => Promise<void>;
  updateService: (s: Service) => Promise<void>;
  deleteService: (id: string) => Promise<void>;

  // Goal Operations
  goal: FinancialGoal;
  updateGoal: (g: FinancialGoal) => Promise<void>;

  // Global Settings
  includeRent: boolean;
  setIncludeRent: (include: boolean) => Promise<void>;

  // Notification State
  lastNotificationSeenAt: string;
  markNotificationsAsSeen: () => Promise<void>;
  // Language
  language: string;
  setAppLanguage: (lang: string) => Promise<void>;
  allowPDFForLate: boolean;
  setAllowPDFForLate: (allow: boolean) => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user } = useAuth();

  const [residences, setResidences] = useState<Residence[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [services, setServices] = useState<Service[]>(user ? [] : InitialServices);
  const [charges, setCharges] = useState<Charge[]>(user ? [] : InitialCharges);
  const [incidents, setIncidents] = useState<Incident[]>(user ? [] : InitialIncidents);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // Computed / Shared states (backed by userProfile if logged in)
  const [goal, setGoal] = useState<FinancialGoal>(userProfile?.financialGoal || {
    amount: 0,
    period: 'monthly',
    type: 'revenue'
  });
  const [includeRent, setIncludeRentState] = useState(userProfile?.includeRent ?? true);
  const [initialCapital, setInitialCapital] = useState(userProfile?.initialCapital ?? 0);
  const [allowPDFForLate, setAllowPDFForLateState] = useState(userProfile?.allowPDFForLate ?? false);
  const [lastNotificationSeenAt, setLastNotificationSeenAtState] = useState<string>(userProfile?.lastNotificationSeenAt || new Date().toISOString());
  const [language, setLanguage] = useState(userProfile?.language || i18n.locale);

  // Sync internal state when userProfile loads
  React.useEffect(() => {
    if (userProfile) {
      setGoal(userProfile.financialGoal);
      setIncludeRentState(userProfile.includeRent);
      setInitialCapital(userProfile.initialCapital ?? 0);
      setAllowPDFForLateState(userProfile.allowPDFForLate ?? false);
      setLastNotificationSeenAtState(userProfile.lastNotificationSeenAt);
      if (userProfile.language && userProfile.language !== language) {
        setLanguage(userProfile.language);
        i18n.locale = userProfile.language;
      }
    }
  }, [userProfile]);

  // Firestore Synchronization
  React.useEffect(() => {
    if (!user) {
      setResidences(InitialResidences);
      setBuildings(InitialBuildings);
      setApartments(InitialApartments);
      setServices(InitialServices);
      setCharges(InitialCharges);
      setIncidents(InitialIncidents);
      setUserProfile(null);
      return;
    }

    // Subscribe to User Profile
    const unsubUser = onSnapshot(doc(db, "users", user.uid), (doc) => {
      if (doc.exists()) {
        setUserProfile({ uid: doc.id, ...doc.data() } as UserProfile);
      } else {
        // Initialize user profile if missing
        const initialProfile: UserProfile = {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || '',
          role: 'admin',
          language: i18n.locale,
          includeRent: true,
          allowPDFForLate: false,
          financialGoal: { amount: 10000, period: 'monthly', type: 'revenue' },
          lastNotificationSeenAt: new Date().toISOString(),
          createdAt: new Date().toISOString()
        };
        setDoc(doc.ref, initialProfile);
      }
    });

    // Subscribe to collections with OWNER filtering
    const qRes = query(collection(db, "residences"), where("ownerId", "==", user.uid));
    const unsubRes = onSnapshot(qRes, (snap) => {
      setResidences(snap.docs.map(d => ({ id: d.id, ...d.data() } as Residence)));
    });

    const qBld = query(collection(db, "buildings"), where("ownerId", "==", user.uid));
    const unsubBld = onSnapshot(qBld, (snap) => {
      setBuildings(snap.docs.map(d => ({ id: d.id, ...d.data() } as Building)));
    });

    const qApt = query(collection(db, "apartments"), where("ownerId", "==", user.uid));
    const unsubApt = onSnapshot(qApt, (snap) => {
      setApartments(snap.docs.map(d => ({ id: d.id, ...d.data() } as Apartment)));
    });

    const qPay = query(collection(db, "payments"), where("ownerId", "==", user.uid));
    const unsubPay = onSnapshot(qPay, (snap) => {
      setPayments(snap.docs.map(d => ({ id: d.id, ...d.data() } as Payment)));
    });

    const qCharge = query(collection(db, "charges"), where("ownerId", "==", user.uid));
    const unsubCharge = onSnapshot(qCharge, (snap) => {
      setCharges(snap.docs.map(d => ({ id: d.id, ...d.data() } as Charge)));
    });

    const qInc = query(collection(db, "incidents"), where("ownerId", "==", user.uid));
    const unsubIncident = onSnapshot(qInc, (snap) => {
      setIncidents(snap.docs.map(d => ({ id: d.id, ...d.data() } as Incident)));
    });

    const qSrv = query(collection(db, "services"), where("ownerId", "==", user.uid));
    const unsubService = onSnapshot(qSrv, (snap) => {
      setServices(snap.docs.map(d => ({ id: d.id, ...d.data() } as Service)));
    });

    return () => {
      unsubUser();
      unsubRes();
      unsubBld();
      unsubApt();
      unsubPay();
      unsubCharge();
      unsubIncident();
      unsubService();
    };
  }, [user]);


  const markNotificationsAsSeenInternal = async () => {
    const now = new Date().toISOString();
    if (user) {
      await updateDoc(doc(db, "users", user.uid), { lastNotificationSeenAt: now });
    } else {
      setLastNotificationSeenAtState(now);
    }
  };


  // CRUD Implementations
  const addResidence = async (res: Residence) => {
    if (user) {
      const { id, ...data } = res;
      await setDoc(doc(db, "residences", id), {
        ...data,
        ownerId: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    } else {
      setResidences((prev) => [...prev, res]);
    }
  };

  const updateResidence = async (res: Residence) => {
    if (user) {
      const { id, ...data } = res;
      await updateDoc(doc(db, "residences", id), {
        ...data,
        updatedAt: new Date().toISOString()
      } as any);
    } else {
      setResidences((prev) => prev.map((r) => (r.id === res.id ? res : r)));
    }
  };


  const deleteResidence = async (id: string) => {
    if (user) {
      const batch = writeBatch(db);
      
      // 1. Delete Residence
      batch.delete(doc(db, "residences", id));
      
      // 2. Find and delete Buildings
      const resBuildings = buildings.filter(b => b.residenceId === id);
      const bldIds = resBuildings.map(b => b.id);
      resBuildings.forEach(b => batch.delete(doc(db, "buildings", b.id)));
      
      // 3. Find and delete Apartments
      const resApts = apartments.filter(a => bldIds.includes(a.buildingId));
      const aptIds = resApts.map(a => a.id);
      resApts.forEach(a => batch.delete(doc(db, "apartments", a.id)));
      
      // 4. Find and delete Payments
      const resPayments = payments.filter(p => aptIds.includes(p.apartmentId));
      resPayments.forEach(p => batch.delete(doc(db, "payments", p.id)));
      
      // 5. Find and delete Services, Charges, Incidents
      const resServices = services.filter(s => s.targetId === id || bldIds.includes(s.targetId));
      resServices.forEach(s => batch.delete(doc(db, "services", s.id)));
      
      const resCharges = charges.filter(c => c.targetId === id || bldIds.includes(c.targetId));
      resCharges.forEach(c => batch.delete(doc(db, "charges", c.id)));
      
      const resIncidents = incidents.filter(i => i.targetId === id || bldIds.includes(i.targetId) || aptIds.includes(i.targetId));
      resIncidents.forEach(i => batch.delete(doc(db, "incidents", i.id)));
      
      await batch.commit();
    } else {
      const resBuildings = buildings.filter(b => b.residenceId === id);
      const bldIds = resBuildings.map(b => b.id);
      const resApts = apartments.filter(a => bldIds.includes(a.buildingId));
      const aptIds = resApts.map(a => a.id);

      setResidences((prev) => prev.filter((r) => r.id !== id));
      setBuildings((prev) => prev.filter((b) => b.residenceId !== id));
      setApartments((prev) => prev.filter((a) => !bldIds.includes(a.buildingId)));
      setPayments((prev) => prev.filter((p) => !aptIds.includes(p.apartmentId)));
      setServices((prev) => prev.filter((s) => s.targetId !== id && !bldIds.includes(s.targetId)));
      setCharges((prev) => prev.filter((c) => c.targetId !== id && !bldIds.includes(c.targetId)));
      setIncidents((prev) => prev.filter((i) => i.targetId !== id && !bldIds.includes(i.targetId) && !aptIds.includes(i.targetId)));
    }
  };

  const bulkAddResidences = async (resList: Residence[]) => {
    if (user) {
      const batch = writeBatch(db);
      resList.forEach(res => {
        const { id, ...data } = res;
        batch.set(doc(db, "residences", id), {
          ...data,
          ownerId: user.uid,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      });
      await batch.commit();
    } else {
      setResidences((prev) => [...prev, ...resList]);
    }
  };

  const addBuilding = async (bld: Building) => {
    if (user) {
      const { id, ...data } = bld;
      await setDoc(doc(db, "buildings", id), {
        ...data,
        ownerId: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    } else {
      setBuildings((prev) => [...prev, bld]);
    }
  };

  const updateBuilding = async (bld: Building) => {
    if (user) {
      const { id, ...data } = bld;
      await updateDoc(doc(db, "buildings", id), {
        ...data,
        updatedAt: new Date().toISOString()
      } as any);
    } else {
      setBuildings((prev) => prev.map((b) => (b.id === bld.id ? bld : b)));
    }
  };


  const deleteBuilding = async (id: string) => {
    if (user) {
      const batch = writeBatch(db);
      
      // 1. Delete Building
      batch.delete(doc(db, "buildings", id));
      
      // 2. Find and delete Apartments
      const bldApts = apartments.filter(a => a.buildingId === id);
      const aptIds = bldApts.map(a => a.id);
      bldApts.forEach(a => batch.delete(doc(db, "apartments", a.id)));
      
      // 3. Find and delete Payments
      const bldPayments = payments.filter(p => aptIds.includes(p.apartmentId));
      bldPayments.forEach(p => batch.delete(doc(db, "payments", p.id)));
      
      // 4. Find and delete Services, Charges, Incidents
      const bldServices = services.filter(s => s.targetId === id);
      bldServices.forEach(s => batch.delete(doc(db, "services", s.id)));

      const bldCharges = charges.filter(c => c.targetId === id);
      bldCharges.forEach(c => batch.delete(doc(db, "charges", c.id)));

      const bldIncidents = incidents.filter(i => i.targetId === id || aptIds.includes(i.targetId));
      bldIncidents.forEach(i => batch.delete(doc(db, "incidents", i.id)));
      
      await batch.commit();
    } else {
      const bldApts = apartments.filter(a => a.buildingId === id);
      const aptIds = bldApts.map(a => a.id);

      setBuildings((prev) => prev.filter((b) => b.id !== id));
      setApartments((prev) => prev.filter((a) => a.buildingId !== id));
      setPayments((prev) => prev.filter((p) => !aptIds.includes(p.apartmentId)));
      setServices((prev) => prev.filter((s) => s.targetId !== id));
      setCharges((prev) => prev.filter((c) => c.targetId !== id));
      setIncidents((prev) => prev.filter((i) => i.targetId !== id && !aptIds.includes(i.targetId)));
    }
  };

  const bulkAddBuildings = async (bldList: Building[]) => {
    if (user) {
      const batch = writeBatch(db);
      bldList.forEach(bld => {
        const { id, ...data } = bld;
        batch.set(doc(db, "buildings", id), {
          ...data,
          ownerId: user.uid,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      });
      await batch.commit();
    } else {
      setBuildings((prev) => [...prev, ...bldList]);
    }
  };

  /** Remove keys whose value is undefined before sending to Firestore */
  const stripUndefined = <T extends object>(obj: T): Partial<T> =>
    Object.fromEntries(
      Object.entries(obj).filter(([, v]) => v !== undefined)
    ) as Partial<T>;

  const addApartment = async (apt: Apartment) => {
    if (user) {
      const { id, ...data } = apt;
      await setDoc(doc(db, "apartments", id), stripUndefined({
        ...data,
        ownerId: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }));
      // Expected payments
      const newPayments = generateExpectedPayments(apt);
      const batch = writeBatch(db);
      newPayments.forEach(p => {
        const { id: pId, ...pData } = p;
        batch.set(doc(db, "payments", pId), stripUndefined({
          ...pData,
          ownerId: user.uid,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }));
      });
      await batch.commit();
    } else {
      setApartments((prev) => [...prev, apt]);
      const newPayments = generateExpectedPayments(apt);
      setPayments((prev) => [...prev, ...newPayments]);
    }
  };


  const updateApartment = async (apt: Apartment) => {
    if (user) {
      const { id, ...data } = apt;
      const oldApartment = apartments.find(a => a.id === id);
      const contractDatesChanged = oldApartment && (
        oldApartment.contractStartDate !== apt.contractStartDate ||
        oldApartment.contractEndDate !== apt.contractEndDate
      );

      await updateDoc(doc(db, "apartments", id), stripUndefined({
        ...data,
        updatedAt: new Date().toISOString()
      }) as any);

      if (contractDatesChanged) {
        // Handle payment regeneration in Firestore
        const batch = writeBatch(db);
        const toDelete = payments.filter(p => p.apartmentId === id && p.status !== "Paid");
        toDelete.forEach(p => batch.delete(doc(db, "payments", p.id)));
        
        const newPayments = generateExpectedPayments(apt);
        newPayments.forEach(p => {
          const { id: pId, ...pData } = p;
          batch.set(doc(db, "payments", pId), stripUndefined({
            ...pData,
            ownerId: user.uid,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }));
        });
        await batch.commit();
      }
    } else {
      const oldApartment = apartments.find(a => a.id === apt.id);
      const contractDatesChanged = oldApartment && (
        oldApartment.contractStartDate !== apt.contractStartDate ||
        oldApartment.contractEndDate !== apt.contractEndDate
      );

      setApartments((prev) => prev.map((a) => (a.id === apt.id ? apt : a)));

      if (contractDatesChanged) {
        setPayments((prev) => {
          const filteredPayments = prev.filter(p =>
            p.apartmentId !== apt.id || p.status === 'Paid'
          );
          const newPayments = generateExpectedPayments(apt);
          return [...filteredPayments, ...newPayments];
        });
      }
    }
  };


  const deleteApartment = async (id: string) => {
    if (user) {
      const batch = writeBatch(db);
      
      // 1. Delete Apartment
      batch.delete(doc(db, "apartments", id));
      
      // 2. Find and delete Payments
      const aptPayments = payments.filter(p => p.apartmentId === id);
      aptPayments.forEach(p => batch.delete(doc(db, "payments", p.id)));
      
      await batch.commit();
    } else {
      setApartments((prev) => prev.filter((a) => a.id !== id));
      setPayments((prev) => prev.filter((p) => p.apartmentId !== id));
    }
  };

  const bulkAddApartments = async (aptList: Apartment[]) => {
    if (user) {
      const batch = writeBatch(db);
      aptList.forEach(apt => {
        const { id, ...data } = apt;
        batch.set(doc(db, "apartments", id), stripUndefined({
          ...data,
          ownerId: user.uid,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }));
      });
      await batch.commit();
    } else {
      setApartments((prev) => [...prev, ...aptList]);
    }
  };


  const addPayment = async (p: Payment) => {
    if (user) {
      const { id, ...data } = p;
      await setDoc(doc(db, "payments", id), {
        ...data,
        ownerId: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    } else {
      setPayments((prev) => [...prev, p]);
    }
  };

  const updatePayment = async (p: Payment) => {
    if (user) {
      const { id, ...data } = p;
      await updateDoc(doc(db, "payments", id), {
        ...data,
        updatedAt: new Date().toISOString()
      } as any);
    } else {
      setPayments((prev) => prev.map((pay) => (pay.id === p.id ? p : pay)));
    }
  };


  const deletePayment = async (id: string) => {
    if (user) {
      await deleteDoc(doc(db, "payments", id));
    } else {
      setPayments((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const markPaymentReceived = async (id: string, receivedDate?: string, method: PaymentMethod = "Cash") => {
    const today = receivedDate || new Date().toISOString().split("T")[0];
    const pay = payments.find(p => p.id === id);
    if (!pay) return;

    const apt = apartments.find(a => a.id === pay.apartmentId);
    const newAmount = pay.type === 'Yearly' ? Number(apt?.yearlyFee || pay.amount) : Number(apt?.monthlyFee || pay.amount);
    const updateData = { 
      status: "Paid" as PaymentStatus, 
      date: today, 
      amount: newAmount, 
      paymentMethod: method,
      updatedAt: new Date().toISOString() 
    };

    if (user) {
      await updateDoc(doc(db, "payments", id), updateData as any);
    } else {
      setPayments((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...updateData } : p))
      );
    }
  };


  const revertPayment = async (id: string) => {
    const pay = payments.find(p => p.id === id);
    if (!pay) return;

    let originalDate = pay.date;
    if (id.startsWith('expected-')) {
      const parts = id.split('-');
      if (pay.type === 'Yearly') {
        originalDate = `${parts[parts.length - 1]}-01-01`;
      } else {
        originalDate = `${parts[parts.length - 2]}-${(parseInt(parts[parts.length - 1]) + 1).toString().padStart(2, "0")}-01`;
      }
    }

    if (user) {
      await updateDoc(doc(db, "payments", id), { 
        status: "Expected" as PaymentStatus, 
        date: originalDate,
        updatedAt: new Date().toISOString()
      });
    } else {
      setPayments((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status: "Expected" as PaymentStatus, date: originalDate } : p))
      );
    }


  };

  const bulkMarkPayments = async (apartmentId: string, count: number, receivedDate?: string, method: PaymentMethod = "Cash") => {
    const today = receivedDate || new Date().toISOString().split("T")[0];
    const toMark = payments
      .filter(p => p.apartmentId === apartmentId && (p.status === "Expected" || p.status === "Unpaid" || p.status === "Late"))
      .slice(0, count);

    if (user) {
      const batch = writeBatch(db);
      toMark.forEach(p => {
        const apt = apartments.find(a => a.id === p.apartmentId);
        const amt = p.type === 'Yearly' ? Number(apt?.yearlyFee || p.amount) : Number(apt?.monthlyFee || p.amount);
        batch.update(doc(db, "payments", p.id), { 
          status: "Paid" as PaymentStatus, 
          date: today, 
          amount: amt,
          paymentMethod: method,
          updatedAt: new Date().toISOString()
        });
      });

      await batch.commit();
    } else {
      setPayments((prev) => {
        const markedIds = toMark.map(p => p.id);
        return prev.map(p => {
          if (markedIds.includes(p.id)) {
            const apt = apartments.find(a => a.id === p.apartmentId);
            const amt = p.type === 'Yearly' ? Number(apt?.yearlyFee || p.amount) : Number(apt?.monthlyFee || p.amount);
            return { ...p, status: "Paid" as PaymentStatus, date: today, amount: amt, paymentMethod: method };
          }
          return p;
        });
      });
    }

  };

  const generateExpectedPaymentsForApartment = async (apartment: Apartment) => {
    const expected = generateExpectedPayments(apartment).map(p => ({ 
      ...p, 
      ownerId: user?.uid,
      createdAt: new Date().toISOString() 
    }));
    if (user) {
      const batch = writeBatch(db);
      expected.forEach(p => {
        const { id, ...data } = p;
        batch.set(doc(db, "payments", id), data);
      });
      await batch.commit();
    } else {
      setPayments((prev) => [...prev, ...expected]);
    }

  };


  const bulkMarkPaymentsByIds = async (
    ids: string[],
    monthYear?: string
  ) => {
    const today = new Date().toISOString().split("T")[0];
    const targetMonthYear = monthYear || `${new Date().toLocaleString('fr-FR', { month: 'long' })} ${new Date().getFullYear()}`;

    if (user) {
      const batch = writeBatch(db);
      const toUpdate = payments.filter(pay => 
        ids.includes(pay.apartmentId) && 
        pay.period === targetMonthYear && 
        (pay.status === "Expected" || pay.status === "Unpaid" || pay.status === "Late")
      );

      toUpdate.forEach(pay => {
        const apt = apartments.find(a => a.id === pay.apartmentId);
        const amt = pay.type === 'Yearly' ? Number(apt?.yearlyFee || pay.amount) : Number(apt?.monthlyFee || pay.amount);
        batch.update(doc(db, "payments", pay.id), { 
          status: "Paid" as const, 
          date: today, 
          amount: amt, 
          updatedAt: new Date().toISOString() 
        });
      });
      await batch.commit();
    } else {
      setPayments((prev) => {
        return prev.map((pay) => {
          if (ids.includes(pay.apartmentId) && pay.period === targetMonthYear) {
            if (pay.status === "Expected" || pay.status === "Unpaid" || pay.status === "Late") {
              const apt = apartments.find(a => a.id === pay.apartmentId);
              const amt = pay.type === 'Yearly' ? Number(apt?.yearlyFee || pay.amount) : Number(apt?.monthlyFee || pay.amount);
              return { ...pay, status: "Paid" as const, date: today, amount: amt };
            }
          }
          return pay;
        });
      });
    }
  };

  const bulkMarkPaymentsByScope = async (
    scope: 'all' | 'residence' | 'building',
    id?: string,
    monthYear?: string
  ) => {
    let targetAptIds: string[] = [];
    if (scope === 'all') {
      targetAptIds = apartments.map(a => a.id);
    } else if (scope === 'residence' && id) {
      const resBlds = buildings.filter(b => b.residenceId === id).map(b => b.id);
      targetAptIds = apartments.filter(a => resBlds.includes(a.buildingId)).map(a => a.id);
    } else if (scope === 'building' && id) {
      targetAptIds = apartments.filter(a => a.buildingId === id).map(a => a.id);
    }

    await bulkMarkPaymentsByIds(targetAptIds, monthYear);
  };


  const addCharge = async (c: Charge) => {
    if (user) {
      const { id, ...cData } = c;
      await setDoc(doc(db, "charges", id), {
        ...cData,
        ownerId: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    } else {
      setCharges((prev) => [...prev, { ...c, createdAt: new Date().toISOString() }]);
    }
  };
  const updateCharge = async (c: Charge) => {
    if (user) {
      const { id, ...data } = c;
      await updateDoc(doc(db, "charges", id), {
        ...data,
        updatedAt: new Date().toISOString()
      } as any);
    } else {
      setCharges((prev) => prev.map((ch) => (ch.id === c.id ? c : ch)));
    }
  };

  const deleteCharge = async (id: string) => {
    if (user) {
      await deleteDoc(doc(db, "charges", id));
    } else {
      setCharges((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const addIncident = async (i: Incident) => {
    if (user) {
      const { id, ...data } = i;
      await setDoc(doc(db, "incidents", id), {
        ...data,
        ownerId: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    } else {
      setIncidents((prev) => [...prev, { ...i, createdAt: new Date().toISOString() }]);
    }
  };
  const updateIncident = async (inc: Incident) => {
    if (user) {
      const { id, ...data } = inc;
      await updateDoc(doc(db, "incidents", id), {
        ...data,
        updatedAt: new Date().toISOString()
      } as any);
    } else {
      setIncidents((prev) => prev.map((i) => (i.id === inc.id ? inc : i)));
    }
  };

  const deleteIncident = async (id: string) => {
    if (user) {
      await deleteDoc(doc(db, "incidents", id));
    } else {
      setIncidents((prev) => prev.filter((i) => i.id !== id));
    }
  };

  const addService = async (s: Service) => {
    if (user) {
      const { id, ...data } = s;
      await setDoc(doc(db, "services", id), {
        ...data,
        ownerId: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    } else {
      setServices((prev) => [...prev, { ...s, createdAt: new Date().toISOString() }]);
    }
  };
  const updateService = async (serv: Service) => {
    if (user) {
      const { id, ...data } = serv;
      await updateDoc(doc(db, "services", id), {
        ...data,
        updatedAt: new Date().toISOString()
      } as any);
    } else {
      setServices((prev) => prev.map((s) => (s.id === serv.id ? serv : s)));
    }
  };

  const deleteService = async (id: string) => {
    if (user) {
      await deleteDoc(doc(db, "services", id));
    } else {
      setServices((prev) => prev.filter((s) => s.id !== id));
    }
  };


  // Dynamic Financials calculation
  const financials = useMemo(() => {
    const totalRevenue = initialCapital + payments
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
  }, [payments, charges, services, apartments, includeRent, initialCapital]);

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
    userProfile,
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
    updateGoal: async (g: FinancialGoal) => {
      if (user) {
        await updateDoc(doc(db, "users", user.uid), { financialGoal: g });
      } else {
        setGoal(g);
      }
    },
    includeRent,
    setIncludeRent: async (include: boolean) => {
      if (user) {
        await updateDoc(doc(db, "users", user.uid), { includeRent: include });
      } else {
        setIncludeRentState(include);
      }
    },
    lastNotificationSeenAt,
    markNotificationsAsSeen: markNotificationsAsSeenInternal,

    bulkMarkPaymentsByScope,
    bulkMarkPaymentsByIds,
    language,
    setAppLanguage: async (lang: string) => {
      i18n.locale = lang;
      if (user) {
        await updateDoc(doc(db, "users", user.uid), { language: lang });
      } else {
        setLanguage(lang);
      }
    },
    initialCapital,
    updateInitialCapital: async (amount: number) => {
      if (user) {
        await updateDoc(doc(db, "users", user.uid), { initialCapital: amount });
      } else {
        setInitialCapital(amount);
      }
    },
    allowPDFForLate,
    setAllowPDFForLate: async (allow: boolean) => {
      if (user) {
        await updateDoc(doc(db, "users", user.uid), { allowPDFForLate: allow });
      } else {
        setAllowPDFForLateState(allow);
      }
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
