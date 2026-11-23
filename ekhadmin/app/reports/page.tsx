"use client";

import { useEffect, useMemo, useState } from "react";
import { StaffPage } from "@/components/Shell";
import { Empty, Heading } from "@/components/Ui";
import { api } from "@/lib/api";
import {
  REPORT_COLUMN_COUNT,
  REPORT_PRESETS,
  type ReportPatient,
  downloadReport,
  filterReportRows,
  reportCounts,
  reportPresets,
} from "@/lib/reportExport";

type Log = { id: string; at?: string; actor?: string; action?: string; patientId?: string };

type ReportPayload = {
  totals: { patients: number; pending: number; completed: number; districtVisits: number };
  logs: Log[];
  patients: ReportPatient[];
  scopeLabel: string;
};

export default function ReportsPage() {
  const initial = reportPresets("thisMonth");
  const [data, setData] = useState<ReportPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState("thisMonth");
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<ReportPayload>("/api/clinics/report")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    document.body.classList.toggle("v33-report-lock", open);
    return () => document.body.classList.remove("v33-report-lock");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const rows = useMemo(() => filterReportRows(data?.patients || [], start, end), [data, start, end]);
  const counts = useMemo(() => reportCounts(rows), [rows]);
  const invalid = start > end;

  function applyPreset(key: string) {
    const next = reportPresets(key);
    setPreset(key);
    setStart(next.start);
    setEnd(next.end);
  }

  function onDownload() {
    if (!data || invalid) return;
    setBusy(true);
    try {
      downloadReport(rows, start, end, data.scopeLabel);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Excel тайлан гаргах үед алдаа гарлаа.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <StaffPage crumb="Тайлан / LOG">
      <Heading
        kicker="ДЭЛГЭРЭНГҮЙ LOG"
        title="Тайлан / LOG"
        desc="Бүртгэлийн тоон тайлан болон үйлдлийн түүх. Хугацаагаар Excel тайлан татах боломжтой."
        actions={
          <button type="button" className="primary v33-open-report" onClick={() => setOpen(true)}>
            ↓ Тайлан татах
          </button>
        }
      />
      {error ? <div className="loginerr">{error}</div> : null}
      <div className="card pad">
        <div className="statgrid" style={{ marginBottom: 12 }}>
          <div className="stat card">
            <strong>{data?.totals.patients ?? "—"}</strong>
            <small>Эхчүүд</small>
          </div>
          <div className="stat card">
            <strong>{data?.totals.pending ?? "—"}</strong>
            <small>Хүлээгдэж буй</small>
          </div>
          <div className="stat card">
            <strong>{data?.totals.completed ?? "—"}</strong>
            <small>Гүйцэтгэсэн</small>
          </div>
          <div className="stat card">
            <strong>{data?.totals.districtVisits ?? "—"}</strong>
            <small>Дүүргийн үзлэг</small>
          </div>
        </div>
        {data?.logs?.length ? (
          data.logs.map((a) => (
            <div className="listitem" key={a.id}>
              <div>
                <b>{a.action}</b>
                <small>
                  {a.actor}
                  {a.at ? ` · ${new Date(a.at).toLocaleString("mn-MN")}` : ""}
                </small>
              </div>
            </div>
          ))
        ) : (
          <Empty title="Одоогоор үйлдлийн LOG алга." />
        )}
      </div>

      {open ? (
        <div
          className="v33-report-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <section className="v33-report-dialog" role="dialog" aria-modal="true" aria-labelledby="v33-report-title">
            <div className="v33-report-head">
              <div>
                <span>ЭНХЭХ · БҮРТГЭЛИЙН ТАЙЛАН</span>
                <h2 id="v33-report-title">Жирэмсэн эхчүүдийн тайлан</h2>
                <p>Сонгосон хугацаанд шинээр бүртгэгдсэн эхийн нэгдсэн тоо, бүртгэлийн дэлгэрэнгүй</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Хаах">
                ×
              </button>
            </div>
            <div className="v33-report-body">
              <div className="v33-report-range">
                <label>Хугацаа сонгох</label>
                <div className="v33-report-presets">
                  {REPORT_PRESETS.map(([key, label]) => (
                    <button key={key} type="button" className={preset === key ? "active" : ""} onClick={() => applyPreset(key)}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="v33-report-dates">
                  <label>
                    Эхлэх огноо
                    <input
                      type="date"
                      value={start}
                      max="9999-12-31"
                      onChange={(e) => {
                        setStart(e.target.value);
                        setPreset("custom");
                      }}
                    />
                  </label>
                  <label>
                    Дуусах огноо
                    <input
                      type="date"
                      value={end}
                      max="9999-12-31"
                      onChange={(e) => {
                        setEnd(e.target.value);
                        setPreset("custom");
                      }}
                    />
                  </label>
                </div>
              </div>
              <div className="v33-report-info">
                <span>▣</span>
                <p>
                  <b>Тайланд зөвхөн тухайн хугацаанд анх бүртгэгдсэн эхчүүд орно.</b> Сарын ангилал нь бүртгэгдсэн өдрийн жирэмсний хугацаагаар тооцогдоно.
                </p>
              </div>
              {invalid ? <div className="v33-report-error">Эхлэх огноо дуусах огнооноос хойш байж болохгүй.</div> : null}
              <div className="v33-report-summary">
                <div className="v33-report-big">
                  <span>Нийт бүртгэгдсэн эх</span>
                  <strong>{counts.total}</strong>
                </div>
                <div>
                  <span>0–3 сар</span>
                  <b>{counts.m03}</b>
                </div>
                <div>
                  <span>3–6 сар</span>
                  <b>{counts.m36}</b>
                </div>
                <div>
                  <span>6 сараас дээш</span>
                  <b>{counts.m6}</b>
                </div>
              </div>
              {counts.unknown ? (
                <div className="v33-report-warning">
                  {counts.unknown} эхийн жирэмсний хугацааг тооцоход шаардлагатай огноо бүртгэгдээгүй. Нийт тоонд орсон боловч 3 ангилалд хуваарилагдаагүй.
                </div>
              ) : null}
              <div className="v33-report-sheetpreviews">
                <article>
                  <span>01</span>
                  <div>
                    <b>Нэгдсэн тайлан</b>
                    <small>Нийт болон 0–3, 3–6, 6+ сарын 3 бүлгийн тоон задаргаа</small>
                  </div>
                </article>
                <article>
                  <span>02</span>
                  <div>
                    <b>Эхийн бүртгэл</b>
                    <small>{REPORT_COLUMN_COUNT} багана · эх бүрийн бүртгэлийн болон АМ-14А-ийн мэдээлэл</small>
                  </div>
                </article>
              </div>
              <p className="v33-report-disclaimer">
                Хувийн болон эмнэлзүйн мэдээлэлтэй Excel файл. Зөвхөн хариуцсан байгууллагын зөвшөөрөгдсөн компьютерт хадгална уу. Нэвтрэх нууц үг, нууц үгийн хэш экспортлогдохгүй.
              </p>
            </div>
            <div className="v33-report-foot">
              <span>
                Харах эрх: {data?.scopeLabel || "—"} · {rows.length} бүртгэл
              </span>
              <div>
                <button type="button" className="v33-report-cancel" onClick={() => setOpen(false)}>
                  Болих
                </button>
                <button type="button" className="v33-report-download" disabled={invalid || busy} onClick={onDownload}>
                  {busy ? "Бэлтгэж байна…" : "↓ Excel татах"}
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </StaffPage>
  );
}
