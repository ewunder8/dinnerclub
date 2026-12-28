import test from "node:test";
import assert from "node:assert/strict";
import { safeReturnPath, loginPath } from "../lib/return-path.ts";

test("keeps addresses on our own site", () => {
  assert.equal(safeReturnPath("/clubs/1/dinners/2"), "/clubs/1/dinners/2");
  assert.equal(safeReturnPath("/join/abc/complete?dinner=2"), "/join/abc/complete?dinner=2");
});

test("ignores anything that could leave our site", () => {
  for (const bad of [null, undefined, "", "https://evil.com", "//evil.com", "/\\evil.com",
    "/\t/evil.com", "/\n/evil.com", "javascript:alert(1)", "@evil.com"]) {
    assert.equal(safeReturnPath(bad), "/dashboard");
  }
  assert.equal(safeReturnPath("//evil.com", "/onboarding"), "/onboarding");
});

test("encodes the return address so nothing after ? is cut off", () => {
  assert.equal(loginPath("/join/abc/complete?dinner=2", { signup: true }),
    "/auth/login?signup=1&next=%2Fjoin%2Fabc%2Fcomplete%3Fdinner%3D2");
  assert.equal(loginPath("/clubs/1"), "/auth/login?next=%2Fclubs%2F1");
});
