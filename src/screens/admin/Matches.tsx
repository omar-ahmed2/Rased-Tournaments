import React, { useEffect, useMemo, useState } from "react";
import { apiGet } from "../../lib/api";
import { Hero, Chip } from "./ui";

type M = {
  id: string;
  status: "live" | "finished";
  score_a: number;
  score_b: number;
  clock_seconds: number;
  tournament: string;
  team_a: string;
  team_b: string;
  responsible: string;
};

function clock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Matches() {
  const [matches, setMatches] = useState<M[]>([]);
  const [tab, setTab] = useState<"live" | "done">("live");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    apiGet<{ matches: M[] }>("/api/matches")
      .then((d) => alive && setMatches(d.matches))
      .catch(() => alive && setError("مش قادر أجيب الماتشات دلوقتي."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const live = matches.filter((m) => m.status === "live");
  const done = matches.filter((m) => m.status === "finished");
  const shown = tab === "live" ? live : done;
  const users = useMemo(() => new Set(matches.map((m) => m.responsible)).size, [matches]);

  return (
    <div className="space-y-4">
      <Hero
        pill={`${live.length} ${live.length === 1 ? "ماتش شغال" : "ماتشات شغالة"} دلوقتي`}
        title="الماتشات"
        subtitle="كل ماتش اتعمل على راصد، شغال ولا خلص"
        tiles={[
          { value: live.length, label: "شغال" },
          { value: done.length, label: "خلص" },
          { value: users, label: "مستخدمين" },
        ]}
      />

      <div className="bg-white rounded-2xl border border-slate-100 p-1.5 flex gap-1.5">
        <button
          onClick={() => setTab("live")}
          className={`flex-1 h-11 rounded-xl text-sm font-extrabold cursor-pointer ${
            tab === "live" ? "bg-[#16A34A] text-white" : "text-slate-500"
          }`}
        >
          شغال · {live.length}
        </button>
        <button
          onClick={() => setTab("done")}
          className={`flex-1 h-11 rounded-xl text-sm font-extrabold cursor-pointer ${
            tab === "done" ? "bg-[#16A34A] text-white" : "text-slate-500"
          }`}
        >
          خلص · {done.length}
        </button>
      </div>

      {loading && <p className="text-center text-sm font-bold text-slate-400 py-6">بجيب الماتشات…</p>}
      {error && <p className="text-center text-sm font-bold text-red-600 py-4">{error}</p>}

      {!loading && !error && shown.length === 0 && (
        <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-6 text-center">
          <p className="text-sm font-bold text-slate-500">
            {tab === "live" ? "مفيش ماتش شغال دلوقتي." : "مفيش ماتشات خلصت لسه."}
          </p>
        </div>
      )}

      <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start">
      {shown.map((m) => (
        <div
          key={m.id}
          className={`bg-white rounded-3xl p-4 ${
            m.status === "live" ? "border-2 border-[#BBF7D0]" : "border border-slate-100"
          }`}
        >
          <div className="flex items-center justify-between">
            {m.status === "live" ? (
              <Chip tone="green">
                <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" /> ليف · {clock(m.clock_seconds)}
              </Chip>
            ) : (
              <Chip tone="grey">خلص · {Math.max(1, Math.round(m.clock_seconds / 60))} دقيقة</Chip>
            )}
            <p className="text-[11px] font-bold text-slate-400">
              {m.tournament}
            </p>
          </div>

          <div className="flex items-center justify-between mt-4">
            <div className="text-right flex-1">
              <p className="text-base font-extrabold text-slate-900">{m.team_a}</p>
              <p className="text-[11px] font-bold text-slate-400">فريق أ</p>
            </div>
            <p className="text-2xl font-extrabold text-slate-900 px-3">
              {m.score_a} - {m.score_b}
            </p>
            <div className="text-right flex-1">
              <p className="text-base font-extrabold text-slate-900">{m.team_b}</p>
              <p className="text-[11px] font-bold text-slate-400">فريق ب</p>
            </div>
          </div>

          <div className="border-t border-dashed border-slate-200 my-3" />

          <div className="flex items-center justify-between">
            <button
              className={`h-10 px-5 rounded-xl text-sm font-extrabold cursor-pointer ${
                m.status === "live" ? "bg-[#16A34A] text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              {m.status === "live" ? "افتح" : "التقرير"}
            </button>
            <div className="flex items-center gap-2">
              <div className="text-right">
                <p className="text-[10px] font-bold text-slate-400">اتعمل بواسطة</p>
                <p className="text-sm font-extrabold text-slate-800">{m.responsible}</p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-[#DCFCE7] text-[#15803D] font-extrabold flex items-center justify-center">
                {m.responsible.trim().charAt(0)}
              </span>
            </div>
          </div>
        </div>
      ))}
      </div>
    </div>
  );
}
