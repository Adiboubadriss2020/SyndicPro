export type PaymentStatus = "Paid" | "Unpaid" | "Late" | "Expected";
export type PaymentFrequency = "Monthly" | "Yearly";
export type TargetType = "residence" | "building" | "apartment";
export type ServiceCategory =
  | "Security"
  | "Maintenance"
  | "Lift"
  | "Electrical"
  | "Plumbing"
  | "Cleaning"
  | "Gardener"
  | "Other";
export type IncidentStatus = "Pending" | "In Progress" | "Resolved" | "Closed";
export type Priority = "Low" | "Medium" | "High" | "Urgent";
export type PaymentMethod = "Cash" | "Virement" | "Chèque" | "Autre";

// ──────────────────────────────────────────────
// User Profile (stored in Firestore users/{uid})
// ──────────────────────────────────────────────
export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: "admin";
  phone?: string;
  photoURL?: string;
  language: string;
  includeRent: boolean;
  financialGoal: FinancialGoalPref;
  lastNotificationSeenAt: string;
  initialCapital?: number;
  allowPDFForLate: boolean;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface FinancialGoalPref {
  amount: number;
  period: "monthly" | "yearly";
  type: "revenue" | "profit";
}

// ──────────────────────────────────────────────
// Incident
// ──────────────────────────────────────────────
export interface Incident {
  id: string;
  description: string;
  category: string;
  targetId: string;
  targetType: TargetType; // NEW — "residence" | "building" | "apartment"
  status: IncidentStatus;
  priority: Priority;
  reportedDate: string;
  resolvedDate?: string;      // NEW
  reportedBy?: string;        // NEW
  assignedTo?: string;        // NEW
  estimatedCost?: number;     // NEW
  actualCost?: number;        // NEW
  notes?: string;             // NEW
  attachments?: string[];     // NEW — Firebase Storage URLs
  createdAt?: string;
  updatedAt?: string;
}

// ──────────────────────────────────────────────
// Residence
// ──────────────────────────────────────────────
export interface Residence {
  id: string;
  ownerId?: string;           // NEW — FK → users.uid
  name: string;
  address: string;
  description?: string;
  totalBuildings: number;
  totalApartments: number;
  occupancyRate: number;
  actualBuildingsCount?: number;
  actualApartmentsCount?: number;
  image?: any;
  color?: string;
  defaultSyndicAmount?: number;
  customFields?: Record<string, string>;
  createdAt?: string;         // NEW
  updatedAt?: string;         // NEW
}

// ──────────────────────────────────────────────
// Building
// ──────────────────────────────────────────────
export interface Building {
  id: string;
  residenceId: string;
  residenceName?: string;
  name: string;
  address: string;
  constructionYear?: number;
  floors: number;
  totalApartments: number;
  constructionDetails?: string;
  managerName?: string;
  managerPhone?: string;
  assignedServices: string[]; // IDs of services
  actualApartmentsCount?: number;
  image?: any;
  color?: string;
  syndicAmount: number;
  createdAt?: string;         // NEW
  updatedAt?: string;         // NEW
}

// ──────────────────────────────────────────────
// Apartment
// ──────────────────────────────────────────────
export type UnitType = "appartement" | "bureau";

export interface Apartment {
  id: string;
  buildingId: string;
  unitNumber: string;
  floor: number;
  unitType?: UnitType;    // NEW — "appartement" (default) | "bureau"
  status: "Occupied" | "Vacant";
  tenantName?: string;
  tenantContact?: string;
  tenantEmail?: string;       // NEW
  tenantNationalId?: string;  // NEW — CIN / Passport
  paymentFrequency: PaymentFrequency;
  monthlyFee: number;
  yearlyFee: number;
  // Split fees feature
  hasSplitFees: boolean;
  syndicFees: number;         // Frais Syndic
  rentFees: number;           // Loyer
  customFields?: Record<string, string>;
  contractStartDate?: string;
  contractEndDate?: string;
  contractFileUri?: string;
  notes?: string;             // NEW
  createdAt?: string;         // NEW
  updatedAt?: string;         // NEW
}

// ──────────────────────────────────────────────
// Payment
// ──────────────────────────────────────────────
export interface Payment {
  id: string;
  apartmentId: string;
  amount: number;
  period: string;             // e.g., "Janvier 2026" or "2026"
  date: string;
  status: PaymentStatus;
  type: PaymentFrequency;
  paymentMethod?: PaymentMethod; // NEW — Cash / Virement / Chèque
  receiptNumber?: string;     // NEW — quittance number
  notes?: string;             // NEW
  receivedBy?: string;        // NEW — who recorded the payment
  createdAt?: string;         // High-resolution timestamp for notification badge
  updatedAt?: string;         // NEW
}

// ──────────────────────────────────────────────
// Service
// ──────────────────────────────────────────────
export interface Service {
  id: string;
  name: string;
  category: ServiceCategory;
  contactPerson: string;
  phone: string;
  email?: string;             // NEW
  cost: number;
  schedule?: string;
  targetId: string;           // Residence or Building ID
  targetType: TargetType;     // NEW — "residence" | "building"
  isActive: boolean;
  contractStart?: string;     // NEW — service contract start date
  contractEnd?: string;       // NEW — service contract end date
  notes?: string;             // NEW
  createdAt?: string;         // NEW
  updatedAt?: string;         // NEW
}

// ──────────────────────────────────────────────
// Charge
// ──────────────────────────────────────────────
export interface Charge {
  id: string;
  name: string;
  category: string;
  amount: number;
  date: string;
  targetId: string;           // Residence or Building ID
  targetType: TargetType;     // NEW — "residence" | "building"
  description?: string;
  catalogItemId?: string;     // NEW — FK → ExpenseCatalog.id
  vendor?: string;            // NEW — supplier name
  invoiceNumber?: string;     // NEW — invoice reference
  invoiceUri?: string;        // NEW — Firebase Storage URL
  createdAt?: string;         // High-resolution timestamp for notification badge
  updatedAt?: string;         // NEW
}

// ──────────────────────────────────────────────
// Financial Summary (computed, not stored)
// ──────────────────────────────────────────────
export interface FinancialSummary {
  totalRevenue: number;
  totalOutstanding: number;
  totalExpenses: number;
  netProfit: number;
  collectionRate: number;
  latePaymentsCount: number;
  totalLateAmount: number;
  globalOccupancyRate: number;
  totalApartments: number;
}
