import { TriviaQuestion } from "./triviaData";

/**
 * Banco completo de 120 preguntas oficiales para la Trivia Semanal de la Temporada 2027.
 * 5 preguntas por cada uno de los 24 Grandes Premios, indexadas por el `gpId` exacto de `f1InitialData.ts`.
 * `correctIndex` es base 0 (0, 1 o 2).
 */
export const TRIVIA_QUESTIONS_2027: Record<string, TriviaQuestion[]> = {
  // Round 1 - GP de Bahréin
  "gp-bahrein-2027": [
    {
      id: 1,
      question: "¿En qué año se disputó el primer Gran Premio de Bahréin en la Fórmula 1?",
      options: ["2002", "2004", "2006"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿Cómo se llama el circuito donde se corre el GP de Bahréin?",
      options: ["Yas Marina", "Bahrain International Circuit (Sakhir)", "Lusail"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿Qué característica hace único al asfalto de Sakhir?",
      options: ["Es el más corto del calendario", "Es muy abrasivo y con arena del desierto", "Tiene la recta más larga de F1"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿Quién ganó la primera edición del GP de Bahréin en 2004?",
      options: ["Michael Schumacher", "Fernando Alonso", "Rubens Barrichello"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿Con qué bebida sin alcohol tradicional se celebra en el podio de Bahréin?",
      options: ["Agua con gas", "Agua de rosas", "Jugo de dátil"],
      correctIndex: 1,
    },
  ],

  // Round 2 - GP de Arabia Saudita
  "gp-arabia-saudita-2027": [
    {
      id: 1,
      question: "¿En qué ciudad se encuentra el Jeddah Corniche Circuit?",
      options: ["Riad", "Jeddah", "Dammam"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿Quién ganó la primera edición del GP de Arabia Saudita en 2021?",
      options: ["Max Verstappen", "Lewis Hamilton", "Valtteri Bottas"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿Cuántas curvas aproximadamente tiene el trazado callejero de Jeddah?",
      options: ["19", "23", "27"],
      correctIndex: 2,
    },
    {
      id: 4,
      question: "¿A orillas de qué mar se ubica el circuito de Jeddah?",
      options: ["Mar Rojo", "Mar Arábigo", "Golfo Pérsico"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿Cuál es el récord de velocidad promedio por vuelta en Jeddah que lo hace tan especial?",
      options: ["Es el callejero más rápido de la F1", "Es el callejero más lento", "Es el más corto en kilómetros"],
      correctIndex: 0,
    },
  ],

  // Round 3 - GP de Australia
  "gp-australia-2027": [
    {
      id: 1,
      question: "¿En qué ciudad se ubica el circuito de Albert Park?",
      options: ["Sídney", "Melbourne", "Adelaida"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿Cuál es el récord histórico de victorias en el GP de Australia (F1)?",
      options: ["Michael Schumacher (4)", "Lewis Hamilton (3)", "Ayrton Senna (5)"],
      correctIndex: 0,
    },
    {
      id: 3,
      question: "¿Cuántas vueltas tiene normalmente el Gran Premio de Australia?",
      options: ["53", "58", "66"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿En qué ciudad australiana se corría la F1 antes de mudarse a Melbourne en 1996?",
      options: ["Perth", "Adelaida", "Brisbane"],
      correctIndex: 1,
    },
    {
      id: 5,
      question: "¿Qué piloto español ganó el GP de Australia 2024 apenas dos semanas después de operarse de apendicitis?",
      options: ["Fernando Alonso", "Carlos Sainz", "Pedro de la Rosa"],
      correctIndex: 1,
    },
  ],

  // Round 4 - GP de Japón
  "gp-japon-2027": [
    {
      id: 1,
      question: "¿Qué figura geométrica forma el trazado único de Suzuka?",
      options: ["Un óvalo", "Un ocho (8)", "Un triángulo"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿Cómo se llama la famosa curva rápida icónica de Suzuka?",
      options: ["130R", "Eau Rouge", "Parabolica"],
      correctIndex: 0,
    },
    {
      id: 3,
      question: "¿Qué fabricante diseñó el circuito de Suzuka en 1962?",
      options: ["Toyota", "Nissan", "Honda"],
      correctIndex: 2,
    },
    {
      id: 4,
      question: "¿En qué famosa curva se definieron históricamente varios títulos entre Senna y Prost?",
      options: ["Casio Triangle (la chicana)", "Spoon Curve", "Degner 1"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿En qué isla de Japón se encuentra el circuito de Suzuka?",
      options: ["Hokkaido", "Honshu", "Kyushu"],
      correctIndex: 1,
    },
  ],

  // Round 5 - GP de China
  "gp-china-2027": [
    {
      id: 1,
      question: "¿En qué forma está inspirado el diseño del Circuito Internacional de Shanghái?",
      options: ["Un dragón", "El carácter chino 'Shang' (上)", "Una flor de loto"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿Qué equipo logró su primera victoria en la historia de F1 en China 2009?",
      options: ["Brawn GP", "Red Bull Racing", "Mercedes"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿En qué año se corrió el primer GP de China?",
      options: ["2004", "2006", "2008"],
      correctIndex: 0,
    },
    {
      id: 4,
      question: "¿Quién es el máximo ganador histórico en Shanghái?",
      options: ["Lewis Hamilton", "Sebastian Vettel", "Max Verstappen"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿Qué famosa curva en caracol al inicio de la vuelta caracteriza a Shanghái?",
      options: ["Curva 1-2", "Curva 6", "Curva 14"],
      correctIndex: 0,
    },
  ],

  // Round 6 - GP de Miami
  "gp-miami-2027": [
    {
      id: 1,
      question: "¿Alrededor de qué estadio se construyó el Miami International Autodrome?",
      options: ["Hard Rock Stadium", "LoanDepot Park", "Kaseya Center"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿Quién ganó el primer GP de Miami en 2022?",
      options: ["Charles Leclerc", "Max Verstappen", "Sergio Pérez"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿Qué piloto logró su primera victoria en la F1 en el GP de Miami 2024?",
      options: ["Oscar Piastri", "Lando Norris", "George Russell"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿Qué elemento decorativo llamó la atención junto a las curvas 6-8 en la primera edición de Miami?",
      options: ["Una marina falsa con yates sobre agua pintada", "Una playa de arena volcánica", "Una montaña rusa"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿Cuántas vueltas tiene el Gran Premio de Miami?",
      options: ["52", "57", "63"],
      correctIndex: 1,
    },
  ],

  // Round 7 - GP de Canadá
  "gp-canada-2027": [
    {
      id: 1,
      question: "¿Cómo se llama el famoso muro de la última chicana en Montreal?",
      options: ["Muro de los Campeones", "Muro de la Curva 1", "Muro del Puerto"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿En honor a qué piloto lleva su nombre el circuito de Montreal?",
      options: ["Jacques Villeneuve", "Gilles Villeneuve", "Lance Stroll"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿En qué isla artificial se encuentra el Circuit Gilles-Villeneuve?",
      options: ["Île Notre-Dame", "Île Sainte-Hélène", "Île d'Orléans"],
      correctIndex: 0,
    },
    {
      id: 4,
      question: "¿Qué animal suele aparecer ocasionalmente en la pista de Montreal durante las prácticas?",
      options: ["Canguros", "Marmotas", "Osos polares"],
      correctIndex: 1,
    },
    {
      id: 5,
      question: "¿Quién ganó el GP de Canadá 2011 en la carrera más larga de la historia de la F1 (más de 4 horas)?",
      options: ["Sebastian Vettel", "Jenson Button", "Lewis Hamilton"],
      correctIndex: 1,
    },
  ],

  // Round 8 - GP de Mónaco
  "gp-monaco-2027": [
    {
      id: 1,
      question: "¿Quién es el piloto con más victorias en la historia del GP de Mónaco?",
      options: ["Michael Schumacher (5)", "Ayrton Senna (6)", "Lewis Hamilton (3)"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿Cómo se llama la curva más lenta de toda la temporada en Mónaco?",
      options: ["Fairmont Hairpin (Loews)", "Rascasse", "Tabac"],
      correctIndex: 0,
    },
    {
      id: 3,
      question: "¿Aproximadamente cuántos kilómetros totales tiene la carrera de Mónaco?",
      options: ["305 km", "260 km", "220 km"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿En qué año logró Charles Leclerc su primera victoria en casa en Mónaco?",
      options: ["2022", "2023", "2024"],
      correctIndex: 2,
    },
    {
      id: 5,
      question: "¿Qué parte del circuito es famosa por pasar de la luz del sol a la oscuridad de golpe?",
      options: ["El túnel bajo el hotel", "La salida de boxes", "La piscina"],
      correctIndex: 0,
    },
  ],

  // Round 9 - GP de Portugal
  "gp-portugal-2027": [
    {
      id: 1,
      question: "¿Cómo se conoce popularmente al Autódromo Internacional do Algarve por sus desniveles?",
      options: ["La Montaña Rusa", "El Infierno Verde", "El Templo"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿Qué piloto logró su victoria número 92 en Portimão 2020 superando el récord de Schumacher?",
      options: ["Max Verstappen", "Lewis Hamilton", "Sebastian Vettel"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿En qué región de Portugal se encuentra Portimão?",
      options: ["Alentejo", "Algarve", "Oporto"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿En qué otro circuito portugués corrió históricamente la F1 antes de Portimão?",
      options: ["Estoril", "Braga", "Coímbra"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿En qué año debutó Portimão en el calendario oficial de la Fórmula 1?",
      options: ["2018", "2020", "2022"],
      correctIndex: 1,
    },
  ],

  // Round 10 - GP de Gran Bretaña
  "gp-gran-bretana-2027": [
    {
      id: 1,
      question: "¿En qué año se disputó el primer Gran Premio oficial del Mundial de F1 en Silverstone?",
      options: ["1948", "1950", "1952"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿Cómo se llama la famosa secuencia rápida de curvas de Silverstone?",
      options: ["Maggotts, Becketts y Chapel", "S de Senna", "Les Combes"],
      correctIndex: 0,
    },
    {
      id: 3,
      question: "¿Qué piloto tiene más victorias en el GP de Gran Bretaña?",
      options: ["Jim Clark", "Alain Prost", "Lewis Hamilton"],
      correctIndex: 2,
    },
    {
      id: 4,
      question: "¿Qué uso tenía el terreno de Silverstone durante la Segunda Guerra Mundial?",
      options: ["Estadio de fútbol", "Base aérea / aeródromo militar", "Fábrica de autos"],
      correctIndex: 1,
    },
    {
      id: 5,
      question: "¿Qué piloto argentino ganó el primer GP de la historia para Ferrari en Silverstone 1951?",
      options: ["Carlos Reutemann", "Juan Manuel Fangio", "José Froilán González"],
      correctIndex: 2,
    },
  ],

  // Round 11 - GP de Austria
  "gp-austria-2027": [
    {
      id: 1,
      question: "¿En qué localidad austríaca se encuentra el Red Bull Ring?",
      options: ["Salzburgo", "Spielberg", "Innsbruck"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿Cuál era el nombre clásico de este circuito antes de ser Red Bull Ring?",
      options: ["A1-Ring / Österreichring", "Hockenheimring", "Salzburgring"],
      correctIndex: 0,
    },
    {
      id: 3,
      question: "¿Cuántas curvas numeradas tiene el trazado actual del Red Bull Ring?",
      options: ["10", "14", "16"],
      correctIndex: 0,
    },
    {
      id: 4,
      question: "¿En qué región montañosa de Austria está ubicado Spielberg?",
      options: ["Estiria", "Tirol", "Carintia"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿Qué famoso piloto tiene más victorias en el Red Bull Ring?",
      options: ["Lewis Hamilton", "Max Verstappen", "Sebastian Vettel"],
      correctIndex: 1,
    },
  ],

  // Round 12 - GP de Bélgica
  "gp-belgica-2027": [
    {
      id: 1,
      question: "¿Cuál es el nombre de la famosa subida en curva de Spa-Francorchamps?",
      options: ["Eau Rouge / Raidillon", "Blanchimont", "Pouhon"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿Cuánto mide aproximadamente una vuelta en Spa-Francorchamps (la más larga del calendario)?",
      options: ["5.4 km", "6.2 km", "7.0 km"],
      correctIndex: 2,
    },
    {
      id: 3,
      question: "¿Cuántas vueltas suele tener el GP de Bélgica?",
      options: ["44", "52", "60"],
      correctIndex: 0,
    },
    {
      id: 4,
      question: "¿En qué región boscosa de Bélgica se ubica Spa-Francorchamps?",
      options: ["Las Ardenas", "Flandes", "Valonia costera"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿Por qué el clima en Spa es famoso entre los equipos?",
      options: ["Por sus microclimas: puede llover en un sector y estar seco en otro", "Nunca llueve en verano", "Siempre hay nieve"],
      correctIndex: 0,
    },
  ],

  // Round 13 - GP de Hungría
  "gp-hungria-2027": [
    {
      id: 1,
      question: "¿Qué apodo recibe el Hungaroring por lo difícil que es adelantar?",
      options: ["El Mónaco sin muros", "El Pequeño Spa", "El Desierto Europeo"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿En qué año se celebró el primer GP de Hungría detrás del Telón de Acero?",
      options: ["1982", "1986", "1990"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿Qué piloto consiguió en Hungría 2003 su primera victoria en F1 (en su momento el más joven)?",
      options: ["Fernando Alonso", "Kimi Räikkönen", "Jenson Button"],
      correctIndex: 0,
    },
    {
      id: 4,
      question: "¿Cerca de qué ciudad húngara está construido el Hungaroring?",
      options: ["Debrecen", "Budapest", "Szeged"],
      correctIndex: 1,
    },
    {
      id: 5,
      question: "¿Qué piloto británico es el máximo ganador histórico en Hungría?",
      options: ["Lewis Hamilton", "Nigel Mansell", "Jenson Button"],
      correctIndex: 0,
    },
  ],

  // Round 14 - GP de Italia
  "gp-italia-2027": [
    {
      id: 1,
      question: "¿Con qué apodo legendario se conoce al Autodromo Nazionale Monza?",
      options: ["El Templo de la Velocidad", "La Catedral del Grip", "El Bosque Italiano"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿En qué parque histórico está construido el circuito de Monza?",
      options: ["Parque de Monza", "Villa Borghese", "Parque Sempione"],
      correctIndex: 0,
    },
    {
      id: 3,
      question: "¿Qué equipo es el más ganador históricamente en Monza?",
      options: ["McLaren", "Mercedes", "Ferrari"],
      correctIndex: 2,
    },
    {
      id: 4,
      question: "¿Cómo se llama la curva final de Monza rebautizada en honor a Michele Alboreto?",
      options: ["Parabolica", "Curva Grande", "Lesmo 2"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿Qué piloto argentino debutó en la Fórmula 1 en el GP de Italia 2024 con Williams?",
      options: ["José María López", "Franco Colapinto", "Esteban Guerrieri"],
      correctIndex: 1,
    },
  ],

  // Round 15 - GP de España (Madrid)
  "gp-espana-2027": [
    {
      id: 1,
      question: "¿Cómo se llama el nuevo circuito urbano/semiurbano de Madrid que alberga el GP de España?",
      options: ["Circuito del Jarama", "Madring", "Circuito de Montjuïc"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿Alrededor de qué gran recinto ferial de Madrid está trazado Madring?",
      options: ["IFEMA Madrid", "Palacio de Deportes", "Estadio Bernabéu"],
      correctIndex: 0,
    },
    {
      id: 3,
      question: "¿En qué año se disputó el último GP de España en la Comunidad de Madrid antes del regreso en 2026/2027?",
      options: ["1975", "1981 (Jarama)", "1990"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿En qué circuito español se disputó el GP de España de forma continua desde 1991 hasta 2025?",
      options: ["Valencia Street Circuit", "Circuit de Barcelona-Catalunya (Montmeló)", "Jerez"],
      correctIndex: 1,
    },
    {
      id: 5,
      question: "¿Qué tipo de configuración combina el nuevo trazado de Madring?",
      options: ["Óvalo puro", "Secciones urbanas y permanentes (híbrido)", "Tierra y asfalto"],
      correctIndex: 1,
    },
  ],

  // Round 16 - GP de Azerbaiyán
  "gp-azerbaiyan-2027": [
    {
      id: 1,
      question: "¿Cuál es la sección más estrecha de todo el calendario de F1 en Bakú?",
      options: ["La curva del Castillo (Curva 8)", "La recta principal", "La curva 1"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿Qué longitud aproximada tiene la recta principal de Bakú?",
      options: ["1.2 km", "2.2 km", "3.0 km"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿Qué piloto ha ganado más veces en el Baku City Circuit (hasta 2024)?",
      options: ["Sergio Pérez", "Max Verstappen", "Lewis Hamilton"],
      correctIndex: 0,
    },
    {
      id: 4,
      question: "¿A orillas de qué cuerpo de agua se encuentra la ciudad de Bakú?",
      options: ["Mar Negro", "Mar Caspio", "Mar Mediterráneo"],
      correctIndex: 1,
    },
    {
      id: 5,
      question: "¿Con qué nombre se disputó la primera carrera en Bakú en 2016?",
      options: ["GP de Europa", "GP de Asia Central", "GP del Cáucaso"],
      correctIndex: 0,
    },
  ],

  // Round 17 - GP de Turquía
  "gp-turquia-2027": [
    {
      id: 1,
      question: "¿Cómo es conocida la legendaria curva rápida de cuatro vértices en Istanbul Park?",
      options: ["Curva 8", "Curva 3", "Curva 12"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿En qué sentido de giro se corre en Intercity Istanbul Park?",
      options: ["Sentido horario", "Sentido antihorario", "Varía cada año"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿Quién ganó el histórico GP de Turquía 2020 bajo lluvia asegurando su 7° título mundial?",
      options: ["Sebastian Vettel", "Lewis Hamilton", "Max Verstappen"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿Qué famoso diseñador de circuitos de F1 trazó Istanbul Park?",
      options: ["Hermann Tilke", "Gordon Murray", "Adrian Newey"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿En qué lado de Estambul (europeo o asiático) se encuentra el circuito?",
      options: ["Lado asiático", "Lado europeo", "En una isla"],
      correctIndex: 0,
    },
  ],

  // Round 18 - GP de Singapur
  "gp-singapur-2027": [
    {
      id: 1,
      question: "¿Qué hito histórico marcó el GP de Singapur en 2008?",
      options: ["Primera carrera nocturna de F1", "Primera carrera con neumáticos lisos", "Primera carrera en Asia"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿Por qué es una de las carreras más exigentes físicamente para los pilotos?",
      options: ["Por la altitud extrema", "Por el calor, la humedad y la duración cercana a 2 horas", "Por el viento en el desierto"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿Qué piloto cortó la racha de victorias de Red Bull en Singapur 2023?",
      options: ["Lando Norris", "Carlos Sainz", "Charles Leclerc"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿Cuántos kilos de líquido aproximadamente puede perder un piloto durante la carrera en Singapur?",
      options: ["Menos de 0.5 kg", "Hasta 3 kg", "Hasta 10 kg"],
      correctIndex: 1,
    },
    {
      id: 5,
      question: "¿Qué piloto es uno de los máximos ganadores en Marina Bay con 5 victorias?",
      options: ["Sebastian Vettel", "Fernando Alonso", "Jenson Button"],
      correctIndex: 0,
    },
  ],

  // Round 19 - GP de Estados Unidos
  "gp-usa-2027": [
    {
      id: 1,
      question: "¿Cómo se llama la curva 1 con fuerte pendiente en el Circuit of The Americas (COTA)?",
      options: ["Big Red", "Es la Curva 1 inspirada en el A1-Ring", "The Corkscrew"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿En qué ciudad de Texas se encuentra COTA?",
      options: ["Houston", "Dallas", "Austin"],
      correctIndex: 2,
    },
    {
      id: 3,
      question: "¿Qué estructura icónica se alza en el interior del circuito de Austin?",
      options: ["Una torre de observación", "Una noria gigante", "Un puente colgante"],
      correctIndex: 0,
    },
    {
      id: 4,
      question: "¿En qué sentido se corre en el Circuit of The Americas?",
      options: ["Horario", "Antihorario", "Depende del año"],
      correctIndex: 1,
    },
    {
      id: 5,
      question: "¿En qué año se disputó el primer GP de Estados Unidos en COTA?",
      options: ["2010", "2012", "2015"],
      correctIndex: 1,
    },
  ],

  // Round 20 - GP de México
  "gp-mexico-2027": [
    {
      id: 1,
      question: "¿A qué altitud aproximada sobre el nivel del mar está el Autódromo Hermanos Rodríguez?",
      options: ["1.000 m", "2.200 m", "3.000 m"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿Cómo se llama el famoso sector que atraviesa un estadio lleno de público en México?",
      options: ["Foro Sol (Estadio GNP)", "El Anillo", "La Arena"],
      correctIndex: 0,
    },
    {
      id: 3,
      question: "¿Cómo afecta la altitud de Ciudad de México a los autos de F1?",
      options: ["Aumenta la carga aerodinámica", "Reduce el oxígeno, la refrigeración y la carga aerodinámica real", "No tiene ningún efecto"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿En qué famoso piloto mexicano lleva su nombre la curva final del circuito?",
      options: ["Sergio Pérez", "Pedro y Ricardo Rodríguez", "Esteban Gutiérrez"],
      correctIndex: 1,
    },
    {
      id: 5,
      question: "¿Qué piloto tiene el récord de más victorias en el GP de la Ciudad de México?",
      options: ["Lewis Hamilton", "Max Verstappen", "Alain Prost"],
      correctIndex: 1,
    },
  ],

  // Round 21 - GP de Brasil
  "gp-brasil-2027": [
    {
      id: 1,
      question: "¿Cómo se llama la famosa secuencia inicial de curvas en Interlagos?",
      options: ["S de Senna", "Chicana de Fangio", "Curvas del Lago"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿Qué piloto argentino ganó el GP de Brasil en 1978 y 1981?",
      options: ["José Froilán González", "Carlos Reutemann", "Juan Manuel Fangio"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿En qué sentido gira el Autódromo José Carlos Pace?",
      options: ["Horario", "Antihorario", "Oval"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿Qué significa literalmente la palabra 'Interlagos'?",
      options: ["Entre lagos", "Sobre la colina", "Pista rápida"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿En qué ciudad de Brasil se encuentra Interlagos?",
      options: ["Río de Janeiro", "São Paulo", "Curitiba"],
      correctIndex: 1,
    },
  ],

  // Round 22 - GP de Las Vegas
  "gp-las-vegas-2027": [
    {
      id: 1,
      question: "¿Por qué famosa avenida pasa la recta principal del GP de Las Vegas?",
      options: ["Las Vegas Strip", "Fifth Avenue", "Sunset Boulevard"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿Qué factor climático caracteriza a la carrera nocturna en Las Vegas?",
      options: ["Calor extremo", "Temperaturas muy frías que dificultan calentar neumáticos", "Humedad tropical"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿En qué año regresó la F1 al Strip de Las Vegas?",
      options: ["2021", "2022", "2023"],
      correctIndex: 2,
    },
    {
      id: 4,
      question: "¿Qué famosa estructura esférica iluminada rodea el circuito de Las Vegas?",
      options: ["The Sphere", "Luxor Pyramid", "Eiffel Tower"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿Qué piloto ganó la primera edición del regreso de Las Vegas en 2023?",
      options: ["Charles Leclerc", "Max Verstappen", "George Russell"],
      correctIndex: 1,
    },
  ],

  // Round 23 - GP de Qatar (ID exacto en f1InitialData.ts: gp-catar-2027)
  "gp-catar-2027": [
    {
      id: 1,
      question: "¿Para qué categoría se construyó originalmente el circuito de Lusail?",
      options: ["Fórmula 1", "MotoGP", "IndyCar"],
      correctIndex: 1,
    },
    {
      id: 2,
      question: "¿En qué año debutó el GP de Qatar en la Fórmula 1?",
      options: ["2019", "2021", "2023"],
      correctIndex: 1,
    },
    {
      id: 3,
      question: "¿Qué caracteriza al trazado de Lusail?",
      options: ["Curvas lentas y horquillas", "Curvas rápidas y fluidas de media y alta velocidad", "Subidas y bajadas extremas"],
      correctIndex: 1,
    },
    {
      id: 4,
      question: "¿En qué momento del día se corre principalmente el GP de Qatar?",
      options: ["De mañana", "De noche bajo iluminación artificial", "Al mediodía"],
      correctIndex: 1,
    },
    {
      id: 5,
      question: "¿Qué equipo/piloto aseguró su tercer título mundial en la carrera Sprint de Qatar 2023?",
      options: ["Lewis Hamilton", "Max Verstappen", "Lando Norris"],
      correctIndex: 1,
    },
  ],

  // Round 24 - GP de Abu Dhabi
  "gp-abu-dabi-2027": [
    {
      id: 1,
      question: "¿Qué particularidad tiene el horario del GP de Abu Dhabi?",
      options: ["Empieza de día y termina de noche (crepuscular)", "Se corre al amanecer", "Solo de día"],
      correctIndex: 0,
    },
    {
      id: 2,
      question: "¿Por debajo de qué edificio icónico pasa el trazado de Yas Marina?",
      options: ["W Abu Dhabi (Hotel Yas)", "Burj Khalifa", "Museo Louvre Abu Dhabi"],
      correctIndex: 0,
    },
    {
      id: 3,
      question: "¿Desde qué año (aproximadamente) Abu Dhabi es la sede del cierre de temporada?",
      options: ["2014 (salvo excepciones previas como 2009-2010)", "2000", "2021"],
      correctIndex: 0,
    },
    {
      id: 4,
      question: "¿En qué isla de Abu Dhabi está construido el circuito de Yas Marina?",
      options: ["Isla Yas", "Isla Saadiyat", "Isla Al Maryah"],
      correctIndex: 0,
    },
    {
      id: 5,
      question: "¿Qué parque temático famoso se encuentra justo al lado del circuito?",
      options: ["Ferrari World Abu Dhabi", "Disneyland", "Universal Studios"],
      correctIndex: 0,
    },
  ],
};

/**
 * Devuelve las 5 preguntas oficiales de la Temporada 2027 para un `gpId` dado.
 * Incluye alias por compatibilidad (`gp-qatar-2027` -> `gp-catar-2027`, `gp-abu-dhabi-2027` -> `gp-abu-dabi-2027`).
 */
export function getTriviaQuestions2027ForGp(gpId: string): TriviaQuestion[] {
  if (TRIVIA_QUESTIONS_2027[gpId]) {
    return TRIVIA_QUESTIONS_2027[gpId];
  }
  if (gpId === "gp-qatar-2027") return TRIVIA_QUESTIONS_2027["gp-catar-2027"];
  if (gpId === "gp-abu-dhabi-2027") return TRIVIA_QUESTIONS_2027["gp-abu-dabi-2027"];
  return TRIVIA_QUESTIONS_2027["gp-bahrein-2027"];
}
