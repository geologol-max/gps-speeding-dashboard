/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface GPSEvent {
  vehiculo: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  ubicacionInicio: string;
  ubicacionFinal: string;
  duracionH: number;
  velocidadMaxima: number;
  velocidadMedia: number;
  limiteVelocidad: number;
  timestamp: Date;
}

export interface DashboardStats {
  totalRegistros: number;
  totalExcesos: number;
  maxVelocidadRecord: {
    valor: number;
    ppu: string;
    fecha: string;
    hora: string;
    lugar: string;
  } | null;
  ppuTopInfractor: {
    ppu: string;
    cantidad: number;
  } | null;
  horarioPico: string;
  fechaInicio: string;
  fechaFin: string;
}

export interface ChartData {
  name: string;
  value: number;
}
