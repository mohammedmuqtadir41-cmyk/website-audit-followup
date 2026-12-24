const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
process.env.DATABASE_PATH = path.join(os.tmpdir(), `wa-mode-${process.pid}-${Date.now()}.db`);
const request = require("supertest");
const axios = require("axios");
const app = require("../src/server");
const db = require("../src/config/database");
const loadEnv = require("../src/config/env");

const audit = db.prepare("INSERT INTO audits (website_url, final_url, status_code) VALUES ('https://a.test', 'https://a.test', 200)").run().lastInsertRowid;
const lead = db.prepare("INSERT INTO lead_followups (audit_id, lead_name, phone, whatsapp_opt_in) VALUES (?, 'Fictional', '+910000000000', 1)").run(audit).lastInsertRowid;
const send = () => request(app).post(`/api/audits/${audit}/lead/${lead}/send-whatsapp`);
const attempts = () => db.prepare("SELECT mode, status FROM whatsapp_attempts").all();

afterAll(() => db.close());

test("reads a UTF-16 .env without replacing shell values", () => {
  const file = path.join(os.tmpdir(), `env-${process.pid}`);
  fs.writeFileSync(file, "\uFEFFWHATSAPP_MODE=mock\r\nPORT=1\r\n", "utf16le");
  const target = { PORT: "5000" };
  loadEnv(file, target);
  expect(target).toEqual({ PORT: "5000", WHATSAPP_MODE: "mock" });
});

test("unsupported mode fails without recording an attempt", async () => {
  process.env.WHATSAPP_MODE = "test";
  const response = await send();
  expect(response.status).toBe(503);
  expect(response.body.success).toBe(false);
  expect(attempts()).toEqual([]);
});

test("repeated mock sends record history and never call Meta", async () => {
  process.env.WHATSAPP_MODE = " Mock ";
  const post = jest.spyOn(axios, "post");
  await send();
  expect((await send()).body.status).toBe("mocked");
  expect(attempts()).toEqual([{ mode: "mock", status: "mocked" }, { mode: "mock", status: "mocked" }]);
  expect(post).not.toHaveBeenCalled();
});

test("accepted cloud send is not called delivered and leaks no token", async () => {
  Object.assign(process.env, { WHATSAPP_MODE: "cloud", WHATSAPP_TEST_RECIPIENT: "910000000000", WHATSAPP_ACCESS_TOKEN: "secret-token", WHATSAPP_PHONE_NUMBER_ID: "1", WHATSAPP_API_VERSION: "v0.0" });
  jest.spyOn(axios, "post").mockResolvedValue({ data: { messages: [{ id: "wamid.test" }] } });
  const response = await send();
  expect(response.body.status).toBe("accepted");
  expect(JSON.stringify(response.body)).not.toContain("secret-token");
});
