import { GptClient, ChatMessage as GptMessage } from './GptClient';

export interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

export interface ChatAction {
    type: 'NAVIGATE' | 'PDF' | 'EXCEL' | 'INVOICE';
    payload: any;
}

export interface ChatResponse {
    message: string;
    action?: ChatAction;
}

const GPT_API_KEY = "YOUR_API_KEY_HERE";
const client = new GptClient("https://api.openai.com", GPT_API_KEY, "gpt-5-nano-2025-08-07");

export interface MonthlyStats {
    monthName: string;
    year: number;
    totalRevenue: number;
    totalExpenses: number;
    netBalance: number;
    paidUnitsCount: number;
    lateUnitsCount: number;
    totalUnits: number;
    collectionRate: number;
    topExpenseCategories: Array<{ category: string; amount: number }>;
    // Detailed fields for deeper analysis
    previousMonthComparison?: {
        revenue: number;
        expenses: number;
        balance: number;
        collectionRate: number;
    };
    topExpensesList?: Array<{ description: string; amount: number; date: string }>;
    latePaymentsDetails?: Array<{ unit: string; resident: string; amount: number }>;
    incomeBreakdown?: {
        syndicFees: number;
        otherIncome: number;
    };
}

export interface StrategicReportContext {
    currentStats: MonthlyStats;
    history: any[]; // MonthlyAnalytics[]
    trends: any; // PortfolioTrends
}

export const DeepSeekService = {
    async generateStrategicPortfolioReport(context: StrategicReportContext): Promise<string> {
        const { currentStats: stats, history, trends } = context;

        // Serialize history for prompt
        const historyText = history.map(h =>
            `- ${h.monthName} ${h.year}: Rev ${h.revenue} | Exp ${h.expenses} | Incidents ${h.incidentCount}`
        ).join('\n');

        const prompt = `You are the CHIEF STRATEGY OFFICER for a Property Management Firm.
Your mandate is to produce a "STATE OF THE UNION" Strategic Portfolio Report.
This is NOT a simple monthly checkup. It is a Trend-Aware, Multi-Dimensional Audit.

TIMELINE ANALYSIS (Last ${history.length} Months):
${historyText}

CURRENT MONTH DEEP DIVE (${stats.monthName} ${stats.year}):
- Revenue: ${stats.totalRevenue} MAD (Growth: ${trends.revenueGrowth.toFixed(1)}%)
- Expenses: ${stats.totalExpenses} MAD (Growth: ${trends.expenseGrowth.toFixed(1)}%)
- Operational Flux (Incidents): ${history[history.length - 1].incidentCount} new issues reported.
- Cash Flow Position: ${stats.netBalance} MAD

INSTRUCTIONS:
1. **DETECT MACRO TRENDS**: Look at the history. Is revenue climbing or stagnating? Are operational incidents (flux) increasing, suggesting infrastructure decay?
2. **CORRELATE FLUX TO FINANCE**: Does high incident count correlate with expense spikes? Point this out!
3. **STRATEGIC ROADMAP**: Provide a 3-Step Strategic Plan for the next QUARTER (Q+1).

OUTPUT FORMAT (HTML):

<div class="report-section">
    <h1>🏛️ AUDIT STRATÉGIQUE: ${stats.monthName.toUpperCase()} ${stats.year}</h1>
    <p class="executive-summary">
        <strong>EXECUTIVE SUMMARY:</strong> Start with a powerful 3-sentence verdict. 
        Example: "The portfolio shows strong revenue resilience despite a 15% surge in maintenance costs. Operational flux has stabilized, but the rising trend in utility expenses requires immediate CAPEX intervention."
    </p>
</div>

<div class="report-section">
    <h3>📈 ANALYSE DES TENDANCES (6 MOIS)</h3>
    <p>Analyze the trajectory. Use terms like "Acceleration," "Stabilization," "Volatility." Reference specific months from the history provided.</p>
    <ul>
        <li><strong>Commercial Performance:</strong> Revenue trends analysis.</li>
        <li><strong>Operational Stress (Notification Flux):</strong> Analyze the volume of incidents/notifications. A high flux means an unhappy community or aging building.</li>
    </ul>
</div>

<div class="report-section">
    <h3>🔍 ANOMALIES & DÉTECTIONS</h3>
    <p>Identify specifically what went wrong or right this month compared to the historical baseline.</p>
</div>

<div class="report-section">
    <h3>🗺️ FEUILLE DE ROUTE TRIMESTRIELLE (Q+1)</h3>
    <div class="roadmap-item">
        <strong>PHASE 1: STABILISATION (Mois 1)</strong>
        <p>Immediate actions to fix operational leaks identified in the flux analysis.</p>
    </div>
    <div class="roadmap-item">
        <strong>PHASE 2: OPTIMISATION (Mois 2)</strong>
        <p>Process improvements to reduce the "bruit" (noise) of recurring incidents.</p>
    </div>
    <div class="roadmap-item">
        <strong>PHASE 3: EXPANSION (Mois 3)</strong>
        <p>Strategic growth initialization.</p>
    </div>
</div>

Use professional, board-level language. Be critical but constructive.`;

        try {
            const response = await client.chat({
                messages: [
                    { role: 'system', content: 'You are an elite Property Management Consultant. You analyze complex data streams to save millions for your clients.' },
                    { role: 'user', content: prompt }
                ],
                max_completion_tokens: 1500
            });

            if (!response.choices || response.choices.length === 0) {
                throw new Error("No response from AI");
            }

            return response.choices[0].message.content;
        } catch (error) {
            console.error("Strategic Analysis Failed:", error);
            throw new Error(`Failed to generate strategic report`);
        }
    },

    async generateSmartMonthlyAnalysis(stats: MonthlyStats): Promise<string> {
        // Construct detailed data strings
        const prevStats = stats.previousMonthComparison;
        const trendText = prevStats ? `
- VS PREVIOUS MONTH: Revenue ${stats.totalRevenue > prevStats.revenue ? 'INCREASED ⬆️' : 'DECREASED ⬇️'} (${(stats.totalRevenue - prevStats.revenue).toLocaleString()} different), Expenses ${stats.totalExpenses > prevStats.expenses ? 'ROSE ⬆️' : 'FELL ⬇️'}, Collection Rate ${stats.collectionRate > prevStats.collectionRate ? 'IMPROVED' : 'DECLINED'}.` : '';

        const topExpensesText = stats.topExpensesList && stats.topExpensesList.length > 0
            ? `\n- SPECIFIC BIG EXPENSES: ${stats.topExpensesList.map(e => `${e.description} (${e.amount.toLocaleString()} MAD)`).join(', ')}`
            : '';

        const latePayersText = stats.latePaymentsDetails && stats.latePaymentsDetails.length > 0
            ? `\n- LATE PAYERS SAMPLE: ${stats.latePaymentsDetails.slice(0, 3).map(p => `${p.resident} (Apt ${p.unit})`).join(', ')}...`
            : '';

        const prompt = `You are a high-level strategic financial consultant for a premium property syndicate. 
Your goal is to analyze the monthly performance of "${stats.monthName} ${stats.year}" and produce a BOARD-LEVEL STRATEGIC REPORT.

DATA DEEP DIVE:
- **Revenue**: ${stats.totalRevenue.toLocaleString()} MAD (Breakdown: ${(stats.incomeBreakdown?.syndicFees || 0).toLocaleString()} Fees, ${(stats.incomeBreakdown?.otherIncome || 0).toLocaleString()} Other)
- **Expenses**: ${stats.totalExpenses.toLocaleString()} MAD
- **Net Result**: ${stats.netBalance.toLocaleString()} MAD
- **Collections**: ${stats.collectionRate.toFixed(1)}% (${stats.paidUnitsCount}/${stats.totalUnits} units)
- **Late Units**: ${stats.lateUnitsCount}
-${trendText}
-${topExpensesText}
-${latePayersText}
-- **Expense Categories**: ${stats.topExpenseCategories.map(e => `${e.category}: ${e.amount.toLocaleString()} MAD`).join(', ')}

INSTRUCTIONS:
1.  **BE SPECIFIC**: Do not just say "expenses were high". Say "Maintenance costs spiked due to [Specific Expense]..." (infer from data).
2.  **ANALYZE TRENDS**: Compare specifically with the previous month if data exists. valid reasons for changes?
3.  ** ACTIONABLE RECOMMENDATIONS**: Give concrete names or categories to target. e.g. "Focus collection efforts on the 5 late units..."
4.  **TONE**: Professional, authoritative, insightful, yet easy to read.

OUTPUT FORMAT (HTML):

<h3>📊 ANALYSE DE LA PERFORMANCE</h3>
<p>2-3 sentences summarizing the month's narrative. Was it a good recovery month? A high-spending maintenance month? A stable month?</p>

<h3>💰 DYNAMIQUE FINANCIÈRE & TRÉSORERIE</h3>
<p>Analyze the Net Balance and Revenue flows. Are we building reserves or depleting them? How does the collection rate compare to the 95% target? <strong>Use bold numbers.</strong></p>

<h3>🔍 FOCUS DÉPENSES (DEEP DIVE)</h3>
<p>Analyze where the money went. Is the spending sustainable? Mention specific large expenses if listed above. Are these one-off or recurring?</p>

<h3>⚠️ POINTS D'ATTENTION & RISQUES</h3>
<ul>
<li>Identified risks (low cash flow, high delinquency, specific cost overruns).</li>
<li><strong>Impact:</strong> What happens if ignored?</li>
</ul>

<h3>🚀 PLAN D'ACTION RECOMMANDÉ (@ ${stats.monthName})</h3>
<ul>
<li><strong>Priorité 1 (Recouvrement):</strong> Specific tactic for the ${stats.collectionRate < 90 ? 'low' : 'stable'} collection rate.</li>
<li><strong>Priorité 2 (Optimisation):</strong> Specific cost saving or process improvement.</li>
<li><strong>Priorité 3 (Stratégie):</strong> Long-term health measure.</li>
</ul>

<h3>📌 NOTE DE SYNTHÈSE</h3>
<p>Final verdict score (A, B, C) for the month based on financial health, with a 1-sentence justification.</p>
`;

        try {
            const response = await client.chat({
                messages: [
                    { role: 'system', content: 'You are a world-class financial strategist and property management consultant with 20+ years of experience. Provide exceptional, actionable insights.' },
                    { role: 'user', content: prompt }
                ],
                max_completion_tokens: 800
            });

            if (!response.choices || response.choices.length === 0) {
                throw new Error("No response from AI");
            }

            return response.choices[0].message.content;
        } catch (error) {
            console.error("AI Analysis Failed:", error);
            throw new Error(`Failed to generate analysis: ${error instanceof Error ? error.message : "Unknown error"}`);
        }
    },

    async sendMessage(messages: ChatMessage[], contextData?: any): Promise<ChatResponse> {
        const systemPrompt = `
You are SyndicBot, an intelligent assistant for the SyndicPro app. 
You have access to the app's data and can perform specific actions.

AVAILABLE APP CONTEXT:
${JSON.stringify(contextData, null, 2)}

CAPABILITIES:
1.  **Navigate**: You can navigate to these screens: Dashboard, Properties, Financial, Expenses, Settings, Profile, ResidenceList, Buildings, Apartments.
2.  **Generate PDF**: You can generate generic PDF reports (lists of items).
3.  **Generate Excel**: You can generate Excel exports.
4.  **Generate Invoices**: You can generate formal invoices/factures (PDF).
    *   For a specific apartment/tenant.
    *   For an entire **Residence** OR **Building** (generating a single PDF with all PAID invoices for a specific month).

INSTRUCTIONS:
- If the user asks for an action, you MUST return a strictly formatted JSON object at the END of your response.
- Do NOT use markdown code blocks for the JSON, just the raw JSON string at the end.
- If no action is needed, just reply normally.

ACTION FORMATS (Pick the most precise one):

For Navigation:
{ "type": "NAVIGATE", "payload": { "screen": "ScreenName" } }

For Invoice Generation (Facture):
{ 
  "type": "INVOICE", 
  "payload": { 
    "scope": "APARTMENT" | "BUILDING" | "GLOBAL", 
    "identifier": "Name of Residence/Building/Apt (or 'ALL' for Global)", 
    "period": "Month Year (e.g. 'Mars 2025')" 
  } 
}
NOTE: If user asks for a Residence, use "BUILDING" scope with the Residence Name.
NOTE: If user asks for ALL or MIXED residences, use "GLOBAL" scope.

For Generic PDF Report (Lists):
{ "type": "PDF", "payload": { "title": "Report Title", "data": [], "columns": [] } }

For Excel Export:
{ "type": "EXCEL", "payload": { "filename": "export_name", "data": [], "columns": [] } }

Examples:
- "Generate invoice for Apartment 12 for March" -> { "type": "INVOICE", "payload": { "scope": "APARTMENT", "identifier": "12", "period": "Mars 2026" } }
- "Facture pour Les Jardins d'Anfa pour Janvier" -> { "type": "INVOICE", "payload": { "scope": "BUILDING", "identifier": "Les Jardins d'Anfa", "period": "Janvier 2026" } }
- "Facture globale pour toutes les résidences pour Février" -> { "type": "INVOICE", "payload": { "scope": "GLOBAL", "identifier": "ALL", "period": "Février 2026" } }
`;

        const allMessages: GptMessage[] = [
            { role: 'system', content: systemPrompt },
            ...messages
        ];

        try {
            console.log("Sending request to GPT API...");

            const response = await client.chat({
                messages: allMessages
            });

            if (!response.choices || response.choices.length === 0) {
                throw new Error("No response from AI");
            }

            const rawContent = response.choices[0].message.content;

            // Parse for Action JSON
            // We look for a JSON object containing "type"
            let action: ChatAction | undefined;
            let messageContent = rawContent;

            // More robust regex: finds { ... "type" ... } potentially wrapped in code blocks, allowing trailing chars
            const jsonRegex = /(\{[:\s\n\r]*"type"[\s\S]*\})/g;
            const matches = rawContent.match(jsonRegex);

            if (matches && matches.length > 0) {
                // Take the last match as the intended action (in case previous ones were examples)
                const potentialJson = matches[matches.length - 1];
                try {
                    const parsed = JSON.parse(potentialJson);
                    if (parsed.type) {
                        action = parsed;
                        // Remove the JSON from the message content displayed to the user
                        // We replace the matched string with empty, and also clean up any markdown code blocks wrapping it
                        messageContent = rawContent.replace(potentialJson, "").replace(/```json\s*\s*```/g, "").trim();
                    }
                } catch (e) {
                    console.warn("Failed to parse action JSON from bot", e);
                }
            }

            return {
                message: messageContent,
                action
            };

        } catch (error) {
            console.error("GPT API Execution Failed:", error);
            return { message: `Error: ${error instanceof Error ? error.message : "Unknown error"}` };
        }
    }
};
