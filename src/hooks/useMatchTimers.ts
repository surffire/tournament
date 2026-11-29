import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface MatchTimerState {
  durationSeconds: number;
  remainingSeconds: number;
  startedAt: number | null;
}

export interface ComputedMatchTimer {
  remainingSeconds: number;
  durationSeconds: number;
  isRunning: boolean;
  isFinished: boolean;
  isModified: boolean;
}

const TIMER_STORAGE_PREFIX = 'courtgrid_timers_v1_';

function loadStoredTimers(tournamentId: string): Record<string, MatchTimerState> {
  try {
    const raw = localStorage.getItem(`${TIMER_STORAGE_PREFIX}${tournamentId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, MatchTimerState>;
  } catch {
    return {};
  }
}

function playTimerCompleteChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.12, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(880, 0, 0.18);
    playTone(1046.5, 0.22, 0.28);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

export function computeLiveTimer(
  entry: MatchTimerState | undefined,
  recommendedSeconds: number,
  now: number
): ComputedMatchTimer {
  if (!entry) {
    return {
      remainingSeconds: recommendedSeconds,
      durationSeconds: recommendedSeconds,
      isRunning: false,
      isFinished: false,
      isModified: false,
    };
  }

  const durationSeconds = entry.durationSeconds || recommendedSeconds;
  if (entry.startedAt === null) {
    const rem = Math.max(0, entry.remainingSeconds);
    return {
      remainingSeconds: rem,
      durationSeconds,
      isRunning: false,
      isFinished: rem === 0,
      isModified: rem !== recommendedSeconds,
    };
  }

  const elapsed = Math.max(0, Math.floor((now - entry.startedAt) / 1000));
  const rem = Math.max(0, entry.remainingSeconds - elapsed);
  return {
    remainingSeconds: rem,
    durationSeconds,
    isRunning: rem > 0,
    isFinished: rem === 0,
    isModified: true,
  };
}

export function useMatchTimers(params: {
  tournamentId: string;
  recommendedSeconds: number;
  scoredMatchIds: string[];
}) {
  const { tournamentId, recommendedSeconds, scoredMatchIds } = params;
  const [timers, setTimers] = useState<Record<string, MatchTimerState>>(() =>
    loadStoredTimers(tournamentId)
  );
  const [now, setNow] = useState<number>(() => Date.now());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Reload timers if switching between tournaments
  useEffect(() => {
    setTimers(loadStoredTimers(tournamentId));
    setNow(Date.now());
  }, [tournamentId]);

  // Persist timers to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(`${TIMER_STORAGE_PREFIX}${tournamentId}`, JSON.stringify(timers));
    } catch {
      // Ignore storage quota errors
    }
  }, [tournamentId, timers]);

  // Auto-stop any timer whose match now has a recorded score
  const scoredSetKey = scoredMatchIds.join(',');
  useEffect(() => {
    if (scoredMatchIds.length === 0) return;
    const scoredSet = new Set(scoredMatchIds);
    const snapshotNow = Date.now();

    setTimers((prev) => {
      let changed = false;
      const next: Record<string, MatchTimerState> = { ...prev };
      for (const matchId of Object.keys(prev)) {
        const entry = prev[matchId];
        if (entry && entry.startedAt !== null && scoredSet.has(matchId)) {
          const live = computeLiveTimer(entry, recommendedSeconds, snapshotNow);
          next[matchId] = {
            durationSeconds: live.durationSeconds,
            remainingSeconds: live.remainingSeconds,
            startedAt: null,
          };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoredSetKey, recommendedSeconds]);

  const hasRunningTimer = useMemo(
    () => Object.values(timers).some((t) => t.startedAt !== null),
    [timers]
  );

  // Tick while any court timer is running and freeze expired timers
  useEffect(() => {
    if (!hasRunningTimer) return;

    const interval = window.setInterval(() => {
      const tickNow = Date.now();
      setNow(tickNow);

      setTimers((prev) => {
        let changed = false;
        let newlyExpired = false;
        const next: Record<string, MatchTimerState> = { ...prev };

        for (const [matchId, entry] of Object.entries(prev)) {
          if (entry.startedAt === null) continue;
          const elapsed = Math.max(0, Math.floor((tickNow - entry.startedAt) / 1000));
          const rem = entry.remainingSeconds - elapsed;
          if (rem <= 0) {
            next[matchId] = {
              durationSeconds: entry.durationSeconds,
              remainingSeconds: 0,
              startedAt: null,
            };
            changed = true;
            newlyExpired = true;
          }
        }

        if (newlyExpired && soundEnabledRef.current) {
          playTimerCompleteChime();
        }
        return changed ? next : prev;
      });
    }, 250);

    return () => window.clearInterval(interval);
  }, [hasRunningTimer]);

  const getTimer = useCallback(
    (matchId: string): ComputedMatchTimer =>
      computeLiveTimer(timers[matchId], recommendedSeconds, now),
    [timers, recommendedSeconds, now]
  );

  const startTimer = useCallback(
    (matchId: string) => {
      const clickNow = Date.now();
      setNow(clickNow);
      setTimers((prev) => {
        const current = computeLiveTimer(prev[matchId], recommendedSeconds, clickNow);
        if (current.isRunning) return prev;
        const startSeconds =
          current.remainingSeconds > 0 ? current.remainingSeconds : recommendedSeconds;
        return {
          ...prev,
          [matchId]: {
            durationSeconds: current.durationSeconds || recommendedSeconds,
            remainingSeconds: startSeconds,
            startedAt: clickNow,
          },
        };
      });
    },
    [recommendedSeconds]
  );

  const stopTimer = useCallback(
    (matchId: string) => {
      const clickNow = Date.now();
      setNow(clickNow);
      setTimers((prev) => {
        const entry = prev[matchId];
        if (!entry || entry.startedAt === null) return prev;
        const current = computeLiveTimer(entry, recommendedSeconds, clickNow);
        return {
          ...prev,
          [matchId]: {
            durationSeconds: current.durationSeconds,
            remainingSeconds: current.remainingSeconds,
            startedAt: null,
          },
        };
      });
    },
    [recommendedSeconds]
  );

  const resetTimer = useCallback((matchId: string) => {
    setNow(Date.now());
    setTimers((prev) => {
      if (!(matchId in prev)) return prev;
      const next = { ...prev };
      delete next[matchId];
      return next;
    });
  }, []);

  const startMultipleTimers = useCallback(
    (matchIds: string[]) => {
      if (matchIds.length === 0) return;
      const clickNow = Date.now();
      setNow(clickNow);
      setTimers((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const id of matchIds) {
          const current = computeLiveTimer(next[id], recommendedSeconds, clickNow);
          if (current.isRunning) continue;
          const startSeconds =
            current.remainingSeconds > 0 ? current.remainingSeconds : recommendedSeconds;
          next[id] = {
            durationSeconds: current.durationSeconds || recommendedSeconds,
            remainingSeconds: startSeconds,
            startedAt: clickNow,
          };
          changed = true;
        }
        return changed ? next : prev;
      });
    },
    [recommendedSeconds]
  );

  const stopMultipleTimers = useCallback(
    (matchIds: string[]) => {
      if (matchIds.length === 0) return;
      const clickNow = Date.now();
      setNow(clickNow);
      setTimers((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const id of matchIds) {
          const entry = next[id];
          if (!entry || entry.startedAt === null) continue;
          const current = computeLiveTimer(entry, recommendedSeconds, clickNow);
          next[id] = {
            durationSeconds: current.durationSeconds,
            remainingSeconds: current.remainingSeconds,
            startedAt: null,
          };
          changed = true;
        }
        return changed ? next : prev;
      });
    },
    [recommendedSeconds]
  );

  return {
    getTimer,
    startTimer,
    stopTimer,
    resetTimer,
    startMultipleTimers,
    stopMultipleTimers,
    soundEnabled,
    setSoundEnabled,
  };
}
