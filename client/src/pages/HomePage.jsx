import { useAuth } from "../context/AuthContext";
import GameActions from "../components/home/GameActions";
import MyGamesList from "../components/home/MyGamesList";

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div dir="ltr" className="mx-auto max-w-5xl space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-slate-900">
          {user ? `Welcome back, ${user.username}!` : "Welcome!"}
        </h1>
        <p className="mt-1 text-slate-500">Create an adventure or join a game.</p>
      </header>

      <GameActions />
      {user && <MyGamesList />}
    </div>
  );
}
