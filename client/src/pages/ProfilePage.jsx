import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Badge, EmptyState, Tabs } from "../components/ui";
import ProfileTab from "../components/profile/ProfileTab";
import MyGamesList from "../components/home/MyGamesList";

export default function ProfilePage() {
  const { user, isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const hasGames = (user?.gamesCount ?? 0) > 0;

  const tabs = [
    { id: "profile", label: "פרופיל" },
    { id: "played", label: "המשחקים ששיחקתי" },
    ...(hasGames
      ? [{ id: "created", label: "המשחקים שיצרתי", count: user.gamesCount }]
      : []),
  ];
  const requested = params.get("tab");
  const active = tabs.some((t) => t.id === requested) ? requested : "profile";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900">
              שלום, {user.username}
            </h1>
            {isAdmin && <Badge color="violet">מנהל מערכת</Badge>}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            כאן מנהלים את החשבון ורואים את המשחקים שלכם
          </p>
        </div>
        {/* "משחק חדש" מופיע לכל משתמש מחובר. עורך המשחקים עוד לא קיים. */}
      </div>

      <Tabs
        tabs={tabs}
        active={active}
        onChange={(id) => setParams({ tab: id })}
      />

      {active === "profile" && <ProfileTab />}
      {active === "played" && (
        <EmptyState
          title="המשחקים ששיחקתי"
          text="הרשימה עוד לא זמינה, היא תתווסף בהמשך."
        />
      )}
      {active === "created" && (
        <div dir="ltr">
          <MyGamesList />
        </div>
      )}
    </div>
  );
}
