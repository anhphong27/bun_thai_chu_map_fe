

import { Expenses } from "./Expenses";
import { ThemeToggle } from "./ThemeToggle";
import { apiFetch } from "./api";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "./router";
import { Activity, AlertTriangle, ChevronDown, CirclePlus, Boxes, Download, LogOut, LockKeyhole, Pencil, Search, ShieldCheck, Soup, Trash2, Users, WalletCards, X } from "lucide-react";
import { createClient } from "./supabase";
import type { Profile } from "./types";

type Item = { id: string; name: string; category_id: string | null; unit: string; quantity: number; unit_price: number | null; minimum_quantity: number; additional_quantity: number; notes: string; categories?: { name: string } | null };
type Category = { id: string; name: string };
type User = { id: string; username: string; full_name: string; phone: string; role: "admin" | "employee"; active: boolean };
type Log = { id: number; actor_name: string; actor_role: string; action: string; item_name: string | null; details: Record<string, unknown>; created_at: string };
type View = "inventory" | "users" | "activity" | "expenses";
const money = new Intl.NumberFormat("vi-VN");
const actionNames: Record<string, string> = { expense_created: "Thêm chi phí", item_created: "Thêm mặt hàng", item_updated: "Sửa thông tin mặt hàng", item_deleted: "Xóa mặt hàng", stock_updated: "Cập nhật tồn kho", category_created: "Tạo danh mục", category_updated: "Sửa danh mục", category_deleted: "Xóa danh mục", user_created: "Tạo tài khoản", user_updated: "Cập nhật tài khoản", user_disabled: "Khóa tài khoản" };


function logDetails(log: Log): string[] {
  const details = log.details ?? {};
  const record = (value: unknown): Record<string, unknown> =>
    value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const text = (value: unknown): string => typeof value === "string" ? value.trim() : "";
  const lines: string[] = [];
  if (log.action === "expense_created") {
    const category = text(details.category_name), item = text(details.item_name), unit = text(details.unit);
    if (category) lines.push(`Danh mục: ${category}`);
    if (item) lines.push(`Mục chi: ${item}`);
    if (details.quantity != null && details.unit_price != null && details.amount != null) lines.push(`${money.format(Number(details.quantity))}${unit ? ` ${unit}` : ""} × ${money.format(Number(details.unit_price))} ₫ = ${money.format(Number(details.amount))} ₫`);
    if (details.stock_before != null && details.stock_after != null) lines.push(`Tồn kho: ${money.format(Number(details.stock_before))} → ${money.format(Number(details.stock_after))}${unit ? ` ${unit}` : ""}`);
    const date = text(details.expense_date);
    if (date) lines.push(`Ngày chi: ${date.split("-").reverse().join("/")}`);
    if (details.payment_method === "cash" || details.payment_method === "transfer") lines.push(`Phương thức: ${details.payment_method === "cash" ? "Tiền mặt" : "Chuyển khoản"}`);
  } else if (log.action.startsWith("user_")) {
    const target = log.action === "user_created" ? details : record(details.after ?? details.before);
    const name = text(target.full_name), username = text(target.username);
    const role = target.role === "admin" ? "Quản lý" : target.role === "employee" ? "Nhân viên" : "";
    const description = [role, name || username, name && username ? `(${username})` : ""].filter(Boolean).join(" ");
    if (description) lines.push(`Tài khoản: ${description}`);
  } else if (log.action.startsWith("category_")) {
    const name = text(details.name) || text(record(details.after).name) || text(record(details.before).name);
    if (name) lines.push(`Danh mục: ${name}`);
  } else if (log.item_name) {
    lines.push(`Mặt hàng: ${log.item_name}`);
  }
  if (log.action === "stock_updated") {
    const before = record(details.before), after = record(details.after);
    if (before.quantity != null && after.quantity != null) {
      const unit = text(after.unit) || text(before.unit);
      lines.push(`Tồn kho: ${before.quantity} → ${after.quantity}${unit ? ` ${unit}` : ""}`);
    }
    const reason = text(details.reason);
    if (reason) lines.push(`Lý do: ${reason}`);
  }
  const actorRole = log.actor_role === "admin" ? "Quản lý" : log.actor_role === "employee" ? "Nhân viên" : "";
  lines.push(`Người thực hiện: ${[actorRole, log.actor_name].filter(Boolean).join(" · ")}`);
  return lines;
}

export function InventoryApp({ profile }: { profile: Profile }) {
  const router = useRouter(); const admin = profile.role === "admin";
  const [view, setView] = useState<View>(admin ? "expenses" : "inventory"); const [items, setItems] = useState<Item[]>([]); const [categories, setCategories] = useState<Category[]>([]); const [users, setUsers] = useState<User[]>([]); const [logs, setLogs] = useState<Log[]>([]);
  const [logDate, setLogDate] = useState("");
  const [logName, setLogName] = useState("");
  const [logRole, setLogRole] = useState("all");
  const [logAction, setLogAction] = useState("all");
  const [logPage, setLogPage] = useState(1);
  const [logTotal, setLogTotal] = useState(0);
  const [logLoading, setLogLoading] = useState(false);
  const [logError, setLogError] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Set<string>>(() => new Set());
  function toggleCheckedItem(id: string) {
    setCheckedItems(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  const [lowOnly, setLowOnly] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [userRole, setUserRole] = useState("all");
  const [userStatus, setUserStatus] = useState("all");
  const [query, setQuery] = useState(""); const [categoryFilter, setCategoryFilter] = useState("all"); const [modal, setModal] = useState<"item" | "user" | "category" | "report" | null>(null); const [editing, setEditing] = useState<Item | User | null>(null); const [toast, setToast] = useState(""); const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [inventoryStatus, setInventoryStatus] = useState<"loading" | "ready" | "error">(admin ? "loading" : "ready");
  const [inventoryRevision, setInventoryRevision] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [itemsResponse, categoriesResponse] = await Promise.all([apiFetch("/api/items"), apiFetch("/api/categories")]);
      const nextItems = itemsResponse.ok ? await itemsResponse.json() : null;
      const nextCategories = categoriesResponse.ok ? await categoriesResponse.json() : null;
      let nextUsers: User[] | null = null;
      if (admin) {
        const usersResponse = await apiFetch("/api/users");
        nextUsers = usersResponse.ok ? await usersResponse.json() : null;
      }
      if (!itemsResponse.ok || !categoriesResponse.ok || (admin && !nextUsers)) throw new Error("Failed to load inventory");
      if (cancelled) return;
      if (nextItems) setItems(nextItems);
      if (nextCategories) setCategories(nextCategories);
      if (nextUsers) setUsers(nextUsers);
    }
    void load().then(() => { if (!cancelled) setLoading(false); }).catch(() => { if (!cancelled) { setLoadError(true); setLoading(false); } });
    return () => { cancelled = true; };
  }, [admin]);
  useEffect(() => {
    if (!admin || view !== "inventory") return;
    let cancelled = false;
    void apiFetch("/api/items", { cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error("Failed to refresh inventory");
      const updatedItems = await response.json();
      if (!cancelled) { setItems(updatedItems); setInventoryStatus("ready"); }
    }).catch(() => { if (!cancelled) setInventoryStatus("error"); });
    return () => { cancelled = true; };
  }, [admin, view, inventoryRevision]);
  useEffect(() => {
    if (!admin || view !== "activity") return;
    let cancelled = false;
    const params = new URLSearchParams({ page: String(logPage) });
    if (logName.trim()) params.set("name", logName.trim());
    if (logRole !== "all") params.set("role", logRole);
    if (logAction !== "all") params.set("action", logAction);
    if (logDate) {
      const start = new Date(`${logDate}T00:00:00`);
      const end = new Date(start); end.setDate(end.getDate() + 1);
      params.set("start", start.toISOString()); params.set("end", end.toISOString());
    }
    setLogLoading(true); setLogError(false);
    void apiFetch(`/api/logs?${params}`).then(async response => {
      if (!response.ok) throw new Error("Failed to load logs");
      const result: { logs: Log[]; total: number } = await response.json();
      if (!cancelled) { setLogs(result.logs); setLogTotal(result.total); }
    }).catch(() => { if (!cancelled) setLogError(true); }).finally(() => { if (!cancelled) setLogLoading(false); });
    return () => { cancelled = true; };
  }, [admin, view, logPage, logDate, logName, logRole, logAction]);
  useEffect(() => { window.scrollTo(0, 0); }, [view]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 3200); return () => clearTimeout(timer); }, [toast]);
  const lowItems = items.filter(item => Number(item.quantity) <= Number(item.minimum_quantity));
  const filtered = useMemo(() => items.filter(item => (!lowOnly || Number(item.quantity) <= Number(item.minimum_quantity)) && (categoryFilter === "all" || item.category_id === categoryFilter) && `${item.name} ${item.categories?.name ?? ""}`.toLowerCase().includes(query.toLowerCase())), [items, categoryFilter, query, lowOnly]);
  const filteredUsers = useMemo(() => users.filter(user =>
    user.full_name.toLocaleLowerCase("vi").includes(userQuery.trim().toLocaleLowerCase("vi")) &&
    (userRole === "all" || user.role === userRole) &&
    (userStatus === "all" || user.active === (userStatus === "active"))
  ), [users, userQuery, userRole, userStatus]);
  const [reportFormat, setReportFormat] = useState<"csv" | "image">("image");
  async function exportReport(reportFilter: "all" | "in-stock" | "low") {
    setModal(null);
    const response = await apiFetch("/api/items", { cache: "no-store" });
    if (!response.ok) { setToast("Không thể tải dữ liệu báo cáo."); return; }
    const reportItems = await response.json() as Item[];
    const csvCell = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
    const sortedItems = reportItems.filter(item => {
      const low = Number(item.quantity) <= Number(item.minimum_quantity);
      return reportFilter === "all" || (reportFilter === "low" ? low : !low);
    }).sort((a, b) => {
      if (!a.categories && b.categories) return 1;
      if (a.categories && !b.categories) return -1;
      const categoryOrder = (a.categories?.name ?? "").localeCompare(b.categories?.name ?? "", "vi");
      const aLow = Number(a.quantity) <= Number(a.minimum_quantity);
      const bLow = Number(b.quantity) <= Number(b.minimum_quantity);
      return categoryOrder || Number(bLow) - Number(aLow) || a.name.localeCompare(b.name, "vi");
    });
    const suffix = reportFilter === "low" ? "_sap_het" : reportFilter === "in-stock" ? "_du_hang" : "";
    let blob: Blob;
    if (reportFormat === "image") {
      const canvas = document.createElement("canvas");
      canvas.width = 600;
      const ctx = canvas.getContext("2d");
      if (!ctx) { setToast("Không thể tạo ảnh báo cáo."); return; }
      type Line = { text: string; font: string; gap: number };
      const lines: Line[] = [];
      const add = (text: string, font: string, gap: number) => {
        ctx.font = font;
        let line = "";
        for (const word of text.split(/\s+/)) {
          const candidate = line ? `${line} ${word}` : word;
          if (line && ctx.measureText(candidate).width > 520) { lines.push({ text: line, font, gap }); line = ""; }
          if (ctx.measureText(word).width > 520) {
            for (const character of Array.from(word)) {
              if (line && ctx.measureText(line + character).width > 520) { lines.push({ text: line, font, gap }); line = ""; }
              line += character;
            }
          } else {
            line = line ? `${line} ${word}` : word;
          }
        }
        lines.push({ text: line, font, gap });
      };
      add("BÁO CÁO TỒN KHO", "bold 38px sans-serif", 55);
      add(`Ngày: ${new Date().toLocaleString("vi-VN")}`, "24px sans-serif", 38);
      add(`Phạm vi: ${reportFilter === "low" ? "Sắp hết" : reportFilter === "in-stock" ? "Đủ hàng" : "Tất cả mặt hàng"} · ${sortedItems.length} mặt hàng`, "24px sans-serif", 48);
      let category: string | null = null;
      sortedItems.forEach((item, index) => {
        const current = item.categories?.name ?? "Chưa phân loại";
        if (current !== category) { category = current; add(current.toUpperCase(), "bold 27px sans-serif", 44); }
        const low = Number(item.quantity) <= Number(item.minimum_quantity);
        add(`${index + 1}. ${item.name} — ${low ? "Sắp hết" : "Đủ hàng"}`, "bold 26px sans-serif", 38);
        add(`Tồn: ${money.format(Number(item.quantity))} ${item.unit}   |   Nhập thêm: ${money.format(Number(item.additional_quantity ?? 0))} ${item.unit}`, "24px sans-serif", 48);
      });
      if (!sortedItems.length) add("Không có mặt hàng phù hợp.", "24px sans-serif", 40);
      const height = 80 + lines.reduce((total, line) => total + line.gap, 0);
      if (height > 16000) { setToast("Báo cáo quá dài để tạo ảnh. Vui lòng xuất CSV."); return; }
      canvas.height = height;
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#181818"; ctx.textBaseline = "top";
      let y = 40;
      for (const line of lines) { ctx.font = line.font; ctx.fillText(line.text, 40, y); y += line.gap; }
      const image = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
      if (!image) { setToast("Không thể tạo ảnh báo cáo."); return; }
      blob = image;
    } else {
      const rows = sortedItems.map((item, index) => {
        const low = Number(item.quantity) <= Number(item.minimum_quantity);
        return [index + 1, item.name, low ? "Sắp hết" : "Đủ hàng", item.unit, Number(item.quantity), Number(item.additional_quantity ?? 0)].map(csvCell).join(",");
      }).join("\r\n");
      const header = ["STT", "Tên mặt hàng", "Trạng thái", "Đơn vị", "Tồn hiện tại", "Nhập thêm"].map(csvCell).join(",");
      blob = new Blob(["\uFEFF", [header, rows].filter(Boolean).join("\r\n")], { type: "text/csv;charset=utf-8" });
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bao-cao-ton-kho-${new Date().toISOString().slice(0, 10)}${suffix}.${reportFormat === "image" ? "png" : "csv"}`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
  function openItem(item?: Item) { setEditing(item ?? null); setModal("item"); }
  async function saveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); const form = new FormData(event.currentTarget); const body = Object.fromEntries(form.entries());
    const response = await apiFetch("/api/items", { method: editing ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, id: editing?.id, quantity: Number(body.quantity), minimum_quantity: Number(body.minimum_quantity), additional_quantity: Number(body.additional_quantity) }) });
    const result = await response.json(); setBusy(false); if (!response.ok) { setToast(result.error ?? "Có lỗi xảy ra."); return; }
    setItems(current => editing ? current.map(item => item.id === result.id ? result : item) : [...current, result].sort((a, b) => a.name.localeCompare(b.name, "vi")));
    setModal(null); setToast(editing ? "Đã cập nhật mặt hàng." : "Đã thêm mặt hàng.");
  }
  async function removeItem(item: Item) { if (!confirm(`Xóa “${item.name}” khỏi danh sách?`)) return; const response = await apiFetch(`/api/items?id=${item.id}`, { method: "DELETE" }); const result = await response.json(); if (!response.ok) { setToast(result.error); return; } setItems(current => current.filter(row => row.id !== item.id)); setToast("Đã xóa mặt hàng."); }
  async function saveUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); const form = new FormData(event.currentTarget); const body = Object.fromEntries(form.entries());
    const response = await apiFetch("/api/users", { method: editing ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, id: editing && "id" in editing ? editing.id : undefined }) });
    const result = await response.json(); setBusy(false); if (!response.ok) { setToast(result.error); return; }
    setUsers(current => editing ? current.map(user => user.id === result.id ? result : user) : [...current, result].sort((a, b) => a.full_name.localeCompare(b.full_name, "vi")));
    setModal(null); setToast(editing ? "Đã cập nhật tài khoản." : "Đã tạo tài khoản.");
  }
  async function toggleUserActive(user: User) {
    const active = !user.active;
    const response = await apiFetch("/api/users", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: user.id, active }) });
    const result = await response.json();
    if (!response.ok) { setToast(result.error ?? "Không thể cập nhật trạng thái tài khoản."); return; }
    setUsers(current => current.map(row => row.id === result.id ? result : row));
    setToast(active ? "Đã mở khóa tài khoản." : "Đã khóa tài khoản.");
  }
  async function saveCategory(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); const body = Object.fromEntries(new FormData(event.currentTarget).entries()); const response = await apiFetch("/api/categories", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const result = await response.json(); setBusy(false); if (!response.ok) { setToast(result.error); return; } setCategories(current => [...current, result].sort((a, b) => a.name.localeCompare(b.name, "vi"))); setModal(null); setToast("Đã thêm danh mục."); }
  async function logout() { const supabase = createClient(); await supabase.auth.signOut(); router.replace("/login"); router.refresh(); }

  if (loading) return <main className="loading-state" role="status">Đang tải dữ liệu…</main>;
  if (loadError) return <main className="loading-state" role="alert"><p>Không thể tải dữ liệu. Vui lòng kiểm tra kết nối.</p><button className="primary-button" onClick={() => window.location.reload()}>Thử lại</button></main>;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="sidebar-brand"><span className="brand-mark small"><Soup size={21} /></span><div><b>Bún Thái</b><small>QUẢN LÝ CỬA HÀNG</small></div></div>
      <div className="nav-label">TỔNG QUAN</div>
      {admin && <button className={`nav-item ${view === "expenses" ? "active" : ""}`} onClick={() => setView("expenses")}><WalletCards size={17} />Chi phí</button>}
      <button className={`nav-item ${view === "inventory" ? "active" : ""}`} onClick={() => { if (admin && view !== "inventory") setInventoryStatus("loading"); setView("inventory"); }}><Boxes size={17} />Tồn kho{(!admin || (view === "inventory" && inventoryStatus === "ready")) && lowItems.length > 0 && <span className="nav-count">{lowItems.length}</span>}</button>
      {admin && <><div className="nav-label nav-spaced">QUẢN TRỊ</div><button className={`nav-item ${view === "users" ? "active" : ""}`} onClick={() => setView("users")}><Users size={17} />Tài khoản</button><button className={`nav-item ${view === "activity" ? "active" : ""}`} onClick={() => setView("activity")}><Activity size={17} />Nhật ký hoạt động</button></>}
      <div className="sidebar-bottom"><div className="account-chip"><span className="avatar">{profile.full_name.slice(0, 1).toUpperCase()}</span><div className="account-copy"><b>{profile.full_name}</b><small>{admin ? "Quản lý" : "Nhân viên"}</small></div><ChevronDown size={15} /></div></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div className="breadcrumb">Bún Thái <span>/</span> {view === "inventory" ? "Tồn kho" : view === "users" ? "Tài khoản" : view === "expenses" ? "Chi phí" : "Nhật ký hoạt động"}</div><div className="topbar-right"><ThemeToggle /><div className="top-status"><span className="status-dot" />Một chi nhánh</div><button className="top-logout" onClick={logout}><LogOut size={15} />Đăng xuất</button></div></header>
      <div className="page-wrap">
        {view === "expenses" && admin && <Expenses />}
        {view === "inventory" && (inventoryStatus === "loading" ? <div className="inventory-load-state" role="status">Đang tải tồn kho…</div> : inventoryStatus === "error" ? <div className="inventory-load-state" role="alert"><p>Không thể tải tồn kho. Vui lòng kiểm tra kết nối.</p><button className="primary-button" onClick={() => { setInventoryStatus("loading"); setInventoryRevision(value => value + 1); }}>Thử lại</button></div> : <>
          <div className="page-heading"><div><h1>Quản lý tồn kho</h1></div><div className="toolbar-actions"><button className="secondary-button" onClick={() => setModal("report")}><Download size={16} />Xuất báo cáo</button>{admin && <button className="primary-button" onClick={() => openItem()}><CirclePlus size={17} />Thêm mặt hàng</button>}</div></div>
          {(lowItems.length > 0 || lowOnly) && <button type="button" className="warning-banner" aria-pressed={lowOnly} onClick={() => { setLowOnly(current => !current); setCategoryFilter("all"); setQuery(""); }}><AlertTriangle size={22} /><span><b>{lowItems.length} mặt hàng sắp hết</b><small>{lowOnly ? "Đang xem hàng sắp hết · Nhấn để xem tất cả" : "Nhấn để xem và cập nhật ngay"}</small></span></button>}
          <section className="summary-row">
            <div className="summary-card"><div className="summary-card-title"><div className="summary-icon warm"><Boxes size={18} /></div><span>Tổng mặt hàng</span></div><b>{items.length}</b></div>
            <div className="summary-card"><div className="summary-card-title"><div className="summary-icon alert"><AlertTriangle size={18} /></div><span>Dưới ngưỡng tồn</span></div><b className={lowItems.length ? "red-text" : ""}>{lowItems.length}</b></div>
            <div className="summary-card"><div className="summary-card-title"><div className="summary-icon green"><ShieldCheck size={18} /></div><span>Danh mục</span></div><b>{categories.length}</b></div>
          </section>
          <section className="data-panel"><div className="panel-toolbar"><div className="inventory-list-heading"><div><h2>Danh sách mặt hàng</h2><p>{filtered.length} kết quả</p></div><button type="button" className="low-stock-filter" aria-pressed={lowOnly} onClick={() => { setLowOnly(current => !current); setCategoryFilter("all"); setQuery(""); }}><AlertTriangle size={16} />{lowOnly ? "Xem tất cả" : `Sắp hết (${lowItems.length})`}</button></div><div className="toolbar-actions inventory-filters"><label className="searchbox"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} aria-label="Tìm mặt hàng" placeholder="Tìm mặt hàng…" /></label><select aria-label="Lọc theo danh mục" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="all">Tất cả danh mục</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>{admin && <button className="secondary-button" onClick={() => setModal("category")}><CirclePlus size={15} />Danh mục</button>}</div></div>
            <div className="mobile-item-list">{filtered.map(item => { const low = Number(item.quantity) <= Number(item.minimum_quantity); return <article className={`mobile-item-card ${low ? "needs-stock" : ""}`} key={item.id}><div className="mobile-item-heading"><div><span className="category-pill">{item.categories?.name ?? "Chưa phân loại"}</span><h3>{item.name}</h3></div><div className="mobile-item-status">{low && <span className="mobile-low-badge"><AlertTriangle size={13} />Sắp hết</span>}<label className="stock-check"><input type="checkbox" checked={checkedItems.has(item.id)} onChange={() => toggleCheckedItem(item.id)} aria-label={`Đã kiểm kho ${item.name}`} /><span>Đã kiểm</span></label></div></div><div className="mobile-item-stats"><div><span>Tồn hiện tại</span><b className={low ? "quantity-low" : ""}>{money.format(Number(item.quantity))} <small>{item.unit}</small></b></div><div><span>Nhập thêm</span><b>{money.format(Number(item.additional_quantity ?? 0))} <small>{item.unit}</small></b></div></div><p className="mobile-item-note">Đơn giá: {item.unit_price == null ? "Chưa có" : `${money.format(Number(item.unit_price))} ₫ / ${item.unit}`}</p>{item.notes && <p className="mobile-item-note">{item.notes}</p>}<div className="mobile-item-actions"><button className="secondary-button" onClick={() => openItem(item)}><Pencil size={15} />Cập nhật</button>{admin && <button className="mobile-delete" onClick={() => removeItem(item)}><Trash2 size={15} />Xóa</button>}</div></article>; })}{filtered.length === 0 && <div className="mobile-empty">Chưa có mặt hàng phù hợp.</div>}</div>
            <div className="table-scroll"><table><thead><tr><th>MẶT HÀNG</th><th>DANH MỤC</th><th>TỒN HIỆN TẠI</th><th>NGƯỠNG CẢNH BÁO</th><th>NHẬP THÊM</th><th>ĐƠN GIÁ</th><th>GHI CHÚ</th><th>KIỂM KHO</th><th /></tr></thead><tbody>{filtered.map(item => { const low = Number(item.quantity) <= Number(item.minimum_quantity); return <tr key={item.id}><td data-label="Mặt hàng"><b className="item-name">{item.name}</b></td><td data-label="Danh mục"><span className="category-pill">{item.categories?.name ?? "Chưa phân loại"}</span></td><td data-label="Tồn hiện tại"><span className={`quantity ${low ? "quantity-low" : ""}`}>{money.format(Number(item.quantity))} <small>{item.unit}</small></span>{low && <span className="low-label">Sắp hết</span>}</td><td data-label="Ngưỡng cảnh báo">{money.format(Number(item.minimum_quantity))} <span className="unit-muted">{item.unit}</span></td><td data-label="Nhập thêm">{money.format(Number(item.additional_quantity ?? 0))} <span className="unit-muted">{item.unit}</span></td><td data-label="Đơn giá">{item.unit_price == null ? "—" : `${money.format(Number(item.unit_price))} ₫ / ${item.unit}`}</td><td data-label="Ghi chú" className="notes-cell">{item.notes || "—"}</td><td data-label="Kiểm kho"><label className="stock-check"><input type="checkbox" checked={checkedItems.has(item.id)} onChange={() => toggleCheckedItem(item.id)} aria-label={`Đã kiểm kho ${item.name}`} /><span>Đã kiểm</span></label></td><td data-label="Thao tác"><div className="row-actions"><button title="Cập nhật" aria-label={`Cập nhật ${item.name}`} onClick={() => openItem(item)}><Pencil size={15} /></button>{admin && <button title="Xóa" aria-label={`Xóa ${item.name}`} className="danger-icon" onClick={() => removeItem(item)}><Trash2 size={15} /></button>}</div></td></tr>; })}{filtered.length === 0 && <tr><td colSpan={9} className="empty-cell">Chưa có mặt hàng phù hợp.</td></tr>}</tbody></table></div>
          </section>
        </>)}
        {view === "users" && admin && <>
          <div className="page-heading users-page-heading"><div><h1>Tài khoản nhân viên</h1></div><button className="primary-button" onClick={() => { setEditing(null); setModal("user"); }}><CirclePlus size={17} />Tạo tài khoản</button></div>
          <section className="data-panel">
            <div className="panel-toolbar"><div><h2>Thành viên cửa hàng</h2><p>{filteredUsers.length} tài khoản</p></div><div className="toolbar-actions user-filters"><label className="searchbox"><Search size={16} /><input value={userQuery} onChange={e => setUserQuery(e.target.value)} aria-label="Tìm theo tên" placeholder="Tìm theo tên…" /></label><select aria-label="Lọc theo vai trò" value={userRole} onChange={e => setUserRole(e.target.value)}><option value="all">Tất cả vai trò</option>{profile.is_root && <option value="admin">Quản lý</option>}<option value="employee">Nhân viên</option></select><select aria-label="Lọc theo trạng thái" value={userStatus} onChange={e => setUserStatus(e.target.value)}><option value="all">Tất cả trạng thái</option><option value="active">Đang hoạt động</option><option value="inactive">Đã khóa</option></select></div></div>
            <div className="mobile-user-list">
              {filteredUsers.map(user => <article className="mobile-user-card" key={user.id}>
                <div className="mobile-user-heading"><span className="avatar pale">{user.full_name.slice(0, 1)}</span><div><h3>{user.full_name}</h3><span>{user.username}</span></div><span className={`active-pill ${user.active ? "" : "inactive"}`}><i />{user.active ? "Đang hoạt động" : "Đã khóa"}</span></div>
                <div className="mobile-user-details"><div><span>Số điện thoại</span><b>{user.phone}</b></div><div><span>Vai trò</span><b>{user.role === "admin" ? "Quản lý" : "Nhân viên"}</b></div></div>
                <div className="mobile-item-actions"><button className="secondary-button" onClick={() => { setEditing(user); setModal("user"); }}><Pencil size={15} />Chỉnh sửa</button><button className="mobile-user-toggle" onClick={() => void toggleUserActive(user)}><LockKeyhole size={15} />{user.active ? "Khóa tài khoản" : "Mở khóa"}</button></div>
              </article>)}
              {filteredUsers.length === 0 && <div className="mobile-empty">Không có tài khoản phù hợp.</div>}
            </div>
            <div className="table-scroll"><table className="users-table"><thead><tr><th>NHÂN VIÊN</th><th>TÀI KHOẢN</th><th>SỐ ĐIỆN THOẠI</th><th>VAI TRÒ</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead><tbody>{filteredUsers.map(user => <tr key={user.id}><td><div className="person-cell"><span className="avatar pale">{user.full_name.slice(0, 1)}</span><b>{user.full_name}</b></div></td><td>{user.username}</td><td>{user.phone}</td><td><span className="role-pill">{user.role === "admin" ? "Quản lý" : "Nhân viên"}</span></td><td><span className={`active-pill ${user.active ? "" : "inactive"}`}><i />{user.active ? "Đang hoạt động" : "Đã khóa"}</span></td><td><div className="row-actions"><button title="Chỉnh sửa" aria-label={`Chỉnh sửa ${user.full_name}`} className="icon-button" onClick={() => { setEditing(user); setModal("user"); }}><Pencil size={15} /></button><button title={user.active ? "Khóa tài khoản" : "Mở khóa tài khoản"} aria-label={user.active ? `Khóa ${user.full_name}` : `Mở khóa ${user.full_name}`} className="icon-button" onClick={() => void toggleUserActive(user)}><LockKeyhole size={15} /></button></div></td></tr>)}{filteredUsers.length === 0 && <tr><td colSpan={6} className="empty-cell">Không có tài khoản phù hợp.</td></tr>}</tbody></table></div>
          </section>
        </>}
        {view === "activity" && admin && <>
          <div className="page-heading"><h1>Nhật ký hoạt động</h1></div>
          <section className="data-panel">
            <div className="panel-toolbar"><h2>Hoạt động gần đây</h2></div>
            <div className="log-controls">
              <label>Ngày<input type="date" value={logDate} onChange={e => { setLogDate(e.target.value); setLogPage(1); }} /></label>
              <label>Tên người dùng<input type="search" value={logName} placeholder="Tìm theo tên" onChange={e => { setLogName(e.target.value); setLogPage(1); }} /></label>
              <label>Vai trò<select value={logRole} onChange={e => { setLogRole(e.target.value); setLogPage(1); }}><option value="all">Tất cả vai trò</option><option value="admin">Quản lý</option><option value="employee">Nhân viên</option></select></label>
              <label>Loại hoạt động<select value={logAction} onChange={e => { setLogAction(e.target.value); setLogPage(1); }}><option value="all">Tất cả hoạt động</option>{Object.entries(actionNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            </div>
            <nav className="log-pagination" aria-label="Phân trang nhật ký"><button className="secondary-button" disabled={logPage <= 1 || logLoading} onClick={() => setLogPage(page => page - 1)}>Trước</button><span>Trang {logPage} / {Math.max(1, Math.ceil(logTotal / 20))}</span><button className="secondary-button" disabled={logPage >= Math.ceil(logTotal / 20) || logLoading} onClick={() => setLogPage(page => page + 1)}>Tiếp</button></nav>
            <div className="log-list">{logLoading ? <div className="empty-cell">Đang tải nhật ký…</div> : logError ? <div className="empty-cell" role="alert">Không thể tải nhật ký. Vui lòng thử lại.</div> : logs.length === 0 ? <div className="empty-cell">Không có hoạt động phù hợp.</div> : logs.map(log => <div className="log-row" key={log.id}><span className={`log-icon ${log.action.includes("stock") ? "stock" : log.action.includes("user") ? "user" : "item"}`}>{log.action.includes("user") ? <Users size={16} /> : log.action.includes("stock") ? <Boxes size={16} /> : <Activity size={16} />}</span><div className="log-copy"><b>{actionNames[log.action] ?? log.action}</b>{logDetails(log).map((line, index) => <span key={index}>{line}</span>)}</div><time>{new Date(log.created_at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}</time></div>)}</div>
          </section>
        </>}
      </div>
    </main>
    {modal === "report" && <div className="modal-backdrop report-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null); }}><section className="modal-card compact-modal" role="dialog" aria-modal="true" aria-labelledby="report-title"><div className="modal-head"><h2 id="report-title">Xuất báo cáo tồn kho</h2><button className="close-button" aria-label="Đóng" onClick={() => setModal(null)}><X size={19} /></button></div><div className="report-format"><span>Định dạng</span><label><input type="radio" name="report-format" checked={reportFormat === "image"} onChange={() => setReportFormat("image")} /> Ảnh phiếu (PNG)</label><label><input type="radio" name="report-format" checked={reportFormat === "csv"} onChange={() => setReportFormat("csv")} /> Bảng tính (CSV)</label></div><div className="report-options"><button className="secondary-button" onClick={() => exportReport("all")}>Tất cả mặt hàng</button><button className="secondary-button" onClick={() => exportReport("in-stock")}>Mặt hàng đủ hàng</button><button className="secondary-button" onClick={() => exportReport("low")}>Mặt hàng sắp hết</button></div></section></div>}
    {modal === "item" && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null); }}><section className="modal-card"><div className="modal-head"><div><h2>{editing ? "Sửa mặt hàng" : "Thêm mặt hàng"}</h2></div><button className="close-button" aria-label="Đóng" onClick={() => setModal(null)}><X size={19} /></button></div><form onSubmit={saveItem} className="form-stack"><label>Tên mặt hàng<input name="name" required defaultValue={(editing as Item | null)?.name} placeholder="Ví dụ: Thịt bò" /></label><div className="form-grid"><label>Danh mục<select name="category_id" defaultValue={(editing as Item | null)?.category_id ?? ""}><option value="">Chọn danh mục</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Đơn vị<input name="unit" required defaultValue={(editing as Item | null)?.unit} placeholder="kg, gói, cái…" /></label></div><div className="form-grid"><label>Số lượng hiện tại<input name="quantity" type="number" min="0" step="0.001" defaultValue={(editing as Item | null)?.quantity ?? 0} required /></label><label>Nhập thêm<input name="additional_quantity" type="number" min="0" step="0.001" defaultValue={(editing as Item | null)?.additional_quantity ?? 0} required /></label></div><label>Đơn giá (VNĐ)<input name="unit_price" type="number" inputMode="numeric" min="0" max="999999999999999" step="1" defaultValue={(editing as Item | null)?.unit_price ?? ""} placeholder="Chưa có đơn giá" /></label><label>Ngưỡng cảnh báo<input name="minimum_quantity" type="number" min="0" step="0.001" defaultValue={(editing as Item | null)?.minimum_quantity ?? 0} required /></label><label>Ghi chú<textarea name="notes" rows={3} defaultValue={(editing as Item | null)?.notes} placeholder="Thông tin cần lưu ý…" /></label>{editing && <label>Lý do cập nhật tồn kho<input name="reason" placeholder="Ví dụ: kiểm kho cuối ca" /></label>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Hủy</button><button className="primary-button" disabled={busy}>{busy ? "Đang lưu…" : "Lưu mặt hàng"}</button></div></form></section></div>}
    {modal === "user" && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null); }}><section className="modal-card"><div className="modal-head"><div><h2>{editing ? "Cập nhật tài khoản" : "Tạo tài khoản mới"}</h2></div><button className="close-button" aria-label="Đóng" onClick={() => setModal(null)}><X size={19} /></button></div><form onSubmit={saveUser} className="form-stack"><label>Họ và tên<input name="full_name" required defaultValue={(editing as User | null)?.full_name} /></label><label>Số điện thoại<input name="phone" type="tel" autoComplete="tel" required defaultValue={(editing as User | null)?.phone} /></label><label>Tài khoản<input name="username" required defaultValue={(editing as User | null)?.username} /></label><label>{editing ? "Mật khẩu mới (để trống nếu không đổi)" : "Mật khẩu"}<input name="password" type="password" required={!editing} minLength={8} autoComplete="new-password" placeholder={editing ? "Nhập để đặt lại mật khẩu" : "Tối thiểu 8 ký tự"} /></label><label>Vai trò<select name="role" defaultValue={(editing as User | null)?.role ?? "employee"}><option value="employee">Nhân viên</option>{profile.is_root && <option value="admin">Quản lý</option>}</select></label>{editing && <label>Trạng thái<select name="active" defaultValue={(editing as User | null)?.active ? "true" : "false"}><option value="true">Đang hoạt động</option><option value="false">Đã khóa</option></select></label>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Hủy</button><button className="primary-button" disabled={busy}>{busy ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Tạo tài khoản"}</button></div></form></section></div>}
    {modal === "category" && <div className="modal-backdrop centered-category-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null); }}><section className="modal-card compact-modal"><div className="modal-head"><div><h2>Thêm danh mục</h2></div><button className="close-button" aria-label="Đóng" onClick={() => setModal(null)}><X size={19} /></button></div><form onSubmit={saveCategory} className="form-stack"><label>Tên danh mục<input name="name" required placeholder="Ví dụ: Rau củ" /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Hủy</button><button className="primary-button" disabled={busy}>{busy ? "Đang lưu…" : "Thêm danh mục"}</button></div></form></section></div>}
    {toast && <div className="toast-message" role="status" aria-live="polite">{toast}</div>}
  </div>;
}
