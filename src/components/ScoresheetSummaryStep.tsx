import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileDown,
  Loader2,
  LockOpen,
  Printer,
  Trophy,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { MatchRecord } from '../types/volleyball';
import {
  calculateSetDurationMinutes,
  COURT_POSITIONS,
  exportMatchToCSV,
  formatIsoDateTimeTH,
  getMatchResult,
} from '../utils/volleyballLogic';
import { VolleyballCourtPlan } from './VolleyballCourtPlan';
import { ScoreProgressionTables } from './ScoreProgressionTables';

interface ScoresheetSummaryStepProps {
  match: MatchRecord;
  readOnly?: boolean;
  autoExportPdfToken?: number;
  onGoToScoring: () => void;
  onBackToHistory?: () => void;
  onUnlockEdit?: () => void;
  onNotify: (type: 'error' | 'success' | 'info', title: string, detail?: string) => void;
}

export const ScoresheetSummaryStep: React.FC<ScoresheetSummaryStepProps> = ({
  match,
  readOnly = false,
  autoExportPdfToken = 0,
  onGoToScoring,
  onBackToHistory,
  onUnlockEdit,
  onNotify,
}) => {
  const { info, rules, teamA, teamB, sets } = match;
  const visibleSets = sets.slice(0, rules.bestOfSets);
  const startedSets = visibleSets.filter((s) => s.started);
  const matchResult = getMatchResult(sets, rules);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [unlockConfirmOpen, setUnlockConfirmOpen] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const handleExportPDF = useCallback(async () => {
    const root = sheetRef.current;
    if (!root || exportingPdf) return;
    setExportingPdf(true);
    try {
      const blocks = Array.from(root.querySelectorAll<HTMLElement>('[data-pdf-block="true"]'));
      const targets = blocks.length > 0 ? blocks : [root];

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const printableW = pageWidth - margin * 2;
      const printableH = pageHeight - margin * 2;
      let cursorY = margin;

      for (const el of targets) {
        const dataUrl = await toPng(el, {
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          skipAutoScale: true,
        });

        const img = new Image();
        img.src = dataUrl;
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Image load failed'));
        });

        const blockH = (img.height * printableW) / img.width;

        if (blockH <= printableH) {
          if (cursorY > margin && cursorY + blockH > pageHeight - margin) {
            pdf.addPage();
            cursorY = margin;
          }
          pdf.addImage(dataUrl, 'PNG', margin, cursorY, printableW, blockH, undefined, 'FAST');
          cursorY += blockH + 3.5;
        } else {
          // Very tall block (e.g., long rally table): start fresh page if needed and slice cleanly
          if (cursorY > margin) {
            pdf.addPage();
            cursorY = margin;
          }
          let heightLeft = blockH;
          let yOffset = margin;
          pdf.addImage(dataUrl, 'PNG', margin, yOffset, printableW, blockH, undefined, 'FAST');
          heightLeft -= printableH;
          while (heightLeft > 1) {
            yOffset -= printableH;
            pdf.addPage();
            pdf.addImage(dataUrl, 'PNG', margin, yOffset, printableW, blockH, undefined, 'FAST');
            heightLeft -= printableH;
          }
          pdf.addPage();
          cursorY = margin;
        }
      }

      // Remove trailing blank page if last tall block added one unnecessarily
      const totalPages = pdf.getNumberOfPages();
      if (totalPages > 1 && cursorY === margin) {
        pdf.deletePage(totalPages);
      }

      const safeMatchNo = (info.matchNumber || '01').replace(/[^a-zA-Z0-9_-]/g, '');
      pdf.save(`UBU_Volleyball_Scoresheet_${info.date}_M${safeMatchNo}.pdf`);
      onNotify('success', 'ส่งออกไฟล์ PDF A4 สำเร็จ', 'จัดหน้า 8 ส่วนครบถ้วนโดยไม่ตัดกลางตาราง');
    } catch {
      onNotify(
        'info',
        'กำลังเปิดหน้าต่างพิมพ์เป็น PDF A4',
        'สามารถเลือกเครื่องพิมพ์เป็น "บันทึกเป็น PDF (Save as PDF)" ได้ทันที'
      );
      window.print();
    } finally {
      setExportingPdf(false);
    }
  }, [exportingPdf, info.date, info.matchNumber, onNotify]);

  useEffect(() => {
    if (autoExportPdfToken > 0) {
      const timer = window.setTimeout(() => {
        void handleExportPDF();
      }, 280);
      return () => window.clearTimeout(timer);
    }
  }, [autoExportPdfToken]);

  const handleExportCSV = () => {
    const csvContent = exportMatchToCSV(match);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = (info.matchNumber || 'match').replace(/[^a-zA-Z0-9_-]/g, '');
    link.setAttribute('download', `ubu_volleyball_scoresheet_${info.date}_${safeName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Aggregate Section 7 Dedicated Substitutions & Libero Swaps + Timeouts
  const allSwaps: {
    id: string;
    setNumber: number;
    teamId: 'A' | 'B';
    teamName: string;
    teamColor: string;
    kind: 'เปลี่ยนตัวปกติ' | 'สลับลิเบอโร';
    playerOut: number;
    playerIn: number;
    position?: string;
    scoreA: number;
    scoreB: number;
    timestamp: string;
  }[] = [];

  const allTimeouts: {
    id: string;
    setNumber: number;
    teamId: 'A' | 'B';
    teamName: string;
    teamColor: string;
    orderInSet: number;
    scoreA: number;
    scoreB: number;
    timestamp: string;
  }[] = [];

  for (const s of startedSets) {
    for (const sub of s.substitutions) {
      const team = sub.team === 'A' ? teamA : teamB;
      allSwaps.push({
        id: sub.id,
        setNumber: s.setNumber,
        teamId: sub.team,
        teamName: team.shortCode,
        teamColor: team.color,
        kind: 'เปลี่ยนตัวปกติ',
        playerOut: sub.playerOut,
        playerIn: sub.playerIn,
        position: sub.position,
        scoreA: sub.scoreA,
        scoreB: sub.scoreB,
        timestamp: sub.timestamp,
      });
    }
    for (const lib of s.liberoLogs) {
      const team = lib.team === 'A' ? teamA : teamB;
      const outNum = lib.action === 'in' ? lib.regularPlayerNumber : lib.action === 'out' ? lib.liberoNumber : lib.regularPlayerNumber;
      const inNum = lib.action === 'in' ? lib.liberoNumber : lib.action === 'out' ? lib.regularPlayerNumber : lib.liberoNumber;
      allSwaps.push({
        id: lib.id,
        setNumber: s.setNumber,
        teamId: lib.team,
        teamName: team.shortCode,
        teamColor: team.color,
        kind: 'สลับลิเบอโร',
        playerOut: outNum,
        playerIn: inNum,
        position: lib.position,
        scoreA: lib.scoreA,
        scoreB: lib.scoreB,
        timestamp: lib.timestamp,
      });
    }

    let countA = 0;
    let countB = 0;
    for (const to of s.timeouts) {
      const team = to.team === 'A' ? teamA : teamB;
      const orderInSet = to.team === 'A' ? ++countA : ++countB;
      allTimeouts.push({
        id: to.id,
        setNumber: s.setNumber,
        teamId: to.team,
        teamName: team.shortCode,
        teamColor: team.color,
        orderInSet,
        scoreA: to.scoreA,
        scoreB: to.scoreB,
        timestamp: to.timestamp,
      });
    }
  }

  return (
    <div className="space-y-6">
      {/* Toolbar (hidden when printing) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            สรุปผลการแข่งขันและส่งออก PDF (8 ส่วนมาตรฐาน)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {readOnly
              ? 'กำลังเปิดดูประวัติการแข่งขันแบบอ่านอย่างเดียว (แสดงเฉพาะเบอร์เสื้อ ไม่มีชื่อผู้เล่น)'
              : 'แสดงสรุปผลครบ 8 ส่วน พร้อมส่งออกไฟล์ PDF A4 และ CSV'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {readOnly && onBackToHistory ? (
            <button
              type="button"
              onClick={onBackToHistory}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้าประวัติ</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToScoring}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl whitespace-nowrap cursor-pointer"
            >
              กลับไปหน้าบันทึกเกม
            </button>
          )}

          {readOnly && onUnlockEdit && (
            <button
              type="button"
              onClick={() => setUnlockConfirmOpen(true)}
              className="min-h-[44px] px-4 py-2 text-sm font-bold text-amber-950 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <LockOpen className="w-4 h-4" />
              <span>ปลดล็อกแก้ไข</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCSV}
            className="min-h-[44px] px-4 py-2 text-sm font-bold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[44px] px-4 py-2 text-sm font-bold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>พิมพ์ (A4)</span>
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleExportPDF}
            className="min-h-[44px] px-5 py-2 text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-xl inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {exportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            <span>{exportingPdf ? 'กำลังสร้าง PDF...' : 'ส่งออกเป็น PDF'}</span>
          </button>
        </div>
      </div>

      {/* Printable 8-Section Official Scoresheet */}
      <div
        ref={sheetRef}
        className="bg-white border-2 border-slate-900 rounded-2xl print:rounded-none p-4 sm:p-6 space-y-6 text-slate-900"
      >
        {/* SECTION 1: Big Final Result Bar */}
        <section
          data-pdf-block="true"
          className="print-break-inside-avoid border-2 border-slate-900 rounded-xl overflow-hidden"
        >
          <div className="bg-slate-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-extrabold">
              1. สรุปผลการแข่งขัน · ใบบันทึกคะแนนวอลเลย์บอล มหาวิทยาลัยอุบลราชธานี
            </span>
            <span className="text-xs font-mono-num opacity-90">
              {info.date} · คู่ที่ {info.matchNumber || '-'}
            </span>
          </div>

          <div className="p-4 sm:p-5 bg-slate-50 grid grid-cols-1 md:grid-cols-11 items-center gap-4">
            <div
              className="md:col-span-4 p-3 rounded-xl border-2 bg-white flex items-center gap-3"
              style={{ borderColor: teamA.color }}
            >
              <span
                className="w-5 h-5 rounded-full shrink-0"
                style={{ backgroundColor: teamA.color }}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-500">ทีม A</div>
                <div className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {teamA.name}
                </div>
              </div>
            </div>

            <div className="md:col-span-3 text-center space-y-1">
              <div className="text-[11px] font-bold text-slate-500">
                ผลเซ็ตรวม ({rules.bestOfSets} เซ็ต)
              </div>
              <div className="text-4xl sm:text-5xl font-extrabold font-mono-num tracking-tight text-slate-900">
                {matchResult.setsWonA} - {matchResult.setsWonB}
              </div>
              {matchResult.winner ? (
                <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-emerald-800">
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span>
                    ผู้ชนะ: {matchResult.winner === 'A' ? teamA.name : teamB.name}
                  </span>
                </div>
              ) : (
                <div className="text-xs font-bold text-amber-800">
                  สถานะ: {match.status === 'finished' ? 'จบการแข่งขัน' : 'กำลังแข่งขัน'}
                </div>
              )}
            </div>

            <div
              className="md:col-span-4 p-3 rounded-xl border-2 bg-white flex items-center justify-end gap-3 text-right"
              style={{ borderColor: teamB.color }}
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-500">ทีม B</div>
                <div className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {teamB.name}
                </div>
              </div>
              <span
                className="w-5 h-5 rounded-full shrink-0"
                style={{ backgroundColor: teamB.color }}
              />
            </div>
          </div>
        </section>

        {/* SECTION 2: Match Info */}
        <section
          data-pdf-block="true"
          className="print-break-inside-avoid border-2 border-slate-900 rounded-xl overflow-hidden"
        >
          <div className="bg-slate-100 border-b-2 border-slate-900 px-4 py-2">
            <h2 className="text-base font-extrabold text-slate-900">2. ข้อมูลแมตช์</h2>
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2.5 text-xs sm:text-sm">
            <div>
              <span className="text-slate-500 font-semibold">รายการแข่งขัน: </span>
              <span className="font-bold text-slate-900">{info.competitionName || '-'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">ประเภท / รอบ: </span>
              <span className="font-bold text-slate-900">
                ทีม{info.category} · {info.round || '-'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">คู่ที่ / กติกา: </span>
              <span className="font-bold text-slate-900 font-mono-num">
                #{info.matchNumber || '-'} ({rules.bestOfSets} เซ็ต, {rules.regularSetPoints}/
                {rules.decidingSetPoints} แต้ม)
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">วันที่ / เวลา: </span>
              <span className="font-bold text-slate-900 font-mono-num">
                {info.date || '-'} เวลา {info.time || '-'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">สถานที่แข่งขัน: </span>
              <span className="font-bold text-slate-900">{info.venue || '-'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">ผู้ตัดสิน 1 / 2 / บันทึก: </span>
              <span className="font-bold text-slate-900">
                {info.referee1 || '-'} / {info.referee2 || '-'} / {info.scorer || '-'}
              </span>
            </div>
            {match.editedAt && (
              <div className="sm:col-span-2 lg:col-span-3 pt-1 border-t border-slate-200 text-xs font-bold text-amber-900">
                หมายเหตุการแก้ไข: มีการปลดล็อกแก้ไขข้อมูลล่าสุดเมื่อ {formatIsoDateTimeTH(match.editedAt)}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 3: Set Scores Table */}
        <section
          data-pdf-block="true"
          className="print-break-inside-avoid border-2 border-slate-900 rounded-xl overflow-hidden"
        >
          <div className="bg-slate-100 border-b-2 border-slate-900 px-4 py-2">
            <h2 className="text-base font-extrabold text-slate-900">3. ตารางคะแนนรายเซ็ต</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b-2 border-slate-900">
                  <th className="border-r border-slate-400 px-3 py-2 text-left font-extrabold">
                    เซ็ต
                  </th>
                  <th
                    className="border-r border-slate-400 px-3 py-2 text-center font-extrabold text-white"
                    style={{ backgroundColor: teamA.color }}
                  >
                    {teamA.name} (A)
                  </th>
                  <th
                    className="border-r border-slate-400 px-3 py-2 text-center font-extrabold text-white"
                    style={{ backgroundColor: teamB.color }}
                  >
                    {teamB.name} (B)
                  </th>
                  <th className="border-r border-slate-400 px-3 py-2 text-center font-extrabold">
                    เปลี่ยนตัว (A/B)
                  </th>
                  <th className="border-r border-slate-400 px-3 py-2 text-center font-extrabold">
                    เวลานอก (A/B)
                  </th>
                  <th className="border-r border-slate-400 px-3 py-2 text-center font-extrabold">
                    เวลา (เริ่ม–จบ)
                  </th>
                  <th className="border-r border-slate-400 px-3 py-2 text-center font-extrabold">
                    ระยะเวลา
                  </th>
                  <th className="px-3 py-2 text-left font-extrabold">ผู้ชนะเซ็ต</th>
                </tr>
              </thead>
              <tbody className="font-mono-num divide-y divide-slate-300">
                {visibleSets.map((s) => (
                  <tr key={s.setNumber} className={!s.started ? 'text-slate-400' : ''}>
                    <td className="border-r border-slate-300 px-3 py-2 font-sans font-bold">
                      เซ็ต {s.setNumber}
                    </td>
                    <td
                      className={`border-r border-slate-300 px-3 py-2 text-center text-base font-extrabold ${
                        s.winner === 'A' ? 'bg-blue-50 text-blue-950' : ''
                      }`}
                    >
                      {s.started ? s.scoreA : '-'}
                    </td>
                    <td
                      className={`border-r border-slate-300 px-3 py-2 text-center text-base font-extrabold ${
                        s.winner === 'B' ? 'bg-red-50 text-red-950' : ''
                      }`}
                    >
                      {s.started ? s.scoreB : '-'}
                    </td>
                    <td className="border-r border-slate-300 px-3 py-2 text-center">
                      {s.started ? `${s.subsUsedA} / ${s.subsUsedB}` : '-'}
                    </td>
                    <td className="border-r border-slate-300 px-3 py-2 text-center">
                      {s.started ? `${s.timeoutsUsedA} / ${s.timeoutsUsedB}` : '-'}
                    </td>
                    <td className="border-r border-slate-300 px-3 py-2 text-center">
                      {s.startTime ? `${s.startTime}–${s.endTime || '...'}` : '-'}
                    </td>
                    <td className="border-r border-slate-300 px-3 py-2 text-center font-sans">
                      {calculateSetDurationMinutes(s.startTime, s.endTime)}
                    </td>
                    <td className="px-3 py-2 font-sans font-bold">
                      {s.winner === 'A'
                        ? teamA.name
                        : s.winner === 'B'
                          ? teamB.name
                          : s.started
                            ? 'กำลังแข่งขัน'
                            : '-'}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-100 border-t-2 border-slate-900 font-extrabold">
                  <td className="border-r border-slate-400 px-3 py-2 font-sans">รวมคะแนนดิบ</td>
                  <td className="border-r border-slate-400 px-3 py-2 text-center text-base">
                    {matchResult.totalPointsA}
                  </td>
                  <td className="border-r border-slate-400 px-3 py-2 text-center text-base">
                    {matchResult.totalPointsB}
                  </td>
                  <td colSpan={5} className="px-3 py-2 font-sans text-xs">
                    ผลเซ็ตรวม: {teamA.name} {matchResult.setsWonA} – {matchResult.setsWonB}{' '}
                    {teamB.name}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION 4: Team Jersey Rosters (Numbers Only - NO Player Names) */}
        <section
          data-pdf-block="true"
          className="print-break-inside-avoid border-2 border-slate-900 rounded-xl overflow-hidden"
        >
          <div className="bg-slate-100 border-b-2 border-slate-900 px-4 py-2">
            <h2 className="text-base font-extrabold text-slate-900">
              4. เบอร์ผู้เล่นของทั้งสองทีม (เฉพาะหมายเลขเสื้อ)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x-2 divide-slate-900">
            {[teamA, teamB].map((team) => {
              const sorted = [...team.players].sort((a, b) => a.number - b.number);
              return (
                <div key={team.id} className="p-4 space-y-3">
                  <div
                    className="px-3 py-2 rounded-lg text-white flex items-center justify-between"
                    style={{ backgroundColor: team.color }}
                  >
                    <span className="font-extrabold text-sm">{team.name}</span>
                    <span className="text-xs font-mono-num font-bold">
                      {sorted.length} เบอร์
                    </span>
                  </div>

                  {sorted.length === 0 ? (
                    <p className="text-xs text-slate-400">ไม่มีเบอร์ผู้เล่น</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {sorted.map((p) => (
                        <div
                          key={p.id}
                          className="px-2.5 py-1.5 rounded-lg border-2 border-slate-300 bg-slate-50 flex items-center gap-1.5"
                        >
                          <span
                            className="w-7 h-7 rounded-full text-white font-mono-num text-sm font-extrabold flex items-center justify-center"
                            style={{ backgroundColor: p.isLibero ? '#047857' : team.color }}
                          >
                            {p.number}
                          </span>
                          {(p.isCaptain || p.isLibero) && (
                            <span className="text-xs font-extrabold text-slate-800">
                              {p.isCaptain ? '(C)' : ''}
                              {p.isLibero ? '(L)' : ''}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 5: Mini Court Lineups per Set */}
        <section
          data-pdf-block="true"
          className="print-break-inside-avoid border-2 border-slate-900 rounded-xl overflow-hidden"
        >
          <div className="bg-slate-100 border-b-2 border-slate-900 px-4 py-2">
            <h2 className="text-base font-extrabold text-slate-900">
              5. ผังตัวจริงบนสนามย่อแต่ละเซ็ต (ตำแหน่ง I–VI)
            </h2>
          </div>

          <div className="p-4 space-y-4">
            {startedSets.length === 0 ? (
              <p className="text-xs text-slate-500">ยังไม่มีเซ็ตที่เริ่มการแข่งขัน</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {startedSets.map((s) => (
                  <div
                    key={s.setNumber}
                    className="border-2 border-slate-300 rounded-xl p-3 space-y-3 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between border-b border-slate-300 pb-1.5 text-xs sm:text-sm">
                      <span className="font-extrabold">
                        เซ็ตที่ {s.setNumber} ({s.scoreA}:{s.scoreB})
                      </span>
                      <span className="text-slate-600 font-semibold">
                        เสิร์ฟแรก: {s.firstServeTeam === 'A' ? teamA.shortCode : teamB.shortCode}
                      </span>
                    </div>

                    <VolleyballCourtPlan
                      teamA={teamA}
                      teamB={teamB}
                      courtA={s.startingLineupA}
                      courtB={s.startingLineupB}
                      servingTeam={s.firstServeTeam}
                      mode="compact"
                      disabled
                    />

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[
                        { team: teamA, lineup: s.startingLineupA },
                        { team: teamB, lineup: s.startingLineupB },
                      ].map(({ team, lineup }) => (
                        <div key={team.id} className="bg-white border border-slate-300 rounded-lg p-2">
                          <div className="font-bold text-slate-900 truncate mb-1">
                            {team.shortCode}
                          </div>
                          <div className="grid grid-cols-6 gap-1 text-center font-mono-num">
                            {COURT_POSITIONS.map((pos) => (
                              <div key={pos} className="bg-slate-50 border border-slate-200 rounded py-0.5">
                                <div className="text-[9px] text-slate-500">{pos}</div>
                                <div className="font-extrabold text-[11px]">{lineup[pos] ?? '-'}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 6: Cumulative Points & Chronological Rally Tables per Set */}
        <div className="space-y-4">
          <div
            data-pdf-block="true"
            className="border-2 border-slate-900 rounded-xl overflow-hidden"
          >
            <div className="bg-slate-100 px-4 py-2">
              <h2 className="text-base font-extrabold text-slate-900">
                6. ตารางแต้มสะสมและบันทึกแรลลี่รายเซ็ต
              </h2>
            </div>
          </div>

          {startedSets.length === 0 ? (
            <div
              data-pdf-block="true"
              className="border-2 border-slate-900 rounded-xl p-4 text-xs text-slate-500"
            >
              ยังไม่มีตารางแต้มสะสม
            </div>
          ) : (
            startedSets.map((s) => (
              <section
                key={`sec6_set_${s.setNumber}`}
                data-pdf-block="true"
                className="print-break-inside-avoid border-2 border-slate-900 rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-300 pb-2">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    เซ็ตที่ {s.setNumber} · สกอร์สุดท้าย{' '}
                    <span className="font-mono-num">
                      {s.scoreA} - {s.scoreB}
                    </span>
                  </h3>
                  <span className="text-xs font-semibold text-slate-600">
                    {s.winner ? `ผู้ชนะเซ็ต: ${s.winner === 'A' ? teamA.name : teamB.name}` : 'กำลังแข่ง'}
                  </span>
                </div>

                <ScoreProgressionTables
                  singleSet={s}
                  rules={rules}
                  teamA={teamA}
                  teamB={teamB}
                  printMode
                />
              </section>
            ))
          )}
        </div>

        {/* SECTION 7: Dedicated Substitutions & Timeouts Tables */}
        <section
          data-pdf-block="true"
          className="print-break-inside-avoid border-2 border-slate-900 rounded-xl overflow-hidden"
        >
          <div className="bg-slate-100 border-b-2 border-slate-900 px-4 py-2">
            <h2 className="text-base font-extrabold text-slate-900">
              7. ตารางการเปลี่ยนตัวและเวลานอกแยกเฉพาะ
            </h2>
          </div>

          <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* 7.1 Dedicated Substitutions & Libero Swaps Table */}
            <div className="lg:col-span-7 space-y-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                7.1 ตารางการเปลี่ยนตัวและสลับลิเบอโร ({allSwaps.length} รายการ)
              </h3>
              <div className="border-2 border-slate-400 rounded-lg overflow-hidden">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-400">
                      <th className="border-r border-slate-300 px-2 py-2 text-center font-bold">เซ็ต</th>
                      <th className="border-r border-slate-300 px-2 py-2 text-left font-bold">ทีม</th>
                      <th className="border-r border-slate-300 px-2 py-2 text-left font-bold">ประเภท</th>
                      <th className="border-r border-slate-300 px-2 py-2 text-center font-bold">
                        ออก → เข้า
                      </th>
                      <th className="border-r border-slate-300 px-2 py-2 text-center font-bold">สกอร์</th>
                      <th className="px-2 py-2 text-center font-bold">เวลา</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {allSwaps.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-4 text-center text-slate-500">
                          ไม่มีการเปลี่ยนตัวหรือสลับลิเบอโร
                        </td>
                      </tr>
                    ) : (
                      allSwaps.map((sw) => (
                        <tr key={sw.id}>
                          <td className="border-r border-slate-200 px-2 py-1.5 text-center font-mono-num font-bold">
                            {sw.setNumber}
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1.5 font-bold">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: sw.teamColor }}
                              />
                              <span>{sw.teamName}</span>
                            </span>
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1.5 font-semibold">
                            <span
                              className={
                                sw.kind === 'สลับลิเบอโร' ? 'text-emerald-800' : 'text-slate-800'
                              }
                            >
                              {sw.kind}
                            </span>
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1.5 text-center font-mono-num font-extrabold">
                            #{sw.playerOut} → #{sw.playerIn}
                            {sw.position ? ` (${sw.position})` : ''}
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1.5 text-center font-mono-num font-bold">
                            {sw.scoreA}-{sw.scoreB}
                          </td>
                          <td className="px-2 py-1.5 text-center font-mono-num text-slate-600">
                            {sw.timestamp}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 7.2 Dedicated Timeouts Table */}
            <div className="lg:col-span-5 space-y-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                7.2 ตารางเวลานอก ({allTimeouts.length} ครั้ง)
              </h3>
              <div className="border-2 border-slate-400 rounded-lg overflow-hidden">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-400">
                      <th className="border-r border-slate-300 px-2 py-2 text-center font-bold">เซ็ต</th>
                      <th className="border-r border-slate-300 px-2 py-2 text-left font-bold">ทีม</th>
                      <th className="border-r border-slate-300 px-2 py-2 text-center font-bold">ครั้งที่</th>
                      <th className="border-r border-slate-300 px-2 py-2 text-center font-bold">สกอร์</th>
                      <th className="px-2 py-2 text-center font-bold">เวลา</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {allTimeouts.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-4 text-center text-slate-500">
                          ไม่มีการขอเวลานอก
                        </td>
                      </tr>
                    ) : (
                      allTimeouts.map((to) => (
                        <tr key={to.id}>
                          <td className="border-r border-slate-200 px-2 py-1.5 text-center font-mono-num font-bold">
                            {to.setNumber}
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1.5 font-bold">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: to.teamColor }}
                              />
                              <span>{to.teamName}</span>
                            </span>
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1.5 text-center font-mono-num font-bold">
                            {to.orderInSet}
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1.5 text-center font-mono-num font-extrabold">
                            {to.scoreA}-{to.scoreB}
                          </td>
                          <td className="px-2 py-1.5 text-center font-mono-num text-slate-600">
                            {to.timestamp}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 8: Official Signatures */}
        <section
          data-pdf-block="true"
          className="print-break-inside-avoid border-2 border-slate-900 rounded-xl overflow-hidden"
        >
          <div className="bg-slate-100 border-b-2 border-slate-900 px-4 py-2">
            <h2 className="text-base font-extrabold text-slate-900">
              8. ช่องลงนามผู้ตัดสินและผู้บันทึกคะแนน
            </h2>
          </div>

          <div className="p-4 pt-6 grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs text-center">
            {[
              { label: 'ผู้ตัดสินที่ 1', name: info.referee1 },
              { label: 'ผู้ตัดสินที่ 2', name: info.referee2 },
              { label: 'ผู้บันทึกคะแนน', name: info.scorer },
              { label: `กัปตันทีม ${teamA.shortCode}`, name: '' },
              { label: `กัปตันทีม ${teamB.shortCode}`, name: '' },
            ].map((sig) => (
              <div key={sig.label} className="space-y-1">
                <div className="h-9 border-b-2 border-slate-400" />
                <div className="font-extrabold text-slate-900">{sig.label}</div>
                {sig.name && <div className="text-slate-600">{sig.name}</div>}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Unlock Confirmation Modal */}
      {unlockConfirmOpen && onUnlockEdit && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setUnlockConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              ยืนยันปลดล็อกเพื่อแก้ไขแมตช์ที่จบแล้ว?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              ระบบจะเปิดให้แก้ไขคะแนน ข้อมูลแมตช์ หรือตัวผู้เล่นได้ พร้อมบันทึกวันเวลาที่แก้ไขล่าสุดลงในสกอร์ชีท
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setUnlockConfirmOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnlockConfirmOpen(false);
                  onUnlockEdit();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-sm font-bold text-white cursor-pointer"
              >
                ยืนยันปลดล็อก
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
