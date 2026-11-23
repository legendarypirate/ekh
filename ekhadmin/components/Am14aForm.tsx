"use client";

import { FormEvent, useMemo, useState } from "react";
import { AM14A_SOCIAL, AM14A_TESTS, Am14aRecord, OUTCOME_LABEL, am14aRecord, collectAm14a } from "@/lib/am14a";
import { api, daysBetween, pretty, shiftIso, type Patient } from "@/lib/api";

type Rec = Am14aRecord;

function Field({
  name,
  label,
  value = "",
  type = "text",
  maxLength,
  min,
  max,
  wide,
  hint,
}: {
  name: string;
  label: string;
  value?: string;
  type?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  wide?: boolean;
  hint?: string;
}) {
  return (
    <label className={`am14-field${wide ? " am14-wide" : ""}`}>
      <span>{label}</span>
      {type === "textarea" ? (
        <textarea name={name} defaultValue={value} maxLength={maxLength} rows={3} placeholder={hint} />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={value}
          maxLength={maxLength}
          min={min}
          max={max}
          step={type === "number" ? 1 : undefined}
          inputMode={type === "number" ? "numeric" : undefined}
          placeholder={hint}
        />
      )}
    </label>
  );
}

function SelectField({
  name,
  label,
  value = "",
  options,
}: {
  name: string;
  label: string;
  value?: string;
  options: Array<[string, string]>;
}) {
  return (
    <label className="am14-field">
      <span>{label}</span>
      <select name={name} defaultValue={value}>
        {options.map(([v, t]) => (
          <option key={`${name}-${v}`} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Am14aPregnancyFields({ rec = {} }: { rec?: Rec }) {
  return (
    <div className="am14-grid">
      <SelectField
        name="amEntryType"
        label="Хяналтад орсон төрөл (№7–8)"
        value={rec.amEntryType || "new"}
        options={[
          ["new", "Шинээр орсон"],
          ["transferred", "Шилжиж ирсэн"],
        ]}
      />
      <Field name="amTransferInDate" label="Шилжиж ирсэн огноо (хэрэв тийм бол)" type="date" value={rec.amTransferInDate} />
      <Field name="amPregnancyOrder" label="Хэд дэх жирэмслэлт (№10)" type="number" min={0} max={99} value={rec.amPregnancyOrder} />
      <Field name="amTermBirths" label="Өмнө гүйцэд төрсөн тоо (№11)" type="number" min={0} max={99} value={rec.amTermBirths} />
      <Field name="amPretermBirths" label="Өмнө дутуу төрсөн тоо (№12)" type="number" min={0} max={99} value={rec.amPretermBirths} />
      <Field name="amAbortions" label="Өмнөх үр хөндөлтийн тоо (№13)" type="number" min={0} max={99} value={rec.amAbortions} />
      <Field name="amMiscarriages" label="Өмнөх зулбалтын тоо (№14)" type="number" min={0} max={99} value={rec.amMiscarriages} />
    </div>
  );
}

export function Am14aLabSection({ rec = {} }: { rec?: Rec }) {
  return (
    <section className="card pad form-section am14-form">
      <h2 className="section-title">
        <span className="index">07</span> АМ-14А · Шинжилгээний үр дүн
      </h2>
      <p className="am14-desc">
        №22–27 · Хариу гараагүй бол “Бүртгээгүй” эсвэл “Хариу хүлээгдэж буй” гэж үлдээнэ. Эерэг, сөрөг үр дүнг таамаглаж бөглөхгүй.
      </p>
      <div className="am14-tests">
        {AM14A_TESTS.map(([key, label]) => (
          <div className="am14-test" key={key}>
            <b>{label}</b>
            <SelectField
              name={key}
              label="Үр дүн"
              value={rec[key] || ""}
              options={[
                ["", "— Бүртгээгүй —"],
                ["pending", "Хариу хүлээгдэж буй"],
                ["positive", "Эерэг (+)"],
                ["negative", "Сөрөг (−)"],
              ]}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

export function Am14aExtraSection({ rec = {} }: { rec?: Rec }) {
  return (
    <section className="card pad form-section am14-form">
      <h2 className="section-title">
        <span className="index">08</span> АМ-14А · Нэмэлт асуумж ба хяналт
      </h2>
      <div className="am14-grid">
        <SelectField
          name="amDisability"
          label="Хөгжлийн бэрхшээлтэй эсэх (№28)"
          value={rec.amDisability || ""}
          options={[
            ["", "— Бүртгээгүй —"],
            ["yes", "Тийм"],
            ["no", "Үгүй"],
          ]}
        />
        <SelectField
          name="amPartner"
          label="Гэр бүлийн байдал (№30)"
          value={rec.amPartner || ""}
          options={[
            ["", "— Бүртгээгүй —"],
            ["yes", "Нөхөр / хамтрагчтай"],
            ["no", "Нөхөр / хамтрагчгүй"],
          ]}
        />
        <Field name="amDisabilityNote" label="Хөгжлийн бэрхшээлийн талаарх эмчийн нэмэлт тэмдэглэл" type="textarea" maxLength={700} value={rec.amDisabilityNote} wide />
      </div>
      <div className="am14-checkbox-grid">
        <strong>Нийгмийн хүчин зүйлс (№30)</strong>
        <div>
          {AM14A_SOCIAL.map(([code, label]) => (
            <label key={code}>
              <input type="checkbox" name="amSocial" value={code} defaultChecked={(rec.amSocial || []).includes(code)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="am14-divider" />
      <div className="am14-grid">
        <Field name="amEducationDate" label="Сургалтад хамрагдсан огноо (№31)" type="date" value={rec.amEducationDate} />
        <SelectField
          name="amEdemaFollowup"
          label="Хавантай холбоотой хяналт (маягтын №32)"
          value={rec.amEdemaFollowup || ""}
          options={[
            ["", "— Бүртгээгүй —"],
            ["yes", "Тийм"],
            ["no", "Үгүй"],
          ]}
        />
        <Field name="amHomeVisit36Date" label="36 долоо хоногоос гэрээр эргэсэн огноо (№34)" type="date" value={rec.amHomeVisit36Date} />
        <Field name="amPostpartumCareDate" label="Төрсний дараа хяналтад орсон өдөр (№21)" type="date" value={rec.amPostpartumCareDate} />
        <Field name="amTransferredOutDate" label="Өөр байгууллага руу шилжсэн өдөр (№19)" type="date" value={rec.amTransferredOutDate} />
        <Field name="amContraceptionDate" label="Төрсний дараах ЖСАХ хэрэглэсэн огноо (№36)" type="date" value={rec.amContraceptionDate} />
        <Field
          name="amSpecialistDiagnosis"
          label="Эмэгтэйчүүдийн эмчийн хяналтад байгаа шалтгаан / онош (№33)"
          type="textarea"
          maxLength={700}
          hint="Мэргэжлийн эмчийн хяналтын үндэслэл"
          value={rec.amSpecialistDiagnosis}
          wide
        />
      </div>
      <div className="am14-info">
        Маягтын бусад талбарууд одоогийн 01–06 хэсэгтэй холбогдсон: нэр/регистр/нас/хаяг, сарын тэмдэг/төрөх тооцоо, анхны үзлэг, өмнөх жирэмслэлтийн үр дүн, ажлын газар, төрөлт ба хяналтаас гарах огноо, утас.
      </div>
    </section>
  );
}

function mappedRows(p: Patient): Array<[string, string]> {
  const x = am14aRecord(p);
  const visits = (p.visits || []) as Array<{ provider?: string; date?: string }>;
  const first = visits.find((v) => v.provider === "clinic") || visits[0];
  const fdate = String(first?.date || p.registeredAt || "");
  const lmp = String(p.lmp || "");
  const calculated =
    fdate && lmp
      ? `${Math.max(0, Math.floor(daysBetween(lmp, fdate) / 7))} долоо хоног ${Math.max(0, daysBetween(lmp, fdate) % 7)} өдөр`
      : "—";
  const exit = (p.careExit || {}) as { outcome?: string; date?: string };
  const outcome = exit.outcome ? OUTCOME_LABEL[exit.outcome] || exit.outcome : "Хяналтад байгаа";
  const emp = (p.employment || {}) as { workplace?: string; phone?: string };
  return [
    ["Эмнэлгийн нэр (дээд хэсэг)", String(p.clinic || "")],
    ["Эмнэлгийн код (дээд хэсэг)", x.amHospitalCode || ""],
    ["№2 Эхийн овог, нэр / регистр", `${p.name} · ${p.registrationNumber || ""}`],
    ["№3 Нас", x.amAge || ""],
    ["№4 Тогтмол хаяг", String(p.address || "")],
    ["№5 Сүүлийн сарын тэмдэг", lmp],
    ["№6 Төрөх хугацаа", String(p.dueOverride || p.dueDate || (lmp ? shiftIso(lmp, 280) : ""))],
    ["№7/8 Хяналтад орсон өдөр / төрөл", `${fdate} · ${x.amEntryType === "transferred" ? "Шилжиж ирсэн" : "Шинээр орсон"}`],
    ["№9 Хяналтад орох үеийн жирэмсний хугацаа", calculated],
    ["№10 Хэд дэх жирэмслэлт", x.amPregnancyOrder || ""],
    ["№11/12 Гүйцэд/дутуу төрөлт", `${x.amTermBirths || "—"} / ${x.amPretermBirths || "—"}`],
    ["№13/14 Үр хөндөлт/зулбалт", `${x.amAbortions || "—"} / ${x.amMiscarriages || "—"}`],
    ["№15–18 Хяналтаас гарсан үр дүн", outcome],
    ["№17/18 Үр хөндсөн/зулбасан өдөр", ["termination", "miscarriage"].includes(exit.outcome || "") ? pretty(exit.date) : "—"],
    ["№20/35 Амаржсан огноо", ["term", "preterm"].includes(exit.outcome || "") ? pretty(exit.date) : "—"],
    ["№29 Ажлын газар, утас", `${emp.workplace || "—"} · ${emp.phone || "—"}`],
    ["№37 Утасны дугаар", String(p.phone || "")],
  ];
}

export function Am14aPanel({
  patient,
  canEdit,
  onSaved,
}: {
  patient: Patient;
  canEdit: boolean;
  onSaved: (p: Patient) => void;
}) {
  const rec = useMemo(() => am14aRecord(patient), [patient]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canEdit) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const data = await api<{ patient: Patient }>(`/api/patients/${patient.code || patient.id}`, {
        method: "PATCH",
        body: JSON.stringify({ am14a: collectAm14a(new FormData(e.currentTarget)) }),
      });
      onSaved(data.patient);
      setNotice("АМ-14А бүртгэлийн мэдээлэл хадгалагдлаа.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Хадгалж чадсангүй.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="am14-panel">
      <div className="panel-title">
        <div>
          <h2>АМ-14А · Жирэмсэн эмэгтэйчүүдийн бүртгэл</h2>
          <p className="am14-desc">ЭМС-ын 2019.12.30-ны А/611 тушаалын хавсралтад буй зурагт маягтын талбаруудтай уялдуулсан</p>
        </div>
        <span className="tag neutral">Эмчид харагдах</span>
      </div>
      <div className="am14-info">Давхардсан 01–06 хэсгийн мэдээллийг доор нэгтгэв. Бусад нэмэлт мэдээлэл зөвхөн эмчийн тусдаа бүртгэлд хадгалагдана.</div>
      <div className="am14-mapped">
        {mappedRows(patient).map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{value || "—"}</strong>
          </div>
        ))}
      </div>
      <form className="am14-edit" onSubmit={onSubmit} key={rec.updatedAt || patient.id}>
        <div className="am14-subtitle">Эмнэлэг, нас ба өмнөх жирэмслэлтийн дэлгэрэнгүй</div>
        <div className="am14-grid">
          <Field name="amHospitalCode" label="Эмнэлгийн код (маягтын дээд хэсэг)" maxLength={35} value={rec.amHospitalCode} />
          <Field name="amAge" label="Нас (№3 · төрсөн огноогоос автоматаар тооцож болно)" type="number" min={0} max={99} value={rec.amAge} />
        </div>
        <Am14aPregnancyFields rec={rec} />
        <div className="am14-subtitle">Лабораторийн шинжилгээний үр дүн</div>
        <div className="am14-tests">
          {AM14A_TESTS.map(([key, label]) => (
            <div className="am14-test" key={key}>
              <b>{label}</b>
              <SelectField
                name={key}
                label="Үр дүн"
                value={rec[key] || ""}
                options={[
                  ["", "— Бүртгээгүй —"],
                  ["pending", "Хариу хүлээгдэж буй"],
                  ["positive", "Эерэг (+)"],
                  ["negative", "Сөрөг (−)"],
                ]}
              />
            </div>
          ))}
        </div>
        <div className="am14-subtitle">Нийгмийн хүчин зүйлс</div>
        <div className="am14-grid">
          <SelectField
            name="amDisability"
            label="Хөгжлийн бэрхшээлтэй эсэх (№28)"
            value={rec.amDisability || ""}
            options={[
              ["", "— Бүртгээгүй —"],
              ["yes", "Тийм"],
              ["no", "Үгүй"],
            ]}
          />
          <SelectField
            name="amPartner"
            label="Гэр бүлийн байдал (№30)"
            value={rec.amPartner || ""}
            options={[
              ["", "— Бүртгээгүй —"],
              ["yes", "Нөхөр / хамтрагчтай"],
              ["no", "Нөхөр / хамтрагчгүй"],
            ]}
          />
          <Field name="amDisabilityNote" label="Хөгжлийн бэрхшээлийн талаарх эмчийн нэмэлт тэмдэглэл" type="textarea" maxLength={700} value={rec.amDisabilityNote} wide />
        </div>
        <div className="am14-checkbox-grid">
          <strong>Нийгмийн хүчин зүйлс (№30)</strong>
          <div>
            {AM14A_SOCIAL.map(([code, label]) => (
              <label key={code}>
                <input type="checkbox" name="amSocial" value={code} defaultChecked={(rec.amSocial || []).includes(code)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="am14-subtitle">Хяналт, сургалт, төрсний дараах мэдээлэл</div>
        <div className="am14-grid">
          <Field name="amEducationDate" label="Сургалтад хамрагдсан огноо (№31)" type="date" value={rec.amEducationDate} />
          <SelectField
            name="amEdemaFollowup"
            label="Хавантай холбоотой хяналт (маягтын №32)"
            value={rec.amEdemaFollowup || ""}
            options={[
              ["", "— Бүртгээгүй —"],
              ["yes", "Тийм"],
              ["no", "Үгүй"],
            ]}
          />
          <Field name="amHomeVisit36Date" label="36 долоо хоногоос гэрээр эргэсэн огноо (№34)" type="date" value={rec.amHomeVisit36Date} />
          <Field name="amPostpartumCareDate" label="Төрсний дараа хяналтад орсон өдөр (№21)" type="date" value={rec.amPostpartumCareDate} />
          <Field name="amTransferredOutDate" label="Өөр байгууллага руу шилжсэн өдөр (№19)" type="date" value={rec.amTransferredOutDate} />
          <Field name="amContraceptionDate" label="Төрсний дараах ЖСАХ хэрэглэсэн огноо (№36)" type="date" value={rec.amContraceptionDate} />
          <Field
            name="amSpecialistDiagnosis"
            label="Эмэгтэйчүүдийн эмчийн хяналтад байгаа шалтгаан / онош (№33)"
            type="textarea"
            maxLength={700}
            hint="Мэргэжлийн эмчийн хяналтын үндэслэл"
            value={rec.amSpecialistDiagnosis}
            wide
          />
        </div>
        {error ? <div className="loginerr">{error}</div> : null}
        {notice ? <div className="mini-notice">{notice}</div> : null}
        {canEdit ? (
          <div className="am14-actions">
            <button className="primary" type="submit" disabled={busy}>
              {busy ? "Хадгалж байна…" : "✓ АМ-14А мэдээлэл хадгалах"}
            </button>
          </div>
        ) : (
          <div className="am14-info">Хорооны эрхээр мэдээллийг өөрчилнө. Дүүргийн эмч зөвхөн харах эрхтэй.</div>
        )}
      </form>
    </div>
  );
}
