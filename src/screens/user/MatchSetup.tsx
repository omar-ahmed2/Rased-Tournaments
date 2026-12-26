import React, { useEffect, useState } from "react";
import { apiGet, apiPost } from "../../lib/api";
import { Chip } from "../admin/ui";
import type { Team } from "./UserApp";

export default function MatchSetup({
  tournamentId,
  tournamentName,
  pitches,
  myTeam,
  onBack,
}: {
  tournamentId: string;
  tournamentName: string;
  pitches: string[];
  myTeam: Team;
  onBack: () => void;
}) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [pickedTeam, setPickedTeam] = useState<string>("");
  const [newName, setNewName] = useState("");
  const [newPlayers, setNewPlayers] = useState<string[]>(["", "", "", "", ""]);
  const [pitch, setPitch] = useState<string>(pitches[0] ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState<string | null>(null);

  useEffect(() => {
    apiGet<{ teams: Team[] }>(`/api/teams?tournamentId=${tournamentId}`)
      .then((d) => setTeams(d.teams.filter((t) => t.id !== myTeam.id)))
      .catch(() => {});
  }, [tournamentId, myTeam.id]);

  const canStart =
    !!pitch &&
    (mode === "existing"
      ? !!pickedTeam
      : newName.trim().length > 0 && newPlayers.filter((p) => p.trim()).length >= 5);

  const start = async () => {
    if (!canStart || busy) return;
    setBusy(true);
    setError(null);
    try {
      let opponentId = pickedTeam;
      if (mode === "new") {
        const created = await apiPost<{ team: Team }>("/api/teams", {
          tournamentId,
          name: newName.trim(),
          players: newPlayers
            .filter((p) => p.trim())
            .map((p, i) => ({ name: p.trim(), rosterNumber: i + 1 })),
        });
        opponentId = created.team.id;
      }
      const match = await apiPost<{ match: { id: string } }>("/api/matches", {
        tournamentId,
        pitch,
        teamAId: myTeam.id,
        teamBId: opponentId,
      });
      setStarted(match.match.id);
    } catch (e: any) {
      setError("مش قادر أبدأ الماتش دلوقتي. جرب تاني.");
    } finally {
      setBusy(false);
    }
  };

  if (started) {
    return (
      <div className="space-y-4">
        <div className="rounded-[28px] bg-[#052e16] p-5 text-white">
          <Chip tone="green">ليف</Chip>
          <p className="text-[11px] font-bold text-white/70 mt-3">
            {tournamentName} · {pitch}
          </p>
          <h1 className="text-2xl font-extrabold mt-1">
            {myTeam.name} × {mode === "new" ? newName : teams.find((t) => t.id === pickedTeam)?.name}
          </h1>
        </div>
        <div className="bg-white rounded-3xl border border-slate-100 p-5 text-center">
          <p className="text-sm font-extrabold text-slate-800">الماتش بدأ</p>
          <p className="text-[11px] font-bold text-slate-500 mt-2 leading-relaxed">
            شاشة الرصد بالميك بتتفتح هنا في الخطوة الجاية من نفس المرحلة.
          </p>
          <button
            onClick={onBack}
            className="mt-4 w-full h-12 rounded-xl bg-slate-100 text-slate-700 text-sm font-extrabold cursor-pointer"
          >
            رجوع للبطولة
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative rounded-[28px] overflow-hidden">
        <div className="absolute inset-0 bg-[#052e16]" />
        <div className="relative p-5">
          <div className="flex items-center justify-between">
            <button onClick={onBack} className="w-9 h-9 rounded-xl bg-white/15 text-white font-extrabold cursor-pointer">
              ›
            </button>
            <span className="text-[11px] font-extrabold text-white/80">{tournamentName} · ماتش جديد</span>
          </div>
          <h1 className="text-[26px] font-extrabold text-white text-right mt-4">جهّز الماتش</h1>
          <p className="text-white/70 text-xs font-bold text-right mt-1">فريقك + الفريق التاني + الأرقام. وبعدها ابدأ</p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border-2 border-[#BBF7D0] p-4">
        <div className="flex items-center justify-between">
          <Chip tone="green">جاهز</Chip>
          <p className="text-sm font-extrabold text-slate-800">١ · فريقك</p>
        </div>
        <p className="text-base font-extrabold text-slate-900 text-right mt-2">{myTeam.name}</p>
        <div className="flex flex-wrap gap-1.5 justify-end mt-2">
          {myTeam.players.map((p) => (
            <span key={p.id} className="text-[11px] font-bold text-slate-700 bg-slate-100 rounded-lg px-2 py-1">
              {p.rosterNumber} {p.name}
            </span>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-slate-400">اختار أو اعمل واحد</span>
          <p className="text-sm font-extrabold text-slate-800">٢ · الفريق التاني</p>
        </div>

        <div className="flex gap-2 mb-3">
          <button
            onClick={() => setMode("existing")}
            className={`flex-1 h-11 rounded-xl text-sm font-extrabold cursor-pointer border-2 ${
              mode === "existing" ? "border-[#16A34A] text-[#15803D] bg-[#F0FDF4]" : "border-slate-200 text-slate-500"
            }`}
          >
            فريق موجود في البطولة
          </button>
          <button
            onClick={() => setMode("new")}
            className={`flex-1 h-11 rounded-xl text-sm font-extrabold cursor-pointer border-2 ${
              mode === "new" ? "border-[#16A34A] text-[#15803D] bg-[#F0FDF4]" : "border-slate-200 text-slate-500"
            }`}
          >
            فريق جديد
          </button>
        </div>

        {mode === "existing" ? (
          <div className="space-y-2">
            {teams.length === 0 && (
              <p className="text-center text-[11px] font-bold text-slate-400 py-2">مفيش فرق تانية في البطولة لسه</p>
            )}
            {teams.map((t) => {
              const on = pickedTeam === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setPickedTeam(t.id)}
                  className={`w-full flex items-center justify-between rounded-2xl border px-4 py-3 cursor-pointer ${
                    on ? "border-[#16A34A] bg-[#F0FDF4]" : "border-slate-200 bg-white"
                  }`}
                >
                  <span className="text-[11px] font-bold text-slate-400">{t.players.length} لاعيبة</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-800">{t.name}</span>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-extrabold ${
                        on ? "bg-[#16A34A]" : "bg-slate-200"
                      }`}
                    >
                      {on ? "✓" : ""}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="اسم الفريق التاني"
              className="w-full h-12 rounded-2xl bg-[#F1F3F7] outline-none px-4 text-sm font-bold text-right"
            />
            {newPlayers.map((p, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 font-extrabold flex items-center justify-center text-xs">
                  {i + 1}
                </span>
                <input
                  value={p}
                  onChange={(e) => {
                    const next = [...newPlayers];
                    next[i] = e.target.value;
                    setNewPlayers(next);
                  }}
                  placeholder={`لاعب ${i + 1}`}
                  className="flex-1 h-11 rounded-xl bg-[#F1F3F7] outline-none px-3 text-sm font-bold text-right"
                />
              </div>
            ))}
            {newPlayers.length < 7 && (
              <button
                onClick={() => setNewPlayers([...newPlayers, ""])}
                className="w-full h-11 rounded-xl border-2 border-dashed border-slate-200 text-[11px] font-extrabold text-slate-500 cursor-pointer"
              >
                + ضيف لاعب
              </button>
            )}
          </div>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-slate-400">{pitches.length} ملاعب في البطولة</span>
          <p className="text-sm font-extrabold text-slate-800">٣ · الملعب</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pitches.map((p) => (
            <button
              key={p}
              onClick={() => setPitch(p)}
              className={`h-11 px-4 rounded-xl text-sm font-extrabold cursor-pointer border-2 ${
                pitch === p ? "border-[#16A34A] bg-[#F0FDF4] text-[#15803D]" : "border-slate-200 text-slate-500"
              }`}
            >
              {p}
            </button>
          ))}
          {pitches.length === 0 && (
            <p className="text-[11px] font-bold text-slate-400">البطولة ملهاش ملاعب متسجلة. اطلب من عمر يضيفها.</p>
          )}
        </div>
      </div>

      {error && <p className="text-sm font-bold text-red-600 text-center">{error}</p>}

      <button
        onClick={start}
        disabled={!canStart || busy}
        className={`w-full h-14 rounded-2xl text-base font-extrabold ${
          canStart ? "bg-[#16A34A] text-white cursor-pointer" : "bg-slate-200 text-slate-400"
        }`}
      >
        ابدأ الماتش
      </button>
      <p className="text-center text-[11px] font-bold text-slate-400">
        بعد البداية هتسجل بالأرقام زي ما انت متعود، والنتيجة بتتحسب لوحدها
      </p>
    </div>
  );
}
