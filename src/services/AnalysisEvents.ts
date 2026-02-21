// Simple event emitter for Smart Analysis
type AnalysisEventListener = (month: number, year: number, monthName: string) => void;

class AnalysisEventEmitter {
    private listeners: AnalysisEventListener[] = [];

    subscribe(listener: AnalysisEventListener) {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    emit(month: number, year: number, monthName: string) {
        this.listeners.forEach(listener => listener(month, year, monthName));
    }
}

export const analysisEvents = new AnalysisEventEmitter();
