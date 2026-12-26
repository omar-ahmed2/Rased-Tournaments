import React, { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import heroStadium from "../assets/images/hero_stadium_backdrop_1795332107477.jpg";
import { useAuth, loginErrorMessage } from "../lib/auth";

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await signIn(identifier.trim(), password);
    } catch (err) {
      setError(loginErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F4F8] text-slate-900" dir="rtl">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-100">
        <div className="max-w-[430px] md:max-w-[620px] lg:max-w-[1040px] mx-auto h-16 px-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/rased-icon.webp"
              alt="راصد"
              className="w-11 h-11 rounded-2xl object-cover"
            />
            <span className="text-2xl font-extrabold tracking-tight">راصد</span>
          </div>
          <span className="text-sm font-bold text-[#15803D] bg-[#DCFCE7] border border-[#BBF7D0] rounded-xl px-4 py-2">
            الكويرة
          </span>
        </div>
      </header>

      <main className="max-w-[430px] md:max-w-[620px] lg:max-w-[1040px] mx-auto px-4 pb-10 lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start lg:pt-8">
        <div className="relative mt-4 rounded-[28px] overflow-hidden h-[248px] lg:h-[520px] lg:mt-0">
          <img src={heroStadium} alt="" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-[#052e16]/55" />
          <div className="absolute inset-0 flex flex-col justify-end p-5">
            <span className="self-start bg-[#22C55E] text-white text-sm font-bold rounded-xl px-4 py-1.5 mb-4">
              تسجيل الدخول
            </span>
            <h1 className="text-[30px] leading-tight font-extrabold text-white">ادخل على حسابك</h1>
            <p className="text-white/80 text-sm font-semibold mt-2">
              بطولاتك وفرقك وماتشاتك في مكان واحد
            </p>
          </div>
        </div>

        <div className="lg:mt-0">
        <form onSubmit={submit} className="mt-4 bg-white rounded-3xl border border-slate-100 shadow-sm p-5 lg:mt-0">
          <label htmlFor="identifier" className="block text-sm font-bold text-slate-800 mb-2">
            البريد أو اسم المستخدم
          </label>
          <input
            id="identifier"
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="w-full h-14 rounded-2xl bg-[#F1F3F7] border border-transparent focus:border-[#16A34A] focus:bg-white outline-none px-4 text-base font-semibold text-slate-900 transition-colors"
            placeholder="اسم المستخدم أو بريدك"
          />

          <label htmlFor="password" className="block text-sm font-bold text-slate-800 mb-2 mt-5">
            كلمة السر
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-14 rounded-2xl bg-white border-2 border-[#16A34A] outline-none px-4 pl-14 text-base font-semibold text-slate-900 tracking-widest"
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-xl bg-[#F1F3F7] text-slate-500 flex items-center justify-center cursor-pointer"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <div className="flex items-center justify-between mt-3">
            <button type="button" className="text-sm font-bold text-[#16A34A]">
              نسيت كلمة السر؟
            </button>
            <span className="text-sm font-semibold text-slate-400">اطلبها من الأدمن</span>
          </div>

          {error && (
            <p className="mt-4 text-sm font-bold text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-5 w-full h-14 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-70 text-white text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {busy ? <Loader2 size={20} className="animate-spin" /> : null}
            دخول
          </button>
        </form>

        <div className="mt-4 rounded-2xl border-2 border-dashed border-slate-200 bg-white/60 p-4 flex items-start gap-3">
          <span className="shrink-0 w-8 h-8 rounded-full bg-[#FEF3C7] text-[#B45309] font-extrabold flex items-center justify-center">
            !
          </span>
          <p className="text-sm font-bold text-slate-700 leading-relaxed">
            مفيش تسجيل من هنا. الحسابات بتتعمل من عمر، وهو اللي بيضيفك في البطولة اللي انت فيها.
          </p>
        </div>

        <p className="text-center text-xs text-slate-400 font-semibold mt-6">راصد · الكويرة</p>
        </div>
      </main>
    </div>
  );
}
