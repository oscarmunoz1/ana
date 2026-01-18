/**
 * Centro PYME Location Data
 * Maps departments to their nearest Centro PYME offices
 *
 * Source: ANDE official Centro PYME network
 * https://www.ande.org.uy/centros-pyme
 */

// ===========================================
// Type Definitions
// ===========================================

export interface CentroPyme {
  nombre: string;
  departamento: string;
  direccion: string;
  telefono: string;
  email: string;
  horario: string;
  coordenadas?: {
    lat: number;
    lng: number;
  };
}

// ===========================================
// Centro PYME Data
// ===========================================

/**
 * Official Centro PYME locations in Uruguay
 * Note: Data should be verified with ANDE for accuracy
 */
export const CENTROS_PYME: CentroPyme[] = [
  // Montevideo (Main office)
  {
    nombre: 'Centro PYME Montevideo',
    departamento: 'Montevideo',
    direccion: 'Rincón 518, Montevideo',
    telefono: '2916 0066',
    email: 'centropyme.montevideo@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -34.9055, lng: -56.1996 },
  },

  // Litoral Norte
  {
    nombre: 'Centro PYME Salto',
    departamento: 'Salto',
    direccion: 'Uruguay 632, Salto',
    telefono: '473 33000',
    email: 'centropyme.salto@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -31.3833, lng: -57.9667 },
  },
  {
    nombre: 'Centro PYME Paysandú',
    departamento: 'Paysandú',
    direccion: '18 de Julio 1024, Paysandú',
    telefono: '472 25000',
    email: 'centropyme.paysandu@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -32.3103, lng: -58.0756 },
  },
  {
    nombre: 'Centro PYME Artigas',
    departamento: 'Artigas',
    direccion: 'Lecueder 432, Artigas',
    telefono: '477 22000',
    email: 'centropyme.artigas@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -30.4000, lng: -56.4667 },
  },

  // Litoral Sur
  {
    nombre: 'Centro PYME Colonia',
    departamento: 'Colonia',
    direccion: 'General Flores 340, Colonia del Sacramento',
    telefono: '452 22000',
    email: 'centropyme.colonia@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -34.4667, lng: -57.8500 },
  },
  {
    nombre: 'Centro PYME Soriano',
    departamento: 'Soriano',
    direccion: '33 Orientales 850, Mercedes',
    telefono: '453 22000',
    email: 'centropyme.soriano@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -33.2500, lng: -58.0333 },
  },
  {
    nombre: 'Centro PYME Río Negro',
    departamento: 'Río Negro',
    direccion: '18 de Julio 1156, Fray Bentos',
    telefono: '456 22000',
    email: 'centropyme.rionegro@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -33.1167, lng: -58.3000 },
  },

  // Centro
  {
    nombre: 'Centro PYME Durazno',
    departamento: 'Durazno',
    direccion: 'Rivera 570, Durazno',
    telefono: '436 22000',
    email: 'centropyme.durazno@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -33.3833, lng: -56.5167 },
  },
  {
    nombre: 'Centro PYME Flores',
    departamento: 'Flores',
    direccion: 'Treinta y Tres 572, Trinidad',
    telefono: '436 44000',
    email: 'centropyme.flores@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -33.5167, lng: -56.9000 },
  },
  {
    nombre: 'Centro PYME Florida',
    departamento: 'Florida',
    direccion: 'Independencia 626, Florida',
    telefono: '435 22000',
    email: 'centropyme.florida@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -34.0958, lng: -56.2144 },
  },

  // Este
  {
    nombre: 'Centro PYME Maldonado',
    departamento: 'Maldonado',
    direccion: 'Sarandí 694, Maldonado',
    telefono: '422 22000',
    email: 'centropyme.maldonado@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -34.9000, lng: -54.9500 },
  },
  {
    nombre: 'Centro PYME Rocha',
    departamento: 'Rocha',
    direccion: '25 de Agosto 180, Rocha',
    telefono: '447 22000',
    email: 'centropyme.rocha@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -34.4833, lng: -54.3333 },
  },
  {
    nombre: 'Centro PYME Treinta y Tres',
    departamento: 'Treinta y Tres',
    direccion: 'Manuel Freire 1357, Treinta y Tres',
    telefono: '445 22000',
    email: 'centropyme.treintaytres@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -33.2333, lng: -54.3833 },
  },
  {
    nombre: 'Centro PYME Lavalleja',
    departamento: 'Lavalleja',
    direccion: '18 de Julio 615, Minas',
    telefono: '444 22000',
    email: 'centropyme.lavalleja@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -34.3767, lng: -55.2383 },
  },

  // Norte
  {
    nombre: 'Centro PYME Rivera',
    departamento: 'Rivera',
    direccion: 'Sarandí 585, Rivera',
    telefono: '462 22000',
    email: 'centropyme.rivera@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -30.9000, lng: -55.5500 },
  },
  {
    nombre: 'Centro PYME Tacuarembó',
    departamento: 'Tacuarembó',
    direccion: '18 de Julio 251, Tacuarembó',
    telefono: '463 22000',
    email: 'centropyme.tacuarembo@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -31.7333, lng: -55.9833 },
  },
  {
    nombre: 'Centro PYME Cerro Largo',
    departamento: 'Cerro Largo',
    direccion: 'Aparicio Saravia 598, Melo',
    telefono: '464 22000',
    email: 'centropyme.cerrolargo@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -32.3667, lng: -54.1667 },
  },

  // Sur
  {
    nombre: 'Centro PYME Canelones',
    departamento: 'Canelones',
    direccion: 'Treinta y Tres 743, Canelones',
    telefono: '433 22000',
    email: 'centropyme.canelones@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -34.5228, lng: -56.2783 },
  },
  {
    nombre: 'Centro PYME San José',
    departamento: 'San José',
    direccion: '25 de Mayo 405, San José de Mayo',
    telefono: '434 22000',
    email: 'centropyme.sanjose@ande.org.uy',
    horario: 'Lunes a Viernes 9:00-17:00',
    coordenadas: { lat: -34.3333, lng: -56.7167 },
  },
];

// ===========================================
// Department Mapping
// ===========================================

/**
 * All valid Uruguayan departments
 */
export const DEPARTAMENTOS = [
  'Artigas',
  'Canelones',
  'Cerro Largo',
  'Colonia',
  'Durazno',
  'Flores',
  'Florida',
  'Lavalleja',
  'Maldonado',
  'Montevideo',
  'Paysandú',
  'Río Negro',
  'Rivera',
  'Rocha',
  'Salto',
  'San José',
  'Soriano',
  'Tacuarembó',
  'Treinta y Tres',
] as const;

export type Departamento = (typeof DEPARTAMENTOS)[number];

// ===========================================
// Lookup Functions
// ===========================================

/**
 * Get Centro PYME by department
 */
export function getCentroPymeByDepartamento(departamento: string): CentroPyme | null {
  // Normalize department name
  const normalized = normalizeDepartamento(departamento);

  return CENTROS_PYME.find(
    (centro) => normalizeDepartamento(centro.departamento) === normalized
  ) ?? null;
}

/**
 * Get formatted Centro PYME string for display
 */
export function getFormattedCentroPyme(departamento: string): string | null {
  const centro = getCentroPymeByDepartamento(departamento);
  if (!centro) return null;

  return `${centro.nombre} - ${centro.direccion} - Tel: ${centro.telefono}`;
}

/**
 * Get all Centro PYME for a list of departments
 */
export function getCentrosPymeForDepartamentos(departamentos: string[]): CentroPyme[] {
  return departamentos
    .map((d) => getCentroPymeByDepartamento(d))
    .filter((c): c is CentroPyme => c !== null);
}

/**
 * Normalize department name for matching
 */
function normalizeDepartamento(departamento: string): string {
  return departamento
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove accents
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validate if a department name is valid
 */
export function isValidDepartamento(departamento: string): boolean {
  const normalized = normalizeDepartamento(departamento);
  return DEPARTAMENTOS.some((d) => normalizeDepartamento(d) === normalized);
}

/**
 * Get closest Centro PYME based on coordinates (if available)
 * Falls back to department lookup
 */
export function getNearestCentroPyme(
  lat: number,
  lng: number,
  departamento?: string
): CentroPyme | null {
  // If coordinates available, calculate distances
  const centrosWithCoords = CENTROS_PYME.filter((c) => c.coordenadas);

  if (centrosWithCoords.length > 0) {
    let nearest: CentroPyme | null = null;
    let minDistance = Infinity;

    for (const centro of centrosWithCoords) {
      if (!centro.coordenadas) continue;

      const distance = calculateDistance(
        lat,
        lng,
        centro.coordenadas.lat,
        centro.coordenadas.lng
      );

      if (distance < minDistance) {
        minDistance = distance;
        nearest = centro;
      }
    }

    if (nearest) return nearest;
  }

  // Fallback to department lookup
  if (departamento) {
    return getCentroPymeByDepartamento(departamento);
  }

  return null;
}

/**
 * Calculate distance between two coordinates (Haversine formula)
 * Returns distance in kilometers
 */
function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

// ===========================================
// Assign Centro PYME to Company
// ===========================================

/**
 * Assign the appropriate Centro PYME to a company based on location
 */
export function assignCentroPyme(departamento: string): string | undefined {
  const centro = getCentroPymeByDepartamento(departamento);
  return centro?.nombre;
}

export { CENTROS_PYME as default };
