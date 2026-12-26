import React, { useState } from "react";
import { useAuth } from "../lib/auth";
import { AdminHeader } from "./admin/ui";
import Matches from "./admin/Matches";
import Tournaments from "./admin/Tournaments";
import Users from "./admin/Users";
import Leaderboard from "./admin/Leaderboard";

type Tab = "matches" | "tournaments" | "users" | "board";

export default function AdminApp() {
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>("matches");

  return (
    <div className="min-h-screen bg-[#F3F4F8] text-slate-900 pb-24 lg:pb-0" dir="rtl">
      <AdminHeader label={`أدمن · ${user?.fullName ?? ""}`} onLogout={signOut} />

      <div className="lg:max-w-[1240px] lg:mx-auto lg:px-6 lg:py-6 lg:flex lg:gap-6 lg:items-start">
        {/* Side rail on desktop */}
        <nav className="hidden lg:flex lg:flex-col lg:w-56 lg:shrink-0 lg:sticky lg:top-24 bg-white rounded-3xl border border-slate-100 p-3 gap-1">
          {(
            [
              ["matches", "الماتشات"],
              ["tournaments", "البطولات"],
              ["users", "المستخدمين"],
              ["board", "الترتيب"],
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`h-11 rounded-2xl px-4 text-sm font-extrabold text-right cursor-pointer transition-colors ${
                tab === key ? "bg-[#052E16] text-white" : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <main className="max-w-[430px] md:max-w-[720px] mx-auto px-4 py-4 lg:max-w-none lg:flex-1 lg:px-0 lg:py-0 lg:min-w-0">
          {tab === "matches" && <Matches />}
          {tab === "tournaments" && <Tournaments />}
          {tab === "users" && <Users />}
          {tab === "board" && <Leaderboard />}
        </main>
      </div>

      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-100 pb-safe lg:hidden">
        <div className="max-w-[430px] md:max-w-[720px] mx-auto grid grid-cols-4">
          {(
            [
              ["matches", "الماتشات"],
              ["tournaments", "البطولات"],
              ["users", "المستخدمين"],
              ["board", "الترتيب"],
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`h-16 text-sm font-extrabold cursor-pointer ${
                tab === key ? "text-[#16A34A]" : "text-slate-400"
              }`}
            >
              {label}
              <span
                className={`block mx-auto mt-1 h-1 w-8 rounded-full ${tab === key ? "bg-[#16A34A]" : "bg-transparent"}`}
              />
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
