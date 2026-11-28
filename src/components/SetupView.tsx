import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Minus,
  Plus,
  Shuffle,
  Trash2,
  Trophy,
  UserPlus,
} from 'lucide-react';
import {
  estimateTournamentDuration,
  SPORT_PRESETS,
} from '../data/sports';
import {
  analyzeScheduleCoverage,
  generateInitialRounds,
  getEffectiveCourtsForSetup,
  getRecommendedRounds,
} from '../engine/scheduler';
import {
  GenderGroup,
  PairingMode,
  Player,
  ScoringMode,
  Sport,
  Team,
  Tournament,
  TournamentFormat,
} from '../types/tournament';
import { Alert } from './Alert';
import { SportIcon } from './SportIcon';

interface SetupViewProps {
  existingTournaments: Tournament[];
  activeTournamentId: string | null;
  onStartTournament: (params: {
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
  }) => void;
  onResumeTournament: (id: string) => void;
  onDeleteTournament: (id: string) => void;
}

export const SetupView: React.FC<SetupViewProps> = ({
  existingTournaments,
  activeTournamentId,
  onStartTournament,
  onResumeTournament,
  onDeleteTournament,
}) => {
  const [sport, setSport] = useState<Sport>('padel');
  const [format, setFormat] = useState<TournamentFormat>('americano');
  const [pairingMode, setPairingMode] = useState<PairingMode>('individual');
  const [tournamentName, setTournamentName] = useState<string>('');
  const [courts, setCourts] = useState<number>(2);
  const [pointsPerMatch, setPointsPerMatch] = useState<number>(24);
  const [scoringMode, setScoringMode] = useState<ScoringMode>('fixed_total');
  const [customRounds, setCustomRounds] = useState<number | null>(null);

  const [players, setPlayers] = useState<Player[]>([]);
  const [newPlayerName, setNewPlayerName] = useState<string>('');
  const [newPlayerPartner, setNewPlayerPartner] = useState<string>('');
  const [newPlayerGender, setNewPlayerGender] = useState<GenderGroup>('M');
  const [bulkMode, setBulkMode] = useState<boolean>(false);
  const [bulkText, setBulkText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const derivedTeams: Team[] = useMemo(() => {
    if (pairingMode !== 'team') return [];
    const list: Team[] = [];
    for (let i = 0; i + 1 < players.length; i += 2) {
      const p1 = players[i];
      const p2 = players[i + 1];
      list.push({
        id: `team-${i / 2 + 1}`,
        name: `${p1.name} & ${p2.name}`,
        playerIds: [p1.id, p2.id],
      });
    }
    return list;
  }, [pairingMode, players]);

  const menCount = useMemo(
    () => players.filter((p) => p.gender !== 'F').length,
    [players]
  );
  const womenCount = useMemo(
    () => players.filter((p) => p.gender === 'F').length,
    [players]
  );

  const sportPreset = SPORT_PRESETS[sport];
  const effectiveCourts = getEffectiveCourtsForSetup(
    players,
    courts,
    pairingMode,
    derivedTeams
  );
  const recommendedRounds = getRecommendedRounds(
    players.length,
    effectiveCourts,
    pairingMode,
    menCount,
    womenCount,
    derivedTeams.length
  );
  const targetRounds =
    customRounds ??
    (format === 'americano' ? recommendedRounds : Math.max(5, recommendedRounds));

  const realMaxCourts = useMemo(() => {
    if (pairingMode === 'team') return Math.floor(derivedTeams.length / 2);
    if (pairingMode === 'mixed') {
      return Math.min(Math.floor(menCount / 2), Math.floor(womenCount / 2));
    }
    return Math.floor(players.length / 4);
  }, [pairingMode, derivedTeams.length, menCount, womenCount, players.length]);

  const filledCourts = Math.min(courts, realMaxCourts);
  const durationEstimate = useMemo(
    () =>
      estimateTournamentDuration({
        sport,
        pointsPerMatch: Math.max(4, pointsPerMatch),
        scoringMode,
        rounds: targetRounds,
        courts: Math.max(1, filledCourts || courts),
        totalMatches: targetRounds * Math.max(1, filledCourts || courts),
      }),
    [sport, pointsPerMatch, scoringMode, targetRounds, filledCourts, courts]
  );

  const canGenerate =
    pairingMode === 'team'
      ? derivedTeams.length >= 2
      : pairingMode === 'mixed'
        ? menCount >= 2 && womenCount >= 2
        : players.length >= 4;

  const previewCoverage = useMemo(() => {
    if (!canGenerate || format !== 'americano') return null;
    const sampleRounds = generateInitialRounds({
      players,
      teams: derivedTeams,
      pairingMode,
      format: 'americano',
      courts: effectiveCourts,
      totalRounds: targetRounds,
      seed: 1337,
    });
    return analyzeScheduleCoverage(sampleRounds, players, pairingMode, derivedTeams);
  }, [canGenerate, format, players, derivedTeams, pairingMode, effectiveCourts, targetRounds]);

  const handleSelectSport = (nextSport: Sport) => {
    setSport(nextSport);
    setPointsPerMatch(SPORT_PRESETS[nextSport].defaultPoints);
  };

  const handleAddPlayer = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newPlayerName.trim();
    if (!trimmed) return;

    if (pairingMode === 'team') {
      const p2 = newPlayerPartner.trim();
      if (!p2) {
        setErrorMsg('Enter both partner names to add a team.');
        return;
      }
      setPlayers((prev) => {
        const next = [...prev];
        for (let i = 0; i + 1 < next.length; i += 2) {
          if (!next[i].name.trim() && !next[i + 1].name.trim()) {
            next[i] = { ...next[i], name: trimmed };
            next[i + 1] = { ...next[i + 1], name: p2 };
            return next;
          }
        }
        const ts = Date.now();
        return [
          ...next,
          {
            id: `p-${ts}-a-${Math.random().toString(36).slice(2, 5)}`,
            name: trimmed,
            gender: 'M',
          },
          {
            id: `p-${ts}-b-${Math.random().toString(36).slice(2, 5)}`,
            name: p2,
            gender: 'F',
          },
        ];
      });
      setNewPlayerName('');
      setNewPlayerPartner('');
      setCustomRounds(null);
      setErrorMsg(null);
      return;
    }

    const parts = trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const existingNames = new Set(
      players.map((p) => p.name.trim().toLowerCase()).filter(Boolean)
    );
    const toInsert: string[] = [];
    parts.forEach((part) => {
      if (existingNames.has(part.toLowerCase())) return;
      existingNames.add(part.toLowerCase());
      toInsert.push(part);
    });

    if (toInsert.length > 0) {
      setPlayers((prev) => {
        const next = [...prev];
        let insertIdx = 0;
        for (let i = 0; i < next.length && insertIdx < toInsert.length; i++) {
          if (!next[i].name.trim()) {
            next[i] = {
              ...next[i],
              name: toInsert[insertIdx++],
              gender: pairingMode === 'mixed' ? newPlayerGender : next[i].gender,
            };
          }
        }
        while (insertIdx < toInsert.length) {
          const idx = next.length;
          next.push({
            id: `p-${Date.now()}-${insertIdx}-${Math.random().toString(36).slice(2, 6)}`,
            name: toInsert[insertIdx++],
            gender:
              pairingMode === 'mixed'
                ? newPlayerGender
                : idx % 2 === 0
                  ? 'M'
                  : 'F',
          });
        }
        return next;
      });
      setCustomRounds(null);
      setErrorMsg(null);
    }
    setNewPlayerName('');
  };

  const handleApplyBulkPaste = () => {
    const names = bulkText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const uniqueNames: string[] = [];
    const seen = new Set<string>();
    for (const name of names) {
      const key = name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        uniqueNames.push(name);
      }
    }

    if (uniqueNames.length < 4) {
      setErrorMsg('Please enter at least 4 unique player names.');
      return;
    }

    setPlayers(
      uniqueNames.map((name, idx) => ({
        id: `p-${Date.now()}-${idx}`,
        name,
        gender: idx % 2 === 0 ? 'M' : 'F',
      }))
    );
    setCustomRounds(null);
    setBulkText('');
    setBulkMode(false);
    setErrorMsg(null);
  };

  const handleRemovePlayer = (id: string) => {
    setPlayers((prev) => prev.filter((p) => p.id !== id));
    setCustomRounds(null);
  };

  const handleRemoveTeam = (teamIdx: number) => {
    const start = teamIdx * 2;
    setPlayers((prev) => prev.filter((_, idx) => idx !== start && idx !== start + 1));
    setCustomRounds(null);
  };

  const handleUpdatePlayerName = (id: string, name: string) => {
    setPlayers((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p)));
  };

  const handleToggleGender = (id: string) => {
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, gender: p.gender === 'F' ? 'M' : 'F' } : p
      )
    );
    setCustomRounds(null);
  };

  const handleLoadSample = (count: 4 | 5 | 8 | 12) => {
    setPlayers(
      Array.from({ length: count }, (_, i) => ({
        id: `p-${Date.now()}-${i}`,
        name: '',
        gender: i % 2 === 0 ? 'M' : 'F',
      }))
    );
    if (count === 12 && courts < 3) {
      setCourts(3);
    }
    setCustomRounds(null);
    setErrorMsg(null);
  };

  const handleShuffleOrder = () => {
    setPlayers((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
  };

  const handleSubmit = () => {
    const blankCount = players.filter((p) => p.name.trim().length === 0).length;
    if (blankCount > 0) {
      setErrorMsg(
        `Please fill in all player names (${blankCount} blank) or remove unused slots.`
      );
      return;
    }

    const cleanedPlayers = players
      .map((p) => ({ ...p, name: p.name.trim() }))
      .filter((p) => p.name.length > 0);

    if (pairingMode === 'team') {
      if (cleanedPlayers.length < 4 || derivedTeams.length < 2) {
        setErrorMsg('Fixed Teams mode requires at least 2 full teams (4 players).');
        return;
      }
    } else if (pairingMode === 'mixed') {
      const m = cleanedPlayers.filter((p) => p.gender !== 'F').length;
      const f = cleanedPlayers.filter((p) => p.gender === 'F').length;
      if (m < 2 || f < 2) {
        setErrorMsg('Mixed mode requires at least 2 Men (M) and 2 Women (F).');
        return;
      }
    } else if (cleanedPlayers.length < 4) {
      setErrorMsg('Add at least 4 players to start a doubles tournament.');
      return;
    }

    if (pointsPerMatch < 4 || pointsPerMatch > 200) {
      setErrorMsg('Points per match must be between 4 and 200.');
      return;
    }

    const modeTag =
      pairingMode === 'team' ? 'Team ' : pairingMode === 'mixed' ? 'Mixed ' : '';
    const defaultName = `${sportPreset.label} ${modeTag}${
      format === 'americano' ? 'Americano' : 'Mexicano'
    }`;

    const finalTeams =
      pairingMode === 'team'
        ? derivedTeams.map((t) => ({
            ...t,
            name: `${cleanedPlayers.find((p) => p.id === t.playerIds[0])?.name ?? 'P1'} & ${
              cleanedPlayers.find((p) => p.id === t.playerIds[1])?.name ?? 'P2'
            }`,
          }))
        : undefined;

    const finalPlayers = cleanedPlayers.map((p) => {
      if (pairingMode !== 'team') return p;
      const team = finalTeams?.find((t) => t.playerIds.includes(p.id));
      return team ? { ...p, teamId: team.id } : p;
    });

    onStartTournament({
      name: tournamentName.trim() || defaultName,
      sport,
      format,
      pairingMode,
      courts,
      pointsPerMatch,
      scoringMode,
      totalRounds: targetRounds,
      players: finalPlayers,
      teams: finalTeams,
    });
  };

  const restingPerRound =
    pairingMode === 'team'
      ? Math.max(0, derivedTeams.length - filledCourts * 2) * 2
      : Math.max(0, players.length - filledCourts * 4);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="max-w-3xl mb-8">
        <p className="text-xs font-bold uppercase tracking-widest text-[#164194] mb-2">
          Tournament Builder · Americano, Mexicano, Team &amp; Mixed
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-[#0B1F3A] text-balance">
          Set your courts, points, and players. We generate every round.
        </h1>
        <p className="mt-2.5 text-base text-[#475569] leading-relaxed">
          Automatic schedules for individual, fixed-team, or mixed rotations across padel, pickleball, tennis, and badminton.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card 1: Name, Sport, Format, Pairing Mode */}
          <section className="bg-white border border-[#DCE2EC] rounded-xl p-6 space-y-6 shadow-2xs">
            <div>
              <label
                htmlFor="tournament-name"
                className="block text-sm font-semibold text-[#0B1F3A] mb-2"
              >
                Tournament Name
              </label>
              <input
                id="tournament-name"
                type="text"
                value={tournamentName}
                onChange={(e) => setTournamentName(e.target.value)}
                placeholder={`${sportPreset.label} ${
                  pairingMode === 'team' ? 'Team ' : pairingMode === 'mixed' ? 'Mixed ' : ''
                }${format === 'americano' ? 'Americano' : 'Mexicano'}`}
                className="w-full h-11 px-3.5 rounded-lg border border-[#CBD5E1] bg-[#F4F6F9] text-[#0F172A] placeholder:text-[#64748B] text-sm focus:outline-none focus:ring-2 focus:ring-[#164194] focus:border-[#164194] focus:bg-white transition-colors"
              />
            </div>

            {/* Sport */}
            <div>
              <span className="block text-sm font-semibold text-[#0B1F3A] mb-2">
                Sport
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 bg-[#E9EEF5] rounded-lg">
                {(Object.keys(SPORT_PRESETS) as Sport[]).map((key) => {
                  const active = sport === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectSport(key)}
                      className={`min-h-[42px] px-3 py-2 text-sm font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-2 ${
                        active
                          ? 'bg-[#0B1F3A] text-white shadow-xs'
                          : 'text-[#475569] hover:text-[#0B1F3A]'
                      }`}
                    >
                      <SportIcon
                        sport={key}
                        className={`w-4 h-4 shrink-0 ${active ? 'text-[#F5B700]' : 'text-[#164194]'}`}
                      />
                      <span>{SPORT_PRESETS[key].label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-[#475569]">{sportPreset.description}</p>
            </div>

            {/* Format */}
            <div>
              <span className="block text-sm font-semibold text-[#0B1F3A] mb-2">
                Competition Format
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setFormat('americano');
                    setCustomRounds(null);
                  }}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    format === 'americano'
                      ? 'border-[#164194] bg-[#E9EEF5]/65 ring-1 ring-[#164194]'
                      : 'border-[#DCE2EC] bg-white hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold uppercase tracking-wide text-base text-[#0B1F3A]">
                      Americano
                    </span>
                    {format === 'americano' && (
                      <Check className="w-4 h-4 text-[#164194] shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                    Rotate partners each round
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFormat('mexicano');
                    setCustomRounds(null);
                  }}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    format === 'mexicano'
                      ? 'border-[#164194] bg-[#E9EEF5]/65 ring-1 ring-[#164194]'
                      : 'border-[#DCE2EC] bg-white hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold uppercase tracking-wide text-base text-[#0B1F3A]">
                      Mexicano
                    </span>
                    {format === 'mexicano' && (
                      <Check className="w-4 h-4 text-[#164194] shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                    Skill-based matching
                  </p>
                </button>
              </div>
            </div>

            {/* Pairing Mode */}
            <div>
              <span className="block text-sm font-semibold text-[#0B1F3A] mb-2">
                Pairing Division
              </span>
              <div className="grid grid-cols-3 gap-2 p-1 bg-[#E9EEF5] rounded-lg">
                {(
                  [
                    { id: 'individual', label: 'Individual' },
                    { id: 'team', label: 'Fixed Teams' },
                    { id: 'mixed', label: 'Mixed (M/F)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPairingMode(item.id);
                      setCustomRounds(null);
                      setErrorMsg(null);
                    }}
                    className={`min-h-[40px] px-3 py-2 text-xs sm:text-sm font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                      pairingMode === item.id
                        ? 'bg-[#0B1F3A] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#0B1F3A]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-[#475569]">
                {pairingMode === 'individual'
                  ? 'Every player rotates partners and keeps an individual score.'
                  : pairingMode === 'team'
                    ? 'Pairs stay together as fixed teams for the whole tournament.'
                    : 'Every match pairs 1 Male + 1 Female per side.'}
              </p>
            </div>
          </section>

          {/* Card 2: Courts & Points */}
          <section className="bg-white border border-[#DCE2EC] rounded-xl p-6 space-y-6 shadow-2xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label
                  htmlFor="courts-input"
                  className="block text-sm font-semibold text-[#0B1F3A] mb-2"
                >
                  Available Courts
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCourts((c) => Math.max(1, c - 1));
                      setCustomRounds(null);
                    }}
                    disabled={courts <= 1}
                    aria-label="Decrease courts"
                    className="w-11 h-11 rounded-lg border border-[#CBD5E1] bg-white flex items-center justify-center text-[#0F172A] hover:bg-[#E9EEF5] disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="flex-1 h-11 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9] flex items-center justify-center gap-1.5 px-2">
                    <input
                      id="courts-input"
                      type="number"
                      min={1}
                      max={50}
                      value={courts}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!Number.isNaN(val)) {
                          setCourts(Math.max(1, Math.min(50, val)));
                          setCustomRounds(null);
                        }
                      }}
                      aria-label="Number of available courts"
                      className="w-12 bg-transparent text-center font-mono text-base font-bold text-[#0B1F3A] tabular-nums focus:outline-none"
                    />
                    <span className="font-mono text-sm font-semibold text-[#475569]">
                      {courts === 1 ? 'Court' : 'Courts'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCourts((c) => Math.min(50, c + 1));
                      setCustomRounds(null);
                    }}
                    disabled={courts >= 50}
                    aria-label="Increase courts"
                    className="w-11 h-11 rounded-lg border border-[#CBD5E1] bg-white flex items-center justify-center text-[#0F172A] hover:bg-[#E9EEF5] disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-[#475569]">
                  {players.length === 0
                    ? `Add ${pairingMode === 'team' ? 'teams' : 'players'} below (4 players per court)`
                    : `${realMaxCourts} ${realMaxCourts === 1 ? 'court' : 'courts'} fillable with current roster`}
                </p>
                {players.length > 0 && filledCourts < courts && (
                  <Alert variant="info" compact className="mt-2">
                    {courts} courts selected — add{' '}
                    {pairingMode === 'team'
                      ? `${Math.max(0, courts * 2 - derivedTeams.length)} more ${
                          courts * 2 - derivedTeams.length === 1 ? 'team' : 'teams'
                        }`
                      : pairingMode === 'mixed'
                        ? `${Math.max(0, courts * 2 - menCount)}M & ${Math.max(
                            0,
                            courts * 2 - womenCount
                          )}F more`
                        : `${Math.max(0, courts * 4 - players.length)} more players`}{' '}
                    to fill all {courts} courts ({filledCourts}{' '}
                    {filledCourts === 1 ? 'court' : 'courts'} active right now).
                  </Alert>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-semibold text-[#0B1F3A]">
                    {format === 'americano' ? 'Total Rounds' : 'Target Rounds'}
                  </label>
                  {customRounds !== null && (
                    <button
                      type="button"
                      onClick={() => setCustomRounds(null)}
                      className="text-xs font-semibold text-[#164194] hover:underline cursor-pointer"
                    >
                      Reset to {recommendedRounds}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomRounds(Math.max(1, targetRounds - 1))}
                    disabled={targetRounds <= 1}
                    aria-label="Decrease rounds"
                    className="w-11 h-11 rounded-lg border border-[#CBD5E1] bg-white flex items-center justify-center text-[#0F172A] hover:bg-[#E9EEF5] disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="flex-1 h-11 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9] flex items-center justify-center font-mono text-base font-bold text-[#0B1F3A] tabular-nums">
                    {targetRounds} {targetRounds === 1 ? 'Round' : 'Rounds'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCustomRounds(Math.min(30, targetRounds + 1))}
                    disabled={targetRounds >= 30}
                    aria-label="Increase rounds"
                    className="w-11 h-11 rounded-lg border border-[#CBD5E1] bg-white flex items-center justify-center text-[#0F172A] hover:bg-[#E9EEF5] disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-[#475569]">
                  {format === 'americano'
                    ? `Recommended: ${recommendedRounds} rounds for full rotation`
                    : 'Extra rounds can be added while playing'}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E9EEF5]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <label className="text-sm font-semibold text-[#0B1F3A]">
                  Points per Match
                </label>
                <div className="flex items-center gap-1 p-0.5 bg-[#E9EEF5] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setScoringMode('fixed_total')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      scoringMode === 'fixed_total'
                        ? 'bg-[#0B1F3A] text-white'
                        : 'text-[#475569] hover:text-[#0B1F3A]'
                    }`}
                  >
                    Fixed Total
                  </button>
                  <button
                    type="button"
                    onClick={() => setScoringMode('target_score')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      scoringMode === 'target_score'
                        ? 'bg-[#0B1F3A] text-white'
                        : 'text-[#475569] hover:text-[#0B1F3A]'
                    }`}
                  >
                    First to Target
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {sportPreset.pointOptions.map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => setPointsPerMatch(pts)}
                    className={`min-h-[42px] px-4 rounded-lg font-mono text-sm font-semibold tabular-nums border transition-colors cursor-pointer ${
                      pointsPerMatch === pts
                        ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                        : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:border-[#164194]'
                    }`}
                  >
                    {pts} pts
                  </button>
                ))}
                <div className="flex items-center gap-2 ml-auto">
                  <span className="text-xs text-[#475569]">Custom:</span>
                  <input
                    type="number"
                    min={4}
                    max={200}
                    value={pointsPerMatch}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val)) setPointsPerMatch(val);
                    }}
                    aria-label="Custom points per match"
                    className="w-20 h-[42px] px-3 rounded-lg border border-[#CBD5E1] bg-[#F4F6F9] font-mono text-sm font-semibold text-center text-[#0F172A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#164194] focus:bg-white"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Card 3: Player / Team Roster */}
          <section className="bg-white border border-[#DCE2EC] rounded-xl p-6 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#0B1F3A]">
                  {pairingMode === 'team'
                    ? `Teams (${derivedTeams.length})`
                    : `Players (${players.length})`}
                </h2>
                <p className="text-xs text-[#475569] flex items-center gap-2 mt-0.5">
                  {pairingMode === 'mixed' ? (
                    <>
                      <span className="font-mono font-bold bg-[#67CEEB] text-[#0B1F3A] px-1.5 py-0.5 rounded-[4px]">
                        {menCount} M
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-bold bg-[#FBA6A6] text-[#0B1F3A] px-1.5 py-0.5 rounded-[4px]">
                        {womenCount} F
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Minimum 2 M and 2 F</span>
                    </>
                  ) : pairingMode === 'team' ? (
                    'Minimum 2 fixed teams (4 players)'
                  ) : (
                    'Odd or even counts supported · Minimum 4 players'
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleShuffleOrder}
                  className="min-h-[36px] px-3 text-xs font-semibold text-[#0B1F3A] bg-[#E9EEF5] hover:bg-[#DCE2EC] rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#164194]" />
                  Shuffle
                </button>
                {pairingMode !== 'team' && (
                  <button
                    type="button"
                    onClick={() => setBulkMode((v) => !v)}
                    className="min-h-[36px] px-3 text-xs font-semibold text-[#0B1F3A] bg-[#E9EEF5] hover:bg-[#DCE2EC] rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5 text-[#164194]" />
                    {bulkMode ? 'Single Entry' : 'Bulk Paste'}
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#475569]">Quick fill:</span>
              {([4, 5, 8, 12] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => handleLoadSample(cnt)}
                  className="px-2.5 py-1 rounded-md border border-[#CBD5E1] bg-[#F4F6F9] text-[#0F172A] hover:border-[#164194] hover:bg-[#E9EEF5] cursor-pointer transition-colors"
                >
                  {cnt} players
                </button>
              ))}
              {players.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPlayers([]);
                    setCustomRounds(null);
                    setErrorMsg(null);
                  }}
                  className="ml-auto px-2.5 py-1 rounded-md text-[#64748B] hover:text-[#DC3545] hover:bg-[#DC3545]/10 font-medium cursor-pointer transition-colors"
                >
                  Clear all
                </button>
              )}
            </div>

            {bulkMode && pairingMode !== 'team' ? (
              <div className="space-y-3">
                <textarea
                  rows={5}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder="Paste player names separated by lines or commas"
                  className="w-full p-3 rounded-lg border border-[#CBD5E1] bg-[#F4F6F9] text-[#0F172A] text-sm focus:outline-none focus:ring-2 focus:ring-[#164194] focus:bg-white"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkMode(false)}
                    className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyBulkPaste}
                    className="px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#164194] rounded-lg cursor-pointer transition-colors"
                  >
                    Replace Roster
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAddPlayer} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  placeholder={
                    pairingMode === 'team'
                      ? 'Player 1 name...'
                      : 'Add player name (or comma-separated)...'
                  }
                  className="flex-1 min-w-[160px] h-11 px-3.5 rounded-lg border border-[#CBD5E1] bg-[#F4F6F9] text-[#0F172A] text-sm focus:outline-none focus:ring-2 focus:ring-[#164194] focus:bg-white"
                />
                {pairingMode === 'team' && (
                  <input
                    type="text"
                    value={newPlayerPartner}
                    onChange={(e) => setNewPlayerPartner(e.target.value)}
                    placeholder="Partner name..."
                    className="flex-1 min-w-[150px] h-11 px-3.5 rounded-lg border border-[#CBD5E1] bg-[#F4F6F9] text-[#0F172A] text-sm focus:outline-none focus:ring-2 focus:ring-[#164194] focus:bg-white"
                  />
                )}
                <div className="flex items-center gap-1 p-1 bg-[#E9EEF5] rounded-lg h-11">
                  <button
                    type="button"
                    onClick={() => setNewPlayerGender('M')}
                    className={`px-3 h-full rounded-md text-xs font-mono font-bold cursor-pointer transition-colors ${
                      newPlayerGender === 'M'
                        ? 'bg-[#67CEEB] text-[#0B1F3A]'
                        : 'text-[#475569] hover:text-[#0B1F3A]'
                    }`}
                  >
                    M
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewPlayerGender('F')}
                    className={`px-3 h-full rounded-md text-xs font-mono font-bold cursor-pointer transition-colors ${
                      newPlayerGender === 'F'
                        ? 'bg-[#FBA6A6] text-[#0B1F3A]'
                        : 'text-[#475569] hover:text-[#0B1F3A]'
                    }`}
                  >
                    F
                  </button>
                </div>
                <button
                  type="submit"
                  className="h-11 px-4 rounded-lg bg-[#0B1F3A] hover:bg-[#164194] text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  {pairingMode === 'team' ? 'Add Team' : 'Add'}
                </button>
              </form>
            )}

            {/* Roster Display */}
            {pairingMode === 'team' ? (
              <div className="space-y-2 pt-1">
                {derivedTeams.map((team, tIdx) => {
                  const p1 = players[tIdx * 2];
                  const p2 = players[tIdx * 2 + 1];
                  return (
                    <div
                      key={team.id}
                      className="flex items-center gap-2 p-2 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9]"
                    >
                      <span className="font-mono text-xs font-semibold text-[#475569] w-7 text-center tabular-nums">
                        T{tIdx + 1}
                      </span>
                      <input
                        type="text"
                        value={p1.name}
                        onChange={(e) => handleUpdatePlayerName(p1.id, e.target.value)}
                        placeholder={`Player ${tIdx * 2 + 1}`}
                        aria-label={`Team ${tIdx + 1} Player 1`}
                        className="flex-1 min-w-0 h-9 px-2.5 rounded bg-white border border-[#DCE2EC] text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-1 focus:ring-[#164194]"
                      />
                      <button
                        type="button"
                        onClick={() => handleToggleGender(p1.id)}
                        className={`w-7 h-7 rounded-[4px] font-mono text-[11px] font-bold cursor-pointer shrink-0 ${
                          p1.gender === 'F'
                            ? 'bg-[#FBA6A6] text-[#0B1F3A]'
                            : 'bg-[#67CEEB] text-[#0B1F3A]'
                        }`}
                        title="Toggle M/F"
                      >
                        {p1.gender === 'F' ? 'F' : 'M'}
                      </button>
                      <span className="text-xs text-[#64748B]">&amp;</span>
                      <input
                        type="text"
                        value={p2.name}
                        onChange={(e) => handleUpdatePlayerName(p2.id, e.target.value)}
                        placeholder={`Player ${tIdx * 2 + 2}`}
                        aria-label={`Team ${tIdx + 1} Player 2`}
                        className="flex-1 min-w-0 h-9 px-2.5 rounded bg-white border border-[#DCE2EC] text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-1 focus:ring-[#164194]"
                      />
                      <button
                        type="button"
                        onClick={() => handleToggleGender(p2.id)}
                        className={`w-7 h-7 rounded-[4px] font-mono text-[11px] font-bold cursor-pointer shrink-0 ${
                          p2.gender === 'F'
                            ? 'bg-[#FBA6A6] text-[#0B1F3A]'
                            : 'bg-[#67CEEB] text-[#0B1F3A]'
                        }`}
                        title="Toggle M/F"
                      >
                        {p2.gender === 'F' ? 'F' : 'M'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveTeam(tIdx)}
                        aria-label={`Remove team ${tIdx + 1}`}
                        className="w-8 h-8 rounded-md flex items-center justify-center text-[#64748B] hover:text-[#DC3545] hover:bg-[#DC3545]/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
                {players.length % 2 === 1 && (
                  <Alert variant="warning" compact>
                    1 unpaired player ({players[players.length - 1].name.trim() || `Player ${players.length}`}) — add one more partner to form another team.
                  </Alert>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {players.map((player, index) => (
                  <div
                    key={player.id}
                    className="flex items-center gap-2 h-11 pl-3 pr-1.5 rounded-lg border border-[#DCE2EC] bg-[#F4F6F9] focus-within:border-[#164194] focus-within:bg-white transition-colors"
                  >
                    <span className="font-mono text-xs font-semibold text-[#64748B] w-5 tabular-nums">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <input
                      type="text"
                      value={player.name}
                      onChange={(e) => handleUpdatePlayerName(player.id, e.target.value)}
                      placeholder={`Player ${index + 1}`}
                      aria-label={`Player ${index + 1} name`}
                      className="flex-1 min-w-0 bg-transparent text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleToggleGender(player.id)}
                      className={`w-8 h-8 rounded-[5px] font-mono text-xs font-bold cursor-pointer transition-colors shrink-0 ${
                        player.gender === 'F'
                          ? 'bg-[#FBA6A6] text-[#0B1F3A]'
                          : 'bg-[#67CEEB] text-[#0B1F3A]'
                      }`}
                      title="Toggle M / F"
                    >
                      {player.gender === 'F' ? 'F' : 'M'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemovePlayer(player.id)}
                      aria-label={`Remove ${player.name.trim() || `Player ${index + 1}`}`}
                      className="w-8 h-8 rounded-md flex items-center justify-center text-[#64748B] hover:text-[#DC3545] hover:bg-[#DC3545]/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {!canGenerate && (
              <Alert variant="warning" compact>
                {pairingMode === 'team'
                  ? 'Add at least 2 full teams (4 players) to generate matches.'
                  : pairingMode === 'mixed'
                    ? 'Mixed mode requires at least 2 Male (M) and 2 Female (F) players.'
                    : 'Add at least 4 players to start a doubles tournament.'}
              </Alert>
            )}

            {errorMsg && (
              <Alert variant="danger" onClose={() => setErrorMsg(null)}>
                {errorMsg}
              </Alert>
            )}
          </section>
        </div>

        {/* Right Column: Schedule Preview & Saved Tournaments */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
          <section className="bg-white border border-[#DCE2EC] rounded-xl p-6 space-y-5 shadow-2xs">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#164194]">
                  Schedule Preview
                </p>
                <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#0B1F3A] mt-0.5">
                  {sportPreset.label} ·{' '}
                  {pairingMode === 'team' ? 'Team ' : pairingMode === 'mixed' ? 'Mixed ' : ''}
                  {format === 'americano' ? 'Americano' : 'Mexicano'}
                </h2>
              </div>
              <SportIcon sport={sport} className="w-5 h-5 text-[#164194] shrink-0 mt-1" />
            </div>

            <div className="rounded-lg bg-[#0B1F3A] p-4 text-white">
              <div className="flex items-center justify-between text-xs text-white/80 mb-3">
                <span>
                  {filledCourts < courts
                    ? `${filledCourts} of ${courts} Courts Filled`
                    : `${courts} Active ${courts === 1 ? 'Court' : 'Courts'}`}
                </span>
                <span className="font-mono tabular-nums">
                  {filledCourts * 4} playing · {restingPerRound} resting/round
                </span>
              </div>
              <div
                className={`grid gap-2.5 ${
                  courts === 1
                    ? 'grid-cols-1'
                    : courts === 2
                      ? 'grid-cols-2'
                      : courts >= 10
                        ? 'grid-cols-3 sm:grid-cols-4'
                        : 'grid-cols-3'
                }`}
              >
                {Array.from({ length: courts }).map((_, idx) => {
                  const isFilled = idx < filledCourts;
                  return (
                    <div
                      key={idx}
                      className={`rounded-md p-2.5 ${
                        isFilled
                          ? 'border border-white/25 bg-[#164194]/45'
                          : 'border border-dashed border-white/25 bg-white/5 opacity-75'
                      }`}
                    >
                      <div className="text-[11px] font-mono text-white/80 mb-2">
                        Court {idx + 1}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                        <span className="text-white">{isFilled ? '2v2' : 'Open'}</span>
                        <div className="flex-1 border-t border-dashed border-white/35" />
                        <span className="font-mono text-[#F5B700] font-bold tabular-nums">
                          {pointsPerMatch}p
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <dl className="divide-y divide-[#E9EEF5] text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-[#475569]">Rounds</dt>
                <dd className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                  {canGenerate ? targetRounds : '—'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-[#475569]">Total Matches</dt>
                <dd className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                  {canGenerate ? targetRounds * filledCourts : '—'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-[#475569]">
                  {pairingMode === 'team' ? 'Matches / Team' : 'Matches / Player'}
                </dt>
                <dd className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                  {!canGenerate
                    ? '—'
                    : previewCoverage
                      ? previewCoverage.minMatchesPerPlayer === previewCoverage.maxMatchesPerPlayer
                        ? `${previewCoverage.minMatchesPerPlayer}`
                        : `${previewCoverage.minMatchesPerPlayer}–${previewCoverage.maxMatchesPerPlayer}`
                      : `${Math.floor(
                          (targetRounds * filledCourts * (pairingMode === 'team' ? 2 : 4)) /
                            Math.max(1, pairingMode === 'team' ? derivedTeams.length : players.length)
                        )}`}
                </dd>
              </div>
              {format === 'americano' && previewCoverage && (
                <div className="py-2.5 flex items-center justify-between">
                  <dt className="text-[#475569]">
                    {pairingMode === 'team'
                      ? 'Matchup Coverage'
                      : pairingMode === 'mixed'
                        ? 'Mixed Pair Coverage'
                        : 'Partner Coverage'}
                  </dt>
                  <dd className="font-mono font-semibold text-[#164194] tabular-nums">
                    {previewCoverage.coveredPartnerPairs}/{previewCoverage.totalPairs} (
                    {previewCoverage.coveragePercent}%)
                  </dd>
                </div>
              )}
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-[#475569]">Est. Game Duration</dt>
                <dd className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                  {durationEstimate.perGameRangeLabel}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-[#475569]">
                  <span>Est. Total Tournament</span>
                  {canGenerate && (
                    <span className="block text-[11px] text-[#64748B]">
                      {targetRounds} rounds · {filledCourts}{' '}
                      {filledCourts === 1 ? 'court' : 'courts'} · {pointsPerMatch} pts
                    </span>
                  )}
                </dt>
                <dd className="font-mono font-semibold text-[#164194] tabular-nums">
                  {canGenerate ? durationEstimate.totalLabel : '—'}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canGenerate}
              className="w-full h-12 px-5 rounded-xl bg-[#0B1F3A] hover:bg-[#164194] disabled:bg-[#DCE2EC] disabled:text-[#64748B] text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              Generate Matches &amp; Start
            </button>
          </section>

          {existingTournaments.length > 0 && (
            <section className="bg-white border border-[#DCE2EC] rounded-xl p-6 shadow-2xs">
              <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-[#0B1F3A] mb-3">
                Saved Tournaments
              </h3>
              <div className="divide-y divide-[#E9EEF5]">
                {existingTournaments.map((t) => {
                  const isCurrent = t.id === activeTournamentId;
                  return (
                    <div
                      key={t.id}
                      className="py-3 flex items-center justify-between gap-3 first:pt-0 last:pb-0"
                    >
                      <button
                        type="button"
                        onClick={() => onResumeTournament(t.id)}
                        className="text-left min-w-0 flex-1 group cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#0F172A] group-hover:text-[#164194] truncate">
                            {t.name}
                          </span>
                          {t.status === 'completed' && (
                            <Trophy className="w-3.5 h-3.5 text-[#164194] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-[#475569] mt-0.5 truncate inline-flex items-center gap-1.5">
                          <SportIcon sport={t.sport} className="w-3.5 h-3.5 text-[#164194] shrink-0" />
                          <span>
                            {SPORT_PRESETS[t.sport].label} ·{' '}
                            {t.pairingMode === 'team'
                              ? 'Team '
                              : t.pairingMode === 'mixed'
                                ? 'Mixed '
                                : ''}
                            {t.format === 'americano' ? 'Americano' : 'Mexicano'} ·{' '}
                            {t.players.length} players
                            {isCurrent ? ' · Active' : ''}
                          </span>
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTournament(t.id)}
                        aria-label={`Delete ${t.name}`}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#DC3545] hover:bg-[#DC3545]/10 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
