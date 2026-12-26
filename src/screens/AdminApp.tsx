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
    <div className="min-h-screen bg-[#F3F4F8] text-slate-900 pb-24" dir="rtl">
      <AdminHeader label={`أدمن · ${user?.fullName ?? ""}`} onLogout={signOut} />

      <main className="max-w-[430px] mx-auto px-4 py-4">
        {tab === "matches" && <Matches />}
        {tab === "tournaments" && <Tournaments />}
        {tab === "users" && <Users />}
        {tab === "board" && <Leaderboard />}
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-100 pb-safe">
        <div className="max-w-[430px] mx-auto grid grid-cols-4">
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
