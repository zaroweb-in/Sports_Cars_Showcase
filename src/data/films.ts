export interface FilmSpec {
  id: number;
  rpm: number;
  title: string;
  caption: string;
  sourceCredit: string;
  palette: [string, string, string];
  mode: 'garage' | 'nightway' | 'tunnel' | 'wheel' | 'switchback' | 'rain' | 'dyno';
}

export const FILMS: FilmSpec[] = [
  {
    id: 1,
    rpm: 1000,
    title: 'Cold start',
    caption: 'Cabin gauges wake up in a quiet dark bay before the door opens.',
    sourceCredit: 'Procedural film · Mixkit ref',
    palette: ['#0d1118', '#1f2937', '#1c69d4'],
    mode: 'garage',
  },
  {
    id: 2,
    rpm: 2000,
    title: 'Wheel and kerb',
    caption: 'Low side pass following forged spokes past painted tarmac.',
    sourceCredit: 'Procedural film · Mixkit ref',
    palette: ['#15181e', '#525b68', '#d9e0e8'],
    mode: 'wheel',
  },
  {
    id: 3,
    rpm: 3000,
    title: 'Tunnel',
    caption: 'Out of the dark and into daylight, a few lengths behind the car in front.',
    sourceCredit: 'Procedural film · Mixkit ref',
    palette: ['#070a0f', '#1d2b36', '#c6d9e8'],
    mode: 'tunnel',
  },
  {
    id: 4,
    rpm: 4000,
    title: 'Apex roll',
    caption: 'Onboard fender angle as the suspension settles into a fast right-hander.',
    sourceCredit: 'Procedural film · Wikimedia ref',
    palette: ['#161b18', '#3c4d3e', '#d6b24c'],
    mode: 'switchback',
  },
  {
    id: 5,
    rpm: 5000,
    title: 'Tail lamps',
    caption: 'Two red bars slicing through mountain dusk after sunset.',
    sourceCredit: 'Procedural film · Mixkit ref',
    palette: ['#0d1022', '#212b54', '#e02929'],
    mode: 'nightway',
  },
  {
    id: 6,
    rpm: 6000,
    title: 'Wet glass',
    caption: 'Sodium reflections sliding over the bonnet on a rainy apron.',
    sourceCredit: 'Procedural film · Wikimedia ref',
    palette: ['#101824', '#2c3d52', '#7eb2e8'],
    mode: 'rain',
  },
  {
    id: 7,
    rpm: 7000,
    title: 'Redline',
    caption: 'Full throttle on the rollers until the shift light flashes.',
    sourceCredit: 'Procedural film · Wikimedia ref',
    palette: ['#1c0d10', '#4a171c', '#ef3030'],
    mode: 'dyno',
  },
];
