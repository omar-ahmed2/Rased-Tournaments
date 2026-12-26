import React, { useMemo, useRef, useState } from "react";
import App from "../../App";
import { initialStats, type Player } from "../../types";
import { apiPatch } from "../../lib/api";

export type LiveMatch = {
  matchId: string;
  tournamentName: string;
  pitch: string;
  teamA: { name: string; players: string[] };
  teamB: { name: string; players: string[] };
};

function toPlayers(names: string[]): Player[] {
  return names.map((name, i) => ({ id: `rased-p${i + 1}`, name, stats: initialStats() }));
}

/**
 * شاشة الرصد: نفس شاشة الماتش اللي في الإنتاج بالحرف، وفوقيها شريط رفيع
 * فيه البطولة والملعب والفريقين.
 */
export default function LiveMatchScreen({ match, onExit }: { match: LiveMatch; onExit: () => void }) {
  const seededRef = useRef<string | null>(null);
  const [ended, setEnded] = useState(false);

  // التهيئة لازم تحصل قبل ما App يقرأ الستيت بتاعه من التخزين.
  if (seededRef.current !== match.matchId) {
    seededRef.current = match.matchId;
    try {
      const size = Math.max(match.teamA.players.length, match.teamB.players.length);
      localStorage.setItem("kawera_team_name_a", match.teamA.name);
      localStorage.setItem("kawera_team_name_b", match.teamB.name);
      localStorage.setItem("kawera_team_name", match.teamA.name);
      localStorage.setItem("kawera_match_mode", "dual");
      localStorage.setItem("kawera_team_size", String(size >= 5 && size <= 7 ? size : 7));
      localStorage.setItem("kawera_players_a", JSON.stringify(toPlayers(match.teamA.players)));
      localStorage.setItem("kawera_players_b", JSON.stringify(toPlayers(match.teamB.players)));
      localStorage.setItem("kawera_players", JSON.stringify(toPlayers(match.teamA.players)));
      localStorage.setItem("kawera_events", "[]");
      localStorage.setItem("kawera_match_time", "0");
      localStorage.setItem("kawera_timer_running", "true");
      localStorage.setItem("kawera_match_status", "active");
    } catch {
      // التخزين مش متاح: الشاشة تشتغل عادي بالديفولت
    }
  }

  const strip = useMemo(
    () => (
      <div className="bg-[#052E16] text-white">
        <div className="max-w-[430px] mx-auto px-3 py-2 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExit}
            aria-label="رجوع للبطولة"
            className="w-7 h-7 rounded-lg bg-white/15 text-white text-sm font-black leading-none cursor-pointer shrink-0"
          >
            ›
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-white/60 truncate">
              {match.tournamentName} · {match.pitch}
            </p>
            <p className="text-[12px] font-extrabold truncate">
              {match.teamA.name} × {match.teamB.name}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 h-6 px-2 rounded-lg text-[10px] font-black shrink-0 ${
              ended ? "bg-white/20 text-white" : "bg-[#22C55E] text-[#052E16]"
            }`}
          >
            {ended ? "خلصت" : "ليف"}
          </span>
        </div>
      </div>
    ),
    [match.matchId, match.tournamentName, match.pitch, match.teamA.name, match.teamB.name, onExit, ended]
  );

  return (
    <App
      topStrip={strip}
      onMatchEnded={(result) => {
        setEnded(true);
        apiPatch("/api/matches", {
          matchId: match.matchId,
          status: "finished",
          scoreA: result.scoreA,
          scoreB: result.scoreB,
          clockSeconds: result.clockSeconds,
          mvpName: result.mvpName,
          events: result.events,
        }).catch(() => {
          // النتيجة محفوظة محليًا في شاشة الرصد، والسيرفر بيرجع 403 لو الماتش مش بتاعه
        });
      }}
    />
  );
}
