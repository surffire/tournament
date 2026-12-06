import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { SPORT_PRESETS } from '../data/sports';
import { StandingRow, Tournament } from '../types/tournament';

function safeSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'tournament';
}

function getTeamDisplay(
  ids: [string, string],
  teamId: string | undefined,
  playerMap: Map<string, string>,
  teamMap: Map<string, string>
): string {
  if (teamId && teamMap.has(teamId)) {
    return teamMap.get(teamId)!;
  }
  return `${playerMap.get(ids[0]) ?? 'Player'} & ${playerMap.get(ids[1]) ?? 'Player'}`;
}

/**
 * Generates and downloads a clean, clipboard-ready PDF of Courtside Score Sheets
 * with blank write-in boxes for any unscored matches (and recorded scores if entered).
 */
export function downloadPdfScoreSheets(tournament: Tournament): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;

  const playerMap = new Map(tournament.players.map((p) => [p.id, p.name]));
  const teamMap = new Map((tournament.teams ?? []).map((t) => [t.id, t.name]));
  const sportLabel = SPORT_PRESETS[tournament.sport].label;
  const modeLabel =
    tournament.pairingMode === 'team'
      ? 'Team'
      : tournament.pairingMode === 'mixed'
        ? 'Mixed'
        : 'Individual';
  const formatLabel = tournament.format === 'americano' ? 'Americano' : 'Mexicano';

  const drawHeader = (pageNum: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(tournament.name, margin, 44);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(65, 64, 66);
    doc.text(
      `Court Grid  ·  ${sportLabel}  ·  ${modeLabel} ${formatLabel}  ·  ${tournament.courts} Courts  ·  ${tournament.pointsPerMatch} pts/match`,
      margin,
      62
    );

    doc.setFontSize(9);
    doc.text(`Page ${pageNum}`, pageWidth - margin, 44, { align: 'right' });

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.75);
    doc.line(margin, 74, pageWidth - margin, 74);
  };

  let pageNum = 1;
  drawHeader(pageNum);
  let y = 96;

  for (const round of tournament.rounds) {
    const restingNames = round.restingPlayerIds
      .map((id) => playerMap.get(id))
      .filter(Boolean);
    const neededHeight = 36 + round.matches.length * 46 + (restingNames.length ? 22 : 0) + 14;

    if (y + neededHeight > pageHeight - 40) {
      doc.addPage();
      pageNum += 1;
      drawHeader(pageNum);
      y = 96;
    }

    // Round header bar
    doc.setFillColor(233, 238, 245);
    doc.roundedRect(margin, y, contentWidth, 24, 4, 4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(11, 31, 58);
    doc.text(`ROUND ${round.roundNumber}`, margin + 10, y + 16);

    if (restingNames.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Resting: ${restingNames.join(', ')}`, pageWidth - margin - 10, y + 15.5, {
        align: 'right',
      });
    }
    y += 32;

    for (const match of round.matches) {
      doc.setDrawColor(220, 226, 236);
      doc.setLineWidth(0.75);
      doc.roundedRect(margin, y, contentWidth, 38, 4, 4, 'S');

      // Court tag
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(22, 65, 148);
      doc.text(`COURT ${match.courtNumber}`, margin + 10, y + 22);

      // Team A & Team B
      const teamALabel = getTeamDisplay(match.teamA, match.teamAId, playerMap, teamMap);
      const teamBLabel = getTeamDisplay(match.teamB, match.teamBId, playerMap, teamMap);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(teamALabel, margin + 72, y + 22);

      // Score boxes
      const boxX = margin + contentWidth - 132;
      doc.setDrawColor(148, 163, 184);
      doc.rect(boxX, y + 7, 34, 24);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      if (match.scoreA !== null) {
        doc.text(String(match.scoreA), boxX + 17, y + 23, { align: 'center' });
      }

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('-', boxX + 41, y + 22, { align: 'center' });

      doc.setDrawColor(148, 163, 184);
      doc.rect(boxX + 48, y + 7, 34, 24);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      if (match.scoreB !== null) {
        doc.text(String(match.scoreB), boxX + 65, y + 23, { align: 'center' });
      }

      // Team B right-aligned before score boxes or next to vs
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text('vs', margin + 215, y + 22);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(teamBLabel, margin + 232, y + 22);

      // Initials / verify box
      doc.setDrawColor(203, 213, 225);
      doc.rect(margin + contentWidth - 36, y + 11, 16, 16);

      y += 44;
    }

    y += 10;
  }

  doc.save(`CourtGrid-ScoreSheets-${safeSlug(tournament.name)}.pdf`);
}

/**
 * Generates and downloads a complete Final Standings + Match Log PDF report.
 */
export function downloadPdfResults(tournament: Tournament, standings: StandingRow[]): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;

  const playerMap = new Map(tournament.players.map((p) => [p.id, p.name]));
  const teamMap = new Map((tournament.teams ?? []).map((t) => [t.id, t.name]));
  const sportLabel = SPORT_PRESETS[tournament.sport].label;
  const formatLabel = tournament.format === 'americano' ? 'Americano' : 'Mexicano';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(tournament.name, margin, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(65, 64, 66);
  doc.text(
    `Court Grid Final Results  ·  ${sportLabel} ${formatLabel}  ·  ${tournament.courts} Courts  ·  ${tournament.pointsPerMatch} pts/match`,
    margin,
    66
  );

  let y = 92;

  // Standings Table Header
  doc.setFillColor(11, 31, 58);
  doc.rect(margin, y, contentWidth, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text('#', margin + 10, y + 15);
  doc.text(tournament.pairingMode === 'team' ? 'Team' : 'Player', margin + 36, y + 15);
  doc.text('Matches Played', margin + 275, y + 15, { align: 'right' });
  doc.text('W-D-L', margin + 335, y + 15, { align: 'right' });
  doc.text('Points For / Against', margin + 422, y + 15, { align: 'right' });
  doc.text('+/-', margin + 455, y + 15, { align: 'right' });
  doc.text('PTS', margin + contentWidth - 10, y + 15, { align: 'right' });
  y += 24;

  standings.forEach((row, idx) => {
    if (y > pageHeight - 50) {
      doc.addPage();
      y = 48;
    }
    if (idx % 2 === 1) {
      doc.setFillColor(244, 246, 249);
      doc.rect(margin, y, contentWidth, 22, 'F');
    }
    doc.setFont('helvetica', idx < 3 ? 'bold' : 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(String(row.rank), margin + 10, y + 15);
    const label = row.status === 'withdrawn' ? `${row.playerName} (Withdrawn)` : row.playerName;
    doc.text(label, margin + 36, y + 15);
    doc.text(String(row.matchesPlayed), margin + 275, y + 15, { align: 'right' });
    doc.text(`${row.wins}-${row.draws}-${row.losses}`, margin + 335, y + 15, { align: 'right' });
    doc.text(`${row.pointsFor}/${row.pointsAgainst}`, margin + 422, y + 15, { align: 'right' });
    doc.text(row.pointDiff >= 0 ? `+${row.pointDiff}` : String(row.pointDiff), margin + 455, y + 15, {
      align: 'right',
    });
    doc.setFont('helvetica', 'bold');
    doc.text(String(row.pointsFor), margin + contentWidth - 10, y + 15, { align: 'right' });
    y += 22;
  });

  y += 24;
  if (y > pageHeight - 90) {
    doc.addPage();
    y = 48;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(11, 31, 58);
  doc.text('Match Results', margin, y);
  y += 16;

  for (const round of tournament.rounds) {
    if (y > pageHeight - 60) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(22, 65, 148);
    doc.text(`Round ${round.roundNumber}`, margin, y);
    y += 14;

    for (const match of round.matches) {
      if (y > pageHeight - 40) {
        doc.addPage();
        y = 48;
      }
      const teamA = getTeamDisplay(match.teamA, match.teamAId, playerMap, teamMap);
      const teamB = getTeamDisplay(match.teamB, match.teamBId, playerMap, teamMap);
      const scoreText =
        match.scoreA !== null && match.scoreB !== null
          ? `${match.scoreA} - ${match.scoreB}`
          : 'Not scored';

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(65, 64, 66);
      doc.text(`Court ${match.courtNumber}:  ${teamA}  vs  ${teamB}`, margin + 12, y);
      doc.setFont('helvetica', 'bold');
      doc.text(scoreText, margin + contentWidth - 10, y, { align: 'right' });
      y += 15;
    }
    y += 6;
  }

  doc.save(`CourtGrid-Results-${safeSlug(tournament.name)}.pdf`);
}

/**
 * Downloads tournament standings and round-by-round match log as an Excel (.xlsx) workbook.
 */
export function downloadXlsxExport(tournament: Tournament, standings: StandingRow[]): void {
  const playerMap = new Map(tournament.players.map((p) => [p.id, p.name]));
  const teamMap = new Map((tournament.teams ?? []).map((t) => [t.id, t.name]));

  const modeLabel =
    tournament.pairingMode === 'team'
      ? 'Team'
      : tournament.pairingMode === 'mixed'
        ? 'Mixed'
        : 'Individual';
  const formatLabel = tournament.format === 'americano' ? 'Americano' : 'Mexicano';

  const resultsRows: (string | number)[][] = [
    ['Tournament', tournament.name],
    ['Sport', SPORT_PRESETS[tournament.sport].label],
    ['Format', `${modeLabel} ${formatLabel}`],
    ['Courts', tournament.courts],
    ['Points / Match', tournament.pointsPerMatch],
    [],
    [
      'Rank',
      tournament.pairingMode === 'team' ? 'Team' : 'Player',
      'Status',
      'Matches Played',
      'W',
      'D',
      'L',
      'Points For',
      'Points Against',
      '+/-',
      'Avg',
      'Sit-Outs',
      'Points',
    ],
    ...standings.map((r) => [
      r.rank,
      r.playerName,
      r.status ?? 'active',
      r.matchesPlayed,
      r.wins,
      r.draws,
      r.losses,
      r.pointsFor,
      r.pointsAgainst,
      r.pointDiff,
      Number(r.avgPoints.toFixed(2)),
      r.sitOuts,
      r.pointsFor,
    ]),
  ];

  const matchRows: (string | number)[][] = [
    ['Round', 'Court', 'Team A', 'Team B', 'Score A', 'Score B', 'Resting'],
  ];

  for (const round of tournament.rounds) {
    const restingNames = round.restingPlayerIds
      .map((id) => playerMap.get(id) ?? 'Player')
      .join(', ');
    for (const m of round.matches) {
      const tA = getTeamDisplay(m.teamA, m.teamAId, playerMap, teamMap);
      const tB = getTeamDisplay(m.teamB, m.teamBId, playerMap, teamMap);
      matchRows.push([
        round.roundNumber,
        m.courtNumber,
        tA,
        tB,
        m.scoreA ?? '',
        m.scoreB ?? '',
        restingNames || 'None',
      ]);
    }
  }

  const fitCols = (rows: (string | number)[][]) => {
    const colCount = Math.max(...rows.map((r) => r.length), 0);
    return Array.from({ length: colCount }, (_, colIdx) => {
      const maxLen = rows.reduce(
        (max, r) => Math.max(max, String(r[colIdx] ?? '').length),
        8
      );
      return { wch: Math.min(40, maxLen + 3) };
    });
  };

  const resultsSheet = XLSX.utils.aoa_to_sheet(resultsRows);
  resultsSheet['!cols'] = fitCols(resultsRows);

  const matchesSheet = XLSX.utils.aoa_to_sheet(matchRows);
  matchesSheet['!cols'] = fitCols(matchRows);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, resultsSheet, 'Results');
  XLSX.utils.book_append_sheet(wb, matchesSheet, 'Match Log');

  XLSX.writeFile(wb, `CourtGrid-${safeSlug(tournament.name)}.xlsx`);
}
