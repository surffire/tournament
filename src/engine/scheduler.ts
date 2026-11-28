import {
  Match,
  PairingMode,
  Player,
  Round,
  ScheduleCoverage,
  StandingRow,
  Team,
  Tournament,
} from '../types/tournament';

function makePairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getEffectiveCourtsForSetup(
  players: Player[],
  requestedCourts: number,
  pairingMode: PairingMode,
  teams?: Team[]
): number {
  const activePlayers = players.filter((p) => p.status !== 'withdrawn');
  if (pairingMode === 'team') {
    const activeTeams = (teams ?? []).filter((t) => t.status !== 'withdrawn');
    const teamCount = activeTeams.length > 0 ? activeTeams.length : Math.floor(activePlayers.length / 2);
    return Math.max(1, Math.min(requestedCourts, Math.floor(teamCount / 2)));
  }
  if (pairingMode === 'mixed') {
    const men = activePlayers.filter((p) => p.gender !== 'F').length;
    const women = activePlayers.filter((p) => p.gender === 'F').length;
    return Math.max(1, Math.min(requestedCourts, Math.floor(men / 2), Math.floor(women / 2)));
  }
  return Math.max(1, Math.min(requestedCourts, Math.floor(activePlayers.length / 4)));
}

export function getEffectiveCourts(playerCount: number, requestedCourts: number): number {
  return Math.max(1, Math.min(requestedCourts, Math.floor(playerCount / 4)));
}

export function getRecommendedRounds(
  playerCount: number,
  courtCount: number,
  pairingMode: PairingMode = 'individual',
  menCount?: number,
  womenCount?: number,
  teamCount?: number
): number {
  if (pairingMode === 'team') {
    const t = teamCount ?? Math.floor(playerCount / 2);
    if (t < 2) return 1;
    const effCourts = Math.max(1, Math.min(courtCount, Math.floor(t / 2)));
    const totalMatchups = (t * (t - 1)) / 2;
    if (t % 2 === 0 && effCourts === t / 2) return t - 1;
    if (t % 2 === 1 && effCourts === (t - 1) / 2) return t;
    return Math.max(1, Math.ceil(totalMatchups / effCourts));
  }

  if (pairingMode === 'mixed') {
    const m = menCount ?? Math.ceil(playerCount / 2);
    const f = womenCount ?? Math.floor(playerCount / 2);
    if (m < 2 || f < 2) return 1;
    const effCourts = Math.max(1, Math.min(courtCount, Math.floor(m / 2), Math.floor(f / 2)));
    const totalMixedPairs = m * f;
    return Math.max(1, Math.ceil(totalMixedPairs / (2 * effCourts)));
  }

  if (playerCount < 4) return 1;
  const effectiveCourts = Math.min(courtCount, Math.floor(playerCount / 4));
  if (effectiveCourts <= 0) return 1;

  if (playerCount % 4 === 0 && effectiveCourts === playerCount / 4) {
    return playerCount - 1;
  }

  const totalPairs = (playerCount * (playerCount - 1)) / 2;
  const pairsPerRound = effectiveCourts * 2;
  return Math.max(1, Math.ceil(totalPairs / pairsPerRound));
}

function buildWhist4(players: Player[], startRoundNumber = 1): Round[] {
  const p = players.map((pl) => pl.id);
  const templates: [number, number, number, number][] = [
    [0, 1, 2, 3],
    [0, 2, 1, 3],
    [0, 3, 1, 2],
  ];
  return templates.map(([a1, a2, b1, b2], idx) => ({
    roundNumber: startRoundNumber + idx,
    restingPlayerIds: [],
    matches: [
      {
        id: `r${startRoundNumber + idx}-c1`,
        courtNumber: 1,
        teamA: [p[a1], p[a2]],
        teamB: [p[b1], p[b2]],
        scoreA: null,
        scoreB: null,
      },
    ],
  }));
}

function buildCyclic5(players: Player[], startRoundNumber = 1): Round[] {
  const p = players.map((pl) => pl.id);
  const rounds: Round[] = [];
  for (let r = 0; r < 5; r++) {
    const rest = p[r];
    const a1 = p[(r + 1) % 5];
    const a2 = p[(r + 4) % 5];
    const b1 = p[(r + 2) % 5];
    const b2 = p[(r + 3) % 5];
    const rn = startRoundNumber + r;
    rounds.push({
      roundNumber: rn,
      restingPlayerIds: [rest],
      matches: [
        {
          id: `r${rn}-c1`,
          courtNumber: 1,
          teamA: [a1, a2],
          teamB: [b1, b2],
          scoreA: null,
          scoreB: null,
        },
      ],
    });
  }
  return rounds;
}

function buildWhist8(players: Player[], startRoundNumber = 1): Round[] {
  const p = players.map((pl) => pl.id);
  const inf = p[7];
  const rounds: Round[] = [];

  for (let r = 0; r < 7; r++) {
    const z = (offset: number) => p[(r + offset) % 7];
    const rn = startRoundNumber + r;
    rounds.push({
      roundNumber: rn,
      restingPlayerIds: [],
      matches: [
        {
          id: `r${rn}-c1`,
          courtNumber: 1,
          teamA: [inf, z(0)],
          teamB: [z(2), z(3)],
          scoreA: null,
          scoreB: null,
        },
        {
          id: `r${rn}-c2`,
          courtNumber: 2,
          teamA: [z(4), z(6)],
          teamB: [z(1), z(5)],
          scoreA: null,
          scoreB: null,
        },
      ],
    });
  }
  return rounds;
}

interface PriorHistory {
  partnerCounts: Map<string, number>;
  opponentCounts: Map<string, number>;
  sitOutCounts: Map<string, number>;
  lastSatOut: Map<string, number>;
  teamMatchupCounts: Map<string, number>;
  teamSitOutCounts: Map<string, number>;
  lastTeamSatOut: Map<string, number>;
}

function extractPriorHistory(
  lockedRounds: Round[],
  activePlayers: Player[],
  activeTeams: Team[]
): PriorHistory {
  const partnerCounts = new Map<string, number>();
  const opponentCounts = new Map<string, number>();
  const sitOutCounts = new Map<string, number>(activePlayers.map((p) => [p.id, 0]));
  const lastSatOut = new Map<string, number>(activePlayers.map((p) => [p.id, -10]));
  const teamMatchupCounts = new Map<string, number>();
  const teamSitOutCounts = new Map<string, number>(activeTeams.map((t) => [t.id, 0]));
  const lastTeamSatOut = new Map<string, number>(activeTeams.map((t) => [t.id, -10]));

  lockedRounds.forEach((round, rIdx) => {
    for (const pid of round.restingPlayerIds) {
      if (sitOutCounts.has(pid)) {
        sitOutCounts.set(pid, (sitOutCounts.get(pid) ?? 0) + 1);
        lastSatOut.set(pid, rIdx);
      }
    }
    for (const tid of round.restingTeamIds ?? []) {
      if (teamSitOutCounts.has(tid)) {
        teamSitOutCounts.set(tid, (teamSitOutCounts.get(tid) ?? 0) + 1);
        lastTeamSatOut.set(tid, rIdx);
      }
    }
    for (const m of round.matches) {
      const [a1, a2] = m.teamA;
      const [b1, b2] = m.teamB;
      const pkA = makePairKey(a1, a2);
      const pkB = makePairKey(b1, b2);
      partnerCounts.set(pkA, (partnerCounts.get(pkA) ?? 0) + 1);
      partnerCounts.set(pkB, (partnerCounts.get(pkB) ?? 0) + 1);

      if (m.teamAId && m.teamBId) {
        const tk = makePairKey(m.teamAId, m.teamBId);
        teamMatchupCounts.set(tk, (teamMatchupCounts.get(tk) ?? 0) + 1);
      }

      const opps: [string, string][] = [
        [a1, b1],
        [a1, b2],
        [a2, b1],
        [a2, b2],
      ];
      for (const [x, y] of opps) {
        const ok = makePairKey(x, y);
        opponentCounts.set(ok, (opponentCounts.get(ok) ?? 0) + 1);
      }
    }
  });

  // Give late joiners (players who joined after round 0) baseline sitOut parity so they play right away
  if (lockedRounds.length > 0 && activePlayers.length > 0) {
    const existingSitVals = activePlayers
      .filter((p) => (p.joinedAtRound ?? 1) <= 1)
      .map((p) => sitOutCounts.get(p.id) ?? 0);
    const avgSit = existingSitVals.length
      ? Math.floor(existingSitVals.reduce((s, v) => s + v, 0) / existingSitVals.length)
      : 0;
    for (const p of activePlayers) {
      if ((p.joinedAtRound ?? 1) > 1 && (sitOutCounts.get(p.id) ?? 0) === 0) {
        // Keep them prioritized to play (lower sitOut count = plays first, sits out last)
        // Actually in our sort: ascending sitOutCounts -> slice(0, sitOutNeeded) SITS OUT!
        // So HIGHER sitOutCount means they ALREADY sat out and will PLAY next!
        sitOutCounts.set(p.id, Math.max(0, avgSit));
      }
    }
  }

  return {
    partnerCounts,
    opponentCounts,
    sitOutCounts,
    lastSatOut,
    teamMatchupCounts,
    teamSitOutCounts,
    lastTeamSatOut,
  };
}

/**
 * Individual Americano schedule generator (handles any player count & court count, plus optional prior rounds)
 */
export function generateAmericanoSchedule(
  players: Player[],
  requestedCourts: number,
  totalRounds: number,
  seed = 1337,
  lockedRounds: Round[] = []
): Round[] {
  const activePlayers = players.filter((p) => p.status !== 'withdrawn');
  const n = activePlayers.length;
  if (n < 4 || totalRounds <= 0) return [];

  const courts = getEffectiveCourts(n, requestedCourts);
  const startRoundNumber = lockedRounds.length + 1;

  if (lockedRounds.length === 0) {
    if (
      n % 4 === 0 &&
      courts < n / 4 &&
      (n / 4) % courts === 0 &&
      totalRounds === getRecommendedRounds(n, courts, 'individual')
    ) {
      const fullRounds = generateAmericanoSchedule(activePlayers, n / 4, n - 1, seed);
      const allMatches = fullRounds.flatMap((r) => r.matches);
      const playerIds = activePlayers.map((p) => p.id);
      const chunked: Round[] = [];
      for (let r = 0; r < totalRounds; r++) {
        const slice = allMatches.slice(r * courts, (r + 1) * courts).map((m, idx) => ({
          ...m,
          id: `r${r + 1}-c${idx + 1}`,
          courtNumber: idx + 1,
        }));
        const activeIds = new Set(slice.flatMap((m) => [...m.teamA, ...m.teamB]));
        chunked.push({
          roundNumber: r + 1,
          matches: slice,
          restingPlayerIds: playerIds.filter((id) => !activeIds.has(id)),
        });
      }
      return chunked;
    }

    if (n === 4 && courts === 1 && totalRounds === 3) {
      return buildWhist4(activePlayers, startRoundNumber);
    }
    if (n === 5 && courts === 1 && totalRounds === 5) {
      return buildCyclic5(activePlayers, startRoundNumber);
    }
    if (n === 8 && courts === 2 && totalRounds === 7) {
      return buildWhist8(activePlayers, startRoundNumber);
    }
  }

  const baseHistory = extractPriorHistory(lockedRounds, activePlayers, []);
  const rng = createRng(seed + n * 31 + courts * 97 + totalRounds * 13);
  const attempts = n <= 16 ? 18 : 10;

  let bestRounds: Round[] = [];
  let bestScore = Number.POSITIVE_INFINITY;

  for (let attempt = 0; attempt < attempts; attempt++) {
    const partnerCounts = new Map(baseHistory.partnerCounts);
    const opponentCounts = new Map(baseHistory.opponentCounts);
    const sitOutCounts = new Map(baseHistory.sitOutCounts);
    const lastSatOut = new Map(baseHistory.lastSatOut);

    const getPartnerCount = (a: string, b: string) => partnerCounts.get(makePairKey(a, b)) ?? 0;
    const getOpponentCount = (a: string, b: string) => opponentCounts.get(makePairKey(a, b)) ?? 0;

    const rounds: Round[] = [];

    for (let r = 0; r < totalRounds; r++) {
      const globalIdx = lockedRounds.length + r;
      const rn = startRoundNumber + r;
      const activeNeeded = courts * 4;
      const sitOutNeeded = n - activeNeeded;

      const avoidConsecutive = sitOutNeeded < activeNeeded;
      const sortedForPlay = shuffleWithRng(activePlayers, rng).sort((a, b) => {
        const sitDiff = (sitOutCounts.get(a.id) ?? 0) - (sitOutCounts.get(b.id) ?? 0);
        if (sitDiff !== 0) return sitDiff;
        if (avoidConsecutive) {
          const recencyA = lastSatOut.get(a.id) === globalIdx - 1 ? 1 : 0;
          const recencyB = lastSatOut.get(b.id) === globalIdx - 1 ? 1 : 0;
          return recencyA - recencyB;
        }
        return 0;
      });

      const resting = sortedForPlay.slice(0, sitOutNeeded);
      const active = sortedForPlay.slice(sitOutNeeded);

      resting.forEach((p) => {
        sitOutCounts.set(p.id, (sitOutCounts.get(p.id) ?? 0) + 1);
        lastSatOut.set(p.id, globalIdx);
      });

      let arrangement = shuffleWithRng(
        active.map((p) => p.id),
        rng
      );

      const roundCost = (arr: string[]): number => {
        let cost = 0;
        for (let c = 0; c < courts; c++) {
          const base = c * 4;
          const a1 = arr[base];
          const a2 = arr[base + 1];
          const b1 = arr[base + 2];
          const b2 = arr[base + 3];

          const pA = getPartnerCount(a1, a2);
          const pB = getPartnerCount(b1, b2);
          cost += pA * pA * 1000 + pA * 400;
          cost += pB * pB * 1000 + pB * 400;

          const oppPairs: [string, string][] = [
            [a1, b1],
            [a1, b2],
            [a2, b1],
            [a2, b2],
          ];
          for (const [x, y] of oppPairs) {
            const o = getOpponentCount(x, y);
            cost += o * o * 18 + o * 6;
          }
        }
        return cost;
      };

      let currentCost = roundCost(arrangement);
      for (let iter = 0; iter < 160 && currentCost > 0; iter++) {
        let improved = false;
        for (let i = 0; i < arrangement.length; i++) {
          for (let j = i + 1; j < arrangement.length; j++) {
            const next = [...arrangement];
            [next[i], next[j]] = [next[j], next[i]];
            const nextCost = roundCost(next);
            if (nextCost < currentCost) {
              arrangement = next;
              currentCost = nextCost;
              improved = true;
            }
          }
        }
        if (!improved) break;
      }

      const matches: Match[] = [];
      for (let c = 0; c < courts; c++) {
        const base = c * 4;
        const a1 = arrangement[base];
        const a2 = arrangement[base + 1];
        const b1 = arrangement[base + 2];
        const b2 = arrangement[base + 3];

        const pkA = makePairKey(a1, a2);
        const pkB = makePairKey(b1, b2);
        partnerCounts.set(pkA, (partnerCounts.get(pkA) ?? 0) + 1);
        partnerCounts.set(pkB, (partnerCounts.get(pkB) ?? 0) + 1);

        const oppPairs: [string, string][] = [
          [a1, b1],
          [a1, b2],
          [a2, b1],
          [a2, b2],
        ];
        for (const [x, y] of oppPairs) {
          const ok = makePairKey(x, y);
          opponentCounts.set(ok, (opponentCounts.get(ok) ?? 0) + 1);
        }

        matches.push({
          id: `r${rn}-c${c + 1}`,
          courtNumber: c + 1,
          teamA: [a1, a2],
          teamB: [b1, b2],
          scoreA: null,
          scoreB: null,
        });
      }

      rounds.push({
        roundNumber: rn,
        matches,
        restingPlayerIds: resting.map((p) => p.id),
      });
    }

    const combined = [...lockedRounds, ...rounds];
    const coverage = analyzeScheduleCoverage(combined, activePlayers);
    const totalPairs = (n * (n - 1)) / 2;
    const uncovered = totalPairs - coverage.coveredPartnerPairs;

    const oppVals = Array.from(opponentCounts.values());
    const avgOpp = oppVals.length ? oppVals.reduce((s, v) => s + v, 0) / totalPairs : 0;
    let oppVar = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const cnt = opponentCounts.get(makePairKey(activePlayers[i].id, activePlayers[j].id)) ?? 0;
        oppVar += (cnt - avgOpp) ** 2;
      }
    }

    const totalPenalty =
      uncovered * 5000 +
      Math.max(0, coverage.maxPartnerRepeats - 1) * 1200 +
      (coverage.maxSitOuts - coverage.minSitOuts) * 800 +
      oppVar * 5;

    if (totalPenalty < bestScore) {
      bestScore = totalPenalty;
      bestRounds = rounds;
    }

    if (uncovered === 0 && oppVar < 1 && attempt >= 3) {
      break;
    }
  }

  return bestRounds;
}

/**
 * Team Americano schedule generator: Fixed teams play a round-robin schedule across courts.
 */
export function generateTeamAmericanoSchedule(
  teams: Team[],
  requestedCourts: number,
  totalRounds: number,
  seed = 1337,
  lockedRounds: Round[] = []
): Round[] {
  const activeTeams = teams.filter((t) => t.status !== 'withdrawn');
  const tCount = activeTeams.length;
  if (tCount < 2 || totalRounds <= 0) return [];

  const courts = Math.max(1, Math.min(requestedCourts, Math.floor(tCount / 2)));
  const startRoundNumber = lockedRounds.length + 1;
  const baseHistory = extractPriorHistory(lockedRounds, [], activeTeams);
  const rng = createRng(seed + tCount * 43 + courts * 19);

  let bestRounds: Round[] = [];
  let bestScore = Number.POSITIVE_INFINITY;

  for (let attempt = 0; attempt < 16; attempt++) {
    const matchupCounts = new Map(baseHistory.teamMatchupCounts);
    const sitOutCounts = new Map(baseHistory.teamSitOutCounts);
    const lastSatOut = new Map(baseHistory.lastTeamSatOut);

    const rounds: Round[] = [];

    for (let r = 0; r < totalRounds; r++) {
      const globalIdx = lockedRounds.length + r;
      const rn = startRoundNumber + r;
      const activeTeamNeeded = courts * 2;
      const sitOutNeeded = tCount - activeTeamNeeded;

      const avoidConsecutive = sitOutNeeded < activeTeamNeeded;
      const sortedTeams = shuffleWithRng(activeTeams, rng).sort((a, b) => {
        const sitDiff = (sitOutCounts.get(a.id) ?? 0) - (sitOutCounts.get(b.id) ?? 0);
        if (sitDiff !== 0) return sitDiff;
        if (avoidConsecutive) {
          const recA = lastSatOut.get(a.id) === globalIdx - 1 ? 1 : 0;
          const recB = lastSatOut.get(b.id) === globalIdx - 1 ? 1 : 0;
          return recA - recB;
        }
        return 0;
      });

      const resting = sortedTeams.slice(0, sitOutNeeded);
      const playing = sortedTeams.slice(sitOutNeeded);

      resting.forEach((t) => {
        sitOutCounts.set(t.id, (sitOutCounts.get(t.id) ?? 0) + 1);
        lastSatOut.set(t.id, globalIdx);
      });

      let arrangement = shuffleWithRng(playing, rng);

      const roundCost = (arr: Team[]) => {
        let cost = 0;
        for (let c = 0; c < courts; c++) {
          const tA = arr[c * 2];
          const tB = arr[c * 2 + 1];
          const cnt = matchupCounts.get(makePairKey(tA.id, tB.id)) ?? 0;
          cost += cnt * cnt * 1000 + cnt * 300;
        }
        return cost;
      };

      let curCost = roundCost(arrangement);
      for (let iter = 0; iter < 120 && curCost > 0; iter++) {
        let improved = false;
        for (let i = 0; i < arrangement.length; i++) {
          for (let j = i + 1; j < arrangement.length; j++) {
            const next = [...arrangement];
            [next[i], next[j]] = [next[j], next[i]];
            const nextCost = roundCost(next);
            if (nextCost < curCost) {
              arrangement = next;
              curCost = nextCost;
              improved = true;
            }
          }
        }
        if (!improved) break;
      }

      const matches: Match[] = [];
      for (let c = 0; c < courts; c++) {
        const tA = arrangement[c * 2];
        const tB = arrangement[c * 2 + 1];
        const key = makePairKey(tA.id, tB.id);
        matchupCounts.set(key, (matchupCounts.get(key) ?? 0) + 1);
        matches.push({
          id: `r${rn}-c${c + 1}`,
          courtNumber: c + 1,
          teamA: [...tA.playerIds],
          teamB: [...tB.playerIds],
          teamAId: tA.id,
          teamBId: tB.id,
          scoreA: null,
          scoreB: null,
        });
      }

      rounds.push({
        roundNumber: rn,
        matches,
        restingPlayerIds: resting.flatMap((t) => t.playerIds),
        restingTeamIds: resting.map((t) => t.id),
      });
    }

    // Score uniqueness of team matchups
    const totalUnique = (tCount * (tCount - 1)) / 2;
    let covered = 0;
    let maxRepeat = 0;
    for (let i = 0; i < tCount; i++) {
      for (let j = i + 1; j < tCount; j++) {
        const cnt = matchupCounts.get(makePairKey(activeTeams[i].id, activeTeams[j].id)) ?? 0;
        if (cnt > 0) covered += 1;
        if (cnt > maxRepeat) maxRepeat = cnt;
      }
    }
    const sitVals = Array.from(sitOutCounts.values());
    const sitDiff = sitVals.length ? Math.max(...sitVals) - Math.min(...sitVals) : 0;
    const score = (totalUnique - covered) * 5000 + maxRepeat * 400 + sitDiff * 800;

    if (score < bestScore) {
      bestScore = score;
      bestRounds = rounds;
    }
    if (covered === totalUnique && sitDiff <= 1 && attempt >= 3) break;
  }

  return bestRounds;
}

/**
 * Mixed Americano schedule generator: Every team is strictly 1 M + 1 F.
 * Maximizes cross-gender partnerships so every Man partners with every Woman.
 */
export function generateMixedAmericanoSchedule(
  players: Player[],
  requestedCourts: number,
  totalRounds: number,
  seed = 1337,
  lockedRounds: Round[] = []
): Round[] {
  const active = players.filter((p) => p.status !== 'withdrawn');
  const men = active.filter((p) => p.gender !== 'F');
  const women = active.filter((p) => p.gender === 'F');
  if (men.length < 2 || women.length < 2 || totalRounds <= 0) {
    return generateAmericanoSchedule(active, requestedCourts, totalRounds, seed, lockedRounds);
  }

  const courts = Math.max(
    1,
    Math.min(requestedCourts, Math.floor(men.length / 2), Math.floor(women.length / 2))
  );
  const startRoundNumber = lockedRounds.length + 1;
  const baseHistory = extractPriorHistory(lockedRounds, active, []);
  const rng = createRng(seed + men.length * 37 + women.length * 53 + courts * 17);

  let bestRounds: Round[] = [];
  let bestScore = Number.POSITIVE_INFINITY;

  for (let attempt = 0; attempt < 18; attempt++) {
    const partnerCounts = new Map(baseHistory.partnerCounts);
    const opponentCounts = new Map(baseHistory.opponentCounts);
    const sitOutCounts = new Map(baseHistory.sitOutCounts);
    const lastSatOut = new Map(baseHistory.lastSatOut);

    const rounds: Round[] = [];

    for (let r = 0; r < totalRounds; r++) {
      const globalIdx = lockedRounds.length + r;
      const rn = startRoundNumber + r;
      const neededPerGender = courts * 2;

      const pickActive = (pool: Player[]) => {
        const sitNeed = pool.length - neededPerGender;
        const avoidConsec = sitNeed < neededPerGender;
        const sorted = shuffleWithRng(pool, rng).sort((a, b) => {
          const diff = (sitOutCounts.get(a.id) ?? 0) - (sitOutCounts.get(b.id) ?? 0);
          if (diff !== 0) return diff;
          if (avoidConsec) {
            const recA = lastSatOut.get(a.id) === globalIdx - 1 ? 1 : 0;
            const recB = lastSatOut.get(b.id) === globalIdx - 1 ? 1 : 0;
            return recA - recB;
          }
          return 0;
        });
        const rest = sorted.slice(0, sitNeed);
        const play = sorted.slice(sitNeed);
        rest.forEach((p) => {
          sitOutCounts.set(p.id, (sitOutCounts.get(p.id) ?? 0) + 1);
          lastSatOut.set(p.id, globalIdx);
        });
        return { rest, play };
      };

      const mPick = pickActive(men);
      const fPick = pickActive(women);

      let mArr = shuffleWithRng(mPick.play.map((p) => p.id), rng);
      let fArr = shuffleWithRng(fPick.play.map((p) => p.id), rng);

      const roundCost = (ms: string[], fs: string[]) => {
        let cost = 0;
        for (let c = 0; c < courts; c++) {
          const mA = ms[c * 2];
          const mB = ms[c * 2 + 1];
          const fA = fs[c * 2];
          const fB = fs[c * 2 + 1];

          const pA = partnerCounts.get(makePairKey(mA, fA)) ?? 0;
          const pB = partnerCounts.get(makePairKey(mB, fB)) ?? 0;
          cost += pA * pA * 1000 + pA * 400 + pB * pB * 1000 + pB * 400;

          const opps: [string, string][] = [
            [mA, mB],
            [mA, fB],
            [fA, mB],
            [fA, fB],
          ];
          for (const [x, y] of opps) {
            const o = opponentCounts.get(makePairKey(x, y)) ?? 0;
            cost += o * o * 20 + o * 6;
          }
        }
        return cost;
      };

      let curCost = roundCost(mArr, fArr);
      for (let iter = 0; iter < 120 && curCost > 0; iter++) {
        let improved = false;
        for (let i = 0; i < fArr.length; i++) {
          for (let j = i + 1; j < fArr.length; j++) {
            const nextF = [...fArr];
            [nextF[i], nextF[j]] = [nextF[j], nextF[i]];
            const nextCost = roundCost(mArr, nextF);
            if (nextCost < curCost) {
              fArr = nextF;
              curCost = nextCost;
              improved = true;
            }
          }
        }
        for (let i = 0; i < mArr.length; i++) {
          for (let j = i + 1; j < mArr.length; j++) {
            const nextM = [...mArr];
            [nextM[i], nextM[j]] = [nextM[j], nextM[i]];
            const nextCost = roundCost(nextM, fArr);
            if (nextCost < curCost) {
              mArr = nextM;
              curCost = nextCost;
              improved = true;
            }
          }
        }
        if (!improved) break;
      }

      const matches: Match[] = [];
      for (let c = 0; c < courts; c++) {
        const mA = mArr[c * 2];
        const mB = mArr[c * 2 + 1];
        const fA = fArr[c * 2];
        const fB = fArr[c * 2 + 1];

        partnerCounts.set(makePairKey(mA, fA), (partnerCounts.get(makePairKey(mA, fA)) ?? 0) + 1);
        partnerCounts.set(makePairKey(mB, fB), (partnerCounts.get(makePairKey(mB, fB)) ?? 0) + 1);

        const opps: [string, string][] = [
          [mA, mB],
          [mA, fB],
          [fA, mB],
          [fA, fB],
        ];
        for (const [x, y] of opps) {
          opponentCounts.set(makePairKey(x, y), (opponentCounts.get(makePairKey(x, y)) ?? 0) + 1);
        }

        matches.push({
          id: `r${rn}-c${c + 1}`,
          courtNumber: c + 1,
          teamA: [mA, fA],
          teamB: [mB, fB],
          scoreA: null,
          scoreB: null,
        });
      }

      rounds.push({
        roundNumber: rn,
        matches,
        restingPlayerIds: [...mPick.rest, ...fPick.rest].map((p) => p.id),
      });
    }

    let coveredMixed = 0;
    let maxRepeat = 0;
    for (const m of men) {
      for (const f of women) {
        const cnt = partnerCounts.get(makePairKey(m.id, f.id)) ?? 0;
        if (cnt > 0) coveredMixed += 1;
        if (cnt > maxRepeat) maxRepeat = cnt;
      }
    }
    const totalMixed = men.length * women.length;
    const sitVals = Array.from(sitOutCounts.values());
    const sitDiff = sitVals.length ? Math.max(...sitVals) - Math.min(...sitVals) : 0;
    const score = (totalMixed - coveredMixed) * 5000 + maxRepeat * 300 + sitDiff * 500;

    if (score < bestScore) {
      bestScore = score;
      bestRounds = rounds;
    }
    if (coveredMixed === totalMixed && sitDiff <= 1 && attempt >= 4) break;
  }

  return bestRounds;
}

/**
 * Unified Round 1 / Full Schedule generator dispatching by format & pairingMode.
 */
export function generateInitialRounds(params: {
  players: Player[];
  teams?: Team[];
  pairingMode: PairingMode;
  format: 'americano' | 'mexicano';
  courts: number;
  totalRounds: number;
  seed?: number;
}): Round[] {
  const { players, teams = [], pairingMode, format, courts, totalRounds, seed = Date.now() } = params;

  if (format === 'americano') {
    if (pairingMode === 'team') {
      return generateTeamAmericanoSchedule(teams, courts, totalRounds, seed);
    }
    if (pairingMode === 'mixed') {
      return generateMixedAmericanoSchedule(players, courts, totalRounds, seed);
    }
    return generateAmericanoSchedule(players, courts, totalRounds, seed);
  }

  // Mexicano Round 1
  if (pairingMode === 'team') {
    return generateTeamAmericanoSchedule(teams, courts, 1, seed);
  }
  if (pairingMode === 'mixed') {
    return generateMixedAmericanoSchedule(players, courts, 1, seed);
  }
  return [generateMexicanoFirstRound(players, courts, seed)];
}

export function generateMexicanoFirstRound(
  players: Player[],
  requestedCourts: number,
  seed = Date.now()
): Round {
  const activePlayers = players.filter((p) => p.status !== 'withdrawn');
  const n = activePlayers.length;
  const courts = getEffectiveCourts(n, requestedCourts);
  const rng = createRng(seed);
  const shuffled = shuffleWithRng(activePlayers, rng);
  const activeCount = courts * 4;
  const active = shuffled.slice(0, activeCount);
  const resting = shuffled.slice(activeCount);

  const matches: Match[] = [];
  for (let c = 0; c < courts; c++) {
    const base = c * 4;
    matches.push({
      id: `r1-c${c + 1}`,
      courtNumber: c + 1,
      teamA: [active[base].id, active[base + 1].id],
      teamB: [active[base + 2].id, active[base + 3].id],
      scoreA: null,
      scoreB: null,
    });
  }

  return {
    roundNumber: 1,
    matches,
    restingPlayerIds: resting.map((p) => p.id),
  };
}

/**
 * Generates the next Mexicano round based on live standings across Individual, Team, or Mixed modes.
 */
export function generateMexicanoNextRound(
  players: Player[],
  existingRounds: Round[],
  standings: StandingRow[],
  requestedCourts: number,
  pairingMode: PairingMode = 'individual',
  teams: Team[] = []
): Round {
  const nextRoundNumber = existingRounds.length + 1;
  const lastRound = existingRounds[existingRounds.length - 1];

  if (pairingMode === 'team') {
    const activeTeams = teams.filter((t) => t.status !== 'withdrawn');
    const courts = Math.max(1, Math.min(requestedCourts, Math.floor(activeTeams.length / 2)));
    const activeTeamSet = new Set(activeTeams.map((t) => t.id));
    const standingMap = new Map(standings.map((s) => [s.playerId, s]));
    const lastRestingTeams = new Set(lastRound?.restingTeamIds ?? []);

    const activeNeeded = courts * 2;
    const sitNeed = activeTeams.length - activeNeeded;

    const orderedForBye = [...activeTeams].sort((a, b) => {
      const stA = standingMap.get(a.id);
      const stB = standingMap.get(b.id);
      const sitDiff = (stA?.sitOuts ?? 0) - (stB?.sitOuts ?? 0);
      if (sitDiff !== 0) return sitDiff;
      if (sitNeed < activeNeeded) {
        const satLastA = lastRestingTeams.has(a.id) ? 1 : 0;
        const satLastB = lastRestingTeams.has(b.id) ? 1 : 0;
        if (satLastA !== satLastB) return satLastA - satLastB;
      }
      return (stB?.rank ?? 999) - (stA?.rank ?? 999);
    });

    const restingTeams = orderedForBye.slice(0, sitNeed);
    const restingTeamSet = new Set(restingTeams.map((t) => t.id));
    const teamById = new Map(activeTeams.map((t) => [t.id, t]));

    const playingRanked = standings
      .filter((s) => activeTeamSet.has(s.playerId) && !restingTeamSet.has(s.playerId))
      .map((s) => teamById.get(s.playerId)!)
      .filter(Boolean);

    // Also include any late-joining active team not yet in standings
    for (const t of activeTeams) {
      if (!restingTeamSet.has(t.id) && !playingRanked.some((pt) => pt.id === t.id)) {
        playingRanked.push(t);
      }
    }

    const matches: Match[] = [];
    for (let c = 0; c < courts; c++) {
      const tA = playingRanked[c * 2];
      const tB = playingRanked[c * 2 + 1];
      matches.push({
        id: `r${nextRoundNumber}-c${c + 1}`,
        courtNumber: c + 1,
        teamA: [...tA.playerIds],
        teamB: [...tB.playerIds],
        teamAId: tA.id,
        teamBId: tB.id,
        scoreA: null,
        scoreB: null,
      });
    }

    return {
      roundNumber: nextRoundNumber,
      matches,
      restingPlayerIds: restingTeams.flatMap((t) => t.playerIds),
      restingTeamIds: restingTeams.map((t) => t.id),
    };
  }

  const activePlayers = players.filter((p) => p.status !== 'withdrawn');
  const activePlayerSet = new Set(activePlayers.map((p) => p.id));
  const standingMap = new Map(standings.map((s) => [s.playerId, s]));
  const lastResting = new Set(lastRound?.restingPlayerIds ?? []);

  if (pairingMode === 'mixed') {
    const men = activePlayers.filter((p) => p.gender !== 'F');
    const women = activePlayers.filter((p) => p.gender === 'F');
    if (men.length >= 2 && women.length >= 2) {
      const courts = Math.max(
        1,
        Math.min(requestedCourts, Math.floor(men.length / 2), Math.floor(women.length / 2))
      );
      const neededPerGender = courts * 2;

      const pickGender = (pool: Player[]) => {
        const sitNeed = pool.length - neededPerGender;
        const orderedForBye = [...pool].sort((a, b) => {
          const stA = standingMap.get(a.id);
          const stB = standingMap.get(b.id);
          const sitDiff = (stA?.sitOuts ?? 0) - (stB?.sitOuts ?? 0);
          if (sitDiff !== 0) return sitDiff;
          if (sitNeed < neededPerGender) {
            const satA = lastResting.has(a.id) ? 1 : 0;
            const satB = lastResting.has(b.id) ? 1 : 0;
            if (satA !== satB) return satA - satB;
          }
          return (stB?.rank ?? 999) - (stA?.rank ?? 999);
        });
        const rest = orderedForBye.slice(0, sitNeed);
        const restSet = new Set(rest.map((p) => p.id));
        const rankedPlay = pool
          .filter((p) => !restSet.has(p.id))
          .sort((a, b) => (standingMap.get(a.id)?.rank ?? 999) - (standingMap.get(b.id)?.rank ?? 999));
        return { rest, rankedPlay };
      };

      const mGroup = pickGender(men);
      const fGroup = pickGender(women);

      const matches: Match[] = [];
      for (let c = 0; c < courts; c++) {
        const m1 = mGroup.rankedPlay[c * 2].id;
        const m2 = mGroup.rankedPlay[c * 2 + 1].id;
        const f1 = fGroup.rankedPlay[c * 2].id;
        const f2 = fGroup.rankedPlay[c * 2 + 1].id;
        matches.push({
          id: `r${nextRoundNumber}-c${c + 1}`,
          courtNumber: c + 1,
          teamA: [m1, f2],
          teamB: [m2, f1],
          scoreA: null,
          scoreB: null,
        });
      }

      return {
        roundNumber: nextRoundNumber,
        matches,
        restingPlayerIds: [...mGroup.rest, ...fGroup.rest].map((p) => p.id),
      };
    }
  }

  // Individual Mexicano
  const n = activePlayers.length;
  const courts = getEffectiveCourts(n, requestedCourts);
  const activeNeeded = courts * 4;
  const sitOutNeeded = n - activeNeeded;

  const lastPartners = new Map<string, string>();
  if (lastRound) {
    for (const m of lastRound.matches) {
      lastPartners.set(m.teamA[0], m.teamA[1]);
      lastPartners.set(m.teamA[1], m.teamA[0]);
      lastPartners.set(m.teamB[0], m.teamB[1]);
      lastPartners.set(m.teamB[1], m.teamB[0]);
    }
  }

  const orderedForBye = [...activePlayers].sort((a, b) => {
    const stA = standingMap.get(a.id);
    const stB = standingMap.get(b.id);
    const sitDiff = (stA?.sitOuts ?? 0) - (stB?.sitOuts ?? 0);
    if (sitDiff !== 0) return sitDiff;

    if (sitOutNeeded < activeNeeded) {
      const satLastA = lastResting.has(a.id) ? 1 : 0;
      const satLastB = lastResting.has(b.id) ? 1 : 0;
      if (satLastA !== satLastB) return satLastA - satLastB;
    }

    return (stB?.rank ?? 999) - (stA?.rank ?? 999);
  });

  const restingIds = orderedForBye.slice(0, sitOutNeeded).map((p) => p.id);
  const restingSet = new Set(restingIds);

  const activeOrdered = standings
    .filter((s) => activePlayerSet.has(s.playerId) && !restingSet.has(s.playerId))
    .map((s) => s.playerId);

  for (const p of activePlayers) {
    if (!restingSet.has(p.id) && !activeOrdered.includes(p.id)) {
      activeOrdered.push(p.id);
    }
  }

  const matches: Match[] = [];
  for (let c = 0; c < courts; c++) {
    const base = c * 4;
    const p1 = activeOrdered[base];
    const p2 = activeOrdered[base + 1];
    const p3 = activeOrdered[base + 2];
    const p4 = activeOrdered[base + 3];

    const repeatedClassic = lastPartners.get(p1) === p4 || lastPartners.get(p2) === p3;
    const repeatedAlt = lastPartners.get(p1) === p3 || lastPartners.get(p2) === p4;
    const useAlt = repeatedClassic && !repeatedAlt;

    matches.push({
      id: `r${nextRoundNumber}-c${c + 1}`,
      courtNumber: c + 1,
      teamA: useAlt ? [p1, p3] : [p1, p4],
      teamB: useAlt ? [p2, p4] : [p2, p3],
      scoreA: null,
      scoreB: null,
    });
  }

  return {
    roundNumber: nextRoundNumber,
    matches,
    restingPlayerIds: restingIds,
  };
}

/**
 * Reschedules all remaining unscored rounds when a late joiner arrives or a player drops out.
 * Any round with at least 1 scored match is locked and preserved intact.
 */
export function rescheduleRemainingRounds(
  tournament: Tournament,
  standings: StandingRow[]
): Round[] {
  let lastScoredIndex = -1;
  tournament.rounds.forEach((round, idx) => {
    if (round.matches.some((m) => m.scoreA !== null && m.scoreB !== null)) {
      lastScoredIndex = idx;
    }
  });

  const lockedRounds = tournament.rounds.slice(0, lastScoredIndex + 1);
  const remainingCount = Math.max(
    tournament.format === 'mexicano' ? (tournament.rounds.length - lockedRounds.length) : (tournament.totalRounds - lockedRounds.length),
    0
  );

  if (remainingCount === 0) {
    return lockedRounds;
  }

  const activePlayers = tournament.players.filter((p) => p.status !== 'withdrawn');
  const activeTeams = (tournament.teams ?? []).filter((t) => t.status !== 'withdrawn');

  if (tournament.format === 'mexicano') {
    const rebuilt = [...lockedRounds];
    for (let i = 0; i < remainingCount; i++) {
      if (rebuilt.length === 0) {
        if (tournament.pairingMode === 'team') {
          rebuilt.push(...generateTeamAmericanoSchedule(activeTeams, tournament.courts, 1, Date.now()));
        } else if (tournament.pairingMode === 'mixed') {
          rebuilt.push(...generateMixedAmericanoSchedule(activePlayers, tournament.courts, 1, Date.now()));
        } else {
          rebuilt.push(generateMexicanoFirstRound(activePlayers, tournament.courts, Date.now()));
        }
      } else {
        rebuilt.push(
          generateMexicanoNextRound(
            activePlayers,
            rebuilt,
            standings,
            tournament.courts,
            tournament.pairingMode,
            activeTeams
          )
        );
      }
    }
    return rebuilt;
  }

  // Americano remaining rounds
  let newUpcoming: Round[] = [];
  if (tournament.pairingMode === 'team') {
    newUpcoming = generateTeamAmericanoSchedule(
      activeTeams,
      tournament.courts,
      remainingCount,
      Date.now(),
      lockedRounds
    );
  } else if (tournament.pairingMode === 'mixed') {
    newUpcoming = generateMixedAmericanoSchedule(
      activePlayers,
      tournament.courts,
      remainingCount,
      Date.now(),
      lockedRounds
    );
  } else {
    newUpcoming = generateAmericanoSchedule(
      activePlayers,
      tournament.courts,
      remainingCount,
      Date.now(),
      lockedRounds
    );
  }

  return [...lockedRounds, ...newUpcoming];
}

export function generateNextAmericanoRound(
  players: Player[],
  existingRounds: Round[],
  requestedCourts: number,
  pairingMode: PairingMode = 'individual',
  teams: Team[] = []
): Round {
  if (pairingMode === 'team') {
    return generateTeamAmericanoSchedule(teams, requestedCourts, 1, Date.now(), existingRounds)[0];
  }
  if (pairingMode === 'mixed') {
    return generateMixedAmericanoSchedule(players, requestedCourts, 1, Date.now(), existingRounds)[0];
  }
  return generateAmericanoSchedule(players, requestedCourts, 1, Date.now(), existingRounds)[0];
}

export function analyzeScheduleCoverage(
  rounds: Round[],
  players: Player[],
  pairingMode: PairingMode = 'individual',
  teams: Team[] = []
): ScheduleCoverage {
  const activePlayers = players.filter((p) => p.status !== 'withdrawn');

  if (pairingMode === 'team') {
    const activeTeams = teams.filter((t) => t.status !== 'withdrawn');
    const t = activeTeams.length;
    const totalPairs = (t * (t - 1)) / 2;
    const matchupCounts = new Map<string, number>();
    const matchCounts = new Map<string, number>(activeTeams.map((tm) => [tm.id, 0]));
    const sitCounts = new Map<string, number>(activeTeams.map((tm) => [tm.id, 0]));

    for (const round of rounds) {
      for (const tid of round.restingTeamIds ?? []) {
        if (sitCounts.has(tid)) sitCounts.set(tid, (sitCounts.get(tid) ?? 0) + 1);
      }
      for (const match of round.matches) {
        if (match.teamAId && matchCounts.has(match.teamAId)) {
          matchCounts.set(match.teamAId, (matchCounts.get(match.teamAId) ?? 0) + 1);
        }
        if (match.teamBId && matchCounts.has(match.teamBId)) {
          matchCounts.set(match.teamBId, (matchCounts.get(match.teamBId) ?? 0) + 1);
        }
        if (match.teamAId && match.teamBId) {
          const key = makePairKey(match.teamAId, match.teamBId);
          matchupCounts.set(key, (matchupCounts.get(key) ?? 0) + 1);
        }
      }
    }

    const covered = matchupCounts.size;
    const mVals = Array.from(matchCounts.values());
    const sVals = Array.from(sitCounts.values());

    return {
      totalPairs,
      coveredPartnerPairs: covered,
      coveragePercent: totalPairs > 0 ? Math.round((covered / totalPairs) * 100) : 100,
      maxPartnerRepeats: matchupCounts.size ? Math.max(...Array.from(matchupCounts.values())) : 0,
      minMatchesPerPlayer: mVals.length ? Math.min(...mVals) : 0,
      maxMatchesPerPlayer: mVals.length ? Math.max(...mVals) : 0,
      minSitOuts: sVals.length ? Math.min(...sVals) : 0,
      maxSitOuts: sVals.length ? Math.max(...sVals) : 0,
    };
  }

  if (pairingMode === 'mixed') {
    const men = activePlayers.filter((p) => p.gender !== 'F');
    const women = activePlayers.filter((p) => p.gender === 'F');
    const totalPairs = men.length * women.length;
    const mixedPartnerCounts = new Map<string, number>();
    const matchCounts = new Map<string, number>(activePlayers.map((p) => [p.id, 0]));
    const sitCounts = new Map<string, number>(activePlayers.map((p) => [p.id, 0]));

    const menSet = new Set(men.map((p) => p.id));
    const womenSet = new Set(women.map((p) => p.id));

    for (const round of rounds) {
      for (const pid of round.restingPlayerIds) {
        if (sitCounts.has(pid)) sitCounts.set(pid, (sitCounts.get(pid) ?? 0) + 1);
      }
      for (const match of round.matches) {
        [...match.teamA, ...match.teamB].forEach((pid) => {
          if (matchCounts.has(pid)) matchCounts.set(pid, (matchCounts.get(pid) ?? 0) + 1);
        });
        for (const [p1, p2] of [match.teamA, match.teamB]) {
          if ((menSet.has(p1) && womenSet.has(p2)) || (womenSet.has(p1) && menSet.has(p2))) {
            const pk = makePairKey(p1, p2);
            mixedPartnerCounts.set(pk, (mixedPartnerCounts.get(pk) ?? 0) + 1);
          }
        }
      }
    }

    const covered = mixedPartnerCounts.size;
    const mVals = Array.from(matchCounts.values());
    const sVals = Array.from(sitCounts.values());

    return {
      totalPairs,
      coveredPartnerPairs: covered,
      coveragePercent: totalPairs > 0 ? Math.round((covered / totalPairs) * 100) : 100,
      maxPartnerRepeats: mixedPartnerCounts.size
        ? Math.max(...Array.from(mixedPartnerCounts.values()))
        : 0,
      minMatchesPerPlayer: mVals.length ? Math.min(...mVals) : 0,
      maxMatchesPerPlayer: mVals.length ? Math.max(...mVals) : 0,
      minSitOuts: sVals.length ? Math.min(...sVals) : 0,
      maxSitOuts: sVals.length ? Math.max(...sVals) : 0,
    };
  }

  const n = activePlayers.length;
  const totalPairs = (n * (n - 1)) / 2;
  const partnerCounts = new Map<string, number>();
  const matchCounts = new Map<string, number>(activePlayers.map((p) => [p.id, 0]));
  const sitCounts = new Map<string, number>(activePlayers.map((p) => [p.id, 0]));

  for (const round of rounds) {
    for (const pid of round.restingPlayerIds) {
      if (sitCounts.has(pid)) sitCounts.set(pid, (sitCounts.get(pid) ?? 0) + 1);
    }
    for (const match of round.matches) {
      const [a1, a2] = match.teamA;
      const [b1, b2] = match.teamB;
      [a1, a2, b1, b2].forEach((pid) => {
        if (matchCounts.has(pid)) matchCounts.set(pid, (matchCounts.get(pid) ?? 0) + 1);
      });
      const pkA = makePairKey(a1, a2);
      const pkB = makePairKey(b1, b2);
      partnerCounts.set(pkA, (partnerCounts.get(pkA) ?? 0) + 1);
      partnerCounts.set(pkB, (partnerCounts.get(pkB) ?? 0) + 1);
    }
  }

  const coveredPartnerPairs = partnerCounts.size;
  const maxPartnerRepeats =
    partnerCounts.size > 0 ? Math.max(...Array.from(partnerCounts.values())) : 0;
  const mVals = Array.from(matchCounts.values());
  const sVals = Array.from(sitCounts.values());

  return {
    totalPairs,
    coveredPartnerPairs,
    coveragePercent: totalPairs > 0 ? Math.round((coveredPartnerPairs / totalPairs) * 100) : 100,
    maxPartnerRepeats,
    minMatchesPerPlayer: mVals.length ? Math.min(...mVals) : 0,
    maxMatchesPerPlayer: mVals.length ? Math.max(...mVals) : 0,
    minSitOuts: sVals.length ? Math.min(...sVals) : 0,
    maxSitOuts: sVals.length ? Math.max(...sVals) : 0,
  };
}
