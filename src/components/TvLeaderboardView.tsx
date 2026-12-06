import React, { useEffect, useMemo, useState } from 'react';
import { Check, Coffee, Copy, Maximize2, Minimize2, Tv, X } from 'lucide-react';
import { SPORT_PRESETS } from '../data/sports';
import { StandingRow, Tournament } from '../types/tournament';
import { buildShareUrl } from '../services/api';
import { GenderTag } from './GenderTag';
import { SportIcon } from './SportIcon';

interface TvLeaderboardViewProps {
  tournament: Tournament;
  standings: StandingRow[];
  onExitTvMode?: () => void;
  isStandalone?: boolean;
}

export const TvLeaderboardView: React.FC<TvLeaderboardViewProps> = ({
  tournament,
  standings,
  onExitTvMode,
  isStandalone = false,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);

  const playerObjMap = useMemo(
    () => new Map(tournament.players.map((p) => [p.id, p])),
    [tournament.players]
  );
  const teamMap = useMemo(
    () => new Map((tournament.teams ?? []).map((t) => [t.id, t.name])),
    [tournament.teams]
  );

  const displayRound = useMemo(() => {
    const pending = tournament.rounds.find((r) =>
      r.matches.some((m) => m.scoreA === null || m.scoreB === null)
    );
    return pending ?? tournament.rounds[tournament.rounds.length - 1];
  }, [tournament.rounds]);

  const tvRestingEntityIds = useMemo(() => {
    if (!displayRound) return new Set<string>();
    if (
      tournament.pairingMode === 'team' &&
      (displayRound.restingTeamIds?.length ?? 0) > 0
    ) {
      return new Set(displayRound.restingTeamIds);
    }
    return new Set(displayRound.restingPlayerIds);
  }, [displayRound, tournament.pairingMode]);

  const PAGE_SIZE = 12;
  const totalPages = Math.max(1, Math.ceil(standings.length / PAGE_SIZE));

  useEffect(() => {
    if (totalPages <= 1) {
      setPageIndex(0);
      return;
    }
    const timer = setInterval(() => {
      setPageIndex((prev) => (prev + 1) % totalPages);
    }, 9000);
    return () => clearInterval(timer);
  }, [totalPages]);

  const visibleStandings = standings.slice(
    pageIndex * PAGE_SIZE,
    (pageIndex + 1) * PAGE_SIZE
  );

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen blocked in iframe/sandbox
    }
  };

  const handleCopyTvLink = async () => {
    try {
      await navigator.clipboard.writeText(buildShareUrl(tournament.id, { tv: true }));
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const modeLabel =
    tournament.pairingMode === 'team'
      ? 'Team'
      : tournament.pairingMode === 'mixed'
        ? 'Mixed'
        : 'Individual';

  const renderTvPlayer = (pid: string) => {
    const p = playerObjMap.get(pid);
    if (!p) return <span>Player</span>;
    return (
      <span className="inline-flex items-center gap-1.5">
        <GenderTag gender={p.gender} size="sm" />
        <span>{p.name}</span>
      </span>
    );
  };

  const getSideLabel = (ids: [string, string], teamId?: string) => {
    if (teamId && teamMap.has(teamId)) return <span>{teamMap.get(teamId)}</span>;
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
        {renderTvPlayer(ids[0])}
        <span className="text-white/50 font-normal">&amp;</span>
        {renderTvPlayer(ids[1])}
      </span>
    );
  };

  const totalMatches = tournament.rounds.reduce((s, r) => s + r.matches.length, 0);
  const scoredMatches = tournament.rounds.reduce(
    (s, r) => s + r.matches.filter((m) => m.scoreA !== null && m.scoreB !== null).length,
    0
  );

  return (
    <div className="min-h-screen bg-[#061224] text-white flex flex-col">
      {/* TV Top Header */}
      <header className="px-6 lg:px-10 py-5 border-b border-white/15 bg-[#0B1F3A] flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#164194] border border-white/20 flex items-center justify-center shrink-0">
            <Tv className="w-5 h-5 text-[#F5B700]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-white/75">
              <span className="inline-flex items-center gap-1.5 text-[#F5B700] font-semibold">
                <SportIcon sport={tournament.sport} className="w-3.5 h-3.5" />
                {SPORT_PRESETS[tournament.sport].label}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {modeLabel} {tournament.format === 'americano' ? 'Americano' : 'Mexicano'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {scoredMatches}/{totalMatches} matches scored
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white mt-0.5">
              {tournament.name}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyTvLink}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#164194] hover:bg-[#1D4ED8] border border-white/20 text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-4 h-4 text-[#F5B700]" />
                Copied TV URL
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy TV Link
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#164194] hover:bg-[#1D4ED8] border border-white/20 text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4" />
                Exit Fullscreen
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4" />
                Fullscreen
              </>
            )}
          </button>

          {!isStandalone && onExitTvMode && (
            <button
              type="button"
              onClick={onExitTvMode}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-white hover:bg-[#E9EEF5] text-sm font-semibold text-[#0B1F3A] inline-flex items-center gap-2 cursor-pointer"
            >
              <X className="w-4 h-4" />
              Organizer View
            </button>
          )}
        </div>
      </header>

      {/* Main TV Split Grid */}
      <main className="flex-1 p-6 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start max-w-[1600px] w-full mx-auto">
        {/* Left: Oversized Live Leaderboard */}
        <section className="lg:col-span-7 bg-[#0B1F3A] border border-white/15 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/15 flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white tracking-tight">
              Live Leaderboard
            </h2>
            {totalPages > 1 && (
              <span className="font-mono text-xs text-white/75 tabular-nums">
                Page {pageIndex + 1} / {totalPages}
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/15 bg-[#061224]/50 text-xs uppercase tracking-wider text-white/70">
                  <th className="py-3.5 pl-6 pr-3 text-left font-semibold whitespace-nowrap">#</th>
                  <th className="py-3.5 px-3 text-left font-semibold whitespace-nowrap">
                    {tournament.pairingMode === 'team' ? 'Team' : 'Player'}
                  </th>
                  <th className="py-3.5 px-3 text-right font-semibold whitespace-nowrap">Matches Played</th>
                  <th className="py-3.5 px-3 text-right font-semibold whitespace-nowrap">W-L</th>
                  <th className="py-3.5 px-3 text-right font-semibold whitespace-nowrap">+/-</th>
                  <th className="py-3.5 pl-3 pr-6 text-right font-semibold whitespace-nowrap">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {visibleStandings.map((row) => {
                  const isTop1 = row.rank === 1;
                  const diffStr = row.pointDiff > 0 ? `+${row.pointDiff}` : `${row.pointDiff}`;
                  return (
                    <tr
                      key={row.playerId}
                      className={isTop1 ? 'bg-[#164194]/45' : ''}
                    >
                      <td
                        className={`py-4 pl-6 pr-3 font-mono text-xl font-bold tabular-nums ${
                          isTop1 ? 'text-[#F5B700]' : 'text-white/70'
                        }`}
                      >
                        {row.rank}
                      </td>
                      <td className="py-4 px-3">
                        <span className="text-lg sm:text-xl font-semibold text-white inline-flex items-center gap-2">
                          <GenderTag gender={row.gender} size="md" />
                          <span>{row.playerName}</span>
                        </span>
                        {tvRestingEntityIds.has(row.playerId) && (
                          <span className="ml-2 text-xs font-semibold text-white/70">
                            · Resting
                          </span>
                        )}
                        {row.status === 'withdrawn' && (
                          <span className="ml-2 text-xs text-white/60">(Withdrawn)</span>
                        )}
                      </td>
                      <td className="py-4 px-3 text-right font-mono text-base text-white/80 tabular-nums">
                        {row.matchesPlayed}
                      </td>
                      <td className="py-4 px-3 text-right font-mono text-base text-white/80 tabular-nums">
                        {row.wins}-{row.losses}
                      </td>
                      <td
                        className={`py-4 px-3 text-right font-mono text-base font-semibold tabular-nums ${
                          row.pointDiff > 0
                            ? 'text-[#F5B700]'
                            : row.pointDiff < 0
                              ? 'text-[#FB7185]'
                              : 'text-white/60'
                        }`}
                      >
                        {diffStr}
                      </td>
                      <td className="py-4 pl-3 pr-6 text-right font-mono text-2xl font-bold text-white tabular-nums">
                        {row.pointsFor}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right: Current Round Courts */}
        <section className="lg:col-span-5 space-y-4">
          {displayRound && (
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-white">
                  Round {displayRound.roundNumber} On Court
                </h2>
                <span className="font-mono text-xs text-white/75 tabular-nums">
                  {tournament.pointsPerMatch} pts/match
                </span>
              </div>

              <div className="space-y-4">
                {displayRound.matches.map((match) => {
                  const scored = match.scoreA !== null && match.scoreB !== null;
                  const aWon = scored && (match.scoreA ?? 0) > (match.scoreB ?? 0);
                  const bWon = scored && (match.scoreB ?? 0) > (match.scoreA ?? 0);

                  return (
                    <div
                      key={match.id}
                      className="bg-[#0B1F3A] border border-white/15 rounded-2xl p-5"
                    >
                      <div className="flex items-center justify-between text-xs font-medium text-white/70 mb-3">
                        <span className="font-display font-bold text-base text-[#F5B700]">
                          Court {match.courtNumber}
                        </span>
                        <span>{scored ? 'Final' : 'In Progress'}</span>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-4">
                          <span
                            className={`text-lg font-semibold ${
                              aWon ? 'text-white' : 'text-white/85'
                            }`}
                          >
                            {getSideLabel(match.teamA, match.teamAId)}
                          </span>
                          <span className="font-mono text-3xl font-bold text-white tabular-nums min-w-[44px] text-right">
                            {match.scoreA ?? '—'}
                          </span>
                        </div>

                        <div className="border-t border-white/15" />

                        <div className="flex items-center justify-between gap-4">
                          <span
                            className={`text-lg font-semibold ${
                              bWon ? 'text-white' : 'text-white/85'
                            }`}
                          >
                            {getSideLabel(match.teamB, match.teamBId)}
                          </span>
                          <span className="font-mono text-3xl font-bold text-white tabular-nums min-w-[44px] text-right">
                            {match.scoreB ?? '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {displayRound.restingPlayerIds.length > 0 && (
                <div className="bg-[#0B1F3A] border border-white/15 rounded-2xl p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-display font-bold text-base text-[#F5B700] inline-flex items-center gap-2">
                      <Coffee className="w-4 h-4" />
                      Resting · Round {displayRound.roundNumber}
                    </span>
                    <span className="font-mono text-xs text-white/70 tabular-nums">
                      {displayRound.restingPlayerIds.length}{' '}
                      {displayRound.restingPlayerIds.length === 1 ? 'player' : 'players'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {displayRound.restingPlayerIds.map((id) => {
                      const p = playerObjMap.get(id);
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#061224] border border-white/15 text-base font-semibold text-white"
                        >
                          <GenderTag gender={p?.gender} size="sm" />
                          <span>{p?.name ?? 'Player'}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
};
