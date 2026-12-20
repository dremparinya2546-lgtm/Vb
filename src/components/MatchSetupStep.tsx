import React, { useState } from 'react';
import { ArrowRight, Building2, Check, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  FacultyItem,
  MatchCategory,
  MatchInfo,
  MatchRules,
  TeamId,
  TeamInfo,
} from '../types/volleyball';
import { ROUND_PRESETS, TEAM_COLOR_PRESETS } from '../utils/volleyballLogic';

interface MatchSetupStepProps {
  info: MatchInfo;
  rules: MatchRules;
  teamA: TeamInfo;
  teamB: TeamInfo;
  faculties: FacultyItem[];
  savedRosterCounts: Record<string, number>;
  onUpdateInfo: (patch: Partial<MatchInfo>) => void;
  onChangeCategory: (category: MatchCategory) => void;
  onUpdateRules: (patch: Partial<MatchRules>) => void;
  onSelectFacultyForTeam: (teamId: TeamId, facultyId: string) => void;
  onUpdateTeam: (teamId: TeamId, patch: Partial<TeamInfo>) => void;
  onAddFaculty: (name: string, shortCode: string, defaultColor: string) => void;
  onUpdateFaculty: (id: string, patch: Partial<FacultyItem>) => void;
  onDeleteFaculty: (id: string) => void;
  onResetFaculties: () => void;
  onLoadSampleMatch: () => void;
  onNext: () => void;
}

export const MatchSetupStep: React.FC<MatchSetupStepProps> = ({
  info,
  rules,
  teamA,
  teamB,
  faculties,
  savedRosterCounts,
  onUpdateInfo,
  onChangeCategory,
  onUpdateRules,
  onSelectFacultyForTeam,
  onUpdateTeam,
  onAddFaculty,
  onUpdateFaculty,
  onDeleteFaculty,
  onResetFaculties,
  onLoadSampleMatch,
  onNext,
}) => {
  const [manageFacultiesOpen, setManageFacultiesOpen] = useState(false);
  const [newFacName, setNewFacName] = useState('');
  const [newFacShort, setNewFacShort] = useState('');
  const [newFacColor, setNewFacColor] = useState('#0369A1');
  const [editingFacId, setEditingFacId] = useState<string | null>(null);
  const [editFacName, setEditFacName] = useState('');
  const [editFacShort, setEditFacShort] = useState('');

  const handleAddFacultySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFacName.trim()) return;
    onAddFaculty(
      newFacName.trim(),
      newFacShort.trim() || newFacName.trim().slice(0, 8),
      newFacColor
    );
    setNewFacName('');
    setNewFacShort('');
  };

  const startEditFaculty = (f: FacultyItem) => {
    setEditingFacId(f.id);
    setEditFacName(f.name);
    setEditFacShort(f.shortCode);
  };

  const saveEditFaculty = (id: string) => {
    if (!editFacName.trim()) return;
    onUpdateFaculty(id, {
      name: editFacName.trim(),
      shortCode: editFacShort.trim() || editFacName.trim().slice(0, 8),
    });
    setEditingFacId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            ตั้งค่าแมตช์กีฬาภายใน ม.อุบลราชธานี
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            เลือกคณะ/วิทยาลัย ประเภทการแข่งขัน รอบการแข่ง ผู้ตัดสิน และปรับแต่งกติกาได้ตามระเบียบ
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadSampleMatch}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-blue-600" />
          <span>เติมข้อมูลตัวอย่างทดสอบ</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Match info & Faculty Teams */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">ข้อมูลแมตช์และประเภทการแข่งขัน</h2>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-8">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ชื่อรายการแข่งขัน
                </label>
                <input
                  type="text"
                  value={info.competitionName}
                  onChange={(e) => onUpdateInfo({ competitionName: e.target.value })}
                  placeholder="กีฬาภายในมหาวิทยาลัยอุบลราชธานี (UBU Games)"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  คู่ที่ / แมตช์ที่
                </label>
                <input
                  type="text"
                  value={info.matchNumber}
                  onChange={(e) => onUpdateInfo({ matchNumber: e.target.value })}
                  placeholder="01"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ประเภทการแข่งขัน
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                  {(['ชาย', 'หญิง'] as MatchCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => onChangeCategory(cat)}
                      className={`min-h-[38px] px-3 py-1.5 text-sm font-bold rounded-lg transition-colors cursor-pointer ${
                        info.category === cat
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ทีม{cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-7">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  รอบการแข่งขัน
                </label>
                <div className="flex gap-2">
                  <select
                    value={ROUND_PRESETS.includes(info.round) ? info.round : '__custom__'}
                    onChange={(e) => {
                      if (e.target.value !== '__custom__') {
                        onUpdateInfo({ round: e.target.value });
                      }
                    }}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {ROUND_PRESETS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                    <option value="__custom__">กำหนดเอง...</option>
                  </select>
                </div>
                {!ROUND_PRESETS.includes(info.round) && (
                  <input
                    type="text"
                    value={info.round}
                    onChange={(e) => onUpdateInfo({ round: e.target.value })}
                    placeholder="ระบุชื่อรอบการแข่งขัน"
                    className="mt-2 w-full min-h-[40px] px-3 py-1.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                )}
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">วันที่</label>
                <input
                  type="date"
                  value={info.date}
                  onChange={(e) => onUpdateInfo({ date: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">เวลา</label>
                <input
                  type="time"
                  value={info.time}
                  onChange={(e) => onUpdateInfo({ time: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  สถานที่ / สนามแข่งขัน
                </label>
                <input
                  type="text"
                  value={info.venue}
                  onChange={(e) => onUpdateInfo({ venue: e.target.value })}
                  placeholder="โรงยิมเนเซียม ม.อุบลราชธานี"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ผู้ตัดสินที่ 1 (1st Ref)
                </label>
                <input
                  type="text"
                  value={info.referee1}
                  onChange={(e) => onUpdateInfo({ referee1: e.target.value })}
                  placeholder="ชื่อผู้ตัดสินที่ 1"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ผู้ตัดสินที่ 2 (2nd Ref)
                </label>
                <input
                  type="text"
                  value={info.referee2}
                  onChange={(e) => onUpdateInfo({ referee2: e.target.value })}
                  placeholder="ชื่อผู้ตัดสินที่ 2"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ผู้บันทึกคะแนน (Scorer)
                </label>
                <input
                  type="text"
                  value={info.scorer}
                  onChange={(e) => onUpdateInfo({ scorer: e.target.value })}
                  placeholder="ชื่อผู้บันทึกคะแนน"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>
          </section>

          {/* Faculty Team Selection */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  เลือกคณะ / วิทยาลัย (ทีม A และทีม B)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ระบบจะดึงรายชื่อนักกีฬาที่เคยบันทึกไว้ของคณะนั้นในประเภททีม{info.category}มาให้อัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageFacultiesOpen(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Building2 className="w-4 h-4" />
                <span>เพิ่ม/แก้ไขรายชื่อคณะ ({faculties.length})</span>
              </button>
            </div>

            {teamA.facultyId === teamB.facultyId && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-900">
                หมายเหตุ: ทีม A และทีม B เลือกคณะเดียวกันอยู่ สามารถเปลี่ยนสีหรือเลือกคณะอื่นได้ตามต้องการ
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[teamA, teamB].map((team) => {
                const countInFaculty = savedRosterCounts[team.facultyId] ?? team.players.length;
                return (
                  <div key={team.id} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">
                        ทีม {team.id} ({team.id === 'A' ? 'ครึ่งสนามซ้าย' : 'ครึ่งสนามขวา'})
                      </span>
                      <span className="text-xs text-slate-500 font-mono-num">
                        บันทึกไว้ {countInFaculty} คน
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        เลือกคณะ / วิทยาลัย
                      </label>
                      <select
                        value={team.facultyId}
                        onChange={(e) => onSelectFacultyForTeam(team.id, e.target.value)}
                        className="w-full min-h-[46px] px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      >
                        {faculties.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name} ({savedRosterCounts[f.id] ?? 0} คน)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          ชื่อย่อบนสกอร์บอร์ด
                        </label>
                        <input
                          type="text"
                          maxLength={14}
                          value={team.shortCode}
                          onChange={(e) => onUpdateTeam(team.id, { shortCode: e.target.value })}
                          className="w-full min-h-[42px] px-3 py-1.5 text-sm font-bold bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          ผู้จัดการทีม / โค้ช
                        </label>
                        <input
                          type="text"
                          value={team.coachName}
                          onChange={(e) => onUpdateTeam(team.id, { coachName: e.target.value })}
                          placeholder="ชื่อโค้ช"
                          className="w-full min-h-[42px] px-3 py-1.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                        สีประจำทีมบนสนาม
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {TEAM_COLOR_PRESETS.map((preset) => (
                          <button
                            key={preset.hex}
                            type="button"
                            onClick={() => onUpdateTeam(team.id, { color: preset.hex })}
                            title={preset.name}
                            aria-label={`เลือกสี${preset.name}สำหรับทีม ${team.id}`}
                            className={`w-8 h-8 rounded-lg border-2 transition-transform cursor-pointer ${
                              team.color === preset.hex
                                ? 'border-slate-900 scale-110'
                                : 'border-transparent hover:scale-105'
                            }`}
                            style={{ backgroundColor: preset.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right column: Configurable Rules */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">กติกาและโควตาการแข่งขัน</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ปรับแก้คะแนนเป้าหมาย จำนวนผู้เล่น และโควตาต่อเซ็ตได้ตามระเบียบการแข่งขัน ม.อุบลฯ
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                ระบบการแข่งขัน (จำนวนเซ็ต)
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => onUpdateRules({ bestOfSets: 5 })}
                  className={`min-h-[44px] px-3 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    rules.bestOfSets === 5
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  3 ใน 5 เซ็ต (FIVB)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateRules({ bestOfSets: 3 })}
                  className={`min-h-[44px] px-3 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    rules.bestOfSets === 3
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  2 ใน 3 เซ็ต
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  คะแนนเซ็ตปกติ (เซ็ต 1–{rules.bestOfSets - 1})
                </label>
                <input
                  type="number"
                  min={5}
                  max={50}
                  value={rules.regularSetPoints}
                  onChange={(e) =>
                    onUpdateRules({ regularSetPoints: Math.max(5, Number(e.target.value) || 25) })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 text-base font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  คะแนนเซ็ตตัดสิน (เซ็ต {rules.bestOfSets})
                </label>
                <input
                  type="number"
                  min={5}
                  max={50}
                  value={rules.decidingSetPoints}
                  onChange={(e) =>
                    onUpdateRules({ decidingSetPoints: Math.max(5, Number(e.target.value) || 15) })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 text-base font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ต้องนำอย่างน้อย (ดิวซ์)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={rules.minLeadPoints}
                    onChange={(e) =>
                      onUpdateRules({ minLeadPoints: Math.max(1, Number(e.target.value) || 2) })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 text-base font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <span className="text-sm text-slate-600 shrink-0">แต้ม</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ผู้เล่นสูงสุดต่อทีม
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={6}
                    max={20}
                    value={rules.maxPlayersPerTeam}
                    onChange={(e) =>
                      onUpdateRules({ maxPlayersPerTeam: Math.max(6, Number(e.target.value) || 14) })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 text-base font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <span className="text-sm text-slate-600 shrink-0">คน</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  โควตาเปลี่ยนตัว / เซ็ต
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={18}
                    value={rules.maxSubsPerSet}
                    onChange={(e) =>
                      onUpdateRules({ maxSubsPerSet: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 text-base font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <span className="text-sm text-slate-600 shrink-0">ครั้ง</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  โควตาเวลานอก / เซ็ต
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={rules.maxTimeoutsPerSet}
                    onChange={(e) =>
                      onUpdateRules({ maxTimeoutsPerSet: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 text-base font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <span className="text-sm text-slate-600 shrink-0">ครั้ง</span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
              <p>
                กติกาปัจจุบัน: ชนะ {Math.ceil(rules.bestOfSets / 2)} ใน {rules.bestOfSets} เซ็ต · เซ็ตปกติ{' '}
                {rules.regularSetPoints} แต้ม · เซ็ตตัดสิน {rules.decidingSetPoints} แต้ม (นำ{' '}
                {rules.minLeadPoints} แต้ม)
              </p>
              <p>
                ผู้เล่นทีมละไม่เกิน {rules.maxPlayersPerTeam} คน · เปลี่ยนตัว {rules.maxSubsPerSet} ครั้ง ·
                เวลานอก {rules.maxTimeoutsPerSet} ครั้ง
              </p>
            </div>
          </section>

          <button
            type="button"
            onClick={onNext}
            className="w-full min-h-[52px] px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-base rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>ถัดไป: ระบุเบอร์ผู้เล่น (1–99)</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Faculty Management Modal */}
      {manageFacultiesOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setManageFacultiesOpen(false)}
        >
          <div
            className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  จัดการรายชื่อคณะ / วิทยาลัย (ม.อุบลราชธานี)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  เพิ่ม แก้ไข หรือลบชื่อคณะได้ตามต้องการ ข้อมูลถูกบันทึกอัตโนมัติในเครื่อง
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageFacultiesOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              <form
                onSubmit={handleAddFacultySubmit}
                className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className="sm:col-span-6">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ชื่อคณะ / วิทยาลัยใหม่
                  </label>
                  <input
                    type="text"
                    required
                    value={newFacName}
                    onChange={(e) => setNewFacName(e.target.value)}
                    placeholder="เช่น บัณฑิตวิทยาลัย หรือ ทีมบุคลากร"
                    className="w-full min-h-[42px] px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อย่อ</label>
                  <input
                    type="text"
                    maxLength={14}
                    value={newFacShort}
                    onChange={(e) => setNewFacShort(e.target.value)}
                    placeholder="เช่น บุคลากร"
                    className="w-full min-h-[42px] px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="sm:col-span-3 flex items-center gap-2">
                  <select
                    value={newFacColor}
                    onChange={(e) => setNewFacColor(e.target.value)}
                    aria-label="สีประจำคณะ"
                    className="min-h-[42px] px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    {TEAM_COLOR_PRESETS.map((c) => (
                      <option key={c.hex} value={c.hex}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="flex-1 min-h-[42px] px-3 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>เพิ่ม</span>
                  </button>
                </div>
              </form>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {faculties.map((f) => {
                  const isEditing = editingFacId === f.id;
                  return (
                    <div
                      key={f.id}
                      className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-3"
                    >
                      {isEditing ? (
                        <div className="flex-1 flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={editFacName}
                            onChange={(e) => setEditFacName(e.target.value)}
                            className="flex-1 min-w-[160px] min-h-[38px] px-2.5 py-1 text-sm border border-blue-500 rounded-lg"
                          />
                          <input
                            type="text"
                            value={editFacShort}
                            onChange={(e) => setEditFacShort(e.target.value)}
                            className="w-28 min-h-[38px] px-2.5 py-1 text-sm border border-blue-500 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => saveEditFaculty(f.id)}
                            className="min-h-[38px] px-3 py-1 bg-emerald-600 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>บันทึก</span>
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0"
                              style={{ backgroundColor: f.defaultColor }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 truncate">{f.name}</p>
                              <p className="text-xs text-slate-500">
                                ชื่อย่อ: {f.shortCode} · นักกีฬาที่บันทึกไว้:{' '}
                                {savedRosterCounts[f.id] ?? 0} คน
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditFaculty(f)}
                              aria-label={`แก้ไข ${f.name}`}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={faculties.length <= 2}
                              onClick={() => onDeleteFaculty(f.id)}
                              aria-label={`ลบ ${f.name}`}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onResetFaculties}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer"
              >
                คืนค่ารายชื่อ 11 คณะเริ่มต้น ม.อุบลฯ
              </button>
              <button
                type="button"
                onClick={() => setManageFacultiesOpen(false)}
                className="min-h-[42px] px-5 py-2 bg-slate-900 text-white text-sm font-bold rounded-xl cursor-pointer"
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
