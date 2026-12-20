import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Download,
  HardDrive,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AppSettings,
  FacultyDirectoryState,
  FacultyItem,
  MatchRecord,
  MatchRules,
} from '../types/volleyball';
import { parseBackupPayload } from '../utils/indexedDb';
import {
  formatIsoDateTimeTH,
  TEAM_COLOR_PRESETS,
} from '../utils/volleyballLogic';

interface SettingsViewProps {
  directory: FacultyDirectoryState;
  settings: AppSettings;
  matches: MatchRecord[];
  savedRosterCounts: Record<string, number>;
  onAddFaculty: (name: string, shortCode: string, defaultColor: string) => void;
  onUpdateFaculty: (id: string, patch: Partial<FacultyItem>) => void;
  onDeleteFaculty: (id: string) => void;
  onResetFaculties: () => void;
  onUpdateDefaultRules: (patch: Partial<MatchRules>) => void;
  onExportBackup: () => void;
  onImportBackup: (data: {
    directory: FacultyDirectoryState;
    settings: AppSettings;
    matches: MatchRecord[];
  }) => void;
  onNotify: (type: 'error' | 'warning' | 'success' | 'info', title: string, detail?: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  directory,
  settings,
  matches,
  savedRosterCounts,
  onAddFaculty,
  onUpdateFaculty,
  onDeleteFaculty,
  onResetFaculties,
  onUpdateDefaultRules,
  onExportBackup,
  onImportBackup,
  onNotify,
}) => {
  const [newFacName, setNewFacName] = useState('');
  const [newFacShort, setNewFacShort] = useState('');
  const [newFacColor, setNewFacColor] = useState('#0369A1');
  const [editingFacId, setEditingFacId] = useState<string | null>(null);
  const [editFacName, setEditFacName] = useState('');
  const [editFacShort, setEditFacShort] = useState('');
  const [resetFacConfirmOpen, setResetFacConfirmOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    directory: FacultyDirectoryState;
    settings: AppSettings;
    matches: MatchRecord[];
  } | null>(null);

  const handleAddSubmit = (e: React.FormEvent) => {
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

  const handleSelectRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupPayload(text);
      if (!parsed.valid || !parsed.data) {
        onNotify('error', 'นำเข้าข้อมูลไม่สำเร็จ', parsed.error);
        return;
      }
      setPendingRestore(parsed.data);
    } catch {
      onNotify('error', 'ไม่สามารถอ่านไฟล์ได้');
    }
  };

  const r = settings.defaultRules;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          ตั้งค่าระบบ คณะ และสำรองข้อมูล
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          จัดการรายชื่อคณะ/วิทยาลัย ม.อุบลราชธานี กติกาเริ่มต้น และการสำรอง/กู้คืนไฟล์ JSON
        </p>
      </div>

      {/* Prominent Browser Storage Warning */}
      <section className="p-5 rounded-2xl border-2 border-amber-400 bg-amber-50 space-y-2">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-amber-950">
            <h2 className="text-base font-extrabold">
              คำเตือนสำคัญเกี่ยวกับการจัดเก็บข้อมูลในเบราว์เซอร์ (IndexedDB)
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-amber-900">
              ข้อมูลแมตช์ ประวัติการแข่งขัน รายชื่อคณะ และเบอร์ผู้เล่นทั้งหมดถูกบันทึกไว้ในเครื่องและเบราว์เซอร์นี้เท่านั้น (ทำงานแบบออฟไลน์โดยไม่ต้องล็อกอิน)
              หากคุณ<strong>ล้างข้อมูลเบราว์เซอร์ / ลบแคชเว็บไซต์</strong> ใช้โหมดไม่ระบุตัวตน (Incognito) หรือเปิดบนเครื่องอื่น ข้อมูลอาจสูญหายได้
              กรุณากด <strong>&ldquo;ส่งออกข้อมูลสำรอง (JSON)&rdquo;</strong> เก็บไว้หลังจบวันแข่งขันเสมอ
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Backup & Default Rules */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-blue-700" />
              <h2 className="text-base font-extrabold text-slate-900">
                สำรองข้อมูลและกู้คืน (JSON Backup)
              </h2>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">จำนวนแมตช์ในเครื่อง:</span>
                <span className="font-mono-num font-bold text-slate-900">{matches.length} แมตช์</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">จำนวนคณะ / วิทยาลัย:</span>
                <span className="font-mono-num font-bold text-slate-900">
                  {directory.faculties.length} คณะ
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">สำรองข้อมูลล่าสุด:</span>
                <span className="font-bold text-slate-900">
                  {settings.lastBackupAt ? formatIsoDateTimeTH(settings.lastBackupAt) : 'ยังไม่เคยสำรอง'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={onExportBackup}
                className="w-full min-h-[48px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>ส่งออกข้อมูลสำรอง (JSON)</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleSelectRestoreFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[48px] px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>นำเข้าข้อมูลสำรอง (JSON)</span>
              </button>
            </div>
          </section>

          {/* Default Rules */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                กติกาเริ่มต้นสำหรับแมตช์ใหม่
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ใช้เป็นค่าตั้งต้นอัตโนมัติทุกครั้งที่กด &ldquo;เริ่มคู่ใหม่&rdquo;
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => onUpdateDefaultRules({ bestOfSets: 5 })}
                className={`min-h-[42px] px-3 py-1.5 text-sm font-bold rounded-lg cursor-pointer ${
                  r.bestOfSets === 5 ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                3 ใน 5 เซ็ต
              </button>
              <button
                type="button"
                onClick={() => onUpdateDefaultRules({ bestOfSets: 3 })}
                className={`min-h-[42px] px-3 py-1.5 text-sm font-bold rounded-lg cursor-pointer ${
                  r.bestOfSets === 3 ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                2 ใน 3 เซ็ต
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  คะแนนเซ็ตปกติ
                </label>
                <input
                  type="number"
                  min={5}
                  max={50}
                  value={r.regularSetPoints}
                  onChange={(e) =>
                    onUpdateDefaultRules({
                      regularSetPoints: Math.max(5, Number(e.target.value) || 25),
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-1.5 text-sm font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  คะแนนเซ็ตตัดสิน
                </label>
                <input
                  type="number"
                  min={5}
                  max={50}
                  value={r.decidingSetPoints}
                  onChange={(e) =>
                    onUpdateDefaultRules({
                      decidingSetPoints: Math.max(5, Number(e.target.value) || 15),
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-1.5 text-sm font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ดิวซ์นำอย่างน้อย
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={r.minLeadPoints}
                  onChange={(e) =>
                    onUpdateDefaultRules({
                      minLeadPoints: Math.max(1, Number(e.target.value) || 2),
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-1.5 text-sm font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ผู้เล่นสูงสุด/ทีม
                </label>
                <input
                  type="number"
                  min={6}
                  max={20}
                  value={r.maxPlayersPerTeam}
                  onChange={(e) =>
                    onUpdateDefaultRules({
                      maxPlayersPerTeam: Math.max(6, Number(e.target.value) || 14),
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-1.5 text-sm font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เปลี่ยนตัว / เซ็ต
                </label>
                <input
                  type="number"
                  min={0}
                  max={18}
                  value={r.maxSubsPerSet}
                  onChange={(e) =>
                    onUpdateDefaultRules({
                      maxSubsPerSet: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-1.5 text-sm font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เวลานอก / เซ็ต
                </label>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={r.maxTimeoutsPerSet}
                  onChange={(e) =>
                    onUpdateDefaultRules({
                      maxTimeoutsPerSet: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-1.5 text-sm font-bold font-mono-num bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right: UBU Faculty Management */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-700" />
              <h2 className="text-base font-extrabold text-slate-900">
                รายชื่อคณะ / วิทยาลัย มหาวิทยาลัยอุบลราชธานี ({directory.faculties.length})
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setResetFacConfirmOpen(true)}
              className="min-h-[36px] px-3 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>คืนค่า 11 คณะเริ่มต้น</span>
            </button>
          </div>

          <form
            onSubmit={handleAddSubmit}
            className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-6">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เพิ่มคณะ / หน่วยงานใหม่
              </label>
              <input
                type="text"
                required
                value={newFacName}
                onChange={(e) => setNewFacName(e.target.value)}
                placeholder="เช่น บัณฑิตวิทยาลัย หรือ ทีมบุคลากร"
                className="w-full min-h-[42px] px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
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
                className="w-full min-h-[42px] px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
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
            {directory.faculties.map((f) => {
              const isEditing = editingFacId === f.id;
              return (
                <div
                  key={f.id}
                  className="px-4 py-2.5 bg-white flex items-center justify-between gap-3"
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
                        onClick={() => {
                          if (!editFacName.trim()) return;
                          onUpdateFaculty(f.id, {
                            name: editFacName.trim(),
                            shortCode: editFacShort.trim() || editFacName.trim().slice(0, 8),
                          });
                          setEditingFacId(null);
                        }}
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
                            ชื่อย่อ: {f.shortCode} · เบอร์เสื้อที่จำไว้:{' '}
                            {savedRosterCounts[f.id] ?? 0} เบอร์
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFacId(f.id);
                            setEditFacName(f.name);
                            setEditFacShort(f.shortCode);
                          }}
                          aria-label={`แก้ไข ${f.name}`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={directory.faculties.length <= 2}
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
        </section>
      </div>

      {/* Restore Backup Confirmation Modal */}
      {pendingRestore && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingRestore(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              ยืนยันนำเข้าข้อมูลสำรอง (JSON)?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              ไฟล์นี้มีข้อมูล{' '}
              <span className="font-bold text-slate-900">
                {pendingRestore.matches.length} แมตช์
              </span>{' '}
              และ{' '}
              <span className="font-bold text-slate-900">
                {pendingRestore.directory.faculties.length} คณะ
              </span>
              <br />
              การนำเข้าจะเขียนทับข้อมูลปัจจุบันในเครื่องนี้ด้วยข้อมูลจากไฟล์สำรอง
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onImportBackup(pendingRestore);
                  setPendingRestore(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-sm font-bold text-white cursor-pointer"
              >
                ยืนยันนำเข้าข้อมูล
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Faculties Confirmation Modal */}
      {resetFacConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setResetFacConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              คืนค่ารายชื่อ 11 คณะเริ่มต้น?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              รายชื่อคณะ/วิทยาลัยจะกลับเป็น 11 คณะเริ่มต้นของมหาวิทยาลัยอุบลราชธานี (เบอร์เสื้อที่บันทึกไว้จะยังคงอยู่)
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setResetFacConfirmOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetFaculties();
                  setResetFacConfirmOpen(false);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-bold text-white cursor-pointer"
              >
                ยืนยันคืนค่า
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
