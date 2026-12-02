import { describe, expect, it } from 'vitest';
import {
  SECTOR_GUERRA_PACIFICO,
  validarSector,
  type Sector
} from '@juego/shared';

describe('validarSector', () => {
  it('valida correctamente el sector semilla de Guerra del Pacífico en modo PUBLICADO', () => {
    const res = validarSector(SECTOR_GUERRA_PACIFICO, { exigirPublicado: true });
    expect(res.errores).toEqual([]);
    expect(res.valido).toBe(true);
  });

  it('rechaza un concepto cuyo nombre supera 22 caracteres', () => {
    const copia: Sector = structuredClone(SECTOR_GUERRA_PACIFICO);
    copia.conceptos[0].nombre = 'Este nombre tiene demasiados caracteres para el UI';
    const res = validarSector(copia);
    expect(res.valido).toBe(false);
    expect(res.errores.some((e) => e.includes('22'))).toBe(true);
  });

  it('rechaza un reto cuya pista supera 45 caracteres', () => {
    const copia: Sector = structuredClone(SECTOR_GUERRA_PACIFICO);
    const reto = copia.acertijos_sala[0];
    if (reto.tipo === 'SELECCION_BOOLEANA') {
      reto.pista = 'Esta pista es extremadamente larga y supera claramente el límite de cuarenta y cinco';
    }
    const res = validarSector(copia);
    expect(res.valido).toBe(false);
    expect(res.errores.some((e) => e.includes('45'))).toBe(true);
  });

  it('rechaza un concepto usado en un reto que no figura en la leyenda de su códice de apoyo', () => {
    const copia: Sector = structuredClone(SECTOR_GUERRA_PACIFICO);
    // c_brena no está en la leyenda de cod_gp_01
    if (copia.acertijos_sala[0].tipo === 'SELECCION_BOOLEANA') {
      copia.acertijos_sala[0].opciones[3].concepto = 'c_brena';
    }
    const res = validarSector(copia);
    expect(res.valido).toBe(false);
    expect(res.errores.some((e) => e.includes('leyenda'))).toBe(true);
  });

  it('rechaza un reto que apunta a un códice inexistente', () => {
    const copia: Sector = structuredClone(SECTOR_GUERRA_PACIFICO);
    copia.acertijos_sala[0].codice_apoyo = 'cod_no_existe';
    const res = validarSector(copia);
    expect(res.valido).toBe(false);
    expect(res.errores.some((e) => e.includes('inexistente'))).toBe(true);
  });

  it('rechaza minijuegos del jefe que usen otro códice que no sea codice_jefe_id', () => {
    const copia: Sector = structuredClone(SECTOR_GUERRA_PACIFICO);
    copia.jefe.minijuegos[0].codice_apoyo = 'cod_gp_01';
    const res = validarSector(copia);
    expect(res.valido).toBe(false);
    expect(res.errores.some((e) => e.includes('codice_apoyo'))).toBe(true);
  });

  it('rechaza un sector en BORRADOR cuando exigirPublicado=true', () => {
    const copia: Sector = structuredClone(SECTOR_GUERRA_PACIFICO);
    copia.estado = 'BORRADOR';
    const res = validarSector(copia, { exigirPublicado: true });
    expect(res.valido).toBe(false);
    expect(res.errores.some((e) => e.includes('PUBLICADO'))).toBe(true);
  });
});
