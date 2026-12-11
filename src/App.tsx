import { useEffect, useMemo, useState } from 'react';
import { Alert, AlertVariant } from './components/Alert';
import { AppView, Header } from './components/Header';
import { MatchesView } from './components/MatchesView';
import { PartnerMatrixView } from './components/PartnerMatrixView';
import { PlayerLiveView } from './components/PlayerLiveView';
import { ModalTab, RosterShareModal } from './components/RosterShareModal';
import { SetupView } from './components/SetupView';
import { StandingsView } from './components/StandingsView';
import { TvLeaderboardView } from './components/TvLeaderboardView';
import { WinnerPodiumView } from './components/WinnerPodiumView';
import {
  generateInitialRounds,
  generateMexicanoNextRound,
  generateNextAmericanoRound,
  rescheduleRemainingRounds,
} from './engine/scheduler';
import { computeStandings } from './engine/standings';
import {
  createTournamentOnServer,
  deleteTournamentOnServer,
  fetchTournamentById,
  saveTournamentToServer,
  subscribeTournamentUpdates,
} from './services/api';
import {
  GenderGroup,
  PairingMode,
  Player,
  ScoringMode,
  Sport,
  Team,
  Tournament,
  TournamentFormat,
} from './types/tournament';
import { downloadPdfScoreSheets } from './utils/exports';

const STORAGE_KEY = 'courtgrid_tournaments_v1';
const ACTIVE_ID_KEY = 'courtgrid_active_id_v1';
const LEGACY_STORAGE_KEY = 'rallyround_tournaments_v1';
const LEGACY_ACTIVE_ID_KEY = 'rallyround_active_id_v1';

function normalizeTournament(raw: Tournament): Tournament {
  return {
    ...raw,
    pairingMode: raw.pairingMode ?? 'individual',
    players: raw.players ?? [],
    rounds: raw.rounds ?? [],
  };
}

function loadTournaments(): Tournament[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeTournament) : [];
  } catch {
    return [];
  }
}

function loadActiveId(): string | null {
  try {
    return (
      localStorage.getItem(ACTIVE_ID_KEY) ?? localStorage.getItem(LEGACY_ACTIVE_ID_KEY)
    );
  } catch {
    return null;
  }
}

function readUrlParams(): { tournamentId: string | null; playerId: string | null; tv: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      tournamentId: params.get('t'),
      playerId: params.get('player'),
      tv: params.get('tv') === '1',
    };
  } catch {
    return { tournamentId: null, playerId: null, tv: false };
  }
}

export default function App() {
  const initialUrl = useMemo(() => readUrlParams(), []);

  const [tournaments, setTournaments] = useState<Tournament[]>(() => loadTournaments());
  const [activeId, setActiveId] = useState<string | null>(
    () => initialUrl.tournamentId ?? loadActiveId()
  );
  const [sharedTournament, setSharedTournament] = useState<Tournament | null>(null);
  const [loadingShared, setLoadingShared] = useState<boolean>(
    Boolean(initialUrl.tournamentId)
  );

  const [view, setView] = useState<AppView>(() => {
    const id = initialUrl.tournamentId ?? loadActiveId();
    const list = loadTournaments();
    const active = list.find((t) => t.id === id);
    if (!active) return 'setup';
    return active.status === 'completed' ? 'winner' : 'matches';
  });

  const [activeRoundIndex, setActiveRoundIndex] = useState<number>(0);
  const [tvMode, setTvMode] = useState<boolean>(initialUrl.tv);
  const [previewPlayerId, setPreviewPlayerId] = useState<string | null>(
    initialUrl.playerId
  );
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalTab, setModalTab] = useState<ModalTab>('share');
  const [toastAlert, setToastAlert] = useState<{
    variant: AlertVariant;
    message: string;
  } | null>(null);

  const showToast = (variant: AlertVariant, message: string) => {
    setToastAlert({ variant, message });
  };

  useEffect(() => {
    if (!toastAlert) return;
    const timer = setTimeout(() => setToastAlert(null), 3500);
    return () => clearTimeout(timer);
  }, [toastAlert]);

  const isStandaloneShare = Boolean(initialUrl.tournamentId && (initialUrl.playerId || initialUrl.tv));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tournaments));
    } catch {
      // Ignore storage quota errors
    }
  }, [tournaments]);

  useEffect(() => {
    try {
      if (activeId && !isStandaloneShare) {
        localStorage.setItem(ACTIVE_ID_KEY, activeId);
      } else if (!activeId) {
        localStorage.removeItem(ACTIVE_ID_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [activeId, isStandaloneShare]);

  // Fetch & subscribe via SSE when an active tournament ID is present
  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;

    const loadInitial = async () => {
      const remote = await fetchTournamentById(activeId);
      if (cancelled) return;
      if (remote) {
        const normalized = normalizeTournament(remote);
        setSharedTournament(normalized);
        setTournaments((prev) => {
          const exists = prev.some((t) => t.id === normalized.id);
          if (!exists) return [normalized, ...prev];
          return prev.map((t) =>
            t.id === normalized.id && (normalized.version ?? 0) >= (t.version ?? 0)
              ? normalized
              : t
          );
        });
      }
      setLoadingShared(false);
    };
    loadInitial();

    const unsubscribe = subscribeTournamentUpdates(
      activeId,
      (updated) => {
        if (cancelled) return;
        const normalized = normalizeTournament(updated);
        setSharedTournament(normalized);
        setTournaments((prev) => {
          const exists = prev.some((t) => t.id === normalized.id);
          if (!exists) return [normalized, ...prev];
          return prev.map((t) => {
            if (t.id !== normalized.id) return t;
            if ((normalized.version ?? 0) >= (t.version ?? 0)) {
              return normalized;
            }
            return t;
          });
        });
      },
      () => {
        if (cancelled) return;
        setSharedTournament(null);
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [activeId]);

  const activeTournament = useMemo(() => {
    const localMatch = tournaments.find((t) => t.id === activeId);
    if (localMatch && sharedTournament && sharedTournament.id === activeId) {
      return (sharedTournament.version ?? 0) > (localMatch.version ?? 0)
        ? sharedTournament
        : localMatch;
    }
    return localMatch ?? (sharedTournament?.id === activeId ? sharedTournament : null);
  }, [tournaments, sharedTournament, activeId]);

  const standings = useMemo(
    () => (activeTournament ? computeStandings(activeTournament) : []),
    [activeTournament]
  );

  const commitTournamentUpdate = (
    tournamentId: string,
    updater: (prev: Tournament) => Tournament
  ) => {
    let updatedRef: Tournament | null = null;
    setTournaments((prev) =>
      prev.map((t) => {
        if (t.id !== tournamentId) return t;
        const next = updater(t);
        updatedRef = {
          ...next,
          updatedAt: Date.now(),
          version: (t.version ?? 1) + 1,
        };
        return updatedRef;
      })
    );
    if (updatedRef) {
      saveTournamentToServer(updatedRef);
    }
  };

  const handleStartTournament = (params: {
    name: string;
    sport: Sport;
    format: TournamentFormat;
    pairingMode: PairingMode;
    courts: number;
    pointsPerMatch: number;
    scoringMode: ScoringMode;
    totalRounds: number;
    players: Player[];
    teams?: Team[];
  }) => {
    const id = `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const rounds = generateInitialRounds({
      players: params.players,
      teams: params.teams,
      pairingMode: params.pairingMode,
      format: params.format,
      courts: params.courts,
      totalRounds: params.totalRounds,
      seed: Date.now(),
    });

    const newTournament: Tournament = {
      id,
      name: params.name,
      sport: params.sport,
      format: params.format,
      pairingMode: params.pairingMode,
      courts: params.courts,
      pointsPerMatch: params.pointsPerMatch,
      scoringMode: params.scoringMode,
      totalRounds: params.totalRounds,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      version: 1,
      players: params.players,
      teams: params.teams,
      rounds,
      status: 'active',
    };

    setTournaments((prev) => [newTournament, ...prev]);
    setActiveId(id);
    setActiveRoundIndex(0);
    setPreviewPlayerId(null);
    setTvMode(false);
    setView('matches');
    createTournamentOnServer(newTournament);
    showToast('success', `Started "${newTournament.name}" with ${rounds.length} rounds.`);
  };

  const handleUpdateScore = (
    roundNumber: number,
    matchId: string,
    scoreA: number | null,
    scoreB: number | null
  ) => {
    if (!activeId) return;
    commitTournamentUpdate(activeId, (t) => ({
      ...t,
      rounds: t.rounds.map((r) => {
        if (r.roundNumber !== roundNumber) return r;
        return {
          ...r,
          matches: r.matches.map((m) =>
            m.id === matchId ? { ...m, scoreA, scoreB } : m
          ),
        };
      }),
    }));
  };

  const handleGenerateNextMexicanoRound = () => {
    if (!activeTournament) return;
    const nextRound = generateMexicanoNextRound(
      activeTournament.players,
      activeTournament.rounds,
      standings,
      activeTournament.courts,
      activeTournament.pairingMode,
      activeTournament.teams
    );
    const nextIdx = activeTournament.rounds.length;

    commitTournamentUpdate(activeTournament.id, (t) => ({
      ...t,
      totalRounds: Math.max(t.totalRounds, t.rounds.length + 1),
      rounds: [...t.rounds, nextRound],
    }));
    setActiveRoundIndex(nextIdx);
    showToast('success', `Generated Round ${nextRound.roundNumber} from live rankings.`);
  };

  const handleAddAmericanoExtraRound = () => {
    if (!activeTournament) return;
    const nextRound = generateNextAmericanoRound(
      activeTournament.players,
      activeTournament.rounds,
      activeTournament.courts,
      activeTournament.pairingMode,
      activeTournament.teams
    );
    const nextIdx = activeTournament.rounds.length;

    commitTournamentUpdate(activeTournament.id, (t) => ({
      ...t,
      totalRounds: t.rounds.length + 1,
      rounds: [...t.rounds, nextRound],
    }));
    setActiveRoundIndex(nextIdx);
    showToast('info', `Added Round ${nextRound.roundNumber} to the schedule.`);
  };

  const handleAddLateJoiner = (params: {
    name: string;
    partnerName?: string;
    gender?: GenderGroup;
  }) => {
    if (!activeTournament) return;

    const currentRoundNum = activeRoundIndex + 1;
    const ts = Date.now();

    commitTournamentUpdate(activeTournament.id, (t) => {
      let nextPlayers = [...t.players];
      let nextTeams = t.teams ? [...t.teams] : undefined;

      if (t.pairingMode === 'team' && params.partnerName) {
        const teamId = `team-${ts}-${Math.random().toString(36).slice(2, 5)}`;
        const p1: Player = {
          id: `p-${ts}-a`,
          name: params.name,
          teamId,
          status: 'active',
          joinedAtRound: currentRoundNum,
        };
        const p2: Player = {
          id: `p-${ts}-b`,
          name: params.partnerName,
          teamId,
          status: 'active',
          joinedAtRound: currentRoundNum,
        };
        nextPlayers = [...nextPlayers, p1, p2];
        nextTeams = [
          ...(nextTeams ?? []),
          {
            id: teamId,
            name: `${params.name} & ${params.partnerName}`,
            playerIds: [p1.id, p2.id],
            status: 'active',
            joinedAtRound: currentRoundNum,
          },
        ];
      } else {
        const newPlayer: Player = {
          id: `p-${ts}-${Math.random().toString(36).slice(2, 6)}`,
          name: params.name,
          gender: params.gender,
          status: 'active',
          joinedAtRound: currentRoundNum,
        };
        nextPlayers = [...nextPlayers, newPlayer];
      }

      const updated: Tournament = {
        ...t,
        players: nextPlayers,
        teams: nextTeams,
      };
      const rebuiltRounds = rescheduleRemainingRounds(updated, computeStandings(updated));
      return {
        ...updated,
        rounds: rebuiltRounds,
      };
    });
    showToast('success', `Added ${params.name} and rebalanced upcoming rounds.`);
  };

  const handleToggleWithdrawPlayer = (playerId: string) => {
    if (!activeTournament) return;
    const targetPlayer = activeTournament.players.find((p) => p.id === playerId);
    const willWithdraw = targetPlayer?.status !== 'withdrawn';

    commitTournamentUpdate(activeTournament.id, (t) => {
      const target = t.players.find((p) => p.id === playerId);
      const nextStatus: 'active' | 'withdrawn' =
        target?.status === 'withdrawn' ? 'active' : 'withdrawn';

      const nextPlayers = t.players.map((p) => {
        if (t.pairingMode === 'team' && target?.teamId && p.teamId === target.teamId) {
          return { ...p, status: nextStatus };
        }
        return p.id === playerId ? { ...p, status: nextStatus } : p;
      });

      const nextTeams = t.teams?.map((team) =>
        target?.teamId && team.id === target.teamId
          ? { ...team, status: nextStatus }
          : team
      );

      const updated: Tournament = {
        ...t,
        players: nextPlayers,
        teams: nextTeams,
      };
      const rebuiltRounds = rescheduleRemainingRounds(updated, computeStandings(updated));
      return {
        ...updated,
        rounds: rebuiltRounds,
      };
    });
    showToast(
      willWithdraw ? 'warning' : 'success',
      willWithdraw
        ? `${targetPlayer?.name ?? 'Player'} marked withdrawn; remaining rounds updated.`
        : `${targetPlayer?.name ?? 'Player'} re-activated for upcoming rounds.`
    );
  };

  const handleSubstitutePlayer = (playerId: string, newName: string) => {
    if (!activeTournament) return;

    commitTournamentUpdate(activeTournament.id, (t) => {
      const nextPlayers = t.players.map((p) =>
        p.id === playerId ? { ...p, name: newName } : p
      );
      const nextTeams = t.teams?.map((team) => {
        if (!team.playerIds.includes(playerId)) return team;
        const p1 = nextPlayers.find((p) => p.id === team.playerIds[0])?.name ?? 'P1';
        const p2 = nextPlayers.find((p) => p.id === team.playerIds[1])?.name ?? 'P2';
        return { ...team, name: `${p1} & ${p2}` };
      });
      return {
        ...t,
        players: nextPlayers,
        teams: nextTeams,
      };
    });
    showToast('info', `Substituted player with ${newName}.`);
  };

  const handleCrownWinner = () => {
    if (!activeTournament) return;
    commitTournamentUpdate(activeTournament.id, (t) => ({
      ...t,
      status: 'completed',
      completedAt: t.completedAt ?? Date.now(),
    }));
    setView('winner');
    showToast('success', 'Tournament finalized! Winner podium ready.');
  };

  const handleResumeTournament = (id: string) => {
    const found = tournaments.find((t) => t.id === id);
    if (!found) return;
    setActiveId(id);
    const firstPendingIdx = found.rounds.findIndex((r) =>
      r.matches.some((m) => m.scoreA === null || m.scoreB === null)
    );
    setActiveRoundIndex(firstPendingIdx >= 0 ? firstPendingIdx : 0);
    setView(found.status === 'completed' ? 'winner' : 'matches');
    // Ensure server has a copy for share links
    createTournamentOnServer(found);
  };

  const handleDeleteTournament = (id: string) => {
    setTournaments((prev) => prev.filter((t) => t.id !== id));
    deleteTournamentOnServer(id);
    if (activeId === id) {
      setActiveId(null);
      setView('setup');
    }
    showToast('danger', 'Tournament deleted.');
  };

  const handleHeaderPrimaryAction = () => {
    if (!activeTournament) {
      setView('setup');
      return;
    }
    if (activeTournament.status === 'completed') {
      setView('winner');
    } else {
      handleCrownWinner();
    }
  };

  // Loading state for deep-linked shared player or TV URLs
  if (loadingShared && !activeTournament) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
        <div className="max-w-sm w-full">
          <Alert variant="info" title="Connecting...">
            Loading live tournament data.
          </Alert>
        </div>
      </div>
    );
  }

  // Missing shared tournament
  if (initialUrl.tournamentId && !activeTournament && !loadingShared) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
        <div className="bg-white border border-[#DCE2EC] rounded-xl p-6 max-w-md w-full space-y-4">
          <Alert variant="danger" title="Tournament not found">
            This live link may have expired or been deleted by the organizer.
          </Alert>
          <button
            type="button"
            onClick={() => {
              window.history.replaceState({}, '', window.location.pathname);
              setPreviewPlayerId(null);
              setTvMode(false);
              setActiveId(null);
              setView('setup');
            }}
            className="w-full px-4 py-2.5 rounded-lg bg-[#0B1F3A] hover:bg-[#071426] text-white text-sm font-semibold cursor-pointer"
          >
            Create New Tournament
          </button>
        </div>
      </div>
    );
  }

  // TV / Big-Screen Mode
  if (tvMode && activeTournament) {
    return (
      <TvLeaderboardView
        tournament={activeTournament}
        standings={standings}
        isStandalone={initialUrl.tv}
        onExitTvMode={() => setTvMode(false)}
      />
    );
  }

  // Personal Live Player Portal
  if (previewPlayerId && activeTournament) {
    return (
      <PlayerLiveView
        tournament={activeTournament}
        standings={standings}
        playerId={previewPlayerId}
        onBackToOrganizer={
          initialUrl.playerId ? undefined : () => setPreviewPlayerId(null)
        }
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-[#0F172A]">
      <Header
        activeView={view}
        hasTournament={Boolean(activeTournament)}
        isCompleted={activeTournament?.status === 'completed'}
        onNavigate={(nextView) => setView(nextView)}
        onPrimaryAction={handleHeaderPrimaryAction}
      />

      <main className="flex-1">
        {view === 'setup' || !activeTournament ? (
          <SetupView
            existingTournaments={tournaments}
            activeTournamentId={activeId}
            onStartTournament={handleStartTournament}
            onResumeTournament={handleResumeTournament}
            onDeleteTournament={handleDeleteTournament}
          />
        ) : view === 'matches' ? (
          <MatchesView
            tournament={activeTournament}
            standings={standings}
            activeRoundIndex={activeRoundIndex}
            onSelectRound={setActiveRoundIndex}
            onUpdateScore={handleUpdateScore}
            onGenerateNextMexicanoRound={handleGenerateNextMexicanoRound}
            onAddAmericanoExtraRound={handleAddAmericanoExtraRound}
            onCrownWinner={handleCrownWinner}
            onOpenFullStandings={() => setView('standings')}
            onOpenModal={(tab) => {
              setModalTab(tab);
              setModalOpen(true);
            }}
            onOpenTvMode={() => setTvMode(true)}
            onDownloadScoreSheets={() => downloadPdfScoreSheets(activeTournament)}
          />
        ) : view === 'standings' ? (
          <StandingsView tournament={activeTournament} standings={standings} />
        ) : view === 'matrix' ? (
          <PartnerMatrixView tournament={activeTournament} />
        ) : (
          <WinnerPodiumView
            tournament={activeTournament}
            standings={standings}
            onBackToMatches={() => setView('matches')}
            onNewTournament={() => setView('setup')}
          />
        )}
      </main>

      <footer className="bg-[#0B1F3A] border-t border-[#164194]/40 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 text-center text-xs font-medium text-white/85">
          &copy; {new Date().getFullYear()} @surffire. All rights reserved.
        </div>
      </footer>

      {activeTournament && (
        <RosterShareModal
          isOpen={modalOpen}
          initialTab={modalTab}
          tournament={activeTournament}
          standings={standings}
          onClose={() => setModalOpen(false)}
          onAddLateJoiner={handleAddLateJoiner}
          onToggleWithdrawPlayer={handleToggleWithdrawPlayer}
          onSubstitutePlayer={handleSubstitutePlayer}
          onOpenTvMode={() => setTvMode(true)}
          onPreviewPlayerLink={(pid) => setPreviewPlayerId(pid)}
        />
      )}

      {toastAlert && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-50 no-print">
          <Alert
            variant={toastAlert.variant}
            onClose={() => setToastAlert(null)}
            className="shadow-lg"
          >
            {toastAlert.message}
          </Alert>
        </div>
      )}
    </div>
  );
}
