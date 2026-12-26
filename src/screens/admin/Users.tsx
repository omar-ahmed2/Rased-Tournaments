import React, { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { apiGet, apiPost, apiPatch } from "../../lib/api";
import { Hero, Chip, Sheet, inputCls, primaryBtnCls } from "./ui";

type U = {
  id: string;
  email: string;
  username: string | null;
  full_name: string;
  role: "admin" | "user";
  disabled: boolean;
  matches_count: number;
  tournaments: { id: string; name: string }[];
};

type T = { id: string; name: string; status: string; matches_count: number };

export default function Users() {
  const [users, setUsers] = useState<U[]>([]);
  const [tournaments, setTournaments] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [form, setForm] = useState({ fullName: "", username: "", password: "", tournamentIds: [] as string[] });
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const [u, t] = await Promise.all([
      apiGet<{ users: U[] }>("/api/users"),
      apiGet<{ tournaments: T[] }>("/api/tournaments"),
    ]);
    setUsers(u.users);
    setTournaments(t.tournaments);
  };

  useEffect(() => {
    load().catch(() => {}).finally(() => setLoading(false));
  }, []);

  const create = async () => {
    if (busy) return;
    setError(null);
    if (!form.fullName.trim() || !form.username.trim() || form.password.length < 6) {
      setError("الاسم واسم المستخدم وكلمة سر ٦ حروف على الأقل.");
      return;
    }
    setBusy(true);
    try {
      await apiPost("/api/users", {
        email: `${form.username.trim().toLowerCase()}@rased.local`,
        username: form.username.trim(),
        fullName: form.fullName.trim(),
        password: form.password,
        tournamentIds: form.tournamentIds,
      });
      setForm({ fullName: "", username: "", password: "", tournamentIds: [] });
      setCreating(false);
      await load();
    } catch (e: any) {
      setError(e?.code === "duplicate" ? "اسم المستخدم مستعمل قبل كده." : "مش قادر أعمل الحساب دلوقتي.");
    } finally {
      setBusy(false);
    }
  };

  const toggleDisabled = async (u: U) => {
    await apiPatch("/api/users", { id: u.id, disabled: !u.disabled });
    await load();
  };

  return (
    <div className="space-y-4">
      <Hero
        pill={`${users.length} مستخدمين`}
        title="المستخدمين"
        subtitle="انت اللي بتعمل الحساب، وانت اللي بتحدد يدخل أنهي بطولة"
        tiles={[
          { value: users.length, label: "مستخدمين" },
          { value: tournaments.length, label: "بطولات" },
          { value: users.reduce((a, u) => a + u.matches_count, 0), label: "ماتشات" },
        ]}
      />

      <button onClick={() => setCreating(true)} className={primaryBtnCls}>
        + حساب جديد
      </button>

      {loading && <p className="text-center text-sm font-bold text-slate-400 py-4">بجيب المستخدمين…</p>}

      <p className="text-sm font-extrabold text-slate-700 text-right">كل المستخدمين</p>

      <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start">
      {users.map((u) => (
        <div key={u.id} className="bg-white rounded-3xl border border-slate-100 p-4">
          <div className="flex items-start justify-between">
            <div className="text-right">
              <p className="text-base font-extrabold text-slate-900">{u.full_name}</p>
              <p className="text-[11px] font-bold text-slate-400" dir="ltr">
                @{u.username || u.email.split("@")[0]}
              </p>
            </div>
            <span className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#15803D] font-extrabold flex items-center justify-center">
              {u.full_name.trim().charAt(0)}
            </span>
          </div>

          <div className="border-t border-dashed border-slate-200 my-3" />

          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5 justify-end flex-1">
              {u.tournaments.length === 0 && (
                <span className="text-[11px] font-bold text-slate-400">مش في أي بطولة</span>
              )}
              {u.tournaments.map((t) => (
                <span key={t.id} className="text-[11px] font-bold text-slate-700 bg-slate-100 rounded-lg px-2 py-1">
                  {t.name}
                </span>
              ))}
            </div>
            <Chip tone={u.matches_count > 0 ? "green" : "grey"}>
              {u.matches_count > 0 ? `${u.matches_count} ماتشات` : "٠ ماتشات"}
            </Chip>
          </div>

          {u.role !== "admin" && (
            <button
              onClick={() => toggleDisabled(u)}
              className={`mt-3 text-[11px] font-extrabold cursor-pointer ${
                u.disabled ? "text-[#15803D]" : "text-red-500"
              }`}
            >
              {u.disabled ? "رجّعه يشتغل" : "عطّل الحساب"}
            </button>
          )}
        </div>
      ))}
      </div>

      <Sheet open={creating} title="حساب جديد" onClose={() => setCreating(false)}>
        <label className="block text-sm font-bold text-slate-700 mb-1.5">الاسم</label>
        <input
          className={inputCls}
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          placeholder="اسم المستخدم"
        />

        <div className="grid grid-cols-2 gap-2 mt-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">اسم المستخدم</label>
            <input
              className={inputCls}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="mahmoud"
              dir="ltr"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">كلمة السر</label>
            <div className="relative">
              <input
                type={showPw ? "text" : "password"}
                className={`${inputCls} pl-11`}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••"
                dir="ltr"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute left-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg bg-white text-slate-500 flex items-center justify-center cursor-pointer"
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>

        <label className="block text-sm font-bold text-slate-700 mb-1.5 mt-4">يدخل أنهي بطولات</label>
        <div className="space-y-2">
          {tournaments.map((t) => {
            const on = form.tournamentIds.includes(t.id);
            return (
              <button
                key={t.id}
                onClick={() =>
                  setForm({
                    ...form,
                    tournamentIds: on
                      ? form.tournamentIds.filter((x) => x !== t.id)
                      : [...form.tournamentIds, t.id],
                  })
                }
                className={`w-full flex items-center justify-between rounded-2xl border px-4 py-3 cursor-pointer ${
                  on ? "border-[#16A34A] bg-[#F0FDF4]" : "border-slate-200 bg-white"
                }`}
              >
                <div className="text-right">
                  <p className="text-sm font-extrabold text-slate-800">{t.name}</p>
                  <p className="text-[11px] font-bold text-slate-400">{t.matches_count} ماتشات</p>
                </div>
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

        {error && <p className="mt-3 text-sm font-bold text-red-600">{error}</p>}

        <button onClick={create} disabled={busy} className={`${primaryBtnCls} mt-4`}>
          اعمل الحساب
        </button>
      </Sheet>
    </div>
  );
}
