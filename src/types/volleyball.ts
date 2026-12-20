export type TopSection = 'match' | 'in_progress' | 'history' | 'settings';

export type WorkflowStep = 'setup' | 'roster' | 'lineup' | 'scoring' | 'summary';

export type TeamId = 'A' | 'B';

export type MatchCategory = 'ชาย' | 'หญิง';

export type MatchStatus = 'in_progress' | 'finished';

export type CourtPos = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI';

export interface FacultyItem {
  id: string;
  name: string;
  shortCode: string;
  defaultColor: string;
}

export interface JerseyPlayer {
  id: string;
  number: number;
  isCaptain: boolean;
  isLibero: boolean;
}

export interface TeamInfo {
  id: TeamId;
  facultyId: string;
  name: string;
  shortCode: string;
  color: string;
  coachName: string;
  players: JerseyPlayer[];
}

export interface MatchRules {
  bestOfSets: 3 | 5;
  regularSetPoints: number;
  decidingSetPoints: number;
  minLeadPoints: number;
  maxPlayersPerTeam: number;
  maxSubsPerSet: number;
  maxTimeoutsPerSet: number;
}

export interface MatchInfo {
  competitionName: string;
  matchNumber: string;
  category: MatchCategory;
  round: string;
  date: string;
  time: string;
  venue: string;
  referee1: string;
  referee2: string;
  scorer: string;
}

export interface SubstitutionRecord {
  id: string;
  team: TeamId;
  playerOut: number;
  playerIn: number;
  position?: CourtPos;
  scoreA: number;
  scoreB: number;
  timestamp: string;
}

export interface LiberoRecord {
  id: string;
  team: TeamId;
  action: 'in' | 'out' | 'swap';
  liberoNumber: number;
  regularPlayerNumber: number;
  position: CourtPos;
  reason?: string;
  scoreA: number;
  scoreB: number;
  timestamp: string;
}

export interface TimeoutRecord {
  id: string;
  team: TeamId;
  scoreA: number;
  scoreB: number;
  timestamp: string;
}

export interface RallyEvent {
  rallyNumber: number;
  scoringTeam: TeamId;
  servingTeamBefore: TeamId;
  servingTeamAfter: TeamId;
  serverNumber: number | null;
  rotated: boolean;
  scoreA: number;
  scoreB: number;
  note?: string;
  timestamp: string;
}

export type LineupMap = Partial<Record<CourtPos, number>>;

export interface SetSnapshot {
  started: boolean;
  finished: boolean;
  winner: TeamId | null;
  startTime: string | null;
  endTime: string | null;
  firstServeTeam: TeamId | null;
  servingTeam: TeamId | null;
  startingLineupA: LineupMap;
  startingLineupB: LineupMap;
  currentCourtA: LineupMap;
  currentCourtB: LineupMap;
  scoreA: number;
  scoreB: number;
  subsUsedA: number;
  subsUsedB: number;
  timeoutsUsedA: number;
  timeoutsUsedB: number;
  subPairsA: Record<number, number>;
  subPairsB: Record<number, number>;
  substitutions: SubstitutionRecord[];
  liberoLogs: LiberoRecord[];
  timeouts: TimeoutRecord[];
  rallies: RallyEvent[];
}

export type SetEventType =
  | 'point'
  | 'sub'
  | 'libero_swap'
  | 'timeout'
  | 'manual_adjust';

export interface SetEventRecord {
  id: string;
  seq: number;
  type: SetEventType;
  team: TeamId;
  scoreA: number;
  scoreB: number;
  serverNumber: number | null;
  label: string;
  note: string;
  timestamp: string;
  beforeSnapshot: SetSnapshot;
  afterSnapshot: SetSnapshot;
}

export interface SetState extends SetSnapshot {
  setNumber: number;
  events: SetEventRecord[];
  redoStack: SetEventRecord[];
}

export interface EditLogEntry {
  editedAt: string;
  summary: string;
}

export interface MatchRecord {
  id: string;
  version: number;
  status: MatchStatus;
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
  editLogs: EditLogEntry[];
  activeStep: WorkflowStep;
  activeSetNumber: number;
  info: MatchInfo;
  rules: MatchRules;
  teamA: TeamInfo;
  teamB: TeamInfo;
  sets: SetState[];
}

export interface FacultyDirectoryState {
  faculties: FacultyItem[];
  savedRosters: Record<string, JerseyPlayer[]>;
}

export interface AppSettings {
  defaultRules: MatchRules;
  lastBackupAt: string | null;
  matchesSinceBackup: number;
}

export interface BackupPayload {
  app: 'ubu_volleyball_scoresheet';
  version: number;
  exportedAt: string;
  directory: FacultyDirectoryState;
  settings: AppSettings;
  matches: MatchRecord[];
}

export interface ToastMessage {
  id: string;
  type: 'error' | 'warning' | 'success' | 'info';
  title: string;
  detail?: string;
}
