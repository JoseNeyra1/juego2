import type { Sector } from './schemas.js';

/**
 * Sector semilla completo (Historia del Perú — Guerra del Pacífico).
 * Cumple estrictamente los límites de texto (concepto <= 22, pista/consigna <= 45)
 * e incluye 2 variantes por tipo de sala (A, B y C) para soportar la restauración de cofres.
 */
export const SECTOR_GUERRA_PACIFICO: Sector = {
  sector_id: 'sector_guerra_pacifico',
  tema: 'Guerra del Pacífico',
  version: 1,
  estado: 'PUBLICADO',
  conceptos: [
    { id: 'c_bolognesi', nombre: 'Francisco Bolognesi' },
    { id: 'c_ugarte', nombre: 'Alfonso Ugarte' },
    { id: 'c_grau', nombre: 'Miguel Grau' },
    { id: 'c_caceres', nombre: 'Andrés A. Cáceres' },
    { id: 'c_arica', nombre: 'Batalla de Arica' },
    { id: 'c_angamos', nombre: 'Combate de Angamos' },
    { id: 'c_brena', nombre: 'Campaña de la Breña' },
    { id: 'c_huascar', nombre: 'Monitor Huáscar' },
    { id: 'c_tarapaca', nombre: 'Batalla de Tarapacá' },
    { id: 'c_iquique', nombre: 'Combate de Iquique' },
    { id: 'c_f_1879', nombre: '8 de octubre de 1879' },
    { id: 'c_f_1880', nombre: '7 de junio de 1880' },
    { id: 'c_f_1866', nombre: '2 de mayo de 1866' },
    { id: 'c_f_abr1879', nombre: '5 de abril de 1879' }
  ],
  codices: [
    {
      id: 'cod_gp_01',
      tipo: 'SECTOR',
      titulo: 'Defensores del Sur',
      texto:
        'En 1879 inició la guerra el 5 de abril. Miguel Grau comandó el Monitor Huáscar en el Combate de Iquique y murió en el Combate de Angamos el 8 de octubre de 1879. Francisco Bolognesi y Alfonso Ugarte cayeron defendiendo el Morro en la Batalla de Arica el 7 de junio de 1880.',
      leyenda: [
        'c_bolognesi',
        'c_ugarte',
        'c_grau',
        'c_caceres',
        'c_arica',
        'c_angamos',
        'c_huascar',
        'c_iquique',
        'c_f_1879',
        'c_f_1880'
      ]
    },
    {
      id: 'cod_gp_02',
      tipo: 'SECTOR',
      titulo: 'Campañas Terrestres',
      texto:
        'Tras el Combate de Angamos en 1879, la Batalla de Tarapacá fue victoria peruana en noviembre de 1879. Luego ocurrió la Batalla de Arica en 1880. Andrés A. Cáceres dirigió la resistencia andina en la Campaña de la Breña entre 1881 y 1883.',
      leyenda: [
        'c_caceres',
        'c_bolognesi',
        'c_grau',
        'c_angamos',
        'c_tarapaca',
        'c_arica',
        'c_brena',
        'c_huascar'
      ]
    },
    {
      id: 'cod_gp_jefe',
      tipo: 'JEFE',
      titulo: 'El Combate de Angamos',
      texto:
        'El 8 de octubre de 1879, la escuadra chilena rodeó al Monitor Huáscar frente a Punta Angamos. El almirante Miguel Grau, llamado el Caballero de los Mares, cayó en su torre de mando honrando su deber.',
      leyenda: [
        'c_grau',
        'c_bolognesi',
        'c_ugarte',
        'c_caceres',
        'c_huascar',
        'c_angamos',
        'c_f_1879',
        'c_f_1880',
        'c_f_1866',
        'c_f_abr1879'
      ]
    }
  ],
  acertijos_sala: [
    // Sala A - Variante 1
    {
      id: 'sala_a_01',
      tipo: 'SELECCION_BOOLEANA',
      codice_apoyo: 'cod_gp_01',
      pista: 'Enciende a quienes murieron en Arica',
      opciones: [
        { concepto: 'c_bolognesi', correcta: true },
        { concepto: 'c_ugarte', correcta: true },
        { concepto: 'c_grau', correcta: false },
        { concepto: 'c_caceres', correcta: false }
      ],
      explicacion: 'Bolognesi y Ugarte murieron defendiendo el Morro de Arica en 1880.',
      dificultad: 1,
      origen: 'DOCENTE',
      estado: 'PUBLICADO'
    },
    // Sala A - Variante 2 (para restauración de cofre sellado)
    {
      id: 'sala_a_02',
      tipo: 'SELECCION_BOOLEANA',
      codice_apoyo: 'cod_gp_01',
      pista: 'Activa hechos de la campaña marítima',
      opciones: [
        { concepto: 'c_iquique', correcta: true },
        { concepto: 'c_angamos', correcta: true },
        { concepto: 'c_arica', correcta: false },
        { concepto: 'c_bolognesi', correcta: false }
      ],
      explicacion: 'Iquique y Angamos fueron combates navales de la campaña marítima.',
      dificultad: 1,
      origen: 'DOCENTE',
      estado: 'PUBLICADO'
    },
    // Sala B - Variante 1
    {
      id: 'sala_b_01',
      tipo: 'SECUENCIA',
      codice_apoyo: 'cod_gp_02',
      pista: 'Ordena del más antiguo al más reciente',
      opciones: [
        { concepto: 'c_angamos', orden: 1 },
        { concepto: 'c_tarapaca', orden: 2 },
        { concepto: 'c_arica', orden: 3 },
        { concepto: 'c_brena', orden: 4 }
      ],
      explicacion: 'Angamos (oct 1879), Tarapacá (nov 1879), Arica (1880) y Breña (1881-83).',
      dificultad: 2,
      origen: 'DOCENTE',
      estado: 'PUBLICADO'
    },
    // Sala B - Variante 2
    {
      id: 'sala_b_02',
      tipo: 'SECUENCIA',
      codice_apoyo: 'cod_gp_02',
      pista: 'Cronología: mar, Morro y sierra',
      opciones: [
        { concepto: 'c_angamos', orden: 1 },
        { concepto: 'c_arica', orden: 2 },
        { concepto: 'c_brena', orden: 3 }
      ],
      explicacion: 'Primero Angamos en 1879, luego Arica en 1880 y finalmente la Breña.',
      dificultad: 1,
      origen: 'DOCENTE',
      estado: 'PUBLICADO'
    },
    // Sala C - Variante 1
    {
      id: 'sala_c_01',
      tipo: 'UNION_PARES',
      codice_apoyo: 'cod_gp_02',
      pista: 'Une cada héroe con su campaña o batalla',
      pares: [
        { origen: 'c_bolognesi', destino: 'c_arica' },
        { origen: 'c_grau', destino: 'c_angamos' },
        { origen: 'c_caceres', destino: 'c_brena' }
      ],
      explicacion: 'Bolognesi en Arica, Grau en Angamos y Cáceres en la Breña.',
      dificultad: 2,
      origen: 'DOCENTE',
      estado: 'PUBLICADO'
    },
    // Sala C - Variante 2
    {
      id: 'sala_c_02',
      tipo: 'UNION_PARES',
      codice_apoyo: 'cod_gp_01',
      pista: 'Relaciona cada héroe o nave con su fecha',
      pares: [
        { origen: 'c_grau', destino: 'c_huascar' },
        { origen: 'c_angamos', destino: 'c_f_1879' },
        { origen: 'c_arica', destino: 'c_f_1880' }
      ],
      explicacion: 'Grau comandó el Huáscar; Angamos fue el 8 oct 1879 y Arica el 7 jun 1880.',
      dificultad: 2,
      origen: 'DOCENTE',
      estado: 'PUBLICADO'
    }
  ],
  jefe: {
    nombre: 'Guardián del Huáscar',
    codice_jefe_id: 'cod_gp_jefe',
    minijuegos: [
      {
        id: 'mj_01',
        mecanica: 'PLATAFORMAS_SEGURAS',
        codice_apoyo: 'cod_gp_jefe',
        consigna: 'Párate sobre quien murió en Angamos',
        tiempo_seg: 7,
        opciones: [
          { concepto: 'c_grau', correcta: true },
          { concepto: 'c_bolognesi', correcta: false },
          { concepto: 'c_ugarte', correcta: false },
          { concepto: 'c_caceres', correcta: false }
        ],
        estado: 'PUBLICADO'
      },
      {
        id: 'mj_02',
        mecanica: 'ORBES_OPCION_UNICA',
        codice_apoyo: 'cod_gp_jefe',
        consigna: '¿Cuándo fue el Combate de Angamos?',
        tiempo_seg: 7,
        opciones: [
          { concepto: 'c_f_1879', correcta: true },
          { concepto: 'c_f_1880', correcta: false },
          { concepto: 'c_f_1866', correcta: false },
          { concepto: 'c_f_abr1879', correcta: false }
        ],
        estado: 'PUBLICADO'
      },
      {
        id: 'mj_03',
        mecanica: 'PLATAFORMAS_SEGURAS',
        codice_apoyo: 'cod_gp_jefe',
        consigna: 'Elige la nave que comandó Miguel Grau',
        tiempo_seg: 7,
        opciones: [
          { concepto: 'c_huascar', correcta: true },
          { concepto: 'c_bolognesi', correcta: false },
          { concepto: 'c_f_1880', correcta: false },
          { concepto: 'c_f_1866', correcta: false }
        ],
        estado: 'PUBLICADO'
      },
      {
        id: 'mj_04',
        mecanica: 'ORBES_OPCION_UNICA',
        codice_apoyo: 'cod_gp_jefe',
        consigna: 'Golpea el combate del 8 de oct de 1879',
        tiempo_seg: 7,
        opciones: [
          { concepto: 'c_angamos', correcta: true },
          { concepto: 'c_f_1880', correcta: false },
          { concepto: 'c_bolognesi', correcta: false },
          { concepto: 'c_caceres', correcta: false }
        ],
        estado: 'PUBLICADO'
      }
    ]
  }
};
