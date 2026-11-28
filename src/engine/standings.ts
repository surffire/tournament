import { Match, PartnerStat, StandingRow, Tournament } from '../types/tournament';

export function computeStandings(tournament: Tournament): StandingRow[] {
  if (tournament.pairingMode === 'team' && tournament.teams && tournament.teams.length > 0) {
    const teamStats = new Map<
      string,
      {
        playerId: string;
        playerName: string;
        teamId: string;
        status: 'active' | 'withdrawn';
        matchesPlayed: number;
        wins: number;
        draws: number;
        losses: number;
        pointsFor: number;
        pointsAgainst: number;
        sitOuts: number;
      }
    >();

    for (const t of tournament.teams) {
      teamStats.set(t.id, {
        playerId: t.id,
        playerName: t.name,
        teamId: t.id,
        status: t.status ?? 'active',
        matchesPlayed: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        sitOuts: 0,
      });
    }

    for (const round of tournament.rounds) {
      for (const tid of round.restingTeamIds ?? []) {
        const row = teamStats.get(tid);
        if (row) row.sitOuts += 1;
      }

      for (const match of round.matches) {
        if (match.scoreA === null || match.scoreB === null) continue;
        const sA = match.scoreA;
        const sB = match.scoreB;

        if (match.teamAId) {
          const rowA = teamStats.get(match.teamAId);
          if (rowA) {
            rowA.matchesPlayed += 1;
            rowA.pointsFor += sA;
            rowA.pointsAgainst += sB;
            if (sA > sB) rowA.wins += 1;
            else if (sA < sB) rowA.losses += 1;
            else rowA.draws += 1;
          }
        }

        if (match.teamBId) {
          const rowB = teamStats.get(match.teamBId);
          if (rowB) {
            rowB.matchesPlayed += 1;
            rowB.pointsFor += sB;
            rowB.pointsAgainst += sA;
            if (sB > sA) rowB.wins += 1;
            else if (sB < sA) rowB.losses += 1;
            else rowB.draws += 1;
          }
        }
      }
    }

    const rows: StandingRow[] = Array.from(teamStats.values()).map((r) => ({
      rank: 0,
      playerId: r.playerId,
      playerName: r.playerName,
      teamId: r.teamId,
      status: r.status,
      matchesPlayed: r.matchesPlayed,
      wins: r.wins,
      draws: r.draws,
      losses: r.losses,
      pointsFor: r.pointsFor,
      pointsAgainst: r.pointsAgainst,
      pointDiff: r.pointsFor - r.pointsAgainst,
      avgPoints: r.matchesPlayed > 0 ? r.pointsFor / r.matchesPlayed : 0,
      sitOuts: r.sitOuts,
    }));

    return sortAndRankRows(rows);
  }

  const stats = new Map<
    string,
    {
      playerId: string;
      playerName: string;
      gender?: 'M' | 'F';
      status: 'active' | 'withdrawn';
      matchesPlayed: number;
      wins: number;
      draws: number;
      losses: number;
      pointsFor: number;
      pointsAgainst: number;
      sitOuts: number;
    }
  >();

  for (const p of tournament.players) {
    stats.set(p.id, {
      playerId: p.id,
      playerName: p.name,
      gender: p.gender,
      status: p.status ?? 'active',
      matchesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      sitOuts: 0,
    });
  }

  for (const round of tournament.rounds) {
    for (const pid of round.restingPlayerIds) {
      const row = stats.get(pid);
      if (row) row.sitOuts += 1;
    }

    for (const match of round.matches) {
      if (match.scoreA === null || match.scoreB === null) continue;
      const sA = match.scoreA;
      const sB = match.scoreB;

      const outcomeA = sA > sB ? 'win' : sA < sB ? 'loss' : 'draw';
      const outcomeB = sB > sA ? 'win' : sB < sA ? 'loss' : 'draw';

      for (const pid of match.teamA) {
        const row = stats.get(pid);
        if (!row) continue;
        row.matchesPlayed += 1;
        row.pointsFor += sA;
        row.pointsAgainst += sB;
        if (outcomeA === 'win') row.wins += 1;
        else if (outcomeA === 'loss') row.losses += 1;
        else row.draws += 1;
      }

      for (const pid of match.teamB) {
        const row = stats.get(pid);
        if (!row) continue;
        row.matchesPlayed += 1;
        row.pointsFor += sB;
        row.pointsAgainst += sA;
        if (outcomeB === 'win') row.wins += 1;
        else if (outcomeB === 'loss') row.losses += 1;
        else row.draws += 1;
      }
    }
  }

  const rows: StandingRow[] = Array.from(stats.values()).map((r) => ({
    rank: 0,
    playerId: r.playerId,
    playerName: r.playerName,
    gender: r.gender,
    status: r.status,
    matchesPlayed: r.matchesPlayed,
    wins: r.wins,
    draws: r.draws,
    losses: r.losses,
    pointsFor: r.pointsFor,
    pointsAgainst: r.pointsAgainst,
    pointDiff: r.pointsFor - r.pointsAgainst,
    avgPoints: r.matchesPlayed > 0 ? r.pointsFor / r.matchesPlayed : 0,
    sitOuts: r.sitOuts,
  }));

  return sortAndRankRows(rows);
}

function sortAndRankRows(rows: StandingRow[]): StandingRow[] {
  rows.sort((a, b) => {
    if (b.pointsFor !== a.pointsFor) return b.pointsFor - a.pointsFor;
    if (b.pointDiff !== a.pointDiff) return b.pointDiff - a.pointDiff;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.avgPoints !== a.avgPoints) return b.avgPoints - a.avgPoints;
    return a.playerName.localeCompare(b.playerName);
  });

  rows.forEach((row, index) => {
    if (index === 0) {
      row.rank = 1;
    } else {
      const prev = rows[index - 1];
      const tied =
        prev.pointsFor === row.pointsFor &&
        prev.pointDiff === row.pointDiff &&
        prev.wins === row.wins;
      row.rank = tied ? prev.rank : index + 1;
    }
  });

  return rows;
}

export function computePartnerMatrix(tournament: Tournament): Map<string, PartnerStat> {
  const map = new Map<string, PartnerStat>();

  const getOrCreate = (a: string, b: string): PartnerStat => {
    const [first, second] = a < b ? [a, b] : [b, a];
    const key = `${first}::${second}`;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        playerAId: first,
        playerBId: second,
        timesPartnered: 0,
        timesOpposed: 0,
        winsTogether: 0,
        pointsTogether: 0,
      };
      map.set(key, entry);
    }
    return entry;
  };

  for (const round of tournament.rounds) {
    for (const match of round.matches) {
      const [a1, a2] = match.teamA;
      const [b1, b2] = match.teamB;

      const statA = getOrCreate(a1, a2);
      statA.timesPartnered += 1;
      if (match.scoreA !== null && match.scoreB !== null) {
        statA.pointsTogether += match.scoreA;
        if (match.scoreA > match.scoreB) statA.winsTogether += 1;
      }

      const statB = getOrCreate(b1, b2);
      statB.timesPartnered += 1;
      if (match.scoreA !== null && match.scoreB !== null) {
        statB.pointsTogether += match.scoreB;
        if (match.scoreB > match.scoreA) statB.winsTogether += 1;
      }

      const oppPairs: [string, string][] = [
        [a1, b1],
        [a1, b2],
        [a2, b1],
        [a2, b2],
      ];
      for (const [x, y] of oppPairs) {
        getOrCreate(x, y).timesOpposed += 1;
      }
    }
  }

  return map;
}

export interface TournamentHighlights {
  bestDuo: { names: [string, string]; points: number; wins: number; matches: number } | null;
  closestMatch: { roundNumber: number; match: Match; margin: number } | null;
  highestWinMatch: { roundNumber: number; match: Match; margin: number } | null;
  totalMatchesScored: number;
  totalMatchesScheduled: number;
  totalPointsPlayed: number;
}

export function computeTournamentHighlights(tournament: Tournament): TournamentHighlights {
  const playerMap = new Map(tournament.players.map((p) => [p.id, p.name]));
  const duoMap = new Map<string, { ids: [string, string]; points: number; wins: number; matches: number }>();

  let closestMatch: TournamentHighlights['closestMatch'] = null;
  let highestWinMatch: TournamentHighlights['highestWinMatch'] = null;
  let totalMatchesScored = 0;
  let totalMatchesScheduled = 0;
  let totalPointsPlayed = 0;

  for (const round of tournament.rounds) {
    for (const match of round.matches) {
      totalMatchesScheduled += 1;
      if (match.scoreA === null || match.scoreB === null) continue;
      totalMatchesScored += 1;
      totalPointsPlayed += match.scoreA + match.scoreB;

      const margin = Math.abs(match.scoreA - match.scoreB);
      if (!closestMatch || margin < closestMatch.margin) {
        closestMatch = { roundNumber: round.roundNumber, match, margin };
      }
      if (!highestWinMatch || margin > highestWinMatch.margin) {
        highestWinMatch = { roundNumber: round.roundNumber, match, margin };
      }

      const recordDuo = (pair: [string, string], score: number, oppScore: number) => {
        const sorted: [string, string] = pair[0] < pair[1] ? [pair[0], pair[1]] : [pair[1], pair[0]];
        const key = `${sorted[0]}::${sorted[1]}`;
        const existing = duoMap.get(key) ?? { ids: sorted, points: 0, wins: 0, matches: 0 };
        existing.matches += 1;
        existing.points += score;
        if (score > oppScore) existing.wins += 1;
        duoMap.set(key, existing);
      };

      recordDuo(match.teamA, match.scoreA, match.scoreB);
      recordDuo(match.teamB, match.scoreB, match.scoreA);
    }
  }

  let bestDuo: TournamentHighlights['bestDuo'] = null;
  let bestDuoAvg = -1;
  for (const entry of duoMap.values()) {
    const avg = entry.points / entry.matches;
    if (avg > bestDuoAvg || (avg === bestDuoAvg && entry.wins > (bestDuo?.wins ?? 0))) {
      bestDuoAvg = avg;
      bestDuo = {
        names: [
          playerMap.get(entry.ids[0]) ?? 'Player',
          playerMap.get(entry.ids[1]) ?? 'Player',
        ],
        points: entry.points,
        wins: entry.wins,
        matches: entry.matches,
      };
    }
  }

  return {
    bestDuo,
    closestMatch,
    highestWinMatch,
    totalMatchesScored,
    totalMatchesScheduled,
    totalPointsPlayed,
  };
}

export function formatTournamentSummaryText(tournament: Tournament, standings: StandingRow[]): string {
  const sportLabel = tournament.sport.charAt(0).toUpperCase() + tournament.sport.slice(1);
  const modeLabel =
    tournament.pairingMode === 'team'
      ? 'Team'
      : tournament.pairingMode === 'mixed'
        ? 'Mixed'
        : 'Individual';
  const formatLabel = tournament.format === 'americano' ? 'Americano' : 'Mexicano';

  const lines: string[] = [
    `${tournament.name}`,
    `${sportLabel} · ${modeLabel} ${formatLabel} · ${tournament.courts} Courts · ${tournament.pointsPerMatch} pts`,
    ``,
    `Standings:`,
  ];

  standings.forEach((row) => {
    const diffStr = row.pointDiff >= 0 ? `+${row.pointDiff}` : `${row.pointDiff}`;
    const withdrawnTag = row.status === 'withdrawn' ? ' [Withdrawn]' : '';
    lines.push(
      `${row.rank}. ${row.playerName}${withdrawnTag} — ${row.pointsFor} pts (${row.wins}W-${row.draws}D-${row.losses}L, ${diffStr})`
    );
  });

  return lines.join('\n');
}
