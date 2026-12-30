import { describe, expect, it } from 'vitest';
import { normalizarTexto, palabras } from './normalizar.js';

describe('normalizarTexto', () => {
  it('quita tildes, mayúsculas y signos', () => {
    expect(normalizarTexto('  Clínica  San JOSÉ, C.A. ')).toBe('clinica san jose c a');
    expect(normalizarTexto('Niño')).toBe('nino');
  });

  it('conserva los subíndices y superíndices como dígitos', () => {
    expect(normalizarTexto('Vitamina B₁₂')).toBe('vitamina b12');
    expect(normalizarTexto('Vitamina B₆')).toBe('vitamina b6');
  });

  it('acepta valores vacíos', () => {
    expect(normalizarTexto(null)).toBe('');
    expect(normalizarTexto(undefined)).toBe('');
  });
});

describe('palabras', () => {
  it('divide en palabras normalizadas', () => {
    expect(palabras('Farmacia La Concordia')).toEqual(['farmacia', 'la', 'concordia']);
    expect(palabras('   ')).toEqual([]);
  });
});
