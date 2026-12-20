import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, GripVertical, Play, X } from 'lucide-react';
import {
  CourtPos,
  JerseyPlayer,
  LineupMap,
  MatchRules,
  SetState,
  TeamId,
  TeamInfo,
} from '../types/volleyball';
import {
  COURT_POSITIONS,
  validateTeamLineup,
} from '../utils/volleyballLogic';
import { VolleyballCourtPlan } from './VolleyballCourtPlan';

interface LineupStepProps {
  sets: SetState[];
  activeSetNumber: number;
  rules: MatchRules;
  teamA: TeamInfo;
  teamB: TeamInfo;
  onSelectSet: (setNumber: number) => void;
  onAssignLineupSlot: (teamId: TeamId, pos: CourtPos, playerNumber: number | undefined) => void;
  onSetFirstServe: (teamId: TeamId) => void;
  onCopyPreviousSet: (setNumber: number) => void;
  onStartSetScoring: (setNumber: number) => void;
}

interface DragState {
  teamId: TeamId;
  player: JerseyPlayer;
  teamColor: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  isDragging: boolean;
}

export const LineupStep: React.FC<LineupStepProps> = ({
  sets,
  activeSetNumber,
  rules,
  teamA,
  teamB,
  onSelectSet,
  onAssignLineupSlot,
  onSetFirstServe,
  onCopyPreviousSet,
  onStartSetScoring,
}) => {
  const [pickerTarget, setPickerTarget] = useState<{ teamId: TeamId; pos: CourtPos } | null>(null);
  const [selectedTapPlayer, setSelectedTapPlayer] = useState<{
    teamId: TeamId;
    number: number;
  } | null>(null);

  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoveredDropSlot, setHoveredDropSlot] = useState<{
    teamId: TeamId;
    pos: CourtPos;
  } | null>(null);

  const dragRef = useRef<DragState | null>(null);
  dragRef.current = dragState;

  const currentSet = sets.find((s) => s.setNumber === activeSetNumber) || sets[0];
  const visibleSets = sets.slice(0, rules.bestOfSets);

  const validA = validateTeamLineup(currentSet.startingLineupA, teamA.players, teamA.name);
  const validB = validateTeamLineup(currentSet.startingLineupB, teamB.players, teamB.name);
  const allReady = validA.valid && validB.valid && currentSet.firstServeTeam !== null;

  const detectDropSlot = (clientX: number, clientY: number, teamId: TeamId) => {
    const els = document.elementsFromPoint(clientX, clientY);
    for (const el of els) {
      const targetEl = (el as HTMLElement).closest?.('[data-drop-team]') as HTMLElement | null;
      if (targetEl) {
        const dropTeam = targetEl.getAttribute('data-drop-team') as TeamId | null;
        const dropPos = targetEl.getAttribute('data-drop-pos') as CourtPos | null;
        if (dropTeam === teamId && dropPos) {
          return { teamId: dropTeam, pos: dropPos };
        }
      }
    }
    return null;
  };

  useEffect(() => {
    if (!dragState) return;

    const handleMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const isDragging = cur.isDragging || dist > 6;
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              x: e.clientX,
              y: e.clientY,
              isDragging,
            }
          : null
      );
      if (isDragging) {
        setHoveredDropSlot(detectDropSlot(e.clientX, e.clientY, cur.teamId));
      }
    };

    const handleUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;

      if (cur.isDragging) {
        const slot = detectDropSlot(e.clientX, e.clientY, cur.teamId);
        if (slot) {
          onAssignLineupSlot(slot.teamId, slot.pos, cur.player.number);
          setSelectedTapPlayer(null);
        }
      } else {
        setSelectedTapPlayer((prev) =>
          prev?.teamId === cur.teamId && prev?.number === cur.player.number
            ? null
            : { teamId: cur.teamId, number: cur.player.number }
        );
      }

      setDragState(null);
      setHoveredDropSlot(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [Boolean(dragState), onAssignLineupSlot]);

  const handleStartPointerDrag = (
    e: React.PointerEvent,
    team: TeamInfo,
    player: JerseyPlayer
  ) => {
    if (currentSet.started) return;
    e.preventDefault();
    setDragState({
      teamId: team.id,
      player,
      teamColor: player.isLibero ? '#047857' : team.color,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      isDragging: false,
    });
  };

  const handleCourtSlotClick = (teamId: TeamId, pos: CourtPos) => {
    if (currentSet.started) return;
    if (selectedTapPlayer && selectedTapPlayer.teamId === teamId) {
      onAssignLineupSlot(teamId, pos, selectedTapPlayer.number);
      setSelectedTapPlayer(null);
      return;
    }
    setPickerTarget({ teamId, pos });
  };

  const renderRosterTray = (team: TeamInfo, lineup: LineupMap) => {
    const assignedNums = new Set(Object.values(lineup).filter((n): n is number => n !== undefined));
    const sorted = [...team.players].sort((a, b) => a.number - b.number);

    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: team.color }}
              aria-hidden="true"
            />
            <h3 className="text-sm font-extrabold text-slate-900 truncate">{team.name}</h3>
          </div>
          <span className="text-xs font-mono-num text-slate-500 shrink-0">
            วางแล้ว {assignedNums.size}/6
          </span>
        </div>

        {sorted.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            ยังไม่มีเบอร์ผู้เล่น กรุณาเพิ่มเบอร์ในขั้นตอน &ldquo;เบอร์ผู้เล่น&rdquo;
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {sorted.map((p) => {
              const isPlaced = assignedNums.has(p.number);
              const isTapSelected =
                selectedTapPlayer?.teamId === team.id && selectedTapPlayer?.number === p.number;
              const disabled = currentSet.started;

              return (
                <div
                  key={p.id}
                  onPointerDown={(e) => handleStartPointerDrag(e, team, p)}
                  style={{ touchAction: disabled ? 'auto' : 'none' }}
                  className={`min-h-[46px] px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 select-none transition-all ${
                    isTapSelected
                      ? 'bg-blue-50 border-blue-700 ring-2 ring-blue-600/30 cursor-grab'
                      : isPlaced
                        ? 'bg-slate-100 border-slate-300 opacity-60 cursor-grab'
                        : 'bg-white border-slate-300 hover:border-slate-900 cursor-grab active:cursor-grabbing'
                  }`}
                >
                  {!disabled && <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                  <span
                    className="w-8 h-8 rounded-full font-mono-num text-sm font-extrabold text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: p.isLibero ? '#047857' : team.color }}
                  >
                    {p.number}
                  </span>
                  {(p.isCaptain || p.isLibero || isPlaced) && (
                    <span className="text-[11px] font-bold text-slate-700 pr-0.5">
                      {p.isCaptain ? '(C)' : ''}
                      {p.isLibero ? '(L)' : ''}
                      {isPlaced ? ' ✓' : ''}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const pickerTeam = pickerTarget ? (pickerTarget.teamId === 'A' ? teamA : teamB) : null;
  const pickerLineup = pickerTarget
    ? pickerTarget.teamId === 'A'
      ? currentSet.startingLineupA
      : currentSet.startingLineupB
    : {};
  const assignedInOtherSlots = new Set<number>();
  if (pickerTarget) {
    for (const p of COURT_POSITIONS) {
      if (p !== pickerTarget.pos && pickerLineup[p] !== undefined) {
        assignedInOtherSlots.add(pickerLineup[p]!);
      }
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            จัดตัวจริงบนแปลนสนาม (เซ็ตที่ {activeSetNumber})
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            ลากเบอร์ผู้เล่นไปวางในช่องตำแหน่ง I–VI หรือแตะเบอร์แล้วแตะช่องบนสนาม (ไม่มีล็อกตำแหน่งลิเบอโร)
          </p>
        </div>

        {activeSetNumber > 1 && !currentSet.started && (
          <button
            type="button"
            onClick={() => onCopyPreviousSet(activeSetNumber)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
          >
            <Copy className="w-4 h-4" />
            <span>คัดลอกตัวจริงจากเซ็ต {activeSetNumber - 1}</span>
          </button>
        )}
      </div>

      {/* Set selector & First serve row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {visibleSets.map((s) => {
            const isActive = s.setNumber === activeSetNumber;
            return (
              <button
                key={s.setNumber}
                type="button"
                onClick={() => onSelectSet(s.setNumber)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>เซ็ต {s.setNumber}</span>
                {s.finished && (
                  <span className="ml-1.5 font-mono-num text-xs opacity-80">
                    ({s.scoreA}-{s.scoreB})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700 whitespace-nowrap">ทีมเสิร์ฟแรก:</span>
          {[teamA, teamB].map((t) => {
            const active = currentSet.firstServeTeam === t.id;
            return (
              <button
                key={t.id}
                type="button"
                disabled={currentSet.started}
                onClick={() => onSetFirstServe(t.id)}
                className={`min-h-[42px] px-3.5 py-1.5 rounded-xl border-2 text-xs sm:text-sm font-bold truncate max-w-[160px] transition-all cursor-pointer disabled:opacity-70 ${
                  active
                    ? 'border-amber-500 bg-amber-50 text-amber-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {t.shortCode} เสิร์ฟก่อน
              </button>
            );
          })}
        </div>
      </div>

      {selectedTapPlayer && (
        <div className="p-3 bg-blue-50 border border-blue-300 rounded-xl flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-blue-950">
          <span>
            กำลังเลือกเบอร์ #{selectedTapPlayer.number} (ทีม{' '}
            {selectedTapPlayer.teamId === 'A' ? teamA.shortCode : teamB.shortCode}) —
            แตะวงกลมตำแหน่ง I–VI บนสนามเพื่อวาง
          </span>
          <button
            type="button"
            onClick={() => setSelectedTapPlayer(null)}
            className="px-2.5 py-1 bg-white border border-blue-300 rounded-lg text-xs cursor-pointer"
          >
            ยกเลิก
          </button>
        </div>
      )}

      {/* Primary Visual: Top-Down Real Volleyball Court */}
      <VolleyballCourtPlan
        teamA={teamA}
        teamB={teamB}
        courtA={currentSet.startingLineupA}
        courtB={currentSet.startingLineupB}
        servingTeam={currentSet.firstServeTeam}
        mode="lineup"
        hoveredDropSlot={hoveredDropSlot}
        selectedTapPlayer={selectedTapPlayer}
        disabled={currentSet.started}
        onSlotClick={handleCourtSlotClick}
      />

      {/* Draggable Roster Trays for Team A & Team B */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderRosterTray(teamA, currentSet.startingLineupA)}
        {renderRosterTray(teamB, currentSet.startingLineupB)}
      </div>

      {/* Validation summary & Start CTA */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          {allReady ? (
            <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>ตัวจริงครบทั้ง 2 ทีมและระบุทีมเสิร์ฟแรกแล้ว พร้อมเริ่มการแข่งขัน</span>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>กรุณาจัดตัวจริงให้ครบก่อนเริ่มเซ็ต</span>
              </div>
              <p className="text-xs text-slate-600">
                {[
                  currentSet.firstServeTeam === null ? 'ยังไม่เลือกทีมเสิร์ฟแรก' : null,
                  !validA.valid ? `${teamA.shortCode} ยังวางไม่ครบ 6 ตำแหน่ง` : null,
                  !validB.valid ? `${teamB.shortCode} ยังวางไม่ครบ 6 ตำแหน่ง` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onStartSetScoring(activeSetNumber)}
          className={`min-h-[52px] px-6 py-3 rounded-xl font-bold text-base flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            allReady || currentSet.started
              ? 'bg-blue-700 hover:bg-blue-800 text-white'
              : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
          }`}
        >
          <Play className="w-5 h-5" />
          <span>
            {currentSet.started ? 'ไปยังหน้าบันทึกคะแนน' : `เริ่มบันทึกคะแนน เซ็ต ${activeSetNumber}`}
          </span>
        </button>
      </div>

      {/* Floating Drag Ghost under Pointer / Finger (Jersey Number ONLY) */}
      {dragState?.isDragging && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: dragState.x, top: dragState.y }}
        >
          <div
            className="w-14 h-14 rounded-full text-white font-mono-num text-xl font-extrabold flex items-center justify-center shadow-xl border-2 border-white scale-110"
            style={{ backgroundColor: dragState.teamColor }}
          >
            {dragState.player.number}
          </div>
        </div>
      )}

      {/* Fallback / Quick Tap Slot Picker Modal */}
      {pickerTarget && pickerTeam && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPickerTarget(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[82vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  เลือกเบอร์ลงตำแหน่ง {pickerTarget.pos}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {pickerTeam.name} · เลือกเบอร์ผู้เล่น (ห้ามเบอร์ซ้ำในสนาม)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerTarget(null)}
                aria-label="ปิด"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-2">
              {pickerTeam.players.length === 0 ? (
                <div className="col-span-full py-8 text-center text-sm text-slate-500">
                  ยังไม่มีเบอร์ผู้เล่นใน {pickerTeam.name} กรุณากลับไปขั้นตอน &ldquo;เบอร์ผู้เล่น&rdquo;
                </div>
              ) : (
                [...pickerTeam.players]
                  .sort((a, b) => a.number - b.number)
                  .map((p: JerseyPlayer) => {
                    const alreadyOnCourt = assignedInOtherSlots.has(p.number);
                    const isCurrent = pickerLineup[pickerTarget.pos] === p.number;

                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={alreadyOnCourt}
                        onClick={() => {
                          onAssignLineupSlot(pickerTarget.teamId, pickerTarget.pos, p.number);
                          setPickerTarget(null);
                        }}
                        className={`min-h-[60px] p-2.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                          isCurrent
                            ? 'bg-blue-50 border-blue-600'
                            : alreadyOnCourt
                              ? 'bg-slate-50 border-slate-200 opacity-45 cursor-not-allowed'
                              : 'bg-white border-slate-200 hover:border-slate-900 cursor-pointer'
                        }`}
                      >
                        <span
                          className="w-9 h-9 rounded-full font-mono-num text-base font-extrabold text-white flex items-center justify-center"
                          style={{ backgroundColor: p.isLibero ? '#047857' : pickerTeam.color }}
                        >
                          {p.number}
                        </span>
                        <span className="text-[11px] font-bold text-slate-600">
                          {p.isCaptain ? '(C) ' : ''}
                          {p.isLibero ? '(L) ' : ''}
                          {alreadyOnCourt ? 'ในสนาม' : isCurrent ? 'เลือกอยู่' : ''}
                        </span>
                      </button>
                    );
                  })
              )}
            </div>

            {pickerLineup[pickerTarget.pos] !== undefined && (
              <div className="p-3 border-t border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => {
                    onAssignLineupSlot(pickerTarget.teamId, pickerTarget.pos, undefined);
                    setPickerTarget(null);
                  }}
                  className="w-full min-h-[44px] text-sm font-bold text-red-700 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                >
                  นำเบอร์ออกจากตำแหน่ง {pickerTarget.pos}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
