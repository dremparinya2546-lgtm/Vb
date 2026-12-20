import React, { useState } from 'react';
import { Clock3, Play, PlusCircle, Trash2 } from 'lucide-react';
import { MatchRecord } from '../types/volleyball';
import { formatIsoDateTimeTH, getMatchResult } from '../utils/volleyballLogic';

interface InProgressMatchesViewProps {
  matches: MatchRecord[];
  activeMatchId: string;
  onResumeMatch: (matchId: string) => void;
  onDeleteMatch: (matchId: string) => void;
  onCreateNewMatch: () => void;
}

export const InProgressMatchesView: React.FC<InProgressMatchesViewProps> = ({
  matches,
  activeMatchId,
  onResumeMatch,
  onDeleteMatch,
  onCreateNewMatch,
}) => {
  const [deleteTarget, setDeleteTarget] = useState<MatchRecord | null>(null);

  const inProgressMatches = matches
    .filter((m) => m.status === 'in_progress')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            แมตช์ที่ค้างอยู่ ({inProgressMatches.length})
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            ทุกแต้มและการเปลี่ยนตัวถูกบันทึกอัตโนมัติในเครื่อง สามารถกด &ldquo;แข่งต่อ&rdquo; ได้ทันทีแม้ปิดเบราว์เซอร์ไปแล้ว
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNewMatch}
          className="min-h-[44px] px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span>สร้างแมตช์ใหม่</span>
        </button>
      </div>

      {inProgressMatches.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <Clock3 className="w-10 h-10 text-slate-300 mx-auto" />
          <div>
            <h2 className="text-base font-bold text-slate-900">ไม่มีแมตช์ที่ค้างอยู่</h2>
            <p className="text-xs text-slate-500 mt-1">
              เมื่อเริ่มบันทึกแมตช์ใหม่ ระบบจะเก็บไว้ที่นี่ให้อัตโนมัติจนกว่าจะจบการแข่งขัน
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateNewMatch}
            className="min-h-[44px] px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>เริ่มแมตช์ใหม่</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {inProgressMatches.map((m) => {
            const result = getMatchResult(m.sets, m.rules);
            const currentSet =
              m.sets.find((s) => s.setNumber === m.activeSetNumber) || m.sets[0];
            const isCurrent = m.id === activeMatchId;

            return (
              <div
                key={m.id}
                className={`bg-white border rounded-2xl p-5 space-y-4 ${
                  isCurrent ? 'border-blue-600 ring-1 ring-blue-600/20' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-num font-bold text-slate-700">
                        {m.info.date} · {m.info.time}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>ทีม{m.info.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{m.info.round || '-'}</span>
                    </div>
                    <h2 className="text-base font-extrabold text-slate-900 mt-1 truncate">
                      {m.info.competitionName || 'กีฬาภายใน ม.อุบลราชธานี'} (คู่ที่{' '}
                      {m.info.matchNumber || '-'})
                    </h2>
                  </div>

                  {isCurrent && (
                    <span className="text-xs font-bold text-blue-700 whitespace-nowrap shrink-0">
                      ● กำลังเปิดอยู่
                    </span>
                  )}
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: m.teamA.color }}
                      />
                      <span className="text-sm font-extrabold text-slate-900 truncate">
                        {m.teamA.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: m.teamB.color }}
                      />
                      <span className="text-sm font-extrabold text-slate-900 truncate">
                        {m.teamB.name}
                      </span>
                    </div>
                  </div>

                  <div className="text-right font-mono-num shrink-0">
                    <div className="text-lg font-extrabold text-slate-900">
                      {result.setsWonA} - {result.setsWonB}{' '}
                      <span className="text-xs font-sans font-semibold text-slate-500">เซ็ต</span>
                    </div>
                    {currentSet.started && (
                      <div className="text-xs font-bold text-slate-600">
                        เซ็ต {currentSet.setNumber}: {currentSet.scoreA} - {currentSet.scoreB}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-slate-500">
                    บันทึกล่าสุด: {formatIsoDateTimeTH(m.updatedAt)}
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(m)}
                      aria-label="ลบแมตช์ที่ค้างอยู่"
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50 hover:border-red-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>ลบ</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onResumeMatch(m.id)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>แข่งต่อ</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-slate-900">ยืนยันลบแมตช์ที่ค้างอยู่?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              ต้องการลบแมตช์{' '}
              <span className="font-bold text-slate-900">
                {deleteTarget.teamA.shortCode} vs {deleteTarget.teamB.shortCode}
              </span>{' '}
              ({deleteTarget.info.date}) ออกจากเครื่องถาวรใช่หรือไม่?
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMatch(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-bold text-white cursor-pointer"
              >
                ยืนยันลบถาวร
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
