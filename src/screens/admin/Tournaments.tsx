import React, { useEffect, useState } from "react";
import { apiGet, apiPost, apiPatch } from "../../lib/api";
import { Hero, Chip, Sheet, inputCls, primaryBtnCls } from "./ui";

type T = {
  id: string;
  name: string;
  status: "draft" | "active" | "ended";
  pitches: string[];
  created_at: string;
  teams_count: number;
  matches_count: number;
  members_count: number;
  members: { id: string; name: string }[];
};

type U = { id: string; full_name: string; username: string | null; email: string };

const statusLabel = { active: "شغالة", draft: "مسودة", ended: "خلصت" } as const;

export default function Tournaments() {
  const [list, setList] = useState<T[]>([]);
  const [users, setUsers] = useState<U[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [pitches, setPitches] = useState("");
  const [busy, setBusy] = useState(false);
  const [addingTo, setAddingTo] = useState<T | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  const load = async () => {
    const [t, u] = await Promise.all([
      apiGet<{ tournaments: T[] }>("/api/tournaments"),
      apiGet<{ users: U[] }>("/api/users"),
    ]);
    setList(t.tournaments);
    setUsers(u.users);
  };

  useEffect(() => {
    load().catch(() => {}).finally(() => setLoading(false));
  }, []);

  const create = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await apiPost("/api/tournaments", {
        name: name.trim(),
        pitches: pitches.split(",").map((p) => p.trim()).filter(Boolean),
      });
      setName("");
      setPitches("");
      setCreating(false);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const addMembers = async () => {
    if (!addingTo || picked.length === 0) return;
    setBusy(true);
    try {
      await apiPatch("/api/tournaments", { id: addingTo.id, addMemberIds: picked });
      setAddingTo(null);
      setPicked([]);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const totals = list.reduce(
    (acc, t) => ({
      users: acc.users + t.members_count,
      matches: acc.matches + t.matches_count,
    }),
    { users: 0, matches: 0 }
  );

  return (
    <div className="space-y-4">
      <Hero
        pill={`${list.length} بطولات`}
        title="البطولات"
        subtitle="انت اللي بتعملها، وانت اللي بتضيف فيها الناس"
        tiles={[
          { value: list.length, label: "بطولات" },
          { value: totals.users, label: "مستخدمين" },
          { value: totals.matches, label: "ماتشات" },
        ]}
      />

      <button onClick={() => setCreating(true)} className={primaryBtnCls}>
        + بطولة جديدة
      </button>

      <p className="text-sm font-extrabold text-slate-700 text-right">البطولات اللي عندك</p>

      {loading && <p className="text-center text-sm font-bold text-slate-400 py-4">بجيب البطولات…</p>}

      {!loading && list.length === 0 && (
        <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-6 text-center">
          <p className="text-sm font-bold text-slate-500">مفيش بطولات لسه. اعمل أول بطولة من الزرار فوق.</p>
        </div>
      )}

      {list.map((t) => (
        <div
          key={t.id}
          className={`bg-white rounded-3xl p-4 ${
            t.status === "active" ? "border-2 border-[#BBF7D0]" : "border border-slate-100"
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="text-right">
              <p className="text-lg font-extrabold text-slate-900">{t.name}</p>
              <p className="text-[11px] font-bold text-slate-400 mt-0.5">
                {new Date(t.created_at).toLocaleDateString("ar-EG")} · {t.pitches.length || 0} ملاعب
              </p>
            </div>
            <Chip tone={t.status === "active" ? "green" : "grey"}>{statusLabel[t.status]}</Chip>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-3">
            {[
              { v: t.teams_count, l: "فرق" },
              { v: t.matches_count, l: "ماتشات" },
              { v: t.members_count, l: "مستخدمين" },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl bg-slate-50 py-2.5 text-center">
                <p className="text-lg font-extrabold text-slate-900">{s.v}</p>
                <p className="text-[11px] font-bold text-slate-500">{s.l}</p>
              </div>
            ))}
          </div>

          <div className="border-t border-dashed border-slate-200 my-3" />

          <div className="flex flex-wrap items-center gap-1.5 justify-end">
            <span className="text-[11px] font-bold text-slate-400 ml-1">جواها:</span>
            {t.members.length === 0 && <span className="text-[11px] font-bold text-slate-400">مفيش حد لسه</span>}
            {t.members.slice(0, 4).map((m) => (
              <span key={m.id} className="text-[11px] font-bold text-slate-700 bg-slate-100 rounded-lg px-2 py-1">
                {m.name}
              </span>
            ))}
            {t.members.length > 4 && (
              <span className="text-[11px] font-bold text-slate-500">+{t.members.length - 4}</span>
            )}
          </div>

          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={() => {
                setAddingTo(t);
                setPicked([]);
              }}
              className="flex-1 h-11 rounded-xl border-2 border-[#BBF7D0] text-[#15803D] text-sm font-extrabold cursor-pointer"
            >
              + ضيف مستخدم
            </button>
            <button className="flex-1 h-11 rounded-xl bg-slate-100 text-slate-700 text-sm font-extrabold cursor-pointer">
              افتح البطولة
            </button>
          </div>
        </div>
      ))}

      <Sheet open={creating} title="بطولة جديدة" onClose={() => setCreating(false)}>
        <label className="block text-sm font-bold text-slate-700 mb-1.5">اسم البطولة</label>
        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="بطولة رمضان" />
        <label className="block text-sm font-bold text-slate-700 mb-1.5 mt-4">الملاعب (بينهم فاصلة)</label>
        <input
          className={inputCls}
          value={pitches}
          onChange={(e) => setPitches(e.target.value)}
          placeholder="ملعب ١, ملعب ٢"
        />
        <button onClick={create} disabled={busy || !name.trim()} className={`${primaryBtnCls} mt-5`}>
          اعمل البطولة
        </button>
      </Sheet>

      <Sheet open={!!addingTo} title={`ضيف مستخدم · ${addingTo?.name ?? ""}`} onClose={() => setAddingTo(null)}>
        <div className="space-y-2">
          {users
            .filter((u) => !addingTo?.members.some((m) => m.id === u.id))
            .map((u) => {
              const on = picked.includes(u.id);
              return (
                <button
                  key={u.id}
                  onClick={() => setPicked((p) => (on ? p.filter((x) => x !== u.id) : [...p, u.id]))}
                  className={`w-full flex items-center justify-between rounded-2xl border px-4 py-3 cursor-pointer ${
                    on ? "border-[#16A34A] bg-[#F0FDF4]" : "border-slate-200 bg-white"
                  }`}
                >
                  <span className="text-sm font-extrabold text-slate-800">{u.full_name}</span>
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center text-white text-xs font-extrabold ${
                      on ? "bg-[#16A34A]" : "bg-slate-200"
                    }`}
                  >
                    {on ? "✓" : ""}
                  </span>
                </button>
              );
            })}
        </div>
        <button onClick={addMembers} disabled={busy || picked.length === 0} className={`${primaryBtnCls} mt-4`}>
          ضيف {picked.length || ""} للبطولة
        </button>
      </Sheet>
    </div>
  );
}
