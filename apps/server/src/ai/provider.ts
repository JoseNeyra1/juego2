import type { Sector } from '@juego/shared';

export interface GenerarSectorInput {
  tema: string;
  textoDocente: string;
  apiKeyOverride?: string;
}

export interface GenerarSectorResultado {
  sector: Sector;
  proveedor: string;
}

export interface AIProvider {
  generarSector(input: GenerarSectorInput): Promise<GenerarSectorResultado>;
}
