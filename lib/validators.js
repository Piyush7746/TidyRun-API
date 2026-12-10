// Field rules shared by resolvers. Mirrors TidyRun-ui/src/lib/validation.js so the
// API rejects the same bad input the forms do (in case someone calls the API directly).
const { badInput } = require('./errors');

const NAME_PATTERN = /^\p{L}[\p{L}\p{M}' .-]*$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const POSTAL_PATTERN = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ -]?\d[ABCEGHJ-NPRSTV-Z]\d$/i;
const CITY_PATTERN = /^\p{L}[\p{L}\p{M}' .–-]*$/u;
const MAKE_MODEL_PATTERN = /^[\p{L}\d][\p{L}\d .&'-]*$/u;

/** Canadian / US number: 10 digits, or 11 starting with 1; area code and exchange can't start with 0/1. */
function isValidPhone(value) {
    const raw = String(value || '').trim();
    if (!/^\+?[\d\s().-]+$/.test(raw)) return false;
    let digits = raw.replace(/\D/g, '');
    if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
    return digits.length === 10 && /^[2-9]\d{2}[2-9]\d{6}$/.test(digits);
}

const isValidEmail = (v) => String(v || '').length <= 254 && EMAIL_PATTERN.test(String(v || '').trim());
const isValidName = (v) => { const s = String(v || '').trim(); return s.length >= 2 && s.length <= 100 && NAME_PATTERN.test(s); };
const isValidPostalCode = (v) => POSTAL_PATTERN.test(String(v || '').trim());

// Throwing helpers: return the cleaned value or throw BAD_USER_INPUT with a friendly message.
const check = {
    name(v, label = 'Name') {
        const s = String(v ?? '').trim();
        if (!isValidName(s)) throw badInput(`${label} must be 2–100 letters, spaces, apostrophes or hyphens.`);
        return s;
    },
    email(v) {
        const s = String(v ?? '').trim();
        if (!isValidEmail(s)) throw badInput('Please enter a valid email.');
        return s.toLowerCase();
    },
    phone(v) {
        const s = String(v ?? '').trim();
        if (!isValidPhone(s)) throw badInput('Enter a valid 10-digit phone number.');
        return s;
    },
    optionalPhone(v) {
        const s = String(v ?? '').trim();
        return s ? check.phone(s) : null;
    },
    postalCode(v) {
        const s = String(v ?? '').trim().toUpperCase();
        if (!s) return '';
        if (!isValidPostalCode(s)) throw badInput('Enter a valid postal code, like A1C 1G9.');
        return s.replace('-', ' ').replace(/^(...)(...)$/, '$1 $2');
    },
    city(v) {
        const s = String(v ?? '').trim();
        if (s.length < 2 || s.length > 80 || !CITY_PATTERN.test(s)) throw badInput('Enter a valid city name.');
        return s;
    },
    makeModel(v, label) {
        const s = String(v ?? '').trim();
        if (!s || s.length > 40 || !MAKE_MODEL_PATTERN.test(s)) throw badInput(`Enter a valid vehicle ${label}.`);
        return s;
    },
    password(v) {
        const s = String(v ?? '');
        if (s.length < 8 || s.length > 72 || !/[A-Za-z]/.test(s) || !/\d/.test(s)) {
            throw badInput('Password must be 8–72 characters with at least one letter and one number.');
        }
        return s;
    },
};

module.exports = { check, isValidPhone, isValidEmail, isValidName, isValidPostalCode };
