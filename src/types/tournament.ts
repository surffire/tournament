export type Sport = 'padel' | 'pickleball' | 'tennis' | 'badminton';

export type TournamentFormat = 'americano' | 'mexicano';

export type PairingMode = 'individual' | 'team' | 'mixed';

export type ScoringMode = 'fixed_total' | 'target_score';

export type GenderGroup = 'M' | 'F';

export interface Player {
  id: string;
  name: string;
  gender?: GenderGroup;
  teamId?: string;
  status?: 'active' | 'withdrawn';
  joinedAtRound?: number;
  seed?: number;
}

export interface Team {
  id: string;
  name: string;
  playerIds: [string, string];
  status?: 'active' | 'withdrawn';
  joinedAtRound?: number;
}

export interface Match {
  id: string;
  courtNumber: number;
  teamA: [string, string]; // player IDs
  teamB: [string, string]; // player IDs
  teamAId?: string;
  teamBId?: string;
  scoreA: number | null;
  scoreB: number | null;
}

export interface Round {
  roundNumber: number;
  matches: Match[];
  restingPlayerIds: string[];
  restingTeamIds?: string[];
}

export interface TournamentConfig {
  id: string;
  name: string;
  sport: Sport;
  format: TournamentFormat;
  pairingMode: PairingMode;
  courts: number;
  pointsPerMatch: number;
  scoringMode: ScoringMode;
  totalRounds: number;
  createdAt: number;
  updatedAt?: number;
  version?: number;
}

export interface Tournament extends TournamentConfig {
  players: Player[];
  teams?: Team[];
  rounds: Round[];
  status: 'active' | 'completed';
  completedAt?: number;
}

export interface StandingRow {
  rank: number;
  playerId: string; // player ID or team ID when pairingMode === 'team'
  playerName: string;
  teamId?: string;
  gender?: GenderGroup;
  status?: 'active' | 'withdrawn';
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  avgPoints: number;
  sitOuts: number;
}

export interface PartnerStat {
  playerAId: string;
  playerBId: string;
  timesPartnered: number;
  timesOpposed: number;
  winsTogether: number;
  pointsTogether: number;
}

export interface ScheduleCoverage {
  totalPairs: number;
  coveredPartnerPairs: number;
  coveragePercent: number;
  maxPartnerRepeats: number;
  minMatchesPerPlayer: number;
  maxMatchesPerPlayer: number;
  minSitOuts: number;
  maxSitOuts: number;
}
