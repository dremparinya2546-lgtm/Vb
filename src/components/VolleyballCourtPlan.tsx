import React from 'react';
import { motion } from 'motion/react';
import {
  CourtPos,
  LineupMap,
  TeamId,
  TeamInfo,
} from '../types/volleyball';
import {
  COURT_POSITIONS,
  getPlayerByNumber,
} from '../utils/volleyballLogic';

interface VolleyballCourtPlanProps {
  teamA: TeamInfo;
  teamB: TeamInfo;
  courtA: LineupMap;
  courtB: LineupMap;
  servingTeam?: TeamId | null;
  mode: 'lineup' | 'live' | 'compact';
  hoveredDropSlot?: { teamId: TeamId; pos: CourtPos } | null;
  selectedTapPlayer?: { teamId: TeamId; number: number } | null;
  disabled?: boolean;
  onSlotClick?: (teamId: TeamId, pos: CourtPos, currentNumber?: number) => void;
}

// Percentage coordinates inside each team's half-court (0-100% width, 0-100% height)
// Team A (Left half, facing right toward net): Back row at left (23%), Front row near net (75%)
const TEAM_A_COORDS: Record<CourtPos, { left: string; top: string }> = {
  V: { left: '23%', top: '18%' },
  VI: { left: '23%', top: '50%' },
  I: { left: '23%', top: '82%' },
  IV: { left: '75%', top: '18%' },
  III: { left: '75%', top: '50%' },
  II: { left: '75%', top: '82%' },
};

// Team B (Right half, facing left toward net): Front row near net (25%), Back row at right (77%)
const TEAM_B_COORDS: Record<CourtPos, { left: string; top: string }> = {
  II: { left: '25%', top: '18%' },
  III: { left: '25%', top: '50%' },
  IV: { left: '25%', top: '82%' },
  I: { left: '77%', top: '18%' },
  VI: { left: '77%', top: '50%' },
  V: { left: '77%', top: '82%' },
};

export const VolleyballCourtPlan: React.FC<VolleyballCourtPlanProps> = ({
  teamA,
  teamB,
  courtA,
  courtB,
  servingTeam,
  mode,
  hoveredDropSlot,
  selectedTapPlayer,
  disabled = false,
  onSlotClick,
}) => {
  const isCompact = mode === 'compact';

  const renderHalfCourt = (
    team: TeamInfo,
    court: LineupMap,
    coordsMap: Record<CourtPos, { left: string; top: string }>,
    isLeftHalf: boolean
  ) => {
    return (
      <div className="relative flex-1 h-full">
        {/* 3m Attack Line (dividing front zone from back zone) */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white/90 pointer-events-none"
          style={{ left: isLeftHalf ? '54%' : '46%' }}
        />

        {/* Zone labels */}
        {!isCompact && (
          <>
            <span
              className="absolute bottom-1 text-[9px] sm:text-[10px] font-bold text-slate-900/55 pointer-events-none select-none"
              style={{ left: isLeftHalf ? '8%' : '64%' }}
            >
              แดนหลัง
            </span>
            <span
              className="absolute bottom-1 text-[9px] sm:text-[10px] font-bold text-slate-900/55 pointer-events-none select-none"
              style={{ left: isLeftHalf ? '60%' : '8%' }}
            >
              แดนหน้า (3 ม.)
            </span>
          </>
        )}

        {/* Base position drop zones / empty rings (always anchored at I-VI) */}
        {COURT_POSITIONS.map((pos) => {
          const coords = coordsMap[pos];
          const num = court[pos];
          const isDropHovered =
            hoveredDropSlot?.teamId === team.id && hoveredDropSlot?.pos === pos;
          const canTapPlace =
            mode === 'lineup' && selectedTapPlayer?.teamId === team.id && !disabled;

          return (
            <button
              key={`slot_${team.id}_${pos}`}
              type="button"
              disabled={disabled || isCompact}
              data-drop-team={team.id}
              data-drop-pos={pos}
              onClick={() => onSlotClick?.(team.id, pos, num)}
              style={{ left: coords.left, top: coords.top }}
              aria-label={`${team.name} ตำแหน่ง ${pos}${num ? ` เบอร์ ${num}` : ''}`}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all flex flex-col items-center justify-center ${
                isCompact
                  ? 'w-8 h-8 cursor-default'
                  : 'w-14 h-14 sm:w-16 sm:h-16 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900'
              } ${
                isDropHovered
                  ? 'ring-4 ring-blue-600 bg-white/95 scale-110 z-20'
                  : canTapPlace && num === undefined
                    ? 'border-2 border-dashed border-blue-700 bg-white/80 hover:bg-white'
                    : num === undefined && !isCompact
                      ? 'border-2 border-dashed border-slate-900/45 bg-white/65 hover:bg-white/90'
                      : ''
              }`}
            >
              {num === undefined && !isCompact && (
                <div className="flex flex-col items-center leading-tight pointer-events-none">
                  <span className="text-[11px] sm:text-xs font-extrabold font-mono-num text-slate-800">
                    {pos}
                  </span>
                  <span className="text-[9px] font-bold text-blue-800">
                    {pos === 'I' ? 'เสิร์ฟ' : 'วาง'}
                  </span>
                </div>
              )}
            </button>
          );
        })}

        {/* Animated Player Tokens keyed by team + jersey number so clockwise rotations glide */}
        {COURT_POSITIONS.map((pos) => {
          const num = court[pos];
          if (num === undefined) return null;
          const coords = coordsMap[pos];
          const player = getPlayerByNumber(team, num);
          const isServer = servingTeam === team.id && pos === 'I';
          const isLibero = Boolean(player?.isLibero);
          const isDropHovered =
            hoveredDropSlot?.teamId === team.id && hoveredDropSlot?.pos === pos;

          return (
            <motion.div
              key={`token_${team.id}_${num}`}
              initial={false}
              animate={{
                left: coords.left,
                top: coords.top,
                scale: isDropHovered ? 1.12 : 1,
              }}
              transition={{
                duration: mode === 'live' ? 0.36 : 0.16,
                ease: [0.16, 1, 0.3, 1],
              }}
              style={{ zIndex: isServer ? 15 : 10 }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
            >
              {/* Circular jersey badge — numbers ONLY, no player names */}
              <div
                className={`relative rounded-full flex items-center justify-center font-mono-num font-extrabold text-white shadow-md border-2 ${
                  isCompact
                    ? 'w-7 h-7 text-xs'
                    : 'w-12 h-12 sm:w-14 sm:h-14 text-xl sm:text-2xl'
                } ${
                  isServer
                    ? 'border-amber-300 ring-3 ring-amber-400'
                    : 'border-white'
                }`}
                style={{
                  backgroundColor: isLibero ? '#047857' : team.color,
                }}
              >
                <span>{num}</span>

                {/* Position Roman numeral corner */}
                <span
                  className={`absolute -top-1.5 -left-1.5 rounded-full bg-slate-900 text-white font-mono-num font-bold flex items-center justify-center border border-white ${
                    isCompact ? 'w-3.5 h-3.5 text-[7px]' : 'w-5 h-5 text-[10px]'
                  }`}
                >
                  {pos}
                </span>

                {/* Captain tag */}
                {player?.isCaptain && !isCompact && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold flex items-center justify-center border border-white">
                    C
                  </span>
                )}

                {/* Libero tag */}
                {isLibero && !isCompact && (
                  <span className="absolute -bottom-1 -right-1.5 px-1 rounded bg-emerald-950 text-white text-[9px] font-extrabold border border-white">
                    L
                  </span>
                )}
              </div>

              {/* Server indicator ONLY (no player name label) */}
              {!isCompact && isServer && (
                <span className="mt-1 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] sm:text-[10px] font-extrabold leading-none whitespace-nowrap shadow-xs">
                  ● เสิร์ฟ
                </span>
              )}
            </motion.div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className={`w-full rounded-2xl overflow-hidden select-none ${
        isCompact
          ? 'bg-[#1E3A5F] p-2'
          : 'bg-[#1E3A5F] p-2.5 sm:p-4 shadow-sm border border-slate-300'
      }`}
    >
      {/* Top Team Labels above court */}
      <div
        className={`flex items-center justify-between text-white px-1 ${
          isCompact ? 'mb-1.5 text-[11px]' : 'mb-2 sm:mb-3 text-xs sm:text-sm'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="w-3 h-3 rounded-full border border-white shrink-0"
            style={{ backgroundColor: teamA.color }}
            aria-hidden="true"
          />
          <span className="font-extrabold truncate">{teamA.name}</span>
          {servingTeam === 'A' && (
            <span className="text-amber-300 font-bold whitespace-nowrap">· เสิร์ฟ</span>
          )}
        </div>

        <span className="text-white/75 font-bold text-[10px] sm:text-xs px-2 shrink-0">
          ตาข่าย
        </span>

        <div className="flex items-center gap-1.5 min-w-0 justify-end">
          {servingTeam === 'B' && (
            <span className="text-amber-300 font-bold whitespace-nowrap">เสิร์ฟ ·</span>
          )}
          <span className="font-extrabold truncate">{teamB.name}</span>
          <span
            className="w-3 h-3 rounded-full border border-white shrink-0"
            style={{ backgroundColor: teamB.color }}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Indoor Hardwood Court Surface */}
      <div
        className={`relative w-full bg-[#F2B572] border-2 border-white flex items-stretch ${
          isCompact ? 'h-[146px]' : 'h-[300px] sm:h-[360px] lg:h-[410px]'
        }`}
      >
        {/* Team A Left Half */}
        {renderHalfCourt(teamA, courtA, TEAM_A_COORDS, true)}

        {/* Center Line & Net */}
        <div className="relative w-1 sm:w-1.5 bg-white shrink-0 flex flex-col items-center justify-between">
          <span className="w-2.5 h-2.5 -mt-1.5 rounded-full bg-slate-900 border border-white" />
          <div
            className="flex-1 w-0.5 border-l-2 border-dashed border-slate-900/75 my-0.5"
            aria-hidden="true"
          />
          <span className="w-2.5 h-2.5 -mb-1.5 rounded-full bg-slate-900 border border-white" />
        </div>

        {/* Team B Right Half */}
        {renderHalfCourt(teamB, courtB, TEAM_B_COORDS, false)}
      </div>
    </div>
  );
};
