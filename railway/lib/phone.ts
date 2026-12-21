// U.S. uses +1 followed by a ten-digit NANP number.
// The Firebase SMS region policy must separately allow the United States only.
export function normalizeUSPhone(value:string):string|null{
  const normalized=value.trim().replace(/[\s().-]/g,'');
  if(/^\d{10}$/.test(normalized))return '+1'+normalized;
  if(/^1\d{10}$/.test(normalized))return '+'+normalized;
  if(/^\+1\d{10}$/.test(normalized))return normalized;
  return null;
}
export function isUSPhoneClaim(value:unknown):value is string {
  return typeof value==='string'&&/^\+1\d{10}$/.test(value);
}
