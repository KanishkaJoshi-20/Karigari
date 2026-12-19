// Read-only public checks. No credentials, account creation or payment requests.
import assert from "node:assert/strict";
const shop = "https://karigari-staging.onrender.com";
const api = "https://karigari-api-staging.onrender.com";
const revision = process.env.EXPECTED_REVISION;
if (revision && !/^[0-9a-f]{40}$/.test(revision)) throw new Error("Expected a full approved Git SHA");
if (!revision) console.warn("Diagnostic only. Set EXPECTED_REVISION to verify both services.");
const checks = [
  [api, "/ready", 200, body => assert.equal(body,"OK")],
  [api, "/health", 200, body => assert.equal(JSON.parse(body).status,"ok")],
  [api, "/api/auth/options", 200, body => assert.equal(typeof JSON.parse(body).google,"boolean")],
  [api, "/api/orders/options", 401],
  [api, "/api/admin/orders/unread", 401],
  [api, "/api/unknown-route", 404, body => assert.ok(JSON.parse(body).message)],
  [shop, "/policies", 200, body => assert.match(body,/name="robots" content="noindex/)],
  [shop, "/robots.txt", 200, body => assert.match(body,/Disallow: \//)]
];
for (const [host,path,expected,validate] of checks) {
  try {
    const response = await fetch(host+path,{headers:{Origin:shop},redirect:"error",signal:AbortSignal.timeout(90000)});
    assert.equal(response.status,expected);
    if (host===api) assert.equal(response.headers.get("access-control-allow-origin"),shop);
    const body=await response.text();
    validate?.(body);
    if (revision && path === "/health") assert.equal(JSON.parse(body).revision, revision);
    if (revision && path === "/policies") assert.ok(body.includes('name="karigari-revision" content="' + revision + '"'));
    console.log("PASS",path);
  } catch (err) {
    console.error("FAILED or unreachable",path,err.cause?.code || err.code || err.name);
    process.exitCode=1;
  }
}
