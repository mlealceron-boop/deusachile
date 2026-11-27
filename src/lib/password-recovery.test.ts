import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { recoveryRedirect, validateRecoveryPassword } from "./password-recovery";

describe("password recovery", () => {
  test("rejects passwords shorter than eight characters", () => {
    assert.notEqual(validateRecoveryPassword("1234567", "1234567"), null);
    assert.equal(validateRecoveryPassword("12345678", "12345678"), null);
  });
  test("requires matching confirmation", () => {
    assert.notEqual(validateRecoveryPassword("example-password", "different-password"), null);
    assert.equal(validateRecoveryPassword("example-password", "example-password"), null);
  });
  test("returns recovery links to the originating app", () => {
    assert.equal(recoveryRedirect("https://deusachile.lovable.app"), "https://deusachile.lovable.app/reset-password");
  });
});