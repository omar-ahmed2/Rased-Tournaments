import React, { useEffect, useState } from "react";
import { apiGet } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { Hero, Chip } from "../admin/ui";

type T = {
  id: string;
  name: string;
  status: string;
  created_at: string;
  teams_count: number;
  matches_count: number;
  members_count: number;
};

type MyTeam = { id: string; name: string; tournament_id: string; owner_id: string; players: any[] };
type M = { id: string; status: string };

export default function Tournaments({
  onOpen,
  onStartMatch,
  onMakeTeam,
}: {
  onOpen: (id: string) => void;
  onStartMatch: (id: string) => void;
  onMakeTeam: (id: string) => void;
}) {
  const { user } = useAuth();
  const [list, setList] = useState<T[]>([]);
  const [teams, setTeams] = useState<MyTeam[]>([]);
  const [matches, setMatches] = useState<M[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const t = await apiGet<{ tournaments: T[] }>("/api/tournaments");
        setList(t.tournaments);
        const all: MyTeam[] = [];
        for (const tour of t.tournaments) {
          const r = await apiGet<{ teams: MyTeam[] }>(`/api/teams?tournamentId=${tour.id}`);
          all.push(...r.teams.filter((x) => x.owner_id === user?.id));
        }
        setTeams(all);
        const m = await apiGet<{ matches: M[] }>("/api/matches");
        setMatches(m.matches);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, [user?.id]);

  const myTeamFor = (id: string) => teams.find((t) => t.tournament_id === id);
  const liveCount = matches.filter((m) => m.status === "live").length;
  const doneCount = matches.filter((m) => m.status === "finished").length;

  return (
    <div className="space-y-4">
      <Hero
        pill={`أهلا ${user?.fullName?.split(" ")[0] ?? ""}`}
        title="بطولاتك"
        subtitle="دي البطولات اللي عمر ضافك فيها"
        tiles={[
          { value: list.length, label: "بطولات" },
          { value: teams.length, label: "فرق" },
          { value: matches.length, label: "ماتشات" },
        ]}
      />

      <p className="text-sm font-extrabold text-slate-700 text-right">البطولات اللي انت فيها</p>

      {loading && <p className="text-center text-sm font-bold text-slate-400 py-4">بجيب بطولاتك…</p>}

      {!loading && list.length === 0 && (
        <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-6 text-center">
          <p className="text-sm font-bold text-slate-500">لسه مش في أي بطولة. عمر هو اللي بيضيفك.</p>
        </div>
      )}

      <div className="space-y-4 md:space-y-0 md:grid md:grid-cols-2 md:gap-4 md:items-start">
      {list.map((t) => {
        const team = myTeamFor(t.id);
        return (
          <div key={t.id} className="bg-white rounded-3xl border-2 border-[#BBF7D0] p-4">
            <div className="flex items-start justify-between">
              <div className="text-right">
                <p className="text-lg font-extrabold text-slate-900">{t.name}</p>
                <p className="text-[11px] font-bold text-slate-400 mt-0.5">
                  بدأت {new Date(t.created_at).toLocaleDateString("ar-EG")}
                </p>
              </div>
              <Chip tone="green">{t.status === "active" ? "شغالة" : "خلصت"}</Chip>
            </div>

            {team ? (
              <div className="mt-3 rounded-2xl bg-[#F0FDF4] border border-[#DCFCE7] p-3 flex items-center justify-between">
                <Chip tone="green">فريقك</Chip>
                <div className="text-right">
                  <p className="text-base font-extrabold text-slate-900">{team.name}</p>
                  <p className="text-[11px] font-bold text-slate-400">
                    {team.players.length} لاعيبة · أرقام ١ لـ {team.players.length}
                  </p>
                </div>
              </div>
            ) : (
              <button
                onClick={() => onMakeTeam(t.id)}
                className="mt-3 w-full rounded-2xl border-2 border-dashed border-slate-200 p-4 text-center cursor-pointer"
              >
                <p className="text-sm font-extrabold text-slate-700">لسه معماتش فريق هنا</p>
                <p className="text-[11px] font-bold text-slate-400 mt-1">ابدأ بفريق من ٥ لـ ٧ لاعيبة</p>
              </button>
            )}

            <div className="grid grid-cols-3 gap-2 mt-3">
              {[
                { v: t.matches_count, l: "ماتشات" },
                { v: liveCount, l: "شغال دلوقتي" },
                { v: doneCount, l: "خلصوا" },
              ].map((s) => (
                <div key={s.l} className="rounded-2xl bg-slate-50 py-2.5 text-center">
                  <p className="text-lg font-extrabold text-slate-900">{s.v}</p>
                  <p className="text-[11px] font-bold text-slate-500">{s.l}</p>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 mt-3">
              <button
                onClick={() => onOpen(t.id)}
                className="flex-1 h-12 rounded-xl bg-slate-100 text-slate-700 text-sm font-extrabold cursor-pointer"
              >
                افتح البطولة
              </button>
              <button
                onClick={() => (team ? onStartMatch(t.id) : onMakeTeam(t.id))}
                className="flex-1 h-12 rounded-xl bg-[#16A34A] text-white text-sm font-extrabold cursor-pointer"
              >
                {team ? "ابدأ ماتش" : "اعمل فريق"}
              </button>
            </div>
          </div>
        );
      })}
      </div>
    </div>
  );
}
