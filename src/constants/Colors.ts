export const Colors = {
    // Primary Brand Colors - Syndikna Deep Blue #153D6D
    primary: '#153D6D',        // Base brand blue
    primaryLight: '#1E5A9C',   // +25% lighter - buttons, highlights
    primaryLighter: '#2878CC', // +45% lighter - hover states, chips
    primaryDark: '#0D2A4D',    // -20% darker - pressed states, headers
    primaryDarker: '#071828',  // -40% darker - deep shadows

    // Secondary Brand Colors
    secondary: '#2E7D32', // Emerald Green - Growth
    secondaryLight: '#60AD5E',
    secondaryDark: '#005005',

    // Accents
    accent: '#1E5A9C',    // Matches primaryLight for cohesion
    gold: '#FFC107',      // For premium badges/highlights

    // Semantic Colors
    success: '#4CAF50',
    warning: '#FF9800',
    error: '#F44336',
    info: '#2196F3',

    // Neutrals & Backgrounds
    background: '#F8F9FA', // Very light grey/white for readability
    surface: '#FFFFFF',
    textPrimary: '#102027', // Almost black
    textSecondary: '#546E7A', // Blue-grey
    textTertiary: '#90A4AE',

    border: '#E0E0E0',
    divider: '#EEEEEE',

    // Gradients (Array formats for LinearGradient)
    gradients: {
        primary: ['#153D6D', '#1E5A9C'],   // Base → light
        primaryDeep: ['#0D2A4D', '#153D6D'], // Darker → base
        secondary: ['#2E7D32', '#43A047'],
        surface: ['#FFFFFF', '#F5F5F5'],
        gold: ['#FFC107', '#FFD54F'],
        dark: ['#263238', '#37474F'],
        card: ['#FFFFFF', '#FAF9F6']
    }
};
