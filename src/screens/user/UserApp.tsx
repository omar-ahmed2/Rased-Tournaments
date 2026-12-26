import React, { useState } from "react";
import { useAuth } from "../../lib/auth";
import { AdminHeader } from "../admin/ui";
import Tournaments from "./Tournaments";
import TournamentInside from "./TournamentInside";
import TeamEditor from "./TeamEditor";
import MatchSetup from "./MatchSetup";
import LiveMatchScreen, { type LiveMatch } from "./LiveMatchScreen";

export type Team = {
  id: string;
  name: string;
  owner_id: string;
  owner_name: string;
  players: { id: string; name: string; rosterNumber: number }[];
};

export type View =
  | { name: "list" }
  | { name: "tournament"; tournamentId: string }
  | { name: "team"; tournamentId: string; team: Team | null }
  | { name: "setup"; tournamentId: string; tournamentName: string; pitches: string[]; myTeam: Team }
  | { name: "live"; tournamentId: string; match: LiveMatch };

export default function UserApp() {
  const { user, signOut } = useAuth();
  const [view, setView] = useState<View>({ name: "list" });

  if (view.name === "live") {
    return (
      <LiveMatchScreen
        match={view.match}
        onExit={() => setView({ name: "tournament", tournamentId: view.tournamentId })}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F4F8] text-slate-900" dir="rtl">
      <AdminHeader label={user?.fullName ?? ""} onLogout={signOut} />
      <main className="max-w-[430px] mx-auto px-4 py-4">
        {view.name === "list" && (
          <Tournaments
            onOpen={(id) => setView({ name: "tournament", tournamentId: id })}
            onStartMatch={(id) => setView({ name: "tournament", tournamentId: id })}
            onMakeTeam={(id) => setView({ name: "team", tournamentId: id, team: null })}
          />
        )}
        {view.name === "tournament" && (
          <TournamentInside
            tournamentId={view.tournamentId}
            onBack={() => setView({ name: "list" })}
            onMakeTeam={(team) => setView({ name: "team", tournamentId: view.tournamentId, team })}
            onStartMatch={(payload) => setView({ name: "setup", ...payload })}
          />
        )}
        {view.name === "team" && (
          <TeamEditor
            tournamentId={view.tournamentId}
            team={view.team}
            onBack={() => setView({ name: "tournament", tournamentId: view.tournamentId })}
            onSaved={() => setView({ name: "tournament", tournamentId: view.tournamentId })}
          />
        )}
        {view.name === "setup" && (
          <MatchSetup
            tournamentId={view.tournamentId}
            tournamentName={view.tournamentName}
            pitches={view.pitches}
            myTeam={view.myTeam}
            onBack={() => setView({ name: "tournament", tournamentId: view.tournamentId })}
            onStarted={(match) =>
              setView({ name: "live", tournamentId: view.tournamentId, match })
            }
          />
        )}
      </main>
    </div>
  );
}
