import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Coffee,
  FileDown,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Square,
  Timer,
  Trophy,
  Tv,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  estimateTournamentDuration,
  formatCountdownSeconds,
  getRecommendedMatchDurationSeconds,
  getRecommendedMatchMinutes,
  SPORT_PRESETS,
} from '../data/sports';
import { useMatchTimers } from '../hooks/useMatchTimers';
import { Match, StandingRow, Tournament } from '../types/tournament';
import { Alert } from './Alert';
import { GenderTag } from './GenderTag';
import { ModalTab } from './RosterShareModal';
import { SportIcon } from './SportIcon';

interface MatchesViewProps {
  tournament: Tournament;
  standings: StandingRow[];
  activeRoundIndex: number;
  onSelectRound: (index: number) => void;
  onUpdateScore: (
    roundNumber: number,
    matchId: string,
    scoreA: number | null,
    scoreB: number | null
  ) => void;
  onGenerateNextMexicanoRound: () => void;
  onAddAmericanoExtraRound: () => void;
  onCrownWinner: () => void;
  onOpenFullStandings: () => void;
  onOpenModal: (tab: ModalTab) => void;
  onOpenTvMode: () => void;
  onDownloadScoreSheets: () => void;
}

export const MatchesView: React.FC<MatchesViewProps> = ({
  tournament,
  standings,
  activeRoundIndex,
  onSelectRound,
  onUpdateScore,
  onGenerateNextMexicanoRound,
  onAddAmericanoExtraRound,
  onCrownWinner,
  onOpenFullStandings,
  onOpenModal,
  onOpenTvMode,
  onDownloadScoreSheets,
}) => {
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);

  const recommendedMatchMinutes = getRecommendedMatchMinutes(
    tournament.sport,
    tournament.pointsPerMatch,
    tournament.scoringMode
  );
  const recommendedMatchSeconds = getRecommendedMatchDurationSeconds(
    tournament.sport,
    tournament.pointsPerMatch,
    tournament.scoringMode
  );
  const scoredMatchIds = tournament.rounds.flatMap((r) =>
    r.matches
      .filter((m) => m.scoreA !== null && m.scoreB !== null)
      .map((m) => m.id)
  );

  const {
    getTimer,
    startTimer,
    stopTimer,
    resetTimer,
    startMultipleTimers,
    stopMultipleTimers,
    soundEnabled,
    setSoundEnabled,
  } = useMatchTimers({
    tournamentId: tournament.id,
    recommendedSeconds: recommendedMatchSeconds,
    scoredMatchIds,
  });

  const playerObjMap = new Map(tournament.players.map((p) => [p.id, p]));
  const teamMap = new Map((tournament.teams ?? []).map((t) => [t.id, t.name]));
  const teamObjMap = new Map((tournament.teams ?? []).map((t) => [t.id, t]));
  const sitOutsMap = new Map(standings.map((s) => [s.playerId, s.sitOuts]));
  const currentRound = tournament.rounds[activeRoundIndex] ?? tournament.rounds[0];

  if (!currentRound) {
    return null;
  }

  const playingPlayerIds = new Set(
    currentRound.matches.flatMap((m) => [...m.teamA, ...m.teamB])
  );
  const restingPlayerIds =
    currentRound.restingPlayerIds.length > 0
      ? currentRound.restingPlayerIds
      : tournament.players
          .filter(
            (p) =>
              p.status !== 'withdrawn' &&
              (p.joinedAtRound ?? 1) <= currentRound.roundNumber &&
              !playingPlayerIds.has(p.id)
          )
          .map((p) => p.id);

  const restingTeams =
    tournament.pairingMode === 'team'
      ? (currentRound.restingTeamIds ?? [])
          .map((tid) => teamObjMap.get(tid))
          .filter((t): t is NonNullable<typeof t> => Boolean(t))
      : [];

  const restingEntityIds = new Set<string>(
    tournament.pairingMode === 'team' && (currentRound.restingTeamIds?.length ?? 0) > 0
      ? (currentRound.restingTeamIds ?? [])
      : restingPlayerIds
  );

  const activeMatchIds = currentRound.matches
    .filter((m) => m.scoreA === null || m.scoreB === null)
    .map((m) => m.id);
  const runningActiveCount = activeMatchIds.filter((id) => getTimer(id).isRunning).length;

  const totalScheduled = tournament.rounds.reduce((sum, r) => sum + r.matches.length, 0);
  const totalScored = tournament.rounds.reduce(
    (sum, r) => sum + r.matches.filter((m) => m.scoreA !== null && m.scoreB !== null).length,
    0
  );

  const isCurrentRoundComplete = currentRound.matches.every(
    (m) => m.scoreA !== null && m.scoreB !== null
  );
  const isLastGeneratedRound = activeRoundIndex === tournament.rounds.length - 1;
  const allRoundsComplete =
    totalScored === totalScheduled &&
    (tournament.format === 'americano' ||
      tournament.rounds.length >= tournament.totalRounds);

  const modeLabel =
    tournament.pairingMode === 'team'
      ? 'Team'
      : tournament.pairingMode === 'mixed'
        ? 'Mixed'
        : 'Individual';

  const plannedRounds =
    tournament.format === 'americano'
      ? tournament.rounds.length
      : Math.max(tournament.rounds.length, tournament.totalRounds);
  const activeCourts = Math.max(
    1,
    Math.min(
      tournament.courts,
      Math.max(...tournament.rounds.map((r) => r.matches.length), 1)
    )
  );
  const totalPlannedMatches =
    tournament.format === 'americano'
      ? totalScheduled
      : Math.max(totalScheduled, plannedRounds * activeCourts);
  const remainingMatches = Math.max(0, totalPlannedMatches - totalScored);
  const durationEstimate = estimateTournamentDuration({
    sport: tournament.sport,
    pointsPerMatch: tournament.pointsPerMatch,
    scoringMode: tournament.scoringMode,
    rounds: plannedRounds,
    courts: activeCourts,
    totalMatches: totalPlannedMatches,
    remainingMatches,
  });

  const handleScoreChange = (match: Match, side: 'A' | 'B', rawValue: string) => {
    if (rawValue === '') {
      if (tournament.scoringMode === 'fixed_total') {
        onUpdateScore(currentRound.roundNumber, match.id, null, null);
      } else {
        onUpdateScore(
          currentRound.roundNumber,
          match.id,
          side === 'A' ? null : match.scoreA,
          side === 'B' ? null : match.scoreB
        );
      }
      return;
    }

    const parsed = parseInt(rawValue, 10);
    if (Number.isNaN(parsed)) return;

    if (tournament.scoringMode === 'fixed_total') {
      const clamped = Math.max(0, Math.min(tournament.pointsPerMatch, parsed));
      const other = tournament.pointsPerMatch - clamped;
      if (side === 'A') {
        onUpdateScore(currentRound.roundNumber, match.id, clamped, other);
      } else {
        onUpdateScore(currentRound.roundNumber, match.id, other, clamped);
      }
    } else {
      const clamped = Math.max(0, Math.min(200, parsed));
      if (side === 'A') {
        onUpdateScore(currentRound.roundNumber, match.id, clamped, match.scoreB ?? 0);
      } else {
        onUpdateScore(currentRound.roundNumber, match.id, match.scoreA ?? 0, clamped);
      }
    }
  };

  const handleStepScore = (match: Match, side: 'A' | 'B', delta: number) => {
    const mid = Math.ceil(tournament.pointsPerMatch / 2);
    if (tournament.scoringMode === 'fixed_total') {
      const currentVal =
        side === 'A' ? (match.scoreA ?? mid - delta) : (match.scoreB ?? mid - delta);
      const nextVal = Math.max(0, Math.min(tournament.pointsPerMatch, currentVal + delta));
      const otherVal = tournament.pointsPerMatch - nextVal;
      if (side === 'A') {
        onUpdateScore(currentRound.roundNumber, match.id, nextVal, otherVal);
      } else {
        onUpdateScore(currentRound.roundNumber, match.id, otherVal, nextVal);
      }
    } else {
      const currA = match.scoreA ?? 0;
      const currB = match.scoreB ?? 0;
      if (side === 'A') {
        onUpdateScore(
          currentRound.roundNumber,
          match.id,
          Math.max(0, currA + delta),
          match.scoreB ?? 0
        );
      } else {
        onUpdateScore(
          currentRound.roundNumber,
          match.id,
          match.scoreA ?? 0,
          Math.max(0, currB + delta)
        );
      }
    }
  };

  const quickPresets =
    tournament.scoringMode === 'fixed_total'
      ? [
          tournament.pointsPerMatch,
          Math.round(tournament.pointsPerMatch * 0.75),
          Math.round(tournament.pointsPerMatch * 0.625),
          Math.floor(tournament.pointsPerMatch / 2),
        ].filter((v, idx, arr) => arr.indexOf(v) === idx)
      : [];

  const renderPlayerName = (pid: string) => {
    const p = playerObjMap.get(pid);
    if (!p) return <span>Player</span>;
    return (
      <span className="inline-flex items-center gap-1.5">
        <GenderTag gender={p.gender} size="sm" />
        <span className="text-[#0F172A]">{p.name}</span>
      </span>
    );
  };

  const getTeamLabel = (ids: [string, string], teamId?: string) => {
    if (teamId && teamMap.has(teamId)) return <span className="text-[#0F172A]">{teamMap.get(teamId)}</span>;
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
        {renderPlayerName(ids[0])}
        <span className="text-[#64748B] font-normal">&amp;</span>
        {renderPlayerName(ids[1])}
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
      {/* Tournament Subheader */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#DCE2EC] mb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#475569] mb-1">
            <span className="text-[#164194] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5">
              <SportIcon sport={tournament.sport} className="w-3.5 h-3.5" />
              {SPORT_PRESETS[tournament.sport].label}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {modeLabel} {tournament.format === 'americano' ? 'Americano' : 'Mexicano'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {tournament.courts} {tournament.courts === 1 ? 'Court' : 'Courts'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {tournament.pointsPerMatch} pts{' '}
              {tournament.scoringMode === 'fixed_total' ? 'total' : 'target'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {totalScored}/{totalScheduled} scored
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums inline-flex items-center gap-1 text-[#0B1F3A] font-semibold">
              <Clock className="w-3.5 h-3.5 text-[#164194]" />
              {durationEstimate.totalLabel} total
              {totalScored > 0 && remainingMatches > 0
                ? ` · ${durationEstimate.remainingLabel} left`
                : ''}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-[#0B1F3A]">
            {tournament.name}
          </h1>
        </div>

        {/* Workspace Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => onOpenModal('share')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Share2 className="w-3.5 h-3.5 text-[#164194]" />
            Live Player Links
          </button>
          <button
            type="button"
            onClick={onOpenTvMode}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Tv className="w-3.5 h-3.5 text-[#164194]" />
            TV Mode
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('roster')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-[#164194]" />
            Late Join / Drop
          </button>
          <button
            type="button"
            onClick={onDownloadScoreSheets}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <FileDown className="w-3.5 h-3.5 text-[#164194]" />
            PDF Sheets
          </button>
          {allRoundsComplete && (
            <button
              type="button"
              onClick={onCrownWinner}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Trophy className="w-3.5 h-3.5 text-[#F5B700]" />
              Crown Winner
            </button>
          )}
        </div>
      </div>

      {/* Round Selector Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6">
        {tournament.rounds.map((round, idx) => {
          const isActive = idx === activeRoundIndex;
          const isComplete = round.matches.every(
            (m) => m.scoreA !== null && m.scoreB !== null
          );
          return (
            <button
              key={round.roundNumber}
              type="button"
              onClick={() => onSelectRound(idx)}
              className={`min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                  : isComplete
                    ? 'bg-white text-[#164194] border-[#164194]/40 hover:border-[#164194]'
                    : 'bg-white text-[#475569] border-[#DCE2EC] hover:border-[#94A3B8] hover:text-[#0F172A]'
              }`}
            >
              <span>Round {round.roundNumber}</span>
              {isComplete && (
                <CheckCircle2
                  className={`w-4 h-4 ${isActive ? 'text-[#F5B700]' : 'text-[#164194]'}`}
                />
              )}
            </button>
          );
        })}

        {tournament.format === 'americano' && (
          <button
            type="button"
            onClick={onAddAmericanoExtraRound}
            className="min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border border-dashed border-[#94A3B8] text-[#475569] hover:text-[#164194] hover:border-[#164194] bg-white/60 cursor-pointer inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Round
          </button>
        )}
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          {allRoundsComplete && (
            <Alert variant="success" title="Tournament matches complete!">
              All rounds are scored. Click Crown Winner to finalize standings and view the podium.
            </Alert>
          )}

          {restingPlayerIds.length > 0 ? (
            <section
              aria-label={`Resting players in Round ${currentRound.roundNumber}`}
              className="bg-white border border-[#DCE2EC] rounded-xl overflow-hidden shadow-2xs"
            >
              <div className="px-5 py-3 border-b border-[#E9EEF5] bg-[#F4F6F9] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Coffee className="w-4 h-4 text-[#164194] shrink-0" />
                  <h2 className="font-display text-sm font-extrabold uppercase tracking-wide text-[#0B1F3A]">
                    Resting · Round {currentRound.roundNumber}
                  </h2>
                </div>
                <span className="font-mono text-xs font-semibold text-[#475569] tabular-nums">
                  {tournament.pairingMode === 'team' && restingTeams.length > 0
                    ? `${restingTeams.length} ${restingTeams.length === 1 ? 'team' : 'teams'} (${restingPlayerIds.length} players)`
                    : `${restingPlayerIds.length} ${restingPlayerIds.length === 1 ? 'player' : 'players'} sitting out`}
                </span>
              </div>

              <div className="p-4">
                {tournament.pairingMode === 'team' && restingTeams.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {restingTeams.map((team) => {
                      const sitOuts = sitOutsMap.get(team.id);
                      const p1 = playerObjMap.get(team.playerIds[0]);
                      const p2 = playerObjMap.get(team.playerIds[1]);
                      return (
                        <div
                          key={team.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#0F172A] truncate">
                              {team.name}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-[#475569] mt-0.5">
                              {p1 && <GenderTag gender={p1.gender} size="sm" />}
                              {p2 && <GenderTag gender={p2.gender} size="sm" />}
                              <span>Bye this round</span>
                            </div>
                          </div>
                          {typeof sitOuts === 'number' && (
                            <span className="font-mono text-xs font-semibold text-[#475569] tabular-nums shrink-0">
                              {sitOuts}× rest
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {restingPlayerIds.map((id) => {
                      const p = playerObjMap.get(id);
                      const sitOuts = sitOutsMap.get(id);
                      return (
                        <div
                          key={id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <GenderTag gender={p?.gender} size="sm" />
                            <span className="text-sm font-semibold text-[#0F172A] truncate">
                              {p?.name ?? 'Player'}
                            </span>
                          </div>
                          {typeof sitOuts === 'number' && (
                            <span className="font-mono text-xs font-semibold text-[#475569] tabular-nums shrink-0">
                              {sitOuts}× rest
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          ) : (
            <div className="px-4 py-2.5 rounded-xl border border-[#DCE2EC] bg-white/80 flex items-center justify-between gap-2 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-2 font-medium">
                <Coffee className="w-3.5 h-3.5 text-[#64748B]" />
                Resting · Round {currentRound.roundNumber}
              </span>
              <span className="font-mono tabular-nums text-[#64748B]">
                0 resting — all {playingPlayerIds.size} players on court
              </span>
            </div>
          )}

          {activeMatchIds.length > 0 && (
            <div className="bg-white border border-[#DCE2EC] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                <Timer className="w-4 h-4 text-[#164194] shrink-0" />
                <span className="font-semibold text-[#0B1F3A]">Court Timers</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Recommended {recommendedMatchMinutes}:00 ({tournament.pointsPerMatch} pts)
                </span>
                {runningActiveCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D] font-mono tabular-nums">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-pulse"
                        aria-hidden="true"
                      />
                      {runningActiveCount} in progress
                    </span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  aria-label={soundEnabled ? 'Mute timer alert sound' : 'Unmute timer alert sound'}
                  title={soundEnabled ? 'Sound alert on' : 'Sound alert muted'}
                  className="min-h-[40px] px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] text-xs font-medium text-[#475569] hover:text-[#0B1F3A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-[#164194]" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-[#64748B]" />
                  )}
                  <span className="hidden sm:inline">{soundEnabled ? 'Alert On' : 'Muted'}</span>
                </button>
                {activeMatchIds.length > 1 && (
                  <>
                    {runningActiveCount < activeMatchIds.length && (
                      <button
                        type="button"
                        onClick={() => startMultipleTimers(activeMatchIds)}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Start All Courts
                      </button>
                    )}
                    {runningActiveCount > 0 && (
                      <button
                        type="button"
                        onClick={() => stopMultipleTimers(activeMatchIds)}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Square className="w-3.5 h-3.5 text-[#DC2626]" />
                        Stop All
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          <div className="space-y-4">
            {currentRound.matches.map((match) => {
              const isScored = match.scoreA !== null && match.scoreB !== null;
              const aWon = isScored && (match.scoreA ?? 0) > (match.scoreB ?? 0);
              const bWon = isScored && (match.scoreB ?? 0) > (match.scoreA ?? 0);
              const isFocused = editingMatchId === match.id;
              const timer = getTimer(match.id);
              const isWarning =
                !isScored &&
                timer.isRunning &&
                timer.remainingSeconds > 0 &&
                timer.remainingSeconds <= 60;
              const isTimeUp = !isScored && timer.isFinished;

              return (
                <div
                  key={match.id}
                  onClick={() => setEditingMatchId(match.id)}
                  className={`bg-white rounded-xl border transition-colors shadow-2xs overflow-hidden ${
                    isScored
                      ? 'border-[#164194]/45'
                      : isTimeUp
                        ? 'border-[#DC2626]/60'
                        : timer.isRunning
                          ? isWarning
                            ? 'border-[#D97706]'
                            : 'border-[#16A34A]'
                          : isFocused
                            ? 'border-[#164194]'
                            : 'border-[#DCE2EC]'
                  }`}
                >
                  <div
                    className={`px-5 py-3 border-b border-[#E9EEF5] flex flex-wrap items-center justify-between gap-2 ${
                      !isScored && timer.isRunning
                        ? isWarning
                          ? 'bg-[#D97706]/[0.05]'
                          : 'bg-[#16A34A]/[0.05]'
                        : isTimeUp
                          ? 'bg-[#DC2626]/[0.04]'
                          : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display font-extrabold uppercase tracking-wide text-sm text-[#0B1F3A]">
                        Court {match.courtNumber}
                      </span>
                      {!isScored && timer.isRunning ? (
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${
                            isWarning
                              ? 'bg-[#D97706]/12 border-[#D97706]/35 text-[#B45309]'
                              : 'bg-[#16A34A]/12 border-[#16A34A]/35 text-[#15803D]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                              isWarning ? 'bg-[#D97706]' : 'bg-[#16A34A]'
                            }`}
                            aria-hidden="true"
                          />
                          In Progress
                        </span>
                      ) : (
                        <>
                          <span className="text-xs text-[#64748B]" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              isScored
                                ? 'text-[#164194]'
                                : isTimeUp
                                  ? 'text-[#DC2626]'
                                  : 'text-[#64748B]'
                            }`}
                          >
                            {isScored
                              ? 'Score recorded'
                              : isTimeUp
                                ? 'Time up'
                                : timer.isModified
                                  ? 'Paused'
                                  : 'Waiting for result'}
                          </span>
                        </>
                      )}
                      {isWarning && (
                        <span className="text-xs font-semibold text-[#B45309]">
                          · Under 1m left
                        </span>
                      )}
                    </div>
                    {isScored ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateScore(currentRound.roundNumber, match.id, null, null);
                        }}
                        aria-label={`Clear Court ${match.courtNumber} score`}
                        className="min-h-[40px] text-xs font-medium text-[#475569] hover:text-[#0B1F3A] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-[#E9EEF5] cursor-pointer whitespace-nowrap transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset
                      </button>
                    ) : (
                      <div
                        className="flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          aria-label={`Court ${match.courtNumber} countdown timer`}
                          className={`font-mono text-base font-bold tabular-nums tracking-tight px-2.5 py-1.5 rounded-lg border ${
                            isTimeUp
                              ? 'border-[#DC2626]/40 bg-[#DC2626]/5 text-[#DC2626]'
                              : isWarning
                                ? 'border-[#D97706]/40 bg-[#D97706]/5 text-[#D97706]'
                                : timer.isRunning
                                  ? 'border-[#164194]/40 bg-[#164194]/5 text-[#164194]'
                                  : 'border-[#DCE2EC] bg-[#F4F6F9] text-[#0B1F3A]'
                          }`}
                        >
                          {formatCountdownSeconds(timer.remainingSeconds)}
                        </span>

                        {timer.isRunning ? (
                          <button
                            type="button"
                            onClick={() => stopTimer(match.id)}
                            aria-label={`Stop timer for Court ${match.courtNumber}`}
                            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                          >
                            <Square className="w-3.5 h-3.5 text-[#DC2626]" />
                            Stop
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startTimer(match.id)}
                            aria-label={`Start timer for Court ${match.courtNumber}`}
                            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                          >
                            <Play className="w-3.5 h-3.5" />
                            {timer.isFinished ? 'Restart' : timer.isModified ? 'Resume' : 'Start'}
                          </button>
                        )}

                        {timer.isModified && !timer.isRunning && (
                          <button
                            type="button"
                            onClick={() => resetTimer(match.id)}
                            aria-label={`Reset timer for Court ${match.courtNumber}`}
                            title={`Reset to ${formatCountdownSeconds(recommendedMatchSeconds)}`}
                            className="min-h-[40px] px-3 py-2 rounded-lg border border-[#DCE2EC] bg-white hover:bg-[#E9EEF5] text-xs font-medium text-[#475569] hover:text-[#0B1F3A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Reset</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="p-5 space-y-4">
                    {/* Team A */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-[#64748B] mb-0.5">
                          Team A {aWon ? <span className="text-[#164194] font-semibold">· Winner</span> : ''}
                        </div>
                        <div className="text-base sm:text-lg font-semibold">
                          {getTeamLabel(match.teamA, match.teamAId)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStepScore(match, 'A', -1);
                          }}
                          aria-label={`Decrease Team A score on Court ${match.courtNumber}`}
                          className="w-11 h-11 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] active:scale-95 flex items-center justify-center text-[#0F172A] cursor-pointer transition-all"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={
                            tournament.scoringMode === 'fixed_total'
                              ? tournament.pointsPerMatch
                              : 200
                          }
                          value={match.scoreA ?? ''}
                          placeholder="—"
                          onChange={(e) => handleScoreChange(match, 'A', e.target.value)}
                          aria-label={`Team A score on Court ${match.courtNumber}`}
                          className={`w-16 h-11 rounded-lg border text-center font-mono text-xl font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#164194] ${
                            aWon
                              ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white'
                              : 'border-[#CBD5E1] bg-[#F4F6F9] text-[#0F172A]'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStepScore(match, 'A', 1);
                          }}
                          aria-label={`Increase Team A score on Court ${match.courtNumber}`}
                          className="w-11 h-11 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] active:scale-95 flex items-center justify-center text-[#0F172A] cursor-pointer transition-all"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-[#E9EEF5]" />

                    {/* Team B */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-[#64748B] mb-0.5">
                          Team B {bWon ? <span className="text-[#164194] font-semibold">· Winner</span> : ''}
                        </div>
                        <div className="text-base sm:text-lg font-semibold">
                          {getTeamLabel(match.teamB, match.teamBId)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStepScore(match, 'B', -1);
                          }}
                          aria-label={`Decrease Team B score on Court ${match.courtNumber}`}
                          className="w-11 h-11 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] active:scale-95 flex items-center justify-center text-[#0F172A] cursor-pointer transition-all"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={
                            tournament.scoringMode === 'fixed_total'
                              ? tournament.pointsPerMatch
                              : 200
                          }
                          value={match.scoreB ?? ''}
                          placeholder="—"
                          onChange={(e) => handleScoreChange(match, 'B', e.target.value)}
                          aria-label={`Team B score on Court ${match.courtNumber}`}
                          className={`w-16 h-11 rounded-lg border text-center font-mono text-xl font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#164194] ${
                            bWon
                              ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white'
                              : 'border-[#CBD5E1] bg-[#F4F6F9] text-[#0F172A]'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStepScore(match, 'B', 1);
                          }}
                          aria-label={`Increase Team B score on Court ${match.courtNumber}`}
                          className="w-11 h-11 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] active:scale-95 flex items-center justify-center text-[#0F172A] cursor-pointer transition-all"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {tournament.scoringMode === 'fixed_total' && (
                      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                        <span>Quick Team A split:</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {quickPresets.map((val) => {
                            const other = tournament.pointsPerMatch - val;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onUpdateScore(currentRound.roundNumber, match.id, val, other);
                                }}
                                className={`px-2.5 py-1.5 rounded-md font-mono font-medium tabular-nums border transition-colors cursor-pointer ${
                                  match.scoreA === val && match.scoreB === other
                                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                                    : 'bg-[#F4F6F9] text-[#0F172A] border-[#DCE2EC] hover:border-[#164194]'
                                }`}
                              >
                                {val}-{other}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Round Completion Action Bar */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            {tournament.format === 'mexicano' && isLastGeneratedRound ? (
              <div className="w-full space-y-3">
                <Alert
                  variant={isCurrentRoundComplete ? 'success' : 'warning'}
                  compact
                  title={
                    isCurrentRoundComplete
                      ? `Round ${currentRound.roundNumber} complete.`
                      : `Scores needed:`
                  }
                >
                  {isCurrentRoundComplete
                    ? 'Ready to seed the next round by live standings.'
                    : `Enter all scores in Round ${currentRound.roundNumber} to generate Round ${tournament.rounds.length + 1}.`}
                </Alert>
                <div className="bg-white border border-[#DCE2EC] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#0B1F3A]">
                      Dynamic Mexicano Pairing
                    </div>
                    <div className="text-xs text-[#475569] mt-0.5">
                      {tournament.pairingMode === 'team'
                        ? 'Pairs teams by rank (#1 vs #2 on Court 1)'
                        : tournament.pairingMode === 'mixed'
                          ? 'Pairs top M & F rankings dynamically on each court'
                          : 'Pairs players dynamically by rank (#1 & #4 vs #2 & #3)'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!isCurrentRoundComplete}
                      onClick={onGenerateNextMexicanoRound}
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] disabled:bg-[#DCE2EC] disabled:text-[#64748B] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Sparkles className="w-4 h-4" />
                      Generate Round {tournament.rounds.length + 1}
                    </button>
                    {totalScored > 0 && (
                      <button
                        type="button"
                        onClick={onCrownWinner}
                        className="min-h-[42px] px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#E9EEF5] text-[#0F172A] text-sm font-semibold cursor-pointer transition-colors"
                      >
                        Finish Event
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {!isLastGeneratedRound ? (
                  <button
                    type="button"
                    onClick={() => onSelectRound(activeRoundIndex + 1)}
                    className="ml-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F3A] hover:bg-[#164194] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    Next: Round {currentRound.roundNumber + 1}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCrownWinner}
                    className="ml-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F3A] hover:bg-[#164194] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Trophy className="w-4 h-4 text-[#F5B700]" />
                    Crown Winner &amp; View Podium
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right: Sticky Live Standings */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#DCE2EC] rounded-xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-[#E9EEF5] flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#0B1F3A]">
                Live Standings
              </h2>
              <p className="text-xs text-[#475569]">Ranked by total points, then diff</p>
            </div>
            <button
              type="button"
              onClick={onOpenFullStandings}
              className="text-xs font-semibold text-[#164194] hover:underline cursor-pointer"
            >
              Full Table →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#0B1F3A] text-xs text-white uppercase tracking-wider">
                  <th className="py-2.5 pl-5 pr-2 text-left font-semibold whitespace-nowrap">#</th>
                  <th className="py-2.5 px-2 text-left font-semibold whitespace-nowrap">
                    {tournament.pairingMode === 'team' ? 'Team' : 'Player'}
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">Matches Played</th>
                  <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">W-L</th>
                  <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">+/-</th>
                  <th className="py-2.5 pl-2 pr-5 text-right font-semibold whitespace-nowrap">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EEF5]">
                {standings.map((row) => {
                  const diffStr = row.pointDiff > 0 ? `+${row.pointDiff}` : `${row.pointDiff}`;
                  const isRestingNow = restingEntityIds.has(row.playerId);
                  return (
                    <tr
                      key={row.playerId}
                      className={`hover:bg-[#F4F6F9] transition-colors ${
                        isRestingNow ? 'bg-[#F4F6F9]/75' : ''
                      }`}
                    >
                      <td className="py-2.5 pl-5 pr-2 font-mono text-xs font-bold text-[#164194] tabular-nums">
                        {row.rank}
                      </td>
                      <td className="py-2.5 px-2 font-semibold text-[#0F172A] max-w-[185px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <GenderTag gender={row.gender} size="sm" />
                          <span className="truncate">{row.playerName}</span>
                          {isRestingNow && (
                            <span className="text-[11px] font-semibold text-[#475569] shrink-0">
                              · Rest
                            </span>
                          )}
                          {row.status === 'withdrawn' && (
                            <span className="text-[11px] font-normal text-[#64748B] shrink-0">
                              (Out)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-[#475569] tabular-nums">
                        {row.matchesPlayed}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-[#475569] tabular-nums">
                        {row.wins}-{row.losses}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono text-xs font-medium tabular-nums ${
                          row.pointDiff > 0
                            ? 'text-[#164194]'
                            : row.pointDiff < 0
                              ? 'text-[#DC3545]'
                              : 'text-[#64748B]'
                        }`}
                      >
                        {diffStr}
                      </td>
                      <td className="py-2.5 pl-2 pr-5 text-right font-mono font-bold text-[#0B1F3A] tabular-nums">
                        {row.pointsFor}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3.5 border-t border-[#E9EEF5] bg-[#F4F6F9] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#475569] inline-flex items-center gap-1.5 font-medium">
              <Clock className="w-3.5 h-3.5 text-[#164194]" />
              Est. Duration ({plannedRounds}R · {tournament.courts}C · {tournament.pointsPerMatch}p)
            </span>
            <span className="font-mono font-bold text-[#0B1F3A] tabular-nums">
              {durationEstimate.totalLabel}
              {totalScored > 0 && (
                <span className="text-[#164194] font-semibold">
                  {' '}
                  · {remainingMatches === 0 ? 'Complete' : `${durationEstimate.remainingLabel} left`}
                </span>
              )}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
};
