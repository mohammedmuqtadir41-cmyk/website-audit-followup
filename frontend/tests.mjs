import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWhatsAppUrl } from "./src/services/whatsapp.js";

test("builds an encoded link from an international number", () => {
  const url = new URL(buildWhatsAppUrl("+91 (00000) 00-000", "A & B"));
  assert.equal(url.pathname, "/910000000000");
  assert.equal(url.searchParams.get("text"), "Hello A & B! Following up on your website audit.");
});

test("rejects missing numbers and numbers without a country code", () => {
  for (const phone of [undefined, null, "", "9000000000", "09000000000", "+12"]) {
    assert.equal(buildWhatsAppUrl(phone, "x"), null);
  }
});
