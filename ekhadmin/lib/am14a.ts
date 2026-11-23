export const AM14A_TESTS = [
  ["amHepB", "Вируст гепатит В · шинжилгээний үр дүн (№22)"],
  ["amHepC", "Вируст гепатит С · шинжилгээний үр дүн (№23)"],
  ["amHIV", "ХДХВ · шинжилгээний үр дүн (№24)"],
  ["amSyphilis", "Тэмбүү · шинжилгээний үр дүн (№25)"],
  ["amGonorrhea", "Заг хүйтэн · шинжилгээний үр дүн (№26)"],
  ["amTrichomonas", "Трихомониаз · шинжилгээний үр дүн (№27)"],
] as const;

export const AM14A_SOCIAL = [
  ["partnerSupport", "Нийгмийн / гэр бүлийн дэмжлэг дутмаг"],
  ["underage", "Насанд хүрээгүй"],
  ["alcohol", "Архины хэрэглээ"],
  ["tobacco", "Тамхины хэрэглээ"],
  ["stress", "Стресс, сэтгэлзүйн ачаалал"],
] as const;

export const AM14A_KEYS = [
  "amHospitalCode",
  "amAge",
  "amEntryType",
  "amTransferInDate",
  "amPregnancyOrder",
  "amTermBirths",
  "amPretermBirths",
  "amAbortions",
  "amMiscarriages",
  "amTransferredOutDate",
  "amPostpartumCareDate",
  "amHepB",
  "amHepC",
  "amHIV",
  "amSyphilis",
  "amGonorrhea",
  "amTrichomonas",
  "amDisability",
  "amDisabilityNote",
  "amPartner",
  "amEducationDate",
  "amEdemaFollowup",
  "amSpecialistDiagnosis",
  "amHomeVisit36Date",
  "amContraceptionDate",
  "amContraceptionNote",
] as const;

export type Am14aKey = (typeof AM14A_KEYS)[number];

export type Am14aRecord = Partial<Record<Am14aKey, string>> & {
  amSocial?: string[];
  updatedAt?: string;
  updatedBy?: string;
};

export const OUTCOME_LABEL: Record<string, string> = {
  term: "Гүйцэд",
  preterm: "Дутуу",
  termination: "Үр хөндсөн",
  miscarriage: "Зулбсан",
};

export const EMPLOYMENT_LABEL: Record<string, string> = {
  employed: "Ажил эрхэлдэг",
  self: "Хувиараа хөдөлмөр эрхэлдэг",
  unemployed: "Ажил эрхэлдэггүй",
  student: "Суралцдаг",
  other: "Бусад",
};

export function collectAm14a(f: FormData): Am14aRecord {
  const v = (k: string) => String(f.get(k) || "").trim();
  const out: Am14aRecord = {};
  for (const key of AM14A_KEYS) out[key] = v(key);
  const allowed = new Set<string>(AM14A_SOCIAL.map(([code]) => code));
  out.amSocial = f.getAll("amSocial").map(String).filter((code) => allowed.has(code));
  return out;
}

export function ageFromDob(dob: string, at = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return "";
  const birth = new Date(`${dob}T12:00:00`);
  if (!Number.isFinite(birth.getTime())) return "";
  let years = at.getFullYear() - birth.getFullYear();
  if (at.getMonth() < birth.getMonth() || (at.getMonth() === birth.getMonth() && at.getDate() < birth.getDate())) years -= 1;
  return years >= 0 && years < 100 ? String(years) : "";
}

export function am14aRecord(p: unknown): Am14aRecord {
  if (!p || typeof p !== "object") return {};
  const rec = (p as { am14a?: unknown }).am14a;
  return rec && typeof rec === "object" ? (rec as Am14aRecord) : {};
}

export function testLabel(val?: string) {
  return ({ positive: "Эерэг (+)", negative: "Сөрөг (−)", pending: "Хариу хүлээгдэж буй" } as Record<string, string>)[val || ""] || val || "";
}

export function yesNoLabel(val?: string) {
  return ({ yes: "Тийм", no: "Үгүй" } as Record<string, string>)[val || ""] || val || "";
}
