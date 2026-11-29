import { ScoringMode, Sport } from '../types/tournament';

export interface SportPreset {
  id: Sport;
  label: string;
  defaultPoints: number;
  pointOptions: number[];
  courtUnit: string;
  avgSecondsPerPoint: number;
  description: string;
}

export const SPORT_PRESETS: Record<Sport, SportPreset> = {
  padel: {
    id: 'padel',
    label: 'Padel',
    defaultPoints: 24,
    pointOptions: [16, 21, 24, 32],
    courtUnit: 'Court',
    avgSecondsPerPoint: 32,
    description: 'Standard 24 or 32 point Americano rallies with 4 serves per rotation.',
  },
  pickleball: {
    id: 'pickleball',
    label: 'Pickleball',
    defaultPoints: 15,
    pointOptions: [11, 15, 21, 24],
    courtUnit: 'Court',
    avgSecondsPerPoint: 24,
    description: 'Fast 15 or 21 point social rotation games with quick court turnarounds.',
  },
  tennis: {
    id: 'tennis',
    label: 'Tennis',
    defaultPoints: 24,
    pointOptions: [16, 20, 24, 32],
    courtUnit: 'Court',
    avgSecondsPerPoint: 35,
    description: 'Tiebreak-style total points per round or timed doubles rotation.',
  },
  badminton: {
    id: 'badminton',
    label: 'Badminton',
    defaultPoints: 21,
    pointOptions: [15, 21, 24, 30],
    courtUnit: 'Court',
    avgSecondsPerPoint: 22,
    description: 'Rally-point 21 or 30 point doubles matches across indoor courts.',
  },
};

export function formatDurationCompact(minutes: number): string {
  const rounded = Math.max(1, Math.round(minutes));
  if (rounded < 60) return `${rounded} min`;
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function formatCountdownSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getRecommendedMatchMinutes(
  sport: Sport,
  pointsPerMatch: number,
  scoringMode: ScoringMode
): number {
  const preset = SPORT_PRESETS[sport];
  const expectedRallies =
    scoringMode === 'fixed_total'
      ? Math.max(1, pointsPerMatch)
      : Math.max(1, Math.round(pointsPerMatch * 1.65));

  const rawGameMinutes = (expectedRallies * preset.avgSecondsPerPoint) / 60;
  return Math.max(3, Math.round(rawGameMinutes));
}

export function getRecommendedMatchDurationSeconds(
  sport: Sport,
  pointsPerMatch: number,
  scoringMode: ScoringMode
): number {
  return getRecommendedMatchMinutes(sport, pointsPerMatch, scoringMode) * 60;
}

export interface DurationEstimate {
  perGameMinutes: number;
  perGameRangeLabel: string;
  totalMinutes: number;
  totalLabel: string;
  remainingMinutes: number;
  remainingLabel: string;
}

export function estimateTournamentDuration(params: {
  sport: Sport;
  pointsPerMatch: number;
  scoringMode: ScoringMode;
  rounds: number;
  courts: number;
  totalMatches?: number;
  remainingMatches?: number;
}): DurationEstimate {
  const preset = SPORT_PRESETS[params.sport];
  const safeCourts = Math.max(1, params.courts);
  const expectedRallies =
    params.scoringMode === 'fixed_total'
      ? Math.max(1, params.pointsPerMatch)
      : Math.max(1, Math.round(params.pointsPerMatch * 1.65));

  const rawGameMinutes = (expectedRallies * preset.avgSecondsPerPoint) / 60;
  const perGameMinutes = getRecommendedMatchMinutes(
    params.sport,
    params.pointsPerMatch,
    params.scoringMode
  );
  const low = Math.max(2, Math.floor(rawGameMinutes * 0.88));
  const high = Math.max(low + 1, Math.ceil(rawGameMinutes * 1.15));

  const courtSyncMinutes = safeCourts > 1 ? Math.min(3, (safeCourts - 1) * 0.75) : 0;
  const changeoverMinutes = 2;

  const roundWaves =
    typeof params.totalMatches === 'number' && params.totalMatches > 0
      ? Math.max(1, Math.ceil(params.totalMatches / safeCourts))
      : Math.max(1, params.rounds);

  const calcWavesMinutes = (waves: number) => {
    if (waves <= 0) return 0;
    const raw =
      waves * (perGameMinutes + courtSyncMinutes) +
      Math.max(0, waves - 1) * changeoverMinutes;
    return Math.max(perGameMinutes, Math.round(raw / 5) * 5 || Math.round(raw));
  };

  const totalMinutes = calcWavesMinutes(roundWaves);

  const remWaves =
    typeof params.remainingMatches === 'number'
      ? params.remainingMatches <= 0
        ? 0
        : Math.ceil(params.remainingMatches / safeCourts)
      : roundWaves;
  const remainingMinutes = calcWavesMinutes(remWaves);

  return {
    perGameMinutes,
    perGameRangeLabel: `~${low}–${high} min`,
    totalMinutes,
    totalLabel: `~${formatDurationCompact(totalMinutes)}`,
    remainingMinutes,
    remainingLabel: remainingMinutes === 0 ? 'Complete' : `~${formatDurationCompact(remainingMinutes)}`,
  };
}
