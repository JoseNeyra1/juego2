import {
  MAX_CONCEPTO_NOMBRE_LEN,
  MAX_PISTA_CONSIGNA_LEN,
  type Sector
} from '@juego/shared';
import type { AIProvider, GenerarSectorInput, GenerarSectorResultado } from './provider.js';

function slugify(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);
}

function sanitizarSectorIA(raw: Sector): Sector {
  const concepts = raw.conceptos.slice(0, 14).map((c) => ({
    ...c,
    nombre: c.nombre.slice(0, MAX_CONCEPTO_NOMBRE_LEN).trim()
  }));

  return {
    ...raw,
    estado: 'BORRADOR',
    version: raw.version || 1,
    conceptos: concepts,
    acertijos_sala: raw.acertijos_sala.map((r) => ({
      ...r,
      estado: 'BORRADOR',
      origen: 'IA',
      ...('pista' in r
        ? { pista: r.pista.slice(0, MAX_PISTA_CONSIGNA_LEN).trim() }
        : {})
    })) as Sector['acertijos_sala'],
    jefe: {
      ...raw.jefe,
      minijuegos: raw.jefe.minijuegos.map((m) => ({
        ...m,
        estado: 'BORRADOR',
        origen: 'IA',
        consigna: m.consigna.slice(0, MAX_PISTA_CONSIGNA_LEN).trim()
      }))
    }
  };
}

export class GeminiProvider implements AIProvider {
  constructor(
    private readonly defaultApiKey: string,
    private readonly model = 'gemini-2.5-flash-lite'
  ) {}

  async generarSector(input: GenerarSectorInput): Promise<GenerarSectorResultado> {
    const apiKey = input.apiKeyOverride?.trim() || this.defaultApiKey.trim();
    if (!apiKey) {
      throw new Error(
        'No hay GEMINI_API_KEY configurada. Ingresa una clave en el panel o configúrala en .env.'
      );
    }

    const sectorId = `sector_${slugify(input.tema)}_${Date.now().toString(36)}`;
    const prompt = `Eres un diseñador educativo para un Action RPG 2D escolar.
Genera un Sector completo en formato JSON ESTRICTO (sin markdown) para el tema: "${input.tema}".

TEXTO BASE DEL DOCENTE:
"""
${input.textoDocente}
"""

REGLAS OBLIGATORIAS DEL CONTRATO:
1. "sector_id": "${sectorId}", "tema": "${input.tema}", "version": 1, "estado": "BORRADOR".
2. "conceptos": entre 10 y 14 conceptos. Cada "nombre" debe medir <= 22 caracteres (¡estricto!).
3. "codices": exactamente 3 códices:
   - 2 códices con "tipo": "SECTOR" (ej. "cod_01", "cod_02") con crónica real basada en el texto del docente y "leyenda" (array de ids de conceptos).
   - 1 códice con "tipo": "JEFE" (id igual a "jefe.codice_jefe_id") enfocado en el clímax o personaje/evento central.
4. "acertijos_sala": exactamente 6 acertijos (2 de cada tipo) todos derivados de los códices de tipo SECTOR:
   - 2 con "tipo": "SELECCION_BOOLEANA" (4 opciones { "concepto", "correcta": boolean }, al menos 1 true).
   - 2 con "tipo": "SECUENCIA" (3 o 4 opciones { "concepto", "orden": 1..N }).
   - 2 con "tipo": "UNION_PARES" ("pares": 2 o 3 { "origen", "destino" }).
   - Toda "pista" debe medir <= 45 caracteres (¡estricto!).
   - Todos los conceptos usados (incluidos distractores) DEBEN existir en "leyenda" del "codice_apoyo" correspondiente.
5. "jefe": { "nombre": string, "codice_jefe_id": "cod_jefe", "minijuegos": [...] }.
   - Al menos 3 minijuegos alternando "mecanica": "PLATAFORMAS_SEGURAS" y "ORBES_OPCION_UNICA".
   - Todos los minijuegos DEBEN usar "codice_apoyo": "cod_jefe", "tiempo_seg": 7, "consigna" <= 45 caracteres, y 4 "opciones" ({ "concepto", "correcta" }) presentes en la leyenda de "cod_jefe".

Devuelve únicamente el objeto JSON válido.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error Gemini (${res.status}): ${errText.slice(0, 240)}`);
    }

    const payload = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Gemini no devolvió contenido JSON.');
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    const parsed = JSON.parse(cleaned) as Sector;
    return {
      sector: sanitizarSectorIA(parsed),
      proveedor: `gemini:${this.model}`
    };
  }
}
