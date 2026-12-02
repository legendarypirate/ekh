"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { StaffPage } from "@/components/Shell";
import { api } from "@/lib/api";

type Clinic = { id: string; name: string; ward: string; districtId: string; districtName?: string; active: boolean };
type Account = { id: string; name: string; username: string; role: string; districtId?: string; clinicIds?: string[]; active: boolean };

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState<Account[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [takenUsernames, setTakenUsernames] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [districtId, setDistrictId] = useState("SBD");

  const districts = useMemo(
    () => [...new Set(clinics.map((c) => c.districtId).filter(Boolean))],
    [clinics]
  );
  const assignable = useMemo(
    () => clinics.filter((c) => c.active && c.districtId === districtId),
    [clinics, districtId]
  );

  async function load() {
    const [a, c] = await Promise.all([
      api<{ accounts: Account[] }>("/api/clinics/accounts"),
      api<{ clinics: Clinic[] }>("/api/clinics"),
    ]);
    setDoctors(a.accounts.filter((x) => x.role === "district"));
    setTakenUsernames(a.accounts.map((x) => x.username.toLowerCase()));
    setClinics(c.clinics);
    const firstDistrict = c.clinics[0]?.districtId;
    if (firstDistrict) setDistrictId((prev) => (c.clinics.some((x) => x.districtId === prev) ? prev : firstDistrict));
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const username = String(f.get("username") || "").trim().toLowerCase();
    const clinicIds = f.getAll("clinicIds").map(String);
    if (takenUsernames.includes(username)) {
      setFormError("Энэ нэвтрэх нэр ашиглагдаж байна.");
      return;
    }
    if (!clinicIds.length) {
      setFormError("Энэ эмчид хамгийн багадаа нэг хороо онооно уу.");
      return;
    }
    setBusy(true);
    setFormError(null);
    setError(null);
    try {
      await api("/api/clinics/accounts", {
        method: "POST",
        body: JSON.stringify({
          username,
          name: f.get("name"),
          password: f.get("password"),
          districtId,
          clinicIds,
        }),
      });
      setOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Хадгалж чадсангүй.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <StaffPage crumb="Дүүргийн эмч нар">
      <div className="sa-head">
        <div>
          <div className="sa-eyebrow">ДҮҮРГИЙН ЭМЧ</div>
          <h1>Дүүргийн эмч нар</h1>
          <p>Эмч бүрт хариуцах хороог оноож, нэвтрэх эрх үүсгэнэ.</p>
        </div>
        <button className="sa-button prime" type="button" onClick={() => { setFormError(null); setOpen(true); }}>＋ Эмч нэмэх</button>
      </div>
      {error ? <div className="loginerr">{error}</div> : null}
      {doctors.length === 0 ? (
        <div className="sa-card sa-pad sa-empty">Дүүргийн эмчийн эрх алга.</div>
      ) : (
        <div className="sa-doctor-grid">
          {doctors.map((d) => (
            <article className="sa-card sa-doctor" key={d.id}>
              <div className="sa-doc-top">
                <div className="sa-doc-avatar">{d.name.slice(0, 1)}</div>
                <span className={`sa-status ${d.active ? "on" : "off"}`}>{d.active ? "Идэвхтэй" : "Идэвхгүй"}</span>
              </div>
              <h2>{d.name}</h2>
              <p><code>{d.username}</code> · {d.districtId}</p>
              <div className="sa-doc-label">ХАРИУЦСАН ХОРОО</div>
              <div className="sa-ward-chips">
                {(d.clinicIds || []).map((id) => {
                  const c = clinics.find((x) => x.id === id);
                  return <span key={id}>{c?.name || id}</span>;
                })}
              </div>
            </article>
          ))}
        </div>
      )}
      {open ? (
        <div className="sa-overlay" onClick={() => !busy && setOpen(false)}>
          <div className="sa-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sa-modal-head">
              <div><h2>Шинэ дүүргийн эмч</h2><p>Хамгийн багадаа нэг хороо онооно.</p></div>
              <button className="sa-x" type="button" onClick={() => setOpen(false)} disabled={busy}>✕</button>
            </div>
            <form className="sa-modal-body" onSubmit={create} autoComplete="off">
              <input type="text" name="prevent_autofill" autoComplete="username" hidden readOnly tabIndex={-1} />
              <input type="password" name="prevent_autofill_pw" autoComplete="current-password" hidden readOnly tabIndex={-1} />
              {formError ? <div className="loginerr">{formError}</div> : null}
              <div className="sa-form-grid">
                <div className="sa-field"><label>Нэр</label><input name="name" required autoComplete="off" /></div>
                <div className="sa-field"><label>Нэвтрэх нэр</label><input name="username" required autoComplete="off" placeholder="Жишээ: duureg2" /></div>
                <div className="sa-field">
                  <label>Дүүрэг</label>
                  <select name="districtId" value={districtId} onChange={(e) => setDistrictId(e.target.value)} required>
                    {(districts.length ? districts : [districtId]).map((id) => (
                      <option key={id} value={id}>{id}</option>
                    ))}
                  </select>
                </div>
                <div className="sa-field"><label>Нууц үг</label><input type="password" name="password" minLength={8} required autoComplete="new-password" /></div>
              </div>
              <div className="sa-choose-title">Хороо оноох</div>
              <div className="sa-assign-grid">
                {assignable.length === 0 ? (
                  <div className="sa-empty">Энэ дүүрэгт идэвхтэй хороо алга.</div>
                ) : assignable.map((c) => (
                  <label className="sa-select-ward" key={c.id}>
                    <input type="checkbox" name="clinicIds" value={c.id} />
                    <div><strong>{c.name}</strong><small>{c.id}</small></div>
                  </label>
                ))}
              </div>
              <div className="sa-formfoot">
                <button className="sa-button" type="button" onClick={() => setOpen(false)} disabled={busy}>Болих</button>
                <button className="sa-button prime" type="submit" disabled={busy}>{busy ? "Хадгалж байна…" : "Хадгалах"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </StaffPage>
  );
}
