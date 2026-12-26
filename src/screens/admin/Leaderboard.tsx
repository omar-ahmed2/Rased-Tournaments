import React, { useEffect, useMemo, useState } from "react";
import { Search, Target, Sparkles, ShieldCheck, ArrowUpLeft, Download } from "lucide-react";
import { apiGet } from "../../lib/api";
import { Chip } from "./ui";

type Tournament = { id: string; name: string };
type TeamRow = {
  id: string;
  name: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  points: number;
};
type PlayerRow = {
  id: string;
  name: string;
  teamId: string;
  teamName: string;
  games: number;
  goals: number;
  assists: number;
  defense: number;
  saves: number;
  penalty_saves: number;
  penalty_miss: number;
  own_goal: number;
  conceded: number;
  rating: number;
};
type Board = {
  tournaments: Tournament[];
  pitches: string[];
  matchCount: number;
  playerCount: number;
  teams: TeamRow[];
  players: PlayerRow[];
  top: {
    scorer: PlayerRow | null;
    assister: PlayerRow | null;
    contributor: PlayerRow | null;
    keeper: PlayerRow | null;
    best: PlayerRow | null;
  };
};

const PLAYER_FILTERS = [
  ["rating", "التقييم"],
  ["goals", "الأهداف"],
  ["assists", "أسيست"],
  ["contributor", "مساهمات"],
  ["defense", "دفاع"],
  ["saves", "تصدي"],
  ["penalty_saves", "تصدي جزاء"],
  ["penalty_miss", "ضياع جزاء"],
  ["own_goal", "هدف عكسي"],
  ["conceded", "استقبل هدف"],
] as const;

export default function Leaderboard() {
  const [tournamentId, setTournamentId] = useState("");
  const [pitch, setPitch] = useState("");
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<string>("rating");
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const qs = new URLSearchParams();
    if (tournamentId) qs.set("tournamentId", tournamentId);
    if (pitch) qs.set("pitch", pitch);
    apiGet<Board>(`/api/leaderboard${qs.toString() ? `?${qs}` : ""}`)
      .then((d) => {
        setBoard(d);
        setError(null);
        if (!tournamentId && d.tournaments[0]) setTournamentId(d.tournaments[0].id);
      })
      .catch((e) => setError(e?.status === 403 ? "الترتيب للأدمن بس." : "مش قادر أجيب الترتيب دلوقتي."));
  }, [tournamentId, pitch]);

  const tournamentName = board?.tournaments.find((t) => t.id === tournamentId)?.name ?? "";

  const players = useMemo(() => {
    const rows = board?.players ?? [];
    const filtered = search.trim()
      ? rows.filter((p) => p.name.includes(search.trim()) || p.teamName.includes(search.trim()))
      : rows;
    const key = sortKey;
    return [...filtered].sort((a: any, b: any) => {
      if (key === "contributor") return b.goals + b.assists - (a.goals + a.assists);
      return (b[key] ?? 0) - (a[key] ?? 0) || b.rating - a.rating;
    });
  }, [board, sortKey, search]);

  const top = board?.top;

  return (
    <div className="space-y-4 pb-4">
      <div className="relative rounded-[28px] overflow-hidden bg-[#0B1220]">
        <div className="relative p-5 text-white">
          <div className="flex items-center justify-between">
            <Chip tone="green">
              {tournamentName || "كل البطولات"} · {board?.matchCount ?? 0} ماتشات
            </Chip>
            <span className="text-2xl font-black">راصد</span>
          </div>
          <h1 className="text-[26px] font-extrabold text-right mt-4">ترتيب البطولة</h1>
          <p className="text-white/60 text-xs font-bold text-right mt-1 leading-relaxed">
            ترتيب الفرق واللاعيبة بيتحسب لوحده من الماتشات المخلصة
          </p>
          <div className="flex items-center justify-between mt-4">
            <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#22C55E] text-[#052E16] text-xs font-black">
              <Download size={14} />
              صدر صورة
            </span>
            <span className="text-xs font-extrabold text-white/80">
              إجمالي اللاعيبة: <span className="text-[#4ADE80]">{board?.playerCount ?? 0}</span>
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-3xl bg-white border border-slate-100 p-4 text-sm font-bold text-red-500 text-center">
          {error}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-100 p-4 grid grid-cols-2 gap-3">
        <label className="block">
          <span className="block text-[11px] font-extrabold text-slate-500 text-right mb-1.5">البطولة</span>
          <select
            value={tournamentId}
            onChange={(e) => {
              setTournamentId(e.target.value);
              setPitch("");
            }}
            className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-extrabold text-slate-800 outline-none"
          >
            {(board?.tournaments ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-[11px] font-extrabold text-slate-500 text-right mb-1.5">الملعب</span>
          <select
            value={pitch}
            onChange={(e) => setPitch(e.target.value)}
            className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-extrabold text-slate-800 outline-none"
          >
            <option value="">كل الملاعب</option>
            {(board?.pitches ?? []).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <TopCard tone="green" icon={<Target size={16} />} label="هداف البطولة" player={top?.scorer} stat={(p) => `${p.goals} أهداف`} />
        <TopCard tone="blue" icon={<ArrowUpLeft size={16} />} label="ملك الأسيست" player={top?.assister} stat={(p) => `${p.assists} أسيست`} />
        <TopCard tone="yellow" icon={<Sparkles size={16} />} label="أحسن لاعب" player={top?.best} stat={(p) => `تقييم ${p.rating}`} />
        <TopCard tone="purple" icon={<ShieldCheck size={16} />} label="أحسن حارس" player={top?.keeper} stat={(p) => `${p.saves + p.penalty_saves} تصدي`} />
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold text-[#15803D] bg-[#F0FDF4] rounded-lg px-2 py-1">النقاط</span>
          <p className="text-sm font-extrabold text-slate-800">
            ترتيب الفرق <span className="text-slate-400 text-xs">{board?.teams.length ?? 0} فرق</span>
          </p>
        </div>

        <div className="mt-3">
          <div className="grid grid-cols-[1.5fr_repeat(7,1fr)] gap-1 text-[10px] font-extrabold text-slate-400 pb-1.5 border-b border-slate-100">
            <span className="text-right">الفريق</span>
            <span className="text-center">لعب</span>
            <span className="text-center">ف</span>
            <span className="text-center">ت</span>
            <span className="text-center">خ</span>
            <span className="text-center">له</span>
            <span className="text-center">عليه</span>
            <span className="text-center">نقاط</span>
          </div>
          {(board?.teams ?? []).map((t, i) => (
            <div
              key={t.id}
              className="grid grid-cols-[1.5fr_repeat(7,1fr)] gap-1 items-center py-2 border-b border-slate-50 last:border-0"
            >
              <span className="text-right text-xs font-extrabold text-slate-800 truncate">
                <span className="text-slate-400 ml-1">{i + 1}</span>
                {t.name}
              </span>
              <span className="text-center text-xs font-bold text-slate-600">{t.played}</span>
              <span className="text-center text-xs font-bold text-slate-600">{t.wins}</span>
              <span className="text-center text-xs font-bold text-slate-600">{t.draws}</span>
              <span className="text-center text-xs font-bold text-slate-600">{t.losses}</span>
              <span className="text-center text-xs font-bold text-slate-600">{t.gf}</span>
              <span className="text-center text-xs font-bold text-slate-600">{t.ga}</span>
              <span className="text-center">
                <span className="inline-flex min-w-7 h-6 px-1.5 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D] text-xs font-black">
                  {t.points}
                </span>
              </span>
            </div>
          ))}
          {!board?.teams.length && (
            <p className="text-center text-xs font-bold text-slate-400 py-6">لسه مفيش ماتشات مخلصة</p>
          )}
        </div>
        <p className="text-[10px] font-bold text-slate-400 text-center mt-2">
          ف: فوز · ت: تعادل · خ: خسارة · له: أهداف له · عليه: أهداف عليه
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold text-[#15803D] bg-[#F0FDF4] rounded-lg px-2 py-1">
            {PLAYER_FILTERS.find(([k]) => k === sortKey)?.[1]}
          </span>
          <p className="text-sm font-extrabold text-slate-800">
            ترتيب اللاعيبة <span className="text-slate-400 text-xs">{board?.playerCount ?? 0} لاعب</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 mt-3">
          {PLAYER_FILTERS.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setSortKey(key)}
              className={`h-8 px-2.5 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                sortKey === key ? "bg-[#052E16] text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative mt-3">
          <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم اللاعب..."
            className="w-full h-11 rounded-xl bg-slate-50 border border-slate-200 outline-none pr-9 pl-3 text-sm font-bold text-slate-800 text-right"
          />
        </div>

        <div className="mt-3">
          <div className="grid grid-cols-[1.8fr_repeat(3,1fr)] gap-1 text-[10px] font-extrabold text-slate-400 pb-1.5 border-b border-slate-100">
            <span className="text-right">اللاعب</span>
            <span className="text-center">مباريات</span>
            <span className="text-center">أهداف</span>
            <span className="text-center">تقييم</span>
          </div>
          {(showAll ? players : players.slice(0, 7)).map((p, i) => (
            <div
              key={p.id}
              className="grid grid-cols-[1.8fr_repeat(3,1fr)] gap-1 items-center py-2 border-b border-slate-50 last:border-0"
            >
              <span className="text-right min-w-0">
                <span className="block text-xs font-extrabold text-slate-800 truncate">
                  <span className="text-slate-400 ml-1">{i + 1}</span>
                  {p.name}
                </span>
                <span className="block text-[10px] font-bold text-slate-400 truncate">{p.teamName}</span>
              </span>
              <span className="text-center text-xs font-bold text-slate-600">{p.games}</span>
              <span className="text-center text-xs font-bold text-slate-600">{p.goals}</span>
              <span className="text-center">
                <span className="inline-flex min-w-10 h-6 px-1.5 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D] text-xs font-black">
                  {p.rating}
                </span>
              </span>
            </div>
          ))}
          {!players.length && (
            <p className="text-center text-xs font-bold text-slate-400 py-6">مفيش لاعيبة مسجلة في البطولة دي</p>
          )}
        </div>

        {players.length > 7 && !showAll && (
          <button
            onClick={() => setShowAll(true)}
            className="mt-3 w-full h-11 rounded-xl border-2 border-dashed border-slate-200 text-xs font-extrabold text-slate-500 cursor-pointer"
          >
            شوف كل اللاعيبة ({players.length})
          </button>
        )}
      </div>

      <p className="text-[10px] font-bold text-slate-400 text-center">
        الترتيب من الماتشات المخلصة بس · الماتش الليف بيتحسب بعد ما يتنهي
      </p>
    </div>
  );
}

function TopCard({
  tone,
  icon,
  label,
  player,
  stat,
}: {
  tone: "green" | "blue" | "yellow" | "purple";
  icon: React.ReactNode;
  label: string;
  player?: PlayerRow | null;
  stat: (p: PlayerRow) => string;
}) {
  const tones: Record<string, string> = {
    green: "bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]",
    blue: "bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]",
    yellow: "bg-[#FEFCE8] border-[#FEF08A] text-[#A16207]",
    purple: "bg-[#FAF5FF] border-[#E9D5FF] text-[#7E22CE]",
  };
  return (
    <div className={`rounded-3xl border p-3.5 ${tones[tone]}`}>
      <div className="flex items-start justify-between">
        <span className="w-8 h-8 rounded-full bg-white/70 flex items-center justify-center">{icon}</span>
        <span className="text-[11px] font-extrabold text-slate-600">{label}</span>
      </div>
      <p className="text-sm font-black text-slate-800 text-right mt-2 truncate">{player?.name ?? "—"}</p>
      <p className="text-[11px] font-extrabold text-right mt-0.5">{player ? stat(player) : "لسه"}</p>
    </div>
  );
}
