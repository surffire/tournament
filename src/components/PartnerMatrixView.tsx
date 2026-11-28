import React, { useMemo, useState } from 'react';
import { analyzeScheduleCoverage } from '../engine/scheduler';
import { computePartnerMatrix } from '../engine/standings';
import { Tournament } from '../types/tournament';
import { Alert } from './Alert';
import { GenderTag } from './GenderTag';

interface PartnerMatrixViewProps {
  tournament: Tournament;
}

export const PartnerMatrixView: React.FC<PartnerMatrixViewProps> = ({
  tournament,
}) => {
  const [mode, setMode] = useState<'partners' | 'opponents'>('partners');

  const matrix = useMemo(() => computePartnerMatrix(tournament), [tournament]);
  const coverage = useMemo(
    () =>
      analyzeScheduleCoverage(
        tournament.rounds,
        tournament.players,
        tournament.pairingMode,
        tournament.teams
      ),
    [tournament.rounds, tournament.players, tournament.pairingMode, tournament.teams]
  );

  const getCell = (aId: string, bId: string) => {
    const [first, second] = aId < bId ? [aId, bId] : [bId, aId];
    return matrix.get(`${first}::${second}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#164194] mb-1">
            Rotation Verification · {coverage.coveredPartnerPairs} / {coverage.totalPairs} pairs ({coverage.coveragePercent}%)
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] tracking-tight">
            Partner &amp; Opponent Matrix
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#E9EEF5] rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('partners')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'partners'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#475569] hover:text-[#0B1F3A]'
            }`}
          >
            Times Partnered
          </button>
          <button
            type="button"
            onClick={() => setMode('opponents')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'opponents'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#475569] hover:text-[#0B1F3A]'
            }`}
          >
            Times Opposed
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE2EC] rounded-xl p-4">
          <div className="text-xs text-[#475569]">Partner Pairs Covered</div>
          <div className="font-mono text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {coverage.coveredPartnerPairs}/{coverage.totalPairs}
          </div>
        </div>
        <div className="bg-white border border-[#DCE2EC] rounded-xl p-4">
          <div className="text-xs text-[#475569]">Coverage Rate</div>
          <div className="font-mono text-2xl font-bold text-[#164194] mt-1 tabular-nums">
            {coverage.coveragePercent}%
          </div>
        </div>
        <div className="bg-white border border-[#DCE2EC] rounded-xl p-4">
          <div className="text-xs text-[#475569]">Matches / Player</div>
          <div className="font-mono text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {coverage.minMatchesPerPlayer === coverage.maxMatchesPerPlayer
              ? coverage.minMatchesPerPlayer
              : `${coverage.minMatchesPerPlayer}–${coverage.maxMatchesPerPlayer}`}
          </div>
        </div>
        <div className="bg-white border border-[#DCE2EC] rounded-xl p-4">
          <div className="text-xs text-[#475569]">Sit-Outs / Player</div>
          <div className="font-mono text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {coverage.minSitOuts === coverage.maxSitOuts
              ? coverage.minSitOuts
              : `${coverage.minSitOuts}–${coverage.maxSitOuts}`}
          </div>
        </div>
      </div>

      <Alert
        variant={coverage.coveragePercent >= 100 ? 'success' : 'warning'}
        compact
        title={
          coverage.coveragePercent >= 100
            ? 'Full partner rotation achieved:'
            : `Partial rotation (${coverage.coveragePercent}%):`
        }
      >
        {coverage.coveragePercent >= 100
          ? 'Every eligible pair teams up at least once across the scheduled rounds.'
          : 'Add extra rounds in Matches if you want remaining pairs to partner together.'}
      </Alert>

      {/* N x N Matrix Table */}
      <div className="bg-white border border-[#DCE2EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DCE2EC] bg-[#0B1F3A] text-white">
                <th className="py-3 px-4 text-left font-semibold text-white sticky left-0 bg-[#0B1F3A] z-10 min-w-[135px]">
                  Player
                </th>
                {tournament.players.map((colPlayer) => (
                  <th
                    key={colPlayer.id}
                    className="py-3 px-2.5 text-center font-semibold text-white min-w-[74px]"
                  >
                    <span className="inline-flex items-center justify-center gap-1">
                      <GenderTag gender={colPlayer.gender} size="sm" />
                      <span className="truncate max-w-[56px]">{colPlayer.name}</span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EEF5]">
              {tournament.players.map((rowPlayer) => (
                <tr key={rowPlayer.id}>
                  <td className="py-2.5 px-4 font-semibold text-[#0F172A] sticky left-0 bg-white z-10 border-r border-[#E9EEF5]">
                    <span className="inline-flex items-center gap-1.5">
                      <GenderTag gender={rowPlayer.gender} size="sm" />
                      <span>{rowPlayer.name}</span>
                    </span>
                  </td>
                  {tournament.players.map((colPlayer) => {
                    if (rowPlayer.id === colPlayer.id) {
                      return (
                        <td
                          key={colPlayer.id}
                          className="py-2.5 px-2 text-center bg-[#F4F6F9] text-[#94A3B8] font-mono"
                        >
                          —
                        </td>
                      );
                    }

                    const stat = getCell(rowPlayer.id, colPlayer.id);
                    const count =
                      mode === 'partners'
                        ? (stat?.timesPartnered ?? 0)
                        : (stat?.timesOpposed ?? 0);

                    const bgClass =
                      count === 0
                        ? 'bg-white text-[#CBD5E1]'
                        : count === 1
                          ? 'bg-[#164194]/10 text-[#164194] font-bold'
                          : 'bg-[#164194]/20 text-[#0B1F3A] font-bold';

                    return (
                      <td
                        key={colPlayer.id}
                        className={`py-2.5 px-2 text-center font-mono tabular-nums border-l border-[#E9EEF5] ${bgClass}`}
                      >
                        {count}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
