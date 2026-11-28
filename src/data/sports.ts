import { Sport } from '../types/tournament';

export interface SportPreset {
  id: Sport;
  label: string;
  defaultPoints: number;
  pointOptions: number[];
  courtUnit: string;
  description: string;
}

export const SPORT_PRESETS: Record<Sport, SportPreset> = {
  padel: {
    id: 'padel',
    label: 'Padel',
    defaultPoints: 24,
    pointOptions: [16, 21, 24, 32],
    courtUnit: 'Court',
    description: 'Standard 24 or 32 point Americano rallies with 4 serves per rotation.',
  },
  pickleball: {
    id: 'pickleball',
    label: 'Pickleball',
    defaultPoints: 15,
    pointOptions: [11, 15, 21, 24],
    courtUnit: 'Court',
    description: 'Fast 15 or 21 point social rotation games with quick court turnarounds.',
  },
  tennis: {
    id: 'tennis',
    label: 'Tennis',
    defaultPoints: 24,
    pointOptions: [16, 20, 24, 32],
    courtUnit: 'Court',
    description: 'Tiebreak-style total points per round or timed doubles rotation.',
  },
  badminton: {
    id: 'badminton',
    label: 'Badminton',
    defaultPoints: 21,
    pointOptions: [15, 21, 24, 30],
    courtUnit: 'Court',
    description: 'Rally-point 21 or 30 point doubles matches across indoor courts.',
  },
};

export const SAMPLE_ROSTERS: Record<number, string[]> = {
  4: ['Mateo', 'Sofia', 'Lucas', 'Elena'],
  5: ['Mateo', 'Sofia', 'Lucas', 'Elena', 'Diego'],
  6: ['Mateo', 'Sofia', 'Lucas', 'Elena', 'Diego', 'Clara'],
  8: ['Mateo', 'Sofia', 'Lucas', 'Elena', 'Diego', 'Clara', 'Hugo', 'Nora'],
  12: [
    'Mateo',
    'Sofia',
    'Lucas',
    'Elena',
    'Diego',
    'Clara',
    'Hugo',
    'Nora',
    'Leo',
    'Maya',
    'Julian',
    'Zoe',
  ],
};
