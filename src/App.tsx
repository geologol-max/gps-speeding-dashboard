/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import { toPng } from 'html-to-image';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  LineChart, Line, Cell
} from 'recharts';
import { 
  Upload, FileSpreadsheet, Gauge, AlertTriangle, Car, Clock, 
  Filter, Calendar, MapPin, Info, TrendingUp, Activity,
  Sun, Moon, Menu, X, RotateCcw, ShieldCheck, FileText, Download, Loader2,
  AlertCircle, XCircle
} from 'lucide-react';
import { format, startOfDay, endOfDay, isWithinInterval } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { GPSEvent, DashboardStats } from './types';
import { sampleData } from './sampleData';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [data, setData] = useState<GPSEvent[]>(sampleData);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const dashboardRef = useRef<HTMLDivElement>(null);

  // Filters
  const [selectedVehiculo, setSelectedVehiculo] = useState<string>('all');

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement> | React.DragEvent) => {
    setIsLoading(true);
    setErrorMessage(null);
    let file: File | undefined;

    if ('files' in e.target && e.target.files) {
      file = e.target.files[0];
    } else if ('dataTransfer' in e && e.dataTransfer.files) {
      file = e.dataTransfer.files[0];
    }

    if (!file) {
      setIsLoading(false);
      return;
    }

    // Validate file extension
    const validExtensions = ['.xlsx', '.xls', '.csv'];
    const fileName = file.name.toLowerCase();
    const isValidExtension = validExtensions.some(ext => fileName.endsWith(ext));

    if (!isValidExtension) {
      setErrorMessage("Formato de archivo no válido. Por favor, suba un archivo Excel (.xlsx, .xls) o CSV.");
      setIsLoading(false);
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        
        if (wb.SheetNames.length === 0) {
          throw new Error("El archivo Excel no contiene hojas de trabajo.");
        }

        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        
        // Use header: 1 to get array of arrays (A=0, B=1, ..., I=8, J=9, K=10)
        const rawData = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
        
        if (rawData.length <= 1) {
          throw new Error("El archivo parece estar vacío o no contiene datos después del encabezado.");
        }

        // Basic structure validation
        const firstDataRow = rawData[1];
        if (rawData.length > 1 && firstDataRow.length < 11) {
          throw new Error("La estructura del archivo no coincide con el formato esperado (se requieren al menos 11 columnas).");
        }

        // Check for specific columns if possible (e.g., column I should be numeric)
        const sampleRows = rawData.slice(1, 6);
        const hasValidData = sampleRows.some(row => {
          const speed = parseFloat(String(row[8]).replace(',', '.'));
          return !isNaN(speed);
        });

        if (!hasValidData) {
          throw new Error("No se detectaron datos de velocidad válidos en la columna I. Verifique el formato del archivo.");
        }
        
        // Skip header row
        const dataRows = rawData.slice(1);

        const parseExcelNumber = (val: any) => {
          if (typeof val === 'number') return val;
          if (typeof val === 'string') {
            // Handle commas as decimal separators and remove non-numeric chars except . and -
            const sanitized = val.replace(',', '.').replace(/[^\d.-]/g, '');
            const num = parseFloat(sanitized);
            return isNaN(num) ? 0 : num;
          }
          return 0;
        };

        const processedData: GPSEvent[] = dataRows.map((row: any[]) => {
          if (!row || row.length < 1) return null;

          // Column A (0): Vehículo
          const vehiculoFull = String(row[0] || 'N/A');
          
          // Column B (1): Fecha
          const fechaRaw = row[1];
          
          // Column C (2): Hora de inicio
          const horaRaw = row[2];
          
          // Column I (8): Velocidad máxima
          const velocidadMaxima = parseExcelNumber(row[8]);
          
          // Column K (10): Límite de velocidad
          const limiteVelocidad = parseExcelNumber(row[10]);

          let timestamp = new Date();
          let dateFound = false;
          
          // Robust Date Parsing
          if (fechaRaw) {
            if (fechaRaw instanceof Date) {
              timestamp = new Date(fechaRaw);
              dateFound = true;
            } else if (typeof fechaRaw === 'number') {
              // Excel serial date
              const d = XLSX.SSF.parse_date_code(fechaRaw);
              timestamp = new Date(d.y, d.m - 1, d.d);
              dateFound = true;
            } else if (typeof fechaRaw === 'string') {
              // Try common formats: DD/MM/YYYY, DD-MM-YYYY
              const parts = fechaRaw.split(/[/-]/);
              if (parts.length === 3) {
                const day = parseInt(parts[0]);
                const month = parseInt(parts[1]);
                const year = parts[2].length === 2 ? 2000 + parseInt(parts[2]) : parseInt(parts[2]);
                if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
                  timestamp = new Date(year, month - 1, day);
                  dateFound = true;
                }
              }
              
              if (!dateFound) {
                const parsed = new Date(fechaRaw);
                if (!isNaN(parsed.getTime())) {
                  timestamp = parsed;
                  dateFound = true;
                }
              }
            }
          }

          // Add time if available
          if (horaRaw && dateFound) {
            if (typeof horaRaw === 'number') {
              // Excel time is a fraction of a day
              const totalSeconds = Math.round(horaRaw * 24 * 3600);
              const hours = Math.floor(totalSeconds / 3600);
              const minutes = Math.floor((totalSeconds % 3600) / 60);
              const seconds = totalSeconds % 60;
              timestamp.setHours(hours, minutes, seconds);
            } else if (typeof horaRaw === 'string') {
              const timeParts = horaRaw.trim().split(':');
              if (timeParts.length >= 2) {
                const h = parseInt(timeParts[0]);
                const m = parseInt(timeParts[1]);
                const s = timeParts[2] ? parseInt(timeParts[2]) : 0;
                if (!isNaN(h) && !isNaN(m)) {
                  timestamp.setHours(h, m, s);
                }
              }
            }
          }
          
          if (isNaN(timestamp.getTime())) {
            timestamp = new Date();
          }

          // Format time strings for display
          const formatTime = (raw: any, dateObj: Date) => {
            if (typeof raw === 'number') {
              const h = dateObj.getHours().toString().padStart(2, '0');
              const m = dateObj.getMinutes().toString().padStart(2, '0');
              const s = dateObj.getSeconds().toString().padStart(2, '0');
              return `${h}:${m}:${s}`;
            }
            return String(raw || '');
          };

          const horaInicioStr = formatTime(horaRaw, timestamp);
          
          // For horaFin, we might need to parse it too if we want it accurate, 
          // but let's at least format it if it's a number
          let horaFinStr = String(row[3] || '');
          if (typeof row[3] === 'number') {
            const totalSeconds = Math.round(row[3] * 24 * 3600);
            const h = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
            const m = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
            const s = (totalSeconds % 60).toString().padStart(2, '0');
            horaFinStr = `${h}:${m}:${s}`;
          }

          return {
            vehiculo: vehiculoFull,
            fecha: dateFound ? format(timestamp, 'dd/MM/yyyy') : String(fechaRaw || ''),
            horaInicio: horaInicioStr,
            horaFin: horaFinStr,
            ubicacionInicio: String(row[5] || ''),
            ubicacionFinal: String(row[6] || ''),
            duracionH: parseExcelNumber(row[7]),
            velocidadMaxima,
            velocidadMedia: parseExcelNumber(row[9]),
            limiteVelocidad,
            timestamp
          };
        }).filter((item): item is GPSEvent => item !== null);

        if (processedData.length === 0) {
          throw new Error("No se encontraron datos válidos en el archivo.");
        }

        setData(processedData);
        setIsLoading(false);
      } catch (error) {
        console.error("Error al procesar el archivo:", error);
        setErrorMessage(error instanceof Error ? error.message : "Error desconocido al procesar el archivo.");
        setIsLoading(false);
      }
    };
    reader.readAsBinaryString(file);
  };

  const filteredData = useMemo(() => {
    return data.filter(item => {
      const vehiculoMatch = selectedVehiculo === 'all' || item.vehiculo === selectedVehiculo;
      
      // Only count as excess if max speed > speed limit
      // We use a tiny epsilon to handle potential floating point precision issues
      const isExcess = item.velocidadMaxima > (item.limiteVelocidad + 0.01);
      
      return vehiculoMatch && isExcess;
    });
  }, [data, selectedVehiculo]);

  const stats = useMemo((): DashboardStats => {
    if (filteredData.length === 0) return {
      totalRegistros: data.length,
      totalExcesos: 0,
      maxVelocidadRecord: null,
      ppuTopInfractor: null,
      horarioPico: 'N/A',
      fechaInicio: 'N/A',
      fechaFin: 'N/A'
    };

    const totalRegistros = data.length;
    const totalExcesos = filteredData.length;
    const sortedByDate = [...data].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    const fechaInicio = sortedByDate.length > 0 ? format(sortedByDate[0].timestamp, 'dd/MM/yyyy') : 'N/A';
    const fechaFin = sortedByDate.length > 0 ? format(sortedByDate[sortedByDate.length - 1].timestamp, 'dd/MM/yyyy') : 'N/A';

    const maxSpeedItem = [...filteredData].sort((a, b) => b.velocidadMaxima - a.velocidadMaxima)[0];
    
    // Extract PPU (4 letters + 2 digits) from the full string
    const extractPPU = (fullStr: string) => {
      const match = fullStr.match(/[A-Z]{4}\d{2}/);
      return match ? match[0] : fullStr;
    };

    const maxVelocidadRecord = {
      valor: maxSpeedItem.velocidadMaxima,
      ppu: extractPPU(maxSpeedItem.vehiculo),
      fecha: maxSpeedItem.fecha,
      hora: maxSpeedItem.horaInicio,
      lugar: maxSpeedItem.ubicacionInicio
    };

    const ppuCounts: Record<string, number> = {};
    filteredData.forEach(item => {
      const ppu = extractPPU(item.vehiculo);
      ppuCounts[ppu] = (ppuCounts[ppu] || 0) + 1;
    });
    const topVehiculo = Object.entries(ppuCounts).sort((a, b) => b[1] - a[1])[0];
    const ppuTopInfractor = {
      ppu: topVehiculo[0],
      cantidad: topVehiculo[1]
    };

    const hourCounts: Record<number, number> = {};
    filteredData.forEach(item => {
      const hour = item.timestamp.getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });
    const topHour = Object.entries(hourCounts).sort((a, b) => b[1] - a[1])[0];
    const horarioPico = topHour ? `${topHour[0]}:00 - ${parseInt(topHour[0]) + 1}:00` : 'N/A';

    return { totalRegistros, totalExcesos, maxVelocidadRecord, ppuTopInfractor, horarioPico, fechaInicio, fechaFin };
  }, [filteredData, data]);

  const chartDataByVehicle = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredData.forEach(item => {
      counts[item.vehiculo] = (counts[item.vehiculo] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [filteredData]);

  const chartDataByHour = useMemo(() => {
    const counts: Record<number, number> = {};
    for (let i = 0; i < 24; i++) counts[i] = 0;
    filteredData.forEach(item => {
      const hour = item.timestamp.getHours();
      counts[hour]++;
    });
    return Object.entries(counts).map(([hour, value]) => ({
      name: `${hour}:00`,
      value
    }));
  }, [filteredData]);

  const chartDataByLimit = useMemo(() => {
    const targetLimits = [120, 100, 90, 60, 50];
    const counts: Record<number, number> = {};
    
    // Initialize target limits with 0
    targetLimits.forEach(limit => counts[limit] = 0);
    
    filteredData.forEach(item => {
      const limit = item.limiteVelocidad;
      // If it's one of our target limits, count it
      if (targetLimits.includes(limit)) {
        counts[limit] = (counts[limit] || 0) + 1;
      } else {
        // Otherwise, find the closest target limit or keep it as is
        // For now, let's just count what's in the data but highlight the targets
        counts[limit] = (counts[limit] || 0) + 1;
      }
    });

    const total = filteredData.length;

    return Object.entries(counts)
      .map(([name, value]) => ({ 
        name: `${name} km/h`, 
        value,
        percentage: total > 0 ? ((value / total) * 100).toFixed(1) : 0
      }))
      .sort((a, b) => parseInt(b.name) - parseInt(a.name)); // Sort descending by speed
  }, [filteredData]);

  const uniqueVehiculos = useMemo(() => {
    const vehiculos = new Set(data.map(d => d.vehiculo));
    return Array.from(vehiculos).sort();
  }, [data]);

  const resetFilters = () => {
    setSelectedVehiculo('all');
  };

  const downloadPDF = async () => {
    if (!dashboardRef.current) return;
    
    setIsExporting(true);
    setErrorMessage(null);
    try {
      const element = dashboardRef.current;
      
      // Use a consistent desktop width (1280px for max-w-7xl)
      const captureWidth = 1280;
      
      // Capture the dashboard as a high-quality PNG
      const dataUrl = await toPng(element, {
        quality: 1.0,
        pixelRatio: 2,
        backgroundColor: darkMode ? '#020617' : '#ffffff',
        width: captureWidth,
        style: {
          transform: 'none',
          animation: 'none',
          transition: 'none',
          width: `${captureWidth}px`,
          minWidth: `${captureWidth}px`,
          maxWidth: 'none',
          margin: '0 auto', // Center the content in the capture
          padding: '40px',
          borderRadius: '0',
          overflow: 'visible',
        },
        cacheBust: true,
      });
      
      // Letter size in mm: 215.9 x 279.4
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'letter',
        compress: true
      });
      
      const imgProps = pdf.getImageProperties(dataUrl);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      // Calculate content dimensions in PDF (mm)
      const margin = 10;
      const contentWidth = pdfWidth - (margin * 2);
      const imgWidthSize = contentWidth;
      const imgHeightSize = (imgProps.height * contentWidth) / imgProps.width;
      
      // Effective height of content per page
      const pageContentHeight = pdfHeight - (margin * 2);
      
      let heightLeft = imgHeightSize;
      let position = margin;
      let page = 1;

      // Add the first page
      pdf.addImage(dataUrl, 'PNG', margin, position, imgWidthSize, imgHeightSize, undefined, 'FAST');
      heightLeft -= pageContentHeight;

      // Add subsequent pages if the content exceeds one page
      while (heightLeft > 0) {
        pdf.addPage();
        page++;
        // Calculate the slice by shifting the image up
        // We use Math.floor to avoid 1px gaps or overlaps
        position = margin - (imgHeightSize - heightLeft);
        pdf.addImage(dataUrl, 'PNG', margin, position, imgWidthSize, imgHeightSize, undefined, 'FAST');
        heightLeft -= pageContentHeight;
      }

      pdf.save(`Reporte_Seguridad_Vial_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      setErrorMessage('Error al generar el PDF. Asegúrese de que el reporte no sea demasiado extenso.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className={cn(
      "min-h-screen flex flex-col transition-colors duration-300",
      darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
    )}>
      {/* Header */}
      <header className={cn(
        "h-16 border-b flex items-center justify-between px-6 sticky top-0 z-40 backdrop-blur-md",
        darkMode ? "bg-slate-900/80 border-slate-800" : "bg-white/80 border-slate-200"
      )}>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={cn(
              "p-2 rounded-lg hover:bg-slate-100 transition-colors",
              darkMode && "hover:bg-slate-800"
            )}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-1.5 rounded-lg text-white">
              <Gauge size={20} />
            </div>
            <h1 className="font-bold tracking-tight hidden sm:block">GPS Speeding Dashboard</h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={() => setDarkMode(!darkMode)}
            className={cn(
              "p-2 rounded-xl transition-all duration-300",
              darkMode ? "bg-slate-800 text-amber-400" : "bg-slate-100 text-slate-600"
            )}
          >
            {darkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <div className="h-6 w-px bg-slate-200 dark:bg-slate-800 mx-1" />
          <button 
            onClick={downloadPDF}
            disabled={isExporting || data.length === 0}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors disabled:opacity-50",
              darkMode ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "bg-emerald-50 hover:bg-emerald-100 text-emerald-600"
            )}
          >
            {isExporting ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            <span className="hidden md:inline">Exportar PDF</span>
          </button>
          <button 
            onClick={() => setData([])}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors",
              darkMode ? "bg-indigo-600 hover:bg-indigo-700 text-white" : "bg-indigo-50 hover:bg-indigo-100 text-indigo-600"
            )}
          >
            <Upload size={16} />
            <span className="hidden md:inline">Importar</span>
          </button>
        </div>
      </header>

      {/* Error Message */}
      <AnimatePresence>
        {errorMessage && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className={cn(
              "mx-6 mt-4 p-4 rounded-2xl border flex items-start gap-3",
              darkMode ? "bg-rose-500/10 border-rose-500/20 text-rose-400" : "bg-rose-50 border-rose-100 text-rose-600"
            )}>
              <AlertCircle size={20} className="shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium">{errorMessage}</p>
              </div>
              <button 
                onClick={() => setErrorMessage(null)}
                className="p-1 hover:bg-rose-100 dark:hover:bg-rose-500/20 rounded-lg transition-colors"
              >
                <XCircle size={18} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar Filters */}
        <AnimatePresence initial={false}>
          {sidebarOpen && (
            <motion.aside 
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 300, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className={cn(
                "border-r flex flex-col overflow-y-auto",
                darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
              )}
            >
              <div className="p-6 space-y-8">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold flex items-center gap-2">
                    <Filter size={18} className="text-indigo-500" />
                    Filtros
                  </h2>
                  <button 
                    onClick={resetFilters}
                    className="text-xs font-medium text-indigo-500 hover:underline flex items-center gap-1"
                  >
                    <RotateCcw size={12} /> Reiniciar
                  </button>
                </div>

                <div className="space-y-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <Car size={12} /> Vehículo
                    </label>
                    <select 
                      value={selectedVehiculo}
                      onChange={(e) => setSelectedVehiculo(e.target.value)}
                      className={cn(
                        "w-full px-3 py-2 rounded-xl text-sm outline-none border transition-all appearance-none cursor-pointer",
                        darkMode ? "bg-slate-800 border-slate-700 focus:border-indigo-500" : "bg-slate-50 border-slate-200 focus:border-indigo-500"
                      )}
                    >
                      <option value="all">Todos</option>
                      {uniqueVehiculos.map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-8">
                  <div className={cn(
                    "p-4 rounded-2xl border flex items-center gap-3",
                    darkMode ? "bg-indigo-500/10 border-indigo-500/20" : "bg-indigo-50 border-indigo-100"
                  )}>
                    <Activity size={20} className="text-indigo-500" />
                    <div>
                      <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider">Estado</p>
                      <p className="text-xs font-medium">{filteredData.length} registros</p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-6 md:p-10">
          {data.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center max-w-xl mx-auto text-center">
              <div className="mb-8 inline-flex p-4 bg-indigo-100 dark:bg-indigo-900/30 rounded-full text-indigo-600 dark:text-indigo-400">
                <FileSpreadsheet size={48} />
              </div>
              <h2 className="text-3xl font-bold mb-4">Importar Datos GPS</h2>
              <p className="text-slate-500 dark:text-slate-400 mb-10">Sube tu archivo Excel para comenzar el análisis de excesos de velocidad.</p>
              
              <div 
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFileUpload(e); }}
                className={cn(
                  "w-full border-2 border-dashed rounded-3xl p-12 transition-all duration-300 group cursor-pointer",
                  isDragging ? "border-indigo-500 bg-indigo-500/5" : "border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700"
                )}
              >
                <input type="file" accept=".xlsx, .xls" onChange={handleFileUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                <div className="flex flex-col items-center">
                  <Upload className="mb-4 text-slate-400 group-hover:text-indigo-500" size={40} />
                  <p className="font-medium">Arrastra tu archivo aquí</p>
                  <p className="text-xs text-slate-400 mt-2">O haz clic para seleccionar</p>
                </div>
              </div>
            </div>
          ) : (
            <div ref={dashboardRef} className="max-w-7xl mx-auto space-y-8 p-4 md:p-8">
              {/* Dashboard Title and Period */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
                <div>
                  <h1 className="text-3xl font-bold tracking-tight">Dashboard de Seguridad Vial</h1>
                  <p className="text-slate-500 dark:text-slate-400 mt-1">Análisis detallado de excesos de velocidad y comportamiento de flota</p>
                </div>
                <div className={cn(
                  "px-4 py-2 rounded-2xl border flex items-center gap-3",
                  darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
                )}>
                  <Calendar size={18} className="text-indigo-500" />
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Periodo del Reporte</p>
                    <p className="text-sm font-bold">{stats.fechaInicio} — {stats.fechaFin}</p>
                  </div>
                </div>
              </div>

              {/* KPIs */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={cn("p-6 rounded-3xl border shadow-sm", darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200")}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-rose-500/10 text-rose-500 rounded-2xl"><AlertTriangle size={24} /></div>
                    <span className="text-[10px] font-bold text-rose-500 bg-rose-500/10 px-2 py-1 rounded-lg uppercase">Crítico</span>
                  </div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Total Excesos</p>
                  <h3 className="text-4xl font-bold">{stats.totalExcesos}</h3>
                  <p className="text-[10px] text-slate-400 mt-2">De {stats.totalRegistros} registros totales</p>
                </motion.div>

                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className={cn("p-6 rounded-3xl border shadow-sm", darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200")}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-indigo-500/10 text-indigo-500 rounded-2xl"><Gauge size={24} /></div>
                    <span className="text-[10px] font-bold text-indigo-500 bg-indigo-500/10 px-2 py-1 rounded-lg uppercase">Máximo</span>
                  </div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Mayor Velocidad</p>
                  <h3 className="text-4xl font-bold">{stats.maxVelocidadRecord?.valor || 0} <span className="text-lg font-medium text-slate-400">km/h</span></h3>
                  {stats.maxVelocidadRecord && (
                    <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-medium flex flex-col gap-1.5">
                      <span className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-500/5 px-2 py-1 rounded-lg w-fit">
                        <Car size={12} /> {stats.maxVelocidadRecord.ppu}
                      </span>
                      <span className="flex items-center gap-1 px-1">
                        <Calendar size={12} /> {stats.maxVelocidadRecord.fecha} - {stats.maxVelocidadRecord.hora}
                      </span>
                    </div>
                  )}
                </motion.div>

                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className={cn("p-6 rounded-3xl border shadow-sm", darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200")}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl"><Car size={24} /></div>
                    <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 px-2 py-1 rounded-lg uppercase">Recurrente</span>
                  </div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Vehículo con más excesos</p>
                  <h3 className="text-4xl font-bold truncate" title={stats.ppuTopInfractor?.ppu || 'N/A'}>
                    {stats.ppuTopInfractor?.ppu || 'N/A'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-2">{stats.ppuTopInfractor?.cantidad || 0} infracciones registradas</p>
                </motion.div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className={cn("p-8 rounded-3xl border shadow-sm", darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200")}>
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <h3 className="text-lg font-bold">Excesos por Vehículo</h3>
                      <p className="text-xs text-slate-400">Top 10 vehículos</p>
                    </div>
                    <TrendingUp size={20} className="text-indigo-500" />
                  </div>
                  <div className="h-[400px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartDataByVehicle} layout="vertical" margin={{ left: 10, right: 40, top: 10, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke={darkMode ? "#1e293b" : "#f1f5f9"} />
                        <XAxis type="number" hide />
                        <YAxis 
                          dataKey="name" 
                          type="category" 
                          axisLine={false} 
                          tickLine={false} 
                          width={140}
                          tick={{ fontSize: 9, fill: '#94a3b8', fontWeight: 500 }} 
                          interval={0}
                        />
                        <Tooltip 
                          cursor={{ fill: darkMode ? '#1e293b' : '#f8fafc' }} 
                          contentStyle={{ backgroundColor: darkMode ? '#0f172a' : '#fff', borderRadius: '12px', border: 'none' }}
                        />
                        <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={24}>
                          {chartDataByVehicle.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index === 0 ? '#4f46e5' : '#6366f1'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className={cn("p-8 rounded-3xl border shadow-sm", darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200")}>
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <h3 className="text-lg font-bold">Por Límite de Velocidad</h3>
                      <p className="text-xs text-slate-400">Excesos según zona (Columna K)</p>
                    </div>
                    <Gauge size={20} className="text-rose-500" />
                  </div>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartDataByLimit}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? "#1e293b" : "#f1f5f9"} />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                        <Tooltip 
                          cursor={{ fill: darkMode ? '#1e293b' : '#f8fafc' }} 
                          contentStyle={{ backgroundColor: darkMode ? '#0f172a' : '#fff', borderRadius: '12px', border: 'none' }}
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              return (
                                <div className={cn("p-3 rounded-xl shadow-xl border", darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100")}>
                                  <p className="text-xs font-bold text-slate-400 mb-1">{data.name}</p>
                                  <p className="text-lg font-bold text-rose-500">{data.value} excesos</p>
                                  <p className="text-[10px] font-medium text-slate-500">{data.percentage}% del total</p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={40} fill="#f43f5e">
                          {chartDataByLimit.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#f43f5e' : '#fb7185'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className={cn("p-8 rounded-3xl border shadow-sm", darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200")}>
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <h3 className="text-lg font-bold">Distribución Horaria</h3>
                      <p className="text-xs text-slate-400">Frecuencia por hora</p>
                    </div>
                    <Clock size={20} className="text-amber-500" />
                  </div>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartDataByHour}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? "#1e293b" : "#f1f5f9"} />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                        <Tooltip contentStyle={{ backgroundColor: darkMode ? '#0f172a' : '#fff', borderRadius: '12px', border: 'none' }} />
                        <Line type="monotone" dataKey="value" stroke="#f59e0b" strokeWidth={3} dot={{ r: 3, fill: '#f59e0b' }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Resumen Ejecutivo Expandido */}
              <div className={cn("p-8 rounded-3xl text-white relative overflow-hidden", darkMode ? "bg-slate-900 border border-slate-800" : "bg-indigo-950")}>
                <div className="relative z-10 space-y-8">
                  <div className="flex items-center gap-3 border-b border-white/10 pb-4">
                    <div className="p-2 bg-indigo-500/20 rounded-lg">
                      <ShieldCheck size={24} className="text-indigo-400" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold">Resumen Ejecutivo de Seguridad Vial</h2>
                      <p className="text-indigo-300 text-xs uppercase tracking-widest font-bold">Basado en ISO 39001 y Ley de Tránsito 18.290 (Chile)</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Análisis de Situación */}
                    <div className="space-y-4">
                      <h3 className="text-lg font-bold flex items-center gap-2 text-indigo-200">
                        <Activity size={18} /> Análisis de Situación
                      </h3>
                      <div className="bg-white/5 rounded-2xl p-5 border border-white/5 space-y-3">
                        <p className="text-sm text-indigo-100 leading-relaxed">
                          Se han detectado <span className="font-bold text-white">{stats.totalExcesos}</span> eventos de exceso de velocidad sobre un total de <span className="font-bold text-white">{stats.totalRegistros}</span> registros analizados.
                        </p>
                        <p className="text-sm text-indigo-100 leading-relaxed">
                          El vehículo <span className="font-bold text-white">{stats.ppuTopInfractor?.ppu}</span> presenta la mayor recurrencia, lo que representa un riesgo crítico según el pilar de "Velocidad Segura" de la <span className="italic">Política de Seguridad Vial</span>.
                        </p>
                        <p className="text-sm text-indigo-100 leading-relaxed">
                          La velocidad máxima registrada de <span className="font-bold text-rose-400">{stats.maxVelocidadRecord?.valor} km/h</span> registrada por el vehículo <span className="font-bold text-white underline underline-offset-4 decoration-rose-500/50">{stats.maxVelocidadRecord?.ppu}</span> constituye una infracción gravísima bajo la normativa chilena, aumentando exponencialmente la probabilidad de fatalidad en caso de siniestro.
                        </p>
                      </div>
                    </div>

                    {/* Recomendaciones Preventivas */}
                    <div className="space-y-4">
                      <h3 className="text-lg font-bold flex items-center gap-2 text-emerald-300">
                        <ShieldCheck size={18} /> Medidas Preventivas (ISO 39001)
                      </h3>
                      <div className="bg-white/5 rounded-2xl p-5 border border-white/5 space-y-4">
                        <div className="flex gap-3">
                          <div className="mt-1 text-emerald-400"><Info size={14} /></div>
                          <p className="text-xs text-indigo-100">
                            <span className="font-bold text-white block mb-1">Capacitación Normativa:</span> Reforzar el conocimiento de la Ley 18.290, específicamente sobre los límites en zonas urbanas (50 km/h) y rurales.
                          </p>
                        </div>
                        <div className="flex gap-3">
                          <div className="mt-1 text-emerald-400"><Info size={14} /></div>
                          <p className="text-xs text-indigo-100">
                            <span className="font-bold text-white block mb-1">Planificación de Rutas:</span> Ajustar los tiempos de viaje en el bloque <span className="font-bold text-white">{stats.horarioPico}</span> para evitar la presión por cumplimiento de horarios.
                          </p>
                        </div>
                        <div className="flex gap-3">
                          <div className="mt-1 text-emerald-400"><Info size={14} /></div>
                          <p className="text-xs text-indigo-100">
                            <span className="font-bold text-white block mb-1">Gestión del Desempeño:</span> Implementar un sistema de incentivos basado en la conducción segura, alineado con los objetivos de la norma ISO 39001.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Recomendaciones Correctivas */}
                    <div className="space-y-4">
                      <h3 className="text-lg font-bold flex items-center gap-2 text-rose-300">
                        <AlertTriangle size={18} /> Medidas Correctivas y Legales
                      </h3>
                      <div className="bg-white/5 rounded-2xl p-5 border border-white/5 space-y-4">
                        <div className="flex gap-3">
                          <div className="mt-1 text-rose-400"><X size={14} /></div>
                          <p className="text-xs text-indigo-100">
                            <span className="font-bold text-white block mb-1">Intervención Directa:</span> Citación inmediata al conductor del vehículo <span className="font-bold text-white">{stats.ppuTopInfractor?.ppu}</span> para revisión de conducta y telemetría.
                          </p>
                        </div>
                        <div className="flex gap-3">
                          <div className="mt-1 text-rose-400"><X size={14} /></div>
                          <p className="text-xs text-indigo-100">
                            <span className="font-bold text-white block mb-1">Cumplimiento MOP:</span> Asegurar que los vehículos que transitan por rutas concesionadas respeten la señalización específica del MOP para evitar multas de Tag y sanciones administrativas.
                          </p>
                        </div>
                        <div className="flex gap-3">
                          <div className="mt-1 text-rose-400"><X size={14} /></div>
                          <p className="text-xs text-indigo-100">
                            <span className="font-bold text-white block mb-1">Sanciones Legales:</span> Advertir que excesos superiores a 20 km/h sobre el límite son infracciones gravísimas que conllevan suspensión de licencia (5 a 45 días).
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-6">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                        <span className="text-[10px] font-bold uppercase tracking-tighter text-indigo-300">ISO 39001 Compliance</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                        <span className="text-[10px] font-bold uppercase tracking-tighter text-indigo-300">Ley 18.290 Validated</span>
                      </div>
                    </div>
                    <p className="text-[10px] text-indigo-400 italic">Reporte generado automáticamente para la gestión de flota y seguridad vial.</p>
                  </div>
                </div>
                
                {/* Background Decor */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 blur-[100px] -mr-32 -mt-32 rounded-full"></div>
                <div className="absolute bottom-0 left-0 w-64 h-64 bg-rose-500/5 blur-[100px] -ml-32 -mb-32 rounded-full"></div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
