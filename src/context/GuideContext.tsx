import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface GuideContextType {
    isGuideVisible: boolean;
    showGuide: () => void;
    hideGuide: () => void;
    checkFirstTime: () => Promise<void>;
}

const GuideContext = createContext<GuideContextType | undefined>(undefined);

const GUIDE_SHOWN_KEY = '@syndicpro_guide_shown';

export const GuideProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isGuideVisible, setIsGuideVisible] = useState(false);

    const checkFirstTime = async () => {
        try {
            const hasBeenShown = await AsyncStorage.getItem(GUIDE_SHOWN_KEY);
            if (hasBeenShown === null) {
                // First time opening the app
                setIsGuideVisible(true);
                await AsyncStorage.setItem(GUIDE_SHOWN_KEY, 'true');
            }
        } catch (error) {
            console.error('Error checking first time guide:', error);
        }
    };

    const showGuide = () => setIsGuideVisible(true);
    const hideGuide = () => setIsGuideVisible(false);

    return (
        <GuideContext.Provider value={{ isGuideVisible, showGuide, hideGuide, checkFirstTime }}>
            {children}
        </GuideContext.Provider>
    );
};

export const useGuide = () => {
    const context = useContext(GuideContext);
    if (context === undefined) {
        throw new Error('useGuide must be used within a GuideProvider');
    }
    return context;
};
