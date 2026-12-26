import React from "react";
import heroStadium from "../../assets/images/hero_stadium_backdrop_1795332107477.jpg";

export function AdminHeader({ label, onLogout }: { label: string; onLogout: () => void }) {
  return (
    <header className="sticky top-0 z-20 bg-white border-b border-slate-100">
      <div className="max-w-[430px] md:max-w-[720px] lg:max-w-[1240px] mx-auto h-16 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/rased-icon.webp" alt="راصد" className="w-11 h-11 rounded-2xl object-cover" />
          <span className="text-2xl font-extrabold tracking-tight">راصد</span>
        </div>
        <button
          onClick={onLogout}
          className="text-sm font-bold text-[#15803D] bg-[#DCFCE7] border border-[#BBF7D0] rounded-xl px-4 py-2 cursor-pointer"
        >
          {label}
        </button>
      </div>
    </header>
  );
}

export function Hero({
  pill,
  title,
  subtitle,
  tiles,
}: {
  pill: string;
  title: string;
  subtitle: string;
  tiles: { value: string | number; label: string }[];
}) {
  return (
    <div className="relative rounded-[28px] overflow-hidden">
      <img src={heroStadium} alt="" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-[#052e16]/80" />
      <div className="relative p-5">
        <span className="inline-block bg-[#22C55E] text-white text-sm font-bold rounded-xl px-4 py-1.5 mb-4">
          {pill}
        </span>
        <h1 className="text-[28px] leading-tight font-extrabold text-white text-right">{title}</h1>
        <p className="text-white/75 text-sm font-semibold mt-1.5 text-right">{subtitle}</p>
        <div className="grid grid-cols-3 gap-2 mt-4">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-2xl bg-white/10 border border-white/10 py-3 text-center">
              <p className="text-xl font-extrabold text-white">{t.value}</p>
              <p className="text-[11px] font-bold text-white/70 mt-0.5">{t.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Chip({ children, tone = "green" }: { children: React.ReactNode; tone?: "green" | "grey" | "amber" }) {
  const tones = {
    green: "bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]",
    grey: "bg-slate-100 text-slate-600 border-slate-200",
    amber: "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]",
  } as const;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-bold border rounded-lg px-2 py-1 ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-slate-900/40 p-0 sm:p-6" onClick={onClose}>
      <div
        className="w-full max-w-[430px] sm:max-w-[520px] bg-white rounded-t-3xl sm:rounded-3xl p-5 pb-8 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button onClick={onClose} className="text-slate-400 text-sm font-bold cursor-pointer">
            إغلاق
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const inputCls =
  "w-full h-12 rounded-2xl bg-[#F1F3F7] border border-transparent focus:border-[#16A34A] focus:bg-white outline-none px-4 text-sm font-semibold text-slate-900";

export const primaryBtnCls =
  "w-full py-3.5 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white text-base font-extrabold cursor-pointer transition-colors";
