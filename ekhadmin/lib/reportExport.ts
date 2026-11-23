import { shiftIso } from "@/lib/api";
import {
  AM14A_SOCIAL,
  Am14aRecord,
  EMPLOYMENT_LABEL,
  OUTCOME_LABEL,
  am14aRecord,
  testLabel,
  yesNoLabel,
} from "@/lib/am14a";

export type ReportVisit = {
  date?: string;
  provider?: string;
  weight?: string;
  bp?: string;
  note?: string;
};

export type ReportReferral = {
  dueDate?: string;
  reason?: string;
  status?: string;
};

export type ReportPatient = {
  id: string;
  code: string;
  registeredAt?: string | null;
  clinic?: string | null;
  clinicId?: string | null;
  districtId?: string | null;
  name: string;
  registrationNumber?: string | null;
  dob?: string | null;
  phone?: string | null;
  emergencyPhone?: string | null;
  appPhone?: string | null;
  address?: string | null;
  am14a?: Am14aRecord;
  lmp?: string | null;
  dueOverride?: string | null;
  gravida?: string | null;
  para?: string | null;
  previousOutcomes?: string[];
  height?: string | null;
  blood?: string | null;
  history?: string | null;
  assessmentReason?: string | null;
  riskFactors?: string[];
  employment?: {
    status?: string;
    workplace?: string;
    jobTitle?: string;
    address?: string;
    phone?: string;
  } | null;
  careExit?: {
    outcome?: string;
    date?: string;
    babyWeightGrams?: string;
    babyLength?: string;
    note?: string;
  } | null;
  visits?: ReportVisit[];
  referrals?: ReportReferral[];
};

type Cell = string | number | { v: string | number; s?: number } | null | undefined;
type SheetRow = Cell[];

export const REPORT_PRESETS: Array<[string, string]> = [
  ["thisMonth", "Энэ сар"],
  ["lastMonth", "Өмнөх сар"],
  ["thisQuarter", "Энэ улирал"],
  ["lastQuarter", "Өмнөх улирал"],
  ["thisYear", "Энэ он"],
  ["lastYear", "Өмнөх он"],
];

function ymdLocal(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function isYmd(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) && Number.isFinite(Date.parse(`${s}T12:00:00Z`));
}

function dayNumber(s?: string | null) {
  const d = String(s || "").slice(0, 10);
  if (!isYmd(d)) return null;
  const [y, m, day] = d.split("-").map(Number);
  const t = Date.UTC(y, m - 1, day);
  return new Date(t).toISOString().slice(0, 10) === d ? Math.floor(t / 86400000) : null;
}

export function reportPresets(preset: string) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const q = Math.floor(month / 3);
  let y1 = year;
  let m1 = month;
  let y2 = year;
  let m2 = month;
  if (preset === "lastMonth") {
    m1 = month - 1;
    m2 = m1;
  }
  if (preset === "thisQuarter") {
    m1 = q * 3;
    m2 = m1 + 2;
  }
  if (preset === "lastQuarter") {
    m1 = q * 3 - 3;
    m2 = m1 + 2;
  }
  if (preset === "thisYear") {
    m1 = 0;
    m2 = 11;
  }
  if (preset === "lastYear") {
    y1 = year - 1;
    y2 = year - 1;
    m1 = 0;
    m2 = 11;
  }
  const start = new Date(y1, m1, 1);
  const end = new Date(y2, m2 + 1, 0);
  return {
    start: ymdLocal(start.getFullYear(), start.getMonth() + 1, 1),
    end: ymdLocal(end.getFullYear(), end.getMonth() + 1, end.getDate()),
  };
}

export function ageAt(dob?: string | null, at?: string | null) {
  const birth = dayNumber(dob);
  const registration = dayNumber(at);
  if (birth == null || registration == null || registration < birth) return "";
  const b = new Date(birth * 86400000);
  const r = new Date(registration * 86400000);
  return (
    r.getUTCFullYear() -
    b.getUTCFullYear() -
    (r.getUTCMonth() < b.getUTCMonth() || (r.getUTCMonth() === b.getUTCMonth() && r.getUTCDate() < b.getUTCDate()) ? 1 : 0)
  );
}

export function gestationDays(p: ReportPatient) {
  const a = dayNumber(p.registeredAt);
  const b = dayNumber(p.lmp);
  return a == null || b == null || a < b || a - b > 320 ? null : a - b;
}

export function gestationBucket(p: ReportPatient) {
  const d = gestationDays(p);
  if (d === null) return { key: "unknown" as const, label: "Тодорхойгүй" };
  if (d < 98) return { key: "m03" as const, label: "0–3 сар" };
  if (d < 196) return { key: "m36" as const, label: "3–6 сар" };
  return { key: "m6" as const, label: "6 сараас дээш" };
}

export function filterReportRows(patients: ReportPatient[], start: string, end: string) {
  if (!isYmd(start) || !isYmd(end) || start > end) return [];
  return patients
    .filter((p) => {
      const dt = String(p.registeredAt || "").slice(0, 10);
      return isYmd(dt) && dt >= start && dt <= end;
    })
    .sort(
      (a, b) =>
        String(a.registeredAt || "").localeCompare(String(b.registeredAt || "")) ||
        String(a.code || a.id).localeCompare(String(b.code || b.id))
    );
}

export function reportCounts(rows: ReportPatient[]) {
  const out = { total: rows.length, m03: 0, m36: 0, m6: 0, unknown: 0 };
  rows.forEach((p) => {
    out[gestationBucket(p).key] += 1;
  });
  return out;
}

function clinicVisit(p: ReportPatient) {
  return (p.visits || []).find((v) => v.provider === "clinic") || (p.visits || [])[0];
}

function enumLabel(val: string | undefined, labels: Record<string, string>) {
  return labels[val || ""] || val || "";
}

const COLUMNS: Array<[string, (p: ReportPatient, i: number) => string | number]> = [
  ["Д/д", (_p, i) => i + 1],
  ["Эхийн ID", (p) => p.code || p.id],
  ["Бүртгэсэн огноо", (p) => p.registeredAt || ""],
  ["Хороо", (p) => p.clinic || ""],
  ["Хорооны код", (p) => p.clinicId || ""],
  ["Дүүргийн код", (p) => p.districtId || ""],
  ["Эхийн овог нэр", (p) => p.name],
  ["Регистрийн дугаар", (p) => p.registrationNumber || ""],
  ["Нас (бүртгэлд)", (p) => am14aRecord(p).amAge || String(ageAt(p.dob, p.registeredAt) || "")],
  ["Төрсөн өдөр", (p) => p.dob || ""],
  ["Холбоо барих утас", (p) => p.phone || ""],
  ["Яаралтай холбоо барих дугаар", (p) => p.emergencyPhone || ""],
  ["Эхийн аппын утас", (p) => p.appPhone || ""],
  ["Тогтмол хаяг", (p) => p.address || ""],
  ["Эмнэлгийн код", (p) => am14aRecord(p).amHospitalCode || ""],
  ["Бүртгэлд жирэмсний хугацаа (хоног)", (p) => gestationDays(p) ?? ""],
  ["Бүртгэлд жирэмсний хугацаа (долоо хоног)", (p) => (gestationDays(p) == null ? "" : Math.floor((gestationDays(p) as number) / 7))],
  ["Жирэмсний хугацааны бүлэг", (p) => gestationBucket(p).label],
  ["Сүүлийн сарын тэмдэг", (p) => p.lmp || ""],
  ["Төрөх тооцоолсон өдөр", (p) => p.dueOverride || (p.lmp && isYmd(p.lmp) ? shiftIso(p.lmp, 280) : "")],
  ["Хяналтын эхний үзлэгийн өдөр", (p) => clinicVisit(p)?.date || ""],
  ["Хяналтад орсон хэлбэр", (p) => enumLabel(am14aRecord(p).amEntryType, { new: "Шинээр", transferred: "Шилжиж ирсэн" })],
  ["Шилжиж ирсэн өдөр", (p) => am14aRecord(p).amTransferInDate || ""],
  ["Жирэмсний тоо", (p) => p.gravida || am14aRecord(p).amPregnancyOrder || ""],
  ["Өмнөх төрөлтийн тоо", (p) => p.para || ""],
  ["Өмнөх гүйцэд төрөлт", (p) => am14aRecord(p).amTermBirths || ""],
  ["Өмнөх дутуу төрөлт", (p) => am14aRecord(p).amPretermBirths || ""],
  ["Өмнөх үр хөндөлт", (p) => am14aRecord(p).amAbortions || ""],
  ["Өмнөх зулбалт", (p) => am14aRecord(p).amMiscarriages || ""],
  ["Өмнөх жирэмслэлтийн үр дүн", (p) => (p.previousOutcomes || []).map((x) => OUTCOME_LABEL[x] || x).join(", ")],
  ["Өндөр (см)", (p) => p.height || ""],
  ["Жин (кг)", (p) => clinicVisit(p)?.weight || ""],
  ["Даралт (мм.муб)", (p) => clinicVisit(p)?.bp || ""],
  ["Резус / цусны бүлэг", (p) => p.blood || ""],
  ["Өмнөх өвчин, жирэмсний түүх", (p) => p.history || ""],
  ["Анхны үзлэгийн тэмдэглэл", (p) => clinicVisit(p)?.note || ""],
  ["Эрсдэлийн үнэлгээний тайлбар", (p) => p.assessmentReason || ""],
  ["Эрсдэлийн А/Б/В/Г хүчин зүйл", (p) => (p.riskFactors || []).join(", ")],
  ["Ажил эрхлэлтийн төлөв", (p) => EMPLOYMENT_LABEL[p.employment?.status || ""] || p.employment?.status || ""],
  ["Ажлын газрын нэр", (p) => p.employment?.workplace || ""],
  ["Албан тушаал", (p) => p.employment?.jobTitle || ""],
  ["Ажлын газрын хаяг", (p) => p.employment?.address || ""],
  ["Ажлын газрын утас", (p) => p.employment?.phone || ""],
  ["ХДХВ", (p) => testLabel(am14aRecord(p).amHIV)],
  ["Тэмбүү", (p) => testLabel(am14aRecord(p).amSyphilis)],
  ["В гепатит", (p) => testLabel(am14aRecord(p).amHepB)],
  ["С гепатит", (p) => testLabel(am14aRecord(p).amHepC)],
  ["Заг хүйтэн", (p) => testLabel(am14aRecord(p).amGonorrhea)],
  ["Трихомониаз", (p) => testLabel(am14aRecord(p).amTrichomonas)],
  ["Хөгжлийн бэрхшээл", (p) => yesNoLabel(am14aRecord(p).amDisability)],
  ["Хөгжлийн бэрхшээлийн тэмдэглэл", (p) => am14aRecord(p).amDisabilityNote || ""],
  ["Хамтрагчтай эсэх", (p) => yesNoLabel(am14aRecord(p).amPartner)],
  [
    "Нийгмийн хүчин зүйлс",
    (p) =>
      (am14aRecord(p).amSocial || [])
        .map((code) => AM14A_SOCIAL.find(([c]) => c === code)?.[1] || code)
        .join(", "),
  ],
  ["Сургалтад хамрагдсан өдөр", (p) => am14aRecord(p).amEducationDate || ""],
  ["Хавантай холбоотой хяналт", (p) => yesNoLabel(am14aRecord(p).amEdemaFollowup)],
  ["Мэргэжлийн эмчийн хяналт (тайлбар)", (p) => am14aRecord(p).amSpecialistDiagnosis || ""],
  ["36 долоо хоногоос гэрийн эргэлт", (p) => am14aRecord(p).amHomeVisit36Date || ""],
  ["Төрсний дараах хяналтад орсон өдөр", (p) => am14aRecord(p).amPostpartumCareDate || ""],
  ["Шилжсэн өдөр", (p) => am14aRecord(p).amTransferredOutDate || ""],
  ["Төрсний дараах ЖСАХ хэрэглэсэн өдөр", (p) => am14aRecord(p).amContraceptionDate || ""],
  ["Хяналтын төлөв", (p) => (p.careExit?.outcome ? OUTCOME_LABEL[p.careExit.outcome] || p.careExit.outcome : "Хяналтад байгаа")],
  ["Хяналтаас гарсан өдөр", (p) => p.careExit?.date || ""],
  ["Хүүхдийн жин (гр)", (p) => p.careExit?.babyWeightGrams || ""],
  ["Хүүхдийн урт (см)", (p) => p.careExit?.babyLength || ""],
  ["Хяналтаас гарсан тэмдэглэл", (p) => p.careExit?.note || ""],
  ["Дүүрэгт илгээх хугацаа", (p) => p.referrals?.[0]?.dueDate || ""],
  ["Дүүрэгт илгээх шалтгаан", (p) => p.referrals?.[0]?.reason || ""],
  ["Дүүрэгт ирсэн төлөв", (p) => p.referrals?.[0]?.status || ""],
];

export const REPORT_COLUMN_COUNT = COLUMNS.length;

function xmlEscape(s: unknown) {
  return String(s ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[ch] || ch));
}

function colName(n: number) {
  let res = "";
  let x = n;
  while (x > 0) {
    x -= 1;
    res = String.fromCharCode(65 + (x % 26)) + res;
    x = Math.floor(x / 26);
  }
  return res;
}

const XLSX_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="5"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="16"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="13"/><color rgb="FF127565"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF63798F"/><name val="Arial"/></font></fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF157C6B"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF243B53"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEAF8F3"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF6F9FC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="hair"><color rgb="FFDFE9EB"/></left><right style="hair"><color rgb="FFDFE9EB"/></right><top style="hair"><color rgb="FFDFE9EB"/></top><bottom style="hair"><color rgb="FFDFE9EB"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="4" fillId="5" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function xlsxSheet(rows: SheetRow[], widths: number[], merges: string[] = [], freeze = 0, filterRow = 0) {
  const maxCols = Math.max(1, ...rows.map((x) => x.length));
  const lastRow = Math.max(1, rows.length);
  const lastCol = colName(maxCols);
  let colDefs = widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join("");
  if (widths.length < maxCols) colDefs += `<col min="${widths.length + 1}" max="${maxCols}" width="23" customWidth="1"/>`;
  const xmlrows = rows
    .map((cells, r) => {
      const ht = r === 0 ? ' ht="31" customHeight="1"' : r === 3 ? ' ht="35" customHeight="1"' : "";
      const inner = cells
        .map((c, i) => {
          if (c === null || c === undefined || c === "") return "";
          const ref = `${colName(i + 1)}${r + 1}`;
          const x: { v: string | number; s?: number } =
            typeof c === "object" && c !== null && "v" in c ? { v: c.v as string | number, s: c.s } : { v: c as string | number };
          const s = Number(x.s || 0);
          if (typeof x.v === "number" && Number.isFinite(x.v)) return `<c r="${ref}" s="${s || 5}" t="n"><v>${x.v}</v></c>`;
          return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(x.v)}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}"${ht}>${inner}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${lastCol}${lastRow}"/><sheetViews><sheetView workbookViewId="0">${freeze ? `<pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/>` : ""}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${colDefs}</cols><sheetData>${xmlrows}</sheetData>${filterRow ? `<autoFilter ref="A${filterRow}:${lastCol}${lastRow}"/>` : ""}${merges.length ? `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>` : ""}</worksheet>`;
}

function zipFiles(entries: Array<[string, string]>) {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let position = 0;
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let i = 0; i < 8; i += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc = (buf: Uint8Array) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const u16 = (dv: DataView, o: number, v: number) => dv.setUint16(o, v, true);
  const u32 = (dv: DataView, o: number, v: number) => dv.setUint32(o, v >>> 0, true);
  for (const [path, text] of entries) {
    const name = enc.encode(path);
    const data = enc.encode(text);
    const hash = crc(data);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    u32(lv, 0, 0x04034b50);
    u16(lv, 4, 20);
    u16(lv, 6, 0x800);
    u16(lv, 8, 0);
    u16(lv, 10, 0);
    u16(lv, 12, 0);
    u32(lv, 14, hash);
    u32(lv, 18, data.length);
    u32(lv, 22, data.length);
    u16(lv, 26, name.length);
    u16(lv, 28, 0);
    local.set(name, 30);
    chunks.push(local, data);
    const cen = new Uint8Array(46 + name.length);
    const dv = new DataView(cen.buffer);
    u32(dv, 0, 0x02014b50);
    u16(dv, 4, 20);
    u16(dv, 6, 20);
    u16(dv, 8, 0x800);
    u16(dv, 10, 0);
    u16(dv, 12, 0);
    u16(dv, 14, 0);
    u32(dv, 16, hash);
    u32(dv, 20, data.length);
    u32(dv, 24, data.length);
    u16(dv, 28, name.length);
    u16(dv, 30, 0);
    u16(dv, 32, 0);
    u16(dv, 34, 0);
    u16(dv, 36, 0);
    u32(dv, 38, 0);
    u32(dv, 42, position);
    cen.set(name, 46);
    central.push(cen);
    position += local.length + data.length;
  }
  const centralLength = central.reduce((s, a) => s + a.length, 0);
  const end = new Uint8Array(22);
  const dv = new DataView(end.buffer);
  u32(dv, 0, 0x06054b50);
  u16(dv, 4, 0);
  u16(dv, 6, 0);
  u16(dv, 8, entries.length);
  u16(dv, 10, entries.length);
  u32(dv, 12, centralLength);
  u32(dv, 16, position);
  u16(dv, 20, 0);
  return new Blob([...chunks, ...central, end] as BlobPart[], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export function buildReportWorkbook(rows: ReportPatient[], start: string, end: string, scopeLabel: string) {
  const c = reportCounts(rows);
  const period = `${start} — ${end}`;
  const groupCount = [c.total, c.m03, c.m36, c.m6];
  const notes = c.unknown
    ? `Жирэмсний хугацаа тодорхойгүй: ${c.unknown} (нийт дүн багтсан)`
    : "Бүлгийн тоонуудын нийлбэр = нийт бүртгэл";
  const s1: SheetRow[] = [
    [{ v: "ЖИРЭМСЭН ЭХЧҮҮДИЙН БҮРТГЭЛИЙН ТАЙЛАН", s: 1 }],
    [{ v: `Тайлангийн хугацаа: ${period}`, s: 4 }],
    [{ v: "Эх бүрийг бүртгэсэн өдрөөр тооцсон · эмчийн нэрээр задлаагүй", s: 4 }],
    ["Нийт бүртгэгдсэн", "0–3 сар", "3–6 сар", "6 сараас дээш"].map((v) => ({ v, s: 2 })),
    groupCount.map((v) => ({ v, s: 3 })),
    [],
    [{ v: "Ангиллын аргачлал", s: 4 }],
    [{ v: "0–3 сар: 0–13 долоо хоног 6 өдөр · 3–6 сар: 14–27 долоо хоног 6 өдөр · 6 сараас дээш: 28 долоо хоногоос", s: 4 }],
    [{ v: notes, s: 4 }],
    [{ v: `Харьяа: ${scopeLabel} · Нийт ${rows.length} эх`, s: 4 }],
    [{ v: "Эх сурвалж: ЭнхЭх Web Admin-ийн бүртгэлийн өгөгдөл", s: 4 }],
  ];
  const labels = COLUMNS.map(([name]) => ({ v: name, s: 2 }));
  const detailRows = rows.map((p, i) =>
    COLUMNS.map(([, fn]) => {
      let value: string | number = "";
      try {
        value = fn(p, i);
      } catch {
        value = "";
      }
      if (Array.isArray(value)) value = value.join(", ");
      if (value === null || value === undefined) value = "";
      return { v: value, s: i % 2 === 0 ? 5 : 6 };
    })
  );
  const s2: SheetRow[] = [
    [{ v: "ЭХИЙН БҮРТГЭЛ · ДЭЛГЭРЭНГҮЙ МЭДЭЭЛЭЛ", s: 1 }],
    [{ v: `Тайлангийн хугацаа: ${period}`, s: 4 }],
    [{ v: "Нууц үг, хэш, нэвтрэх токен ороогүй. Хувийн мэдээллийг хамгаална уу.", s: 4 }],
    labels,
    ...detailRows,
  ];
  const sheet1 = xlsxSheet(s1, [27, 22, 22, 25], ["A1:D1", "A2:D2", "A3:D3", "A7:D7", "A8:D8", "A9:D9", "A10:D10", "A11:D11"], 4, 0);
  const sheet2 = xlsxSheet(
    s2,
    COLUMNS.map(([name], i) => (i === 0 ? 8 : Math.max(15, Math.min(36, Math.round(name.length * 1.28) + 5)))),
    [`A1:${colName(labels.length)}1`, `A2:${colName(labels.length)}2`, `A3:${colName(labels.length)}3`],
    4,
    4
  );
  const content = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
  const rel = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const wb = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="Нэгдсэн тайлан" sheetId="1" r:id="rId1"/><sheet name="Эхийн бүртгэл" sheetId="2" r:id="rId2"/></sheets></workbook>`;
  const wbr = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  return zipFiles([
    ["[Content_Types].xml", content],
    ["_rels/.rels", rel],
    ["xl/workbook.xml", wb],
    ["xl/_rels/workbook.xml.rels", wbr],
    ["xl/styles.xml", XLSX_STYLES],
    ["xl/worksheets/sheet1.xml", sheet1],
    ["xl/worksheets/sheet2.xml", sheet2],
  ]);
}

export function downloadReport(rows: ReportPatient[], start: string, end: string, scopeLabel: string) {
  const blob = buildReportWorkbook(rows, start, end, scopeLabel);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `EnkhEkh_Jiremsen_${start}_${end}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
