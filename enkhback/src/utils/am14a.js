const AM14A_KEYS = [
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
];

const AM14A_SOCIAL = ["partnerSupport", "underage", "alcohol", "tobacco", "stress"];
const LONG_KEYS = new Set(["amDisabilityNote", "amSpecialistDiagnosis", "amContraceptionNote"]);

function sanitizeAm14a(raw, actor) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = {};
  for (const key of AM14A_KEYS) {
    const max = LONG_KEYS.has(key) ? 700 : 80;
    out[key] = String(src[key] ?? "").trim().slice(0, max);
  }
  const social = Array.isArray(src.amSocial) ? src.amSocial : [];
  out.amSocial = social.map(String).filter((code) => AM14A_SOCIAL.includes(code));
  out.updatedAt = new Date().toISOString();
  out.updatedBy = String(actor || "").slice(0, 160);
  return out;
}

function sanitizeRiskFactors(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map(String).filter((x) => /^[А-ЯA-ZЁӨҮ]\|\d+$/.test(x)).slice(0, 40);
}

module.exports = { AM14A_KEYS, AM14A_SOCIAL, sanitizeAm14a, sanitizeRiskFactors };
