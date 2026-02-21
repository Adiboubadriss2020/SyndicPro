import { Payment, Charge, Incident, Apartment } from '../types';

export interface MonthlyAnalytics {
    month: number;
    year: number;
    monthName: string;
    revenue: number;
    expenses: number;
    incidentCount: number;
    resolvedIncidentCount: number;
    latePaymentCount: number;
    netBalance: number;
}

export interface PortfolioTrends {
    revenueGrowth: number; // Percentage vs previous month
    expenseGrowth: number;
    incidentGrowth: number;
    collectionEfficiency: number; // Average collection rate over period
}

export const AnalyticsService = {
    /**
     * Aggregates data for the last N months to provide a strategic timeline.
     */
    getPortfolioHistory(
        payments: Payment[],
        charges: Charge[],
        incidents: Incident[] = [],
        monthsToAnalyze: number = 6
    ): MonthlyAnalytics[] {
        const history: MonthlyAnalytics[] = [];
        const now = new Date();

        for (let i = 0; i < monthsToAnalyze; i++) {
            const targetDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const targetMonth = targetDate.getMonth();
            const targetYear = targetDate.getFullYear();
            const monthName = targetDate.toLocaleDateString('fr-FR', { month: 'long' });

            // Financials
            const monthlyRevenue = payments
                .filter(p => {
                    const pDate = new Date(p.date);
                    return p.status === 'Paid' && pDate.getFullYear() === targetYear && pDate.getMonth() === targetMonth;
                })
                .reduce((sum, p) => sum + p.amount, 0);

            const monthlyExpenses = charges
                .filter(c => {
                    const cDate = new Date(c.date);
                    return cDate.getFullYear() === targetYear && cDate.getMonth() === targetMonth;
                })
                .reduce((sum, c) => sum + c.amount, 0);

            // Operational (Notification Flux)
            // Incidents imply operational stress/activity
            const monthlyIncidents = incidents.filter(inc => {
                const iDate = new Date(inc.reportedDate);
                return iDate.getFullYear() === targetYear && iDate.getMonth() === targetMonth;
            });

            const resolvedIncidents = monthlyIncidents.filter(inc => inc.status === 'Resolved' || inc.status === 'Closed').length;

            // Late Payments (Snapshot logic: payments due in this month that are NOT paid)
            // Note: This is an approximation based on available data structure
            const latePayments = payments.filter(p => {
                const pDate = new Date(p.date); // Assuming date is due date or payment date
                // If it's expected in this month but not paid
                return p.status !== 'Paid' && pDate.getFullYear() === targetYear && pDate.getMonth() === targetMonth;
            }).length;

            history.push({
                month: targetMonth,
                year: targetYear,
                monthName,
                revenue: monthlyRevenue,
                expenses: monthlyExpenses,
                incidentCount: monthlyIncidents.length,
                resolvedIncidentCount: resolvedIncidents,
                latePaymentCount: latePayments,
                netBalance: monthlyRevenue - monthlyExpenses
            });
        }

        return history.reverse(); // Chronological order (Oldest -> Newest)
    },

    /**
     * Calculates growth trends between the last two months of available data.
     */
    calculateTrends(history: MonthlyAnalytics[]): PortfolioTrends {
        if (history.length < 2) {
            return { revenueGrowth: 0, expenseGrowth: 0, incidentGrowth: 0, collectionEfficiency: 0 };
        }

        const current = history[history.length - 1];
        const previous = history[history.length - 2];

        const calculateGrowth = (curr: number, prev: number) => {
            if (prev === 0) return curr > 0 ? 100 : 0;
            return ((curr - prev) / prev) * 100;
        };

        return {
            revenueGrowth: calculateGrowth(current.revenue, previous.revenue),
            expenseGrowth: calculateGrowth(current.expenses, previous.expenses),
            incidentGrowth: calculateGrowth(current.incidentCount, previous.incidentCount),
            collectionEfficiency: 0 // Placeholder, requires unit count context
        };
    }
};
