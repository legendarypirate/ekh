const { Router } = require("express");
const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
const { sequelize, Clinic, Account, Patient, Visit, Referral, AuditLog, writeAudit } = require("../models");
const { asyncHandler, HttpError } = require("../utils/http");
const { authRequired, roles, patientWhere } = require("../middleware/auth");
const { publicAccount, publicPatient } = require("../utils/serialize");

const router = Router();
router.use(authRequired);

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const clinics = await Clinic.findAll({ where: { isDeleted: 0 }, order: [["ward", "ASC"]] });
    res.json({ clinics });
  })
);

router.post(
  "/",
  roles("superadmin"),
  asyncHandler(async (req, res) => {
    const districtId = String(req.body.districtId || "").toUpperCase();
    const ward = String(req.body.ward || "").replace(/\s+/g, "");
    const organization = String(req.body.organization || "").trim();
    const districtName = String(req.body.districtName || "").trim();
    const username = String(req.body.username || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!districtId || !ward || !organization || !districtName || !username) {
      throw new HttpError(400, "Заавал бөглөх талбар дутуу байна.");
    }
    if (password.length < 8) throw new HttpError(400, "Нууц үг 8-аас доошгүй тэмдэгттэй байна.");
    const id = districtId === "SBD" && ["08", "09", "8", "9"].includes(ward) ? ward.padStart(2, "0") : `${districtId}-${ward}`;
    const name = `${districtName} · ${ward}-р хороо`;
    let clinic = await Clinic.findByPk(id);
    if (clinic && Number(clinic.isDeleted) !== 1) throw new HttpError(409, "Энэ дүүргийн хороо аль хэдийн бүртгэлтэй.");
    if (clinic) {
      clinic.districtId = districtId;
      clinic.districtName = districtName;
      clinic.ward = ward;
      clinic.name = name;
      clinic.organization = organization;
      clinic.active = true;
      clinic.isDeleted = 0;
      await clinic.save();
    } else {
      clinic = await Clinic.create({ id, districtId, districtName, ward, name, organization, active: true, isDeleted: 0 });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    let account = await Account.findOne({ where: { clinicId: clinic.id, role: "clinic" } });
    if (account) {
      if (account.username !== username) {
        const taken = await Account.findOne({ where: { username } });
        if (taken && taken.id !== account.id) throw new HttpError(409, "Энэ нэвтрэх нэр ашиглагдаж байна.");
        account.username = username;
      }
      account.name = organization;
      account.passwordHash = passwordHash;
      account.active = true;
      await account.save();
    } else {
      account = await Account.create({
        username,
        role: "clinic",
        name: organization,
        passwordHash,
        clinicId: clinic.id,
        districtId,
        active: true,
      });
    }
    res.status(201).json({ clinic, account: publicAccount(account) });
  })
);

router.patch(
  "/:id",
  roles("superadmin"),
  asyncHandler(async (req, res) => {
    const clinic = await Clinic.findOne({ where: { id: req.params.id, isDeleted: 0 } });
    if (!clinic) throw new HttpError(404, "Байгууллага олдсонгүй.");
    const organization = req.body.organization != null ? String(req.body.organization).trim() : clinic.organization;
    const districtName = req.body.districtName != null ? String(req.body.districtName).trim() : clinic.districtName;
    const active = req.body.active != null ? Boolean(req.body.active) : clinic.active;
    clinic.organization = organization;
    clinic.districtName = districtName;
    clinic.name = `${districtName} · ${clinic.ward}-р хороо`;
    clinic.active = active;
    await clinic.save();
    res.json({ clinic });
  })
);

router.delete(
  "/:id",
  roles("superadmin"),
  asyncHandler(async (req, res) => {
    const clinic = await Clinic.findOne({ where: { id: req.params.id, isDeleted: 0 } });
    if (!clinic) throw new HttpError(404, "Байгууллага олдсонгүй.");
    clinic.isDeleted = 1;
    clinic.active = false;
    await clinic.save();
    await Account.update({ active: false }, { where: { clinicId: clinic.id, role: "clinic" } });
    await writeAudit(req.user.name || req.user.username || "Super Admin", `${clinic.name} хороог устгав`, null);
    res.json({ ok: true });
  })
);

router.get(
  "/accounts",
  roles("superadmin"),
  asyncHandler(async (_req, res) => {
    const accounts = await Account.findAll({ order: [["createdAt", "ASC"]] });
    const rows = [];
    for (const a of accounts) {
      const clinics = a.role === "district" ? await a.getAssignedClinics({ where: { isDeleted: 0 } }) : [];
      rows.push(publicAccount(a, clinics.map((c) => c.id)));
    }
    res.json({ accounts: rows });
  })
);

router.post(
  "/accounts",
  roles("superadmin"),
  asyncHandler(async (req, res) => {
    const username = String(req.body.username || "").trim().toLowerCase();
    const name = String(req.body.name || "").trim();
    const password = String(req.body.password || "");
    const districtId = String(req.body.districtId || "").trim().toUpperCase();
    const clinicIds = [...new Set((req.body.clinicIds || []).map(String))];
    if (!username || !name || !districtId) throw new HttpError(400, "Мэдээллээ бүрэн оруулна уу.");
    if (password.length < 8) throw new HttpError(400, "Нууц үг 8-аас доошгүй тэмдэгттэй.");
    if (!clinicIds.length) throw new HttpError(400, "Энэ эмчид хамгийн багадаа нэг хороо онооно уу.");
    const taken = await Account.findOne({ where: { username } });
    if (taken) throw new HttpError(409, "Энэ нэвтрэх нэр ашиглагдаж байна.");
    const clinics = await Clinic.findAll({
      where: { id: { [Op.in]: clinicIds }, districtId, active: true, isDeleted: 0 },
    });
    if (!clinics.length || clinics.length !== clinicIds.length) {
      throw new HttpError(400, "Сонгосон хороо энэ дүүрэгт олдсонгүй эсвэл идэвхгүй байна.");
    }
    const account = await sequelize.transaction(async (t) => {
      const created = await Account.create(
        {
          username,
          role: "district",
          name,
          passwordHash: await bcrypt.hash(password, 10),
          districtId,
          active: true,
        },
        { transaction: t }
      );
      await created.setAssignedClinics(clinics, { transaction: t });
      return created;
    });
    res.status(201).json({ account: publicAccount(account, clinics.map((c) => c.id)) });
  })
);

router.patch(
  "/accounts/:id",
  roles("superadmin"),
  asyncHandler(async (req, res) => {
    const account = await Account.findByPk(req.params.id);
    if (!account) throw new HttpError(404, "Эрх олдсонгүй.");
    if (req.body.name) account.name = String(req.body.name).trim();
    if (req.body.active != null && account.role !== "superadmin") account.active = Boolean(req.body.active);
    if (Array.isArray(req.body.clinicIds) && account.role === "district") {
      const clinics = await Clinic.findAll({
        where: { id: { [Op.in]: req.body.clinicIds.map(String) }, districtId: account.districtId, active: true, isDeleted: 0 },
      });
      await account.setAssignedClinics(clinics);
    }
    if (req.body.password) {
      if (String(req.body.password).length < 8) throw new HttpError(400, "Нууц үг 8 тэмдэгтээс урт байна.");
      account.passwordHash = await bcrypt.hash(String(req.body.password), 10);
    }
    await account.save();
    const clinics = account.role === "district" ? await account.getAssignedClinics({ where: { isDeleted: 0 } }) : [];
    res.json({ account: publicAccount(account, clinics.map((c) => c.id)) });
  })
);

router.delete(
  "/accounts/:id",
  roles("superadmin"),
  asyncHandler(async (req, res) => {
    const account = await Account.findByPk(req.params.id);
    if (!account) throw new HttpError(404, "Эрх олдсонгүй.");
    if (account.role === "superadmin" || account.name === "Системийн ерөнхий админ") {
      throw new HttpError(403, "Системийн ерөнхий админыг устгах боломжгүй.");
    }
    if (String(account.id) === String(req.user.id)) {
      throw new HttpError(403, "Өөрийн эрхийг устгах боломжгүй.");
    }
    await account.setAssignedClinics([]);
    const label = `${account.name} (${account.username})`;
    await account.destroy();
    await writeAudit(req.user.name || req.user.username || "Super Admin", `${label} нэвтрэх эрхийг устгав`, null);
    res.json({ ok: true });
  })
);

router.get(
  "/report",
  roles("clinic", "district"),
  asyncHandler(async (req, res) => {
    const where = patientWhere(req.user);
    const patients = await Patient.findAll({
      where,
      include: [
        { model: Clinic, as: "clinic" },
        { model: Visit, as: "visits" },
        { model: Referral, as: "referrals" },
      ],
      order: [
        ["registeredAt", "ASC"],
        ["code", "ASC"],
      ],
    });
    const pending = patients.reduce(
      (n, p) => n + (p.referrals || []).filter((r) => r.status === "pending").length,
      0
    );
    const completed = patients.reduce(
      (n, p) => n + (p.referrals || []).filter((r) => r.status === "completed").length,
      0
    );
    const districtVisits = patients.reduce(
      (n, p) => n + (p.visits || []).filter((v) => v.provider === "district").length,
      0
    );
    const ids = patients.map((p) => p.id);
    const logs = ids.length
      ? await AuditLog.findAll({
          where: { patientId: { [Op.in]: ids } },
          order: [["at", "DESC"]],
          limit: 40,
        })
      : [];
    res.json({
      totals: {
        patients: patients.length,
        pending,
        completed,
        districtVisits,
      },
      logs,
      patients: patients.map((p) => publicPatient(p)),
      scopeLabel: req.user.role === "clinic" ? req.user.clinic || req.user.name : req.user.name,
    });
  })
);

router.get(
  "/audit",
  roles("superadmin", "clinic", "district"),
  asyncHandler(async (req, res) => {
    const where = {};
    if (req.user.role !== "superadmin") {
      const patients = await Patient.findAll({
        where: req.user.role === "clinic" ? { clinicId: req.user.clinicId } : { districtId: req.user.districtId },
        attributes: ["id"],
      });
      where.patientId = patients.map((p) => p.id);
    }
    const logs = await AuditLog.findAll({ where, order: [["at", "DESC"]], limit: 200 });
    res.json({ logs });
  })
);

module.exports = router;
