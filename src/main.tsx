import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import Login from "./Login";
import { InventoryApp } from "./InventoryApp";
import { apiFetch } from "./api";
import type { Profile } from "./types";
import "./globals.css";
import { initialTheme } from "./ThemeToggle";
document.documentElement.dataset.theme = initialTheme();
function App() {
 const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
 useEffect(() => { apiFetch("/api/me").then(async response => setProfile(response.ok ? await response.json() : null)).catch(() => setProfile(null)); }, []);
 if (profile === undefined) return <main className="loading-state" role="status">Đang tải…</main>;
 return profile ? <InventoryApp profile={profile} /> : <Login />;
}
createRoot(document.getElementById("root")!).render(<React.StrictMode><App /></React.StrictMode>);
