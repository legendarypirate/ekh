"use client";

import { FormEvent, useEffect, useState } from "react";
import { MenuIcon, NAV_ICONS } from "@/components/icons";
import { StaffPage } from "@/components/Shell";
import { api } from "@/lib/api";

type Account = { id: string; name: string; username: string; role: string; clinicId?: string; districtId?: string; clinicIds?: string[]; active: boolean };

const roleLabel: Record<string, string> = {
  clinic: "Хороо",
  district: "Дүүрэг",
  superadmin: "Ерөнхий админ",
};

function isProtected(a: Account) {
  return a.role === "superadmin" || a.name === "Системийн ерөнхий админ";
}

function affiliation(a: Account) {
  if (a.role === "superadmin") return "Систем";
  if (a.role === "clinic") return a.clinicId || "—";
  if (a.role === "district") {
    const n = a.clinicIds?.length || 0;
    return `${a.districtId || "—"}${n ? ` · ${n} хороо` : ""}`;
  }
  return "—";
}

export default function AccountsPage() {
  const [rows, setRows] = useState<Account[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState<Account | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Account | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ accounts: Account[] }>("/api/clinics/accounts");
    setRows(data.accounts);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!edit) return;
    setBusy(true);
    setError(null);
    try {
      const f = new FormData(e.currentTarget);
      const password = String(f.get("password") || "");
      await api(`/api/clinics/accounts/${edit.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: f.get("name"),
          active: f.get("active") === "on",
          ...(password ? { password } : {}),
        }),
      });
      setEdit(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Хадгалж чадсангүй.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAccount() {
    if (!pendingDelete || isProtected(pendingDelete)) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/clinics/accounts/${pendingDelete.id}`, { method: "DELETE" });
      setPendingDelete(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Устгаж чадсангүй.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <StaffPage crumb="Нэвтрэх эрхүүд">
      <div className="sa-head">
        <div>
          <div className="sa-eyebrow">ЭРХ</div>
          <h1>Нэвтрэх эрхүүд</h1>
          <p>Хороо, дүүрэг, ерөнхий админ эрхийг засах, идэвхжүүлэх, устгах.</p>
        </div>
        <div className="sa-head-meta">{rows.length} эрх</div>
      </div>
      {error ? <div className="loginerr">{error}</div> : null}
      <div className="sa-card">
        <div className="sa-table-scroll">
          <table className="sa-table sa-table-dense">
            <thead>
              <tr>
                <th>Хэрэглэгч</th>
                <th>Төрөл</th>
                <th>Харьяалал</th>
                <th>Төлөв</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={5}>Бүртгэлтэй эрх алга.</td></tr>
              ) : rows.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div className="sa-account">
                      <span className={`sa-account-avatar ${a.role}`}>{a.name.slice(0, 1)}</span>
                      <div>
                        <strong>{a.name}</strong>
                        <small><code>{a.username}</code></small>
                      </div>
                    </div>
                  </td>
                  <td><span className={`sa-role ${a.role}`}>{roleLabel[a.role] || a.role}</span></td>
                  <td>{affiliation(a)}</td>
                  <td>
                    <span className={`sa-status ${a.active ? "on" : "off"}`}>
                      <span className="sa-dot" />
                      {a.active ? "Идэвхтэй" : "Идэвхгүй"}
                    </span>
                  </td>
                  <td>
                    <div className="sa-inline">
                      <button className="sa-small" type="button" onClick={() => setEdit(a)}>Засах</button>
                      {isProtected(a) ? (
                        <span className="sa-protected">Хамгаалалттай</span>
                      ) : (
                        <button
                          className="sa-icon-btn danger"
                          type="button"
                          aria-label="Устгах"
                          title="Устгах"
                          onClick={() => setPendingDelete(a)}
                        >
                          <MenuIcon icon={NAV_ICONS.trash} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {pendingDelete ? (
        <div className="sa-overlay" onClick={() => !busy && setPendingDelete(null)}>
          <div className="sa-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sa-modal-head">
              <div>
                <h2>Эрх устгах</h2>
                <p>Энэ нэвтрэх эрх системээс бүрэн хаагдана.</p>
              </div>
              <button className="sa-x" type="button" onClick={() => setPendingDelete(null)} disabled={busy}>✕</button>
            </div>
            <div className="sa-modal-body">
              <p className="sa-delete-note">
                <b>{pendingDelete.name}</b> · <code>{pendingDelete.username}</code>
              </p>
              <div className="sa-formfoot">
                <button className="sa-button" type="button" onClick={() => setPendingDelete(null)} disabled={busy}>Болих</button>
                <button className="sa-button danger" type="button" onClick={removeAccount} disabled={busy}>
                  {busy ? "Устгаж байна…" : "Устгах"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {edit ? (
        <div className="sa-overlay" onClick={() => !busy && setEdit(null)}>
          <div className="sa-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sa-modal-head">
              <div><h2>{edit.username}</h2><p>Нэр, төлөв, нууц үг</p></div>
              <button className="sa-x" type="button" onClick={() => setEdit(null)} disabled={busy}>✕</button>
            </div>
            <form className="sa-modal-body" onSubmit={save}>
              <div className="sa-field"><label>Нэр</label><input name="name" defaultValue={edit.name} required /></div>
              <div className="sa-field"><label>Шинэ нууц үг</label><input type="password" name="password" minLength={8} placeholder="Хоосон бол өөрчлөхгүй" /></div>
              {edit.role !== "superadmin" ? (
                <label className="sa-select-ward">
                  <input type="checkbox" name="active" defaultChecked={edit.active} />
                  <div><strong>Идэвхтэй</strong></div>
                </label>
              ) : null}
              <div className="sa-formfoot">
                <button className="sa-button" type="button" onClick={() => setEdit(null)} disabled={busy}>Болих</button>
                <button className="sa-button prime" type="submit" disabled={busy}>Хадгалах</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </StaffPage>
  );
}
