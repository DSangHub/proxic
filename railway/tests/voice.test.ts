import {describe,expect,it} from 'vitest';
import {appendVoiceText,voiceError,voiceLocale} from '../lib/voice';
import {translate} from '../lib/translations';

describe('Voice commands',()=>{
  it('uses the selected English or Spanish recognition locale',()=>{
    expect(voiceLocale('en')).toBe('en-US');
    expect(voiceLocale('es')).toBe('es-US');
  });
  it('preserves typed text and appends spoken text within the field limit',()=>{
    expect(appendVoiceText('Pay','the water bill',1600)).toBe('Pay the water bill');
    expect(appendVoiceText('Pagar ','la factura',1600)).toBe('Pagar la factura');
    expect(appendVoiceText('Keep this','   ',1600)).toBe('Keep this');
    expect(appendVoiceText('abc','defghi',7)).toBe('abc def');
    expect(appendVoiceText('abcd','more',4)).toBe('abcd');
  });
  it('provides translated recovery for denied microphone permissions',()=>{
    expect(voiceError('not-allowed')).toContain('Microphone access was denied');
    expect(translate('es',voiceError('not-allowed'))).toContain('Se denegó el acceso al micrófono');
  });
});
