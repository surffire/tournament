import React, { useMemo } from 'react';
import { SPORT_PRESETS } from '../data/sports';
import { StandingRow, Tournament } from '../types/tournament';
import { Alert } from './Alert';
import { GenderTag } from './GenderTag';
import { SportIcon } from './SportIcon';

interface PlayerLiveViewProps {
  tournament: Tournament;
  standings: StandingRow[];
  playerId: string;
  onBackToOrganizer?: () => void;
}

export const PlayerLiveView: React.FC<PlayerLiveViewProps> = ({
  tournament,
  standings,
  playerId,
  onBackToOrganizer,
}) => {
  const player = tournament.players.find((p) => p.id === playerId);
  const playerMap = useMemo(
    () => new Map(tournament.players.map((p) => [p.id, p.name])),
    [tournament.players]
  );

  const standingRow = useMemo(() => {
    if (tournament.pairingMode === 'team' && player?.teamId) {
      return standings.find((s) => s.playerId === player.teamId);
    }
    return standings.find((s) => s.playerId === playerId);
  }, [standings, tournament.pairingMode, player, playerId]);

  const schedule = useMemo(() => {
    return tournament.rounds.map((round) => {
      const match = round.matches.find(
        (m) => m.teamA.includes(playerId) || m.teamB.includes(playerId)
      );
      if (!match) {
        return {
          roundNumber: round.roundNumber,
          resting: true as const,
        };
      }
      const inA = match.teamA.includes(playerId);
      const partnerId = (inA ? match.teamA : match.teamB).find((id) => id !== playerId) ?? '';
      const oppIds = inA ? match.teamB : match.teamA;
      const myScore = inA ? match.scoreA : match.scoreB;
      const oppScore = inA ? match.scoreB : match.scoreA;

      return {
        roundNumber: round.roundNumber,
        resting: false as const,
        courtNumber: match.courtNumber,
        partnerName: playerMap.get(partnerId) ?? 'Partner',
        opponents: [
          playerMap.get(oppIds[0]) ?? 'Opponent',
          playerMap.get(oppIds[1]) ?? 'Opponent',
        ] as [string, string],
        myScore,
        oppScore,
      };
    });
  }, [tournament.rounds, playerId, playerMap]);

  const nextMatch = schedule.find((item) => !item.resting && item.myScore === null);

  if (!player) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
        <div className="bg-white border border-[#DCE2EC] rounded-xl p-6 max-w-md w-full space-y-4">
          <Alert variant="danger" title="Player link not found">
            This player may have been removed from {tournament.name}.
          </Alert>
          {onBackToOrganizer && (
            <button
              type="button"
              onClick={onBackToOrganizer}
              className="w-full px-4 py-2.5 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-white text-sm font-semibold cursor-pointer"
            >
              Return to Tournament
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A] pb-12">
      <header className="bg-white border-b border-[#DCE2EC] sticky top-0 z-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <span className="font-display text-xl font-extrabold tracking-wide uppercase text-[#0B1F3A] whitespace-nowrap">
            Court Grid
          </span>
          <span className="text-xs text-[#475569] truncate inline-flex items-center gap-1.5">
            <SportIcon sport={tournament.sport} className="w-3.5 h-3.5 text-[#164194] shrink-0" />
            <span className="truncate">
              {tournament.name} · {SPORT_PRESETS[tournament.sport].label}
            </span>
          </span>
          {onBackToOrganizer && (
            <button
              type="button"
              onClick={onBackToOrganizer}
              className="text-xs font-semibold text-[#164194] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Organizer View
            </button>
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Player Summary Card */}
        <section className="bg-[#0B1F3A] text-white rounded-2xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs text-white/75 font-medium">
                Live Player Portal {player.status === 'withdrawn' ? '· Withdrawn' : ''}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold mt-1 text-white flex items-center gap-2.5">
                <GenderTag gender={player.gender} size="md" />
                <span>{player.name}</span>
              </h1>
            </div>
            {standingRow && (
              <div className="text-right">
                <div className="text-xs text-white/75">Current Rank</div>
                <div className="font-mono text-3xl font-bold text-[#F5B700] tabular-nums">
                  #{standingRow.rank}
                </div>
              </div>
            )}
          </div>

          {standingRow && (
            <div className="grid grid-cols-3 gap-4 mt-5 pt-4 border-t border-white/15">
              <div>
                <div className="text-xs text-white/75">Points</div>
                <div className="font-mono text-xl font-bold text-white tabular-nums">
                  {standingRow.pointsFor}
                </div>
              </div>
              <div>
                <div className="text-xs text-white/75">Record</div>
                <div className="font-mono text-xl font-bold text-white tabular-nums">
                  {standingRow.wins}-{standingRow.draws}-{standingRow.losses}
                </div>
              </div>
              <div>
                <div className="text-xs text-white/75">Diff</div>
                <div className="font-mono text-xl font-bold text-white tabular-nums">
                  {standingRow.pointDiff >= 0
                    ? `+${standingRow.pointDiff}`
                    : standingRow.pointDiff}
                </div>
              </div>
            </div>
          )}
        </section>

        {player.status === 'withdrawn' && (
          <Alert variant="warning" title="Withdrawn:">
            You are currently marked as withdrawn for upcoming rounds.
          </Alert>
        )}

        {tournament.status === 'completed' && (
          <Alert variant="success" title="Tournament Complete!">
            Final standings are locked in.
          </Alert>
        )}

        {/* Next / Current Match Spotlight */}
        {nextMatch && !nextMatch.resting && (
          <section className="bg-white border border-[#164194] rounded-xl p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#164194] mb-2">
              <span>UP NEXT · ROUND {nextMatch.roundNumber}</span>
              <span className="font-mono">COURT {nextMatch.courtNumber}</span>
            </div>
            <div className="text-base sm:text-lg font-bold text-[#0F172A]">
              You &amp; {nextMatch.partnerName}
            </div>
            <div className="text-sm text-[#475569] mt-0.5">
              vs {nextMatch.opponents[0]} &amp; {nextMatch.opponents[1]}
            </div>
          </section>
        )}

        {/* Personal Match Schedule */}
        <section className="bg-white border border-[#DCE2EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E9EEF5]">
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
              Your Schedule
            </h2>
          </div>
          <div className="divide-y divide-[#E9EEF5]">
            {schedule.map((item) => (
              <div
                key={item.roundNumber}
                className="px-5 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs text-[#475569] font-mono">
                    Round {item.roundNumber}{' '}
                    {!item.resting ? `· Court ${item.courtNumber}` : ''}
                  </div>
                  {item.resting ? (
                    <div className="text-sm font-medium text-[#475569] mt-0.5">
                      Resting this round
                    </div>
                  ) : (
                    <>
                      <div className="text-sm font-semibold text-[#0F172A] truncate mt-0.5">
                        Partner: {item.partnerName}
                      </div>
                      <div className="text-xs text-[#475569] truncate">
                        vs {item.opponents[0]} &amp; {item.opponents[1]}
                      </div>
                    </>
                  )}
                </div>

                {!item.resting && (
                  <div
                    className={`font-mono text-base font-bold tabular-nums shrink-0 ${
                      item.myScore === null
                        ? 'text-[#64748B]'
                        : (item.myScore ?? 0) > (item.oppScore ?? 0)
                          ? 'text-[#164194]'
                          : 'text-[#475569]'
                    }`}
                  >
                    {item.myScore !== null && item.oppScore !== null
                      ? `${item.myScore} - ${item.oppScore}`
                      : 'Pending'}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Live Standings */}
        <section className="bg-white border border-[#DCE2EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E9EEF5]">
            <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
              Live Standings
            </h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#0B1F3A] text-xs text-white">
                <th className="py-2.5 pl-5 pr-2 text-left font-semibold">#</th>
                <th className="py-2.5 px-2 text-left font-semibold">
                  {tournament.pairingMode === 'team' ? 'Team' : 'Player'}
                </th>
                <th className="py-2.5 px-2 text-right font-semibold">W-L</th>
                <th className="py-2.5 px-2 text-right font-semibold">+/-</th>
                <th className="py-2.5 pl-2 pr-5 text-right font-semibold">PTS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EEF5]">
              {standings.map((row) => {
                const isMe =
                  row.playerId === playerId ||
                  (player.teamId && row.playerId === player.teamId);
                return (
                  <tr key={row.playerId} className={isMe ? 'bg-[#164194]/8' : ''}>
                    <td className="py-2.5 pl-5 pr-2 font-mono text-xs font-bold text-[#164194] tabular-nums">
                      {row.rank}
                    </td>
                    <td className="py-2.5 px-2 font-semibold text-[#0F172A]">
                      <span className="inline-flex items-center gap-1.5">
                        <GenderTag gender={row.gender} size="sm" />
                        <span>{row.playerName}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-xs text-[#475569] tabular-nums">
                      {row.wins}-{row.losses}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-xs text-[#475569] tabular-nums">
                      {row.pointDiff >= 0 ? `+${row.pointDiff}` : row.pointDiff}
                    </td>
                    <td className="py-2.5 pl-2 pr-5 text-right font-mono font-bold text-[#0B1F3A] tabular-nums">
                      {row.pointsFor}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
};
