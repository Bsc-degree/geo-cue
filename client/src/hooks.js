import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

// טוען נתונים מהשרת: { data, error, loading, reload }
// כשה-path משתנה (למשל חיפוש או סינון) הנתונים נטענים מחדש.
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: "" });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api(path)
      .then((data) => !cancelled && setState({ path, data, error: "" }))
      .catch((err) => !cancelled && setState({ path, data: null, error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const loading = state.path !== path;

  return {
    data: loading ? null : state.data,
    error: loading ? "" : state.error,
    loading,
    reload,
  };
}
