import {describe,it,expect} from 'vitest';
import {translate} from '../lib/translations';
import {route} from '../lib/router';
import {riskFor,approvalRequired} from '../lib/security';
describe('Spanish interface',()=>{
  it('translates interface text without changing English or unknown input',()=>{
    expect(translate('es','Dashboard')).toBe('Mi panel');
    expect(translate('en','Dashboard')).toBe('Dashboard');
    expect(translate('es','  Dashboard ')).toBe('  Mi panel ');
    expect(translate('es','My personal task')).toBe('My personal task');
    expect(translate('es','constructor')).toBe('constructor');
  });
  it('recognizes Spanish chore types and preserves payment approval requirements',()=>{
    expect(route('Pagar la factura de electricidad')).toBe('bill');
    expect(route('Solicitar una cita con el médico')).toBe('appointment');
    expect(route('Organizar mi casa')).toBe('task');
    expect(route('Pay rent')).toBe('bill');
    expect(approvalRequired(riskFor('bill','Pagar mi factura'))).toBe(true);
    expect(approvalRequired(riskFor('appointment','Reservar una cita'))).toBe(true);
  });
});
