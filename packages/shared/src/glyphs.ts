export interface GlifoDefinicion {
  id: string;
  nombreVisual: string;
  color: string;
  /** SVG path en un viewBox de 0 0 32 32. Formas abstractas y neutras. */
  svgPath: string;
}

/**
 * Biblioteca de 16 glifos abstractos, neutros y distinguibles por forma y color
 * (accesibles para daltonismo). Ninguno sugiere significado histórico ni valencia.
 */
export const GLYPH_LIBRARY: readonly GlifoDefinicion[] = [
  {
    id: 'glifo_rombo_partido',
    nombreVisual: 'Rombo Partido',
    color: '#fbbf24',
    svgPath: 'M16 3 L29 16 L16 29 L3 16 Z M16 3 L16 29'
  },
  {
    id: 'glifo_doble_arco',
    nombreVisual: 'Doble Arco',
    color: '#38bdf8',
    svgPath: 'M5 13 A11 11 0 0 1 27 13 M8 22 A8 8 0 0 1 24 22 M16 14 L16 27'
  },
  {
    id: 'glifo_espiral_cuadrada',
    nombreVisual: 'Espiral Cuadrada',
    color: '#a78bfa',
    svgPath: 'M6 6 H26 V26 H10 V11 H21 V21 H14 V15'
  },
  {
    id: 'glifo_horquilla',
    nombreVisual: 'Horquilla',
    color: '#34d399',
    svgPath: 'M8 5 V15 C8 20 24 20 24 15 V5 M16 18 V28 M10 25 H22'
  },
  {
    id: 'glifo_reloj_arena',
    nombreVisual: 'Clepsidra',
    color: '#f472b6',
    svgPath: 'M6 5 H26 L16 16 L26 27 H6 L16 16 Z'
  },
  {
    id: 'glifo_cruz_anillo',
    nombreVisual: 'Anillo Cruzado',
    color: '#fb923c',
    svgPath: 'M16 5 A11 11 0 1 0 16 27 A11 11 0 1 0 16 5 Z M16 2 V30 M2 16 H30'
  },
  {
    id: 'glifo_escalonado',
    nombreVisual: 'Escalonado',
    color: '#facc15',
    svgPath: 'M4 25 H11 V19 H18 V13 H25 V7 M10 7 L25 22'
  },
  {
    id: 'glifo_delta_invertida',
    nombreVisual: 'Delta Doble',
    color: '#60a5fa',
    svgPath: 'M5 7 H27 L16 26 Z M10 13 H22 L16 22 Z'
  },
  {
    id: 'glifo_onda_triple',
    nombreVisual: 'Onda Triple',
    color: '#4ade80',
    svgPath: 'M4 9 Q10 4 16 9 T28 9 M4 16 Q10 11 16 16 T28 16 M4 23 Q10 18 16 23 T28 23'
  },
  {
    id: 'glifo_octogono_nucleo',
    nombreVisual: 'Núcleo Octogonal',
    color: '#f87171',
    svgPath: 'M11 4 H21 L28 11 V21 L21 28 H11 L4 21 V11 Z M13 13 H19 V19 H13 Z'
  },
  {
    id: 'glifo_llave_codo',
    nombreVisual: 'Codo Cruzado',
    color: '#2dd4bf',
    svgPath: 'M6 25 V9 H24 V25 M6 17 H24 M15 4 V28'
  },
  {
    id: 'glifo_punta_doble',
    nombreVisual: 'Punta Doble',
    color: '#c084fc',
    svgPath: 'M16 3 L23 12 H9 Z M16 29 L23 20 H9 Z M6 16 H26'
  },
  {
    id: 'glifo_prisma_vacio',
    nombreVisual: 'Prisma',
    color: '#e879f9',
    svgPath: 'M16 4 L27 25 H5 Z M16 4 V25 M10 18 H22'
  },
  {
    id: 'glifo_cuadricula',
    nombreVisual: 'Cuadrícula',
    color: '#93c5fd',
    svgPath: 'M6 6 H26 V26 H6 Z M16 6 V26 M6 16 H26'
  },
  {
    id: 'glifo_diapasón',
    nombreVisual: 'Tridente Neutro',
    color: '#fcd34d',
    svgPath: 'M7 6 V16 H25 V6 M16 6 V28 M11 28 H21'
  },
  {
    id: 'glifo_orbita',
    nombreVisual: 'Órbita',
    color: '#86efac',
    svgPath: 'M4 16 A12 6 0 1 0 28 16 A12 6 0 1 0 4 16 Z M16 4 A6 12 0 1 0 16 28 A6 12 0 1 0 16 4 Z'
  }
];

export function getGlyphById(id: string): GlifoDefinicion {
  return GLYPH_LIBRARY.find((g) => g.id === id) ?? GLYPH_LIBRARY[0];
}
