import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import * as functions from "firebase-functions/v1";

/**
 * Gen1 callable functions - reliable CORS for web (localhost:8081 / Expo).
 * Gen2 often surfaces as CORS failures when not deployed or invoker is private.
 */
initializeApp();

const region = functions.region("us-central1");
const SELLER_EMAILS = new Set(["oubadrissadib55@gmail.com"]);

function assertSeller(auth: { uid: string; token: { email?: string } } | undefined) {
  if (!auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required.");
  }
  const email = (auth.token.email || "").toLowerCase().trim();
  if (!SELLER_EMAILS.has(email)) {
    throw new functions.https.HttpsError("permission-denied", "Seller admin only.");
  }
  return email;
}

function asNonNegInt(value: unknown, field: string): number {
  const n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || n < -1) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      `${field} must be an integer >= -1 (-1 = unlimited).`
    );
  }
  return Math.floor(n);
}

function defaultClientProfile(input: {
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
    maxResidences: input.maxResidences,
    maxBuildings: input.maxBuildings,
    maxApartments: input.maxApartments,
    whatsappEnabled: input.whatsappEnabled,
  };
}

/** Create an empty client Auth user + Firestore profile. */
export const createClientAccount = region.https.onCall(async (data, context) => {
  assertSeller(context.auth);
  const email = String(data?.email || "")
    .toLowerCase()
    .trim();
  const password = String(data?.password || "");
  const displayName = String(data?.displayName || "").trim();
  if (!email || !password || password.length < 6) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "email and password (min 6) are required."
    );
  }
  if (!displayName) {
    throw new functions.https.HttpsError("invalid-argument", "displayName is required.");
  }
  if (SELLER_EMAILS.has(email)) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Cannot create an account for the seller email."
    );
  }

  const maxResidences = asNonNegInt(data?.maxResidences ?? 5, "maxResidences");
  const maxBuildings = asNonNegInt(data?.maxBuildings ?? 20, "maxBuildings");
  const maxApartments = asNonNegInt(data?.maxApartments ?? 100, "maxApartments");
  const whatsappEnabled = Boolean(data?.whatsappEnabled);

  const auth = getAuth();
  const db = getFirestore();

  let user;
  try {
    user = await auth.createUser({
      email,
      password,
      displayName,
      emailVerified: false,
      disabled: false,
    });
  } catch (e: any) {
    if (e?.code === "auth/email-already-exists") {
      throw new functions.https.HttpsError(
        "already-exists",
        "An account with this email already exists."
      );
    }
    throw new functions.https.HttpsError(
      "internal",
      e?.message || "Failed to create Auth user."
    );
  }

  const profile = defaultClientProfile({
    uid: user.uid,
    email,
    displayName,
    maxResidences,
    maxBuildings,
    maxApartments,
    whatsappEnabled,
  });

  await db.collection("users").doc(user.uid).set(profile, { merge: true });

  return { uid: user.uid, email, displayName, profile };
});

/** Immediately set a new password for a client. */
export const resetClientPassword = region.https.onCall(async (data, context) => {
  assertSeller(context.auth);
  const uid = String(data?.uid || "").trim();
  const newPassword = String(data?.newPassword || "");
  if (!uid || newPassword.length < 6) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "uid and newPassword (min 6) are required."
    );
  }

  const authApi = getAuth();
  const user = await authApi.getUser(uid);
  const email = (user.email || "").toLowerCase();
  if (SELLER_EMAILS.has(email)) {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Cannot reset seller password via this API."
    );
  }

  await authApi.updateUser(uid, { password: newPassword });
  return { ok: true, uid };
});

/** Update plan caps / WhatsApp / display name. */
export const updateClientPlan = region.https.onCall(async (data, context) => {
  assertSeller(context.auth);
  const uid = String(data?.uid || "").trim();
  if (!uid) {
    throw new functions.https.HttpsError("invalid-argument", "uid is required.");
  }

  const authApi = getAuth();
  const db = getFirestore();
  const user = await authApi.getUser(uid);
  if (SELLER_EMAILS.has((user.email || "").toLowerCase())) {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Cannot edit seller plan via this API."
    );
  }

  const patch: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };

  if (data?.maxResidences !== undefined) {
    patch.maxResidences = asNonNegInt(data.maxResidences, "maxResidences");
  }
  if (data?.maxBuildings !== undefined) {
    patch.maxBuildings = asNonNegInt(data.maxBuildings, "maxBuildings");
  }
  if (data?.maxApartments !== undefined) {
    patch.maxApartments = asNonNegInt(data.maxApartments, "maxApartments");
  }
  if (data?.whatsappEnabled !== undefined) {
    patch.whatsappEnabled = Boolean(data.whatsappEnabled);
  }
  if (data?.displayName !== undefined) {
    const displayName = String(data.displayName).trim();
    if (!displayName) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "displayName cannot be empty."
      );
    }
    patch.displayName = displayName;
    await authApi.updateUser(uid, { displayName });
  }

  await db.collection("users").doc(uid).set(patch, { merge: true });
  const snap = await db.collection("users").doc(uid).get();
  return { uid, ...(snap.data() || {}) };
});

/** List client accounts for the seller console. */
export const listClientAccounts = region.https.onCall(async (_data, context) => {
  assertSeller(context.auth);
  const db = getFirestore();
  const snap = await db.collection("users").get();
  const clients = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((u: any) => {
      const email = String(u.email || "").toLowerCase();
      if (SELLER_EMAILS.has(email)) return false;
      if (u.role === "sellerAdmin") return false;
      return true;
    })
    .sort((a: any, b: any) =>
      String(a.email || "").localeCompare(String(b.email || ""))
    );

  return { clients };
});

/** Ensure seller profile role is stamped (optional helper). */
export const ensureSellerProfile = region.https.onCall(async (_data, context) => {
  const email = assertSeller(context.auth);
  const uid = context.auth!.uid;
  const db = getFirestore();
  await db.collection("users").doc(uid).set(
    {
      uid,
      email,
      role: "sellerAdmin",
      whatsappEnabled: true,
      maxResidences: -1,
      maxBuildings: -1,
      maxApartments: -1,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  return { ok: true };
});
