import React, { useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Hash,
  Plus,
  Shield,
  Star,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  JerseyPlayer,
  MatchCategory,
  MatchRules,
  TeamId,
  TeamInfo,
} from '../types/volleyball';

interface RosterStepProps {
  teamA: TeamInfo;
  teamB: TeamInfo;
  category: MatchCategory;
  rules: MatchRules;
  onAddPlayer: (teamId: TeamId, player: Omit<JerseyPlayer, 'id'>) => boolean;
  onUpdatePlayer: (teamId: TeamId, playerId: string, patch: Partial<JerseyPlayer>) => void;
  onDeletePlayer: (teamId: TeamId, playerId: string) => void;
  onFillQuickRange: (teamId: TeamId, count: number) => void;
  onNext: () => void;
}

const QUICK_NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);

export const RosterStep: React.FC<RosterStepProps> = ({
  teamA,
  teamB,
  category,
  rules,
  onAddPlayer,
  onUpdatePlayer,
  onDeletePlayer,
  onFillQuickRange,
  onNext,
}) => {
  const [activeTeamTab, setActiveTeamTab] = useState<TeamId>('A');
  const [numberInput, setNumberInput] = useState('');
  const [isCaptainInput, setIsCaptainInput] = useState(false);
  const [isLiberoInput, setIsLiberoInput] = useState(false);

  const currentTeam = activeTeamTab === 'A' ? teamA : teamB;
  const sortedPlayers = [...currentTeam.players].sort((a, b) => a.number - b.number);
  const existingNumbers = new Set(currentTeam.players.map((p) => p.number));
  const atLimit = currentTeam.players.length >= rules.maxPlayersPerTeam;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(numberInput, 10);
    if (Number.isNaN(num) || num < 1 || num > 99) return;
    const ok = onAddPlayer(activeTeamTab, {
      number: num,
      isCaptain: isCaptainInput,
      isLibero: isLiberoInput,
    });
    if (ok) {
      setNumberInput('');
      setIsCaptainInput(false);
      setIsLiberoInput(false);
    }
  };

  const handleQuickNumberTap = (num: number) => {
    const existing = currentTeam.players.find((p) => p.number === num);
    if (existing) {
      onDeletePlayer(activeTeamTab, existing.id);
    } else if (!atLimit) {
      onAddPlayer(activeTeamTab, {
        number: num,
        isCaptain: false,
        isLibero: false,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            ระบุเบอร์ผู้เล่น (ทีม{category})
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            ใช้เฉพาะเบอร์เสื้อ (1–99), กัปตัน (C) และลิเบอโร (L) สูงสุดทีมละ {rules.maxPlayersPerTeam} คน ·
            บันทึกประจำคณะอัตโนมัติ
          </p>
        </div>

        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
        >
          <span>ถัดไป: จัดตัวจริงบนสนาม</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Team switcher segmented tabs */}
      <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-200/75 rounded-2xl max-w-2xl">
        {[teamA, teamB].map((t) => {
          const isSelected = activeTeamTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTeamTab(t.id)}
              className={`min-h-[50px] px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center justify-between gap-2 cursor-pointer ${
                isSelected ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: t.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{t.name}</span>
              </span>
              <span className="font-mono-num text-xs text-slate-500 shrink-0">
                {t.players.length}/{rules.maxPlayersPerTeam}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Add Jersey Number Form + Quick Tap 1-20 */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 truncate">
                เพิ่มเบอร์เสื้อ · {currentTeam.shortCode}
              </h2>
              <span className="text-xs font-mono-num text-slate-500 shrink-0">
                {currentTeam.players.length} / {rules.maxPlayersPerTeam} เบอร์
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                หมายเลขเสื้อ (1–99) *
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={99}
                required
                disabled={atLimit}
                value={numberInput}
                onChange={(e) => setNumberInput(e.target.value)}
                placeholder="พิมพ์เลข 1–99"
                className="w-full min-h-[54px] px-4 py-2 text-2xl font-extrabold font-mono-num text-center bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-50"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={atLimit}
                onClick={() => setIsCaptainInput((prev) => !prev)}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                  isCaptainInput
                    ? 'bg-amber-50 border-amber-400 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Star className="w-4 h-4" />
                <span>กัปตัน (C)</span>
              </button>

              <button
                type="button"
                disabled={atLimit}
                onClick={() => setIsLiberoInput((prev) => !prev)}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                  isLiberoInput
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>ลิเบอโร (L)</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={atLimit || !numberInput}
              className="w-full min-h-[48px] px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{atLimit ? `ครบ ${rules.maxPlayersPerTeam} เบอร์แล้ว` : 'เพิ่มเบอร์เสื้อ'}</span>
            </button>
          </form>

          {/* Quick-tap Number Grid 1-20 */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">แตะเลือกเบอร์ด่วน (1–20)</h3>
              </div>
              <button
                type="button"
                onClick={() => onFillQuickRange(activeTeamTab, Math.min(14, rules.maxPlayersPerTeam))}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
              >
                เติมเบอร์ 1–{Math.min(14, rules.maxPlayersPerTeam)}
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {QUICK_NUMBERS.map((num) => {
                const selected = existingNumbers.has(num);
                const disabled = !selected && atLimit;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleQuickNumberTap(num)}
                    className={`min-h-[44px] rounded-xl font-mono-num text-base font-extrabold border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      selected
                        ? 'text-white border-transparent shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-900'
                    }`}
                    style={selected ? { backgroundColor: currentTeam.color } : undefined}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Jersey Roster List */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0"
                style={{ backgroundColor: currentTeam.color }}
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-slate-900">
                {currentTeam.name} (ทีม{category})
              </h2>
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <BookmarkCheck className="w-3.5 h-3.5" />
                จำเบอร์ประจำคณะอัตโนมัติ
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">ทั้งหมด {sortedPlayers.length} เบอร์</span>
            </div>
          </div>

          {sortedPlayers.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Hash className="w-10 h-10 text-slate-300 mx-auto" />
              <div>
                <p className="text-sm font-bold text-slate-800">
                  ยังไม่มีเบอร์ผู้เล่นใน {currentTeam.name} (ทีม{category})
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  แตะเลือกเบอร์ 1–20 ด้านซ้าย หรือกดปุ่มเติมเบอร์ 1–{Math.min(14, rules.maxPlayersPerTeam)} ได้ทันที
                </p>
              </div>
              <button
                type="button"
                onClick={() => onFillQuickRange(activeTeamTab, Math.min(14, rules.maxPlayersPerTeam))}
                className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors min-h-[44px] cursor-pointer"
              >
                เติมเบอร์ 1–{Math.min(14, rules.maxPlayersPerTeam)} อัตโนมัติ
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {sortedPlayers.map((player) => (
                <div
                  key={player.id}
                  className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center font-mono-num text-lg font-extrabold text-white shrink-0"
                      style={{
                        backgroundColor: player.isLibero ? '#047857' : currentTeam.color,
                      }}
                    >
                      {player.number}
                    </div>
                    <div className="min-w-0 flex items-center gap-2 flex-wrap">
                      <span className="text-base font-extrabold font-mono-num text-slate-900">
                        เบอร์ #{player.number}
                      </span>
                      {player.isCaptain && (
                        <span className="text-xs font-extrabold text-amber-700">กัปตัน (C)</span>
                      )}
                      {player.isLibero && (
                        <span className="text-xs font-extrabold text-emerald-700">ลิเบอโร (L)</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePlayer(activeTeamTab, player.id, { isCaptain: !player.isCaptain })
                      }
                      title="ตั้ง/ยกเลิก กัปตันทีม"
                      className={`min-h-[40px] min-w-[42px] px-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        player.isCaptain
                          ? 'bg-amber-50 border-amber-400 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      C
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePlayer(activeTeamTab, player.id, { isLibero: !player.isLibero })
                      }
                      title="ตั้ง/ยกเลิก ลิเบอโร"
                      className={`min-h-[40px] min-w-[42px] px-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        player.isLibero
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      L
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePlayer(activeTeamTab, player.id)}
                      aria-label={`ลบเบอร์ ${player.number}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
