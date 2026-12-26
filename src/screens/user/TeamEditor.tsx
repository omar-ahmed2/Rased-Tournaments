import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { apiPost, apiPatch } from "../../lib/api";
import type { Team } from "./UserApp";

export default function TeamEditor({
  tournamentId,
  team,
  onBack,
  onSaved,
}: {
  tournamentId: string;
  team: Team | null;
  onBack: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(team?.name ?? "");
  const [players, setPlayers] = useState<{ name: string }[]>(
    team ? team.players.map((p) => ({ name: p.name })) : Array.from({ length: 5 }, () => ({ name: "" }))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filled = players.filter((p) => p.name.trim()).length;
  const ok = name.trim().length > 0 && filled >= 5 && players.length <= 7;

  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        name: name.trim(),
        players: players
          .filter((p) => p.name.trim())
          .map((p, i) => ({ name: p.name.trim(), rosterNumber: i + 1 })),
      };
      if (team) await apiPatch("/api/teams", { id: team.id, ...payload });
      else await apiPost("/api/teams", { tournamentId, ...payload });
      onSaved();
    } catch (e: any) {
      setError(e?.code === "players_5_to_7" ? "الفريق لازم ٥ لاعيبة على الأقل." : "مش قادر أحفظ الفريق دلوقتي.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 lg:max-w-[760px] lg:mx-auto">
      <div className="relative rounded-[28px] overflow-hidden">
        <div className="absolute inset-0 bg-[#052e16]" />
        <div className="relative p-5">
          <div className="flex items-center justify-between">
            <button onClick={onBack} className="w-9 h-9 rounded-xl bg-white/15 text-white font-extrabold cursor-pointer">
              ›
            </button>
            <span className="text-[11px] font-extrabold text-white bg-white/15 rounded-lg px-2.5 py-1">
              {players.length} لاعيبة
            </span>
          </div>
          <h1 className="text-[26px] font-extrabold text-white text-right mt-4">{name || "فريقك"}</h1>
          <p className="text-white/70 text-xs font-bold text-right mt-1">الأرقام دي اللي هتسجل بيها في الماتش</p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 p-4">
        <label className="block text-sm font-bold text-slate-700 mb-1.5 text-right">اسم الفريق</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full h-12 rounded-2xl bg-white border-2 border-[#16A34A] outline-none px-4 text-sm font-extrabold text-slate-900 text-right"
          placeholder="اسم فريقك"
        />
        <p className="text-[11px] font-bold text-slate-400 text-right mt-1.5">ده الاسم اللي هيظهر لكل الناس في البطولة</p>

        <p className="text-sm font-extrabold text-slate-700 text-right mt-4 mb-2">اللاعيبة وأرقامهم</p>

        <div className="space-y-2">
          {players.map((p, i) => (
            <div key={i} className="flex items-center gap-2 bg-slate-50 rounded-2xl p-2">
              <span className="w-9 h-9 rounded-xl bg-[#16A34A] text-white font-extrabold flex items-center justify-center shrink-0">
                {i + 1}
              </span>
              <input
                value={p.name}
                onChange={(e) => {
                  const next = [...players];
                  next[i] = { name: e.target.value };
                  setPlayers(next);
                }}
                className="flex-1 min-w-0 h-10 rounded-xl bg-white border border-slate-200 outline-none px-3 text-sm font-bold text-slate-800 text-right"
                placeholder="اسم اللاعب"
              />
              <button
                onClick={() => setPlayers(players.filter((_, idx) => idx !== i))}
                className="w-9 h-9 rounded-xl bg-red-50 text-red-500 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="امسح اللاعب"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>

        {players.length < 7 && (
          <button
            onClick={() => setPlayers([...players, { name: "" }])}
            className="mt-2 w-full h-12 rounded-2xl border-2 border-dashed border-slate-200 text-sm font-extrabold text-slate-500 cursor-pointer"
          >
            + ضيف لاعب برقمه
          </button>
        )}

        <div className="mt-3 rounded-2xl bg-[#F0FDF4] border border-[#DCFCE7] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-[#15803D] bg-white rounded-lg px-2 py-1">{filled} من ٧ لاعيبة</span>
            <p className="text-[11px] font-bold text-slate-600">لازم ٥ لاعيبة على الأقل، وأقصى حاجة ٧</p>
          </div>
          <div className="h-1.5 rounded-full bg-[#DCFCE7] mt-2 overflow-hidden">
            <div className="h-full bg-[#16A34A]" style={{ width: `${Math.min(100, (filled / 7) * 100)}%` }} />
          </div>
        </div>

        {error && <p className="mt-3 text-sm font-bold text-red-600 text-right">{error}</p>}

        <div className="flex items-center gap-2 mt-4">
          <button
            onClick={onBack}
            className="flex-1 h-12 rounded-xl bg-white border border-slate-200 text-slate-600 text-sm font-extrabold cursor-pointer"
          >
            إلغاء
          </button>
          <button
            onClick={save}
            disabled={!ok || busy}
            className={`flex-[2] h-12 rounded-xl text-sm font-extrabold ${
              ok ? "bg-[#16A34A] text-white cursor-pointer" : "bg-slate-200 text-slate-400"
            }`}
          >
            احفظ الفريق
          </button>
        </div>
        <p className="text-center text-[11px] font-bold text-slate-400 mt-3">
          بعد ما تحفظ، هتقدر تعمل ماتش وتختار الفريق التاني
        </p>
      </div>
    </div>
  );
}
