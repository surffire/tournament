import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Printer,
  Share2,
  Tv,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { buildShareUrl } from '../services/api';
import { GenderGroup, StandingRow, Tournament } from '../types/tournament';
import {
  downloadPdfResults,
  downloadPdfScoreSheets,
  downloadXlsxExport,
} from '../utils/exports';
import { Alert } from './Alert';
import { GenderTag } from './GenderTag';

export type ModalTab = 'share' | 'roster' | 'exports';

interface RosterShareModalProps {
  isOpen: boolean;
  initialTab: ModalTab;
  tournament: Tournament;
  standings: StandingRow[];
  onClose: () => void;
  onAddLateJoiner: (params: {
    name: string;
    partnerName?: string;
    gender?: GenderGroup;
  }) => void;
  onToggleWithdrawPlayer: (playerId: string) => void;
  onSubstitutePlayer: (playerId: string, newName: string) => void;
  onOpenTvMode: () => void;
  onPreviewPlayerLink: (playerId: string) => void;
}

export const RosterShareModal: React.FC<RosterShareModalProps> = ({
  isOpen,
  initialTab,
  tournament,
  standings,
  onClose,
  onAddLateJoiner,
  onToggleWithdrawPlayer,
  onSubstitutePlayer,
  onOpenTvMode,
  onPreviewPlayerLink,
}) => {
  const [tab, setTab] = useState<ModalTab>(initialTab);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [newGender, setNewGender] = useState<GenderGroup>('M');
  const [subTargetId, setSubTargetId] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [rosterError, setRosterError] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setRosterError(null);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleCopyAllPlayerLinks = () => {
    const lines = [
      `${tournament.name} — Live Player Links`,
      '',
      ...tournament.players
        .filter((p) => p.status !== 'withdrawn')
        .map((p) => `${p.name}: ${buildShareUrl(tournament.id, { playerId: p.id })}`),
    ];
    copyText('all-players', lines.join('\n'));
  };

  const handleLateJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setRosterError('Enter a player name before adding.');
      return;
    }
    if (tournament.pairingMode === 'team' && !partnerName.trim()) {
      setRosterError('Enter both partner names to add a new team.');
      return;
    }
    setRosterError(null);
    onAddLateJoiner({
      name: trimmed,
      partnerName: partnerName.trim() || undefined,
      gender: newGender,
    });
    setNewName('');
    setPartnerName('');
  };

  const handleSubConfirm = (playerId: string) => {
    const trimmed = subName.trim();
    if (!trimmed) return;
    onSubstitutePlayer(playerId, trimmed);
    setSubTargetId(null);
    setSubName('');
  };

  const activePlayersCount = tournament.players.filter(
    (p) => p.status !== 'withdrawn'
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1F3A]/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage tournament links, roster, and exports"
    >
      <div className="bg-white border border-[#DCE2EC] rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-[#DCE2EC] flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
            Tournament Controls
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475569] hover:text-[#0B1F3A] hover:bg-[#E9EEF5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#E9EEF5] rounded-lg">
            <button
              type="button"
              onClick={() => setTab('share')}
              className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'share'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#475569] hover:text-[#0B1F3A]'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              Live Links
            </button>
            <button
              type="button"
              onClick={() => setTab('roster')}
              className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'roster'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#475569] hover:text-[#0B1F3A]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Late Join / Drop
            </button>
            <button
              type="button"
              onClick={() => setTab('exports')}
              className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'exports'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#475569] hover:text-[#0B1F3A]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              PDF &amp; Exports
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {tab === 'share' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border border-[#DCE2EC] bg-[#F4F6F9]/70 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#0F172A]">
                      TV Big-Screen Mode
                    </span>
                    <Tv className="w-4 h-4 text-[#164194]" />
                  </div>
                  <p className="text-xs text-[#475569]">
                    High-contrast live leaderboard &amp; current courts for clubhouse displays.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTvMode();
                      }}
                      className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Launch TV View
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText('tv', buildShareUrl(tournament.id, { tv: true }))
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#DCE2EC] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#E9EEF5] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === 'tv' ? (
                        <Check className="w-3.5 h-3.5 text-[#164194]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      URL
                    </button>
                  </div>
                </div>

                <div className="border border-[#DCE2EC] bg-[#F4F6F9]/70 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#0F172A]">
                      Group Chat Broadcast
                    </span>
                    <Share2 className="w-4 h-4 text-[#164194]" />
                  </div>
                  <p className="text-xs text-[#475569]">
                    Copy all personal player links in one formatted message for WhatsApp or chat.
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyAllPlayerLinks}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {copiedId === 'all-players' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copied All Links
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy All Player Links
                      </>
                    )}
                  </button>
                </div>
              </div>

              {copiedId && (
                <Alert variant="success" compact onClose={() => setCopiedId(null)}>
                  {copiedId === 'tv'
                    ? 'TV big-screen link copied to clipboard.'
                    : copiedId === 'all-players'
                      ? 'All active player links copied to clipboard.'
                      : 'Player share link copied to clipboard.'}
                </Alert>
              )}

              <div>
                <h3 className="text-sm font-bold text-[#0F172A] mb-3">
                  Individual Live Player Links
                </h3>
                <div className="divide-y divide-[#E9EEF5] border border-[#DCE2EC] rounded-xl overflow-hidden">
                  {tournament.players.map((p) => {
                    const url = buildShareUrl(tournament.id, { playerId: p.id });
                    const isCopied = copiedId === p.id;
                    return (
                      <div
                        key={p.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#0F172A] truncate flex items-center gap-1.5">
                            <GenderTag gender={p.gender} size="sm" />
                            <span>{p.name}</span>
                            {p.status === 'withdrawn' ? (
                              <span className="text-xs font-normal text-[#DC3545]">
                                · Withdrawn
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] font-mono text-[#64748B] truncate">
                            {url}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onPreviewPlayerLink(p.id);
                            }}
                            title="Preview player portal"
                            className="w-9 h-9 rounded-lg border border-[#DCE2EC] hover:bg-[#E9EEF5] flex items-center justify-center text-[#475569] cursor-pointer"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => copyText(p.id, url)}
                            className="min-h-[36px] px-3 rounded-lg border border-[#DCE2EC] hover:bg-[#E9EEF5] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#164194]" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'roster' && (
            <>
              <form
                onSubmit={handleLateJoinSubmit}
                className="border border-[#DCE2EC] rounded-xl p-4 space-y-3 bg-[#F4F6F9]"
              >
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Add Late Joiner
                  </h3>
                </div>
                <Alert variant="info" compact>
                  Completed rounds stay locked; remaining unscored rounds automatically rebalance to include the new player.
                </Alert>
                {rosterError && (
                  <Alert
                    variant="danger"
                    compact
                    onClose={() => setRosterError(null)}
                  >
                    {rosterError}
                  </Alert>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={
                      tournament.pairingMode === 'team' ? 'Player 1 name...' : 'Player name...'
                    }
                    className="flex-1 min-w-[160px] h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#164194]"
                  />

                  {tournament.pairingMode === 'team' && (
                    <input
                      type="text"
                      value={partnerName}
                      onChange={(e) => setPartnerName(e.target.value)}
                      placeholder="Partner name..."
                      className="flex-1 min-w-[160px] h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#164194]"
                    />
                  )}

                  <div className="flex items-center gap-1 p-1 bg-white border border-[#CBD5E1] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setNewGender('M')}
                      className={`px-2.5 py-1 text-xs font-mono font-bold rounded cursor-pointer ${
                        newGender === 'M'
                          ? 'bg-[#67CEEB] text-[#0B1F3A]'
                          : 'text-[#475569]'
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewGender('F')}
                      className={`px-2.5 py-1 text-xs font-mono font-bold rounded cursor-pointer ${
                        newGender === 'F'
                          ? 'bg-[#FBA6A6] text-[#0B1F3A]'
                          : 'text-[#475569]'
                      }`}
                    >
                      F
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="h-10 px-4 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    Add &amp; Rebalance
                  </button>
                </div>
              </form>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Active Roster ({activePlayersCount})
                  </h3>
                  <span className="text-xs text-[#475569]">
                    Drop-outs keep past scores intact
                  </span>
                </div>

                <div className="divide-y divide-[#E9EEF5] border border-[#DCE2EC] rounded-xl overflow-hidden">
                  {tournament.players.map((p) => {
                    const withdrawn = p.status === 'withdrawn';
                    const isSubbing = subTargetId === p.id;
                    return (
                      <div key={p.id} className="px-4 py-3 bg-white space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 flex items-center gap-2">
                            <GenderTag gender={p.gender} size="sm" />
                            <span
                              className={`text-sm font-semibold ${
                                withdrawn ? 'line-through text-[#64748B]' : 'text-[#0F172A]'
                              }`}
                            >
                              {p.name}
                            </span>
                            {p.joinedAtRound && p.joinedAtRound > 1 && (
                              <span className="text-xs text-[#164194] font-medium">
                                Joined R{p.joinedAtRound}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {!withdrawn && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSubTargetId(isSubbing ? null : p.id);
                                  setSubName('');
                                }}
                                className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE2EC] hover:bg-[#E9EEF5] text-xs font-medium text-[#0F172A] cursor-pointer"
                              >
                                Substitute
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onToggleWithdrawPlayer(p.id)}
                              disabled={!withdrawn && activePlayersCount <= 4}
                              title={
                                !withdrawn && activePlayersCount <= 4
                                  ? 'Need at least 4 active players'
                                  : undefined
                              }
                              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                                withdrawn
                                  ? 'bg-[#0B1F3A] text-white hover:bg-[#164194]'
                                  : 'bg-[#DC3545]/10 text-[#DC3545] border border-[#DC3545]/30 hover:bg-[#DC3545]/20'
                              }`}
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                              {withdrawn ? 'Re-activate' : 'Drop Out'}
                            </button>
                          </div>
                        </div>

                        {isSubbing && (
                          <div className="flex items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={subName}
                              onChange={(e) => setSubName(e.target.value)}
                              placeholder={`Substitute name replacing ${p.name}...`}
                              className="flex-1 h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs focus:outline-none focus:ring-2 focus:ring-[#164194]"
                            />
                            <button
                              type="button"
                              onClick={() => handleSubConfirm(p.id)}
                              className="h-9 px-3 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold cursor-pointer"
                            >
                              Confirm Swap
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'exports' && (
            <div className="space-y-4">
              <div className="border border-[#DCE2EC] bg-[#F4F6F9]/50 rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Courtside PDF Score Sheets
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Printable clipboard sheets with round pairings, court numbers, and write-in score boxes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadPdfScoreSheets(tournament)}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download PDF
                </button>
              </div>

              <div className="border border-[#DCE2EC] bg-[#F4F6F9]/50 rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    PDF Standings &amp; Match Report
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Complete final rankings table plus round-by-round match scores.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadPdfResults(tournament, standings)}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download PDF
                </button>
              </div>

              <div className="border border-[#DCE2EC] bg-[#F4F6F9]/50 rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Excel Spreadsheet Export (.xlsx)
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Download standings and match scores as a multi-sheet Excel workbook.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadXlsxExport(tournament, standings)}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-[#DCE2EC] bg-white hover:bg-[#E9EEF5] text-[#0F172A] text-xs font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Export XLSX
                </button>
              </div>

              <div className="border border-[#DCE2EC] bg-[#F4F6F9]/50 rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Browser Print
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Print the active view directly from your browser.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-[#DCE2EC] bg-white hover:bg-[#E9EEF5] text-[#0F172A] text-xs font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
