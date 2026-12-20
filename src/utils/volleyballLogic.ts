import {
  AppSettings,
  CourtPos,
  FacultyDirectoryState,
  FacultyItem,
  JerseyPlayer,
  LineupMap,
  MatchCategory,
  MatchRecord,
  MatchRules,
  SetSnapshot,
  SetState,
  TeamId,
  TeamInfo,
} from '../types/volleyball';

export const LEGACY_STORAGE_KEY = 'ubu_vball_scoresheet_match_v3';
export const LEGACY_DIRECTORY_STORAGE_KEY = 'ubu_vball_faculty_directory_v1';

export const COURT_POSITIONS: CourtPos[] = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export const BACK_ROW_POSITIONS: CourtPos[] = ['I', 'VI', 'V'];
export const FRONT_ROW_POSITIONS: CourtPos[] = ['IV', 'III', 'II'];

export const ROUND_PRESETS = [
  'รอบแรก (แบ่งกลุ่ม)',
  'รอบ 16 ทีมสุดท้าย',
  'รอบ 8 ทีมสุดท้าย',
  'รอบรองชนะเลิศ',
  'รอบชิงอันดับ 3',
  'รอบชิงชนะเลิศ',
];

export const TEAM_COLOR_PRESETS = [
  { name: 'น้ำเงิน', hex: '#1D4ED8' },
  { name: 'แดง', hex: '#DC2626' },
  { name: 'เขียว', hex: '#15803D' },
  { name: 'ส้ม', hex: '#C2410C' },
  { name: 'ม่วง', hex: '#7E22CE' },
  { name: 'ชมพูเข้ม', hex: '#BE185D' },
  { name: 'ฟ้าคราม', hex: '#0369A1' },
  { name: 'กรมท่า', hex: '#0F172A' },
];

export const DEFAULT_UBU_FACULTIES: FacultyItem[] = [
  { id: 'fac_agri', name: 'คณะเกษตรศาสตร์', shortCode: 'เกษตรฯ', defaultColor: '#15803D' },
  { id: 'fac_sci', name: 'คณะวิทยาศาสตร์', shortCode: 'วิทยาฯ', defaultColor: '#1D4ED8' },
  { id: 'fac_eng', name: 'คณะวิศวกรรมศาสตร์', shortCode: 'วิศวะฯ', defaultColor: '#B91C1C' },
  { id: 'fac_la', name: 'คณะศิลปศาสตร์', shortCode: 'ศิลปศาสตร์', defaultColor: '#7E22CE' },
  { id: 'fac_bus', name: 'คณะบริหารศาสตร์', shortCode: 'บริหารฯ', defaultColor: '#0369A1' },
  { id: 'fac_phar', name: 'คณะเภสัชศาสตร์', shortCode: 'เภสัชฯ', defaultColor: '#0F766E' },
  { id: 'fac_law', name: 'คณะนิติศาสตร์', shortCode: 'นิติฯ', defaultColor: '#334155' },
  { id: 'fac_pol', name: 'คณะรัฐศาสตร์', shortCode: 'รัฐศาสตร์', defaultColor: '#B45309' },
  { id: 'fac_nur', name: 'คณะพยาบาลศาสตร์', shortCode: 'พยาบาลฯ', defaultColor: '#BE185D' },
  {
    id: 'fac_cmp',
    name: 'วิทยาลัยแพทยศาสตร์และการสาธารณสุข',
    shortCode: 'ว.แพทย์ฯ',
    defaultColor: '#047857',
  },
  {
    id: 'fac_faa',
    name: 'คณะศิลปประยุกต์และสถาปัตยกรรมศาสตร์',
    shortCode: 'ศิลปประยุกต์ฯ',
    defaultColor: '#C2410C',
  },
];

export const DEFAULT_MATCH_RULES: MatchRules = {
  bestOfSets: 5,
  regularSetPoints: 25,
  decidingSetPoints: 15,
  minLeadPoints: 2,
  maxPlayersPerTeam: 14,
  maxSubsPerSet: 6,
  maxTimeoutsPerSet: 2,
};

export function createDefaultAppSettings(): AppSettings {
  return {
    defaultRules: { ...DEFAULT_MATCH_RULES },
    lastBackupAt: null,
    matchesSinceBackup: 0,
  };
}

export function getRosterStorageKey(facultyId: string, category: MatchCategory): string {
  return `${facultyId}::${category}`;
}

export function createInitialDirectoryState(): FacultyDirectoryState {
  return {
    faculties: DEFAULT_UBU_FACULTIES.map((f) => ({ ...f })),
    savedRosters: {},
  };
}

export function generateMatchId(): string {
  return `match_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatTimeNow(): string {
  const now = new Date();
  return now.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatIsoDateTimeTH(iso: string | null | undefined): string {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}

export function getTodayDateISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptySet(setNumber: number): SetState {
  return {
    setNumber,
    started: false,
    finished: false,
    winner: null,
    startTime: null,
    endTime: null,
    firstServeTeam: null,
    servingTeam: null,
    startingLineupA: {},
    startingLineupB: {},
    currentCourtA: {},
    currentCourtB: {},
    scoreA: 0,
    scoreB: 0,
    subsUsedA: 0,
    subsUsedB: 0,
    timeoutsUsedA: 0,
    timeoutsUsedB: 0,
    subPairsA: {},
    subPairsB: {},
    substitutions: [],
    liberoLogs: [],
    timeouts: [],
    rallies: [],
    events: [],
    redoStack: [],
  };
}

export function createInitialMatchRecord(
  directory?: FacultyDirectoryState,
  defaultRules?: MatchRules
): MatchRecord {
  const facA = directory?.faculties[1] || DEFAULT_UBU_FACULTIES[1];
  const facB = directory?.faculties[2] || DEFAULT_UBU_FACULTIES[2];
  const category: MatchCategory = 'ชาย';

  const savedA = directory?.savedRosters[getRosterStorageKey(facA.id, category)] || [];
  const savedB = directory?.savedRosters[getRosterStorageKey(facB.id, category)] || [];
  const nowIso = new Date().toISOString();

  return {
    id: generateMatchId(),
    version: 4,
    status: 'in_progress',
    createdAt: nowIso,
    updatedAt: nowIso,
    editedAt: null,
    editLogs: [],
    activeStep: 'setup',
    activeSetNumber: 1,
    info: {
      competitionName: 'กีฬาภายในมหาวิทยาลัยอุบลราชธานี (UBU Games)',
      matchNumber: '01',
      category,
      round: 'รอบแรก (แบ่งกลุ่ม)',
      date: getTodayDateISO(),
      time: '09:00',
      venue: 'โรงยิมเนเซียม ม.อุบลราชธานี',
      referee1: '',
      referee2: '',
      scorer: '',
    },
    rules: { ...(defaultRules || DEFAULT_MATCH_RULES) },
    teamA: {
      id: 'A',
      facultyId: facA.id,
      name: facA.name,
      shortCode: facA.shortCode,
      color: facA.defaultColor,
      coachName: '',
      players: savedA.map((p) => ({
        id: p.id,
        number: p.number,
        isCaptain: Boolean(p.isCaptain),
        isLibero: Boolean(p.isLibero),
      })),
    },
    teamB: {
      id: 'B',
      facultyId: facB.id,
      name: facB.name,
      shortCode: facB.shortCode,
      color: facB.defaultColor,
      coachName: '',
      players: savedB.map((p) => ({
        id: p.id,
        number: p.number,
        isCaptain: Boolean(p.isCaptain),
        isLibero: Boolean(p.isLibero),
      })),
    },
    sets: [1, 2, 3, 4, 5].map((n) => createEmptySet(n)),
  };
}

export function createQuickNumberRoster(
  teamId: TeamId,
  count: number = 14
): JerseyPlayer[] {
  const safeCount = Math.min(Math.max(count, 6), 20);
  const baseStamp = Date.now();
  return Array.from({ length: safeCount }, (_, idx) => {
    const number = idx + 1;
    return {
      id: `${teamId}_num_${baseStamp}_${number}`,
      number,
      isCaptain: number === 1,
      isLibero: number === 12 || number === 14,
    };
  });
}

export function createSampleRoster(teamId: TeamId): JerseyPlayer[] {
  const numbersA = [1, 4, 5, 7, 9, 11, 12, 15];
  const numbersB = [2, 3, 6, 8, 10, 13, 14, 18];
  const nums = teamId === 'A' ? numbersA : numbersB;
  const stamp = Date.now();

  return nums.map((num, idx) => ({
    id: `${teamId}_sample_${stamp}_${idx + 1}`,
    number: num,
    isCaptain: idx === 1,
    isLibero: idx === 6,
  }));
}

export function getTargetPointsForSet(setNumber: number, rules: MatchRules): number {
  return setNumber === rules.bestOfSets ? rules.decidingSetPoints : rules.regularSetPoints;
}

export function checkSetFinished(
  scoreA: number,
  scoreB: number,
  setNumber: number,
  rules: MatchRules
): { finished: boolean; winner: TeamId | null } {
  const target = getTargetPointsForSet(setNumber, rules);
  if (scoreA >= target && scoreA - scoreB >= rules.minLeadPoints) {
    return { finished: true, winner: 'A' };
  }
  if (scoreB >= target && scoreB - scoreA >= rules.minLeadPoints) {
    return { finished: true, winner: 'B' };
  }
  return { finished: false, winner: null };
}

export function getMatchResult(
  sets: SetState[],
  rules: MatchRules
): {
  finished: boolean;
  winner: TeamId | null;
  setsWonA: number;
  setsWonB: number;
  totalPointsA: number;
  totalPointsB: number;
} {
  const setsToWin = Math.ceil(rules.bestOfSets / 2);
  let setsWonA = 0;
  let setsWonB = 0;
  let totalPointsA = 0;
  let totalPointsB = 0;

  for (const s of sets.slice(0, rules.bestOfSets)) {
    totalPointsA += s.scoreA;
    totalPointsB += s.scoreB;
    if (s.finished && s.winner === 'A') setsWonA += 1;
    if (s.finished && s.winner === 'B') setsWonB += 1;
  }

  let winner: TeamId | null = null;
  if (setsWonA >= setsToWin) winner = 'A';
  else if (setsWonB >= setsToWin) winner = 'B';

  return {
    finished: winner !== null,
    winner,
    setsWonA,
    setsWonB,
    totalPointsA,
    totalPointsB,
  };
}

export function rotateClockwise(court: LineupMap): LineupMap {
  return {
    I: court.II,
    VI: court.I,
    V: court.VI,
    IV: court.V,
    III: court.IV,
    II: court.III,
  };
}

export function validateTeamLineup(
  lineup: LineupMap,
  roster: JerseyPlayer[],
  teamLabel: string
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const rosterNumbers = new Set(roster.map((p) => p.number));
  const seen = new Set<number>();

  for (const pos of COURT_POSITIONS) {
    const num = lineup[pos];
    if (num === undefined || num === null) {
      errors.push(`${teamLabel}: ยังไม่ได้ระบุเบอร์ผู้เล่นในตำแหน่ง ${pos}`);
      continue;
    }
    if (!rosterNumbers.has(num)) {
      errors.push(`${teamLabel}: เบอร์ #${num} ในตำแหน่ง ${pos} ไม่อยู่ในรายชื่อเบอร์ของทีม`);
    }
    if (seen.has(num)) {
      errors.push(`${teamLabel}: มีเบอร์ #${num} ซ้ำในสนาม`);
    }
    seen.add(num);
  }

  return { valid: errors.length === 0, errors };
}

export function takeSnapshot(set: SetState): SetSnapshot {
  return {
    started: set.started,
    finished: set.finished,
    winner: set.winner,
    startTime: set.startTime,
    endTime: set.endTime,
    firstServeTeam: set.firstServeTeam,
    servingTeam: set.servingTeam,
    startingLineupA: { ...set.startingLineupA },
    startingLineupB: { ...set.startingLineupB },
    currentCourtA: { ...set.currentCourtA },
    currentCourtB: { ...set.currentCourtB },
    scoreA: set.scoreA,
    scoreB: set.scoreB,
    subsUsedA: set.subsUsedA,
    subsUsedB: set.subsUsedB,
    timeoutsUsedA: set.timeoutsUsedA,
    timeoutsUsedB: set.timeoutsUsedB,
    subPairsA: { ...set.subPairsA },
    subPairsB: { ...set.subPairsB },
    substitutions: [...set.substitutions],
    liberoLogs: [...set.liberoLogs],
    timeouts: [...set.timeouts],
    rallies: [...set.rallies],
  };
}

export function applySnapshotToSet(set: SetState, snap: SetSnapshot): SetState {
  return {
    ...set,
    started: snap.started,
    finished: snap.finished,
    winner: snap.winner,
    startTime: snap.startTime,
    endTime: snap.endTime,
    firstServeTeam: snap.firstServeTeam,
    servingTeam: snap.servingTeam,
    startingLineupA: { ...snap.startingLineupA },
    startingLineupB: { ...snap.startingLineupB },
    currentCourtA: { ...snap.currentCourtA },
    currentCourtB: { ...snap.currentCourtB },
    scoreA: snap.scoreA,
    scoreB: snap.scoreB,
    subsUsedA: snap.subsUsedA,
    subsUsedB: snap.subsUsedB,
    timeoutsUsedA: snap.timeoutsUsedA,
    timeoutsUsedB: snap.timeoutsUsedB,
    subPairsA: { ...snap.subPairsA },
    subPairsB: { ...snap.subPairsB },
    substitutions: [...snap.substitutions],
    liberoLogs: [...snap.liberoLogs],
    timeouts: [...snap.timeouts],
    rallies: [...snap.rallies],
  };
}

export function getPlayerByNumber(
  team: TeamInfo,
  jerseyNumber?: number | null
): JerseyPlayer | undefined {
  if (jerseyNumber === undefined || jerseyNumber === null) return undefined;
  return team.players.find((p) => p.number === jerseyNumber);
}

export function calculateSetDurationMinutes(startTime: string | null, endTime: string | null): string {
  if (!startTime || !endTime) return '-';
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return '-';
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60;
  return `${diff} นาที`;
}

export function hasMatchStartedOrEdited(match: MatchRecord): boolean {
  if (match.status === 'finished') return true;
  if (match.teamA.players.length > 0 || match.teamB.players.length > 0) return true;
  return match.sets.some(
    (s) =>
      s.started ||
      s.events.length > 0 ||
      Object.keys(s.startingLineupA).length > 0 ||
      Object.keys(s.startingLineupB).length > 0
  );
}

export function duplicateMatchRecord(
  source: MatchRecord,
  directory?: FacultyDirectoryState
): MatchRecord {
  const nowIso = new Date().toISOString();
  const facA = directory?.faculties.find((f) => f.id === source.teamA.facultyId);
  const facB = directory?.faculties.find((f) => f.id === source.teamB.facultyId);

  return {
    id: generateMatchId(),
    version: 4,
    status: 'in_progress',
    createdAt: nowIso,
    updatedAt: nowIso,
    editedAt: null,
    editLogs: [],
    activeStep: 'setup',
    activeSetNumber: 1,
    info: {
      ...source.info,
      date: getTodayDateISO(),
      time: formatTimeNow(),
    },
    rules: { ...source.rules },
    teamA: {
      ...source.teamA,
      name: facA?.name || source.teamA.name,
      shortCode: facA?.shortCode || source.teamA.shortCode,
      players: source.teamA.players.map((p, idx) => ({
        id: `A_dup_${Date.now()}_${idx}_${p.number}`,
        number: p.number,
        isCaptain: Boolean(p.isCaptain),
        isLibero: Boolean(p.isLibero),
      })),
    },
    teamB: {
      ...source.teamB,
      name: facB?.name || source.teamB.name,
      shortCode: facB?.shortCode || source.teamB.shortCode,
      players: source.teamB.players.map((p, idx) => ({
        id: `B_dup_${Date.now()}_${idx}_${p.number}`,
        number: p.number,
        isCaptain: Boolean(p.isCaptain),
        isLibero: Boolean(p.isLibero),
      })),
    },
    sets: [1, 2, 3, 4, 5].map((n) => createEmptySet(n)),
  };
}

export function sanitizeMatchRecord(raw: unknown): MatchRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.info || !obj.rules || !obj.teamA || !obj.teamB || !Array.isArray(obj.sets)) {
    return null;
  }

  const cleanPlayers = (list: unknown, prefix: string): JerseyPlayer[] => {
    if (!Array.isArray(list)) return [];
    const seen = new Set<number>();
    const out: JerseyPlayer[] = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i] as Record<string, unknown>;
      const num = Number(item?.number);
      if (!Number.isInteger(num) || num < 1 || num > 99 || seen.has(num)) continue;
      seen.add(num);
      out.push({
        id: typeof item.id === 'string' && item.id ? item.id : `${prefix}_${i}_${num}`,
        number: num,
        isCaptain: Boolean(item.isCaptain),
        isLibero: Boolean(item.isLibero),
      });
    }
    return out;
  };

  const teamA = obj.teamA as TeamInfo;
  const teamB = obj.teamB as TeamInfo;
  const rulesRaw = obj.rules as Partial<MatchRules>;
  const nowIso = new Date().toISOString();

  const sets: SetState[] = [1, 2, 3, 4, 5].map((n) => {
    const found = (obj.sets as Partial<SetState>[]).find((s) => s?.setNumber === n);
    const empty = createEmptySet(n);
    if (!found) return empty;
    return {
      ...empty,
      ...found,
      setNumber: n,
      startingLineupA: found.startingLineupA || {},
      startingLineupB: found.startingLineupB || {},
      currentCourtA: found.currentCourtA || {},
      currentCourtB: found.currentCourtB || {},
      subPairsA: found.subPairsA || {},
      subPairsB: found.subPairsB || {},
      substitutions: Array.isArray(found.substitutions) ? found.substitutions : [],
      liberoLogs: Array.isArray(found.liberoLogs) ? found.liberoLogs : [],
      timeouts: Array.isArray(found.timeouts) ? found.timeouts : [],
      rallies: Array.isArray(found.rallies) ? found.rallies : [],
      events: Array.isArray(found.events) ? found.events : [],
      redoStack: Array.isArray(found.redoStack) ? found.redoStack : [],
    };
  });

  const cleanRules: MatchRules = {
    bestOfSets: rulesRaw.bestOfSets === 3 ? 3 : 5,
    regularSetPoints: Number(rulesRaw.regularSetPoints) || 25,
    decidingSetPoints: Number(rulesRaw.decidingSetPoints) || 15,
    minLeadPoints: Number(rulesRaw.minLeadPoints) || 2,
    maxPlayersPerTeam: Number(rulesRaw.maxPlayersPerTeam) || 14,
    maxSubsPerSet: rulesRaw.maxSubsPerSet !== undefined ? Number(rulesRaw.maxSubsPerSet) : 6,
    maxTimeoutsPerSet:
      rulesRaw.maxTimeoutsPerSet !== undefined ? Number(rulesRaw.maxTimeoutsPerSet) : 2,
  };

  const result = getMatchResult(sets, cleanRules);
  const status =
    obj.status === 'finished' || result.finished ? 'finished' : 'in_progress';

  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : generateMatchId(),
    version: 4,
    status,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : nowIso,
    editedAt: typeof obj.editedAt === 'string' ? obj.editedAt : null,
    editLogs: Array.isArray(obj.editLogs) ? obj.editLogs : [],
    activeStep:
      obj.activeStep === 'setup' ||
      obj.activeStep === 'roster' ||
      obj.activeStep === 'lineup' ||
      obj.activeStep === 'scoring' ||
      obj.activeStep === 'summary'
        ? obj.activeStep
        : status === 'finished'
          ? 'summary'
          : 'setup',
    activeSetNumber: Number(obj.activeSetNumber) || 1,
    info: {
      competitionName: String((obj.info as Record<string, unknown>).competitionName || ''),
      matchNumber: String((obj.info as Record<string, unknown>).matchNumber || '01'),
      category: (obj.info as Record<string, unknown>).category === 'หญิง' ? 'หญิง' : 'ชาย',
      round: String((obj.info as Record<string, unknown>).round || ''),
      date: String((obj.info as Record<string, unknown>).date || getTodayDateISO()),
      time: String((obj.info as Record<string, unknown>).time || '09:00'),
      venue: String((obj.info as Record<string, unknown>).venue || ''),
      referee1: String((obj.info as Record<string, unknown>).referee1 || ''),
      referee2: String((obj.info as Record<string, unknown>).referee2 || ''),
      scorer: String((obj.info as Record<string, unknown>).scorer || ''),
    },
    rules: cleanRules,
    teamA: {
      id: 'A',
      facultyId: String(teamA.facultyId || 'fac_sci'),
      name: String(teamA.name || 'ทีม A'),
      shortCode: String(teamA.shortCode || 'ทีม A'),
      color: String(teamA.color || '#1D4ED8'),
      coachName: String(teamA.coachName || ''),
      players: cleanPlayers(teamA.players, 'A'),
    },
    teamB: {
      id: 'B',
      facultyId: String(teamB.facultyId || 'fac_eng'),
      name: String(teamB.name || 'ทีม B'),
      shortCode: String(teamB.shortCode || 'ทีม B'),
      color: String(teamB.color || '#DC2626'),
      coachName: String(teamB.coachName || ''),
      players: cleanPlayers(teamB.players, 'B'),
    },
    sets,
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportMatchToCSV(match: MatchRecord): string {
  const rows: (string | number)[][] = [];
  const result = getMatchResult(match.sets, match.rules);

  rows.push(['สกอร์ชีทวอลเลย์บอลดิจิทัล · กีฬาภายในมหาวิทยาลัยอุบลราชธานี']);
  rows.push([
    'รายการแข่งขัน',
    match.info.competitionName || '-',
    'ประเภท',
    match.info.category,
    'รอบการแข่งขัน',
    match.info.round || '-',
    'แมตช์ที่',
    match.info.matchNumber || '-',
  ]);
  rows.push(['วันที่', match.info.date, 'เวลา', match.info.time, 'สถานที่', match.info.venue || '-']);
  rows.push([
    'ผู้ตัดสินที่ 1',
    match.info.referee1 || '-',
    'ผู้ตัดสินที่ 2',
    match.info.referee2 || '-',
    'ผู้บันทึกคะแนน',
    match.info.scorer || '-',
  ]);
  rows.push([
    'ผลการแข่งขันรวม',
    `${match.teamA.name} ${result.setsWonA} - ${result.setsWonB} ${match.teamB.name}`,
    'ผู้ชนะ',
    result.winner === 'A' ? match.teamA.name : result.winner === 'B' ? match.teamB.name : 'ยังไม่จบแมตช์',
  ]);
  rows.push([]);

  rows.push([
    `เบอร์ผู้เล่น ${match.teamA.name}`,
    ...[...match.teamA.players]
      .sort((a, b) => a.number - b.number)
      .map((p) => `#${p.number}${p.isCaptain ? '(C)' : ''}${p.isLibero ? '(L)' : ''}`),
  ]);
  rows.push([
    `เบอร์ผู้เล่น ${match.teamB.name}`,
    ...[...match.teamB.players]
      .sort((a, b) => a.number - b.number)
      .map((p) => `#${p.number}${p.isCaptain ? '(C)' : ''}${p.isLibero ? '(L)' : ''}`),
  ]);
  rows.push([]);

  rows.push(['สรุปคะแนนรายเซ็ต']);
  rows.push([
    'เซ็ต',
    `${match.teamA.name} (คะแนน)`,
    `${match.teamB.name} (คะแนน)`,
    'ผู้ชนะเซ็ต',
    'เสิร์ฟแรก',
    'เปลี่ยนตัว A',
    'เปลี่ยนตัว B',
    'เวลานอก A',
    'เวลานอก B',
    'เวลาเริ่ม',
    'เวลาจบ',
  ]);

  for (const s of match.sets.slice(0, match.rules.bestOfSets)) {
    if (!s.started && s.scoreA === 0 && s.scoreB === 0) continue;
    rows.push([
      `เซ็ต ${s.setNumber}`,
      s.scoreA,
      s.scoreB,
      s.winner === 'A' ? match.teamA.name : s.winner === 'B' ? match.teamB.name : 'กำลังแข่ง',
      s.firstServeTeam === 'A' ? match.teamA.name : s.firstServeTeam === 'B' ? match.teamB.name : '-',
      s.subsUsedA,
      s.subsUsedB,
      s.timeoutsUsedA,
      s.timeoutsUsedB,
      s.startTime || '-',
      s.endTime || '-',
    ]);
  }
  rows.push([]);

  for (const s of match.sets.slice(0, match.rules.bestOfSets)) {
    if (!s.started && s.events.length === 0) continue;
    rows.push([`รายละเอียดเซ็ตที่ ${s.setNumber}`]);
    rows.push([
      'ตัวจริง A (I-VI)',
      ...COURT_POSITIONS.map((pos) => `${pos}: #${s.startingLineupA[pos] ?? '-'}`),
    ]);
    rows.push([
      'ตัวจริง B (I-VI)',
      ...COURT_POSITIONS.map((pos) => `${pos}: #${s.startingLineupB[pos] ?? '-'}`),
    ]);

    if (s.events.length > 0) {
      rows.push(['ตารางบันทึกแรลลี่และเหตุการณ์', 'ลำดับที่', 'สกอร์ A-B', 'ทีม', 'ผู้เสิร์ฟ (#)', 'หมายเหตุ', 'เวลา']);
      for (const ev of s.events) {
        rows.push([
          '',
          ev.seq,
          `${ev.scoreA}-${ev.scoreB}`,
          ev.team === 'A' ? match.teamA.name : match.teamB.name,
          ev.serverNumber ?? '-',
          ev.note || ev.label,
          ev.timestamp,
        ]);
      }
    }
    rows.push([]);
  }

  return '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
