const { ExportService } = require('./src/services/ExportService');

// Mock data for testing
const testData = {
    tenantName: 'Oussama Mekouar',
    unitNumber: '101',
    amount: 800,
    period: 'January 2026',
    residenceName: 'Prestigia Anfa',
    buildingName: 'Building A'
};

// Test function to generate and debug PDF
async function testPDFGeneration() {
    console.log('=== PDF Generation Debug Test ===');
    console.log('Test Data:', testData);

    try {
        // Generate transaction ID and date (same as in the actual function)
        const transactionId = `FAC-${Date.now().toString().slice(-6)}`;
        const invoiceDate = new Date().toLocaleDateString();

        console.log('Generated Transaction ID:', transactionId);
        console.log('Generated Invoice Date:', invoiceDate);

        // Create the HTML content (same as in ExportService)
        const html = `
            <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333; line-height: 1.6; }
                        .container { max-width: 800px; margin: auto; border: 1px solid #eee; padding: 30px; box-shadow: 0 0 10px rgba(0, 0, 0, 0.15); border-top: 8px solid #1A237E; border-radius: 8px; }

                        .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
                        .logo-section { display: flex; align-items: center; }
                        .logo-text { font-size: 28px; font-weight: 800; color: #1A237E; letter-spacing: -1px; }
                        .logo-sub { font-size: 10px; color: #666; text-transform: uppercase; letter-spacing: 2px; }

                        .invoice-meta { text-align: right; }
                        .invoice-meta h2 { margin: 0; color: #1A237E; font-size: 24px; }
                        .meta-item { font-size: 13px; color: #666; }

                        .address-section { display: flex; justify-content: space-between; margin-bottom: 40px; }
                        .address-box { width: 45%; }
                        .address-box h4 { margin-top: 0; margin-bottom: 10px; color: #1A237E; text-transform: uppercase; font-size: 12px; border-bottom: 1px solid #1A237E; padding-bottom: 5px; }
                        .address-text { font-size: 14px; color: #444; }

                        .table { width: 100%; border-collapse: collapse; margin: 30px 0; }
                        .table th { background: #1A237E; color: white; padding: 12px; text-align: left; font-size: 13px; text-transform: uppercase; }
                        .table td { padding: 12px; border-bottom: 1px solid #eee; font-size: 14px; }
                        .table tr:last-child td { border-bottom: 2px solid #1A237E; }

                        .total-section { display: flex; justify-content: flex-end; }
                        .total-box { width: 250px; background: #f9fbff; padding: 20px; border-radius: 10px; }
                        .total-row { display: flex; justify-content: space-between; margin-bottom: 10px; }
                        .total-label { color: #666; font-size: 14px; }
                        .total-amount { font-size: 20px; font-weight: bold; color: #1A237E; }

                        .status-stamp { position: absolute; transform: rotate(-20deg); border: 4px solid #4CAF50; color: #4CAF50; font-size: 24px; font-weight: bold; padding: 10px 20px; border-radius: 10px; opacity: 0.6; right: 60px; top: 180px; text-transform: uppercase; }

                        .footer { margin-top: 80px; text-align: center; border-top: 1px solid #eee; padding-top: 20px; font-size: 11px; color: #999; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="status-stamp">VALIDÉ / PAYÉ</div>

                        <div class="header">
                            <div class="logo-section">
                                <div>
                                    <div class="logo-text">SYNDIC PRO</div>
                                    <div class="logo-sub">Gestion Immobilière Intégrée</div>
                                </div>
                            </div>
                            <div class="invoice-meta">
                                <h2>FACTURE</h2>
                                <div class="meta-item">N°: ${transactionId}</div>
                                <div class="meta-item">Date: ${invoiceDate}</div>
                            </div>
                        </div>

                        <div class="address-section">
                            <div class="address-box">
                                <h4>Propriété</h4>
                                <div class="address-text">
                                    <strong>${testData.residenceName}</strong><br/>
                                    ${testData.buildingName}, Unité ${testData.unitNumber}
                                </div>
                            </div>
                            <div class="address-box">
                                <h4>Destinataire</h4>
                                <div class="address-text">
                                    <strong>${testData.tenantName}</strong><br/>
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
                                <tr>
                                    <td>Frais de Syndic Mensuels</td>
                                    <td>${testData.period}</td>
                                    <td style="text-align: right; font-weight: bold;">${testData.amount.toLocaleString()} MAD</td>
                                </tr>
                            </tbody>
                        </table>

                        <div class="total-section">
                            <div class="total-box">
                                <div class="total-row">
                                    <span class="total-label">Total HT:</span>
                                    <span>${testData.amount.toLocaleString()} MAD</span>
                                </div>
                                <div class="total-row" style="border-top: 1px solid #ddd; padding-top: 10px; margin-top: 10px;">
                                    <span class="total-label" style="color: #1A237E; font-weight: bold;">TOTAL À PAYER:</span>
                                    <span class="total-amount">${testData.amount.toLocaleString()} MAD</span>
                                </div>
                            </div>
                        </div>

                        <div class="footer">
                            <p>Merci pour votre confiance. Pour toute question, contactez votre gestionnaire SyndicPro.</p>
                            <p>Edité numériquement - Aucune signature manuscrite requise.</p>
                        </div>
                    </div>
                </body>
            </html>
        `;

        console.log('\n=== Generated HTML Preview (First 500 chars) ===');
        console.log(html.substring(0, 500) + '...');

        console.log('\n=== Template Variables Check ===');
        console.log('Transaction ID in HTML:', html.includes(transactionId) ? '✓ Found' : '✗ Missing');
        console.log('Invoice Date in HTML:', html.includes(invoiceDate) ? '✓ Found' : '✗ Missing');
        console.log('Tenant Name in HTML:', html.includes(testData.tenantName) ? '✓ Found' : '✗ Missing');
        console.log('Unit Number in HTML:', html.includes(testData.unitNumber) ? '✓ Found' : '✗ Missing');
        console.log('Amount in HTML:', html.includes(testData.amount.toLocaleString()) ? '✓ Found' : '✗ Missing');
        console.log('Period in HTML:', html.includes(testData.period) ? '✓ Found' : '✗ Missing');
        console.log('Residence Name in HTML:', html.includes(testData.residenceName) ? '✓ Found' : '✗ Missing');
        console.log('Building Name in HTML:', html.includes(testData.buildingName) ? '✓ Found' : '✗ Missing');

        console.log('\n=== CSS Classes Check ===');
        const cssClasses = ['container', 'header', 'logo-text', 'invoice-meta', 'address-section', 'table', 'total-section', 'status-stamp', 'footer'];
        cssClasses.forEach(cls => {
            console.log(`Class "${cls}":`, html.includes(`.${cls}`) ? '✓ Found' : '✗ Missing');
        });

        console.log('\n=== HTML Structure Check ===');
        console.log('Has <html> tag:', html.includes('<html>') ? '✓ Found' : '✗ Missing');
        console.log('Has <head> tag:', html.includes('<head>') ? '✓ Found' : '✗ Missing');
        console.log('Has <body> tag:', html.includes('<body>') ? '✓ Found' : '✗ Missing');
        console.log('Has <style> tag:', html.includes('<style>') ? '✓ Found' : '✗ Missing');
        console.log('Has closing tags:', html.includes('</html>') ? '✓ Found' : '✗ Missing');

        console.log('\n=== Potential Issues Check ===');

        // Check for template literal issues
        const templateVarPattern = /\$\{[^}]+\}/g;
        const templateVars = html.match(templateVarPattern);
        if (templateVars) {
            console.log('⚠️ Unresolved template variables found:');
            templateVars.forEach(v => console.log('  -', v));
        } else {
            console.log('✓ No unresolved template variables');
        }

        // Check for common CSS issues
        if (html.includes('display: flex') && !html.includes('flex-direction')) {
            console.log('⚠️ Using flexbox without explicit direction - may cause mobile issues');
        }

        // Check for absolute positioning issues
        if (html.includes('position: absolute')) {
            console.log('⚠️ Absolute positioning used - may cause rendering issues on different screen sizes');
        }

        // Check HTML length
        console.log(`\nHTML Length: ${html.length} characters`);

        if (html.length < 1000) {
            console.log('⚠️ HTML seems too short - may be truncated');
        } else if (html.length > 50000) {
            console.log('⚠️ HTML seems very large - may cause memory issues');
        } else {
            console.log('✓ HTML length looks reasonable');
        }

        // Try to actually call the export service
        console.log('\n=== Attempting PDF Generation ===');
        try {
            if (typeof ExportService !== 'undefined' && ExportService.generateFactor) {
                await ExportService.generateFactor(
                    testData.tenantName,
                    testData.unitNumber,
                    testData.amount,
                    testData.period,
                    testData.residenceName,
                    testData.buildingName
                );
                console.log('✓ PDF Generation successful');
            } else {
                console.log('⚠️ ExportService not available in this environment');
            }
        } catch (pdfError) {
            console.log('✗ PDF Generation failed:', pdfError.message);
            console.log('Error details:', pdfError);
        }

    } catch (error) {
        console.log('✗ Test failed with error:', error.message);
        console.log('Full error:', error);
    }
}

// Run the test
console.log('Starting PDF Generation Debug Test...\n');
testPDFGeneration().then(() => {
    console.log('\n=== Debug Test Complete ===');
}).catch(error => {
    console.log('Debug test crashed:', error);
});

// Export for use in other files
module.exports = { testPDFGeneration, testData };
