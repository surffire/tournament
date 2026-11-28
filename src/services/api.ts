import { Tournament } from '../types/tournament';

export async function fetchTournamentById(id: string): Promise<Tournament | null> {
  try {
    const res = await fetch(`/api/tournaments/${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { tournament?: Tournament };
    return data.tournament ?? null;
  } catch {
    return null;
  }
}

export async function createTournamentOnServer(tournament: Tournament): Promise<Tournament | null> {
  try {
    const res = await fetch('/api/tournaments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tournament }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { tournament?: Tournament };
    return data.tournament ?? null;
  } catch {
    return null;
  }
}

export async function saveTournamentToServer(tournament: Tournament): Promise<Tournament | null> {
  try {
    const res = await fetch(`/api/tournaments/${encodeURIComponent(tournament.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tournament }),
    });
    if (res.status === 404) {
      return createTournamentOnServer(tournament);
    }
    if (!res.ok) return null;
    const data = (await res.json()) as { tournament?: Tournament };
    return data.tournament ?? null;
  } catch {
    return null;
  }
}

export async function deleteTournamentOnServer(id: string): Promise<void> {
  try {
    await fetch(`/api/tournaments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch {
    // Ignore network errors on delete
  }
}

export function subscribeTournamentUpdates(
  tournamentId: string,
  onUpdate: (tournament: Tournament) => void,
  onDeleted?: () => void
): () => void {
  const es = new EventSource(`/api/tournaments/${encodeURIComponent(tournamentId)}/events`);

  const handlePayload = (event: MessageEvent) => {
    try {
      const parsed = JSON.parse(event.data) as { tournament?: Tournament };
      if (parsed.tournament) {
        onUpdate(parsed.tournament);
      }
    } catch {
      // Ignore malformed SSE payload
    }
  };

  es.addEventListener('tournament:init', handlePayload);
  es.addEventListener('tournament:updated', handlePayload);
  es.addEventListener('tournament:deleted', () => {
    onDeleted?.();
  });

  return () => {
    es.close();
  };
}

export function buildShareUrl(
  tournamentId: string,
  options?: { playerId?: string; tv?: boolean }
): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('t', tournamentId);
  if (options?.playerId) {
    url.searchParams.set('player', options.playerId);
  }
  if (options?.tv) {
    url.searchParams.set('tv', '1');
  }
  return url.toString();
}
