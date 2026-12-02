import { describe, expect, it } from 'vitest';
import { SECTOR_GUERRA_PACIFICO } from '@juego/shared';
import { crearSesion, obtenerVarianteActualSala, seleccionarSiguienteVarianteSala } from '@juego/session';

describe('crearSesion determinista', () => {
  it('produce exactamente la misma sesión para la misma semilla', () => {
    const s1 = crearSesion(SECTOR_GUERRA_PACIFICO, 'semilla-aula-1');
    const s2 = crearSesion(SECTOR_GUERRA_PACIFICO, 'semilla-aula-1');
    expect(s1).toEqual(s2);
  });

  it('cambia la asignación de glifos cuando cambia la semilla', () => {
    const s1 = crearSesion(SECTOR_GUERRA_PACIFICO, 'semilla-A');
    const s2 = crearSesion(SECTOR_GUERRA_PACIFICO, 'semilla-B');
    expect(s1.asignacion_glifos).not.toEqual(s2.asignacion_glifos);
  });

  it('asigna un glifo único por concepto sin repetir dentro del sector', () => {
    const sesion = crearSesion(SECTOR_GUERRA_PACIFICO, 'sin-repetidos');
    const glifos = Object.values(sesion.asignacion_glifos);
    expect(glifos.length).toBe(SECTOR_GUERRA_PACIFICO.conceptos.length);
    expect(new Set(glifos).size).toBe(glifos.length);
  });

  it('rota a una variante distinta al restaurar un cofre sellado', () => {
    const sesion = crearSesion(SECTOR_GUERRA_PACIFICO, 'variantes-test');
    const salaA = sesion.salas.find((s) => s.sala_id === 'sala_a')!;
    const v1 = obtenerVarianteActualSala(salaA);
    const rotada = seleccionarSiguienteVarianteSala(salaA);
    const v2 = obtenerVarianteActualSala(rotada);
    expect(v1.id).not.toBe(v2.id);
  });
});
