import assert from "node:assert/strict";
import test from "node:test";
import { parseCode, parseEmail } from "../src/modules/auth/validation.ts";

test("email validation accepts work addresses and rejects malformed or oversized input", () => {
  assert.equal(parseEmail("  billing+review@example.com "), "billing+review@example.com");
  for (const value of [null, 25, "", "first last@example.com", "name@", "a@b@c.com", `${"a".repeat(250)}@example.com`]) {
    assert.equal(parseEmail(value), null);
  }
});

test("verification codes are exactly six ASCII digits and preserve leading zeros", () => {
  assert.equal(parseCode("003514"), "003514");
  for (const value of [3514, "03514", "1234567", "12345\n", "123456\n", "123 456", "１２３４５６"]) {
    assert.equal(parseCode(value), null);
  }
});
