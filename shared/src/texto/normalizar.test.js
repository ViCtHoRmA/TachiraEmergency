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
    expect(normalizarTexto('x² y¹')).toBe('x2 y1');
    // «º» y «°» siguen siendo separadores: las dos formas de «número» coinciden.
    expect(normalizarTexto('Farmacia Nº1')).toBe(normalizarTexto('Farmacia N°1'));
    expect(normalizarTexto('Farmacia Nº1')).toBe('farmacia n 1');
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
