import * as XLSX from 'xlsx';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import i18n from '../i18n';

/**
 * Normalizes text to support extremely flexible property mappings
 * Strips accents, spaces, underscores, dashes, and converts to lowercase.
 */
export const cleanKey = (s: string): string => {
  if (s === null || s === undefined) return "";
  return s.toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // removes accents
    .replace(/[^a-z0-9]/g, ""); // keeps only letters and numbers
};

/**
 * Gets value from row case-insensitively, accent-insensitively, and space-insensitively using aliases.
 */
export const getRowValue = (row: any, aliases: string[], defaultValue: any = "") => {
  if (!row) return defaultValue;
  const cleanedAliases = aliases.map(cleanKey);
  for (const key of Object.keys(row)) {
    if (cleanedAliases.includes(cleanKey(key))) {
      const val = row[key];
      return val !== undefined && val !== null ? val : defaultValue;
    }
  }
  return defaultValue;
};

/**
 * Downloads / shares Excel templates depending on Platform (Web vs Native)
 */
export const downloadTemplate = async (type: 'residences' | 'buildings' | 'apartments') => {
  const isFr = i18n.locale.startsWith('fr');
  
  let headers: string[];
  let sampleRows: any[][];
  let filename: string;

  if (type === 'residences') {
    filename = isFr ? 'modele_residences.xlsx' : 'residences_template.xlsx';
    headers = isFr 
      ? ['Nom', 'Adresse', 'Description', 'Immeubles']
      : ['Name', 'Address', 'Description', 'Buildings'];
    sampleRows = [
      isFr 
        ? ['Résidence AL Boustane', '123 Boulevard Mohammed V, Casablanca', 'Belle résidence avec espace vert', 2]
        : ['Residence Al Boustane', '123 Boulevard Mohammed V, Casablanca', 'Nice residence with green space', 2]
    ];
  } else if (type === 'buildings') {
    filename = isFr ? 'modele_immeubles.xlsx' : 'buildings_template.xlsx';
    headers = isFr 
      ? ['Nom', 'Adresse', 'Etages', 'Appartements', 'Manager', 'Contact', 'Frais Syndic']
      : ['Name', 'Address', 'Floors', 'Apartments', 'Manager', 'Contact', 'Syndic Fees'];
    sampleRows = [
      isFr
        ? ['Immeuble A', '123 Boulevard Mohammed V, Casablanca', 5, 20, 'Ahmed Alami', '0612345678', 500]
        : ['Building A', '123 Boulevard Mohammed V, Casablanca', 5, 20, 'Ahmed Alami', '0612345678', 500]
    ];
  } else {
    // apartments
    filename = isFr ? 'modele_appartements.xlsx' : 'apartments_template.xlsx';
    headers = isFr 
      ? ['Immeuble', 'Appartement', 'Locataire', 'Gsm Locataire', 'Etage', 'Frequence Paiement', 'Frais']
      : ['Building', 'Unit', 'Tenant', 'Contact', 'Floor', 'Frequency', 'Fee'];
    sampleRows = [
      ['Immeuble A', 'A-1', 'Jean Dupont', '0622334455', 1, isFr ? 'Mensuel' : 'Monthly', 500],
      ['Immeuble A', 'A-2', '', '', 1, isFr ? 'Mensuel' : 'Monthly', 500],
      ['Immeuble B', 'B-1', 'Sara Alami', '0611223344', 2, isFr ? 'Annuel' : 'Yearly', 6000]
    ];
  }

  try {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
    
    // Set auto col-widths for better formatting
    const maxCols = headers.length;
    const wscols = [];
    for (let i = 0; i < maxCols; i++) {
      wscols.push({ wch: 25 }); // default spacing that looks premium
    }
    ws['!cols'] = wscols;

    XLSX.utils.book_append_sheet(wb, ws, 'Template');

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
      await FileSystem.writeAsStringAsync(fileUri, wbout, { encoding: 'base64' });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri);
      } else {
        alert(isFr ? "Le partage n'est pas disponible sur cet appareil" : "Sharing is not available on this device");
      }
    }
  } catch (error: any) {
    console.error("Export template error:", error);
    throw error;
  }
};
