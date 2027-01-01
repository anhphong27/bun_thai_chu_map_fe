import { createClient } from "./supabase";
export async function apiFetch(path: string, init: RequestInit = {}) {
 const { data: { session } } = await createClient().auth.getSession();
 const headers = new Headers(init.headers); if (session) headers.set("Authorization", `Bearer ${session.access_token}`);
 return fetch(`${import.meta.env.VITE_API_URL ?? ""}${path}`, { ...init, headers });
}
