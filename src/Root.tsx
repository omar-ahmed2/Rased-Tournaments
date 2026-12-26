import React from "react";
import { AuthProvider, useAuth } from "./lib/auth";
import LoginScreen from "./screens/LoginScreen";
import StageOneHome from "./screens/StageOneHome";
import AdminApp from "./screens/AdminApp";
import UserApp from "./screens/user/UserApp";

function Gate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F4F8] flex flex-col items-center justify-center gap-3" dir="rtl">
        <img src="/rased-icon.webp" alt="راصد" className="w-16 h-16 rounded-3xl object-contain" />
        <p className="text-sm font-bold text-slate-500">راصد</p>
      </div>
    );
  }

  if (!user) return <LoginScreen />;
  return user.role === "admin" ? <AdminApp /> : <UserApp />;
}

export default function Root() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
