import { describe, it, expect } from 'vitest';
import { check, isValidPhone, isValidEmail, isValidName, isValidPostalCode } from '../lib/validators.js';

describe('validators', () => {
    it('phone numbers', () => {
        expect(isValidPhone('(709) 555-0123')).toBe(true);
        expect(isValidPhone('+1 709 555 0123')).toBe(true);
        expect(isValidPhone('555-0123')).toBe(false);
        expect(isValidPhone('(109) 555-0123')).toBe(false);
        expect(isValidPhone('call me')).toBe(false);
    });

    it('emails', () => {
        expect(isValidEmail('piyush@example.com')).toBe(true);
        expect(isValidEmail('x@y')).toBe(false);
        expect(isValidEmail('no spaces@x.com')).toBe(false);
    });

    it('names', () => {
        expect(isValidName("Mary-Jane O'Neil")).toBe(true);
        expect(isValidName('José Álvarez')).toBe(true);
        expect(isValidName('R2D2')).toBe(false);
        expect(isValidName('A')).toBe(false);
    });

    it('postal codes are normalized to "A1C 1G9"', () => {
        expect(isValidPostalCode('a1c1g9')).toBe(true);
        expect(check.postalCode('a1c1g9')).toBe('A1C 1G9');
        expect(check.postalCode('A1C-1G9')).toBe('A1C 1G9');
        expect(check.postalCode('')).toBe('');
        expect(() => check.postalCode('12345')).toThrow(/postal code/);
    });

    it('throwing checks use BAD_USER_INPUT', () => {
        try {
            check.phone('123');
            throw new Error('should have thrown');
        } catch (err) {
            expect(err.extensions.code).toBe('BAD_USER_INPUT');
        }
    });

    it('passwords need 8+ chars with a letter and a number', () => {
        expect(check.password('secret12')).toBe('secret12');
        expect(() => check.password('short1')).toThrow();
        expect(() => check.password('lettersonly')).toThrow();
    });
});
