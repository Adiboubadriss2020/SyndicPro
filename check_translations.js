const { fr, en } = require('./src/i18n/translations.ts');

function getKeys(obj, prefix = '') {
    return Object.keys(obj).reduce((res, el) => {
        if (Array.isArray(obj[el])) {
            return res;
        } else if (typeof obj[el] === 'object' && obj[el] !== null) {
            return [...res, ...getKeys(obj[el], prefix + el + '.')];
        }
        return [...res, prefix + el];
    }, []);
}

const frKeys = new Set(getKeys(fr));
const enKeys = new Set(getKeys(en));

const onlyInFr = [...frKeys].filter(k => !enKeys.has(k));
const onlyInEn = [...enKeys].filter(k => !frKeys.has(k));

console.log('Only in FR:', onlyInFr);
console.log('Only in EN:', onlyInEn);

if (onlyInFr.length === 0 && onlyInEn.length === 0) {
    console.log('Translation keys are consistent!');
}
