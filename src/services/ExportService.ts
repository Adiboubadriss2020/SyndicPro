import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import { Paths } from "expo-file-system";
import { Platform } from "react-native";
import * as XLSX from "xlsx";

export const ExportService = {
  /**
   * Generates a PDF from HTML and opens the system share dialog.
   */

  // ...
  headerMap: {
    // Shared / Common
    'name': 'nom',
    'address': 'adresse',
    'description': 'description',
    'totalBuildings': 'total_immeubles',
    'totalApartments': 'appartements',

    // Buildings
    'residenceName': 'nom_residence',
    'floors': 'etages',
    'managerName': 'manager',
    'managerPhone': 'contact',

    // Apartments
    'buildingName': 'nom_immeuble',
    'unitNumber': 'numero_appartement',
    'tenantName': 'nom_locataire',
    'nom_locataire': 'nom_locataire', // Support both mappings
    'paymentFrequency': 'frequence_paiement',
    'monthlyFee': 'frais',
    'yearlyFee': 'frais_annuel',
    'status': 'statut',
    'floor': 'etage',
    'size': 'taille',
    'rooms': 'pieces',

    // Financials / Others
    'period': 'Période',
    'amount': 'Montant (MAD)',
    'date': 'Date',
    'category': 'Catégorie',
    'occupied': 'Occupé',
    'vacant': 'Vacant',
  } as Record<string, string>,

  valueMap: {
    // Frequencies
    'Monthly': 'Mensuel',
    'Yearly': 'Annuel',
    'monthly': 'Mensuel',
    'yearly': 'Annuel',

    // Statuses
    'Occupied': 'Occupé',
    'Vacant': 'Vacant',
    'occupied': 'Occupé',
    'vacant': 'Vacant',
    'Paid': 'Payé',
    'Unpaid': 'Impayé',
    'Late': 'En retard',
    'Expected': 'À percevoir',

    // Categories (Services/Expenses)
    'Maintenance': 'Maintenance',
    'Lift': 'Ascenseur',
    'Utilities': 'Énergie et Fluides',
    'Personnel': 'Personnel',
    'Security': 'Sécurité',
    'Cleaning': 'Nettoyage',
    'Entretien et Maintenance': 'Entretien et Maintenance',
    'Techniques et Équipements': 'Techniques et Équipements',
    'Énergie et Fluides': 'Énergie et Fluides',
    'Légales et Fiscales': 'Légales et Fiscales',
    'Services et Commodités': 'Services et Commodités',
    'Fonds et Réserves': 'Fonds et Réserves',
    'Travaux et Améliorations': 'Travaux et Améliorations',
    'Charges Spécifiques': 'Charges Spécifiques',
    'Contrôles et Diagnostics': 'Contrôles et Diagnostics',
    'Consommables': 'Consommables',
    'Charges Exceptionnelles': 'Charges Exceptionnelles',
    'Insurance': 'Assurances',
    'Taxes': 'Taxes',
    'Other': 'Autre',

    // Priorities
    'Low': 'Bas',
    'Medium': 'Moyen',
    'High': 'Élevé',
    'Urgent': 'Urgent',
    'low': 'Bas',
    'medium': 'Moyen',
    'high': 'Élevé',
    'urgent': 'Urgent',
  } as Record<string, string>,

  /**
   * Generates a PDF from HTML and opens the system share dialog.
   */
  async exportToPDF(title: string, data: any[], columns: string[]) {
    const translate = (col: string) => this.headerMap[col] || col.charAt(0).toUpperCase() + col.slice(1);
    const html = `
            <html>
                <head>
                    <style>
                        @page { size: A4; margin: 20mm; }
                        body { font-family: 'Helvetica', sans-serif; }
                        h1 { color: #153D6D; border-bottom: 2px solid #153D6D; padding-bottom: 10px; margin-bottom: 20px; }
                        table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
                        th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
                        th { background-color: #f0f0f0; color: #333; font-weight: bold; }
                        tr:nth-child(even) { background-color: #fafafa; }
                        .footer { position: fixed; bottom: 0; width: 100%; text-align: center; font-size: 10px; color: #999; padding-top: 10px; border-top: 1px solid #eee; }
                    </style>
                </head>
                <body>
                    <h1>${title}</h1>
                    <table>
                        <thead>
                            <tr>
                                ${columns.map((col) => `<th>${translate(col)}</th>`).join("")}
                            </tr>
                        </thead>
                        <tbody>
                            ${data
        .map(
          (item) => `
                                <tr>
                                    ${columns.map((col) => {
            const rawVal = item[col] !== undefined && item[col] !== null ? item[col] : (item[col.toLowerCase()] || "");
            const translatedVal = this.valueMap[rawVal] || (this.valueMap[rawVal?.toString()] || rawVal);
            return `<td>${translatedVal === "" || translatedVal === null ? "N/A" : translatedVal}</td>`;
          }).join("")}
                                </tr>
                            `,
        )
        .join("")}
                        </tbody>
                    </table>
                    <div class="footer">Généré par Syndikna - ${new Date().toLocaleString('fr-FR')}</div>
                </body>
            </html>
        `;

    try {
      if (Platform.OS === "web") {
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.width = "0px";
        iframe.style.height = "0px";
        iframe.style.border = "none";
        document.body.appendChild(iframe);

        const iframeDoc = iframe.contentWindow?.document;
        if (iframeDoc) {
          iframeDoc.open();
          iframeDoc.write(html);
          iframeDoc.close();

          // Wait for content to load slightly before printing
          setTimeout(() => {
            iframe.contentWindow?.print();
            // Removing the iframe after print dialog closes/opens (delay for robust handling)
            setTimeout(() => document.body.removeChild(iframe), 1000);
          }, 500);
        }
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri);
        } else {
          alert("Sharing is not available on this platform");
        }
      }
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("Failed to generate PDF");
    }
  },

  /** Monthly collection cockpit PDF (from live Firestore-derived snapshot). */
  async exportMonthlyCollectionReport(snapshot: {
    periodLabel: string;
    expectedAmount: number;
    collectedAmount: number;
    collectionRate: number;
    toPayCount: number;
    lateCount: number;
    toPayAmount: number;
    lateAmount: number;
    monthExpenses: number;
    openIncidents: number;
    actionUnits: Array<{
      unitNumber: string;
      tenantName?: string;
      residenceName: string;
      buildingName: string;
      status: string;
      amount: number;
      dueDate: string;
    }>;
    residencesHealth: Array<{
      name: string;
      collectionRate: number;
      lateCount: number;
      toPayCount: number;
      lateAmount: number;
    }>;
  }) {
    const money = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} MAD`;
    const actionRows = snapshot.actionUnits
      .map(
        (u) => `<tr>
          <td>${u.unitNumber}</td>
          <td>${u.tenantName || "-"}</td>
          <td>${u.residenceName} / ${u.buildingName}</td>
          <td>${u.status === "late" ? "En retard" : "À payer"}</td>
          <td>${u.dueDate || "-"}</td>
          <td style="text-align:right">${money(u.amount)}</td>
        </tr>`
      )
      .join("");

    const resRows = snapshot.residencesHealth
      .map(
        (r) => `<tr>
          <td>${r.name}</td>
          <td>${r.collectionRate}%</td>
          <td>${r.lateCount}</td>
          <td>${r.toPayCount}</td>
          <td style="text-align:right">${money(r.lateAmount)}</td>
        </tr>`
      )
      .join("");

    const html = `
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            body { font-family: Helvetica, Arial, sans-serif; color: #102027; padding: 24px; }
            h1 { color: #153D6D; margin-bottom: 4px; }
            .sub { color: #546E7A; margin-bottom: 20px; }
            .grid { display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; }
            .kpi { flex: 1; min-width: 120px; border: 1px solid #E0E0E0; border-radius: 10px; padding: 12px; }
            .kpi b { display: block; font-size: 11px; color: #546E7A; text-transform: uppercase; }
            .kpi span { font-size: 18px; font-weight: bold; color: #153D6D; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 8px; margin-bottom: 22px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background: #F5F7FA; }
            h2 { font-size: 14px; color: #153D6D; margin: 18px 0 6px; }
            .footer { margin-top: 24px; font-size: 10px; color: #90A4AE; border-top: 1px solid #eee; padding-top: 8px; }
          </style>
        </head>
        <body>
          <h1>Rapport d'encaissement</h1>
          <div class="sub">${snapshot.periodLabel} · généré le ${new Date().toLocaleString("fr-FR")}</div>
          <div class="grid">
            <div class="kpi"><b>Attendu</b><span>${money(snapshot.expectedAmount)}</span></div>
            <div class="kpi"><b>Encaissé</b><span>${money(snapshot.collectedAmount)}</span></div>
            <div class="kpi"><b>Taux</b><span>${snapshot.collectionRate}%</span></div>
            <div class="kpi"><b>À payer</b><span>${snapshot.toPayCount} (${money(snapshot.toPayAmount)})</span></div>
            <div class="kpi"><b>En retard</b><span>${snapshot.lateCount} (${money(snapshot.lateAmount)})</span></div>
            <div class="kpi"><b>Dépenses du mois</b><span>${money(snapshot.monthExpenses)}</span></div>
            <div class="kpi"><b>Incidents ouverts</b><span>${snapshot.openIncidents}</span></div>
          </div>
          <h2>Unités prioritaires</h2>
          <table>
            <thead><tr><th>Unité</th><th>Locataire</th><th>Résidence / Immeuble</th><th>Statut</th><th>Échéance</th><th>Montant</th></tr></thead>
            <tbody>${actionRows || `<tr><td colspan="6">Aucune unité en attente</td></tr>`}</tbody>
          </table>
          <h2>Santé des résidences</h2>
          <table>
            <thead><tr><th>Résidence</th><th>Taux</th><th>Retards</th><th>À payer</th><th>Montant retard</th></tr></thead>
            <tbody>${resRows || `<tr><td colspan="5">-</td></tr>`}</tbody>
          </table>
          <div class="footer">Syndikna - rapport dérivé des données propriétaire (Firestore), sans modification du modèle de données.</div>
        </body>
      </html>
    `;

    try {
      if (Platform.OS === "web") {
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.width = "0px";
        iframe.style.height = "0px";
        iframe.style.border = "none";
        document.body.appendChild(iframe);
        const iframeDoc = iframe.contentWindow?.document;
        if (iframeDoc) {
          iframeDoc.open();
          iframeDoc.write(html);
          iframeDoc.close();
          setTimeout(() => {
            iframe.contentWindow?.print();
            setTimeout(() => document.body.removeChild(iframe), 1000);
          }, 400);
        }
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri);
        }
      }
    } catch (error) {
      console.error("Error generating monthly collection report:", error);
      alert("Échec de la génération du rapport");
    }
  },

  /**
   * Generates a proper Excel (.xlsx) file and opens the system share dialog.
   */
  async exportToExcel(filename: string, data: any[], columns: string[]) {
    try {
      // 1. Prepare data with translated headers
      const excelData = data.map(item => {
        const row: any = {};
        columns.forEach(col => {
          const header = this.headerMap[col] || col;
          let val = item[col] !== undefined && item[col] !== null ? item[col] : (item[col.toLowerCase()] || "");

          // Robust fallback for common property synonyms
          if (val === "" || val === null || val === undefined) {
            const lowerCol = col.toLowerCase();
            if (lowerCol.includes('tenant') || lowerCol.includes('locataire')) {
              val = item.tenantName || item.nom_locataire || item.Tenant || "";
            } else if (lowerCol.includes('building') || lowerCol.includes('immeuble')) {
              val = item.buildingName || item.nom_immeuble || item.Building || "";
            } else if (lowerCol.includes('residence')) {
              val = item.residenceName || item.nom_residence || item.Residence || "";
            } else if (lowerCol.includes('unit') || lowerCol.includes('appartement')) {
              val = item.unitNumber || item.numero_appartement || item.Unit || "";
            }
          }

          // Translate value if needed
          const translatedVal = this.valueMap[val] || (this.valueMap[val?.toString()] || val);
          row[header] = translatedVal;
        });
        return row;
      });

      // 2. Create Sheet
      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Data");

      // 3. Generate Binary Content
      if (Platform.OS === "web") {
        const wbout = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
        const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `${filename}.xlsx`);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        const wbout = XLSX.write(workbook, { type: 'base64', bookType: 'xlsx' });
        const fileUri = `${Paths.document.uri}${filename}.xlsx`;
        await FileSystem.writeAsStringAsync(fileUri, wbout, { encoding: 'base64' });

        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            dialogTitle: 'Export Excel',
            UTI: 'com.microsoft.excel.xlsx'
          });
        } else {
          alert("Sharing is not available on this platform");
        }
      }
    } catch (error) {
      console.error("Error generating Excel:", error);
      alert("Failed to generate Excel file");
    }
  },

  /**
   * Keep exportToCSV as a fallback or for specific needs, mapping headers as well
   */
  async exportToCSV(filename: string, data: any[], columns: string[]) {
    const header = columns.map(col => this.headerMap[col] || col).join(",");
    const rows = data.map((item) =>
      columns
        .map((col) => {
          const val = item[col] || item[col.toLowerCase()] || "";
          return `"${val.toString().replace(/"/g, '""')}"`;
        })
        .join(","),
    );
    const csvContent = [header, ...rows].join("\n");
    // ... keeps rest of logic

    const fileUri = `${Paths.document.uri}${filename}.csv`;

    try {
      if (Platform.OS === "web") {
        const blob = new Blob([csvContent], {
          type: "text/csv;charset=utf-8;",
        });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `${filename}.csv`);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        const fileUri = `${Paths.document.uri}${filename}.csv`;
        await FileSystem.writeAsStringAsync(fileUri, csvContent);
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri);
        } else {
          alert("Sharing is not available on this platform");
        }
      }
    } catch (error) {
      console.error("Error generating CSV:", error);
      alert("Failed to generate CSV");
    }
  },
  /**
   * Generates a formal Factor/Invoice PDF.
   */
  /**
   * Generates a formal Factor/Invoice PDF with premium presentation.
   */
  async generateFactor(
    tenantName: string,
    unitNumber: string,
    amount: number,
    period: string,
    residenceName: string = "Résidence Syndikna",
    buildingName: string = "Immeuble Principal",
    details?: { syndicAmount?: number; rentAmount?: number },
    isPaid?: boolean
  ) {
    await this.generateBulkFactors([{
      tenantName,
      unitNumber,
      amount,
      period,
      residenceName,
      buildingName,
      syndicAmount: details?.syndicAmount,
      rentAmount: details?.rentAmount,
      isPaid
    }]);
  },
  /**
   * Generates multiple invoices in a single PDF (one per page).
   */
  async generateBulkFactors(invoices: Array<{
    tenantName: string,
    unitNumber: string,
    amount: number,
    period: string,
    residenceName?: string,
    buildingName?: string,
    syndicAmount?: number,
    rentAmount?: number,
    isPaid?: boolean
  }>) {
    if (invoices.length === 0) {
      alert("Aucune facture à générer");
      return;
    }

    const invoiceDate = new Date().toLocaleDateString();

    const pagesHtml = invoices.map((inv, index) => {
      const isPaid = inv.isPaid !== false;
      const transactionId = `${isPaid ? 'REC' : 'FAC'}-${Date.now().toString().slice(-6)}-${index + 1}`;
      const resName = inv.residenceName || "Résidence Syndikna";
      const bldName = inv.buildingName || "Immeuble Principal";
      const stampText = isPaid ? 'VALIDÉ / PAYÉ' : 'NON PAYÉ';
      const stampClass = isPaid ? 'paid' : 'unpaid';
      const docHeader = isPaid ? 'REÇU' : 'FACTURE';
      const cachetLabel = (resName).toUpperCase().substring(0, 22);
      const cachetColor = isPaid ? '#1d51b1ff' : '#030514ff';

      return `
        <div class="page-container" style="${index < invoices.length - 1 ? 'page-break-after: always;' : ''}">
            <div class="container">
                <div class="status-stamp ${stampClass}">${stampText}</div>

                <div class="header">
                    <div class="logo-section">
                        <div>
                            <div class="logo-text">SYNDIC PRO</div>
                            <div class="logo-sub">Gestion Immobilière Intégrée</div>
                        </div>
                    </div>
                    <div class="invoice-meta">
                        <h2>${docHeader}</h2>
                        <div class="meta-item">N°: ${transactionId}</div>
                        <div class="meta-item">Date: ${invoiceDate}</div>
                    </div>
                </div>
                <div class="address-section">
                    <div class="address-box">
                        <h4>Propriété</h4>
                        <div class="address-text">
                            <strong>${resName}</strong><br/>
                            ${bldName}, Appartement ${inv.unitNumber}
                        </div>
                    </div>
                    <div class="address-box">
                        <h4>Destinataire</h4>
                        <div class="address-text">
                            <strong>${inv.tenantName}</strong><br/>
                            Copropriétaire / Locataire
                        </div>
                    </div>
                </div>

                <table class="table">
                    <thead>
                        <tr>
                            <th>Description</th>
                            <th>Période</th>
                            <th style="text-align: right;">Montant</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${inv.rentAmount && inv.rentAmount > 0 ? `
                        <tr>
                            <td>Frais de Syndic</td>
                            <td>${inv.period}</td>
                            <td style="text-align: right;">${(inv.syndicAmount || (inv.amount - inv.rentAmount)).toLocaleString()} MAD</td>
                        </tr>
                        <tr>
                            <td>Frais de Loyer</td>
                            <td>${inv.period}</td>
                            <td style="text-align: right;">${inv.rentAmount.toLocaleString()} MAD</td>
                        </tr>
                        ` : `
                        <tr>
                            <td>Frais de Syndic Mensuels</td>
                            <td>${inv.period}</td>
                            <td style="text-align: right;">${inv.amount.toLocaleString()} MAD</td>
                        </tr>
                        `}
                    </tbody>
                </table>

                <div class="total-section">
                    <div class="total-box">
                        <div class="total-row">
                            <span class="total-label">Total HT:</span>
                            <span class="total-value">${inv.amount.toLocaleString()} MAD</span>
                        </div>
                        <div class="total-row" style="border-top: 1px solid #ddd; padding-top: 10px; margin-top: 10px;">
                            <span class="total-label" style="color: #153D6D; font-weight: bold;">TOTAL À PAYER:</span>
                            <span class="total-value total-amount">${inv.amount.toLocaleString()} MAD</span>
                        </div>
                    </div>
                </div>

                <!-- Cachet SVG dynamique -->
                <svg width="140" height="140" viewBox="0 0 140 140"
                     style="position:absolute; bottom:80px; right:30px; opacity:0.22; transform:rotate(-18deg);"
                     xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <path id="outerArc${index}" d="M 70,70 m -54,0 a 54,54 0 1,1 108,0 a 54,54 0 1,1 -108,0"/>
                    <path id="innerArc${index}" d="M 70,70 m -42,0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0"/>
                  </defs>
                  <circle cx="70" cy="70" r="62" fill="none" stroke="${cachetColor}" stroke-width="3"/>
                  <circle cx="70" cy="70" r="54" fill="none" stroke="${cachetColor}" stroke-width="1" stroke-dasharray="4 3"/>
                  <circle cx="70" cy="70" r="44" fill="none" stroke="${cachetColor}" stroke-width="1"/>
                  <text font-size="10" fill="${cachetColor}" font-weight="bold" font-family="Helvetica" letter-spacing="2.5">
                    <textPath href="#outerArc${index}" startOffset="8%">${cachetLabel}</textPath>
                  </text>
                  <text font-size="8.5" fill="${cachetColor}" font-family="Helvetica" letter-spacing="2">
                    <textPath href="#innerArc${index}" startOffset="22%">GESTION IMMOBILIÈRE</textPath>
                  </text>
                  <text x="70" y="64" text-anchor="middle" font-size="20" fill="${cachetColor}" font-family="Helvetica" font-weight="bold">✦</text>
                  <text x="70" y="84" text-anchor="middle" font-size="9" fill="${cachetColor}" font-family="Helvetica" font-weight="bold" letter-spacing="1">OFFICIEL</text>
                </svg>

                <div class="footer">
                    <p>Merci pour votre confiance. Pour toute question, contactez votre gestionnaire Syndikna.</p>
                    <p>Edité numériquement - Aucune signature manuscrite requise.</p>
                </div>
            </div>
        </div>
      `;
    }).join('');

    const html = `
            <html>
                <head>
                    <style>
                        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background: #eee; margin: 0; }
                        /* Page container ensures A4 sizing and white background for screen preview */
                        .page-container {
                            width: 210mm;
                            min-height: 297mm;
                            padding: 20mm;
                            margin: 10mm auto;
                            background: white;
                            box-shadow: 0 0 5px rgba(0,0,0,0.1);
                            box-sizing: border-box;
                            position: relative;
                        }
                        
                        /* Print overrides to remove body margins and shadows */
                        @media print {
                            body { background: white; margin: 0; }
                            .page-container {
                                width: 100%;
                                margin: 0;
                                box-shadow: none;
                                padding: 20px; /* Reduced padding for print */
                                min-height: auto;
                            }
                        }

                        .container { position: relative; height: 100%; }

                        .header { width: 100%; margin-bottom: 40px; overflow: hidden; }
                        .logo-section { float: left; width: 60%; }
                        .logo-text { font-size: 28px; font-weight: 800; color: #153D6D; letter-spacing: -1px; margin: 0; }
                        .logo-sub { font-size: 10px; color: #666; text-transform: uppercase; letter-spacing: 2px; margin: 5px 0 0 0; }

                        .invoice-meta { float: right; width: 35%; text-align: right; }
                        .invoice-meta h2 { margin: 0 0 10px 0; color: #153D6D; font-size: 24px; }
                        .meta-item { font-size: 13px; color: #666; margin: 5px 0; }

                        .address-section { width: 100%; margin-bottom: 40px; overflow: hidden; clear: both; }
                        .address-box { float: left; width: 45%; margin-right: 10%; }
                        .address-box:last-child { margin-right: 0; }
                        .address-box h4 { margin-top: 0; margin-bottom: 10px; color: #153D6D; text-transform: uppercase; font-size: 12px; border-bottom: 1px solid #153D6D; padding-bottom: 5px; }
                        .address-text { font-size: 14px; color: #444; line-height: 1.4; }

                        .table { width: 100%; border-collapse: collapse; margin: 30px 0; border: 1px solid #ddd; }
                        .table th { background: #153D6D; color: white; padding: 12px; text-align: left; font-size: 13px; text-transform: uppercase; border: none; }
                        .table td { padding: 12px; border-bottom: 1px solid #eee; font-size: 14px; border-left: none; border-right: none; }
                        .table tr:last-child td { border-bottom: 2px solid #153D6D; }

                        .total-section { width: 100%; margin-top: 30px; text-align: right; clear: both; }
                        .total-box { display: inline-block; width: 250px; background: #f9fbff; padding: 20px; border: 1px solid #ddd; }
                        .total-row { width: 100%; margin-bottom: 10px; overflow: hidden; }
                        .total-label { float: left; color: #666; font-size: 14px; }
                        .total-value { float: right; font-weight: bold; }
                        .total-amount { font-size: 20px; font-weight: bold; color: #153D6D; }

                        .status-stamp { position: absolute; top: 280px; right: 50px; transform: rotate(-20deg); font-size: 18px; font-weight: bold; padding: 8px 15px; text-transform: uppercase; background: white; opacity: 0.7; }
                        .status-stamp.paid { border: 4px solid #4CAF50; color: #4CAF50; }
                        .status-stamp.unpaid { border: 4px solid #f44336; color: #f44336; }
                        
                        .footer { margin-top: 80px; text-align: center; border-top: 1px solid #eee; padding-top: 20px; font-size: 11px; color: #999; clear: both; }
                    </style>
                </head>
                <body>
                    ${pagesHtml}
                </body>
            </html>
        `;

    try {
      if (Platform.OS === "web") {
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.width = "0px";
        iframe.style.height = "0px";
        iframe.style.border = "none";
        document.body.appendChild(iframe);

        const iframeDoc = iframe.contentWindow?.document;
        if (iframeDoc) {
          iframeDoc.open();
          iframeDoc.write(html);
          iframeDoc.close();

          // Wait for content to load slightly before printing
          setTimeout(() => {
            iframe.contentWindow?.print();
            // Removing the iframe after print dialog closes/opens (delay for robust handling)
            setTimeout(() => document.body.removeChild(iframe), 1000);
          }, 500);
        }
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri);
        } else {
          alert("Sharing is not available on this platform");
        }
      }
    } catch (error) {
      console.error("Error generating invoice:", error);
      alert("Erreur lors de la génération de la facture");
    }
  },

  /**
   * Generates a premium strategic analysis report PDF
   */
  async generateAnalysisReport(title: string, analysisHtml: string, stats: any) {
    const reportDate = new Date().toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const html = `
      <html>
        <head>
          <style>
            @page { size: A4; margin: 20mm; }
            body { 
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
              color: #2c3e50;
              line-height: 1.6;
            }
            
            .header {
              border-bottom: 4px solid #153D6D;
              padding-bottom: 20px;
              margin-bottom: 30px;
            }
            
            .header h1 {
              color: #153D6D;
              margin: 0 0 10px 0;
              font-size: 28px;
              font-weight: 700;
            }
            
            .header .subtitle {
              color: #7f8c8d;
              font-size: 14px;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            
            .stats-grid {
              display: grid;
              grid-template-columns: repeat(3, 1fr);
              gap: 15px;
              margin: 30px 0;
              padding: 20px;
              background: #f8f9fa;
              border-radius: 8px;
            }
            
            .stat-box {
              text-align: center;
              padding: 15px;
              background: white;
              border-radius: 6px;
              border-left: 3px solid #153D6D;
            }
            
            .stat-label {
              font-size: 11px;
              color: #7f8c8d;
              text-transform: uppercase;
              margin-bottom: 5px;
              font-weight: 600;
            }
            
            .stat-value {
              font-size: 20px;
              font-weight: bold;
              color: #2c3e50;
            }
            
            .stat-value.positive { color: #27ae60; }
            .stat-value.negative { color: #e74c3c; }
            
            .analysis-content {
              margin-top: 30px;
            }
            
            .analysis-content h3 {
              color: #153D6D;
              font-size: 16px;
              margin-top: 25px;
              margin-bottom: 12px;
              padding-bottom: 8px;
              border-bottom: 2px solid #ecf0f1;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            
            .analysis-content p {
              margin: 10px 0;
              text-align: justify;
            }
            
            .analysis-content ul {
              margin: 10px 0;
              padding-left: 25px;
            }
            
            .analysis-content li {
              margin: 8px 0;
              line-height: 1.5;
            }
            
            .footer {
              margin-top: 50px;
              padding-top: 20px;
              border-top: 1px solid #ecf0f1;
              text-align: center;
              font-size: 10px;
              color: #95a5a6;
            }
            
            .badge {
              display: inline-block;
              padding: 4px 10px;
              border-radius: 12px;
              font-size: 11px;
              font-weight: 600;
              margin-left: 10px;
            }
            
            .badge.success { background: #d4edda; color: #155724; }
            .badge.warning { background: #fff3cd; color: #856404; }
            .badge.danger { background: #f8d7da; color: #721c24; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${title}</h1>
            <div class="subtitle">Rapport généré le ${reportDate}</div>
          </div>
          
          <div class="stats-grid">
            <div class="stat-box">
              <div class="stat-label">Revenus du mois</div>
              <div class="stat-value positive">${stats.totalRevenue?.toLocaleString() || '0'} MAD</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Dépenses du mois</div>
              <div class="stat-value">${stats.totalExpenses?.toLocaleString() || '0'} MAD</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Solde net</div>
              <div class="stat-value ${stats.netBalance >= 0 ? 'positive' : 'negative'}">
                ${stats.netBalance >= 0 ? '+' : ''}${stats.netBalance?.toLocaleString() || '0'} MAD
              </div>
            </div>
          </div>

          <div class="stats-grid" style="margin-top: -15px;">
            <div class="stat-box">
              <div class="stat-label">Taux de Recouvrement</div>
              <div class="stat-value ${stats.collectionRate >= 90 ? 'positive' : 'negative'}">
                ${stats.collectionRate?.toFixed(1) || '0'}%
              </div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Unités Impayées</div>
              <div class="stat-value ${stats.lateUnitsCount === 0 ? 'positive' : 'negative'}">
                ${stats.lateUnitsCount || '0'}
              </div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Unités Payées</div>
              <div class="stat-value">
                ${stats.paidUnitsCount || '0'} / ${stats.totalUnits || '0'}
              </div>
            </div>
          </div>
          
          <div class="analysis-content">
            ${analysisHtml}
          </div>
          
          <div class="footer">
            <p>Ce rapport a été généré automatiquement par Syndikna avec l'assistance de l'intelligence artificielle.</p>
            <p>Pour toute question, veuillez contacter votre gestionnaire Syndikna.</p>
          </div>
        </body>
      </html>
    `;

    try {
      if (Platform.OS === "web") {
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.width = "0px";
        iframe.style.height = "0px";
        iframe.style.border = "none";
        document.body.appendChild(iframe);

        const iframeDoc = iframe.contentWindow?.document;
        if (iframeDoc) {
          iframeDoc.open();
          iframeDoc.write(html);
          iframeDoc.close();

          setTimeout(() => {
            iframe.contentWindow?.print();
            setTimeout(() => document.body.removeChild(iframe), 1000);
          }, 500);
        }
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri);
        } else {
          alert("Sharing is not available on this platform");
        }
      }
    } catch (error) {
      console.error("Error generating analysis report:", error);
      alert("Erreur lors de la génération du rapport d'analyse");
    }
  },

  /**
   * Generates a Multi-Page Strategic Portfolio Report (The "Huge" Report)
   */
  async generateStrategicReport(title: string, analysisHtml: string, context: any) {
    const { currentStats, history } = context;
    const reportDate = new Date().toLocaleDateString('fr-FR', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    // Generate Charts HTML
    // Find max value for scaling
    const maxVal = Math.max(...history.map((h: any) => Math.max(h.revenue, h.expenses))) || 1;

    const chartHtml = history.map((h: any) => {
      const revHeight = (h.revenue / maxVal) * 100;
      const expHeight = (h.expenses / maxVal) * 100;
      return `
            <div class="bar-group">
                <div class="bars-wrapper">
                    <div class="bar revenue" style="height: ${revHeight}%"></div>
                    <div class="bar expenses" style="height: ${expHeight}%"></div>
                </div>
                <div class="bar-label">${h.monthName.slice(0, 3)}</div>
            </div>
        `;
    }).join('');

    const html = `
      <html>
        <head>
          <style>
            @page { size: A4; margin: 0; }
            body { 
              font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; 
              color: #333;
              margin: 0;
              background: #f4f4f4;
            }
            .page {
                width: 210mm;
                min-height: 297mm;
                padding: 20mm;
                margin: 10mm auto;
                background: white;
                box-shadow: 0 0 10px rgba(0,0,0,0.1);
                position: relative;
                page-break-after: always;
            }
            @media print {
                body { background: white; margin: 0; }
                .page { margin: 0; box-shadow: none; width: 100%; height: 100%; page-break-after: always; }
            }

            /* COVER PAGE */
            .cover-title { font-size: 36px; font-weight: 800; color: #153D6D; margin-top: 30%; text-align: center; text-transform: uppercase; letter-spacing: 2px; }
            .cover-subtitle { font-size: 18px; color: #666; text-align: center; margin-top: 20px; text-transform: uppercase; }
            .cover-date { position: absolute; bottom: 50px; width: 100%; text-align: center; color: #999; left: 0; }
            .logo-placeholder { width: 100px; height: 100px; background: #153D6D; margin: 0 auto; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 40px; }

            /* SECTIONS */
            h1 { color: #153D6D; border-bottom: 2px solid #153D6D; padding-bottom: 10px; margin-top: 0; }
            h2 { color: #333; margin-top: 30px; font-size: 20px; }
            h3 { color: #153D6D; font-size: 16px; margin-top: 25px; text-transform: uppercase; }
            p { line-height: 1.6; text-align: justify; }

            /* CHARTS */
            .chart-section { margin: 40px 0; padding: 20px; background: #FAFAFA; border-radius: 8px; border: 1px solid #eee; }
            .chart-container { display: flex; align-items: flex-end; height: 200px; gap: 15px; padding-top: 20px; justify-content: space-around; }
            .bar-group { display: flex; flex-direction: column; align-items: center; height: 100%; justify-content: flex-end; width: 40px; }
            .bars-wrapper { display: flex; align-items: flex-end; gap: 4px; height: 100%; width: 100%; justify-content: center; }
            .bar { width: 12px; border-radius: 3px 3px 0 0;min-height: 2px; }
            .bar.revenue { background: linear-gradient(to top, #4CAF50, #2E7D32); }
            .bar.expenses { background: linear-gradient(to top, #F44336, #C62828); }
            .bar-label { margin-top: 10px; font-size: 10px; font-weight: bold; color: #666; text-transform: uppercase; }
            .legend { display: flex; justify-content: center; gap: 20px; margin-bottom: 15px; font-size: 12px; }
            .legend-item { display: flex; align-items: center; gap: 5px; }
            .dot { width: 10px; height: 10px; border-radius: 50%; }

            /* STATS GRID */
            .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-bottom: 30px; }
            .kpi-card { background: white; border: 1px solid #eee; padding: 15px; border-left: 4px solid #153D6D; border-radius: 4px; }
            .kpi-label { font-size: 11px; color: #888; text-transform: uppercase; font-weight: 700; margin-bottom: 5px; }
            .kpi-value { font-size: 24px; font-weight: 800; color: #333; }

            /* AI CONTENT */
            .ai-block { background: #fdfdfd; padding: 0; }
            .report-section { margin-bottom: 30px; }
            .roadmap-item { background: #E8EAF6; padding: 15px; margin-bottom: 10px; border-radius: 6px; border-left: 4px solid #3F51B5; }
            
            /* NOTIFICATION FLUX BADGE */
            .flux-badge { display: inline-block; padding: 4px 8px; background: #FF9800; color: white; font-weight: bold; border-radius: 4px; font-size: 11px; vertical-align: middle; margin-left: 10px; }
          </style>
        </head>
        <body>
          <!-- PAGE 1: COVER -->
          <div class="page" style="display: flex; flex-direction: column; justify-content: center;">
            <div class="logo-placeholder">S</div>
            <div class="cover-title">Syndikna Intelligence</div>
            <div class="cover-subtitle">Rapport Stratégique de Portefeuille</div>
            <div style="text-align: center; margin-top: 40px; font-size: 24px; font-weight: 300; color: #444;">${currentStats.monthName} ${currentStats.year}</div>
            <div class="cover-date">Généré le ${reportDate}</div>
          </div>

          <!-- PAGE 2: DASHBOARD & TRENDS -->
          <div class="page">
            <h1>Tableau de Bord Stratégique</h1>
            
            <div class="kpi-grid">
               <div class="kpi-card">
                  <div class="kpi-label">Revenus (Net)</div>
                  <div class="kpi-value">${currentStats.totalRevenue.toLocaleString()} MAD</div>
               </div>
               <div class="kpi-card">
                  <div class="kpi-label">Flux Opérationnel</div>
                  <div class="kpi-value">${currentStats.incidentCount || 0} <span style="font-size: 12px; color: #666; font-weight: normal;">Incidents</span></div>
               </div>
               <div class="kpi-card" style="border-left-color: ${currentStats.netBalance >= 0 ? '#4CAF50' : '#F44336'}">
                  <div class="kpi-label">Performance</div>
                  <div class="kpi-value" style="color: ${currentStats.netBalance >= 0 ? '#4CAF50' : '#F44336'}">${currentStats.collectionRate}%</div>
               </div>
            </div>

            <h2>Évolution Financière (6 Mois)</h2>
            <div class="chart-section">
                <div class="legend">
                    <div class="legend-item"><div class="dot" style="background: #4CAF50"></div> Revenus</div>
                    <div class="legend-item"><div class="dot" style="background: #F44336"></div> Dépenses</div>
                </div>
                <div class="chart-container">
                    ${chartHtml}
                </div>
            </div>
            
            <div class="ai-block">
                ${analysisHtml}
            </div>
          </div>
        </body>
      </html>
    `;

    try {
      if (Platform.OS === "web") {
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.width = "0px";
        iframe.style.height = "0px";
        iframe.style.border = "none";
        document.body.appendChild(iframe);

        const iframeDoc = iframe.contentWindow?.document;
        if (iframeDoc) {
          iframeDoc.open();
          iframeDoc.write(html);
          iframeDoc.close();
          setTimeout(() => {
            iframe.contentWindow?.print();
            setTimeout(() => document.body.removeChild(iframe), 1000);
          }, 500);
        }
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri);
        } else {
          alert("Sharing is not available on this platform");
        }
      }
    } catch (error) {
      console.error("Error generating strategic report:", error);
      alert("Erreur lors de la génération du rapport stratégique");
    }
  },
};
