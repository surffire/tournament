import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Check } from 'lucide-react';
import { SPORT_PRESETS } from '../data/sports';
import { formatTournamentSummaryText } from '../engine/standings';
import { StandingRow, Tournament } from '../types/tournament';
import { Alert } from './Alert';
import { GenderTag } from './GenderTag';
import { SportIcon } from './SportIcon';

interface StandingsViewProps {
  tournament: Tournament;
  standings: StandingRow[];
}

export const StandingsView: React.FC<StandingsViewProps> = ({
  tournament,
  standings,
}) => {
  const [sortByAvg, setSortByAvg] = useState<boolean>(false);
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const playerMap = useMemo(
    () => new Map(tournament.players.map((p) => [p.id, p.name])),
    [tournament.players]
  );

  const displayedRows = useMemo(() => {
    if (!sortByAvg) return standings;
    const copy = [...standings].sort((a, b) => {
      if (b.avgPoints !== a.avgPoints) return b.avgPoints - a.avgPoints;
      if (b.pointDiff !== a.pointDiff) return b.pointDiff - a.pointDiff;
      return b.pointsFor - a.pointsFor;
    });
    return copy.map((row, idx) => ({ ...row, rank: idx + 1 }));
  }, [standings, sortByAvg]);

  const getPlayerMatches = (playerId: string) => {
    const list: (
      | {
          kind: 'match';
          roundNumber: number;
          courtNumber: number;
          partnerName: string;
          opponentNames: [string, string];
          teamScore: number | null;
          oppScore: number | null;
        }
      | {
          kind: 'rest';
          roundNumber: number;
        }
    )[] = [];

    for (const round of tournament.rounds) {
      let playedRound = false;
      for (const m of round.matches) {
        const inA = m.teamA.includes(playerId) || m.teamAId === playerId;
        const inB = m.teamB.includes(playerId) || m.teamBId === playerId;
        if (!inA && !inB) continue;

        playedRound = true;
        const mySideIds = inA ? m.teamA : m.teamB;
        const isTeamEntry = m.teamAId === playerId || m.teamBId === playerId;
        const partnerId = isTeamEntry
          ? ''
          : mySideIds.find((id) => id !== playerId) ?? '';
        const oppIds = inA ? m.teamB : m.teamA;

        list.push({
          kind: 'match',
          roundNumber: round.roundNumber,
          courtNumber: m.courtNumber,
          partnerName: isTeamEntry
            ? `${playerMap.get(mySideIds[0]) ?? 'P1'} & ${playerMap.get(mySideIds[1]) ?? 'P2'}`
            : playerMap.get(partnerId) ?? 'Partner',
          opponentNames: [
            playerMap.get(oppIds[0]) ?? 'Player',
            playerMap.get(oppIds[1]) ?? 'Player',
          ],
          teamScore: inA ? m.scoreA : m.scoreB,
          oppScore: inA ? m.scoreB : m.scoreA,
        });
      }

      if (
        !playedRound &&
        (round.restingPlayerIds.includes(playerId) ||
          (round.restingTeamIds ?? []).includes(playerId))
      ) {
        list.push({
          kind: 'rest',
          roundNumber: round.roundNumber,
        });
      }
    }
    return list;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        formatTournamentSummaryText(tournament, displayedRows)
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#164194] mb-1 inline-flex items-center gap-1.5">
            <SportIcon sport={tournament.sport} className="w-3.5 h-3.5" />
            <span>
              {SPORT_PRESETS[tournament.sport].label} ·{' '}
              {tournament.format === 'americano' ? 'Americano' : 'Mexicano'}
            </span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] tracking-tight">
            Results
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#E9EEF5] rounded-lg">
            <button
              type="button"
              onClick={() => setSortByAvg(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                !sortByAvg
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#475569] hover:text-[#0B1F3A]'
              }`}
            >
              Total Points
            </button>
            <button
              type="button"
              onClick={() => setSortByAvg(true)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                sortByAvg
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#475569] hover:text-[#0B1F3A]'
              }`}
            >
              Avg / Match
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#DCE2EC] bg-white hover:bg-[#E9EEF5]/60 text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#164194]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#164194]" />
                Copy Table
              </>
            )}
          </button>
        </div>
      </div>

      {copied && (
        <Alert variant="success" compact onClose={() => setCopied(false)}>
          Standings summary copied to clipboard.
        </Alert>
      )}

      <div className="bg-white border border-[#DCE2EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#0B1F3A] text-xs text-white">
                <th className="py-3 pl-5 pr-3 text-left font-semibold whitespace-nowrap">Rank</th>
                <th className="py-3 px-3 text-left font-semibold whitespace-nowrap">
                  {tournament.pairingMode === 'team' ? 'Team' : 'Player'}
                </th>
                <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">Matches Played</th>
                <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">W</th>
                <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">D</th>
                <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">L</th>
                <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">Points For</th>
                <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">Points Against</th>
                <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">+/-</th>
                <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">Avg</th>
                <th className="py-3 px-3 text-right font-semibold whitespace-nowrap">Rest</th>
                <th className="py-3 pl-3 pr-5 text-right font-semibold whitespace-nowrap">PTS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EEF5]">
              {displayedRows.map((row) => {
                const isExpanded = expandedPlayerId === row.playerId;
                const diffStr = row.pointDiff > 0 ? `+${row.pointDiff}` : `${row.pointDiff}`;
                const playerMatches = isExpanded ? getPlayerMatches(row.playerId) : [];

                return (
                  <React.Fragment key={row.playerId}>
                    <tr
                      onClick={() =>
                        setExpandedPlayerId(isExpanded ? null : row.playerId)
                      }
                      className="hover:bg-[#F4F6F9] cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3 font-mono font-bold text-[#164194] tabular-nums">
                        {row.rank}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-[#0F172A]">
                        <div className="inline-flex items-center gap-2">
                          <GenderTag gender={row.gender} size="sm" />
                          <span>{row.playerName}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#64748B]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#475569] tabular-nums">
                        {row.matchesPlayed}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#475569] tabular-nums">
                        {row.wins}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#475569] tabular-nums">
                        {row.draws}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#475569] tabular-nums">
                        {row.losses}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#475569] tabular-nums">
                        {row.pointsFor}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#475569] tabular-nums">
                        {row.pointsAgainst}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono font-semibold tabular-nums ${
                          row.pointDiff > 0
                            ? 'text-[#164194]'
                            : row.pointDiff < 0
                              ? 'text-[#DC3545]'
                              : 'text-[#475569]'
                        }`}
                      >
                        {diffStr}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#475569] tabular-nums">
                        {row.avgPoints.toFixed(1)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#64748B] tabular-nums">
                        {row.sitOuts}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right font-mono text-base font-bold text-[#0B1F3A] tabular-nums">
                        {row.pointsFor}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-[#F4F6F9]">
                        <td colSpan={12} className="px-5 py-4">
                          <div className="text-xs font-semibold text-[#475569] mb-2.5">
                            Match Log for {row.playerName}
                          </div>
                          {playerMatches.length === 0 ? (
                            <div className="text-xs text-[#475569]">
                              No matches scheduled yet.
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {playerMatches.map((pm) => {
                                if (pm.kind === 'rest') {
                                  return (
                                    <div
                                      key={`rest-${pm.roundNumber}`}
                                      className="bg-white border border-dashed border-[#CBD5E1] rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <div className="text-[#475569]">
                                          R{pm.roundNumber} · Bye
                                        </div>
                                        <div className="font-semibold text-[#64748B] mt-0.5">
                                          Resting this round
                                        </div>
                                      </div>
                                      <div className="font-mono font-semibold text-xs text-[#64748B] shrink-0">
                                        REST
                                      </div>
                                    </div>
                                  );
                                }
                                const scored =
                                  pm.teamScore !== null && pm.oppScore !== null;
                                const won =
                                  scored && (pm.teamScore ?? 0) > (pm.oppScore ?? 0);
                                return (
                                  <div
                                    key={`${pm.roundNumber}-${pm.courtNumber}`}
                                    className="bg-white border border-[#DCE2EC] rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-[#475569]">
                                        R{pm.roundNumber} · Court {pm.courtNumber}
                                      </div>
                                      <div className="font-semibold text-[#0F172A] truncate mt-0.5">
                                        w/ {pm.partnerName}
                                      </div>
                                      <div className="text-[#475569] truncate">
                                        vs {pm.opponentNames[0]} &amp; {pm.opponentNames[1]}
                                      </div>
                                    </div>
                                    <div
                                      className={`font-mono font-bold text-sm tabular-nums shrink-0 ${
                                        !scored
                                          ? 'text-[#64748B]'
                                          : won
                                            ? 'text-[#164194]'
                                            : 'text-[#475569]'
                                      }`}
                                    >
                                      {scored ? `${pm.teamScore}-${pm.oppScore}` : '—'}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Alert variant="light" compact>
        Click any player row to inspect their partners, opponents, and round-by-round scores. Tiebreakers: Total Points, Point Differential (+/-), Wins, Average Points per Match.
      </Alert>
    </div>
  );
};
