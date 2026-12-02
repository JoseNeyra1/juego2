import { z } from 'zod';

export const MAX_CONCEPTO_NOMBRE_LEN = 22;
export const MAX_PISTA_CONSIGNA_LEN = 45;

export const EstadoContenidoSchema = z.enum(['BORRADOR', 'REVISADO', 'PUBLICADO']);
export type EstadoContenido = z.infer<typeof EstadoContenidoSchema>;

export const OrigenSchema = z.enum(['IA', 'BD', 'DOCENTE']);
export type Origen = z.infer<typeof OrigenSchema>;

export const ConceptoSchema = z.object({
  id: z.string().min(1),
  nombre: z.string().min(1).max(MAX_CONCEPTO_NOMBRE_LEN)
});
export type Concepto = z.infer<typeof ConceptoSchema>;

export const TipoCodiceSchema = z.enum(['SECTOR', 'JEFE']);
export type TipoCodice = z.infer<typeof TipoCodiceSchema>;

export const CodiceSchema = z.object({
  id: z.string().min(1),
  tipo: TipoCodiceSchema,
  titulo: z.string().min(1),
  texto: z.string().min(1),
  leyenda: z.array(z.string().min(1)).min(1)
});
export type Codice = z.infer<typeof CodiceSchema>;

export const RetoBaseSchema = z.object({
  id: z.string().min(1),
  codice_apoyo: z.string().min(1),
  estado: EstadoContenidoSchema,
  origen: OrigenSchema.optional(),
  dificultad: z.number().int().min(1).max(5).optional(),
  explicacion: z.string().optional()
});

export const AcertijoSeleccionBooleanaSchema = RetoBaseSchema.extend({
  tipo: z.literal('SELECCION_BOOLEANA'),
  pista: z.string().min(1).max(MAX_PISTA_CONSIGNA_LEN),
  opciones: z
    .array(
      z.object({
        concepto: z.string().min(1),
        correcta: z.boolean()
      })
    )
    .min(2)
    .max(4)
});
export type AcertijoSeleccionBooleana = z.infer<typeof AcertijoSeleccionBooleanaSchema>;

export const AcertijoSecuenciaSchema = RetoBaseSchema.extend({
  tipo: z.literal('SECUENCIA'),
  pista: z.string().min(1).max(MAX_PISTA_CONSIGNA_LEN),
  opciones: z
    .array(
      z.object({
        concepto: z.string().min(1),
        orden: z.number().int().min(1)
      })
    )
    .min(3)
    .max(4)
});
export type AcertijoSecuencia = z.infer<typeof AcertijoSecuenciaSchema>;

export const AcertijoUnionParesSchema = RetoBaseSchema.extend({
  tipo: z.literal('UNION_PARES'),
  pista: z.string().min(1).max(MAX_PISTA_CONSIGNA_LEN),
  pares: z
    .array(
      z.object({
        origen: z.string().min(1),
        destino: z.string().min(1)
      })
    )
    .min(2)
    .max(3)
});
export type AcertijoUnionPares = z.infer<typeof AcertijoUnionParesSchema>;

export const AcertijoLaberintoSchema = RetoBaseSchema.extend({
  tipo: z.literal('LABERINTO'),
  profundidad: z.number().int().min(1).max(6),
  salas: z
    .array(
      z.object({
        pista: z.string().min(1).max(MAX_PISTA_CONSIGNA_LEN),
        puertas: z
          .array(
            z.object({
              concepto: z.string().min(1),
              correcta: z.boolean()
            })
          )
          .min(2)
          .max(4)
      })
    )
    .min(1)
});
export type AcertijoLaberinto = z.infer<typeof AcertijoLaberintoSchema>;

export const AcertijoSchema = z.discriminatedUnion('tipo', [
  AcertijoSeleccionBooleanaSchema,
  AcertijoSecuenciaSchema,
  AcertijoUnionParesSchema,
  AcertijoLaberintoSchema
]);
export type Acertijo = z.infer<typeof AcertijoSchema>;

export const MecanicaMinijuegoSchema = z.enum([
  'PLATAFORMAS_SEGURAS',
  'ORBES_OPCION_UNICA',
  'CAMBIO_POLARIDAD',
  'CHOQUE_PARES'
]);
export type MecanicaMinijuego = z.infer<typeof MecanicaMinijuegoSchema>;

export const MinijuegoSchema = RetoBaseSchema.extend({
  mecanica: MecanicaMinijuegoSchema,
  consigna: z.string().min(1).max(MAX_PISTA_CONSIGNA_LEN),
  tiempo_seg: z.number().min(4).max(12),
  opciones: z
    .array(
      z.object({
        concepto: z.string().min(1),
        correcta: z.boolean()
      })
    )
    .min(2)
    .max(4)
});
export type Minijuego = z.infer<typeof MinijuegoSchema>;

export const SectorSchema = z.object({
  sector_id: z.string().min(1),
  tema: z.string().min(1),
  version: z.number().int().min(1),
  estado: EstadoContenidoSchema,
  conceptos: z.array(ConceptoSchema).min(1),
  codices: z.array(CodiceSchema).min(1),
  acertijos_sala: z.array(AcertijoSchema).min(1),
  jefe: z.object({
    nombre: z.string().min(1),
    codice_jefe_id: z.string().min(1),
    minijuegos: z.array(MinijuegoSchema).min(1)
  })
});
export type Sector = z.infer<typeof SectorSchema>;

// ==================== EQUIPAMIENTO, COFRES, FORJA Y HABILIDADES ====================

export const RarezaSchema = z.enum(['COMUN', 'RARO', 'EPICO']);
export type Rareza = z.infer<typeof RarezaSchema>;

export const SlotEquipoSchema = z.enum(['ESPADA', 'ESCUDO', 'ARMADURA']);
export type SlotEquipo = z.infer<typeof SlotEquipoSchema>;

export const PasivaEpicaSchema = z.enum([
  'QUEMADURA_ESCALABLE',
  'CONTRAATAQUE_BLOQUEO',
  'EGIDA_UMBRAL'
]);
export type PasivaEpica = z.infer<typeof PasivaEpicaSchema>;

export const EquipoObjetoSchema = z.object({
  id: z.string(),
  slot: SlotEquipoSchema,
  nombre_base: z.string(),
  nombre_mostrar: z.string(),
  rareza: RarezaSchema,
  ataque_bonus: z.number(),
  defensa_bonus: z.number(),
  vida_bonus: z.number(),
  pasiva: PasivaEpicaSchema.nullable(),
  descripcion: z.string()
});
export type EquipoObjeto = z.infer<typeof EquipoObjetoSchema>;

export const EstadoCofreSchema = z.enum(['INTACTO', 'AGRIETADO', 'SELLADO']);
export type EstadoCofre = z.infer<typeof EstadoCofreSchema>;

export const TierHabilidadSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type TierHabilidad = z.infer<typeof TierHabilidadSchema>;

export const TipoFalloMinijuegoSchema = z.enum(['ATAQUE_CASTIGO', 'CURA_JEFE']);
export type TipoFalloMinijuego = z.infer<typeof TipoFalloMinijuegoSchema>;

export const CofreBalanceItemSchema = z.object({
  rareza_objeto: RarezaSchema,
  oro: z.number().nonnegative()
});

export const ConfigBalanceSchema = z.object({
  contador_preparacion_seg: z.number().positive(),
  cofres: z.object({
    INTACTO: CofreBalanceItemSchema,
    AGRIETADO: CofreBalanceItemSchema,
    SELLADO: CofreBalanceItemSchema
  }),
  restauracion: z.object({
    costo_oro: z.number().nonnegative()
  }),
  jefe: z.object({
    max_hp: z.number().positive(),
    umbrales: z.array(z.number().gt(0).lt(1)).min(1),
    ultimo_umbral_es_ronda_final: z.boolean(),
    multiplicador_vulnerable: z.number().positive(),
    duracion_vulnerable_seg: z.number().positive(),
    duracion_supervivencia_final_seg: z.number().positive(),
    curacion_fallo_pct: z.number().gt(0).lte(1),
    dano_castigo: z.number().int().positive()
  }),
  fallo_por_mecanica: z.object({
    PLATAFORMAS_SEGURAS: TipoFalloMinijuegoSchema,
    ORBES_OPCION_UNICA: TipoFalloMinijuegoSchema,
    CAMBIO_POLARIDAD: TipoFalloMinijuegoSchema,
    CHOQUE_PARES: TipoFalloMinijuegoSchema
  }),
  habilidades: z.object({
    tier_II_codice_pct: z.number().gt(0).lte(1),
    tier_III_codice_pct: z.number().gt(0).lte(1),
    lectura_min_seg: z.number().nonnegative()
  })
});
export type ConfigBalance = z.infer<typeof ConfigBalanceSchema>;

export const DEFAULT_CONFIG_BALANCE: ConfigBalance = {
  contador_preparacion_seg: 1200,
  cofres: {
    INTACTO: { rareza_objeto: 'EPICO', oro: 90 },
    AGRIETADO: { rareza_objeto: 'RARO', oro: 50 },
    SELLADO: { rareza_objeto: 'COMUN', oro: 20 }
  },
  restauracion: {
    costo_oro: 120
  },
  jefe: {
    max_hp: 1000,
    umbrales: [0.75, 0.5, 0.25],
    ultimo_umbral_es_ronda_final: true,
    multiplicador_vulnerable: 2.5,
    duracion_vulnerable_seg: 7,
    duracion_supervivencia_final_seg: 6,
    curacion_fallo_pct: 0.12,
    dano_castigo: 2
  },
  fallo_por_mecanica: {
    PLATAFORMAS_SEGURAS: 'ATAQUE_CASTIGO',
    ORBES_OPCION_UNICA: 'CURA_JEFE',
    CAMBIO_POLARIDAD: 'ATAQUE_CASTIGO',
    CHOQUE_PARES: 'CURA_JEFE'
  },
  habilidades: {
    tier_II_codice_pct: 0.5,
    tier_III_codice_pct: 1.0,
    lectura_min_seg: 2
  }
};

// ==================== SESIÓN INSTANCIADA ====================

export interface SalaInstanciada {
  sala_id: 'sala_a' | 'sala_b' | 'sala_c';
  tipo: 'SELECCION_BOOLEANA' | 'SECUENCIA' | 'UNION_PARES';
  variante_actual_index: number;
  variantes: AcertijoInstanciado[];
}

export type AcertijoInstanciado =
  | {
      id: string;
      tipo: 'SELECCION_BOOLEANA';
      codice_apoyo: string;
      pista: string;
      explicacion?: string;
      opciones: { concepto: string; correcta: boolean }[];
    }
  | {
      id: string;
      tipo: 'SECUENCIA';
      codice_apoyo: string;
      pista: string;
      explicacion?: string;
      opciones: { concepto: string; orden: number }[];
    }
  | {
      id: string;
      tipo: 'UNION_PARES';
      codice_apoyo: string;
      pista: string;
      explicacion?: string;
      origenes: string[];
      destinos: string[];
      pares: { origen: string; destino: string }[];
    };

export interface MinijuegoInstanciado {
  id: string;
  mecanica: MecanicaMinijuego;
  codice_apoyo: string;
  consigna: string;
  tiempo_seg: number;
  opciones: { concepto: string; correcta: boolean }[];
}

export interface JefeInstanciado {
  nombre: string;
  codice_jefe_id: string;
  minijuegos: MinijuegoInstanciado[];
}

export interface Sesion {
  sector_id: string;
  tema: string;
  semilla: string;
  asignacion_glifos: Record<string, string>;
  salas: SalaInstanciada[];
  jefe: JefeInstanciado;
}

// ==================== PROGRESO Y TELEMETRÍA ====================

export interface ProgresoJugador {
  jugador_id: string;
  sector_id: string;
  semilla: string;
  codices_recogidos: string[];
  codices_leidos: string[];
  tiempo_restante_seg: number;
  oro: number;
  fragmentos: Record<Rareza, number>;
  equipo_equipado: Record<SlotEquipo, EquipoObjeto>;
  inventario: EquipoObjeto[];
  cofres: Record<string, { estado: EstadoCofre; abierto: boolean; errores: number; variante_index: number }>;
  actualizado_en: string;
}

export const EventoTelemetriaSchema = z.object({
  jugador_id: z.string().min(1),
  sesion_id: z.string().min(1),
  semilla: z.string().min(1),
  sector_id: z.string().min(1),
  tipo: z.string().min(1),
  reto_id: z.string().optional(),
  tipo_reto: z.string().optional(),
  resultado: z.enum(['EXITO', 'FALLO', 'INFO']).optional(),
  tiempo_respuesta_ms: z.number().nonnegative().optional(),
  errores_previos: z.number().int().nonnegative().optional(),
  fase: z.enum(['SALA', 'JEFE', 'EXPLORACION', 'FORJA']).optional(),
  codice_pct: z.number().min(0).max(1).optional(),
  tiempo_contador_restante_seg: z.number().nonnegative().optional(),
  detalle: z.record(z.any()).optional(),
  marca_tiempo: z.string().min(1)
});
export type EventoTelemetria = z.infer<typeof EventoTelemetriaSchema>;
