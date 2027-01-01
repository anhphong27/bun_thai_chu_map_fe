

import { useState } from "react";
import { useRouter } from "./router";
import { ThemeToggle } from "./ThemeToggle";
import { Soup } from "lucide-react";
import { createClient } from "./supabase";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: `${username.trim().toLowerCase()}@bunthai.local`, password,
    });
    setLoading(false);
    if (authError) { setError("Tài khoản hoặc mật khẩu chưa đúng, hoặc tài khoản đã bị khóa."); return; }
    router.replace("/inventory"); router.refresh();
  }
  return <main className="login-shell">
    <section className="login-card">
      <div className="login-theme"><ThemeToggle /></div>
      <div className="brand-mark"><Soup size={25} strokeWidth={1.8} /></div>
      <p className="eyebrow">BÚN THÁI · QUẢN LÝ CỬA HÀNG</p>
      <h1>Đăng nhập</h1>
      <form onSubmit={submit} className="form-stack">
        <label>Tài khoản<input autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required placeholder="Nhập tài khoản" /></label>
        <label>Mật khẩu<div className="password-wrap"><input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="Nhập mật khẩu" /></div></label>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button wide" disabled={loading}>{loading ? "Đang đăng nhập…" : "Đăng nhập"}</button>
      </form>
    </section>
    <div className="login-aside"><h2>Tồn kho để tôi lo</h2><div className="aside-decor decor-one" /><div className="aside-decor decor-two" /></div>
  </main>;
}
