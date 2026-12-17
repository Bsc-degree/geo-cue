// עטיפה אחת ל-fetch: כתובת השרת, cookie (credentials) ושגיאות בעברית.
export const API_BASE =
  import.meta.env.VITE_API_URL ?? "http://localhost:5050/api";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = "GET", body } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: "include", // הטוקן יושב ב-cookie מסוג httpOnly
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("אין חיבור לשרת. ודאו שהשרת רץ על פורט 5050", 0);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.message || "משהו השתבש", res.status);
  }
  return data;
}

export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString("he-IL", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
