import * as XLSX from 'xlsx';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Alert, Platform } from 'react-native';
import i18n from '../i18n';
import { Apartment, Building, Residence, PaymentMethod } from '../types';
import { defaultContractEndDate } from './paymentHelper';

export type ExcelImportType = 'residences' | 'buildings' | 'apartments';

export interface ExcelImportResult<T> {
  items: T[];
  errors: string[];
  duplicates: string[];
  skippedEmpty: number;
}

export interface ResidenceImportContext {
  residences: Residence[];
}

export interface BuildingImportContext {
  residences: Residence[];
  buildings: Building[];
  fallbackResidenceId?: string;
  defaultAddress?: string;
  defaultSyndicAmount?: number;
  /** When set, import cannot exceed this many buildings in the target residence. */
  capacityLimit?: number;
  existingCount?: number;
}

export interface ApartmentImportContext {
  buildings: Building[];
  apartments: Apartment[];
  fallbackBuildingId?: string;
  preferredPaymentMethod?: PaymentMethod;
  /** Syndic amount from the add form (monthly). Used when Excel has no price, or checkbox is off. */
  formSyndicAmount?: number;
  /**
   * true: Excel Frais / Montant Syndic is the syndic amount per row (empty cells → form amount).
   * false: ignore Excel prices and apply formSyndicAmount to every apartment.
   */
  useExcelSyndicAmount?: boolean;
}

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_INDIC = '۰۱۲۳۴۵۶۷۸۹';

/**
 * Normalizes headers/values for FR / EN / Darija (latin + arabic).
 * Keeps latin letters, digits, and Arabic letters.
 */
export const cleanKey = (s: string): string => {
  if (s === null || s === undefined) return '';
  return toLatinDigits(s.toString())
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]/g, '');
};

const GROUND_FLOOR_KEYS = new Set(
  [
    'rdc', 'rc', 'rez', 'rezdechaussee', 'rezdechaussee', 'ground', 'groundfloor', 'gf',
    '0', 'ارضي', 'الأرضي', 'ارضى', 'السفلي', 'سفلي',
  ].map(cleanKey)
);

export function toLatinDigits(value: string): string {
  return value
    .split('')
    .map((ch) => {
      const a = ARABIC_INDIC.indexOf(ch);
      if (a >= 0) return String(a);
      const p = PERSIAN_INDIC.indexOf(ch);
      if (p >= 0) return String(p);
      return ch;
    })
    .join('');
}

export function cellText(value: any): string {
  if (value === undefined || value === null) return '';
  return toLatinDigits(String(value)).trim();
}

export function isBlank(value: any): boolean {
  return cellText(value) === '';
}

/**
 * Gets value from row case-insensitively, accent-insensitively, space-insensitively.
 * Matches FR / EN / Darija aliases. Empty cells return defaultValue.
 */
export const getRowValue = (row: any, aliases: string[], defaultValue: any = '') => {
  if (!row) return defaultValue;
  const found = findRowValue(row, aliases);
  if (found === undefined) return defaultValue;
  return found;
};

function findRowValue(row: any, aliases: string[]): any | undefined {
  const cleanedAliases = aliases.map(cleanKey).filter(Boolean);
  const aliasSet = new Set(cleanedAliases);
  const keys = Object.keys(row || {});

  for (const key of keys) {
    if (aliasSet.has(cleanKey(key))) {
      const val = row[key];
      if (val === undefined || val === null || cellText(val) === '') return undefined;
      return val;
    }
  }

  // Longest-alias contains match (avoids "nom" stealing "nom_locataire")
  const sorted = [...cleanedAliases].sort((a, b) => b.length - a.length);
  for (const alias of sorted) {
    if (alias.length < 4) continue;
    for (const key of keys) {
      const ck = cleanKey(key);
      if (ck === alias || ck.includes(alias) || alias.includes(ck)) {
        if (Math.min(ck.length, alias.length) / Math.max(ck.length, alias.length) < 0.5 && !ck.includes(alias) && !alias.includes(ck)) {
          continue;
        }
        if (ck.includes(alias) || alias.includes(ck)) {
          const val = row[key];
          if (val === undefined || val === null || cellText(val) === '') return undefined;
          return val;
        }
      }
    }
  }
  return undefined;
}

const RESIDENCE_FIELDS: Record<string, string[]> = {
  name: [
    'nom', 'name', 'residence', 'nomresidence', 'nom_residence', 'smiya', 'smia', 'ism',
    'اسم', 'إسم', 'سمية', 'إقامة', 'اقامة', 'ريزيدانس', 'اسمالإقامة', 'إسمالإقامة',
  ],
  address: [
    'adresse', 'address', 'localisation', 'localite', 'lieu', 'blasa', 'adres', '3onwan',
    'عنوان', 'العنوان', 'بلاصة', 'عنوانالإقامة',
  ],
  description: ['description', 'desc', 'details', 'commentaire', 'wasf', 'وصف', 'تفاصيل'],
  totalBuildings: [
    'immeubles', 'buildings', 'totalbuildings', 'total_immeubles', 'nb_immeubles',
    'nombre_immeubles', '3imarat', 'عمارات', 'العمارات', 'بنايات', 'عددالعمارات',
  ],
};

const BUILDING_FIELDS: Record<string, string[]> = {
  name: [
    'nom', 'name', 'immeuble', 'building', 'nom_immeuble', 'nomimmeuble', 'batiment',
    'imobil', '3imara', 'عمارة', 'العمارة', 'إيموبيل', 'ايموبيل', 'بناية', 'اسمالعمارة', 'سميةالعمارة',
  ],
  residenceName: [
    'nom_residence', 'nomresidence', 'residence', 'residence_name', 'residencename',
    'إقامة', 'اقامة', 'ريزيدانس', 'اسمالإقامة',
  ],
  address: ['adresse', 'address', 'localisation', 'blasa', 'عنوان', 'العنوان', 'بلاصة'],
  floors: [
    'etages', 'étages', 'floors', 'nb_etages', 'nbetages', 'nombre_etages',
    'etage', 'étage', 'floor',
    'طوابق', 'الطوابق', 'عددالطوابق', 'اطباق', 'طابق',
  ],
  totalApartments: [
    'appartements', 'apartments', 'units', 'nb_appartements', 'nombre_appartements',
    'شقق', 'الشقق', 'عددالشقق', 'آبارتمون',
  ],
  managerName: ['gestionnaire', 'manager', 'managername', 'nom_gestionnaire', 'مسير', 'المسير'],
  managerPhone: ['contact', 'phone', 'telephone', 'tel', 'gsm', 'portable', 'هاتف', 'نمر', 'تليفون'],
  syndicAmount: [
    'syndic', 'syndicfees', 'syndic_fees', 'syndicamount', 'syndic_amount',
    'frais', 'frais_syndic', 'fraissyndic', 'واجبات', 'فلوس', 'سانديك',
  ],
};

const APARTMENT_FIELDS: Record<string, string[]> = {
  buildingName: [
    'immeuble', 'building', 'nom_immeuble', 'nomimmeuble', 'batiment',
    'imobil', '3imara',
    'عمارة', 'العمارة', 'إيموبيل', 'ايموبيل', 'بناية',
  ],
  unitNumber: [
    'numero', 'numero_appartement', 'unit', 'appartement', 'apt', 'number',
    'nmer', 'raqm', 'شقة', 'الشقة', 'رقم', 'رقمالشقة', 'نمرة', 'آبارتمون', 'ابارتمون', 'appartementnumero',
  ],
  tenantName: [
    'locataire', 'tenant', 'nom_locataire', 'nomlocataire', 'occupant', 'kari',
    'كاري', 'الكاري', 'ساكن', 'مكاري', 'اسمالكاري',
  ],
  tenantContact: [
    'contact', 'phone', 'telephone', 'tel', 'gsm', 'gsmlocataire', 'portable',
    'هاتف', 'نمر', 'تليفون', 'هاتفالكاري',
  ],
  floor: [
    'etage', 'étage', 'floor', 'niveau', 'etaj', 'tabiq',
    'طابق', 'الطابق', 'إطاج', 'اطاج', 'إيطاج',
  ],
  frequency: [
    'frequence', 'frequence_paiement', 'frequencepaiement', 'frequency', 'periodicite',
    'تكرار', 'شهري', 'سنوي', 'دورية',
  ],
  fee: [
    'frais', 'fee', 'amount', 'syndic', 'frais_syndic', 'syndicfees', 'syndic_fees',
    'montant_syndic', 'montantsyndic', 'syndic_montant', 'syndicmontant',
    'montant syndic', 'prix_syndic', 'prixsyndic',
    'واجبات', 'فلوس', 'ثمن', 'سانديك', 'مبلغ',
  ],
  syndicFees: ['syndic_fees', 'syndicfees', 'frais_syndic', 'montant_syndic', 'montantsyndic'],
  rentFees: ['rent_fees', 'rentfees', 'loyer', 'rent', 'كراء'],
  contractStart: [
    'debut_contrat', 'debutcontrat', 'contract_start', 'contractstart', 'date_debut',
    'contract_start_date', 'start_date',
  ],
  contractEnd: [
    'fin_contrat', 'fincontrat', 'contract_end', 'contractend', 'date_fin',
    'contract_end_date', 'date_fin_contrat',
  ],
};

function fieldForHeader(header: string, type: ExcelImportType): string | null {
  const map = type === 'residences' ? RESIDENCE_FIELDS : type === 'buildings' ? BUILDING_FIELDS : APARTMENT_FIELDS;
  const cleaned = cleanKey(header);
  if (!cleaned) return null;

  const exactOnly = type === 'apartments'
    ? new Set(['floor', 'unitNumber'])
    : type === 'buildings'
      ? new Set(['floors', 'name'])
      : new Set(['name']);

  let best: { field: string; aliasLen: number } | null = null;
  for (const [field, aliases] of Object.entries(map)) {
    for (const alias of aliases) {
      const ca = cleanKey(alias);
      if (!ca) continue;
      if (cleaned === ca) {
        if (!best || ca.length > best.aliasLen) best = { field, aliasLen: ca.length };
      }
    }
  }
  if (best) return best.field;

  for (const [field, aliases] of Object.entries(map)) {
    if (exactOnly.has(field)) continue;
    for (const alias of aliases) {
      const ca = cleanKey(alias);
      if (ca.length < 4) continue;
      if (cleaned.includes(ca)) {
        if (!best || ca.length > best.aliasLen) best = { field, aliasLen: ca.length };
      }
    }
  }
  return best?.field ?? null;
}

function detectHeaderRow(aoa: any[][], type: ExcelImportType): number {
  let bestIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(aoa.length, 12);
  for (let i = 0; i < maxScan; i++) {
    const row = aoa[i] || [];
    const mapped = new Set<string>();
    for (const cell of row) {
      const field = fieldForHeader(cellText(cell), type);
      if (field) mapped.add(field);
    }
    const score = mapped.size;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestScore >= 1 ? bestIdx : 0;
}

function aoaToMappedRows(aoa: any[][], type: ExcelImportType): { rows: Record<string, any>[]; headerOk: boolean } {
  if (!aoa.length) return { rows: [], headerOk: false };
  const headerIdx = detectHeaderRow(aoa, type);
  const headerRow = (aoa[headerIdx] || []).map((c) => cellText(c));
  const colToField: Array<string | null> = headerRow.map((h) => fieldForHeader(h, type));
  const mappedCount = colToField.filter(Boolean).length;
  if (mappedCount < 1) return { rows: [], headerOk: false };

  const rows: Record<string, any>[] = [];
  for (let r = headerIdx + 1; r < aoa.length; r++) {
    const raw = aoa[r] || [];
    const obj: Record<string, any> = { __excelRow: r + 1 };
    colToField.forEach((field, c) => {
      if (!field) return;
      if (obj[field] !== undefined && !isBlank(obj[field])) return;
      obj[field] = raw[c];
    });
    rows.push(obj);
  }
  return { rows, headerOk: true };
}

function workbookToAoa(workbook: XLSX.WorkBook): any[][] {
  const skip = new Set(['help', 'aide', 'liremoi', 'assistance']);
  const sheetName =
    workbook.SheetNames.find((n) => !skip.has(cleanKey(n)) && !cleanKey(n).includes('lire')) ||
    workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true }) as any[][];
}

function isRowEmpty(row: Record<string, any>): boolean {
  return Object.entries(row)
    .filter(([k]) => k !== '__excelRow')
    .every(([, v]) => isBlank(v));
}

function parseIntStrict(value: any): number | null {
  if (isBlank(value)) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  const t = cellText(value).replace(/\s/g, '').replace(',', '.');
  const n = parseInt(t, 10);
  return Number.isFinite(n) ? n : null;
}

function parseFloatStrict(value: any): number | null {
  if (isBlank(value)) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const t = cellText(value).replace(/\s/g, '').replace(',', '.');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

function parseFloorValue(value: any): { kind: 'missing' } | { kind: 'ok'; floor: number } | { kind: 'bad'; raw: string } {
  if (isBlank(value)) return { kind: 'missing' };
  const raw = cellText(value);
  const ck = cleanKey(raw);
  if (GROUND_FLOOR_KEYS.has(ck)) return { kind: 'ok', floor: 0 };
  const extracted = raw.replace(/[^0-9-]/g, '');
  if (extracted === '') return { kind: 'bad', raw };
  const n = parseInt(extracted, 10);
  if (!Number.isFinite(n)) return { kind: 'bad', raw };
  return { kind: 'ok', floor: n };
}

function parseFrequency(value: any): 'Monthly' | 'Yearly' | null | 'invalid' {
  if (isBlank(value)) return null;
  const ck = cleanKey(cellText(value));
  const monthly = new Set([
    'mensuel', 'mensuelle', 'monthly', 'month', 'mois', 'chhar', 'kolchhar',
    'شهري', 'شهرية', 'كلشهر', 'كلشهر', '1',
  ].map(cleanKey));
  const yearly = new Set([
    'annuel', 'annuelle', 'yearly', 'year', 'annual', 'annee', 'an', '3am',
    'سنوي', 'سنوية', 'كلعام', 'كلسنة', '12',
  ].map(cleanKey));
  if (monthly.has(ck) || ck.includes('mensuel') || ck.includes('month') || ck.includes('شهر')) return 'Monthly';
  if (yearly.has(ck) || ck.includes('annuel') || ck.includes('year') || ck.includes('سنو') || ck.includes('عام')) return 'Yearly';
  return 'invalid';
}

function parseExcelDate(value: any): string {
  if (isBlank(value)) return '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    const parsed = (XLSX.SSF as any)?.parse_date_code?.(value);
    if (parsed?.y) {
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${parsed.y}-${m}-${d}`;
    }
  }
  const t = cellText(value);
  const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  const eu = t.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})/);
  if (eu) {
    const y = eu[3].length === 2 ? `20${eu[3]}` : eu[3];
    return `${y}-${eu[2].padStart(2, '0')}-${eu[1].padStart(2, '0')}`;
  }
  return t;
}

function findByName<T extends { name: string }>(list: T[], name: string): T | undefined {
  const cleaned = cleanKey(name);
  if (!cleaned) return undefined;
  return list.find((item) => cleanKey(item.name) === cleaned);
}

export function formatImportErrors(errors: string[]): string {
  const max = 10;
  const shown = errors.slice(0, max);
  const extra = errors.length > max ? `\n… +${errors.length - max}` : '';
  return shown.join('\n') + extra;
}

export function showExcelImportErrors(errors: string[]) {
  const title = i18n.t('errors.importError');
  const msg = formatImportErrors(errors);
  if (Platform.OS === 'web' && typeof globalThis !== 'undefined' && typeof (globalThis as any).alert === 'function') {
    (globalThis as any).alert(`${title}\n\n${msg}`);
    return;
  }
  Alert.alert(title, msg);
}

async function workbookFromAsset(asset: {
  uri?: string;
  file?: File;
  base64?: string;
}): Promise<XLSX.WorkBook> {
  if (asset.file && typeof asset.file.arrayBuffer === 'function') {
    const buf = await asset.file.arrayBuffer();
    return XLSX.read(buf, { type: 'array' });
  }

  if (asset.base64) {
    const raw = asset.base64.includes('base64,')
      ? asset.base64.split('base64,')[1]
      : asset.base64;
    return XLSX.read(raw, { type: 'base64' });
  }

  if (Platform.OS === 'web' && asset.uri) {
    const response = await fetch(asset.uri);
    const arrayBuffer = await response.arrayBuffer();
    return XLSX.read(arrayBuffer, { type: 'array' });
  }

  if (!asset.uri) {
    throw new Error(i18n.t('errors.readFailedMsg'));
  }
  const b64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' as any });
  return XLSX.read(b64, { type: 'base64' });
}

export async function pickAndReadWorkbook(): Promise<XLSX.WorkBook | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
      'text/comma-separated-values',
      'application/octet-stream',
      '.xlsx',
      '.xls',
      '.csv',
    ],
    copyToCacheDirectory: true,
    base64: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  return workbookFromAsset(result.assets[0]);
}

export function parseResidenceImport(
  workbook: XLSX.WorkBook,
  ctx: ResidenceImportContext,
): ExcelImportResult<Residence> {
  const aoa = workbookToAoa(workbook);
  const { rows, headerOk } = aoaToMappedRows(aoa, 'residences');
  const errors: string[] = [];
  const duplicates: string[] = [];
  const items: Residence[] = [];
  let skippedEmpty = 0;

  if (!headerOk) {
    return { items, errors: [i18n.t('errors.excelUnrecognizedHeaders')], duplicates, skippedEmpty };
  }

  const existing = new Set(ctx.residences.map((r) => cleanKey(r.name)));
  const inFile = new Set<string>();

  rows.forEach((row) => {
    const excelRow = row.__excelRow as number;
    if (isRowEmpty(row)) {
      skippedEmpty += 1;
      return;
    }

    const name = cellText(row.name);
    if (!name) {
      errors.push(i18n.t('errors.excelMissingName', { row: excelRow }));
      return;
    }
    const address = cellText(row.address);
    if (!address) {
      errors.push(i18n.t('errors.excelMissingAddress', { row: excelRow }));
      return;
    }

    let totalBuildings = 0;
    if (!isBlank(row.totalBuildings)) {
      const n = parseIntStrict(row.totalBuildings);
      if (n === null || n < 0) {
        errors.push(i18n.t('errors.excelInvalidBuildingCount', { row: excelRow, value: cellText(row.totalBuildings) }));
        return;
      }
      totalBuildings = n;
    }

    const key = cleanKey(name);
    if (existing.has(key) || inFile.has(key)) {
      duplicates.push(name);
      return;
    }
    inFile.add(key);

    items.push({
      id: `res-bulk-${Date.now()}-${excelRow}`,
      name,
      address,
      totalBuildings,
      totalApartments: 0,
      occupancyRate: 0,
      actualBuildingsCount: 0,
      actualApartmentsCount: 0,
      description: cellText(row.description),
    });
  });

  return { items: errors.length ? [] : items, errors, duplicates, skippedEmpty };
}

export function parseBuildingImport(
  workbook: XLSX.WorkBook,
  ctx: BuildingImportContext,
): ExcelImportResult<Building> {
  const aoa = workbookToAoa(workbook);
  const { rows, headerOk } = aoaToMappedRows(aoa, 'buildings');
  const errors: string[] = [];
  const duplicates: string[] = [];
  const items: Building[] = [];
  let skippedEmpty = 0;

  if (!headerOk) {
    return { items, errors: [i18n.t('errors.excelUnrecognizedHeaders')], duplicates, skippedEmpty };
  }

  const fallbackRes = ctx.fallbackResidenceId
    ? ctx.residences.find((r) => r.id === ctx.fallbackResidenceId)
    : undefined;

  const existingByRes = new Map<string, Set<string>>();
  ctx.buildings.forEach((b) => {
    const set = existingByRes.get(b.residenceId) || new Set<string>();
    set.add(cleanKey(b.name));
    existingByRes.set(b.residenceId, set);
  });
  const inFileByRes = new Map<string, Set<string>>();
  const newCountByRes: Record<string, number> = {};

  rows.forEach((row) => {
    const excelRow = row.__excelRow as number;
    if (isRowEmpty(row)) {
      skippedEmpty += 1;
      return;
    }

    const name = cellText(row.name);
    if (!name) {
      errors.push(i18n.t('errors.excelMissingName', { row: excelRow }));
      return;
    }

    const resName = cellText(row.residenceName);
    let residence = fallbackRes;
    if (resName) {
      residence = findByName(ctx.residences, resName);
      if (!residence) {
        errors.push(i18n.t('errors.excelResidenceNotFound', { row: excelRow, name: resName }));
        return;
      }
    }
    if (!residence) {
      errors.push(i18n.t('errors.excelMissingResidence', { row: excelRow }));
      return;
    }

    if (isBlank(row.floors)) {
      errors.push(i18n.t('errors.excelInvalidFloors', { row: excelRow, value: '' }));
      return;
    }
    const floors = parseIntStrict(row.floors);
    if (floors === null || floors < 1) {
      errors.push(i18n.t('errors.excelInvalidFloors', { row: excelRow, value: cellText(row.floors) }));
      return;
    }

    let totalApartments = 0;
    if (!isBlank(row.totalApartments)) {
      const n = parseIntStrict(row.totalApartments);
      if (n === null || n < 0) {
        errors.push(i18n.t('errors.excelInvalidAptCount', { row: excelRow, value: cellText(row.totalApartments) }));
        return;
      }
      totalApartments = n;
    }

    const syndicParsed = parseFloatStrict(row.syndicAmount);
    if (!isBlank(row.syndicAmount) && syndicParsed === null) {
      errors.push(i18n.t('errors.excelInvalidFee', { row: excelRow, value: cellText(row.syndicAmount) }));
      return;
    }

    const key = cleanKey(name);
    const existing = existingByRes.get(residence.id) || new Set<string>();
    const inFile = inFileByRes.get(residence.id) || new Set<string>();
    if (existing.has(key) || inFile.has(key)) {
      duplicates.push(name);
      return;
    }
    inFile.add(key);
    inFileByRes.set(residence.id, inFile);

    newCountByRes[residence.id] = (newCountByRes[residence.id] || 0) + 1;

    const address = cellText(row.address) || ctx.defaultAddress || residence.address || '';
    items.push({
      id: `bld-bulk-${Date.now()}-${excelRow}`,
      residenceId: residence.id,
      residenceName: residence.name,
      name,
      address,
      floors,
      totalApartments,
      managerName: cellText(row.managerName),
      managerPhone: cellText(row.managerPhone),
      assignedServices: [],
      syndicAmount: syndicParsed ?? ctx.defaultSyndicAmount ?? residence.defaultSyndicAmount ?? 0,
    });
  });

  // Capacity: planned buildings on the residence
  if (errors.length === 0 && items.length > 0) {
    const grouped: Record<string, Building[]> = {};
    items.forEach((b) => {
      grouped[b.residenceId] = grouped[b.residenceId] || [];
      grouped[b.residenceId].push(b);
    });
    Object.entries(grouped).forEach(([resId, list]) => {
      const res = ctx.residences.find((r) => r.id === resId);
      const limit = ctx.capacityLimit != null
        ? ctx.capacityLimit
        : (res?.totalBuildings || 0);
      const current = ctx.existingCount != null && resId === ctx.fallbackResidenceId
        ? ctx.existingCount
        : ctx.buildings.filter((b) => b.residenceId === resId).length;
      if (limit > 0 && current + list.length > limit) {
        errors.push(i18n.t('errors.excelCapacityBuildings', {
          name: res?.name || '',
          limit,
          current,
          importing: list.length,
        }));
      }
    });
  }

  return { items: errors.length ? [] : items, errors, duplicates, skippedEmpty };
}

export function parseApartmentImport(
  workbook: XLSX.WorkBook,
  ctx: ApartmentImportContext,
): ExcelImportResult<Apartment> {
  const aoa = workbookToAoa(workbook);
  const { rows, headerOk } = aoaToMappedRows(aoa, 'apartments');
  const errors: string[] = [];
  const duplicates: string[] = [];
  const items: Apartment[] = [];
  let skippedEmpty = 0;

  if (!headerOk) {
    return { items, errors: [i18n.t('errors.excelUnrecognizedHeaders')], duplicates, skippedEmpty };
  }

  const fallbackBld = ctx.fallbackBuildingId
    ? ctx.buildings.find((b) => b.id === ctx.fallbackBuildingId)
    : undefined;

  const existingUnits = new Set(
    ctx.apartments.map((a) => `${a.buildingId}-${cleanKey(a.unitNumber)}`)
  );
  const inFileUnits = new Set<string>();
  const newCountByBld: Record<string, number> = {};

  rows.forEach((row) => {
    const excelRow = row.__excelRow as number;
    if (isRowEmpty(row)) {
      skippedEmpty += 1;
      return;
    }

    // A row without a unit number is an empty apartment — never create it
    const unitNumber = cellText(row.unitNumber);
    if (!unitNumber) {
      const hasOther = !isBlank(row.buildingName) || !isBlank(row.tenantName) || !isBlank(row.floor) || !isBlank(row.fee);
      if (hasOther) {
        errors.push(i18n.t('errors.excelMissingUnit', { row: excelRow }));
      } else {
        skippedEmpty += 1;
      }
      return;
    }

    const bldName = cellText(row.buildingName);
    let building = bldName ? findByName(ctx.buildings, bldName) : undefined;
    if (!building) building = fallbackBld;
    if (!building) {
      errors.push(
        bldName
          ? i18n.t('errors.excelBuildingNotFound', { row: excelRow, name: bldName })
          : i18n.t('errors.excelMissingBuilding', { row: excelRow })
      );
      return;
    }

    const floorParsed = parseFloorValue(row.floor);
    if (floorParsed.kind === 'missing') {
      errors.push(i18n.t('errors.excelMissingFloor', { row: excelRow }));
      return;
    }
    if (floorParsed.kind === 'bad') {
      errors.push(i18n.t('errors.excelInvalidFloor', { row: excelRow, value: floorParsed.raw }));
      return;
    }
    const floor = floorParsed.floor;
    const maxFloor = building.floors || 0;
    if (floor < 0 || (maxFloor > 0 && floor > maxFloor)) {
      errors.push(i18n.t('errors.excelFloorOutOfRange', {
        row: excelRow,
        floor,
        max: maxFloor,
        building: building.name,
      }));
      return;
    }

    const freq = parseFrequency(row.frequency);
    if (freq === 'invalid') {
      errors.push(i18n.t('errors.excelInvalidFrequency', { row: excelRow, value: cellText(row.frequency) }));
      return;
    }
    const frequency: 'Monthly' | 'Yearly' = freq || 'Monthly';

    const formSyndic = ctx.formSyndicAmount != null && ctx.formSyndicAmount >= 0
      ? ctx.formSyndicAmount
      : (building.syndicAmount || 0);
    const useExcelSyndic = ctx.useExcelSyndicAmount !== false;
    const excelFeeRaw = !isBlank(row.fee) ? row.fee : row.syndicFees;
    const excelFeeParsed = parseFloatStrict(excelFeeRaw);

    let syndicMonthly = formSyndic;
    if (useExcelSyndic && !isBlank(excelFeeRaw)) {
      if (excelFeeParsed === null || excelFeeParsed < 0) {
        errors.push(i18n.t('errors.excelInvalidFee', { row: excelRow, value: cellText(excelFeeRaw) }));
        return;
      }
      syndicMonthly = frequency === 'Monthly' ? excelFeeParsed : Math.round(excelFeeParsed / 12);
    }

    const rentFeesRaw = parseFloatStrict(row.rentFees);
    const rentFees = rentFeesRaw != null && rentFeesRaw >= 0 ? rentFeesRaw : 0;
    const hasSplitFees = syndicMonthly > 0 && rentFees > 0;
    const syndicFees = syndicMonthly;
    const totalAmount = syndicFees + rentFees;

    const start = parseExcelDate(row.contractStart) || new Date().toISOString().split('T')[0];
    const end = parseExcelDate(row.contractEnd) || defaultContractEndDate(start, new Date().toISOString());
    if (start && end && end < start) {
      errors.push(i18n.t('errors.excelInvalidDates', { row: excelRow }));
      return;
    }

    const unitKey = `${building.id}-${cleanKey(unitNumber)}`;
    if (existingUnits.has(unitKey) || inFileUnits.has(unitKey)) {
      duplicates.push(`${building.name} - ${unitNumber}`);
      return;
    }
    inFileUnits.add(unitKey);
    newCountByBld[building.id] = (newCountByBld[building.id] || 0) + 1;

    const tenantName = cellText(row.tenantName);

    items.push({
      id: `apt-bulk-${Date.now()}-${excelRow}`,
      buildingId: building.id,
      unitNumber,
      tenantName,
      tenantContact: cellText(row.tenantContact),
      status: tenantName ? 'Occupied' : 'Vacant',
      floor,
      paymentFrequency: frequency,
      monthlyFee: totalAmount,
      yearlyFee: totalAmount * 12,
      hasSplitFees,
      syndicFees,
      rentFees,
      contractStartDate: start,
      contractEndDate: end,
      preferredPaymentMethod: ctx.preferredPaymentMethod,
    });
  });

  if (errors.length === 0 && items.length > 0) {
    Object.entries(newCountByBld).forEach(([bldId, count]) => {
      const bld = ctx.buildings.find((b) => b.id === bldId);
      if (!bld || !(bld.totalApartments > 0)) return;
      const current = ctx.apartments.filter((a) => a.buildingId === bldId).length;
      if (current + count > bld.totalApartments) {
        errors.push(i18n.t('errors.excelCapacityApartments', {
          name: bld.name,
          limit: bld.totalApartments,
          current,
          importing: count,
        }));
      }
    });
  }

  return { items: errors.length ? [] : items, errors, duplicates, skippedEmpty };
}

function currentLocaleKind(): 'fr' | 'en' | 'ma' {
  const loc = (i18n.locale || 'fr').toLowerCase();
  if (loc.startsWith('ma') || loc.startsWith('ar')) return 'ma';
  if (loc.startsWith('en')) return 'en';
  return 'fr';
}

/**
 * Downloads / shares Excel templates depending on Platform (Web vs Native)
 */
export const downloadTemplate = async (type: 'residences' | 'buildings' | 'apartments') => {
  const lang = currentLocaleKind();

  let headers: string[];
  let sampleRows: any[][];
  let filename: string;

  if (type === 'residences') {
    filename = lang === 'fr' ? 'modele_residences.xlsx' : lang === 'ma' ? 'namudaj_iqamat.xlsx' : 'residences_template.xlsx';
    headers = lang === 'fr'
      ? ['Nom', 'Adresse', 'Description', 'Immeubles']
      : lang === 'ma'
        ? ['سمية', 'عنوان', 'وصف', 'عمارات']
        : ['Name', 'Address', 'Description', 'Buildings'];
    sampleRows = [
      lang === 'fr'
        ? ['Résidence AL Boustane', '123 Boulevard Mohammed V, Casablanca', 'Belle résidence avec espace vert', 2]
        : lang === 'ma'
          ? ['إقامة البستان', '123 شارع محمد الخامس، الدار البيضاء', 'إقامة زوينة', 2]
          : ['Residence Al Boustane', '123 Boulevard Mohammed V, Casablanca', 'Nice residence with green space', 2],
    ];
  } else if (type === 'buildings') {
    filename = lang === 'fr' ? 'modele_immeubles.xlsx' : lang === 'ma' ? 'namudaj_imarat.xlsx' : 'buildings_template.xlsx';
    headers = lang === 'fr'
      ? ['Nom', 'Adresse', 'Etages', 'Appartements', 'Manager', 'Contact', 'Frais Syndic']
      : lang === 'ma'
        ? ['عمارة', 'عنوان', 'طوابق', 'شقق', 'مسير', 'هاتف', 'واجبات السانديك']
        : ['Name', 'Address', 'Floors', 'Apartments', 'Manager', 'Contact', 'Syndic Fees'];
    sampleRows = [
      lang === 'fr'
        ? ['Immeuble A', '123 Boulevard Mohammed V, Casablanca', 5, 20, 'Ahmed Alami', '0612345678', 500]
        : lang === 'ma'
          ? ['عمارة أ', '123 شارع محمد الخامس، الدار البيضاء', 5, 20, 'أحمد العلمي', '0612345678', 500]
          : ['Building A', '123 Boulevard Mohammed V, Casablanca', 5, 20, 'Ahmed Alami', '0612345678', 500],
    ];
  } else {
    filename = lang === 'fr' ? 'modele_appartements.xlsx' : lang === 'ma' ? 'namudaj_shaqaq.xlsx' : 'apartments_template.xlsx';
    headers = lang === 'fr'
      ? ['Immeuble', 'Appartement', 'Locataire', 'Gsm Locataire', 'Etage', 'Frequence Paiement', 'Montant Syndic']
      : lang === 'ma'
        ? ['عمارة', 'شقة', 'كاري', 'هاتف', 'طابق', 'تكرار الخلاص', 'واجبات السانديك']
        : ['Building', 'Unit', 'Tenant', 'Contact', 'Floor', 'Frequency', 'Syndic Amount'];
    sampleRows = [
      lang === 'fr'
        ? ['Immeuble A', 'A-1', 'Jean Dupont', '0622334455', 1, 'Mensuel', 500]
        : lang === 'ma'
          ? ['عمارة أ', 'A-1', 'يوسف العلوي', '0622334455', 1, 'شهري', 500]
          : ['Building A', 'A-1', 'Jean Dupont', '0622334455', 1, 'Monthly', 500],
      lang === 'fr'
        ? ['Immeuble A', 'A-2', '', '', 0, 'Mensuel', 500]
        : lang === 'ma'
          ? ['عمارة أ', 'A-2', '', '', 0, 'شهري', 500]
          : ['Building A', 'A-2', '', '', 0, 'Monthly', 500],
    ];
  }

  try {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);

    const maxCols = headers.length;
    const wscols = [];
    for (let i = 0; i < maxCols; i++) {
      wscols.push({ wch: 25 });
    }
    ws['!cols'] = wscols;

    XLSX.utils.book_append_sheet(wb, ws, 'Template');

    const helpHeaders = lang === 'en'
      ? ['Accepted column names (FR / EN / Darija)']
      : lang === 'ma'
        ? ['الخانات المقبولين (فرنسية / إنجليزية / دارجة)']
        : ['Noms de colonnes acceptés (FR / EN / Darija)'];
    const helpRows =
      type === 'residences'
        ? [
            ['Nom | Name | سمية / اسم / إقامة'],
            ['Adresse | Address | عنوان / بلاصة'],
            ['Description | Description | وصف'],
            ['Immeubles | Buildings | عمارات'],
          ]
        : type === 'buildings'
          ? [
              ['Nom | Name | عمارة / سمية'],
              ['Etages | Floors | طوابق'],
              ['Appartements | Apartments | شقق'],
              ['Adresse | Address | عنوان'],
            ]
          : [
              ['Immeuble | Building | عمارة'],
              ['Appartement | Unit | شقة / رقم'],
              ['Etage | Floor | طابق  (RDC / 0 … max étages de l’immeuble)'],
              ['Locataire | Tenant | كاري'],
              ['Frequence | Frequency | شهري / سنوي / Mensuel / Yearly'],
              lang === 'en'
                ? ['Syndic Amount | Montant Syndic | واجبات السانديك  (optional — otherwise the form amount)']
                : lang === 'ma'
                  ? ['واجبات السانديك | Montant Syndic | Syndic Amount  (اختياري — إلا خاوية، مبلغ الفورم)']
                  : ['Montant Syndic | Syndic Amount | Frais | واجبات السانديك  (optionnel — sinon montant du formulaire)'],
              lang === 'en'
                ? ['Contract start | Debut contrat | بداية العقد  (optional)']
                : lang === 'ma'
                  ? ['بداية العقد | Debut contrat | Start  (اختياري)']
                  : ['Debut contrat | Contract Start | بداية العقد  (optionnel)'],
              lang === 'en'
                ? ['End contract | Fin contrat | نهاية العقد  (optional — if empty, 5 years from creation date)']
                : lang === 'ma'
                  ? ['نهاية العقد | Fin contrat | End  (اختياري — إلا خاوية، 5 سنين من تاريخ الإنشاء)']
                  : ['Fin contrat | Contract End | نهاية العقد  (facultatif — si vide, 5 ans à partir de la date de création)'],
            ];
    const helpWs = XLSX.utils.aoa_to_sheet([helpHeaders, ...helpRows]);
    helpWs['!cols'] = [{ wch: 70 }];
    XLSX.utils.book_append_sheet(wb, helpWs, lang === 'ma' ? 'مساعدة' : lang === 'fr' ? 'Aide' : 'Help');

    if (Platform.OS === 'web') {
      const wbout = XLSX.write(wb, { type: 'binary', bookType: 'xlsx' });
      const s2ab = (s: string) => {
        const buf = new ArrayBuffer(s.length);
        const view = new Uint8Array(buf);
        for (let i = 0; i < s.length; i++) view[i] = s.charCodeAt(i) & 0xFF;
        return buf;
      };
      const blob = new Blob([s2ab(wbout)], { type: 'application/octet-stream' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } else {
      const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
      const { Paths } = require('expo-file-system');
      const fileUri = `${Paths.document.uri}${filename}`;
      await FileSystem.writeAsStringAsync(fileUri, wbout, { encoding: 'base64' as any });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri);
      } else {
        alert(lang === 'fr' ? "Le partage n'est pas disponible sur cet appareil" : lang === 'ma' ? 'المشاركة ماكاتخدمش فهاد الجهاز' : 'Sharing is not available on this device');
      }
    }
  } catch (error: any) {
    console.error('Export template error:', error);
    throw error;
  }
};
