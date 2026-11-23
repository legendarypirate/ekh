const { gestation, dueDate } = require("./dates");

function publicPatient(p, extras = {}) {
  const { forMom, ...rest } = extras;
  const json = p.toJSON ? p.toJSON() : p;
  delete json.appPasswordHash;
  let clinic = json.clinic;
  if (clinic && typeof clinic === "object") clinic = clinic.name || clinic.organization || "";
  const out = {
    ...json,
    clinic: clinic || json.clinicId || "",
    gestation: json.lmp ? gestation(json.lmp, json.dueOverride) : null,
    dueDate: json.lmp ? dueDate(json.lmp, json.dueOverride) : null,
    am14a: json.am14a && typeof json.am14a === "object" ? json.am14a : {},
    riskFactors: Array.isArray(json.riskFactors) ? json.riskFactors : [],
    ...rest,
  };
  if (forMom) {
    delete out.am14a;
    delete out.riskFactors;
    delete out.assessmentReason;
  }
  return out;
}

function publicAccount(a, clinicIds = []) {
  const json = a.toJSON ? a.toJSON() : a;
  delete json.passwordHash;
  return { ...json, clinicIds };
}

module.exports = { publicPatient, publicAccount };
