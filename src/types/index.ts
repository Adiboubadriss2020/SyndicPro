export type PaymentStatus = "Paid" | "Unpaid" | "Late" | "Expected";
export type PaymentFrequency = "Monthly" | "Yearly";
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

export interface Incident {
  id: string;
  description: string;
  category: string;
  targetId: string;
  status: IncidentStatus;
  priority: Priority;
  reportedDate: string;
}

export interface Residence {
  id: string;
  name: string;
  address: string; // Added address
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
}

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
}

export interface Apartment {
  id: string;
  buildingId: string;
  unitNumber: string;
  floor: number;
  status: "Occupied" | "Vacant";
  tenantName?: string;
  tenantContact?: string;
  paymentFrequency: PaymentFrequency;
  monthlyFee: number;
  yearlyFee: number;
  // Split fees feature
  hasSplitFees: boolean;
  syndicFees: number; // Frais Syndic
  rentFees: number; // Loyer

  customFields?: Record<string, string>;
  contractStartDate?: string;
  contractEndDate?: string;
  contractFileUri?: string;
}

export interface Payment {
  id: string;
  apartmentId: string;
  amount: number;
  period: string; // e.g., "January 2026" or "2026"
  date: string;
  status: PaymentStatus;
  type: PaymentFrequency;
  createdAt?: string; // High-resolution timestamp for notification badge
}

export interface Service {
  id: string;
  name: string;
  category: ServiceCategory;
  contactPerson: string;
  phone: string;
  cost: number;
  schedule?: string;
  targetId: string; // Residence or Building ID
  isActive: boolean;
}

export interface Charge {
  id: string;
  name: string;
  category: string;
  amount: number;
  date: string;
  targetId: string; // Residence or Building ID
  description?: string;
  createdAt?: string; // High-resolution timestamp for notification badge
}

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
