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

export const Residences: Residence[] = [
  {
    id: "res-atl",
    name: "Atlas Garden",
    address: "Bouskoura, Casablanca",
    description: "Résidence de luxe avec parcs et piscines.",
    totalBuildings: 2,
    totalApartments: 40,
    occupancyRate: 90,
    color: "#4CAF50",
    defaultSyndicAmount: 700,
  },
  {
    id: "res-mar",
    name: "Marina Bay",
    address: "La Corniche, Casablanca",
    description: "Vues mer exceptionnelles et services premium.",
    totalBuildings: 1,
    totalApartments: 25,
    occupancyRate: 85,
    color: "#2196F3",
    defaultSyndicAmount: 1200,
  },
  {
    id: "res-grn",
    name: "Green View",
    address: "Ain Chock, Casablanca",
    description: "Quartier calme et familial avec espaces verts.",
    totalBuildings: 1,
    totalApartments: 20,
    occupancyRate: 75,
    color: "#8BC34A",
    defaultSyndicAmount: 400,
  },
];

export const Buildings: Building[] = [
  {
    id: "bld-atl-a",
    residenceId: "res-atl",
    name: "Immeuble Atlas A",
    address: "Bouskoura, Casablanca",
    floors: 5,
    totalApartments: 20,
    assignedServices: ["srv-1"],
    syndicAmount: 700, // Matching default
  },
  {
    id: "bld-atl-b",
    residenceId: "res-atl",
    name: "Immeuble Atlas B",
    address: "Bouskoura, Casablanca",
    floors: 5,
    totalApartments: 20,
    assignedServices: ["srv-1"],
    syndicAmount: 900, // Overriding default
  },
  {
    id: "bld-mar-1",
    residenceId: "res-mar",
    name: "Marina Tower 1",
    address: "La Corniche, Casablanca",
    floors: 10,
    totalApartments: 25,
    assignedServices: ["srv-2"],
    syndicAmount: 1200,
  },
  {
    id: "bld-grn-1",
    residenceId: "res-grn",
    name: "Green Block 1",
    address: "Ain Chock, Casablanca",
    floors: 4,
    totalApartments: 20,
    assignedServices: ["srv-3"],
    syndicAmount: 400,
  },
];

export const Apartments: Apartment[] = [
  // Atlas A - Normal Monthly, On-time (Active)
  {
    id: "apt-101",
    buildingId: "bld-atl-a",
    unitNumber: "101",
    floor: 1,
    status: "Occupied",
    tenantName: "Mehdi Alami",
    tenantContact: "+212 600 112233",
    paymentFrequency: "Monthly",
    monthlyFee: 700,
    yearlyFee: 8400,
    hasSplitFees: false,
    syndicFees: 700,
    rentFees: 0,
    contractStartDate: "2024-01-01",
    contractEndDate: "2026-12-31", // Extended to be active
  },
  // Atlas A - Normal Monthly, Late (Active, Expiring soon)
  {
    id: "apt-102",
    buildingId: "bld-atl-a",
    unitNumber: "102",
    floor: 1,
    status: "Occupied",
    tenantName: "Sara Bennani",
    tenantContact: "+212 600 445566",
    paymentFrequency: "Monthly",
    monthlyFee: 700,
    yearlyFee: 8400,
    hasSplitFees: false,
    syndicFees: 700,
    rentFees: 0,
    contractStartDate: "2024-02-01",
    contractEndDate: "2026-02-15", // Expiring soon
  },
  // Atlas B - Overridden Fee (Expired)
  {
    id: "apt-201",
    buildingId: "bld-atl-b",
    unitNumber: "201",
    floor: 2,
    status: "Occupied",
    tenantName: "Omar Tazi",
    tenantContact: "+212 600 778899",
    paymentFrequency: "Monthly",
    monthlyFee: 900,
    yearlyFee: 10800,
    hasSplitFees: false,
    syndicFees: 900,
    rentFees: 0,
    contractStartDate: "2024-01-05",
    contractEndDate: "2025-01-05", // Expired
  },
  // Marina - Split Fees
  {
    id: "apt-301",
    buildingId: "bld-mar-1",
    unitNumber: "301",
    floor: 3,
    status: "Occupied",
    tenantName: "Leila Radi",
    tenantContact: "+212 600 001122",
    paymentFrequency: "Monthly",
    monthlyFee: 6200,
    yearlyFee: 74400,
    hasSplitFees: true,
    syndicFees: 1200,
    rentFees: 5000,
    contractStartDate: "2024-01-10",
    contractEndDate: "2025-01-10",
  },
  // Green View - Yearly Payment
  {
    id: "apt-401",
    buildingId: "bld-grn-1",
    unitNumber: "401",
    floor: 4,
    status: "Occupied",
    tenantName: "Youssef Zairi",
    tenantContact: "+212 600 334455",
    paymentFrequency: "Yearly",
    monthlyFee: 400,
    yearlyFee: 4800,
    hasSplitFees: false,
    syndicFees: 400,
    rentFees: 0,
    contractStartDate: "2024-01-01",
    contractEndDate: "2026-02-28", // Expiring soon (Today is Feb 4)
  },
  // Vacant
  {
    id: "apt-501",
    buildingId: "bld-grn-1",
    unitNumber: "501",
    floor: 5,
    status: "Vacant",
    paymentFrequency: "Monthly",
    monthlyFee: 400,
    yearlyFee: 4800,
    hasSplitFees: false,
    syndicFees: 400,
    rentFees: 0,
  },
];

export const Payments: Payment[] = [
  // Paid for Jan 2026 (Apt 101 is active)
  {
    id: "pay-1",
    apartmentId: "apt-101",
    amount: 700,
    period: "Janvier 2026",
    date: "2026-01-02",
    status: "Paid",
    type: "Monthly",
  },
  // Paid for Feb 2026 (Apt 101 is active)
  {
    id: "pay-2",
    apartmentId: "apt-101",
    amount: 700,
    period: "Février 2026",
    date: "2026-02-01",
    status: "Paid",
    type: "Monthly",
  },
  // Apt 102 is active and expiring soon (Feb 15), paid Jan 2026
  {
    id: "pay-3",
    apartmentId: "apt-102",
    amount: 700,
    period: "Janvier 2026",
    date: "2026-01-05",
    status: "Paid",
    type: "Monthly",
  },
  // Yearly payment for Apt 401 (Expiring soon)
  {
    id: "pay-4",
    apartmentId: "apt-401",
    amount: 4800,
    period: "Année 2026",
    date: "2026-01-01",
    status: "Paid",
    type: "Yearly",
  },
];

export const Services: Service[] = [
  {
    id: "srv-1",
    name: "Sécurité Atlas",
    category: "Security",
    contactPerson: "Ahmed",
    phone: "+212 611 000000",
    cost: 5000,
    targetId: "res-atl",
    targetType: "residence",
    isActive: true,
  },
  {
    id: "srv-2",
    name: "Nettoyage Marina",
    category: "Maintenance",
    contactPerson: "Fatima",
    phone: "+212 611 111111",
    cost: 3000,
    targetId: "res-mar",
    targetType: "residence",
    isActive: true,
  },
  {
    id: "srv-3",
    name: "Jardinage Green",
    category: "Maintenance",
    contactPerson: "Hassan",
    phone: "+212 611 222222",
    cost: 2000,
    targetId: "res-grn",
    targetType: "residence",
    isActive: true,
  },
];

export const Charges: Charge[] = [
  {
    id: "chg-1",
    name: "Électricité Communs Atlas",
    category: "Utilities",
    amount: 1500,
    date: "2026-01-15",
    targetId: "res-atl",
    targetType: "residence",
    description: "Consommation Janvier",
  },
];

export const Incidents: Incident[] = [
  {
    id: "inc-1",
    description: "Fuite d'eau garage",
    category: "Plumbing",
    targetId: "bld-atl-a",
    targetType: "building",
    status: "Resolved",
    priority: "Medium",
    reportedDate: "2026-01-10",
  },
];

export const Financials: FinancialSummary = {
  totalRevenue: 520000,
  totalOutstanding: 45000,
  totalExpenses: 80000,
  netProfit: 440000,
  collectionRate: 92,
  latePaymentsCount: 3,
  totalLateAmount: 2100,
  globalOccupancyRate: 83,
  totalApartments: 85,
};
