import { useMemo } from 'react';
import { Colors } from '../constants/Colors';
import { useData } from '../context/DataContext';
import i18n from '../i18n';

export interface NotificationItem {
    id: string;
    type: 'payment_received' | 'payment_late' | 'expense';
    title: string;
    subtitle: string;
    amount?: string;
    date: string;
    color: string;
    icon: string;
    apartmentId?: string;
    timestamp: string; // High-resolution ISO string for badge logic
}

export const useNotifications = () => {
    const { payments, charges, apartments, incidents } = useData();

    const notifications = useMemo(() => {
        const list: NotificationItem[] = [];
        const today = new Date();

        // 1. Paid Payments (Recent)
        payments.filter(p => p.status === 'Paid').forEach(p => {
            const apt = apartments.find(a => a.id === p.apartmentId);
            list.push({
                id: `pay-${p.id}`,
                type: 'payment_received',
                title: "Paiement Reçu",
                subtitle: `Appartement ${apt?.unitNumber || ''} • ${p.period}`,
                amount: `+${p.amount} MAD`,
                date: p.date,
                color: Colors.success,
                icon: 'check-circle',
                apartmentId: p.apartmentId,
                timestamp: p.createdAt || new Date(p.date).toISOString()
            });
        });

        // 2. Late Payments
        payments.filter(p => p.status === 'Expected' || p.status === 'Unpaid' || p.status === 'Late').forEach(p => {
            const pDate = new Date(p.date);
            const diffDays = Math.ceil((today.getTime() - pDate.getTime()) / (1000 * 60 * 60 * 24));

            if (diffDays > 0) {
                const apt = apartments.find(a => a.id === p.apartmentId);
                const isVeryLate = diffDays > 7;

                list.push({
                    id: `status-${p.id}`,
                    type: 'payment_late',
                    title: isVeryLate ? i18n.t('dashboard.paymentLate') : i18n.t('dashboard.paymentIncoming'),
                    subtitle: `Appartement ${apt?.unitNumber || ''} • ${p.period}`,
                    amount: `${p.amount} MAD`,
                    date: p.date,
                    color: isVeryLate ? Colors.error : Colors.primary,
                    icon: isVeryLate ? 'alert-circle' : 'clock-outline',
                    apartmentId: p.apartmentId,
                    timestamp: p.createdAt || new Date(p.date).toISOString()
                });
            }
        });

        // 4. Contract Expiration Alerts
        apartments.forEach(apt => {
            if (apt.contractEndDate) {
                const endDate = new Date(apt.contractEndDate);
                const diffTime = endDate.getTime() - today.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                if (diffDays <= 30 && diffDays > 0) {
                    list.push({
                        id: `contract-exp-${apt.id}`,
                        type: 'payment_late', // Reusing icon/style characteristics or could add new type
                        title: i18n.t('apartments.contractNearEnd') || "Fin de contrat proche",
                        subtitle: `Appartement ${apt.unitNumber} • Expire dans ${diffDays} jours`,
                        date: apt.contractEndDate,
                        color: diffDays <= 7 ? Colors.error : '#FF9800',
                        icon: 'file-clock-outline',
                        apartmentId: apt.id,
                        timestamp: new Date().toISOString()
                    });
                } else if (diffDays <= 0) {
                    list.push({
                        id: `contract-exp-${apt.id}`,
                        type: 'payment_late',
                        title: i18n.t('apartments.contractExpired') || "Contrat Expiré",
                        subtitle: `Appartement ${apt.unitNumber} • Expiré le ${apt.contractEndDate}`,
                        date: apt.contractEndDate,
                        color: Colors.error,
                        icon: 'file-cancel-outline',
                        apartmentId: apt.id,
                        timestamp: new Date().toISOString()
                    });
                }
            }
        });

        // Sort by timestamp descending
        return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, [payments, charges, apartments, i18n.locale]);

    return { notifications };
};
