import { I18n } from 'i18n-js';
import * as Localization from 'expo-localization';
import { fr, en, ma } from './translations';

const translations = {
    fr,
    en,
    ma,
};

const i18n = new I18n();

i18n.translations = {
    fr,
    en,
    ma,
};

// Set French as default language
i18n.locale = 'fr';
i18n.defaultLocale = 'fr';
i18n.enableFallback = true;

export default i18n;
