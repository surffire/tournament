import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Printer,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { SPORT_PRESETS } from '../data/sports';
import {
  computeTournamentHighlights,
  formatTournamentSummaryText,
} from '../engine/standings';
import { StandingRow, Tournament } from '../types/tournament';
import { downloadCsvExport, downloadPdfResults } from '../utils/exports';
import { Alert } from './Alert';
import { GenderTag } from './GenderTag';
import { SportIcon } from './SportIcon';

interface WinnerPodiumViewProps {
  tournament: Tournament;
  standings: StandingRow[];
  onBackToMatches: () => void;
  onNewTournament: () => void;
}

export const WinnerPodiumView: React.FC<WinnerPodiumViewProps> = ({
  tournament,
  standings,
  onBackToMatches,
  onNewTournament,
}) => {
  const [copied, setCopied] = useState(false);

  const playerMap = useMemo(
    () => new Map(tournament.players.map((p) => [p.id, p.name])),
    [tournament.players]
  );

  const highlights = useMemo(
    () => computeTournamentHighlights(tournament),
    [tournament]
  );

  const first = standings[0];
  const second = standings[1];
  const third = standings[2];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        formatTournamentSummaryText(tournament, standings)
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE2EC]">
        <div>
          <p className="text-xs font-semibold text-[#164194] mb-1.5 inline-flex items-center gap-1.5">
            <SportIcon sport={tournament.sport} className="w-3.5 h-3.5" />
            <span>
              Final Results · {SPORT_PRESETS[tournament.sport].label} ·{' '}
              {tournament.pairingMode === 'team'
                ? 'Team '
                : tournament.pairingMode === 'mixed'
                  ? 'Mixed '
                  : ''}
              {tournament.format === 'americano' ? 'Americano' : 'Mexicano'}
            </span>
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#0B1F3A] tracking-tight text-balance">
            {tournament.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={onBackToMatches}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-[#DCE2EC] bg-white hover:bg-[#E9EEF5]/60 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#164194]" />
            Edit Scores
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-[#DCE2EC] bg-white hover:bg-[#E9EEF5]/60 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#164194]" />
                Copied Summary
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#164194]" />
                Copy Results
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => downloadPdfResults(tournament, standings)}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-[#DCE2EC] bg-white hover:bg-[#E9EEF5]/60 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#164194]" />
            PDF Report
          </button>
          <button
            type="button"
            onClick={() => downloadCsvExport(tournament, standings)}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-[#DCE2EC] bg-white hover:bg-[#E9EEF5]/60 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#164194]" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-[#DCE2EC] bg-white hover:bg-[#E9EEF5]/60 text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#164194]" />
            Print
          </button>
          <button
            type="button"
            onClick={onNewTournament}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            New Tournament
          </button>
        </div>
      </div>

      {copied && (
        <Alert variant="success" compact onClose={() => setCopied(false)}>
          Final tournament summary copied to clipboard.
        </Alert>
      )}

      {/* Podium Trio */}
      {first && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end">
          {second && (
            <div className="order-2 md:order-1 bg-white border border-[#DCE2EC] rounded-xl p-6 text-center">
              <div className="font-mono text-xs font-bold text-[#475569] mb-2">
                2ND PLACE
              </div>
              <h2 className="font-display text-2xl font-bold text-[#0F172A] inline-flex items-center justify-center gap-2">
                <GenderTag gender={second.gender} size="md" />
                <span>{second.playerName}</span>
              </h2>
              <div className="mt-3 font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">
                {second.pointsFor}{' '}
                <span className="text-sm font-medium text-[#475569]">pts</span>
              </div>
              <div className="mt-2 text-xs text-[#475569] font-mono tabular-nums">
                {second.wins}W-{second.draws}D-{second.losses}L ·{' '}
                {second.pointDiff >= 0 ? `+${second.pointDiff}` : second.pointDiff} diff
              </div>
            </div>
          )}

          {/* 1st Place Champion */}
          <div className="order-1 md:order-2 bg-[#0B1F3A] text-white rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-[#164194] mx-auto mb-3 flex items-center justify-center">
              <Trophy className="w-6 h-6 text-[#F5B700]" />
            </div>
            <div className="font-mono text-xs font-bold text-[#F5B700] tracking-wide mb-1.5">
              TOURNAMENT CHAMPION
            </div>
            <h2 className="font-display text-3xl font-extrabold text-white inline-flex items-center justify-center gap-2">
              <GenderTag gender={first.gender} size="md" />
              <span>{first.playerName}</span>
            </h2>
            <div className="mt-4 font-mono text-4xl font-bold text-white tabular-nums">
              {first.pointsFor}{' '}
              <span className="text-base font-medium text-white/75">pts</span>
            </div>
            <div className="mt-2 text-xs text-white/80 font-mono tabular-nums">
              {first.wins}W-{first.draws}D-{first.losses}L ·{' '}
              {first.pointDiff >= 0 ? `+${first.pointDiff}` : first.pointDiff} diff ·{' '}
              {first.avgPoints.toFixed(1)} avg
            </div>
          </div>

          {third && (
            <div className="order-3 bg-white border border-[#DCE2EC] rounded-xl p-6 text-center">
              <div className="font-mono text-xs font-bold text-[#475569] mb-2">
                3RD PLACE
              </div>
              <h2 className="font-display text-2xl font-bold text-[#0F172A] inline-flex items-center justify-center gap-2">
                <GenderTag gender={third.gender} size="md" />
                <span>{third.playerName}</span>
              </h2>
              <div className="mt-3 font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">
                {third.pointsFor}{' '}
                <span className="text-sm font-medium text-[#475569]">pts</span>
              </div>
              <div className="mt-2 text-xs text-[#475569] font-mono tabular-nums">
                {third.wins}W-{third.draws}D-{third.losses}L ·{' '}
                {third.pointDiff >= 0 ? `+${third.pointDiff}` : third.pointDiff} diff
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tournament Highlights */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-[#DCE2EC] rounded-xl p-5">
          <div className="text-xs font-medium text-[#475569]">Top Partnership</div>
          {highlights.bestDuo ? (
            <>
              <div className="font-display text-xl font-bold text-[#0B1F3A] mt-1">
                {highlights.bestDuo.names[0]} &amp; {highlights.bestDuo.names[1]}
              </div>
              <div className="text-xs text-[#475569] mt-1 font-mono tabular-nums">
                {highlights.bestDuo.points} pts across {highlights.bestDuo.matches}{' '}
                {highlights.bestDuo.matches === 1 ? 'match' : 'matches'} (
                {highlights.bestDuo.wins}W)
              </div>
            </>
          ) : (
            <div className="text-sm text-[#64748B] mt-1">No scored matches yet</div>
          )}
        </div>

        <div className="bg-white border border-[#DCE2EC] rounded-xl p-5">
          <div className="text-xs font-medium text-[#475569]">Closest Match</div>
          {highlights.closestMatch ? (
            <>
              <div className="font-display text-xl font-bold text-[#0B1F3A] mt-1 font-mono tabular-nums">
                {highlights.closestMatch.match.scoreA} –{' '}
                {highlights.closestMatch.match.scoreB}
              </div>
              <div className="text-xs text-[#475569] mt-1 truncate">
                R{highlights.closestMatch.roundNumber} ·{' '}
                {playerMap.get(highlights.closestMatch.match.teamA[0])} &amp;{' '}
                {playerMap.get(highlights.closestMatch.match.teamA[1])} vs{' '}
                {playerMap.get(highlights.closestMatch.match.teamB[0])} &amp;{' '}
                {playerMap.get(highlights.closestMatch.match.teamB[1])}
              </div>
            </>
          ) : (
            <div className="text-sm text-[#64748B] mt-1">No scored matches yet</div>
          )}
        </div>

        <div className="bg-white border border-[#DCE2EC] rounded-xl p-5">
          <div className="text-xs font-medium text-[#475569]">Tournament Volume</div>
          <div className="font-display text-xl font-bold text-[#0B1F3A] mt-1 font-mono tabular-nums">
            {highlights.totalPointsPlayed} total points
          </div>
          <div className="text-xs text-[#475569] mt-1 font-mono tabular-nums">
            {highlights.totalMatchesScored} / {highlights.totalMatchesScheduled} matches
            completed
          </div>
        </div>
      </section>

      {/* Full Final Classification Table */}
      <section className="bg-white border border-[#DCE2EC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E9EEF5]">
          <h3 className="font-display text-lg font-bold text-[#0B1F3A]">
            Final Classification
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#0B1F3A] text-xs text-white">
                <th className="py-3 pl-5 pr-3 text-left font-semibold">Rank</th>
                <th className="py-3 px-3 text-left font-semibold">
                  {tournament.pairingMode === 'team' ? 'Team' : 'Player'}
                </th>
                <th className="py-3 px-3 text-right font-semibold">MP</th>
                <th className="py-3 px-3 text-right font-semibold">W-D-L</th>
                <th className="py-3 px-3 text-right font-semibold">PF</th>
                <th className="py-3 px-3 text-right font-semibold">PA</th>
                <th className="py-3 px-3 text-right font-semibold">+/-</th>
                <th className="py-3 pl-3 pr-5 text-right font-semibold">PTS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EEF5]">
              {standings.map((row) => (
                <tr key={row.playerId}>
                  <td className="py-3 pl-5 pr-3 font-mono font-bold text-[#164194] tabular-nums">
                    {row.rank}
                  </td>
                  <td className="py-3 px-3 font-semibold text-[#0F172A]">
                    <span className="inline-flex items-center gap-1.5">
                      <GenderTag gender={row.gender} size="sm" />
                      <span>{row.playerName}</span>
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-[#475569] tabular-nums">
                    {row.matchesPlayed}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-[#475569] tabular-nums">
                    {row.wins}-{row.draws}-{row.losses}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-[#475569] tabular-nums">
                    {row.pointsFor}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-[#475569] tabular-nums">
                    {row.pointsAgainst}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono font-semibold tabular-nums ${
                      row.pointDiff > 0
                        ? 'text-[#164194]'
                        : row.pointDiff < 0
                          ? 'text-[#DC3545]'
                          : 'text-[#475569]'
                    }`}
                  >
                    {row.pointDiff > 0 ? `+${row.pointDiff}` : row.pointDiff}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right font-mono font-bold text-[#0B1F3A] tabular-nums">
                    {row.pointsFor}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
