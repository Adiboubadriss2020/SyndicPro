/** Seller allowlist */
export const SELLER_ADMIN_EMAILS = ["oubadrissadib55@gmail.com"] as const;

export function isSellerAdmin(email?: string | null): boolean {
  if (!email) return false;
  return (SELLER_ADMIN_EMAILS as readonly string[]).includes(
    email.toLowerCase().trim()
  );
}

/** WhatsApp: only explicit boolean true shows it */
export function isWhatsAppOn(
  profile?: { whatsappEnabled?: unknown; whatsapp?: unknown; email?: string | null; role?: string | null } | null,
  email?: string | null
): boolean {
  const targetEmail = email || (typeof profile?.email === 'string' ? profile.email : null);
  if (isSellerAdmin(targetEmail) || profile?.role === "sellerAdmin") return true;
  if (!profile) return false;
  const v = profile.whatsappEnabled ?? profile.whatsapp;
  return v === true || v === 1 || v === "true" || v === "1";
}

export function isWhatsAppFeatureEnabled(
  profile?: { whatsappEnabled?: unknown; whatsapp?: unknown; email?: string | null; role?: string | null } | null,
  email?: string | null
): boolean {
  return isWhatsAppOn(profile, email);
}

export function normalizeQuota(
  value: unknown,
  fallback: number = -1
): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  const i = Math.floor(n);
  if (i < -1) return fallback;
  return i;
}

/**
 * FAIL CLOSED for every non-seller account:
 * missing max → 0 (cannot create anything) until seller sets a plan.
 * Seller → missing max → unlimited (-1).
 */
export function resolveAccountQuota(
  value: unknown,
  opts?: { role?: string | null; email?: string | null }
): number {
  const seller =
    isSellerAdmin(opts?.email) || opts?.role === "sellerAdmin";
  if (seller) return normalizeQuota(value, -1);
  // client / legacy "admin" / unknown → locked if unset
  return normalizeQuota(value, 0);
}

export function parsePlanCap(value: unknown, fieldLabel: string): number {
  if (value === null || value === undefined || value === "") {
    throw new Error(`${fieldLabel} invalide (entier ≥ -1, -1 = illimité).`);
  }
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < -1) {
    throw new Error(`${fieldLabel} invalide (entier ≥ -1, -1 = illimité).`);
  }
  return Math.floor(n);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isQuotaUnlimited(max?: number | null): boolean {
  return max != null && max < 0;
}

export function canAddMore(
  currentCount: number,
  max?: number | null,
  addCount = 1
): boolean {
  if (max == null) return false; // fail closed
  if (max < 0) return true; // unlimited
  return currentCount + addCount <= max;
}

export function quotaErrorMessage(
  kind: "residences" | "buildings" | "apartments",
  max: number
): string {
  const labels = {
    residences: "résidences",
    buildings: "immeubles",
    apartments: "appartements",
  };
  if (max <= 0) {
    return `Aucune ${labels[kind]} autorisée sur ce compte. Contactez l'administrateur.`;
  }
  return `Limite atteinte : maximum ${max} ${labels[kind]} pour ce compte.`;
}

export function formatQuotaLabel(max?: number | null): string {
  if (max == null) return "0";
  if (max < 0) return "∞";
  return String(max);
}

/** Normalize role: legacy "admin" = client plan account */
export function effectiveRole(
  role?: string | null,
  email?: string | null
): "sellerAdmin" | "client" {
  if (isSellerAdmin(email) || role === "sellerAdmin") return "sellerAdmin";
  return "client";
}
