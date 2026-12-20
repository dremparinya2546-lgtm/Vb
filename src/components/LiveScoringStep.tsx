import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Flag,
  History,
  Minus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Trophy,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import {
  CourtPos,
  JerseyPlayer,
  MatchRules,
  SetEventRecord,
  SetState,
  TeamId,
  TeamInfo,
} from '../types/volleyball';
import {
  COURT_POSITIONS,
  getMatchResult,
  getPlayerByNumber,
  getTargetPointsForSet,
} from '../utils/volleyballLogic';
import { VolleyballCourtPlan } from './VolleyballCourtPlan';
import { ScoreProgressionTables } from './ScoreProgressionTables';

interface LiveScoringStepProps {
  sets: SetState[];
  activeSetNumber: number;
  rules: MatchRules;
  teamA: TeamInfo;
  teamB: TeamInfo;
  onSelectSet: (setNumber: number) => void;
  onScorePoint: (teamId: TeamId) => void;
  onDecrementTeamPoint: (teamId: TeamId) => void;
  onUndo: () => void;
  onRedo: () => void;
  onRollbackToEvent: (eventSeq: number) => void;
  onRecordTimeout: (teamId: TeamId) => boolean;
  onRecordSubstitution: (
    teamId: TeamId,
    pos: CourtPos,
    playerOut: number,
    playerIn: number
  ) => boolean;
  onRecordLiberoSwap: (
    teamId: TeamId,
    pos: CourtPos,
    playerOut: number,
    playerIn: number
  ) => boolean;
  onManualAdjustServeOrRotate: (
    teamId: TeamId,
    action: 'set_serve' | 'rotate_cw' | 'rotate_ccw'
  ) => void;
  onGoToLineup: (setNumber: number) => void;
  onFinishMatchAndGoToSummary: () => void;
}

export const LiveScoringStep: React.FC<LiveScoringStepProps> = ({
  sets,
  activeSetNumber,
  rules,
  teamA,
  teamB,
  onSelectSet,
  onScorePoint,
  onDecrementTeamPoint,
  onUndo,
  onRedo,
  onRollbackToEvent,
  onRecordTimeout,
  onRecordSubstitution,
  onRecordLiberoSwap,
  onManualAdjustServeOrRotate,
  onGoToLineup,
  onFinishMatchAndGoToSummary,
}) => {
  const currentSet = sets.find((s) => s.setNumber === activeSetNumber) || sets[0];
  const matchResult = getMatchResult(sets, rules);
  const targetPoints = getTargetPointsForSet(currentSet.setNumber, rules);

  // Modals
  const [subModalTeam, setSubModalTeam] = useState<TeamId | null>(null);
  const [subMode, setSubMode] = useState<'regular' | 'libero'>('regular');
  const [selectedOutSlot, setSelectedOutSlot] = useState<{
    pos: CourtPos;
    num: number;
  } | null>(null);

  const [tappedCourtContext, setTappedCourtContext] = useState<{
    teamId: TeamId;
    pos: CourtPos;
    playerNum: number;
  } | null>(null);
  const [tapSwapMode, setTapSwapMode] = useState<'regular' | 'libero'>('regular');

  const [rotationCheckOpen, setRotationCheckOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [finishConfirmOpen, setFinishConfirmOpen] = useState(false);

  // Confirmation modal for -1 when subsequent events exist
  const [minusConfirmModal, setMinusConfirmModal] = useState<{
    teamId: TeamId;
    eventsToRevert: SetEventRecord[];
  } | null>(null);

  const [timeoutTimer, setTimeoutTimer] = useState<{
    teamName: string;
    secondsLeft: number;
  } | null>(null);

  useEffect(() => {
    if (!timeoutTimer || timeoutTimer.secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setTimeoutTimer((prev) => {
        if (!prev) return null;
        if (prev.secondsLeft <= 1) return { ...prev, secondsLeft: 0 };
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timeoutTimer]);

  const handleTimeoutClick = (teamId: TeamId) => {
    const ok = onRecordTimeout(teamId);
    if (ok) {
      setTimeoutTimer({
        teamName: teamId === 'A' ? teamA.name : teamB.name,
        secondsLeft: 30,
      });
    }
  };

  const handleMinusClick = (teamId: TeamId) => {
    let lastIdx = -1;
    for (let i = currentSet.events.length - 1; i >= 0; i--) {
      if (currentSet.events[i].type === 'point' && currentSet.events[i].team === teamId) {
        lastIdx = i;
        break;
      }
    }
    if (lastIdx === -1) return;

    const eventsToRevert = currentSet.events.slice(lastIdx);
    if (eventsToRevert.length > 1) {
      setMinusConfirmModal({ teamId, eventsToRevert });
    } else {
      onDecrementTeamPoint(teamId);
    }
  };

  if (!currentSet.started) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 text-center space-y-4 max-w-xl mx-auto mt-6">
        <h2 className="text-xl font-extrabold text-slate-900">
          เซ็ตที่ {currentSet.setNumber} ยังไม่ได้เริ่มการแข่งขัน
        </h2>
        <p className="text-sm text-slate-600">
          กรุณาวางเบอร์ตัวจริง 6 คนแรกบนแปลนสนาม (ตำแหน่ง I–VI) และเลือกทีมเสิร์ฟก่อน
        </p>
        <button
          type="button"
          onClick={() => onGoToLineup(currentSet.setNumber)}
          className="min-h-[48px] px-6 py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer"
        >
          ไปจัดตัวจริง เซ็ต {currentSet.setNumber}
        </button>
      </div>
    );
  }

  const serverTeam = currentSet.servingTeam === 'A' ? teamA : teamB;
  const serverCourt =
    currentSet.servingTeam === 'A' ? currentSet.currentCourtA : currentSet.currentCourtB;
  const currentServerNumber = serverCourt.I;
  const lastRally =
    currentSet.rallies.length > 0 ? currentSet.rallies[currentSet.rallies.length - 1] : null;

  const hasPointEventA = currentSet.events.some((e) => e.type === 'point' && e.team === 'A');
  const hasPointEventB = currentSet.events.some((e) => e.type === 'point' && e.team === 'B');

  const handleCourtPlayerTap = (teamId: TeamId, pos: CourtPos, currentNumber?: number) => {
    if (currentSet.finished || currentNumber === undefined) return;
    const team = teamId === 'A' ? teamA : teamB;
    const tappedPlayer = getPlayerByNumber(team, currentNumber);
    setTapSwapMode(tappedPlayer?.isLibero ? 'libero' : 'regular');
    setTappedCourtContext({ teamId, pos, playerNum: currentNumber });
  };

  // Helpers for Tapped Player Action Sheet
  const tappedTeam = tappedCourtContext
    ? tappedCourtContext.teamId === 'A'
      ? teamA
      : teamB
    : null;
  const tappedCourt = tappedCourtContext
    ? tappedCourtContext.teamId === 'A'
      ? currentSet.currentCourtA
      : currentSet.currentCourtB
    : {};
  const tappedSubsUsed = tappedCourtContext
    ? tappedCourtContext.teamId === 'A'
      ? currentSet.subsUsedA
      : currentSet.subsUsedB
    : 0;
  const tappedOnCourtSet = new Set(
    Object.values(tappedCourt).filter((n): n is number => n !== undefined)
  );
  const tappedBenchPlayers = tappedTeam
    ? [...tappedTeam.players]
        .filter((p) => !tappedOnCourtSet.has(p.number))
        .sort((a, b) => {
          if (tapSwapMode === 'libero' && a.isLibero !== b.isLibero) {
            return a.isLibero ? -1 : 1;
          }
          return a.number - b.number;
        })
    : [];

  // Helpers for Team Sub / Libero Modal
  const subTeamObj = subModalTeam === 'A' ? teamA : teamB;
  const subCourt = subModalTeam === 'A' ? currentSet.currentCourtA : currentSet.currentCourtB;
  const onCourtNumbers = new Set(
    Object.values(subCourt).filter((n): n is number => n !== undefined)
  );
  const benchPlayersForModal = subModalTeam
    ? [...subTeamObj.players]
        .filter((p) => !onCourtNumbers.has(p.number))
        .sort((a, b) => {
          if (subMode === 'libero' && a.isLibero !== b.isLibero) {
            return a.isLibero ? -1 : 1;
          }
          return a.number - b.number;
        })
    : [];

  const nextSetNum = currentSet.setNumber + 1;
  const hasNextSet = !matchResult.finished && nextSetNum <= rules.bestOfSets;

  return (
    <div className="space-y-4">
      {/* Top Set Tabs & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {sets.slice(0, rules.bestOfSets).map((s) => {
            const active = s.setNumber === activeSetNumber;
            return (
              <button
                key={s.setNumber}
                type="button"
                onClick={() => onSelectSet(s.setNumber)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                เซ็ต {s.setNumber}
                {s.started ? ` (${s.scoreA}-${s.scoreB})` : ''}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setRotationCheckOpen(true)}
            className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>ตรวจหมุน</span>
          </button>

          <button
            type="button"
            onClick={() => setHistoryModalOpen(true)}
            className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <History className="w-4 h-4" />
            <span>ประวัติ ({currentSet.events.length})</span>
          </button>

          <button
            type="button"
            disabled={currentSet.events.length === 0}
            onClick={onUndo}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold text-slate-900 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-4 h-4" />
            <span>Undo</span>
          </button>

          <button
            type="button"
            disabled={currentSet.redoStack.length === 0}
            onClick={onRedo}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold text-slate-900 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <Redo2 className="w-4 h-4" />
            <span>Redo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (matchResult.finished) {
                onFinishMatchAndGoToSummary();
              } else {
                setFinishConfirmOpen(true);
              }
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>จบแมตช์ / สรุปผล</span>
          </button>
        </div>
      </div>

      {/* Timeout Timer Banner */}
      {timeoutTimer && (
        <div className="p-3 bg-slate-900 text-white rounded-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-amber-400 shrink-0" />
            <span className="text-sm font-bold">เวลานอก {timeoutTimer.teamName}</span>
            <span className="font-mono-num text-lg font-extrabold text-amber-400">
              {timeoutTimer.secondsLeft > 0
                ? `00:${String(timeoutTimer.secondsLeft).padStart(2, '0')}`
                : 'หมดเวลา 30 วินาที'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTimeoutTimer(null)}
            className="px-3 py-1.5 bg-white/15 hover:bg-white/25 rounded-lg text-xs font-bold cursor-pointer"
          >
            ปิดนาฬิกา
          </button>
        </div>
      )}

      {/* Scoreboard Header Strip with -1 Buttons Under Each Team Score */}
      <section className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pb-2.5 border-b border-slate-100">
          <span>
            เซ็ต {currentSet.setNumber} · เป้าหมาย {targetPoints} แต้ม (นำ {rules.minLeadPoints}) ·
            เปลี่ยนตัวปกติ {rules.maxSubsPerSet} ครั้ง (สลับลิเบอโรไม่นับโควตา)
          </span>
          <span className="font-semibold text-slate-800">
            {currentSet.finished
              ? `จบเซ็ต · ${currentSet.winner === 'A' ? teamA.name : teamB.name} ชนะ`
              : `เสิร์ฟ: ${serverTeam.shortCode} เบอร์ #${currentServerNumber ?? '-'}${
                  lastRally?.rotated ? ' · หมุนตำแหน่ง ↻' : ''
                }`}
          </span>
        </div>

        <div className="grid grid-cols-11 items-center gap-2 pt-3">
          {/* Team A Score + -1 */}
          <div className="col-span-5 flex flex-col items-center text-center">
            <span className="text-xs sm:text-base font-extrabold text-slate-900 truncate max-w-full">
              {teamA.name}
            </span>
            <span
              className="text-4xl sm:text-6xl font-extrabold font-mono-num leading-none mt-1"
              style={{ color: teamA.color }}
            >
              {currentSet.scoreA}
            </span>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[11px] sm:text-xs text-slate-500 font-mono-num">
                เซ็ต: {matchResult.setsWonA}
              </span>
              <button
                type="button"
                disabled={!hasPointEventA}
                onClick={() => handleMinusClick('A')}
                title={`ลดคะแนนล่าสุดของ ${teamA.shortCode}`}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-red-50 hover:border-red-300 hover:text-red-700 disabled:opacity-35 text-xs font-extrabold font-mono-num text-slate-700 inline-flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Minus className="w-3.5 h-3.5" />
                <span>1</span>
              </button>
            </div>
          </div>

          <div className="col-span-1 flex items-center justify-center">
            <span className="text-xl sm:text-2xl font-extrabold font-mono-num text-slate-400">:</span>
          </div>

          {/* Team B Score + -1 */}
          <div className="col-span-5 flex flex-col items-center text-center">
            <span className="text-xs sm:text-base font-extrabold text-slate-900 truncate max-w-full">
              {teamB.name}
            </span>
            <span
              className="text-4xl sm:text-6xl font-extrabold font-mono-num leading-none mt-1"
              style={{ color: teamB.color }}
            >
              {currentSet.scoreB}
            </span>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[11px] sm:text-xs text-slate-500 font-mono-num">
                เซ็ต: {matchResult.setsWonB}
              </span>
              <button
                type="button"
                disabled={!hasPointEventB}
                onClick={() => handleMinusClick('B')}
                title={`ลดคะแนนล่าสุดของ ${teamB.shortCode}`}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-red-50 hover:border-red-300 hover:text-red-700 disabled:opacity-35 text-xs font-extrabold font-mono-num text-slate-700 inline-flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Minus className="w-3.5 h-3.5" />
                <span>1</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Set Finished Banner */}
      {currentSet.finished && (
        <div className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-7 h-7 text-emerald-700 shrink-0" />
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-emerald-950">
                จบเซ็ตที่ {currentSet.setNumber} ·{' '}
                {currentSet.winner === 'A' ? teamA.name : teamB.name} ชนะ{' '}
                <span className="font-mono-num">
                  {currentSet.scoreA} - {currentSet.scoreB}
                </span>
              </h3>
              <p className="text-xs text-emerald-900 mt-0.5">
                สกอร์เซ็ตรวม: {teamA.shortCode} {matchResult.setsWonA} - {matchResult.setsWonB}{' '}
                {teamB.shortCode}
                {matchResult.finished &&
                  ` (ผู้ชนะแมตช์: ${matchResult.winner === 'A' ? teamA.name : teamB.name})`}
              </p>
            </div>
          </div>

          <div>
            {hasNextSet ? (
              <button
                type="button"
                onClick={() => onGoToLineup(nextSetNum)}
                className="min-h-[48px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer"
              >
                <span>จัดตัวจริง เซ็ตที่ {nextSetNum}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onFinishMatchAndGoToSummary}
                className="min-h-[48px] px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer"
              >
                <span>ดูสกอร์ชีทสรุปผล & PDF</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Primary Centerpiece: Animated Top-Down Real Court Plan */}
      <div className="space-y-1.5">
        <VolleyballCourtPlan
          teamA={teamA}
          teamB={teamB}
          courtA={currentSet.currentCourtA}
          courtB={currentSet.currentCourtB}
          servingTeam={currentSet.servingTeam}
          mode="live"
          disabled={currentSet.finished}
          onSlotClick={handleCourtPlayerTap}
        />
        <p className="text-[11px] text-center text-slate-500">
          แตะที่เบอร์ผู้เล่นบนสนามเพื่อเปลี่ยนตัวปกติหรือสลับลิเบอโรได้ทันที (ไม่มีข้อจำกัดหรือล็อกตำแหน่ง)
        </p>
      </div>

      {/* Big +1 Thumb-Zone Scoring Buttons */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          disabled={currentSet.finished}
          onClick={() => onScorePoint('A')}
          style={{ backgroundColor: currentSet.finished ? undefined : teamA.color }}
          className="min-h-[70px] sm:min-h-[82px] rounded-2xl text-white font-extrabold text-xl sm:text-2xl flex flex-col items-center justify-center shadow-sm active:scale-[0.98] transition-transform disabled:bg-slate-300 disabled:text-slate-500 cursor-pointer disabled:cursor-not-allowed"
        >
          <span className="font-mono-num leading-none">+1 {teamA.shortCode}</span>
          <span className="text-xs font-medium opacity-90 mt-1 truncate max-w-[90%]">
            {teamA.name}
          </span>
        </button>

        <button
          type="button"
          disabled={currentSet.finished}
          onClick={() => onScorePoint('B')}
          style={{ backgroundColor: currentSet.finished ? undefined : teamB.color }}
          className="min-h-[70px] sm:min-h-[82px] rounded-2xl text-white font-extrabold text-xl sm:text-2xl flex flex-col items-center justify-center shadow-sm active:scale-[0.98] transition-transform disabled:bg-slate-300 disabled:text-slate-500 cursor-pointer disabled:cursor-not-allowed"
        >
          <span className="font-mono-num leading-none">+1 {teamB.shortCode}</span>
          <span className="text-xs font-medium opacity-90 mt-1 truncate max-w-[90%]">
            {teamB.name}
          </span>
        </button>
      </div>

      {/* Team Substitutions, Libero & Timeout Bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            team: teamA,
            subsUsed: currentSet.subsUsedA,
            timeoutsUsed: currentSet.timeoutsUsedA,
            libSwapsCount: currentSet.liberoLogs.filter((l) => l.team === 'A').length,
          },
          {
            team: teamB,
            subsUsed: currentSet.subsUsedB,
            timeoutsUsed: currentSet.timeoutsUsedB,
            libSwapsCount: currentSet.liberoLogs.filter((l) => l.team === 'B').length,
          },
        ].map(({ team, subsUsed, timeoutsUsed, libSwapsCount }) => {
          const subsLeft = Math.max(0, rules.maxSubsPerSet - subsUsed);
          const toLeft = Math.max(0, rules.maxTimeoutsPerSet - timeoutsUsed);

          return (
            <div key={team.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-slate-900 truncate">{team.name}</span>
                <span className="text-xs text-slate-500 font-mono-num shrink-0">
                  เปลี่ยนตัว {subsLeft}/{rules.maxSubsPerSet} · เวลานอก {toLeft}/
                  {rules.maxTimeoutsPerSet}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={currentSet.finished}
                  onClick={() => {
                    setSelectedOutSlot(null);
                    setSubMode('regular');
                    setSubModalTeam(team.id);
                  }}
                  className="min-h-[48px] px-2 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-45 text-xs sm:text-sm font-bold text-slate-800 flex flex-col items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    เปลี่ยนตัว
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-500">เหลือ {subsLeft}</span>
                </button>

                <button
                  type="button"
                  disabled={currentSet.finished}
                  onClick={() => {
                    setSelectedOutSlot(null);
                    setSubMode('libero');
                    setSubModalTeam(team.id);
                  }}
                  className="min-h-[48px] px-2 py-2 rounded-xl border border-emerald-400 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-45 text-xs sm:text-sm font-bold text-emerald-950 flex flex-col items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <span className="inline-flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5" />
                    สลับลิเบอโร
                  </span>
                  <span className="text-[11px] font-mono-num text-emerald-800">
                    ไม่นับโควตา ({libSwapsCount})
                  </span>
                </button>

                <button
                  type="button"
                  disabled={currentSet.finished}
                  onClick={() => handleTimeoutClick(team.id)}
                  className="min-h-[48px] px-2 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-45 text-xs sm:text-sm font-bold text-slate-800 flex flex-col items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    เวลานอก
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-500">เหลือ {toLeft}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Two-Part Score Progression Tables Panel */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-base font-extrabold text-slate-900">
            ตารางลำดับคะแนนและบันทึกแรลลี่ (แยกตามเซ็ต)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            ดูแต้มสะสม 1–30 พร้อมเบอร์ผู้เสิร์ฟ และเหตุการณ์ทุกแรลลี่ตามลำดับเวลา
          </p>
        </div>

        <ScoreProgressionTables
          sets={sets}
          activeSetNumber={activeSetNumber}
          rules={rules}
          teamA={teamA}
          teamB={teamB}
          onSelectSet={onSelectSet}
        />
      </section>

      {/* Confirmation Modal for -1 when subsequent events exist */}
      {minusConfirmModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMinusConfirmModal(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 p-5 space-y-4 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  ยืนยันลดคะแนนทีม{' '}
                  {minusConfirmModal.teamId === 'A' ? teamA.name : teamB.name} (-1)
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  มีเหตุการณ์เกิดขึ้นหลังจากแต้มล่าสุดของทีมนี้ ระบบจะย้อนสถานะทั้งหมด (ตำแหน่งหมุน
                  ผู้เสิร์ฟ โควตา และตารางคะแนน) สำหรับรายการต่อไปนี้:
                </p>
              </div>
            </div>

            <div className="overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
              {minusConfirmModal.eventsToRevert.map((ev) => (
                <div key={ev.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-num font-bold text-slate-500 mr-2">#{ev.seq}</span>
                    <span className="font-bold text-slate-900">{ev.label}</span>
                    {ev.note && <p className="text-slate-500 mt-0.5">{ev.note}</p>}
                  </div>
                  <span className="font-mono-num font-bold text-slate-700 shrink-0">
                    {ev.scoreA}-{ev.scoreB}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setMinusConfirmModal(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDecrementTeamPoint(minusConfirmModal.teamId);
                  setMinusConfirmModal(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-bold text-white cursor-pointer"
              >
                ยืนยันย้อนกลับ {minusConfirmModal.eventsToRevert.length} รายการ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Event History & Jump-to-Point Modal */}
      {historyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setHistoryModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[86vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  ประวัติเหตุการณ์ · เซ็ตที่ {currentSet.setNumber}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  เลือกย้อนกลับไปยังจุดใดจุดหนึ่งได้ (สถานะแปลนสนาม โควตา และตารางคะแนนจะย้อนกลับสอดคล้องกันทั้งหมด)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2">
              {currentSet.events.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  ยังไม่มีเหตุการณ์ที่บันทึกในเซ็ตนี้
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs">
                    <div>
                      <span className="font-bold text-slate-900">จุดเริ่มต้นเซ็ต (0-0)</span>
                      <p className="text-slate-500">ก่อนเกิดเหตุการณ์ใดๆ ในเซ็ตที่ {currentSet.setNumber}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onRollbackToEvent(0);
                        setHistoryModalOpen(false);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 font-bold cursor-pointer"
                    >
                      ย้อนกลับเป็น 0-0
                    </button>
                  </div>

                  {[...currentSet.events].reverse().map((ev, idx) => {
                    const isCurrent = idx === 0;
                    const team = ev.team === 'A' ? teamA : teamB;
                    return (
                      <div
                        key={ev.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                          isCurrent
                            ? 'bg-blue-50/60 border-blue-300'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num font-extrabold text-slate-500">
                              #{ev.seq}
                            </span>
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: team.color }}
                              aria-hidden="true"
                            />
                            <span className="font-bold text-slate-900 truncate">{ev.label}</span>
                            <span className="font-mono-num font-extrabold text-slate-800">
                              ({ev.scoreA}-{ev.scoreB})
                            </span>
                          </div>
                          <p className="text-slate-500 mt-0.5">
                            {ev.note} · เวลา {ev.timestamp}
                          </p>
                        </div>

                        {isCurrent ? (
                          <span className="text-[11px] font-bold text-blue-700 shrink-0">
                            สถานะปัจจุบัน
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onRollbackToEvent(ev.seq);
                              setHistoryModalOpen(false);
                            }}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            ย้อนกลับถึงจุดนี้
                          </button>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Direct Court Player Tap Sheet (Free swap: Regular Sub OR Libero Swap without locks) */}
      {tappedCourtContext && tappedTeam && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setTappedCourtContext(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  ตำแหน่ง {tappedCourtContext.pos} · เบอร์ #{tappedCourtContext.playerNum} (
                  {tappedTeam.shortCode})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
                  สกอร์ {currentSet.scoreA}:{currentSet.scoreB} · เลือกเบอร์ข้างสนามเข้าแทน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTappedCourtContext(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {/* Swap Mode Toggle */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTapSwapMode('regular')}
                  className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    tapSwapMode === 'regular'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  เปลี่ยนตัวปกติ (เหลือ {Math.max(0, rules.maxSubsPerSet - tappedSubsUsed)})
                </button>
                <button
                  type="button"
                  onClick={() => setTapSwapMode('libero')}
                  className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    tapSwapMode === 'libero'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  สลับลิเบอโร (ไม่นับโควตา)
                </button>
              </div>

              {tappedBenchPlayers.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 text-center">
                  ไม่มีเบอร์ผู้เล่นสำรองที่อยู่นอกสนาม
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {tappedBenchPlayers.map((p: JerseyPlayer) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        const ok =
                          tapSwapMode === 'regular'
                            ? onRecordSubstitution(
                                tappedCourtContext.teamId,
                                tappedCourtContext.pos,
                                tappedCourtContext.playerNum,
                                p.number
                              )
                            : onRecordLiberoSwap(
                                tappedCourtContext.teamId,
                                tappedCourtContext.pos,
                                tappedCourtContext.playerNum,
                                p.number
                              );
                        if (ok) setTappedCourtContext(null);
                      }}
                      className="min-h-[64px] p-2.5 rounded-xl border border-slate-200 hover:border-slate-900 bg-white flex flex-col items-center justify-center gap-1 cursor-pointer"
                    >
                      <span
                        className="w-10 h-10 rounded-full font-mono-num text-base font-extrabold text-white flex items-center justify-center"
                        style={{ backgroundColor: p.isLibero ? '#047857' : tappedTeam.color }}
                      >
                        {p.number}
                      </span>
                      <span className="text-[11px] font-bold text-slate-600">
                        {p.isCaptain ? '(C) ' : ''}
                        {p.isLibero ? '(L)' : 'เข้าแทน'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Team Substitution / Libero Swap Modal */}
      {subModalTeam && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSubModalTeam(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {subMode === 'regular' ? 'เปลี่ยนตัวปกติ (นับโควตา)' : 'สลับลิเบอโร (ไม่นับโควตา)'} ·{' '}
                  {subTeamObj.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
                  ที่สกอร์ {currentSet.scoreA}:{currentSet.scoreB}
                  {subMode === 'regular'
                    ? ` · เหลือโควตา ${Math.max(
                        0,
                        rules.maxSubsPerSet -
                          (subModalTeam === 'A' ? currentSet.subsUsedA : currentSet.subsUsedB)
                      )}/${rules.maxSubsPerSet}`
                    : ' · ไม่นับรวมในโควตาเปลี่ยนตัว'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubModalTeam(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {/* Toggle between Regular & Libero inside modal */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setSubMode('regular')}
                  className={`min-h-[38px] px-2 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    subMode === 'regular' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  เปลี่ยนตัวปกติ (นับโควตา)
                </button>
                <button
                  type="button"
                  onClick={() => setSubMode('libero')}
                  className={`min-h-[38px] px-2 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    subMode === 'libero' ? 'bg-emerald-700 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  สลับลิเบอโร (ไม่นับโควตา)
                </button>
              </div>

              <div>
                <p className="text-xs font-bold text-slate-700 mb-2">
                  1. แตะเบอร์ในสนามที่จะออก (I–VI)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {COURT_POSITIONS.map((pos) => {
                    const num = subCourt[pos];
                    if (num === undefined) return null;
                    const p = getPlayerByNumber(subTeamObj, num);
                    const selected = selectedOutSlot?.pos === pos;
                    return (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => setSelectedOutSlot({ pos, num })}
                        className={`min-h-[58px] p-2 rounded-xl border text-center flex flex-col items-center justify-center transition-colors cursor-pointer ${
                          selected
                            ? 'bg-red-50 border-red-600 ring-2 ring-red-600/20'
                            : 'bg-white border-slate-200 hover:border-slate-900'
                        }`}
                      >
                        <div className="text-[11px] font-mono-num text-slate-500">
                          {pos} {p?.isLibero ? '(L)' : ''} {p?.isCaptain ? '(C)' : ''}
                        </div>
                        <div className="text-lg font-extrabold font-mono-num text-slate-900">
                          #{num}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-slate-700 mb-2">
                  2. แตะเบอร์ข้างสนามที่จะเข้าแทน
                </p>
                {benchPlayersForModal.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">ไม่มีเบอร์ผู้เล่นสำรองอยู่นอกสนาม</p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {benchPlayersForModal.map((p: JerseyPlayer) => (
                      <button
                        key={p.id}
                        type="button"
                        disabled={selectedOutSlot === null}
                        onClick={() => {
                          if (!selectedOutSlot) return;
                          const ok =
                            subMode === 'regular'
                              ? onRecordSubstitution(
                                  subModalTeam,
                                  selectedOutSlot.pos,
                                  selectedOutSlot.num,
                                  p.number
                                )
                              : onRecordLiberoSwap(
                                  subModalTeam,
                                  selectedOutSlot.pos,
                                  selectedOutSlot.num,
                                  p.number
                                );
                          if (ok) setSubModalTeam(null);
                        }}
                        className="min-h-[60px] p-2 rounded-xl border border-slate-200 hover:border-blue-700 disabled:opacity-45 bg-white flex flex-col items-center justify-center gap-0.5 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span
                          className="w-9 h-9 rounded-full font-mono-num text-base font-extrabold text-white flex items-center justify-center"
                          style={{ backgroundColor: p.isLibero ? '#047857' : subTeamObj.color }}
                        >
                          {p.number}
                        </span>
                        <span className="text-[11px] font-bold text-slate-600">
                          {p.isCaptain ? '(C) ' : ''}
                          {p.isLibero ? '(L)' : 'เข้า'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rotation & Serve Order Check Modal */}
      {rotationCheckOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setRotationCheckOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  ตรวจสอบลำดับการหมุนตำแหน่งและผู้เสิร์ฟ
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  ตรวจสอบเบอร์ I–VI และปรับแก้กรณีทีมยืนผิดตำแหน่งหรือบันทึกฝ่ายเสิร์ฟคลาดเคลื่อน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRotationCheckOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {[
                { team: teamA, court: currentSet.currentCourtA },
                { team: teamB, court: currentSet.currentCourtB },
              ].map(({ team, court }) => {
                const isServing = currentSet.servingTeam === team.id;
                return (
                  <div
                    key={team.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-slate-900">{team.name}</span>
                      <span className="text-xs font-bold text-amber-800">
                        {isServing ? `กำลังเสิร์ฟ (#${court.I})` : `ฝ่ายรับ (ตำแหน่ง I: #${court.I})`}
                      </span>
                    </div>

                    <div className="grid grid-cols-6 gap-1.5 text-center">
                      {COURT_POSITIONS.map((pos) => (
                        <div
                          key={pos}
                          className="bg-white border border-slate-200 rounded-lg py-1.5 px-1"
                        >
                          <div className="text-[10px] font-bold text-slate-500">{pos}</div>
                          <div className="text-sm font-extrabold font-mono-num text-slate-900">
                            {court[pos] ?? '-'}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => onManualAdjustServeOrRotate(team.id, 'set_serve')}
                        className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          isServing
                            ? 'bg-amber-100 border-amber-500 text-amber-950'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        ตั้งเป็นฝ่ายเสิร์ฟ
                      </button>
                      <button
                        type="button"
                        onClick={() => onManualAdjustServeOrRotate(team.id, 'rotate_cw')}
                        className="min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        หมุนตามเข็ม
                      </button>
                      <button
                        type="button"
                        onClick={() => onManualAdjustServeOrRotate(team.id, 'rotate_ccw')}
                        className="min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        หมุนทวนเข็ม
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Finish Match Early Confirmation Modal */}
      {finishConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFinishConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              บันทึกจบแมตช์และไปหน้าสรุปผล?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              สกอร์เซ็ตยังไม่ครบตามกติกา ({rules.bestOfSets} เซ็ต) ต้องการบันทึกสถานะแมตช์นี้เป็น &ldquo;จบแล้ว&rdquo; ลงในประวัติและเปิดดูสกอร์ชีท PDF เลยหรือไม่?
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setFinishConfirmOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
              >
                แข่งต่อ
              </button>
              <button
                type="button"
                onClick={() => {
                  setFinishConfirmOpen(false);
                  onFinishMatchAndGoToSummary();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-sm font-bold text-white cursor-pointer"
              >
                ยืนยันจบแมตช์
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
