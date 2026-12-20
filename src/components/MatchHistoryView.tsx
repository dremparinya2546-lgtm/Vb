import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Copy,
  Download,
  Eye,
  FileDown,
  LockOpen,
  Search,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { AppSettings, FacultyItem, MatchCategory, MatchRecord } from '../types/volleyball';
import { formatIsoDateTimeTH, getMatchResult } from '../utils/volleyballLogic';

interface MatchHistoryViewProps {
  matches: MatchRecord[];
  faculties: FacultyItem[];
  settings: AppSettings;
  onViewReadOnly: (matchId: string) => void;
  onExportPdfFromHistory: (matchId: string) => void;
  onDuplicateMatch: (matchId: string) => void;
  onUnlockEditMatch: (matchId: string) => void;
  onDeleteMatch: (matchId: string) => void;
  onQuickBackup: () => void;
}

export const MatchHistoryView: React.FC<MatchHistoryViewProps> = ({
  matches,
  faculties,
  settings,
  onViewReadOnly,
  onExportPdfFromHistory,
  onDuplicateMatch,
  onUnlockEditMatch,
  onDeleteMatch,
  onQuickBackup,
}) => {
  const [searchText, setSearchText] = useState('');
  const [filterFacultyId, setFilterFacultyId] = useState<string>('ALL');
  const [filterCategory, setFilterCategory] = useState<'ALL' | MatchCategory>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'finished' | 'in_progress'>('ALL');
  const [filterDate, setFilterDate] = useState('');

  const [unlockTarget, setUnlockTarget] = useState<MatchRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MatchRecord | null>(null);

  const filteredMatches = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return [...matches]
      .sort((a, b) => {
        const dateCmp = (b.info.date || '').localeCompare(a.info.date || '');
        if (dateCmp !== 0) return dateCmp;
        return b.updatedAt.localeCompare(a.updatedAt);
      })
      .filter((m) => {
        if (filterCategory !== 'ALL' && m.info.category !== filterCategory) return false;
        if (filterStatus !== 'ALL' && m.status !== filterStatus) return false;
        if (filterDate && m.info.date !== filterDate) return false;
        if (
          filterFacultyId !== 'ALL' &&
          m.teamA.facultyId !== filterFacultyId &&
          m.teamB.facultyId !== filterFacultyId
        ) {
          return false;
        }
        if (q) {
          const haystack = [
            m.info.competitionName,
            m.info.round,
            m.info.venue,
            m.info.matchNumber,
            m.teamA.name,
            m.teamA.shortCode,
            m.teamB.name,
            m.teamB.shortCode,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });
  }, [matches, searchText, filterFacultyId, filterCategory, filterStatus, filterDate]);

  // Faculty Win/Loss Statistics (from finished matches matching category filter)
  const facultyStats = useMemo(() => {
    const map = new Map<
      string,
      {
        facultyId: string;
        name: string;
        shortCode: string;
        color: string;
        played: number;
        wins: number;
        losses: number;
        setsWon: number;
        setsLost: number;
      }
    >();

    const ensureFaculty = (
      facultyId: string,
      name: string,
      shortCode: string,
      color: string
    ) => {
      if (!map.has(facultyId)) {
        map.set(facultyId, {
          facultyId,
          name,
          shortCode,
          color,
          played: 0,
          wins: 0,
          losses: 0,
          setsWon: 0,
          setsLost: 0,
        });
      }
      return map.get(facultyId)!;
    };

    for (const m of matches) {
      if (m.status !== 'finished') continue;
      if (filterCategory !== 'ALL' && m.info.category !== filterCategory) continue;
      const res = getMatchResult(m.sets, m.rules);
      if (!res.winner) continue;

      const statA = ensureFaculty(m.teamA.facultyId, m.teamA.name, m.teamA.shortCode, m.teamA.color);
      const statB = ensureFaculty(m.teamB.facultyId, m.teamB.name, m.teamB.shortCode, m.teamB.color);

      statA.played += 1;
      statB.played += 1;
      statA.setsWon += res.setsWonA;
      statA.setsLost += res.setsWonB;
      statB.setsWon += res.setsWonB;
      statB.setsLost += res.setsWonA;

      if (res.winner === 'A') {
        statA.wins += 1;
        statB.losses += 1;
      } else {
        statB.wins += 1;
        statA.losses += 1;
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.setsWon - b.setsLost - (a.setsWon - a.setsLost);
    });
  }, [matches, filterCategory]);

  const finishedCount = matches.filter((m) => m.status === 'finished').length;
  const showBackupReminder =
    settings.matchesSinceBackup >= 3 || (finishedCount >= 2 && !settings.lastBackupAt);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            ประวัติการแข่งขันและสถิติคณะ
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            ค้นหาย้อนหลัง ดูสกอร์ชีท ส่งออก PDF ทำซ้ำแมตช์ หรือปลดล็อกแก้ไขได้ทุกคู่ที่บันทึกไว้
          </p>
        </div>

        <button
          type="button"
          onClick={onQuickBackup}
          className="min-h-[44px] px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>สำรองข้อมูล JSON ({matches.length} แมตช์)</span>
        </button>
      </div>

      {/* Periodic Backup Reminder */}
      {showBackupReminder && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-950">
              <p className="font-bold">
                แนะนำให้สำรองข้อมูลเป็นไฟล์ JSON (มีแมตช์ใหม่ที่ยังไม่สำรอง{' '}
                {settings.matchesSinceBackup} คู่)
              </p>
              <p className="text-xs text-amber-900 mt-0.5">
                ข้อมูลถูกเก็บในเบราว์เซอร์เครื่องนี้เท่านั้น หากล้างข้อมูลเว็บหรือย้ายเครื่องจะหายได้
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onQuickBackup}
            className="min-h-[40px] px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            สำรองข้อมูลเลย
          </button>
        </div>
      )}

      {/* Faculty Statistics Summary */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-700" />
            <h2 className="text-base font-extrabold text-slate-900">
              สถิติรวมแยกตามคณะ/วิทยาลัย (เฉพาะแมตช์ที่จบแล้ว
              {filterCategory !== 'ALL' ? ` · ทีม${filterCategory}` : ''})
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-mono-num">
            {facultyStats.length} คณะ
          </span>
        </div>

        {facultyStats.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            ยังไม่มีแมตช์ที่จบการแข่งขันเพื่อคำนวณสถิติ ชนะ/แพ้
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-2 text-left font-bold">คณะ / วิทยาลัย</th>
                  <th className="py-2 px-2 text-center font-bold">แข่ง</th>
                  <th className="py-2 px-2 text-center font-bold text-emerald-700">ชนะ</th>
                  <th className="py-2 px-2 text-center font-bold text-red-700">แพ้</th>
                  <th className="py-2 px-2 text-center font-bold">เซ็ตได้-เสีย</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {facultyStats.map((st) => (
                  <tr key={st.facultyId}>
                    <td className="py-2 px-2 font-bold text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: st.color }}
                        />
                        <span>{st.name}</span>
                      </span>
                    </td>
                    <td className="py-2 px-2 text-center font-mono-num font-bold">{st.played}</td>
                    <td className="py-2 px-2 text-center font-mono-num font-extrabold text-emerald-700">
                      {st.wins}
                    </td>
                    <td className="py-2 px-2 text-center font-mono-num font-bold text-red-700">
                      {st.losses}
                    </td>
                    <td className="py-2 px-2 text-center font-mono-num text-slate-700">
                      {st.setsWon}-{st.setsLost}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Search & Filters */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-4">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            ค้นหา (รายการ, รอบ, คณะ, สนาม)
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="พิมพ์คำค้นหา..."
              className="w-full min-h-[42px] pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <label className="block text-xs font-semibold text-slate-600 mb-1">กรองตามคณะ</label>
          <select
            value={filterFacultyId}
            onChange={(e) => setFilterFacultyId(e.target.value)}
            className="w-full min-h-[42px] px-3 py-1.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="ALL">ทุกคณะ / วิทยาลัย</option>
            {faculties.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 mb-1">ประเภท</label>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value as 'ALL' | MatchCategory)}
            className="w-full min-h-[42px] px-3 py-1.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="ALL">ทั้งหมด</option>
            <option value="ชาย">ทีมชาย</option>
            <option value="หญิง">ทีมหญิง</option>
          </select>
        </div>

        <div className="lg:col-span-3 flex items-end gap-2">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-slate-600 mb-1">วันที่</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full min-h-[42px] px-2.5 py-1.5 text-xs font-mono-num bg-slate-50 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">สถานะ</label>
            <select
              value={filterStatus}
              onChange={(e) =>
                setFilterStatus(e.target.value as 'ALL' | 'finished' | 'in_progress')
              }
              className="min-h-[42px] px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-xl"
            >
              <option value="ALL">ทั้งหมด</option>
              <option value="finished">จบแล้ว</option>
              <option value="in_progress">ค้างอยู่</option>
            </select>
          </div>
          {(searchText ||
            filterFacultyId !== 'ALL' ||
            filterCategory !== 'ALL' ||
            filterStatus !== 'ALL' ||
            filterDate) && (
            <button
              type="button"
              onClick={() => {
                setSearchText('');
                setFilterFacultyId('ALL');
                setFilterCategory('ALL');
                setFilterStatus('ALL');
                setFilterDate('');
              }}
              title="ล้างตัวกรอง"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-300 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {/* Match Cards List */}
      {filteredMatches.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          ไม่พบประวัติการแข่งขันตามเงื่อนไขที่ค้นหา
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMatches.map((m) => {
            const res = getMatchResult(m.sets, m.rules);
            const isFinished = m.status === 'finished';

            return (
              <div
                key={m.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="font-mono-num font-bold text-slate-800">
                        {m.info.date} · {m.info.time}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>ทีม{m.info.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{m.info.round || '-'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">คู่ที่ {m.info.matchNumber || '-'}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-extrabold ${
                          isFinished ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isFinished ? '● จบแล้ว' : '● ค้างอยู่'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 truncate">
                      {m.info.competitionName || 'กีฬาภายใน ม.อุบลราชธานี'} · {m.info.venue || '-'}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <span className="inline-flex items-center gap-1.5 text-base font-extrabold text-slate-900">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: m.teamA.color }}
                        />
                        <span className={res.winner === 'A' ? 'underline decoration-2' : ''}>
                          {m.teamA.name}
                        </span>
                      </span>

                      <span className="font-mono-num text-xl font-extrabold text-slate-900 px-2 py-0.5 bg-slate-100 rounded-lg">
                        {res.setsWonA} - {res.setsWonB}
                      </span>

                      <span className="inline-flex items-center gap-1.5 text-base font-extrabold text-slate-900">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: m.teamB.color }}
                        />
                        <span className={res.winner === 'B' ? 'underline decoration-2' : ''}>
                          {m.teamB.name}
                        </span>
                      </span>

                      {res.winner && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
                          <Trophy className="w-3.5 h-3.5" />
                          ชนะ: {res.winner === 'A' ? m.teamA.shortCode : m.teamB.shortCode}
                        </span>
                      )}
                    </div>

                    {m.editedAt && (
                      <p className="text-[11px] font-semibold text-amber-800">
                        มีการปลดล็อกแก้ไขล่าสุดเมื่อ {formatIsoDateTimeTH(m.editedAt)} (รวม{' '}
                        {m.editLogs.length} ครั้ง)
                      </p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onViewReadOnly(m.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isFinished ? 'ดูสรุปผล' : 'เปิดแมตช์'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onExportPdfFromHistory(m.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDuplicateMatch(m.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>ทำซ้ำ (คงเบอร์)</span>
                    </button>

                    {isFinished && (
                      <button
                        type="button"
                        onClick={() => setUnlockTarget(m)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-950 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <LockOpen className="w-3.5 h-3.5" />
                        <span>ปลดล็อกแก้ไข</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(m)}
                      aria-label="ลบแมตช์"
                      className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unlock Edit Confirmation Modal */}
      {unlockTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setUnlockTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              ยืนยันปลดล็อกแก้ไขผลการแข่งขัน?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              แมตช์{' '}
              <span className="font-bold text-slate-900">
                {unlockTarget.teamA.shortCode} vs {unlockTarget.teamB.shortCode}
              </span>{' '}
              บันทึกสถานะจบการแข่งขันแล้ว หากปลดล็อกเพื่อแก้ไข ระบบจะบันทึกวันเวลาที่แก้ไขล่าสุดลงในประวัติและบนสกอร์ชีท
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setUnlockTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onUnlockEditMatch(unlockTarget.id);
                  setUnlockTarget(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-sm font-bold text-white cursor-pointer"
              >
                ยืนยันปลดล็อกแก้ไข
              </button>
            </div>
          </div>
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
            <h3 className="text-lg font-extrabold text-slate-900">ยืนยันลบประวัติแมตช์ถาวร?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              ต้องการลบ{' '}
              <span className="font-bold text-slate-900">
                {deleteTarget.teamA.name} vs {deleteTarget.teamB.name}
              </span>{' '}
              ({deleteTarget.info.date}) ใช่หรือไม่? การลบไม่สามารถกู้คืนได้ (ยกเว้นมีไฟล์สำรอง JSON)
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
