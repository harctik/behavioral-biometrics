import { SignJWT } from "jose";
import { decide, isProtectedPath, verifyLocally } from "./session-gate";

const secret = "test-only-signing-key-for-the-gate";
const key = new TextEncoder().encode(secret);

async function sign(claims: Record<string, unknown>, signingKey = key, exp = "5m") {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("1")
    .setExpirationTime(exp)
    .sign(signingKey);
}

describe("verifyLocally", () => {
  it("accepts a token signed with the shared key", async () => {
    expect(await verifyLocally(await sign({ aal: "pwd" }), secret)).toEqual({ state: "valid", aal: "pwd" });
  });

  it("marks step-up tokens as pending", async () => {
    expect(await verifyLocally(await sign({ aal: "pending" }), secret)).toEqual({ state: "pending" });
  });

  it("rejects a token signed with another key", async () => {
    const forged = await sign({ aal: "mfa" }, new TextEncoder().encode("some-other-key-entirely-here"));
    expect(await verifyLocally(forged, secret)).toEqual({ state: "invalid" });
  });

  it("rejects an expired token and plain junk", async () => {
    expect(await verifyLocally(await sign({}, key, "-1m"), secret)).toEqual({ state: "invalid" });
    expect(await verifyLocally("pending_1700000000", secret)).toEqual({ state: "invalid" });
  });

  it("defers when no key is configured", async () => {
    expect(await verifyLocally("anything", undefined)).toBeNull();
  });
});

describe("decide", () => {
  it("sends visitors without a token to sign in", () => {
    expect(decide("/dashboard", null, false)).toEqual({ action: "redirect", to: "/login", clear: false });
  });

  it("clears the cookies of a forged token", () => {
    expect(decide("/admin", { state: "invalid" }, true)).toEqual({ action: "redirect", to: "/login", clear: true });
  });

  it("keeps a half-signed-in user on the code step", () => {
    expect(decide("/dashboard/cards", { state: "pending" }, true)).toEqual({ action: "redirect", to: "/otp", clear: false });
    expect(decide("/otp", { state: "pending" }, true)).toEqual({ action: "allow" });
  });

  it("does not open the code step from a cookie alone", () => {
    expect(decide("/otp", null, true).action).toBe("redirect");
    expect(decide("/otp", { state: "valid", aal: "pwd" }, true).action).toBe("redirect");
  });

  it("lets a signed-in user through and leaves public pages open", () => {
    expect(decide("/dashboard", { state: "valid", aal: "pwd" }, false)).toEqual({ action: "allow" });
    expect(decide("/demo", null, false)).toEqual({ action: "allow" });
    expect(decide("/", null, false)).toEqual({ action: "allow" });
  });

  it("matches whole path segments", () => {
    expect(isProtectedPath("/dashboardish")).toBe(false);
    expect(isProtectedPath("/dashboard/transfers")).toBe(true);
  });
});
