/**
 * Seller admin API - Spark plan compatible (NO Cloud Functions / Blaze).
 *
 * Creates Auth users via a secondary Firebase App (keeps seller logged in),
 * writes plan caps to Firestore as the seller (rules allow seller writes).
 */
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  inMemoryPersistence,
  setPersistence,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import { auth, db } from "../config/firebase";
import {
  isSellerAdmin,
  isValidEmail,
  parsePlanCap,
  SELLER_ADMIN_EMAILS,
} from "../utils/sellerAdmin";

const SECONDARY_APP = "sellerSecondary";

const firebaseConfig = {
  apiKey: "AIzaSyADuw0AJm9hkNsJhTGD2p73sRwwBerZOdQ",
  authDomain: "syndicpro-b4816.firebaseapp.com",
  projectId: "syndicpro-b4816",
  storageBucket: "syndicpro-b4816.firebasestorage.app",
  messagingSenderId: "927527581488",
  appId: "1:927527581488:web:2c34fddcfa3932d797faf5",
  measurementId: "G-JEPS0G2X9R",
};

function assertSellerSession() {
  const email = auth.currentUser?.email;
  if (!auth.currentUser || !isSellerAdmin(email)) {
    throw new Error("Seller admin only. Connectez-vous avec le compte vendeur.");
  }
}

function getSecondaryApp(): FirebaseApp {
  const existing = getApps().find((a) => a.name === SECONDARY_APP);
  if (existing) return existing;
  return initializeApp(firebaseConfig, SECONDARY_APP);
}

async function getSecondaryAuth() {
  const secondaryApp = getSecondaryApp();
  const secondaryAuth = getAuth(secondaryApp);
  try {
    await setPersistence(secondaryAuth, inMemoryPersistence);
  } catch {
    /* persistence may already be set */
  }
  return secondaryAuth;
}

export type ClientAccountRow = {
  id: string;
  uid?: string;
  email?: string;
  displayName?: string;
  role?: string;
  maxResidences?: number;
  maxBuildings?: number;
  maxApartments?: number;
  whatsappEnabled?: boolean;
  createdAt?: string;
};

function authErrorMessage(e: any): string {
  const code = e?.code || "";
  if (code === "auth/email-already-in-use") {
    return "Un compte avec cet email existe déjà.";
  }
  if (code === "auth/weak-password") {
    return "Mot de passe trop faible (6 caractères min).";
  }
  if (code === "auth/invalid-email") {
    return "Email invalide.";
  }
  if (code === "auth/too-many-requests") {
    return "Trop de tentatives. Réessayez dans quelques minutes.";
  }
  if (code === "auth/network-request-failed") {
    return "Réseau indisponible. Vérifiez la connexion.";
  }
  if (code === "permission-denied" || /permission/i.test(String(e?.message))) {
    return "Permission Firestore refusée. Déployez les règles : npm run deploy:rules";
  }
  return e?.message || code || "Une erreur est survenue";
}

function buildClientProfile(input: {
  uid: string;
  email: string;
  displayName: string;
  maxResidences: number;
  maxBuildings: number;
  maxApartments: number;
  whatsappEnabled: boolean;
}) {
  return {
    uid: input.uid,
    email: input.email,
    displayName: input.displayName,
    role: "client" as const,
    language: "fr",
    includeRent: true,
    allowPDFForLate: false,
    financialGoal: { amount: 10000, period: "monthly", type: "revenue" },
    lastNotificationSeenAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    maxResidences: input.maxResidences,
    maxBuildings: input.maxBuildings,
    maxApartments: input.maxApartments,
    // Always store real boolean so sidebar toggles reliably
    whatsappEnabled: input.whatsappEnabled === true,
    whatsapp: input.whatsappEnabled === true,
    residenceCount: 0,
    buildingCount: 0,
    apartmentCount: 0,
    createdBy: auth.currentUser!.uid,
  };
}

export async function createClientAccount(input: {
  displayName: string;
  email: string;
  password: string;
  maxResidences: number;
  maxBuildings: number;
  maxApartments: number;
  whatsappEnabled: boolean;
}) {
  assertSellerSession();
  const email = input.email.toLowerCase().trim();
  const displayName = input.displayName.trim();
  if (!displayName || displayName.length < 2) {
    throw new Error("Nom du client requis (2 caractères min).");
  }
  if (!isValidEmail(email)) {
    throw new Error("Email invalide.");
  }
  if (!input.password || input.password.length < 6) {
    throw new Error("Mot de passe : 6 caractères minimum.");
  }
  if ((SELLER_ADMIN_EMAILS as readonly string[]).includes(email)) {
    throw new Error("Impossible de créer un compte avec l'email vendeur.");
  }

  const maxResidences = parsePlanCap(input.maxResidences, "Max résidences");
  const maxBuildings = parsePlanCap(input.maxBuildings, "Max immeubles");
  const maxApartments = parsePlanCap(input.maxApartments, "Max appartements");
  const whatsappEnabled = input.whatsappEnabled === true;

  const secondaryAuth = await getSecondaryAuth();
  let uid = "";
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      input.password
    );
    uid = cred.user.uid;
    await updateProfile(cred.user, { displayName });

    const profile = buildClientProfile({
      uid,
      email,
      displayName,
      maxResidences,
      maxBuildings,
      maxApartments,
      whatsappEnabled,
    });

    // Critical: profile must exist before client first login (seller auth writes it)
    await setDoc(doc(db, "users", uid), profile, { merge: true });
    return { uid, email, displayName, profile };
  } catch (e) {
    // If Auth user was created but profile write failed, retry profile once
    if (uid && auth.currentUser) {
      try {
        const profile = buildClientProfile({
          uid,
          email,
          displayName,
          maxResidences,
          maxBuildings,
          maxApartments,
          whatsappEnabled,
        });
        await setDoc(doc(db, "users", uid), profile, { merge: true });
        return { uid, email, displayName, profile };
      } catch (e2) {
        throw new Error(
          `Compte Auth créé (${email}) mais profil incomplet : ${authErrorMessage(e2)}. Réessayez « Enregistrer » sur ce client.`
        );
      }
    }
    throw new Error(authErrorMessage(e));
  } finally {
    try {
      await signOut(secondaryAuth);
    } catch {
      /* ignore */
    }
  }
}

/** Spark-compatible: sends Firebase password-reset email. */
export async function sendClientPasswordReset(email: string) {
  assertSellerSession();
  const target = email.toLowerCase().trim();
  if (!isValidEmail(target)) throw new Error("Email invalide.");
  try {
    await sendPasswordResetEmail(auth, target);
    return { ok: true };
  } catch (e) {
    throw new Error(authErrorMessage(e));
  }
}

export async function updateClientPlan(input: {
  uid: string;
  displayName?: string;
  maxResidences?: number;
  maxBuildings?: number;
  maxApartments?: number;
  whatsappEnabled?: boolean;
}) {
  assertSellerSession();
  const uid = input.uid.trim();
  if (!uid) throw new Error("uid requis.");

  const patch: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
    role: "client",
  };
  if (input.displayName !== undefined) {
    const displayName = input.displayName.trim();
    if (displayName.length < 2) throw new Error("Nom trop court.");
    patch.displayName = displayName;
  }
  if (input.maxResidences !== undefined) {
    patch.maxResidences = parsePlanCap(input.maxResidences, "Max résidences");
  }
  if (input.maxBuildings !== undefined) {
    patch.maxBuildings = parsePlanCap(input.maxBuildings, "Max immeubles");
  }
  if (input.maxApartments !== undefined) {
    patch.maxApartments = parsePlanCap(input.maxApartments, "Max appartements");
  }
  if (input.whatsappEnabled !== undefined) {
    const on = input.whatsappEnabled === true;
    patch.whatsappEnabled = on;
    // Redundant field in case of older clients / cache quirks
    patch.whatsapp = on;
  }

  try {
    const ref = doc(db, "users", uid);
    await setDoc(ref, patch, { merge: true });
    // Prefer server read for verification
    let saved: Record<string, any> = {};
    try {
      const { getDocFromServer } = await import("firebase/firestore");
      const snap = await getDocFromServer(ref);
      saved = snap.exists() ? snap.data() || {} : {};
    } catch {
      const snap = await getDoc(ref);
      saved = snap.exists() ? snap.data() || {} : {};
    }
    const waOn =
      saved.whatsappEnabled === true ||
      saved.whatsapp === true ||
      saved.whatsappEnabled === 1;
    if (input.whatsappEnabled !== undefined && waOn !== (input.whatsappEnabled === true)) {
      throw new Error(
        "WhatsApp non enregistré sur ce compte. Vérifiez npm run deploy:rules puis réessayez."
      );
    }
    return {
      uid,
      ...saved,
      whatsappEnabled: waOn,
    };
  } catch (e) {
    throw new Error(authErrorMessage(e));
  }
}

/** One-click WhatsApp on/off - writes + verifies on the client account doc. */
export async function setClientWhatsApp(uid: string, enabled: boolean) {
  return updateClientPlan({ uid, whatsappEnabled: enabled === true });
}

export async function listClientAccounts(): Promise<ClientAccountRow[]> {
  assertSellerSession();
  try {
    const snap = await getDocs(collection(db, "users"));
    return snap.docs
      .map((d) => {
        const data = d.data() as any;
        const role = data.role || "client";
        return {
          id: d.id,
          uid: d.id,
          ...data,
          role,
          whatsappEnabled: data.whatsappEnabled === true || data.whatsapp === true,
          maxResidences: data.maxResidences,
          maxBuildings: data.maxBuildings,
          maxApartments: data.maxApartments,
        } as ClientAccountRow;
      })
      .filter((u) => {
        const email = String(u.email || "").toLowerCase();
        if (isSellerAdmin(email)) return false;
        if (u.role === "sellerAdmin") return false;
        return true;
      })
      .sort((a, b) =>
        String(a.email || "").localeCompare(String(b.email || ""))
      );
  } catch (e) {
    throw new Error(authErrorMessage(e));
  }
}
