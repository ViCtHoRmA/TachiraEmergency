import { describe, expect, it } from 'vitest';
import { bboxDesdeRadio, dentroDeBbox, distanciaMetros, formatearDistancia } from './haversine.js';

describe('distanciaMetros', () => {
  it('es cero entre un punto y sí mismo', () => {
    expect(distanciaMetros({ lat: 7.77, lng: -72.22 }, { lat: 7.77, lng: -72.22 })).toBe(0);
  });

  it('calcula un grado de latitud (~111,2 km)', () => {
    const d = distanciaMetros({ lat: 7, lng: -72 }, { lat: 8, lng: -72 });
    expect(d).toBeGreaterThan(111000);
    expect(d).toBeLessThan(111400);
  });

  it('calcula la distancia San Cristóbal – Caracas (~657 km)', () => {
    const d = distanciaMetros({ lat: 7.7669, lng: -72.225 }, { lat: 10.4806, lng: -66.9036 });
    expect(d / 1000).toBeGreaterThan(640);
    expect(d / 1000).toBeLessThan(670);
  });

  it('es simétrica', () => {
    const a = { lat: 7.75, lng: -72.23 };
    const b = { lat: 7.79, lng: -72.2 };
    expect(distanciaMetros(a, b)).toBeCloseTo(distanciaMetros(b, a), 6);
  });
});

describe('formatearDistancia', () => {
  it('usa metros por debajo de 1 km y kilómetros por encima', () => {
    expect(formatearDistancia(347)).toBe('350 m');
    expect(formatearDistancia(1234)).toBe('1,2 km');
    expect(formatearDistancia(15400)).toBe('15 km');
    expect(formatearDistancia(NaN)).toBe('');
  });
});

describe('bbox', () => {
  it('detecta si un punto está dentro', () => {
    const bbox = [7.7, -72.3, 7.8, -72.2];
    expect(dentroDeBbox({ lat: 7.75, lng: -72.25 }, bbox)).toBe(true);
    expect(dentroDeBbox({ lat: 7.85, lng: -72.25 }, bbox)).toBe(false);
    expect(dentroDeBbox({ lat: 7.75, lng: -72.1 }, bbox)).toBe(false);
  });

  it('construye un bbox alrededor de un centro', () => {
    const centro = { lat: 7.7669, lng: -72.225 };
    const [sur, oeste, norte, este] = bboxDesdeRadio(centro, 5000);
    expect(distanciaMetros(centro, { lat: norte, lng: centro.lng })).toBeCloseTo(5000, 0);
    expect(distanciaMetros(centro, { lat: centro.lat, lng: este })).toBeCloseTo(5000, -1);
    expect(sur).toBeLessThan(centro.lat);
    expect(oeste).toBeLessThan(centro.lng);
  });
});
