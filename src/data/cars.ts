export interface CarPaint {
  id: string;
  name: string;
  hex: string;
  lightHex: string;
  metalness: number;
  roughness: number;
  stripeHex?: string;
}

export type CarId = 'sf90' | '911' | 'revuelto' | 'i8' | 'm2' | 'gt2' | 'chiron';

export interface CarSpec {
  id: CarId;
  code: string;
  maker: string;
  model: string;
  fullName: string;
  tagline: string;
  bay: number;
  engine: string;
  powerPs: number;
  torqueNm: number;
  zeroToHundred: number;
  topSpeedKmh: number;
  weightKg: number;
  downforceKg?: number;
  dragCd?: number;
  tunnelNote?: string;
  credit: string;
  creditUrl: string;
  defaultPaintId: string;
  paints: CarPaint[];
  dimensions: {
    length: number;
    width: number;
    height: number;
    wheelbase: number;
    wheelRadius: number;
    openTop?: boolean;
    hasWing?: boolean;
    bodyStyle: 'mid-wedge' | 'rear-cabrio' | 'stealth-wedge' | 'futuristic-coupe' | 'compact-coupe' | 'track-gt' | 'hyper-gt';
  };
}

export const CARS: CarSpec[] = [
  {
    id: 'sf90',
    code: 'SF90',
    maker: 'Ferrari',
    model: 'Stradale',
    fullName: 'Ferrari SF90 Stradale',
    tagline: 'A twin-turbo V8 paired with three electric motors, built around a shut-off Gurney wing.',
    bay: 1,
    engine: '4.0 l twin-turbo V8 + 3 e-motors',
    powerPs: 1000,
    torqueNm: 800,
    zeroToHundred: 2.5,
    topSpeedKmh: 340,
    weightKg: 1570,
    downforceKg: 390,
    dragCd: 0.34,
    tunnelNote: 'No tall wing here. Part of the tail drops down instead, and the step it leaves does the pushing.',
    credit: 'Procedural studio mesh (Tripo reference)',
    creditUrl: '#credits',
    defaultPaintId: 'rosso-corsa',
    paints: [
      { id: 'rosso-corsa', name: 'Rosso Corsa', hex: '#c8191e', lightHex: '#e62229', metalness: 0.42, roughness: 0.16, stripeHex: '#f3f5f7' },
      { id: 'giallo-modena', name: 'Giallo Modena', hex: '#e2b007', lightHex: '#f5c418', metalness: 0.38, roughness: 0.18 },
      { id: 'grigio-titanio', name: 'Grigio Titanio', hex: '#8b929a', lightHex: '#b2bac4', metalness: 0.78, roughness: 0.22 },
      { id: 'blu-tour-de-france', name: 'Blu Tour de France', hex: '#183d82', lightHex: '#2864d0', metalness: 0.65, roughness: 0.18 },
      { id: 'nero-daytona', name: 'Nero Daytona', hex: '#14171c', lightHex: '#3c4654', metalness: 0.72, roughness: 0.2 },
    ],
    dimensions: { length: 4.71, width: 1.97, height: 1.19, wheelbase: 2.65, wheelRadius: 0.34, bodyStyle: 'mid-wedge' },
  },
  {
    id: '911',
    code: '911',
    maker: 'Porsche',
    model: 'Turbo S Cabriolet',
    fullName: 'Porsche 911 Turbo S Cabriolet',
    tagline: 'The engine is behind the back wheels, where it has been since the first one.',
    bay: 2,
    engine: '3.7 l twin-turbo flat six',
    powerPs: 650,
    torqueNm: 800,
    zeroToHundred: 2.8,
    topSpeedKmh: 330,
    weightKg: 1710,
    downforceKg: 170,
    dragCd: 0.33,
    tunnelNote: 'Active front diffuser blades and a tilting rear wing balance lift without spoiling the silhouette.',
    credit: 'Procedural studio mesh (Tripo reference)',
    creditUrl: '#credits',
    defaultPaintId: 'carrara-white',
    paints: [
      { id: 'carrara-white', name: 'Carrara White', hex: '#eaecef', lightHex: '#e5a303', metalness: 0.18, roughness: 0.15 },
      { id: 'guards-red', name: 'Guards Red', hex: '#c81c18', lightHex: '#e82924', metalness: 0.25, roughness: 0.16 },
      { id: 'shark-blue', name: 'Shark Blue', hex: '#1158b8', lightHex: '#156ee6', metalness: 0.45, roughness: 0.16 },
      { id: 'python-green', name: 'Python Green', hex: '#4b9e1e', lightHex: '#63c42a', metalness: 0.38, roughness: 0.18 },
      { id: 'jet-black', name: 'Jet Black', hex: '#13161b', lightHex: '#3e4652', metalness: 0.72, roughness: 0.18 },
    ],
    dimensions: { length: 4.54, width: 1.9, height: 1.3, wheelbase: 2.45, wheelRadius: 0.34, openTop: true, hasWing: true, bodyStyle: 'rear-cabrio' },
  },
  {
    id: 'revuelto',
    code: 'Revuelto',
    maker: 'Lamborghini',
    model: 'V12 HPEV',
    fullName: 'Lamborghini Revuelto',
    tagline: 'A naturally aspirated V12 spinning to 9,500 r/min with electric drive on the nose.',
    bay: 3,
    engine: '6.5 l V12 + 3 e-motors',
    powerPs: 1015,
    torqueNm: 1062,
    zeroToHundred: 2.5,
    topSpeedKmh: 350,
    weightKg: 1772,
    credit: 'Procedural studio mesh (Tripo reference)',
    creditUrl: '#credits',
    defaultPaintId: 'verde-mantis',
    paints: [
      { id: 'verde-mantis', name: 'Verde Mantis', hex: '#5bb81c', lightHex: '#73df25', metalness: 0.52, roughness: 0.17 },
      { id: 'arancio-borealis', name: 'Arancio Borealis', hex: '#e65b10', lightHex: '#ff7020', metalness: 0.58, roughness: 0.17 },
      { id: 'grigio-acheso', name: 'Grigio Acheso', hex: '#444a54', lightHex: '#768294', metalness: 0.35, roughness: 0.34 },
      { id: 'bianco-monocerus', name: 'Bianco Monocerus', hex: '#eceff3', lightHex: '#d5dde8', metalness: 0.22, roughness: 0.16 },
      { id: 'nero-noctis', name: 'Nero Noctis', hex: '#12151a', lightHex: '#353d49', metalness: 0.6, roughness: 0.2 },
    ],
    dimensions: { length: 4.95, width: 2.03, height: 1.16, wheelbase: 2.78, wheelRadius: 0.35, bodyStyle: 'stealth-wedge' },
  },
  {
    id: 'i8',
    code: 'i8',
    maker: 'BMW',
    model: 'Plug-in Hybrid',
    fullName: 'BMW i8',
    tagline: 'Carbon tub, flying buttresses and a silhouette cut cleanly for low drag.',
    bay: 4,
    engine: '1.5 l turbo I3 + e-drive',
    powerPs: 374,
    torqueNm: 570,
    zeroToHundred: 4.4,
    topSpeedKmh: 250,
    weightKg: 1535,
    downforceKg: 110,
    dragCd: 0.26,
    tunnelNote: 'Air slips over the bonnet and funnels through the hollow rear buttresses to quiet the wake.',
    credit: 'Procedural studio mesh (Sketchfab CC BY 4.0 ref)',
    creditUrl: '#credits',
    defaultPaintId: 'crystal-white',
    paints: [
      { id: 'crystal-white', name: 'Crystal White', hex: '#e9edf2', lightHex: '#1b6be6', metalness: 0.35, roughness: 0.16, stripeHex: '#1c69d4' },
      { id: 'protonic-blue', name: 'Protonic Blue', hex: '#1357b5', lightHex: '#247bf2', metalness: 0.68, roughness: 0.18, stripeHex: '#e9edf2' },
      { id: 'sophisto-grey', name: 'Sophisto Grey', hex: '#434a54', lightHex: '#707c8e', metalness: 0.72, roughness: 0.2, stripeHex: '#1c69d4' },
      { id: 'e-copper', name: 'E-Copper', hex: '#b65423', lightHex: '#df6c32', metalness: 0.7, roughness: 0.2 },
    ],
    dimensions: { length: 4.69, width: 1.94, height: 1.29, wheelbase: 2.8, wheelRadius: 0.33, bodyStyle: 'futuristic-coupe' },
  },
  {
    id: 'm2',
    code: 'M2',
    maker: 'BMW',
    model: 'Competition',
    fullName: 'BMW M2',
    tagline: 'Short wheelbase, wide arches and rear-wheel drive that begs to step out.',
    bay: 5,
    engine: '3.0 l twin-turbo straight six',
    powerPs: 460,
    torqueNm: 550,
    zeroToHundred: 4.5,
    topSpeedKmh: 285,
    weightKg: 1700,
    credit: 'Procedural studio mesh (Sketchfab CC BY 4.0 ref)',
    creditUrl: '#credits',
    defaultPaintId: 'm-motorsport',
    paints: [
      { id: 'm-motorsport', name: 'M Carbon Livery', hex: '#1d222b', lightHex: '#1c69d4', metalness: 0.65, roughness: 0.2, stripeHex: '#d92b2b' },
      { id: 'zandvoort-blue', name: 'Zandvoort Blue', hex: '#6da5cf', lightHex: '#84c0ed', metalness: 0.3, roughness: 0.16 },
      { id: 'toronto-red', name: 'Toronto Red', hex: '#c82b24', lightHex: '#ea3931', metalness: 0.56, roughness: 0.18 },
      { id: 'brooklyn-grey', name: 'Brooklyn Grey', hex: '#88919b', lightHex: '#aab4c0', metalness: 0.45, roughness: 0.2 },
      { id: 'alpine-white', name: 'Alpine White', hex: '#edf0f4', lightHex: '#ced6e0', metalness: 0.16, roughness: 0.16 },
    ],
    dimensions: { length: 4.58, width: 1.89, height: 1.4, wheelbase: 2.75, wheelRadius: 0.34, bodyStyle: 'compact-coupe' },
  },
  {
    id: 'gt2',
    code: 'GT2',
    maker: 'Maserati',
    model: 'Stradale',
    fullName: 'Maserati GT2 Stradale',
    tagline: 'A track-bred carbon monocoque with a Nettuno twin-turbo V6 behind the cabin.',
    bay: 6,
    engine: '3.0 l twin-turbo Nettuno V6',
    powerPs: 640,
    torqueNm: 720,
    zeroToHundred: 2.8,
    topSpeedKmh: 324,
    weightKg: 1365,
    downforceKg: 500,
    dragCd: 0.37,
    tunnelNote: 'Front dive planes, louvered arches and a swan-neck rear wing clamp the chassis at 280 km/h.',
    credit: 'Procedural studio mesh (Tripo reference)',
    creditUrl: '#credits',
    defaultPaintId: 'acid-lime',
    paints: [
      { id: 'acid-lime', name: 'Lime Corsa', hex: '#94cf0b', lightHex: '#a9ea0f', metalness: 0.48, roughness: 0.17 },
      { id: 'bianco-audace', name: 'Bianco Audace', hex: '#e8ecef', lightHex: '#cfd9e2', metalness: 0.25, roughness: 0.22 },
      { id: 'blu-infinito', name: 'Blu Infinito', hex: '#1c3b7a', lightHex: '#2e5fc2', metalness: 0.65, roughness: 0.18 },
      { id: 'rosso-vincente', name: 'Rosso Vincente', hex: '#a61724', lightHex: '#cf2030', metalness: 0.6, roughness: 0.18 },
      { id: 'nero-assenzio', name: 'Nero Assenzio', hex: '#14171c', lightHex: '#3c434f', metalness: 0.6, roughness: 0.24 },
    ],
    dimensions: { length: 4.67, width: 1.97, height: 1.22, wheelbase: 2.7, wheelRadius: 0.34, hasWing: true, bodyStyle: 'track-gt' },
  },
  {
    id: 'chiron',
    code: 'Chiron',
    maker: 'Bugatti',
    model: 'Pur Sport',
    fullName: 'Bugatti Chiron',
    tagline: 'Eight litres, four turbos, sixteen cylinders and a silhouette drawn around airflow.',
    bay: 7,
    engine: '8.0 l quad-turbo W16',
    powerPs: 1500,
    torqueNm: 1600,
    zeroToHundred: 2.3,
    topSpeedKmh: 420,
    weightKg: 1995,
    credit: 'Procedural studio mesh (Tripo reference)',
    creditUrl: '#credits',
    defaultPaintId: 'glacier-duo',
    paints: [
      { id: 'glacier-duo', name: 'Glacier & Nocturne', hex: '#edf0f4', lightHex: '#b8c7db', metalness: 0.35, roughness: 0.15, stripeHex: '#12151c' },
      { id: 'french-racing-blue', name: 'French Racing Blue', hex: '#1762cc', lightHex: '#217dff', metalness: 0.52, roughness: 0.16, stripeHex: '#0f2347' },
      { id: 'italian-red', name: 'Italian Red', hex: '#b51822', lightHex: '#e0222f', metalness: 0.58, roughness: 0.17, stripeHex: '#14171c' },
      { id: 'atlantic-blue', name: 'Atlantic Blue', hex: '#152748', lightHex: '#2d549c', metalness: 0.72, roughness: 0.18 },
      { id: 'nocturne', name: 'Nocturne Carbon', hex: '#12151b', lightHex: '#3f4859', metalness: 0.78, roughness: 0.2 },
    ],
    dimensions: { length: 4.54, width: 2.04, height: 1.21, wheelbase: 2.71, wheelRadius: 0.35, hasWing: true, bodyStyle: 'hyper-gt' },
  },
];

export const WIND_TUNNEL_CAR_IDS: CarId[] = ['gt2', 'sf90', '911', 'i8'];

export function getCarById(id: CarId): CarSpec {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}

export function getPaintForCar(car: CarSpec, paintId?: string): CarPaint {
  return car.paints.find((p) => p.id === paintId) ?? car.paints[0];
}
