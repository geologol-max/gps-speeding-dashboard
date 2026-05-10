# Dashboard de Seguridad Vial (GPS Speeding Dashboard)

Un panel de control analítico moderno desarrollado en React y TypeScript que permite visualizar y analizar datos de excesos de velocidad de flotas a partir de archivos Excel/CSV de GPS.

## 🚀 Características Principales

- **Importación de Datos**: Soporte para archivos `.xlsx`, `.xls` y `.csv`.
- **Análisis Detallado**: KPIs automáticos de excesos de velocidad totales, velocidad máxima registrada y vehículo más infractor.
- **Gráficos Interactivos**: Visualizaciones de los vehículos con más infracciones, excesos por límite de velocidad y distribución horaria de los incidentes.
- **Modo Oscuro/Claro**: Interfaz adaptable a tus preferencias visuales.
- **Exportación a PDF**: Generación de reportes limpios y listos para compartir.
- **Filtros**: Permite filtrar los datos específicos por vehículo.

## 🛠️ Tecnologías Utilizadas

- **Frontend Framework**: [React 19](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Lenguaje**: [TypeScript](https://www.typescriptlang.org/)
- **Estilos**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Gráficos**: [Recharts](https://recharts.org/)
- **Procesamiento de Excel**: [SheetJS (xlsx)](https://sheetjs.com/)
- **Generación de PDF**: [jsPDF](https://github.com/parallax/jsPDF) & [html-to-image](https://github.com/bubkoo/html-to-image)
- **Iconos**: [Lucide React](https://lucide.dev/)

## ⚙️ Cómo Reproducirlo Localmente (Desarrollo)

Sigue estos pasos para correr el proyecto en tu máquina local:

1. **Clona el repositorio** (o descarga el código fuente):
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd gps-speeding-dashboard
   ```

2. **Instala las dependencias**:
   Asegúrate de tener Node.js instalado (versión 18+ recomendada).
   ```bash
   npm install
   ```

3. **Inicia el servidor de desarrollo**:
   ```bash
   npm run dev
   ```

4. Abre tu navegador en `http://localhost:3000` (o el puerto que indique la terminal).

## 📦 Construcción para Producción

Para compilar el proyecto y prepararlo para producción (por ejemplo, para desplegar en Vercel, Netlify o GitHub Pages):

1. Ejecuta el comando de build:
   ```bash
   npm run build
   ```
2. Los archivos estáticos se generarán en la carpeta `dist/`.

## 📈 Posibles Mejoras y Actualizaciones Futuras

Si planeas escalar o mejorar el proyecto en el futuro, aquí tienes algunas ideas:

1. **Conexión a una API / Base de Datos en Tiempo Real**: En lugar de cargar archivos Excel manualmente, conectar el dashboard directamente a la API del proveedor de GPS para tener datos en vivo.
2. **Sistema de Autenticación**: Añadir inicio de sesión (Firebase Auth, Auth0, NextAuth) para que diferentes gestores de flota vean solo los vehículos que les corresponden.
3. **Mapas Interactivos**: Integrar Leaflet o Google Maps para visualizar los puntos geográficos (`ubicacionInicio`, `ubicacionFinal`) donde ocurrieron los excesos de velocidad.
4. **Alertas Automáticas**: Configurar un backend (por ejemplo en Node.js o Python) que envíe correos electrónicos cuando un vehículo supere el límite por un margen crítico.
5. **Más Filtros**: Agregar capacidad para filtrar por fechas específicas (Date Picker) o por rangos de límites de velocidad.
6. **Migración a Next.js**: Si la aplicación crece mucho y necesitas Server-Side Rendering (SSR) o SEO mejorado, migrar a Next.js podría ser un buen paso.
