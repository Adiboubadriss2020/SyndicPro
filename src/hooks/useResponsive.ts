import { useState, useEffect } from 'react';
import { Dimensions, ScaledSize } from 'react-native';

export const BREAKPOINTS = {
    tablet: 700,
    desktop: 1024,
    wide: 1440,
};

export const useResponsive = () => {
    const [dimensions, setDimensions] = useState(Dimensions.get('window'));

    useEffect(() => {
        const onChange = ({ window }: { window: ScaledSize }) => {
            setDimensions(window);
        };

        const subscription = Dimensions.addEventListener('change', onChange);
        return () => subscription.remove();
    }, []);

    const { width, height } = dimensions;

    const isMobile = width < BREAKPOINTS.tablet;
    const isTablet = width >= BREAKPOINTS.tablet && width < BREAKPOINTS.desktop;
    const isDesktop = width >= BREAKPOINTS.desktop;
    const isWide = width >= BREAKPOINTS.wide;

    return {
        width,
        height,
        isMobile,
        isTablet,
        isDesktop,
        isWide,
        // Helper for grid column counts
        getColumns: (mobile = 1, tablet = 2, desktop = 3, wide = 4) => {
            if (isWide) return wide;
            if (isDesktop) return desktop;
            if (isTablet) return tablet;
            return mobile;
        },
    };
};
