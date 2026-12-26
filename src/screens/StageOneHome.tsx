import React from "react";
import { LogOut } from "lucide-react";
import { useAuth } from "../lib/auth";

export default function StageOneHome() {
  const { user, signOut } = useAuth();
  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#F3F4F8] text-slate-900" dir="rtl">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-100">
        <div className="max-w-[430px] mx-auto h-16 px-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/rased-icon.webp" alt="راصد" className="w-11 h-11 rounded-2xl object-contain bg-white border border-slate-200 p-0.5" />
            <span className="text-2xl font-extrabold">راصد</span>
          </div>
          <button
            onClick={signOut}
            className="flex items-center gap-1.5 text-sm font-bold text-slate-600 bg-slate-100 rounded-xl px-3 py-2 cursor-pointer"
          >
            <LogOut size={16} />
            خروج
          </button>
        </div>
      </header>

      <main className="max-w-[430px] mx-auto px-4 py-5 space-y-4">
        <div className="rounded-3xl bg-[#052e16] text-white p-5">
          <p className="text-white/70 text-sm font-semibold">مسجل دخول كـ</p>
          <p className="text-2xl font-extrabold mt-1">{user.fullName}</p>
          <p className="text-white/70 text-sm mt-1" dir="ltr">{user.email}</p>
          <span className="inline-block mt-3 bg-[#22C55E] text-white text-xs font-bold rounded-lg px-3 py-1">
            {user.role === "admin" ? "أدمن" : "مستخدم"}
          </span>
        </div>

        <div className="rounded-3xl bg-white border border-slate-100 p-5">
          <p className="font-extrabold text-slate-900">المرحلة الأولى شغالة</p>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            الدخول والحسابات والصلاحيات جاهزين. البطولات والفرق والماتشات بتتبني في المرحلة اللي بعدها.
          </p>
        </div>
      </main>
    </div>
  );
}
