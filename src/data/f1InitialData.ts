import { Escuderia, Piloto, GrandPrix, ResultadosOficiales } from "@/types/f1";
import { pilotsData } from "@/data/pilotsData";

export const INITIAL_ESCUDERIAS: Escuderia[] = [
  { id: "RBR", nombre: "Red Bull Racing", color_hex: "#3671C6" },
  { id: "FER", nombre: "Scuderia Ferrari", color_hex: "#E8002D" },
  { id: "MCL", nombre: "McLaren", color_hex: "#FF8000" },
  { id: "MER", nombre: "Mercedes Benz", color_hex: "#27F4D2" },
  { id: "AMR", nombre: "Aston Martin", color_hex: "#229971" },
  { id: "WIL", nombre: "Williams", color_hex: "#00A0DE" },
  { id: "ALP", nombre: "Alpine", color_hex: "#FF87BC" },
  { id: "VCARB", nombre: "Racing Bull", color_hex: "#6692FF" },
  { id: "HAA", nombre: "Haas", color_hex: "#B6BABD" },
  { id: "AUD", nombre: "Audi", color_hex: "#F50537" },
  { id: "CAD", nombre: "Cadillac", color_hex: "#D4A017" },
];

export const INITIAL_PILOTOS: Piloto[] = pilotsData.map((p) => ({
  id: p.codigo,
  nombre: p.nombreCompleto,
  escuderia_id: p.escuderiaId,
  numero: p.numero,
  pais: p.pais,
  bandera: p.bandera,
  edad: p.edad,
  debut_anio: p.debutEnF1,
  carreras_totales: p.carreras,
  titulos_mundiales: p.campeonatos,
  victorias_totales: p.victorias,
  podios_totales: p.podios,
  foto_url: p.fotoUrl,
}));

const createEmptyResultados = (isSprint: boolean): ResultadosOficiales => ({
  q1: null,
  q2: null,
  q3: null,
  p1: null,
  p2: null,
  p3: null,
  dnf: null,
  vuelta_rapida: null,
  piloto_del_dia: null,
  escuderia: null,
  posicion_colapinto: null,
  ...(isSprint
    ? {
        sprintPole: null,
        sprintP1: null,
        sprintP2: null,
        sprintP3: null,
      }
    : {}),
});

// URLs oficiales y públicas de siluetas de circuitos (blancas, sin fondo, estilo contorno)
const F1_TRACK_ICON =
  "https://media.formula1.com/image/upload/f_auto,q_auto/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/";

// Temporada 2027: 23 íconos verificados (HTTP 200) en el CDN oficial de F1.
// Madrid (Madring) aún no tiene ícono oficial ("Spain.png" es el trazado de Barcelona),
// por eso usa un fallback SVG local limpio.
export const CIRCUIT_IMAGES: Record<string, string> = {
  "gp-bahrein-2027": `${F1_TRACK_ICON}Bahrain.png`,
  "gp-arabia-saudita-2027": `${F1_TRACK_ICON}Saudi%20Arabia.png`,
  "gp-australia-2027": `${F1_TRACK_ICON}Australia.png`,
  "gp-japon-2027": `${F1_TRACK_ICON}Japan.png`,
  "gp-china-2027": `${F1_TRACK_ICON}China.png`,
  "gp-miami-2027": `${F1_TRACK_ICON}Miami.png`,
  "gp-canada-2027": `${F1_TRACK_ICON}Canada.png`,
  "gp-monaco-2027": `${F1_TRACK_ICON}Monaco.png`,
  "gp-portugal-2027": `${F1_TRACK_ICON}Portugal.png`,
  "gp-gran-bretana-2027": `${F1_TRACK_ICON}Great%20Britain.png`,
  "gp-austria-2027": `${F1_TRACK_ICON}Austria.png`,
  "gp-belgica-2027": `${F1_TRACK_ICON}Belgium.png`,
  "gp-hungria-2027": `${F1_TRACK_ICON}Hungary.png`,
  "gp-italia-2027": `${F1_TRACK_ICON}Italy.png`,
  "gp-espana-2027": "/circuits/madring.svg",
  "gp-azerbaiyan-2027": `${F1_TRACK_ICON}Azerbaijan.png`,
  "gp-turquia-2027": `${F1_TRACK_ICON}Turkey.png`,
  "gp-singapur-2027": "/circuits/wiki_sg.svg",
  "gp-usa-2027": `${F1_TRACK_ICON}United%20States.png`,
  "gp-mexico-2027": `${F1_TRACK_ICON}Mexico.png`,
  "gp-brasil-2027": `${F1_TRACK_ICON}Brazil.png`,
  "gp-las-vegas-2027": "/circuits/wiki_lv.svg",
  "gp-catar-2027": `${F1_TRACK_ICON}Qatar.png`,
  "gp-abu-dabi-2027": `${F1_TRACK_ICON}Abu%20Dhabi.png`,
};

// Fallback limpio para cualquier circuito sin imagen disponible
export const CIRCUIT_IMAGE_FALLBACK = "/circuits/fallback.svg";

export function getCircuitImageUrl(
  gp?: { id?: string; circuito_img_url?: string } | null
): string | undefined {
  if (!gp) return undefined;
  if (gp.id && CIRCUIT_IMAGES[gp.id]) return CIRCUIT_IMAGES[gp.id];
  if (gp.circuito_img_url) return gp.circuito_img_url;
  return undefined;
}

// Fecha de corte de inicio del calendario visible para pronósticos.
// (Nombre histórico conservado por compatibilidad: en 2026 la app arrancó en Singapur.)
// Temporada 2027: se muestra el calendario completo desde la Ronda 1.
export const SINGAPORE_START_DATE = "2027-01-01T00:00:00-03:00";

interface GpSpec {
  id: string;
  nombre: string;
  circuito: string;
  pais: string;
  bandera: string;
  ronda: number;
  isSprint: boolean;
  // Cierre de pronósticos (Qualy, o Qualy Sprint si isSprint) en horario Argentina
  qualyStartTime: string;
  // Largada de la carrera principal (aproximada: GP normal = día siguiente 1h antes;
  // GP Sprint = 2 días después, en punto)
  carreraStartTime: string;
}

const buildGp = (s: GpSpec): GrandPrix => ({
  id: s.id,
  nombre: s.nombre,
  circuito: s.circuito,
  circuito_img_url: CIRCUIT_IMAGES[s.id],
  pais: s.pais,
  bandera: s.bandera,
  ronda: s.ronda,
  estado: "proximo",
  qualyStartTime: s.qualyStartTime,
  carreraStartTime: s.carreraStartTime,
  isSprint: s.isSprint,
  resultados_oficiales: createEmptyResultados(s.isSprint),
});

export const INITIAL_GRAND_PRIX: GrandPrix[] = [
  // ===================== TEMPORADA 2027 • 24 GRANDES PREMIOS =====================
  buildGp({ id: "gp-bahrein-2027", nombre: "Gran Premio de Bahréin", circuito: "Bahrain International Circuit, Sakhir", pais: "Bahréin", bandera: "🇧🇭", ronda: 1, isSprint: true, qualyStartTime: "2027-03-12T12:30:00-03:00", carreraStartTime: "2027-03-14T12:00:00-03:00" }),
  buildGp({ id: "gp-arabia-saudita-2027", nombre: "Gran Premio de Arabia Saudita", circuito: "Jeddah Corniche Circuit, Jeddah", pais: "Arabia Saudita", bandera: "🇸🇦", ronda: 2, isSprint: false, qualyStartTime: "2027-03-20T14:00:00-03:00", carreraStartTime: "2027-03-21T13:00:00-03:00" }),
  buildGp({ id: "gp-australia-2027", nombre: "Gran Premio de Australia", circuito: "Albert Park Circuit, Melbourne", pais: "Australia", bandera: "🇦🇺", ronda: 3, isSprint: true, qualyStartTime: "2027-04-02T02:30:00-03:00", carreraStartTime: "2027-04-04T02:00:00-03:00" }),
  buildGp({ id: "gp-japon-2027", nombre: "Gran Premio de Japón", circuito: "Suzuka International Racing Course, Suzuka", pais: "Japón", bandera: "🇯🇵", ronda: 4, isSprint: true, qualyStartTime: "2027-04-09T03:30:00-03:00", carreraStartTime: "2027-04-11T03:00:00-03:00" }),
  buildGp({ id: "gp-china-2027", nombre: "Gran Premio de China", circuito: "Shanghai International Circuit, Shanghái", pais: "China", bandera: "🇨🇳", ronda: 5, isSprint: false, qualyStartTime: "2027-04-17T05:00:00-03:00", carreraStartTime: "2027-04-18T04:00:00-03:00" }),
  buildGp({ id: "gp-miami-2027", nombre: "Gran Premio de Miami", circuito: "Miami International Autodrome, Miami", pais: "Estados Unidos", bandera: "🇺🇸", ronda: 6, isSprint: false, qualyStartTime: "2027-05-01T17:00:00-03:00", carreraStartTime: "2027-05-02T16:00:00-03:00" }),
  buildGp({ id: "gp-canada-2027", nombre: "Gran Premio de Canadá", circuito: "Circuit Gilles-Villeneuve, Montreal", pais: "Canadá", bandera: "🇨🇦", ronda: 7, isSprint: true, qualyStartTime: "2027-05-21T17:30:00-03:00", carreraStartTime: "2027-05-23T17:00:00-03:00" }),
  buildGp({ id: "gp-monaco-2027", nombre: "Gran Premio de Mónaco", circuito: "Circuit de Monaco, Mónaco", pais: "Mónaco", bandera: "🇲🇨", ronda: 8, isSprint: true, qualyStartTime: "2027-06-04T11:30:00-03:00", carreraStartTime: "2027-06-06T11:00:00-03:00" }),
  buildGp({ id: "gp-portugal-2027", nombre: "Gran Premio de Portugal", circuito: "Autódromo Internacional do Algarve, Portimão", pais: "Portugal", bandera: "🇵🇹", ronda: 9, isSprint: false, qualyStartTime: "2027-06-19T12:00:00-03:00", carreraStartTime: "2027-06-20T11:00:00-03:00" }),
  buildGp({ id: "gp-gran-bretana-2027", nombre: "Gran Premio de Gran Bretaña", circuito: "Silverstone Circuit, Silverstone", pais: "Reino Unido", bandera: "🇬🇧", ronda: 10, isSprint: true, qualyStartTime: "2027-07-02T12:30:00-03:00", carreraStartTime: "2027-07-04T12:00:00-03:00" }),
  buildGp({ id: "gp-austria-2027", nombre: "Gran Premio de Austria", circuito: "Red Bull Ring, Spielberg", pais: "Austria", bandera: "🇦🇹", ronda: 11, isSprint: false, qualyStartTime: "2027-07-10T11:00:00-03:00", carreraStartTime: "2027-07-11T10:00:00-03:00" }),
  buildGp({ id: "gp-belgica-2027", nombre: "Gran Premio de Bélgica", circuito: "Circuit de Spa-Francorchamps, Spa-Francorchamps", pais: "Bélgica", bandera: "🇧🇪", ronda: 12, isSprint: false, qualyStartTime: "2027-07-24T11:00:00-03:00", carreraStartTime: "2027-07-25T10:00:00-03:00" }),
  buildGp({ id: "gp-hungria-2027", nombre: "Gran Premio de Hungría", circuito: "Hungaroring, Budapest", pais: "Hungría", bandera: "🇭🇺", ronda: 13, isSprint: false, qualyStartTime: "2027-07-31T11:00:00-03:00", carreraStartTime: "2027-08-01T10:00:00-03:00" }),
  buildGp({ id: "gp-italia-2027", nombre: "Gran Premio de Italia", circuito: "Autodromo Nazionale Monza, Monza", pais: "Italia", bandera: "🇮🇹", ronda: 14, isSprint: true, qualyStartTime: "2027-09-03T11:30:00-03:00", carreraStartTime: "2027-09-05T11:00:00-03:00" }),
  buildGp({ id: "gp-espana-2027", nombre: "Gran Premio de España", circuito: "Circuito de Madring, Madrid", pais: "España", bandera: "🇪🇸", ronda: 15, isSprint: false, qualyStartTime: "2027-09-11T11:00:00-03:00", carreraStartTime: "2027-09-12T10:00:00-03:00" }),
  buildGp({ id: "gp-azerbaiyan-2027", nombre: "Gran Premio de Azerbaiyán", circuito: "Baku City Circuit, Bakú", pais: "Azerbaiyán", bandera: "🇦🇿", ronda: 16, isSprint: false, qualyStartTime: "2027-09-25T09:00:00-03:00", carreraStartTime: "2027-09-26T08:00:00-03:00" }),
  buildGp({ id: "gp-turquia-2027", nombre: "Gran Premio de Turquía", circuito: "Intercity Istanbul Park, Estambul", pais: "Turquía", bandera: "🇹🇷", ronda: 17, isSprint: false, qualyStartTime: "2027-10-02T10:00:00-03:00", carreraStartTime: "2027-10-03T09:00:00-03:00" }),
  buildGp({ id: "gp-singapur-2027", nombre: "Gran Premio de Singapur", circuito: "Marina Bay Street Circuit, Singapur", pais: "Singapur", bandera: "🇸🇬", ronda: 18, isSprint: false, qualyStartTime: "2027-10-09T10:00:00-03:00", carreraStartTime: "2027-10-10T09:00:00-03:00" }),
  buildGp({ id: "gp-usa-2027", nombre: "Gran Premio de Estados Unidos", circuito: "Circuit of The Americas, Austin", pais: "Estados Unidos", bandera: "🇺🇸", ronda: 19, isSprint: false, qualyStartTime: "2027-10-23T18:00:00-03:00", carreraStartTime: "2027-10-24T17:00:00-03:00" }),
  buildGp({ id: "gp-mexico-2027", nombre: "Gran Premio de México", circuito: "Autódromo Hermanos Rodríguez, Ciudad de México", pais: "México", bandera: "🇲🇽", ronda: 20, isSprint: false, qualyStartTime: "2027-10-30T18:00:00-03:00", carreraStartTime: "2027-10-31T17:00:00-03:00" }),
  buildGp({ id: "gp-brasil-2027", nombre: "Gran Premio de Brasil", circuito: "Autódromo José Carlos Pace, Interlagos", pais: "Brasil", bandera: "🇧🇷", ronda: 21, isSprint: true, qualyStartTime: "2027-11-06T15:30:00-03:00", carreraStartTime: "2027-11-08T15:00:00-03:00" }),
  buildGp({ id: "gp-las-vegas-2027", nombre: "Gran Premio de Las Vegas", circuito: "Las Vegas Strip Circuit, Las Vegas", pais: "Estados Unidos", bandera: "🇺🇸", ronda: 22, isSprint: false, qualyStartTime: "2027-11-20T01:00:00-03:00", carreraStartTime: "2027-11-21T00:00:00-03:00" }),
  buildGp({ id: "gp-catar-2027", nombre: "Gran Premio de Qatar", circuito: "Lusail International Circuit, Lusail", pais: "Qatar", bandera: "🇶🇦", ronda: 23, isSprint: true, qualyStartTime: "2027-12-03T14:30:00-03:00", carreraStartTime: "2027-12-05T14:00:00-03:00" }),
  buildGp({ id: "gp-abu-dabi-2027", nombre: "Gran Premio de Abu Dhabi", circuito: "Yas Marina Circuit, Yas Marina", pais: "Emiratos Árabes Unidos", bandera: "🇦🇪", ronda: 24, isSprint: true, qualyStartTime: "2027-12-10T10:30:00-03:00", carreraStartTime: "2027-12-12T10:00:00-03:00" }),
];

// Funciones de utilidad para búsqueda rápida
export function getPilotoById(id: string | null | undefined): Piloto | undefined {
  if (!id) return undefined;
  return INITIAL_PILOTOS.find((p) => p.id === id);
}

export function getEscuderiaById(id: string | null | undefined): Escuderia | undefined {
  if (!id) return undefined;
  return INITIAL_ESCUDERIAS.find((e) => e.id === id);
}

export function getPilotosByEscuderia(escuderiaId: string): Piloto[] {
  return INITIAL_PILOTOS.filter((p) => p.escuderia_id === escuderiaId);
}

export function getEscuderiaColor(escuderiaId: string | null | undefined): string {
  const escuderia = getEscuderiaById(escuderiaId);
  return escuderia ? escuderia.color_hex : "#6b7280";
}

export function getPilotoColor(pilotoId: string | null | undefined): string {
  const piloto = getPilotoById(pilotoId);
  if (!piloto) return "#6b7280";
  return getEscuderiaColor(piloto.escuderia_id);
}
