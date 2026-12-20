import React from 'react';
import { MatchRules, SetState, TeamId, TeamInfo } from '../types/volleyball';

interface ScoreProgressionTablesProps {
  sets?: SetState[];
  singleSet?: SetState;
  activeSetNumber?: number;
  rules: MatchRules;
  teamA: TeamInfo;
  teamB: TeamInfo;
  onSelectSet?: (setNumber: number) => void;
  printMode?: boolean;
}

export const ScoreProgressionTables: React.FC<ScoreProgressionTablesProps> = ({
  sets,
  singleSet,
  activeSetNumber,
  rules,
  teamA,
  teamB,
  onSelectSet,
  printMode = false,
}) => {
  const currentSet =
    singleSet ||
    sets?.find((s) => s.setNumber === activeSetNumber) ||
    sets?.[0];

  if (!currentSet) return null;

  const maxBoxCount = Math.max(30, currentSet.scoreA, currentSet.scoreB);
  const pointNumbers = Array.from({ length: maxBoxCount }, (_, idx) => idx + 1);
  const lastRally =
    currentSet.rallies.length > 0
      ? currentSet.rallies[currentSet.rallies.length - 1]
      : null;

  const renderCumulativeTeamGrid = (team: TeamInfo, teamId: TeamId) => {
    const teamScore = teamId === 'A' ? currentSet.scoreA : currentSet.scoreB;
    const rallyByPoint = new Map<
      number,
      { serverNumber: number | null; rallyNumber: number }
    >();

    for (const r of currentSet.rallies) {
      if (r.scoringTeam === teamId) {
        const pt = teamId === 'A' ? r.scoreA : r.scoreB;
        rallyByPoint.set(pt, {
          serverNumber: r.serverNumber,
          rallyNumber: r.rallyNumber,
        });
      }
    }

    return (
      <div className="border border-slate-300 rounded-xl overflow-hidden bg-white">
        <div
          className="px-3 py-1.5 text-white flex items-center justify-between gap-2"
          style={{ backgroundColor: team.color }}
        >
          <span className="text-xs sm:text-sm font-extrabold truncate">{team.name}</span>
          <span className="text-sm font-extrabold font-mono-num shrink-0">
            {teamScore} แต้ม
          </span>
        </div>

        <div
          className={`p-2 grid gap-1 ${
            printMode
              ? 'grid-cols-10 sm:grid-cols-15'
              : 'grid-cols-6 sm:grid-cols-10 lg:grid-cols-6 xl:grid-cols-10'
          }`}
        >
          {pointNumbers.map((pt) => {
            const scored = pt <= teamScore;
            const info = rallyByPoint.get(pt);
            const isLatestOverall =
              lastRally !== null &&
              lastRally.scoringTeam === teamId &&
              (teamId === 'A' ? lastRally.scoreA === pt : lastRally.scoreB === pt);

            return (
              <div
                key={`${teamId}_pt_${pt}`}
                className={`rounded-md border px-0.5 py-1 text-center flex flex-col items-center justify-center transition-all ${
                  printMode ? 'min-h-[34px]' : 'min-h-[42px]'
                } ${
                  isLatestOverall
                    ? 'text-white border-slate-900 ring-2 ring-amber-400 shadow-sm'
                    : scored
                      ? 'bg-slate-100 border-slate-400 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-400'
                }`}
                style={
                  isLatestOverall
                    ? { backgroundColor: team.color }
                    : scored
                      ? { borderColor: team.color }
                      : undefined
                }
              >
                <span
                  className={`text-xs font-extrabold font-mono-num leading-none ${
                    scored && !isLatestOverall ? 'line-through decoration-2' : ''
                  }`}
                >
                  {pt}
                </span>
                <span
                  className={`text-[9px] font-mono-num leading-none mt-0.5 ${
                    isLatestOverall
                      ? 'text-amber-200 font-bold'
                      : scored
                        ? 'text-slate-700 font-bold'
                        : 'text-transparent select-none'
                  }`}
                >
                  {info?.serverNumber ? `S#${info.serverNumber}` : scored ? '·' : '-'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Set Tabs (only when displaying multi-set switcher in live view) */}
      {!singleSet && sets && onSelectSet && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {sets.slice(0, rules.bestOfSets).map((s) => {
              const active = s.setNumber === currentSet.setNumber;
              return (
                <button
                  key={s.setNumber}
                  type="button"
                  onClick={() => onSelectSet(s.setNumber)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span>เซ็ต {s.setNumber}</span>
                  {s.started && (
                    <span className="ml-1.5 font-mono-num">
                      ({s.scoreA}-{s.scoreB})
                    </span>
                  )}
                  {s.finished && (
                    <span className="ml-1 text-[11px] opacity-85">
                      · {s.winner === 'A' ? teamA.shortCode : teamB.shortCode} ชนะ
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {currentSet.finished && (
            <span className="text-xs sm:text-sm font-extrabold text-emerald-800">
              จบเซ็ต {currentSet.setNumber}:{' '}
              {currentSet.winner === 'A' ? teamA.name : teamB.name} ชนะ ({currentSet.scoreA}-
              {currentSet.scoreB})
            </span>
          )}
        </div>
      )}

      {/* In printMode stack full-width for ultra-compact single-page fit; in live view side-by-side */}
      <div className={printMode ? 'space-y-3' : 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'}>
        {/* Part 1: Cumulative Points Table (1-30+) */}
        <div className={printMode ? 'space-y-2' : 'lg:col-span-6 space-y-2.5'}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
              ส่วนที่ 1 · ตารางแต้มสะสม (1–{maxBoxCount})
            </h4>
            <span className="text-[11px] text-slate-500">S# = เบอร์ผู้เสิร์ฟ</span>
          </div>
          <div className="space-y-2">
            {renderCumulativeTeamGrid(teamA, 'A')}
            {renderCumulativeTeamGrid(teamB, 'B')}
          </div>
        </div>

        {/* Part 2: Compact Essential Rally Progression Grid */}
        <div className={printMode ? 'space-y-2' : 'lg:col-span-6 space-y-2.5'}>
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
              ส่วนที่ 2 · บันทึกคะแนนแรลลี่ (เฉพาะข้อมูลสำคัญ)
            </h4>
            <span className="text-[11px] font-mono-num text-slate-500 shrink-0">
              {currentSet.rallies.length} แต้ม · S# เสิร์ฟ · ↻ หมุน
            </span>
          </div>

          <div
            className={`border border-slate-300 rounded-xl bg-white p-2 ${
              printMode ? '' : 'max-h-[430px] overflow-y-auto'
            }`}
          >
            {currentSet.rallies.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                ยังไม่มีบันทึกคะแนนแรลลี่ในเซ็ตที่ {currentSet.setNumber}
              </div>
            ) : (
              <div
                className={`grid gap-1 ${
                  printMode
                    ? 'grid-cols-3 sm:grid-cols-5'
                    : 'grid-cols-2 sm:grid-cols-3'
                }`}
              >
                {currentSet.rallies.map((r) => {
                  const team = r.scoringTeam === 'A' ? teamA : teamB;
                  return (
                    <div
                      key={r.rallyNumber}
                      className="border border-slate-200 rounded-md px-2 py-1 bg-slate-50/70 flex items-center justify-between gap-1 text-[11px] leading-tight"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: team.color }}
                            aria-hidden="true"
                          />
                          <span className="font-mono-num text-[10px] text-slate-400 font-bold">
                            #{r.rallyNumber}
                          </span>
                          <span className="font-bold text-slate-800 truncate">
                            {team.shortCode}
                          </span>
                        </div>
                        <div className="font-mono-num font-extrabold text-xs text-slate-950">
                          {r.scoreA}-{r.scoreB}
                        </div>
                      </div>

                      <div className="text-right font-mono-num shrink-0">
                        <div className="text-[10px] font-bold text-slate-700">
                          {r.serverNumber ? `S#${r.serverNumber}` : '-'}
                        </div>
                        {r.rotated && (
                          <div className="text-[10px] font-extrabold text-amber-700" title="หมุนตำแหน่ง">
                            ↻
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
