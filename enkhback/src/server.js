const env = require("./config/env");
const { sequelize, Account } = require("./models");
const { createApp } = require("./app");
const { seed } = require("./seed/demo");

async function boot() {
  await sequelize.authenticate();
  if (env.dbSync) await sequelize.sync();
  try {
    await sequelize.query(
      "ALTER TABLE clinics ADD COLUMN IF NOT EXISTS is_deleted SMALLINT NOT NULL DEFAULT 0"
    );
    await sequelize.query(
      "ALTER TABLE patients ADD COLUMN IF NOT EXISTS am14a JSONB NOT NULL DEFAULT '{}'::jsonb"
    );
    await sequelize.query(
      "ALTER TABLE patients ADD COLUMN IF NOT EXISTS risk_factors JSONB NOT NULL DEFAULT '[]'::jsonb"
    );
  } catch (err) {
    console.warn("Could not ensure extra columns:", err.message);
  }
  if (env.seedOnEmpty) {
    const n = await Account.count();
    if (n === 0) await seed();
  }
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`ЭнхЭх API listening on http://localhost:${env.port}`);
  });
}

boot().catch((err) => {
  console.error("Failed to start API", err);
  process.exit(1);
});
