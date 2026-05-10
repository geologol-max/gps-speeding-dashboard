import { GPSEvent } from './types';
import { subDays, format, setHours, setMinutes } from 'date-fns';

const generateSampleData = (): GPSEvent[] => {
  const data: GPSEvent[] = [];
  const ppuBases = ['GL BASE NORTE', 'GP BASE SUR', 'PATRULLA ORIENTE', 'GL BASE CENTRAL', 'GP BASE PONIENTE'];
  const ppuLetters = ['ABCD', 'EFGH', 'IJKL', 'MNOP', 'QRST'];
  const locations = ['Av. Libertador 1200', 'Ruta 5 Norte km 45', 'Calle Arturo Prat 55', 'Av. Kennedy 9000', 'Camino a Melipilla 123'];
  
  const today = new Date();

  // Generate 1000 records to make it look more realistic
  for (let i = 0; i < 1000; i++) {
    const letters = ppuLetters[Math.floor(Math.random() * ppuLetters.length)];
    const digits = Math.floor(Math.random() * 90 + 10); // 10-99
    const base = ppuBases[Math.floor(Math.random() * ppuBases.length)];
    
    // Full string as in Column A: "ABCD12 GL BASE NORTE"
    const vehiculoFull = `${letters}${digits} ${base}`;
    
    const date = subDays(today, Math.floor(Math.random() * 15));
    const hour = Math.floor(Math.random() * 24);
    const minute = Math.floor(Math.random() * 60);
    const timestamp = setMinutes(setHours(date, hour), minute);
    
    const speedLimit = [120, 100, 90, 60, 50][Math.floor(Math.random() * 5)];
    // High probability of speeding to match user's context
    const isSpeeding = Math.random() < 0.85;
    const maxSpeed = isSpeeding 
      ? speedLimit + Math.floor(Math.random() * 50) + 1 
      : speedLimit - Math.floor(Math.random() * 30);
    const avgSpeed = Math.max(10, maxSpeed - Math.floor(Math.random() * 20));

    data.push({
      vehiculo: vehiculoFull,
      fecha: format(timestamp, 'yyyy-MM-dd'),
      horaInicio: format(timestamp, 'HH:mm'),
      horaFin: format(setMinutes(timestamp, minute + 10), 'HH:mm'),
      ubicacionInicio: locations[Math.floor(Math.random() * locations.length)],
      ubicacionFinal: locations[Math.floor(Math.random() * locations.length)],
      duracionH: 0.15,
      velocidadMaxima: maxSpeed,
      velocidadMedia: avgSpeed,
      limiteVelocidad: speedLimit,
      timestamp
    });
  }

  return data;
};

export const sampleData = generateSampleData();
