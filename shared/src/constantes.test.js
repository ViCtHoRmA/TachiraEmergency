import { describe, expect, it } from 'vitest';
import { CENTRO_SAN_CRISTOBAL, TELEFONO_EMERGENCIA, ZONA_HORARIA } from './index.js';

describe('constantes compartidas', () => {
  it('define la zona horaria de Venezuela', () => {
    expect(ZONA_HORARIA).toBe('America/Caracas');
  });

  it('ubica el centro dentro de San Cristóbal', () => {
    expect(CENTRO_SAN_CRISTOBAL.lat).toBeGreaterThan(7.6);
    expect(CENTRO_SAN_CRISTOBAL.lat).toBeLessThan(7.9);
    expect(CENTRO_SAN_CRISTOBAL.lng).toBeGreaterThan(-72.4);
    expect(CENTRO_SAN_CRISTOBAL.lng).toBeLessThan(-72.1);
  });

  it('usa el 911 como teléfono de emergencia', () => {
    expect(TELEFONO_EMERGENCIA).toBe('911');
  });
});
