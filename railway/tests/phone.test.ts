import {describe,it,expect} from 'vitest';
import {normalizeUSPhone,isUSPhoneClaim} from '../lib/phone';
describe('phone-only account input',()=>{
 it('normalizes a local number and NANP prefix',()=>{
   expect(normalizeUSPhone('(202) 555-0101')).toBe('+12025550101');
   expect(normalizeUSPhone('+1 202 555 0101')).toBe('+12025550101');
   expect(normalizeUSPhone('12025550101')).toBe('+12025550101');
 });
 it('rejects international, incomplete and malformed numbers',()=>{
   expect(normalizeUSPhone('+44 20 5555 0101')).toBeNull();
   expect(normalizeUSPhone('202555010')).toBeNull();
   expect(normalizeUSPhone('abc2025550101')).toBeNull();
   expect(isUSPhoneClaim('+12025550101')).toBe(true);
   expect(isUSPhoneClaim('+442055550101')).toBe(false);
 });
});
