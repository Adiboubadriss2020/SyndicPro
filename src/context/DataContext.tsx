import React, { createContext, useContext, useState, useMemo } from "react";
import { Alert } from "react-native";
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
  CapitalEntry,
} from "../types";

export type FinancialGoal = FinancialGoalPref;

import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from "../i18n";
import { db } from "../config/firebase";
import { useLanguage } from "./LanguageContext";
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
  serverTimestamp,
  getDoc,
  getDocFromServer,
  increment,
} from "firebase/firestore";
import { useAuth } from "./AuthContext";
import { sumCapitalEntries } from "../utils/capitalEntries";
import { canAddMore, isSellerAdmin, isWhatsAppOn, quotaErrorMessage, resolveAccountQuota, effectiveRole } from "../utils/sellerAdmin";
import {
  isPaymentLateCurrentMonth as isPaymentLate,
  isPaymentTooLate,
  getUnitFocusStatus,
  hasPastArrears,
  withDefaultContractDates,
} from "../utils/paymentHelper";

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
  const apt = withDefaultContractDates(apartment);

  if (!apt.contractStartDate) return [];

  const contractStart = new Date(apt.contractStartDate);
  const contractEnd = apt.contractEndDate ? new Date(apt.contractEndDate) : null;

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
    if (contractEnd && !isNaN(contractEnd.getTime()) && paymentDateObj > contractEnd) break;

    // Stop if we've gone more than 6 months into the future
    const monthsDiff = (year - currentYear) * 12 + (monthIndex - currentMonth);
    if (monthsDiff > 6) break;

    if (apt.paymentFrequency === "Monthly") {
      payments.push({
        id: `expected-${apt.id}-${year}-${monthIndex}`,
        apartmentId: apt.id,
        amount: apt.monthlyFee,
        period: `${months[monthIndex]} ${year}`,
        date: paymentDateStr,
        status: "Expected",
        type: "Monthly",
      });
    } else if (apt.paymentFrequency === "Yearly" && i === 0) {
      payments.push({
        id: `expected-${apt.id}-${year}`,
        apartmentId: apt.id,
        amount: apt.yearlyFee,
        period: year.toString(),
        date: paymentDateStr,
        status: "Expected",
        type: "Yearly",
      });
    }
  }

  return payments;
};

export const isDateWithinContract = (dateStr: string, apartment: Apartment): boolean => {
  const apt = withDefaultContractDates(apartment);
  if (!apt.contractStartDate) return false;
  const date = new Date(dateStr);
  const start = new Date(apt.contractStartDate);
  const end = apt.contractEndDate ? new Date(apt.contractEndDate) : null;

  if (isNaN(date.getTime()) || isNaN(start.getTime())) return false;

  if (date < start) return false;
  if (end && !isNaN(end.getTime()) && date > end) return false;

  return true;
};

// Unit lists should use getUnitFocusStatus. isPaymentLate = current-month overdue installment only.
export {
  isPaymentLate,
  isPaymentTooLate,
  getUnitFocusStatus,
  hasPastArrears,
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
  /** Optimistic local patch (e.g. photoURL) until onSnapshot confirms */
  patchUserProfileLocal: (partial: Partial<UserProfile>) => void;
  /** True while signed-in and waiting for first users/{uid} snapshot */
  profileLoading: boolean;
  /** Set when profile read/create fails (e.g. permission-denied) */
  profileError: string | null;
  /** Sum of all capital entries (used in financials) */
  initialCapital: number;
  capitalEntries: CapitalEntry[];
  addCapitalEntry: (amount: number, note?: string) => Promise<void>;
  updateCapitalEntry: (id: string, amount: number, note?: string) => Promise<void>;
  deleteCapitalEntry: (id: string) => Promise<void>;
  /** @deprecated Prefer addCapitalEntry - kept for migration / simple overwrite */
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
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [capitalEntries, setCapitalEntries] = useState<CapitalEntry[]>([]);
  const capitalMigratedRef = React.useRef(false);
  const profileResolvedRef = React.useRef(false);

  // Computed / Shared states (backed by userProfile if logged in)
  const [goal, setGoal] = useState<FinancialGoal>(userProfile?.financialGoal || {
    amount: 0,
    period: 'monthly',
    type: 'revenue'
  });
  const [includeRent, setIncludeRentState] = useState(userProfile?.includeRent ?? true);
  const [initialCapitalLegacy, setInitialCapitalLegacy] = useState(userProfile?.initialCapital ?? 0);
  const [allowPDFForLate, setAllowPDFForLateState] = useState(userProfile?.allowPDFForLate ?? false);
  const [lastNotificationSeenAt, setLastNotificationSeenAtState] = useState<string>(userProfile?.lastNotificationSeenAt || new Date().toISOString());
  const { language, changeLanguage, setLanguageLocally } = useLanguage();

  // Live total: sum of capital entries (fallback to legacy profile field)
  const initialCapital = useMemo(() => {
    if (capitalEntries.length > 0) return sumCapitalEntries(capitalEntries);
    return initialCapitalLegacy;
  }, [capitalEntries, initialCapitalLegacy]);

  // Sync internal state when userProfile loads
  React.useEffect(() => {
    if (userProfile) {
      setGoal(userProfile.financialGoal);
      setIncludeRentState(userProfile.includeRent);
      setInitialCapitalLegacy(userProfile.initialCapital ?? 0);
      setAllowPDFForLateState(userProfile.allowPDFForLate ?? false);
      setLastNotificationSeenAtState(userProfile.lastNotificationSeenAt);
      // Account-isolated language: use account's saved language or default to 'fr'
      const accountLang = userProfile.language || 'fr';
      setLanguageLocally(accountLang);
    } else if (!user) {
      setLanguageLocally('fr');
    }
  }, [userProfile, user]);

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
      setProfileLoading(false);
      setProfileError(null);
      setCapitalEntries([]);
      capitalMigratedRef.current = false;
      profileResolvedRef.current = false;
      return;
    }

    capitalMigratedRef.current = false;
    profileResolvedRef.current = false;
    setUserProfile(null);
    setProfileError(null);
    setProfileLoading(true);

    const userRef = doc(db, "users", user.uid);

    const buildFallbackProfile = (): UserProfile => {
      const email = user.email || "";
      const seller = isSellerAdmin(email);
      return {
        uid: user.uid,
        email,
        displayName: user.displayName || "",
        photoURL: user.photoURL || undefined,
        role: seller ? "sellerAdmin" : "client",
        language: i18n.locale,
        includeRent: true,
        allowPDFForLate: false,
        financialGoal: { amount: 10000, period: "monthly", type: "revenue" },
        lastNotificationSeenAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        maxResidences: seller ? -1 : 0,
        maxBuildings: seller ? -1 : 0,
        maxApartments: seller ? -1 : 0,
        whatsappEnabled: seller ? true : false,
      };
    };

    const markProfileResolved = (profile: UserProfile, errMsg: string | null = null) => {
      profileResolvedRef.current = true;
      setUserProfile(profile);
      setProfileError(errMsg);
      setProfileLoading(false);
    };

    const firestoreErrMessage = (err: any): string => {
      const code = String(err?.code || "");
      const msg = String(err?.message || "");
      if (code === "permission-denied" || /permission/i.test(msg)) {
        return "Accès profil refusé - règles Firestore. Demandez à l'admin de déployer : npm run deploy:rules";
      }
      if (code === "unavailable" || /offline|network/i.test(msg)) {
        return "Profil inaccessible (réseau). Vérifiez la connexion.";
      }
      return "Impossible de charger le profil. Réessayez ou reconnectez-vous.";
    };

    const applyUserDoc = (docSnap: { id: string; exists: () => boolean; data: () => any }) => {
      if (!docSnap.exists()) return false;
      const raw = docSnap.data() as Record<string, unknown>;
      const role = effectiveRole(
        typeof raw.role === "string" ? raw.role : null,
        user.email
      );
      const quotaOpts = { role, email: user.email };
      const whatsappEnabled = isWhatsAppOn({
        whatsappEnabled: raw.whatsappEnabled,
        whatsapp: (raw as any).whatsapp,
        email: (raw.email as string) || user.email,
        role,
      }, user.email);
      markProfileResolved({
        uid: docSnap.id,
        ...raw,
        email: (raw.email as string) || user.email || "",
        displayName:
          (raw.displayName as string) || user.displayName || "",
        photoURL:
          (raw.photoURL as string) || user.photoURL || undefined,
        role,
        maxResidences: resolveAccountQuota(raw.maxResidences, quotaOpts),
        maxBuildings: resolveAccountQuota(raw.maxBuildings, quotaOpts),
        maxApartments: resolveAccountQuota(raw.maxApartments, quotaOpts),
        whatsappEnabled,
      } as UserProfile);
      return true;
    };

    const bootstrapMissingProfile = async () => {
      const initialProfile = buildFallbackProfile();
      // Install local profile immediately so create UI is never stuck forever
      markProfileResolved(initialProfile);
      try {
        await setDoc(userRef, initialProfile, { merge: true });
      } catch (e: any) {
        console.warn("Profile bootstrap setDoc failed", e);
        markProfileResolved(initialProfile, firestoreErrMessage(e));
      }
    };

    const handleProfileListenError = (err: any) => {
      console.warn("User profile snapshot error", err);
      const msg = firestoreErrMessage(err);
      // Always clear loading + install fallback so assertQuota is not stuck
      markProfileResolved(buildFallbackProfile(), msg);
      Alert.alert("Compte", msg);
    };

    const unsubUser = onSnapshot(
      userRef,
      { includeMetadataChanges: true },
      (docSnap) => {
        if (docSnap.exists()) {
          applyUserDoc(docSnap);
        } else {
          // Missing users/{uid} (Auth-only account or failed seller write)
          void bootstrapMissingProfile();
        }
      },
      handleProfileListenError
    );

    // Prefer server, then cache - never leave loading hanging on network blips
    getDocFromServer(userRef)
      .then((snap) => {
        if (snap.exists()) applyUserDoc(snap);
        else if (!profileResolvedRef.current) void bootstrapMissingProfile();
      })
      .catch(async (err) => {
        try {
          const cached = await getDoc(userRef);
          if (cached.exists()) {
            applyUserDoc(cached);
            return;
          }
        } catch {
          /* fall through */
        }
        if (!profileResolvedRef.current) {
          const msg = firestoreErrMessage(err);
          // Don't Alert here if snapshot may still succeed; timeout / listener will settle
          console.warn("getDocFromServer profile failed", err);
          if (String(err?.code) === "permission-denied" || /permission/i.test(String(err?.message))) {
            markProfileResolved(buildFallbackProfile(), msg);
            Alert.alert("Compte", msg);
          }
        }
      });

    // Hard stop: never leave profileLoading true for more than ~8s
    const loadingWatchdog = setTimeout(() => {
      if (!profileResolvedRef.current) {
        console.warn("Profile loading watchdog fired");
        markProfileResolved(
          buildFallbackProfile(),
          "Délai dépassé pour le chargement du profil. Réessayez ou reconnectez-vous."
        );
      }
    }, 8000);

    // Capital entries (initial capital history)
    const qCapital = query(collection(db, "capitalEntries"), where("ownerId", "==", user.uid));
    const unsubCapital = onSnapshot(qCapital, async (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as CapitalEntry));
      setCapitalEntries(list);

      // One-time migrate legacy users.initialCapital into entries collection
      if (!capitalMigratedRef.current && list.length === 0) {
        capitalMigratedRef.current = true;
        try {
          const profileSnap = await getDoc(doc(db, "users", user.uid));
          const legacy = (profileSnap.data() as any)?.initialCapital;
          if (typeof legacy === "number" && legacy !== 0) {
            const past = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
            await addDoc(collection(db, "capitalEntries"), {
              ownerId: user.uid,
              amount: legacy,
              createdAt: past,
              updatedAt: past,
              note: "Migrated legacy capital",
            });
          }
        } catch (e) {
          console.warn("Capital migration skipped", e);
        }
      } else {
        capitalMigratedRef.current = true;
      }

      // Denormalized total on user profile
      if (list.length > 0) {
        const total = sumCapitalEntries(list);
        try {
          const profileSnap = await getDoc(doc(db, "users", user.uid));
          if (profileSnap.exists() && profileSnap.data()?.initialCapital !== total) {
            await updateDoc(doc(db, "users", user.uid), { initialCapital: total });
          }
        } catch {
          /* ignore */
        }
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
      clearTimeout(loadingWatchdog);
      unsubUser();
      unsubCapital();
      unsubRes();
      unsubBld();
      unsubApt();
      unsubPay();
      unsubCharge();
      unsubIncident();
      unsubService();
    };
  }, [user]);

  // Keep usage counters aligned with real data (needed for Firestore quota rules)
  React.useEffect(() => {
    if (!user || !userProfile) return;
    const t = setTimeout(() => {
      syncUsageCounts(residences.length, buildings.length, apartments.length);
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, residences.length, buildings.length, apartments.length, userProfile?.uid]);

  const markNotificationsAsSeenInternal = async () => {
    const now = new Date().toISOString();
    if (user) {
      await updateDoc(doc(db, "users", user.uid), { lastNotificationSeenAt: now });
    } else {
      setLastNotificationSeenAtState(now);
    }
  };


  // Quotas: FAIL CLOSED for clients. Counts + plan come from THIS account only.
  const assertQuota = (kind: "residences" | "buildings" | "apartments", addCount = 1) => {
    if (profileError) {
      Alert.alert("Compte", profileError);
      throw new Error(profileError);
    }
    if (user && !userProfile) {
      const msg = profileLoading
        ? "Profil en cours de chargement. Réessayez dans un instant."
        : "Profil indisponible. Reconnectez-vous ou contactez l'administrateur.";
      Alert.alert("Compte", msg);
      throw new Error(msg);
    }
    const quotaOpts = {
      role: effectiveRole(userProfile?.role, user?.email),
      email: user?.email,
    };
    const max = resolveAccountQuota(
      kind === "residences"
        ? userProfile?.maxResidences
        : kind === "buildings"
          ? userProfile?.maxBuildings
          : userProfile?.maxApartments,
      quotaOpts
    );
    const current =
      kind === "residences"
        ? residences.length
        : kind === "buildings"
          ? buildings.length
          : apartments.length;
    if (!canAddMore(current, max, addCount)) {
      const msg = quotaErrorMessage(kind, max);
      Alert.alert("Limite du compte", msg);
      throw new Error(msg);
    }
  };

  const bumpUsage = async (
    field: "residenceCount" | "buildingCount" | "apartmentCount",
    by: number
  ) => {
    if (!user || by === 0) return;
    try {
      await updateDoc(doc(db, "users", user.uid), {
        [field]: increment(by),
      });
    } catch (e) {
      console.warn("usage counter update failed", field, e);
    }
  };

  const syncUsageCounts = async (
    resCount: number,
    bldCount: number,
    aptCount: number
  ) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, "users", user.uid), {
        residenceCount: resCount,
        buildingCount: bldCount,
        apartmentCount: aptCount,
      });
    } catch {
      /* ignore */
    }
  };

  const addResidence = async (res: Residence) => {
    assertQuota("residences");
    if (user) {
      const { id, ...data } = res;
      await setDoc(doc(db, "residences", id), {
        ...data,
        ownerId: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      await bumpUsage("residenceCount", 1);
    } else {
      setResidences((prev) => [...prev, res]);
    }
  };

  const patchUserProfileLocal = (partial: Partial<UserProfile>) => {
    setUserProfile((prev) => (prev ? { ...prev, ...partial } : prev));
  };

  const updateResidence = async (res: Residence) => {
    // Optimistic local update so lists/details flip image immediately
    setResidences((prev) => prev.map((r) => (r.id === res.id ? { ...r, ...res } : r)));
    if (user) {
      const { id, ...data } = res;
      await updateDoc(doc(db, "residences", id), {
        ...data,
        updatedAt: new Date().toISOString()
      } as any);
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
      await updateDoc(doc(db, "users", user.uid), {
        residenceCount: increment(-1),
        buildingCount: increment(-bldIds.length),
        apartmentCount: increment(-aptIds.length),
      }).catch(() => {});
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
    assertQuota("residences", resList.length);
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
      await bumpUsage("residenceCount", resList.length);
    } else {
      setResidences((prev) => [...prev, ...resList]);
    }
  };

  const addBuilding = async (bld: Building) => {
    assertQuota("buildings");
    if (user) {
      const { id, ...data } = bld;
      await setDoc(doc(db, "buildings", id), {
        ...data,
        ownerId: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      await bumpUsage("buildingCount", 1);
    } else {
      setBuildings((prev) => [...prev, bld]);
    }
  };

  const updateBuilding = async (bld: Building) => {
    // Optimistic local update so lists/details flip image immediately
    setBuildings((prev) => prev.map((b) => (b.id === bld.id ? { ...b, ...bld } : b)));
    if (user) {
      const { id, ...data } = bld;
      await updateDoc(doc(db, "buildings", id), {
        ...data,
        updatedAt: new Date().toISOString()
      } as any);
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
      await updateDoc(doc(db, "users", user.uid), {
        buildingCount: increment(-1),
        apartmentCount: increment(-aptIds.length),
      }).catch(() => {});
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
    assertQuota("buildings", bldList.length);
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
      await bumpUsage("buildingCount", bldList.length);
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
    assertQuota("apartments");
    const now = new Date().toISOString();
    const normalized = withDefaultContractDates({
      ...apt,
      createdAt: apt.createdAt || now,
    });
    if (user) {
      const { id, ...data } = normalized;
      await setDoc(doc(db, "apartments", id), stripUndefined({
        ...data,
        ownerId: user.uid,
        createdAt: now,
        updatedAt: now
      }));
      // Expected payments
      const newPayments = generateExpectedPayments(normalized);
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
      await bumpUsage("apartmentCount", 1);
    } else {
      setApartments((prev) => [...prev, normalized]);
      const newPayments = generateExpectedPayments(normalized);
      setPayments((prev) => [...prev, ...newPayments]);
    }
  };


  const updateApartment = async (apt: Apartment) => {
    const normalized = withDefaultContractDates(apt);
    if (user) {
      const { id, ...data } = normalized;
      const oldApartment = apartments.find(a => a.id === id);
      const contractDatesChanged = oldApartment && (
        oldApartment.contractStartDate !== normalized.contractStartDate ||
        oldApartment.contractEndDate !== normalized.contractEndDate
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
        
        const newPayments = generateExpectedPayments(normalized);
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
        oldApartment.contractStartDate !== normalized.contractStartDate ||
        oldApartment.contractEndDate !== normalized.contractEndDate
      );

      setApartments((prev) => prev.map((a) => (a.id === apt.id ? normalized : a)));

      if (contractDatesChanged) {
        setPayments((prev) => {
          const filteredPayments = prev.filter(p =>
            p.apartmentId !== apt.id || p.status === 'Paid'
          );
          const newPayments = generateExpectedPayments(normalized);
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
      await bumpUsage("apartmentCount", -1);
    } else {
      setApartments((prev) => prev.filter((a) => a.id !== id));
      setPayments((prev) => prev.filter((p) => p.apartmentId !== id));
    }
  };

  const bulkAddApartments = async (aptList: Apartment[]) => {
    assertQuota("apartments", aptList.length);
    const now = new Date().toISOString();
    const normalizedList = aptList.map((apt) =>
      withDefaultContractDates({
        ...apt,
        createdAt: apt.createdAt || now,
      })
    );

    if (user) {
      const ops: { ref: ReturnType<typeof doc>; data: Record<string, unknown> }[] = [];
      normalizedList.forEach((apt) => {
        const { id, ...data } = apt;
        ops.push({
          ref: doc(db, "apartments", id),
          data: stripUndefined({
            ...data,
            ownerId: user.uid,
            createdAt: now,
            updatedAt: now,
          }) as Record<string, unknown>,
        });
        generateExpectedPayments(apt).forEach((p) => {
          const { id: pId, ...pData } = p;
          ops.push({
            ref: doc(db, "payments", pId),
            data: stripUndefined({
              ...pData,
              ownerId: user.uid,
              createdAt: now,
              updatedAt: now,
            }) as Record<string, unknown>,
          });
        });
      });
      for (let i = 0; i < ops.length; i += 400) {
        const batch = writeBatch(db);
        ops.slice(i, i + 400).forEach((op) => batch.set(op.ref, op.data));
        await batch.commit();
      }
      await bumpUsage("apartmentCount", normalizedList.length);
    } else {
      setApartments((prev) => [...prev, ...normalizedList]);
      const newPayments = normalizedList.flatMap((apt) => generateExpectedPayments(apt));
      setPayments((prev) => [...prev, ...newPayments]);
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
    patchUserProfileLocal,
    profileLoading,
    profileError,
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
      const nextLang = lang || 'fr';
      await changeLanguage(nextLang, user?.uid);
      if (user) {
        await setDoc(doc(db, "users", user.uid), { language: nextLang }, { merge: true });
        await AsyncStorage.setItem(`user-language-${user.uid}`, nextLang);
      }
    },
    initialCapital,
    capitalEntries,
    addCapitalEntry: async (amount: number, note?: string) => {
      const now = new Date().toISOString();
      if (user) {
        await addDoc(collection(db, "capitalEntries"), {
          ownerId: user.uid,
          amount,
          createdAt: now,
          updatedAt: now,
          ...(note ? { note } : {}),
        });
      } else {
        const local: CapitalEntry = {
          id: `local_${Date.now()}`,
          ownerId: "local",
          amount,
          createdAt: now,
          updatedAt: now,
          note,
        };
        setCapitalEntries((prev) => [...prev, local]);
      }
    },
    updateCapitalEntry: async (id: string, amount: number, note?: string) => {
      const entry = capitalEntries.find((e) => e.id === id);
      if (entry) {
        const age = Date.now() - new Date(entry.createdAt).getTime();
        if (age >= 24 * 60 * 60 * 1000) {
          throw new Error("Capital entries older than 24h cannot be modified");
        }
      }
      const now = new Date().toISOString();
      if (user) {
        await updateDoc(doc(db, "capitalEntries", id), {
          amount,
          updatedAt: now,
          ...(note !== undefined ? { note } : {}),
        });
      } else {
        setCapitalEntries((prev) =>
          prev.map((e) =>
            e.id === id ? { ...e, amount, updatedAt: now, ...(note !== undefined ? { note } : {}) } : e
          )
        );
      }
    },
    deleteCapitalEntry: async (id: string) => {
      if (user) {
        await deleteDoc(doc(db, "capitalEntries", id));
        // If last entry removed, zero profile total
        const remaining = capitalEntries.filter((e) => e.id !== id);
        if (remaining.length === 0) {
          await updateDoc(doc(db, "users", user.uid), { initialCapital: 0 }).catch(() => {});
        }
      } else {
        setCapitalEntries((prev) => prev.filter((e) => e.id !== id));
      }
    },
    updateInitialCapital: async (amount: number) => {
      // Legacy overwrite: replace all entries with one history entry
      if (user) {
        const batch = writeBatch(db);
        capitalEntries.forEach((e) => batch.delete(doc(db, "capitalEntries", e.id)));
        const past = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
        const ref = doc(collection(db, "capitalEntries"));
        batch.set(ref, {
          ownerId: user.uid,
          amount,
          createdAt: past,
          updatedAt: past,
          note: "Balance set",
        });
        batch.update(doc(db, "users", user.uid), { initialCapital: amount });
        await batch.commit();
      } else {
        setCapitalEntries([
          {
            id: `local_${Date.now()}`,
            ownerId: "local",
            amount,
            createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
          },
        ]);
        setInitialCapitalLegacy(amount);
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
