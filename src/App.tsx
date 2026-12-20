import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  CourtPos,
  FacultyDirectoryState,
  FacultyItem,
  JerseyPlayer,
  MatchCategory,
  MatchInfo,
  MatchRecord,
  MatchRules,
  SetEventRecord,
  SetState,
  TeamId,
  TeamInfo,
  ToastMessage,
  TopSection,
  WorkflowStep,
} from './types/volleyball';
import {
  applySnapshotToSet,
  checkSetFinished,
  createDefaultAppSettings,
  createInitialDirectoryState,
  createInitialMatchRecord,
  createQuickNumberRoster,
  createSampleRoster,
  DEFAULT_UBU_FACULTIES,
  duplicateMatchRecord,
  formatTimeNow,
  getMatchResult,
  getRosterStorageKey,
  getTodayDateISO,
  hasMatchStartedOrEdited,
  rotateClockwise,
  takeSnapshot,
  validateTeamLineup,
} from './utils/volleyballLogic';
import {
  buildBackupPayload,
  deleteMatchFromDb,
  loadAllPersistedData,
  replaceAllMatchesInDb,
  saveActiveMatchIdToDb,
  saveDirectoryToDb,
  saveMatchToDb,
  saveSettingsToDb,
} from './utils/indexedDb';
import { StepHeader } from './components/StepHeader';
import { ToastBanner } from './components/ToastBanner';
import { MatchSetupStep } from './components/MatchSetupStep';
import { RosterStep } from './components/RosterStep';
import { LineupStep } from './components/LineupStep';
import { LiveScoringStep } from './components/LiveScoringStep';
import { ScoresheetSummaryStep } from './components/ScoresheetSummaryStep';
import { InProgressMatchesView } from './components/InProgressMatchesView';
import { MatchHistoryView } from './components/MatchHistoryView';
import { SettingsView } from './components/SettingsView';

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [directory, setDirectory] = useState<FacultyDirectoryState>(() =>
    createInitialDirectoryState()
  );
  const [settings, setSettings] = useState<AppSettings>(() => createDefaultAppSettings());
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [activeMatchId, setActiveMatchId] = useState<string>('');
  const [topSection, setTopSection] = useState<TopSection>('match');
  const [isReadOnlyView, setIsReadOnlyView] = useState(false);
  const [autoExportPdfToken, setAutoExportPdfToken] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [newMatchModalOpen, setNewMatchModalOpen] = useState(false);

  const hydratedRef = useRef(false);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, detail?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, type, title, detail }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Load persisted IndexedDB data once on startup
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = await loadAllPersistedData();
      if (cancelled) return;

      let loadedMatches = loaded.matches;
      let targetActiveId = loaded.activeMatchId;

      if (!targetActiveId || !loadedMatches.some((m) => m.id === targetActiveId)) {
        const latestInProgress = loadedMatches.find((m) => m.status === 'in_progress');
        if (latestInProgress) {
          targetActiveId = latestInProgress.id;
        } else {
          const fresh = createInitialMatchRecord(loaded.directory, loaded.settings.defaultRules);
          loadedMatches = [fresh, ...loadedMatches];
          targetActiveId = fresh.id;
          await saveMatchToDb(fresh);
          await saveActiveMatchIdToDb(fresh.id);
        }
      }

      const targetMatch = loadedMatches.find((m) => m.id === targetActiveId);
      setDirectory(loaded.directory);
      setSettings(loaded.settings);
      setMatches(loadedMatches);
      setActiveMatchId(targetActiveId);
      setIsReadOnlyView(targetMatch?.status === 'finished' && !targetMatch.editedAt);
      hydratedRef.current = true;
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const match = useMemo(() => {
    return (
      matches.find((m) => m.id === activeMatchId) ||
      matches[0] ||
      createInitialMatchRecord(directory, settings.defaultRules)
    );
  }, [matches, activeMatchId, directory, settings.defaultRules]);

  const inProgressCount = useMemo(
    () => matches.filter((m) => m.status === 'in_progress').length,
    [matches]
  );

  // Persist directory & settings & activeMatchId whenever changed
  useEffect(() => {
    if (!hydratedRef.current) return;
    void saveDirectoryToDb(directory);
  }, [directory]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    void saveSettingsToDb(settings);
  }, [settings]);

  useEffect(() => {
    if (!hydratedRef.current || !activeMatchId) return;
    void saveActiveMatchIdToDb(activeMatchId);
  }, [activeMatchId]);

  // Helper to update the active match AND persist immediately to IndexedDB
  const updateActiveMatch = useCallback(
    (updater: (prev: MatchRecord) => MatchRecord, options?: { recordEditLog?: string }) => {
      let becameFinished = false;

      setMatches((prevMatches) =>
        prevMatches.map((m) => {
          if (m.id !== activeMatchId) return m;
          const next = updater(m);
          const nowIso = new Date().toISOString();
          const result = getMatchResult(next.sets, next.rules);

          let nextStatus = next.status;
          if (nextStatus === 'in_progress' && result.finished) {
            nextStatus = 'finished';
            becameFinished = true;
          }

          const wasEditedAfterFinish =
            m.status === 'finished' && options?.recordEditLog !== undefined;

          const finalized: MatchRecord = {
            ...next,
            status: nextStatus,
            updatedAt: nowIso,
            editedAt: wasEditedAfterFinish ? nowIso : next.editedAt,
            editLogs: wasEditedAfterFinish
              ? [...next.editLogs, { editedAt: nowIso, summary: options!.recordEditLog! }]
              : next.editLogs,
          };

          void saveMatchToDb(finalized);
          return finalized;
        })
      );

      if (becameFinished) {
        setSettings((prev) => ({
          ...prev,
          matchesSinceBackup: prev.matchesSinceBackup + 1,
        }));
        pushToast(
          'success',
          'บันทึกผลแมตช์จบลงในประวัติแล้ว!',
          'สามารถดูสรุปผล 8 ส่วนหรือส่งออก PDF ได้ทันที'
        );
      }
    },
    [activeMatchId, pushToast]
  );

  const saveFacultyRoster = useCallback(
    (facultyId: string, category: MatchCategory, players: JerseyPlayer[]) => {
      const key = getRosterStorageKey(facultyId, category);
      setDirectory((prev) => ({
        ...prev,
        savedRosters: {
          ...prev.savedRosters,
          [key]: players.map((p) => ({
            id: p.id,
            number: p.number,
            isCaptain: Boolean(p.isCaptain),
            isLibero: Boolean(p.isLibero),
          })),
        },
      }));
    },
    []
  );

  const savedRosterCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const f of directory.faculties) {
      const key = getRosterStorageKey(f.id, match.info.category);
      counts[f.id] = directory.savedRosters[key]?.length ?? 0;
    }
    return counts;
  }, [directory, match.info.category]);

  const updateSetByNumber = useCallback(
    (setNumber: number, updater: (set: SetState) => SetState) => {
      updateActiveMatch((prev) => ({
        ...prev,
        sets: prev.sets.map((s) => (s.setNumber === setNumber ? updater(s) : s)),
      }));
    },
    [updateActiveMatch]
  );

  // Step 1 handlers
  const handleUpdateInfo = (patch: Partial<MatchInfo>) => {
    updateActiveMatch((prev) => ({ ...prev, info: { ...prev.info, ...patch } }));
  };

  const handleChangeCategory = (category: MatchCategory) => {
    updateActiveMatch((prev) => {
      if (prev.info.category === category) return prev;
      const keyA = getRosterStorageKey(prev.teamA.facultyId, category);
      const keyB = getRosterStorageKey(prev.teamB.facultyId, category);
      const savedA = directory.savedRosters[keyA] || [];
      const savedB = directory.savedRosters[keyB] || [];

      return {
        ...prev,
        info: { ...prev.info, category },
        teamA: { ...prev.teamA, players: savedA.map((p) => ({ ...p })) },
        teamB: { ...prev.teamB, players: savedB.map((p) => ({ ...p })) },
      };
    });
    pushToast(
      'info',
      `เปลี่ยนประเภทเป็นทีม${category}`,
      'โหลดเบอร์เสื้อที่บันทึกไว้ของประเภทนี้แล้ว'
    );
  };

  const handleUpdateRules = (patch: Partial<MatchRules>) => {
    updateActiveMatch((prev) => {
      const nextRules = { ...prev.rules, ...patch };
      const nextActiveSet =
        prev.activeSetNumber > nextRules.bestOfSets ? nextRules.bestOfSets : prev.activeSetNumber;
      return { ...prev, rules: nextRules, activeSetNumber: nextActiveSet };
    });
  };

  const handleSelectFacultyForTeam = (teamId: TeamId, facultyId: string) => {
    const fac = directory.faculties.find((f) => f.id === facultyId);
    if (!fac) return;
    const rosterKey = getRosterStorageKey(fac.id, match.info.category);
    const savedPlayers = (directory.savedRosters[rosterKey] || []).map((p) => ({ ...p }));

    updateActiveMatch((prev) => {
      const teamKey = teamId === 'A' ? 'teamA' : 'teamB';
      return {
        ...prev,
        [teamKey]: {
          ...prev[teamKey],
          facultyId: fac.id,
          name: fac.name,
          shortCode: fac.shortCode,
          color: fac.defaultColor,
          players: savedPlayers,
        },
      };
    });
    pushToast(
      'info',
      `เลือก ${fac.name} เป็นทีม ${teamId}`,
      savedPlayers.length > 0
        ? `ดึงเบอร์เสื้อที่บันทึกไว้ ${savedPlayers.length} เบอร์อัตโนมัติ`
        : 'ยังไม่มีเบอร์ที่บันทึกไว้ สามารถระบุในขั้นตอนถัดไปได้'
    );
  };

  const handleUpdateTeam = (teamId: TeamId, patch: Partial<TeamInfo>) => {
    updateActiveMatch((prev) => ({
      ...prev,
      [teamId === 'A' ? 'teamA' : 'teamB']: {
        ...(teamId === 'A' ? prev.teamA : prev.teamB),
        ...patch,
      },
    }));
  };

  // Faculty Directory CRUD
  const handleAddFaculty = (name: string, shortCode: string, defaultColor: string) => {
    const newFac: FacultyItem = {
      id: `fac_${Date.now()}`,
      name,
      shortCode,
      defaultColor,
    };
    setDirectory((prev) => ({
      ...prev,
      faculties: [...prev.faculties, newFac],
    }));
    pushToast('success', `เพิ่ม "${name}" เรียบร้อย`);
  };

  const handleUpdateFaculty = (id: string, patch: Partial<FacultyItem>) => {
    setDirectory((prev) => ({
      ...prev,
      faculties: prev.faculties.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
    updateActiveMatch((prev) => ({
      ...prev,
      teamA:
        prev.teamA.facultyId === id
          ? {
              ...prev.teamA,
              name: patch.name ?? prev.teamA.name,
              shortCode: patch.shortCode ?? prev.teamA.shortCode,
            }
          : prev.teamA,
      teamB:
        prev.teamB.facultyId === id
          ? {
              ...prev.teamB,
              name: patch.name ?? prev.teamB.name,
              shortCode: patch.shortCode ?? prev.teamB.shortCode,
            }
          : prev.teamB,
    }));
  };

  const handleDeleteFaculty = (id: string) => {
    if (directory.faculties.length <= 2) return;
    const remaining = directory.faculties.filter((f) => f.id !== id);
    setDirectory((prev) => ({ ...prev, faculties: remaining }));

    updateActiveMatch((prev) => {
      let nextA = prev.teamA;
      let nextB = prev.teamB;
      if (prev.teamA.facultyId === id) {
        const f = remaining[0];
        nextA = {
          ...nextA,
          facultyId: f.id,
          name: f.name,
          shortCode: f.shortCode,
          color: f.defaultColor,
        };
      }
      if (prev.teamB.facultyId === id) {
        const f = remaining[1] || remaining[0];
        nextB = {
          ...nextB,
          facultyId: f.id,
          name: f.name,
          shortCode: f.shortCode,
          color: f.defaultColor,
        };
      }
      return { ...prev, teamA: nextA, teamB: nextB };
    });
    pushToast('info', 'ลบรายชื่อคณะแล้ว');
  };

  const handleResetFaculties = () => {
    setDirectory((prev) => ({
      ...prev,
      faculties: DEFAULT_UBU_FACULTIES.map((f) => ({ ...f })),
    }));
    pushToast('info', 'คืนค่ารายชื่อ 11 คณะ/วิทยาลัยเริ่มต้น ม.อุบลฯ แล้ว');
  };

  const handleLoadSampleMatch = () => {
    const facA = directory.faculties[1] || DEFAULT_UBU_FACULTIES[1];
    const facB = directory.faculties[2] || DEFAULT_UBU_FACULTIES[2];
    const cat = match.info.category;
    const sampleA = createSampleRoster('A');
    const sampleB = createSampleRoster('B');

    saveFacultyRoster(facA.id, cat, sampleA);
    saveFacultyRoster(facB.id, cat, sampleB);

    updateActiveMatch((prev) => ({
      ...prev,
      info: {
        ...prev.info,
        category: cat,
        round: 'รอบรองชนะเลิศ',
        matchNumber: '08',
        referee1: 'อ.สมชาย ใจดี',
        referee2: 'อ.วิภาวรรณ ศรีสุข',
        scorer: 'น.ส.สุนิสา บันทึกผล',
      },
      teamA: {
        id: 'A',
        facultyId: facA.id,
        name: facA.name,
        shortCode: facA.shortCode,
        color: facA.defaultColor,
        coachName: '',
        players: sampleA,
      },
      teamB: {
        id: 'B',
        facultyId: facB.id,
        name: facB.name,
        shortCode: facB.shortCode,
        color: facB.defaultColor,
        coachName: '',
        players: sampleB,
      },
    }));
    pushToast(
      'success',
      `เติมข้อมูลตัวอย่าง (${facA.shortCode} vs ${facB.shortCode}) แล้ว`,
      'บันทึกเบอร์ผู้เล่นประจำคณะเรียบร้อย'
    );
  };

  // Step 2 handlers (Jersey Numbers Only)
  const handleAddPlayer = (teamId: TeamId, playerInput: Omit<JerseyPlayer, 'id'>): boolean => {
    const team = teamId === 'A' ? match.teamA : match.teamB;
    if (team.players.length >= match.rules.maxPlayersPerTeam) {
      pushToast(
        'error',
        `เพิ่มเบอร์ไม่ได้ (ครบ ${match.rules.maxPlayersPerTeam} เบอร์)`,
        `กติกากำหนดผู้เล่นสูงสุดทีมละ ${match.rules.maxPlayersPerTeam} คน`
      );
      return false;
    }
    if (team.players.some((p) => p.number === playerInput.number)) {
      pushToast(
        'error',
        `เบอร์เสื้อ #${playerInput.number} ซ้ำใน ${team.name}`,
        'กรุณาใช้เบอร์เสื้อที่ไม่ซ้ำกันในทีมเดียวกัน'
      );
      return false;
    }
    const newPlayer: JerseyPlayer = {
      ...playerInput,
      id: `${teamId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    const existing = team.players;
    const updatedPlayers = newPlayer.isCaptain
      ? [...existing.map((p) => ({ ...p, isCaptain: false })), newPlayer]
      : [...existing, newPlayer];

    updateActiveMatch((prev) => ({
      ...prev,
      [teamId === 'A' ? 'teamA' : 'teamB']: {
        ...team,
        players: updatedPlayers,
      },
    }));
    saveFacultyRoster(team.facultyId, match.info.category, updatedPlayers);
    return true;
  };

  const handleUpdatePlayer = (
    teamId: TeamId,
    playerId: string,
    patch: Partial<JerseyPlayer>
  ) => {
    const team = teamId === 'A' ? match.teamA : match.teamB;
    const updatedPlayers = team.players.map((p) => {
      if (patch.isCaptain === true && p.id !== playerId) {
        return { ...p, isCaptain: false };
      }
      if (p.id === playerId) {
        return { ...p, ...patch };
      }
      return p;
    });

    updateActiveMatch((prev) => ({
      ...prev,
      [teamId === 'A' ? 'teamA' : 'teamB']: { ...team, players: updatedPlayers },
    }));
    saveFacultyRoster(team.facultyId, match.info.category, updatedPlayers);
  };

  const handleDeletePlayer = (teamId: TeamId, playerId: string) => {
    const team = teamId === 'A' ? match.teamA : match.teamB;
    const targetPlayer = team.players.find((p) => p.id === playerId);
    if (!targetPlayer) return;

    const usedInStartedSet = match.sets.some(
      (s) =>
        s.started &&
        Object.values(teamId === 'A' ? s.startingLineupA : s.startingLineupB).includes(
          targetPlayer.number
        )
    );
    if (usedInStartedSet) {
      pushToast(
        'warning',
        `ไม่สามารถลบเบอร์ #${targetPlayer.number} ได้`,
        'เบอร์นี้ถูกลงบันทึกในเซ็ตที่เริ่มแข่งขันแล้ว'
      );
      return;
    }

    const updatedPlayers = team.players.filter((p) => p.id !== playerId);
    updateActiveMatch((prev) => ({
      ...prev,
      [teamId === 'A' ? 'teamA' : 'teamB']: { ...team, players: updatedPlayers },
    }));
    saveFacultyRoster(team.facultyId, match.info.category, updatedPlayers);
  };

  const handleFillQuickRange = (teamId: TeamId, count: number) => {
    const team = teamId === 'A' ? match.teamA : match.teamB;
    const quick = createQuickNumberRoster(teamId, Math.min(count, match.rules.maxPlayersPerTeam));
    handleUpdateTeam(teamId, { players: quick });
    saveFacultyRoster(team.facultyId, match.info.category, quick);
    pushToast('success', `เติมเบอร์ 1–${quick.length} และบันทึกประจำ ${team.shortCode} แล้ว`);
  };

  // Step 3 handlers (No Libero restrictions!)
  const handleAssignLineupSlot = (
    teamId: TeamId,
    pos: CourtPos,
    playerNumber: number | undefined
  ) => {
    const team = teamId === 'A' ? match.teamA : match.teamB;
    if (playerNumber !== undefined) {
      const player = team.players.find((p) => p.number === playerNumber);
      if (!player) {
        pushToast('error', `ไม่พบเบอร์ #${playerNumber} ในรายชื่อเบอร์ ${team.name}`);
        return;
      }
    }

    updateSetByNumber(match.activeSetNumber, (s) => {
      if (s.started) return s;
      const key = teamId === 'A' ? 'startingLineupA' : 'startingLineupB';
      const nextLineup = { ...s[key] };
      if (playerNumber === undefined) {
        delete nextLineup[pos];
      } else {
        for (const [k, v] of Object.entries(nextLineup)) {
          if (v === playerNumber && k !== pos) {
            pushToast('error', `เบอร์ #${playerNumber} ถูกวางในตำแหน่ง ${k} แล้ว`);
            return s;
          }
        }
        nextLineup[pos] = playerNumber;
      }
      return { ...s, [key]: nextLineup };
    });
  };

  const handleSetFirstServe = (teamId: TeamId) => {
    updateSetByNumber(match.activeSetNumber, (s) => {
      if (s.started) return s;
      return { ...s, firstServeTeam: teamId, servingTeam: teamId };
    });
  };

  const handleCopyPreviousSet = (setNumber: number) => {
    if (setNumber <= 1) return;
    const prevSet = match.sets.find((s) => s.setNumber === setNumber - 1);
    if (!prevSet) return;
    updateSetByNumber(setNumber, (s) => {
      if (s.started) return s;
      const alternateServe: TeamId | null =
        prevSet.firstServeTeam === 'A' ? 'B' : prevSet.firstServeTeam === 'B' ? 'A' : null;
      return {
        ...s,
        startingLineupA: { ...prevSet.startingLineupA },
        startingLineupB: { ...prevSet.startingLineupB },
        firstServeTeam: alternateServe,
        servingTeam: alternateServe,
      };
    });
    pushToast('info', `คัดลอกตัวจริงจากเซ็ต ${setNumber - 1} แล้ว`);
  };

  const handleStartSetScoring = (setNumber: number) => {
    const targetSet = match.sets.find((s) => s.setNumber === setNumber);
    if (!targetSet) return;

    if (targetSet.started) {
      updateActiveMatch((prev) => ({
        ...prev,
        activeSetNumber: setNumber,
        activeStep: 'scoring',
      }));
      return;
    }

    const vA = validateTeamLineup(targetSet.startingLineupA, match.teamA.players, match.teamA.name);
    const vB = validateTeamLineup(targetSet.startingLineupB, match.teamB.players, match.teamB.name);

    if (!vA.valid || !vB.valid || !targetSet.firstServeTeam) {
      const firstErr =
        targetSet.firstServeTeam === null
          ? 'กรุณาเลือกทีมที่เสิร์ฟก่อน'
          : vA.errors[0] || vB.errors[0];
      pushToast('error', 'ยังไม่สามารถเริ่มเซ็ตได้', firstErr);
      return;
    }

    updateActiveMatch((prev) => ({
      ...prev,
      activeSetNumber: setNumber,
      activeStep: 'scoring',
      sets: prev.sets.map((s) =>
        s.setNumber === setNumber
          ? {
              ...s,
              started: true,
              startTime: formatTimeNow(),
              servingTeam: s.firstServeTeam,
              currentCourtA: { ...s.startingLineupA },
              currentCourtB: { ...s.startingLineupB },
            }
          : s
      ),
    }));
  };

  // Step 4 Live Scoring + Event History (NO Libero locks or auto-swaps)
  const handleScorePoint = (scoringTeam: TeamId) => {
    updateActiveMatch((prev) => {
      const target = prev.sets.find((s) => s.setNumber === prev.activeSetNumber);
      if (!target || !target.started || target.finished) return prev;

      const beforeSnap = takeSnapshot(target);
      const servingBefore = target.servingTeam || target.firstServeTeam || 'A';
      const isSideOut = servingBefore !== scoringTeam;

      let nextCourtA = { ...target.currentCourtA };
      let nextCourtB = { ...target.currentCourtB };

      const nextScoreA = target.scoreA + (scoringTeam === 'A' ? 1 : 0);
      const nextScoreB = target.scoreB + (scoringTeam === 'B' ? 1 : 0);
      const nowTime = formatTimeNow();

      if (isSideOut) {
        if (scoringTeam === 'A') {
          nextCourtA = rotateClockwise(nextCourtA);
        } else {
          nextCourtB = rotateClockwise(nextCourtB);
        }
      }

      const serverCourt = scoringTeam === 'A' ? nextCourtA : nextCourtB;
      const serverNumber = serverCourt.I ?? null;
      const { finished, winner } = checkSetFinished(
        nextScoreA,
        nextScoreB,
        target.setNumber,
        prev.rules
      );

      const note = isSideOut ? 'หมุนตำแหน่ง ↻' : 'เสิร์ฟต่อ';

      const updatedBase: SetState = {
        ...target,
        scoreA: nextScoreA,
        scoreB: nextScoreB,
        servingTeam: scoringTeam,
        currentCourtA: nextCourtA,
        currentCourtB: nextCourtB,
        finished,
        winner,
        endTime: finished ? nowTime : null,
        rallies: [
          ...target.rallies,
          {
            rallyNumber: target.rallies.length + 1,
            scoringTeam,
            servingTeamBefore: servingBefore,
            servingTeamAfter: scoringTeam,
            serverNumber,
            rotated: isSideOut,
            scoreA: nextScoreA,
            scoreB: nextScoreB,
            note,
            timestamp: nowTime,
          },
        ],
      };

      const afterSnap = takeSnapshot(updatedBase);
      const teamLabel = scoringTeam === 'A' ? prev.teamA.shortCode : prev.teamB.shortCode;
      const newEvent: SetEventRecord = {
        id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        seq: target.events.length + 1,
        type: 'point',
        team: scoringTeam,
        scoreA: nextScoreA,
        scoreB: nextScoreB,
        serverNumber,
        label: `${teamLabel} ได้แต้ม (+1)`,
        note,
        timestamp: nowTime,
        beforeSnapshot: beforeSnap,
        afterSnapshot: afterSnap,
      };

      return {
        ...prev,
        sets: prev.sets.map((s) =>
          s.setNumber === target.setNumber
            ? { ...updatedBase, events: [...target.events, newEvent], redoStack: [] }
            : s
        ),
      };
    });
  };

  const handleDecrementTeamPoint = (teamId: TeamId) => {
    const target = match.sets.find((s) => s.setNumber === match.activeSetNumber);
    if (!target) return;

    let lastIdx = -1;
    for (let i = target.events.length - 1; i >= 0; i--) {
      if (target.events[i].type === 'point' && target.events[i].team === teamId) {
        lastIdx = i;
        break;
      }
    }
    if (lastIdx === -1) return;

    const revertedEvents = target.events.slice(lastIdx);
    const snap = target.events[lastIdx].beforeSnapshot;

    updateSetByNumber(match.activeSetNumber, (s) => {
      const restored = applySnapshotToSet(s, snap);
      return {
        ...restored,
        events: s.events.slice(0, lastIdx),
        redoStack: [...revertedEvents, ...s.redoStack],
      };
    });

    const teamName = teamId === 'A' ? match.teamA.shortCode : match.teamB.shortCode;
    pushToast(
      'info',
      `ลดคะแนน ${teamName} (-1) แล้ว`,
      revertedEvents.length > 1
        ? `ย้อนกลับ ${revertedEvents.length} เหตุการณ์เรียบร้อย (กด Redo ได้)`
        : `ย้อนกลับเป็น ${snap.scoreA}-${snap.scoreB} พร้อมคืนตำแหน่งและผู้เสิร์ฟเดิม`
    );
  };

  const handleUndo = () => {
    const target = match.sets.find((s) => s.setNumber === match.activeSetNumber);
    if (!target || target.events.length === 0) return;
    const last = target.events[target.events.length - 1];

    updateSetByNumber(match.activeSetNumber, (s) => {
      const restored = applySnapshotToSet(s, last.beforeSnapshot);
      return {
        ...restored,
        events: s.events.slice(0, -1),
        redoStack: [last, ...s.redoStack],
      };
    });
    pushToast(
      'info',
      `Undo: ${last.label}`,
      `ย้อนกลับเป็น ${last.beforeSnapshot.scoreA}-${last.beforeSnapshot.scoreB}`
    );
  };

  const handleRedo = () => {
    const target = match.sets.find((s) => s.setNumber === match.activeSetNumber);
    if (!target || target.redoStack.length === 0) return;
    const nextEv = target.redoStack[0];

    updateSetByNumber(match.activeSetNumber, (s) => {
      const restored = applySnapshotToSet(s, nextEv.afterSnapshot);
      return {
        ...restored,
        events: [...s.events, nextEv],
        redoStack: s.redoStack.slice(1),
      };
    });
    pushToast('info', `Redo: ${nextEv.label}`, `ทำซ้ำเป็น ${nextEv.scoreA}-${nextEv.scoreB}`);
  };

  const handleRollbackToEvent = (targetSeq: number) => {
    const target = match.sets.find((s) => s.setNumber === match.activeSetNumber);
    if (!target || target.events.length === 0) return;

    if (targetSeq === 0) {
      const firstSnap = target.events[0].beforeSnapshot;
      updateSetByNumber(match.activeSetNumber, (s) => {
        const restored = applySnapshotToSet(s, firstSnap);
        return {
          ...restored,
          events: [],
          redoStack: [...s.events, ...s.redoStack],
        };
      });
      pushToast('info', 'ย้อนกลับไปจุดเริ่มต้นเซ็ต (0-0) แล้ว');
      return;
    }

    const idx = target.events.findIndex((e) => e.seq === targetSeq);
    if (idx === -1) return;
    const targetEvent = target.events[idx];
    const undone = target.events.slice(idx + 1);

    updateSetByNumber(match.activeSetNumber, (s) => {
      const restored = applySnapshotToSet(s, targetEvent.afterSnapshot);
      return {
        ...restored,
        events: s.events.slice(0, idx + 1),
        redoStack: [...undone, ...s.redoStack],
      };
    });
    pushToast(
      'info',
      `ย้อนกลับถึงเหตุการณ์ #${targetSeq}`,
      `สถานะสกอร์ ${targetEvent.scoreA}-${targetEvent.scoreB}`
    );
  };

  const handleRecordTimeout = (teamId: TeamId): boolean => {
    const target = match.sets.find((s) => s.setNumber === match.activeSetNumber);
    if (!target || !target.started || target.finished) return false;

    const used = teamId === 'A' ? target.timeoutsUsedA : target.timeoutsUsedB;
    const team = teamId === 'A' ? match.teamA : match.teamB;
    if (used >= match.rules.maxTimeoutsPerSet) {
      pushToast(
        'error',
        `เวลานอกเกินโควตา (${team.name})`,
        `ใช้สิทธิ์ครบ ${match.rules.maxTimeoutsPerSet} ครั้งในเซ็ตนี้แล้ว`
      );
      return false;
    }

    updateSetByNumber(match.activeSetNumber, (s) => {
      const beforeSnap = takeSnapshot(s);
      const nowTime = formatTimeNow();
      const serverCourt = s.servingTeam === 'A' ? s.currentCourtA : s.currentCourtB;
      const serverNum = serverCourt.I ?? null;

      const updatedBase: SetState = {
        ...s,
        timeoutsUsedA: teamId === 'A' ? s.timeoutsUsedA + 1 : s.timeoutsUsedA,
        timeoutsUsedB: teamId === 'B' ? s.timeoutsUsedB + 1 : s.timeoutsUsedB,
        timeouts: [
          ...s.timeouts,
          {
            id: `to_${Date.now()}`,
            team: teamId,
            scoreA: s.scoreA,
            scoreB: s.scoreB,
            timestamp: nowTime,
          },
        ],
      };
      const afterSnap = takeSnapshot(updatedBase);
      const newEv: SetEventRecord = {
        id: `ev_to_${Date.now()}`,
        seq: s.events.length + 1,
        type: 'timeout',
        team: teamId,
        scoreA: s.scoreA,
        scoreB: s.scoreB,
        serverNumber: serverNum,
        label: `${team.shortCode} ขอเวลานอก`,
        note: `เวลานอกครั้งที่ ${used + 1}/${match.rules.maxTimeoutsPerSet}`,
        timestamp: nowTime,
        beforeSnapshot: beforeSnap,
        afterSnapshot: afterSnap,
      };
      return { ...updatedBase, events: [...s.events, newEv], redoStack: [] };
    });
    return true;
  };

  const handleRecordSubstitution = (
    teamId: TeamId,
    pos: CourtPos,
    playerOut: number,
    playerIn: number
  ): boolean => {
    const target = match.sets.find((s) => s.setNumber === match.activeSetNumber);
    if (!target || !target.started || target.finished) return false;

    const team = teamId === 'A' ? match.teamA : match.teamB;
    const used = teamId === 'A' ? target.subsUsedA : target.subsUsedB;
    if (used >= match.rules.maxSubsPerSet) {
      pushToast(
        'error',
        `เปลี่ยนตัวเกินโควตา (${team.name})`,
        `ใช้สิทธิ์ครบ ${match.rules.maxSubsPerSet} ครั้งในเซ็ตนี้แล้ว`
      );
      return false;
    }

    const court = teamId === 'A' ? target.currentCourtA : target.currentCourtB;
    if (Object.values(court).includes(playerIn)) {
      pushToast('error', `เบอร์ #${playerIn} อยู่ในสนามอยู่แล้ว`);
      return false;
    }

    updateSetByNumber(match.activeSetNumber, (s) => {
      const beforeSnap = takeSnapshot(s);
      const nowTime = formatTimeNow();
      const courtKey = teamId === 'A' ? 'currentCourtA' : 'currentCourtB';
      const pairsKey = teamId === 'A' ? 'subPairsA' : 'subPairsB';
      const nextPairs = { ...s[pairsKey], [playerOut]: playerIn, [playerIn]: playerOut };
      const serverCourt = s.servingTeam === 'A' ? s.currentCourtA : s.currentCourtB;
      const serverNum = serverCourt.I ?? null;

      const updatedBase: SetState = {
        ...s,
        [courtKey]: { ...s[courtKey], [pos]: playerIn },
        [pairsKey]: nextPairs,
        subsUsedA: teamId === 'A' ? s.subsUsedA + 1 : s.subsUsedA,
        subsUsedB: teamId === 'B' ? s.subsUsedB + 1 : s.subsUsedB,
        substitutions: [
          ...s.substitutions,
          {
            id: `sub_${Date.now()}`,
            team: teamId,
            playerOut,
            playerIn,
            position: pos,
            scoreA: s.scoreA,
            scoreB: s.scoreB,
            timestamp: nowTime,
          },
        ],
      };
      const afterSnap = takeSnapshot(updatedBase);
      const newEv: SetEventRecord = {
        id: `ev_sub_${Date.now()}`,
        seq: s.events.length + 1,
        type: 'sub',
        team: teamId,
        scoreA: s.scoreA,
        scoreB: s.scoreB,
        serverNumber: serverNum,
        label: `${team.shortCode} เปลี่ยนตัว (#${playerOut} → #${playerIn})`,
        note: `เปลี่ยนตัวปกติ: ออก #${playerOut} → เข้า #${playerIn} (${pos} · ครั้งที่ ${used + 1}/${match.rules.maxSubsPerSet})`,
        timestamp: nowTime,
        beforeSnapshot: beforeSnap,
        afterSnapshot: afterSnap,
      };
      return { ...updatedBase, events: [...s.events, newEv], redoStack: [] };
    });
    return true;
  };

  const handleRecordLiberoSwap = (
    teamId: TeamId,
    pos: CourtPos,
    playerOut: number,
    playerIn: number
  ): boolean => {
    const target = match.sets.find((s) => s.setNumber === match.activeSetNumber);
    if (!target || !target.started || target.finished) return false;

    const team = teamId === 'A' ? match.teamA : match.teamB;
    const court = teamId === 'A' ? target.currentCourtA : target.currentCourtB;
    if (Object.values(court).includes(playerIn)) {
      pushToast('error', `เบอร์ #${playerIn} อยู่ในสนามอยู่แล้ว`);
      return false;
    }

    updateSetByNumber(match.activeSetNumber, (s) => {
      const beforeSnap = takeSnapshot(s);
      const nowTime = formatTimeNow();
      const courtKey = teamId === 'A' ? 'currentCourtA' : 'currentCourtB';
      const serverCourt = s.servingTeam === 'A' ? s.currentCourtA : s.currentCourtB;
      const serverNum = serverCourt.I ?? null;

      const updatedBase: SetState = {
        ...s,
        [courtKey]: { ...s[courtKey], [pos]: playerIn },
        liberoLogs: [
          ...s.liberoLogs,
          {
            id: `lib_${Date.now()}`,
            team: teamId,
            action: 'swap',
            liberoNumber: playerIn,
            regularPlayerNumber: playerOut,
            position: pos,
            scoreA: s.scoreA,
            scoreB: s.scoreB,
            timestamp: nowTime,
          },
        ],
      };
      const afterSnap = takeSnapshot(updatedBase);
      const newEv: SetEventRecord = {
        id: `ev_lib_${Date.now()}`,
        seq: s.events.length + 1,
        type: 'libero_swap',
        team: teamId,
        scoreA: s.scoreA,
        scoreB: s.scoreB,
        serverNumber: serverNum,
        label: `${team.shortCode} สลับลิเบอโร (#${playerOut} → #${playerIn})`,
        note: `สลับลิเบอโร: #${playerOut} → #${playerIn} (ตำแหน่ง ${pos} · ไม่นับโควตา)`,
        timestamp: nowTime,
        beforeSnapshot: beforeSnap,
        afterSnapshot: afterSnap,
      };
      return { ...updatedBase, events: [...s.events, newEv], redoStack: [] };
    });
    return true;
  };

  const handleManualAdjustServeOrRotate = (
    teamId: TeamId,
    action: 'set_serve' | 'rotate_cw' | 'rotate_ccw'
  ) => {
    const team = teamId === 'A' ? match.teamA : match.teamB;

    updateSetByNumber(match.activeSetNumber, (s) => {
      const beforeSnap = takeSnapshot(s);
      const nowTime = formatTimeNow();
      let nextServing = s.servingTeam;
      let courtA = { ...s.currentCourtA };
      let courtB = { ...s.currentCourtB };

      if (action === 'set_serve') {
        nextServing = teamId;
      } else {
        const steps = action === 'rotate_cw' ? 1 : 5;
        for (let i = 0; i < steps; i++) {
          if (teamId === 'A') {
            courtA = rotateClockwise(courtA);
          } else {
            courtB = rotateClockwise(courtB);
          }
        }
      }

      const serverCourt = nextServing === 'A' ? courtA : courtB;
      const serverNum = serverCourt.I ?? null;

      const updatedBase: SetState = {
        ...s,
        servingTeam: nextServing,
        currentCourtA: courtA,
        currentCourtB: courtB,
      };
      const afterSnap = takeSnapshot(updatedBase);
      const actionLabel =
        action === 'set_serve'
          ? 'ปรับแก้ฝ่ายเสิร์ฟ'
          : action === 'rotate_cw'
            ? 'หมุนตำแหน่งตามเข็ม'
            : 'หมุนตำแหน่งทวนเข็ม';
      const newEv: SetEventRecord = {
        id: `ev_adj_${Date.now()}`,
        seq: s.events.length + 1,
        type: 'manual_adjust',
        team: teamId,
        scoreA: s.scoreA,
        scoreB: s.scoreB,
        serverNumber: serverNum,
        label: `${team.shortCode}: ${actionLabel}`,
        note: `ปรับแก้คะแนน/ตำแหน่ง · ${actionLabel}`,
        timestamp: nowTime,
        beforeSnapshot: beforeSnap,
        afterSnapshot: afterSnap,
      };
      return { ...updatedBase, events: [...s.events, newEv], redoStack: [] };
    });

    pushToast('info', 'ปรับตำแหน่ง/ฝ่ายเสิร์ฟแล้ว');
  };

  const handleFinishMatchAndGoToSummary = () => {
    const wasInProgress = match.status === 'in_progress';
    updateActiveMatch((prev) => ({
      ...prev,
      status: 'finished',
      activeStep: 'summary',
    }));
    if (wasInProgress) {
      setSettings((prev) => ({
        ...prev,
        matchesSinceBackup: prev.matchesSinceBackup + 1,
      }));
    }
    setIsReadOnlyView(false);
  };

  const handleSelectStep = (step: WorkflowStep) => {
    if (isReadOnlyView && step !== 'summary') return;
    updateActiveMatch((prev) => ({ ...prev, activeStep: step }));
  };

  // Multi-match / History / Settings handlers
  const createFreshMatch = () => {
    const fresh = createInitialMatchRecord(directory, settings.defaultRules);
    setMatches((prev) => [fresh, ...prev]);
    setActiveMatchId(fresh.id);
    setIsReadOnlyView(false);
    setTopSection('match');
    void saveMatchToDb(fresh);
    void saveActiveMatchIdToDb(fresh.id);
    pushToast(
      'success',
      'สร้างแมตช์ใหม่แล้ว',
      'รายชื่อคณะและเบอร์เสื้อที่บันทึกไว้พร้อมใช้งานทันที'
    );
  };

  const handleRequestNewMatch = () => {
    if (match.status === 'finished' || isReadOnlyView || !hasMatchStartedOrEdited(match)) {
      createFreshMatch();
    } else {
      setNewMatchModalOpen(true);
    }
  };

  const handleResumeMatch = (matchId: string) => {
    const target = matches.find((m) => m.id === matchId);
    if (!target) return;
    setActiveMatchId(target.id);
    setIsReadOnlyView(false);
    setTopSection('match');
    const hasStarted = target.sets.some((s) => s.started);
    if (hasStarted && target.activeStep !== 'scoring') {
      updateActiveMatch((prev) => ({ ...prev, activeStep: 'scoring' }));
    }
  };

  const handleViewReadOnlyFromHistory = (matchId: string) => {
    const target = matches.find((m) => m.id === matchId);
    if (!target) return;
    setActiveMatchId(target.id);
    setIsReadOnlyView(target.status === 'finished');
    setTopSection('match');
    setMatches((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, activeStep: 'summary' } : m))
    );
  };

  const handleExportPdfFromHistory = (matchId: string) => {
    const target = matches.find((m) => m.id === matchId);
    if (!target) return;
    setActiveMatchId(target.id);
    setIsReadOnlyView(target.status === 'finished');
    setTopSection('match');
    setMatches((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, activeStep: 'summary' } : m))
    );
    setAutoExportPdfToken((t) => t + 1);
  };

  const handleDuplicateMatch = (matchId: string) => {
    const src = matches.find((m) => m.id === matchId);
    if (!src) return;
    const dup = duplicateMatchRecord(src, directory);
    setMatches((prev) => [dup, ...prev]);
    setActiveMatchId(dup.id);
    setIsReadOnlyView(false);
    setTopSection('match');
    void saveMatchToDb(dup);
    pushToast(
      'success',
      `ทำซ้ำแมตช์ ${dup.teamA.shortCode} vs ${dup.teamB.shortCode} แล้ว`,
      'คัดลอกทีม กติกา และเบอร์ผู้เล่นทั้งหมดพร้อมแข่งใหม่'
    );
  };

  const handleUnlockEditMatch = (matchId: string) => {
    const nowIso = new Date().toISOString();
    setMatches((prev) =>
      prev.map((m) => {
        if (m.id !== matchId) return m;
        const updated: MatchRecord = {
          ...m,
          editedAt: nowIso,
          updatedAt: nowIso,
          editLogs: [
            ...m.editLogs,
            { editedAt: nowIso, summary: 'ปลดล็อกแก้ไขผลแมตช์จากหน้าประวัติ' },
          ],
          activeStep: 'scoring',
        };
        void saveMatchToDb(updated);
        return updated;
      })
    );
    setActiveMatchId(matchId);
    setIsReadOnlyView(false);
    setTopSection('match');
    pushToast(
      'warning',
      'ปลดล็อกแก้ไขแมตช์แล้ว',
      'ระบบได้บันทึกเวลาการแก้ไขล่าสุดลงในประวัติและสกอร์ชีทแล้ว'
    );
  };

  const handleDeleteMatch = (matchId: string) => {
    void deleteMatchFromDb(matchId);
    setMatches((prev) => {
      const remaining = prev.filter((m) => m.id !== matchId);
      if (activeMatchId === matchId) {
        if (remaining.length > 0) {
          setActiveMatchId(remaining[0].id);
          setIsReadOnlyView(remaining[0].status === 'finished');
        } else {
          const fresh = createInitialMatchRecord(directory, settings.defaultRules);
          void saveMatchToDb(fresh);
          setActiveMatchId(fresh.id);
          setIsReadOnlyView(false);
          return [fresh];
        }
      }
      return remaining;
    });
    pushToast('info', 'ลบข้อมูลแมตช์ออกจากเครื่องแล้ว');
  };

  const handleExportBackup = () => {
    const payload = buildBackupPayload(directory, settings, matches);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ubu_volleyball_backup_${getTodayDateISO()}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setSettings((prev) => ({
      ...prev,
      lastBackupAt: new Date().toISOString(),
      matchesSinceBackup: 0,
    }));
    pushToast(
      'success',
      'ส่งออกไฟล์สำรอง JSON สำเร็จ',
      `บันทึก ${matches.length} แมตช์ และรายชื่อคณะทั้งหมดแล้ว`
    );
  };

  const handleImportBackup = async (data: {
    directory: FacultyDirectoryState;
    settings: AppSettings;
    matches: MatchRecord[];
  }) => {
    setDirectory(data.directory);
    setSettings({ ...data.settings, matchesSinceBackup: 0 });

    let nextMatches = data.matches;
    if (nextMatches.length === 0) {
      nextMatches = [createInitialMatchRecord(data.directory, data.settings.defaultRules)];
    }
    setMatches(nextMatches);
    setActiveMatchId(nextMatches[0].id);
    setIsReadOnlyView(nextMatches[0].status === 'finished');

    await saveDirectoryToDb(data.directory);
    await saveSettingsToDb({ ...data.settings, matchesSinceBackup: 0 });
    await replaceAllMatchesInDb(nextMatches);
    await saveActiveMatchIdToDb(nextMatches[0].id);

    pushToast(
      'success',
      'กู้คืนข้อมูลสำรองสำเร็จ',
      `นำเข้า ${nextMatches.length} แมตช์ และ ${data.directory.faculties.length} คณะเรียบร้อย`
    );
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] text-slate-700 text-sm font-bold">
        กำลังโหลดฐานข้อมูลสกอร์ชีทวอลเลย์บอล ม.อุบลฯ...
      </div>
    );
  }

  const matchResult = getMatchResult(match.sets, match.rules);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      <StepHeader
        topSection={topSection}
        activeStep={match.activeStep}
        inProgressCount={inProgressCount}
        isViewingArchivedReadOnly={isReadOnlyView}
        onSelectTopSection={(sec) => {
          setTopSection(sec);
        }}
        onSelectStep={handleSelectStep}
        onRequestNewMatch={handleRequestNewMatch}
        onQuickBackup={handleExportBackup}
      />

      <ToastBanner toasts={toasts} onDismiss={dismissToast} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-10">
        {topSection === 'match' && (
          <>
            {match.activeStep === 'setup' && (
              <MatchSetupStep
                info={match.info}
                rules={match.rules}
                teamA={match.teamA}
                teamB={match.teamB}
                faculties={directory.faculties}
                savedRosterCounts={savedRosterCounts}
                onUpdateInfo={handleUpdateInfo}
                onChangeCategory={handleChangeCategory}
                onUpdateRules={handleUpdateRules}
                onSelectFacultyForTeam={handleSelectFacultyForTeam}
                onUpdateTeam={handleUpdateTeam}
                onAddFaculty={handleAddFaculty}
                onUpdateFaculty={handleUpdateFaculty}
                onDeleteFaculty={handleDeleteFaculty}
                onResetFaculties={handleResetFaculties}
                onLoadSampleMatch={handleLoadSampleMatch}
                onNext={() => handleSelectStep('roster')}
              />
            )}

            {match.activeStep === 'roster' && (
              <RosterStep
                teamA={match.teamA}
                teamB={match.teamB}
                category={match.info.category}
                rules={match.rules}
                onAddPlayer={handleAddPlayer}
                onUpdatePlayer={handleUpdatePlayer}
                onDeletePlayer={handleDeletePlayer}
                onFillQuickRange={handleFillQuickRange}
                onNext={() => handleSelectStep('lineup')}
              />
            )}

            {match.activeStep === 'lineup' && (
              <LineupStep
                sets={match.sets}
                activeSetNumber={match.activeSetNumber}
                rules={match.rules}
                teamA={match.teamA}
                teamB={match.teamB}
                onSelectSet={(n) => updateActiveMatch((prev) => ({ ...prev, activeSetNumber: n }))}
                onAssignLineupSlot={handleAssignLineupSlot}
                onSetFirstServe={handleSetFirstServe}
                onCopyPreviousSet={handleCopyPreviousSet}
                onStartSetScoring={handleStartSetScoring}
              />
            )}

            {match.activeStep === 'scoring' && (
              <LiveScoringStep
                sets={match.sets}
                activeSetNumber={match.activeSetNumber}
                rules={match.rules}
                teamA={match.teamA}
                teamB={match.teamB}
                onSelectSet={(n) => updateActiveMatch((prev) => ({ ...prev, activeSetNumber: n }))}
                onScorePoint={handleScorePoint}
                onDecrementTeamPoint={handleDecrementTeamPoint}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onRollbackToEvent={handleRollbackToEvent}
                onRecordTimeout={handleRecordTimeout}
                onRecordSubstitution={handleRecordSubstitution}
                onRecordLiberoSwap={handleRecordLiberoSwap}
                onManualAdjustServeOrRotate={handleManualAdjustServeOrRotate}
                onGoToLineup={(n) =>
                  updateActiveMatch((prev) => ({
                    ...prev,
                    activeSetNumber: n,
                    activeStep: 'lineup',
                  }))
                }
                onFinishMatchAndGoToSummary={handleFinishMatchAndGoToSummary}
              />
            )}

            {match.activeStep === 'summary' && (
              <ScoresheetSummaryStep
                match={match}
                readOnly={isReadOnlyView}
                autoExportPdfToken={autoExportPdfToken}
                onGoToScoring={() => handleSelectStep('scoring')}
                onBackToHistory={() => setTopSection('history')}
                onUnlockEdit={() => handleUnlockEditMatch(match.id)}
                onNotify={pushToast}
              />
            )}
          </>
        )}

        {topSection === 'in_progress' && (
          <InProgressMatchesView
            matches={matches}
            activeMatchId={match.id}
            onResumeMatch={handleResumeMatch}
            onDeleteMatch={handleDeleteMatch}
            onCreateNewMatch={handleRequestNewMatch}
          />
        )}

        {topSection === 'history' && (
          <MatchHistoryView
            matches={matches}
            faculties={directory.faculties}
            settings={settings}
            onViewReadOnly={handleViewReadOnlyFromHistory}
            onExportPdfFromHistory={handleExportPdfFromHistory}
            onDuplicateMatch={handleDuplicateMatch}
            onUnlockEditMatch={handleUnlockEditMatch}
            onDeleteMatch={handleDeleteMatch}
            onQuickBackup={handleExportBackup}
          />
        )}

        {topSection === 'settings' && (
          <SettingsView
            directory={directory}
            settings={settings}
            matches={matches}
            savedRosterCounts={savedRosterCounts}
            onAddFaculty={handleAddFaculty}
            onUpdateFaculty={handleUpdateFaculty}
            onDeleteFaculty={handleDeleteFaculty}
            onResetFaculties={handleResetFaculties}
            onUpdateDefaultRules={(patch) =>
              setSettings((prev) => ({
                ...prev,
                defaultRules: { ...prev.defaultRules, ...patch },
              }))
            }
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onNotify={pushToast}
          />
        )}
      </main>

      {/* Quiet Footer (desktop only, hidden in print) */}
      <footer className="no-print hidden md:block border-t border-slate-200 bg-white py-3 px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <span>
            สกอร์ชีทวอลเลย์บอลดิจิทัล · กีฬาภายในมหาวิทยาลัยอุบลราชธานี · บันทึกอัตโนมัติใน IndexedDB
          </span>
          <span className="font-mono-num">
            {match.teamA.shortCode} {matchResult.setsWonA} - {matchResult.setsWonB}{' '}
            {match.teamB.shortCode}
          </span>
        </div>
      </footer>

      {/* Start New Match Confirmation Modal (preserves current in-progress match safely) */}
      {newMatchModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setNewMatchModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-slate-900">สร้างแมตช์ใหม่?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              แมตช์ปัจจุบัน (
              <span className="font-bold text-slate-900">
                {match.teamA.shortCode} vs {match.teamB.shortCode}
              </span>
              ) จะถูกเก็บไว้อย่างปลอดภัยในเมนู <strong>&ldquo;แมตช์ที่ค้างอยู่&rdquo;</strong>{' '}
              เพื่อกลับมาแข่งต่อได้ตลอดเวลา
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setNewMatchModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
              >
                อยู่แมตช์เดิม
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewMatchModalOpen(false);
                  createFreshMatch();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-bold text-white cursor-pointer"
              >
                ยืนยันสร้างคู่ใหม่
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
