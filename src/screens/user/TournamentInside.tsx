import React, { useEffect, useState } from "react";
import { apiGet } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { Chip } from "../admin/ui";
import type { Team } from "./UserApp";

type T = { id: string; name: string; status: string; pitches: string[]; created_at: string; teams_count: number };
type M = { id: string; tournament_id: string; status: string; team_a: string; team_b: string; score_a: number; score_b: number; clock_seconds: number; pitch: string };

export default function TournamentInside({
  tournamentId,
  onBack,
  onMakeTeam,
  onStartMatch,
}: {
  tournamentId: string;
  onBack: () => void;
  onMakeTeam: (team: Team | null) => void;
  onStartMatch: (p: { tournamentId: string; tournamentName: string; pitches: string[]; myTeam: Team }) => void;
}) {
  const { user } = useAuth();
  const [tour, setTour] = useState<T | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [matches, setMatches] = useState<M[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const t = await apiGet<{ tournaments: T[] }>("/api/tournaments");
        setTour(t.tournaments.find((x) => x.id === tournamentId) ?? null);
        const tm = await apiGet<{ teams: Team[] }>(`/api/teams?tournamentId=${tournamentId}`);
        setTeams(tm.teams);
        const m = await apiGet<{ matches: M[] }>("/api/matches");
        setMatches(m.matches.filter((x) => x.tournament_id === tournamentId));
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, [tournamentId]);

  const myTeam = teams.find((t) => t.owner_id === user?.id) ?? null;
  const myMatches = matches.filter((m) => m.team_a === myTeam?.name || m.team_b === myTeam?.name);

  return (
    <div className="space-y-4">
      <div className="relative rounded-[28px] overflow-hidden">
        <div className="absolute inset-0 bg-[#052e16]" />
        <div className="relative p-5">
          <div className="flex items-center justify-between">
            <button onClick={onBack} className="w-9 h-9 rounded-xl bg-white/15 text-white font-extrabold cursor-pointer">
              ›
            </button>
            <Chip tone="green">{tour?.status === "active" ? "شغالة" : "خلصت"}</Chip>
          </div>
          <h1 className="text-[26px] font-extrabold text-white text-right mt-4">{tour?.name ?? ""}</h1>
          <p className="text-white/70 text-xs font-bold text-right mt-1">
            بدأت {tour ? new Date(tour.created_at).toLocaleDateString("ar-EG") : ""} · {tour?.pitches.length ?? 0} ملاعب ·{" "}
            {tour?.teams_count ?? 0} فرق
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 px-4 py-3 flex items-center justify-between text-[11px] font-extrabold">
        <span className="text-[#16A34A]">البطولة ✓</span>
        <span className="text-slate-300">—</span>
        <span className={myTeam ? "text-[#16A34A]" : "text-slate-500"}>فريقك {myTeam ? "✓" : "٢"}</span>
        <span className="text-slate-300">—</span>
        <span className="text-slate-400">الماتش ٣</span>
      </div>

      <p className="text-sm font-extrabold text-slate-700 text-right">فريقك في البطولة</p>

      {!loading && !myTeam && (
        <div className="bg-white rounded-3xl border border-slate-100 p-4">
          <div className="rounded-2xl border-2 border-dashed border-slate-200 p-5 text-center">
            <p className="text-sm font-extrabold text-slate-700">لسه معماتش فريق</p>
            <p className="text-[11px] font-bold text-slate-400 mt-1 leading-relaxed">
              اعمل فريقك الأول (٥ لـ ٧ لاعيبة بأرقامهم)، وبعدها هتقدر تبدأ ماتش وتختار الفريق التاني.
            </p>
          </div>
          <button
            onClick={() => onMakeTeam(null)}
            className="mt-3 w-full h-12 rounded-xl bg-[#16A34A] text-white text-sm font-extrabold cursor-pointer"
          >
            اعمل فريقك
          </button>
        </div>
      )}

      {myTeam && (
        <button
          onClick={() => onMakeTeam(myTeam)}
          className="w-full bg-white rounded-3xl border-2 border-[#BBF7D0] p-4 text-right cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <Chip tone="green">فريقك</Chip>
            <div className="text-right">
              <p className="text-base font-extrabold text-slate-900">{myTeam.name}</p>
              <p className="text-[11px] font-bold text-slate-400">
                {myTeam.players.length} لاعيبة · أرقام ١ لـ {myTeam.players.length}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 justify-end mt-3">
            {myTeam.players.map((p) => (
              <span key={p.id} className="text-[11px] font-bold text-slate-700 bg-slate-100 rounded-lg px-2 py-1">
                {p.rosterNumber} {p.name}
              </span>
            ))}
          </div>
        </button>
      )}

      <p className="text-sm font-extrabold text-slate-700 text-right">ماتشاتك في البطولة</p>

      <div className="bg-white rounded-3xl border border-slate-100 p-4 space-y-2">
        {myMatches.length === 0 && (
          <p className="text-center text-[11px] font-bold text-slate-400 py-2">مفيش ماتشات لسه</p>
        )}
        {myMatches.map((m) => (
          <div key={m.id} className="rounded-2xl bg-slate-50 p-3 flex items-center justify-between">
            <Chip tone={m.status === "live" ? "green" : "grey"}>
              {m.status === "live" ? `${m.score_a} - ${m.score_b}` : "خلص"}
            </Chip>
            <div className="text-right">
              <p className="text-sm font-extrabold text-slate-800">
                {m.team_a} × {m.team_b}
              </p>
              <p className="text-[11px] font-bold text-slate-400">
                {m.status === "live" ? `ليف · ${Math.floor(m.clock_seconds / 60)} دقيقة` : "خلص · ٤٠ دقيقة"}
              </p>
            </div>
          </div>
        ))}

        <div className={`rounded-2xl p-3 flex items-center justify-between ${myTeam ? "bg-slate-50" : "bg-slate-50 opacity-60"}`}>
          <Chip tone="grey">{myTeam ? "جاهز" : "مقفول"}</Chip>
          <div className="text-right">
            <p className="text-sm font-extrabold text-slate-800">ماتش جديد</p>
            <p className="text-[11px] font-bold text-slate-400">
              {myTeam ? "اختار الفريق التاني والملعب" : "هيتفتح بعد ما تعمل فريقك"}
            </p>
          </div>
        </div>

        <button
          disabled={!myTeam}
          onClick={() =>
            myTeam &&
            tour &&
            onStartMatch({
              tournamentId: tour.id,
              tournamentName: tour.name,
              pitches: tour.pitches,
              myTeam,
            })
          }
          className={`w-full h-12 rounded-xl text-sm font-extrabold ${
            myTeam ? "bg-[#16A34A] text-white cursor-pointer" : "bg-slate-200 text-slate-400"
          }`}
        >
          ابدأ ماتش
        </button>
        {!myTeam && (
          <p className="text-center text-[11px] font-bold text-slate-400">الزرار بيفتح أول ما فريقك يبقى جاهز</p>
        )}
      </div>
    </div>
  );
}
