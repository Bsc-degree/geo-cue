import { useState } from "react";
import { api } from "../../api";
import { useApi } from "../../hooks";
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorBox, GAME_STATUS, Spinner, Tabs, useToast } from "../ui";

// משחקים שדווחו. מנהל יכול להסתיר או לשחזר משחק, אבל לא לערוך אותו.
export default function ContentSection() {
  const toast = useToast();
  const [filter, setFilter] = useState("reported");
  const { data, error, loading, reload } = useApi(`/admin/games?filter=${filter}`);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  const act = async (run) => {
    setBusy(true);
    try {
      const res = await run();
      toast(res.message ?? "עודכן");
      setConfirm(null);
      reload();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const askHide = (g) =>
    setConfirm({
      title: `להסתיר את "${g.title}"?`,
      text: "המשחק לא יהיה זמין להצטרפות, וההפעלות הפעילות שלו ייעצרו. אפשר לשחזר אותו אחר כך.",
      confirmLabel: "הסתרה",
      danger: true,
      run: () => api(`/admin/games/${g.gameId}/visibility`, { method: "PATCH", body: { hidden: true } }),
    });

  return (
    <Card>
      <Tabs
        tabs={[
          { id: "reported", label: "משחקים שדווחו" },
          { id: "hidden", label: "משחקים שהוסתרו" },
          { id: "all", label: "כל המשחקים" },
        ]}
        active={filter}
        onChange={setFilter}
      />
      <div className="mt-4">
        {loading ? (
          <Spinner />
        ) : error ? (
          <ErrorBox>{error}</ErrorBox>
        ) : data.games.length === 0 ? (
          <EmptyState title={filter === "reported" ? "אין דיווחים פתוחים 🎉" : "אין משחקים להצגה"} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.games.map((g) => {
              const status = GAME_STATUS[g.status] ?? { label: g.status, color: "slate" };
              return (
                <li key={String(g.gameId)} className="flex flex-wrap items-start justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{g.title}</p>
                      <Badge color={status.color}>{status.label}</Badge>
                      {g.reportsCount > 0 && <Badge color="amber">{g.reportsCount} דיווחים</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      יוצר: {g.ownerName} · {g.stationsCount} תחנות
                    </p>
                    {g.reasons?.length > 0 && (
                      <ul className="mt-2 space-y-0.5 text-sm text-slate-600">
                        {g.reasons.map((r, i) => (
                          <li key={i}>• {r}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="flex gap-1">
                    {g.status === "hidden_by_admin" ? (
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => act(() => api(`/admin/games/${g.gameId}/visibility`, { method: "PATCH", body: { hidden: false } }))}>
                        שחזור
                      </Button>
                    ) : (
                      g.status !== "draft" && (
                        <Button size="sm" variant="danger" onClick={() => askHide(g)}>
                          הסתרה
                        </Button>
                      )
                    )}
                    {g.reportsCount > 0 && (
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => act(() => api(`/admin/games/${g.gameId}/reports/dismiss`, { method: "POST" }))}>
                        סגירת דיווחים
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <ConfirmDialog
        open={Boolean(confirm)}
        {...(confirm ?? {})}
        busy={busy}
        onConfirm={() => act(confirm.run)}
        onCancel={() => setConfirm(null)}
      />
    </Card>
  );
}
