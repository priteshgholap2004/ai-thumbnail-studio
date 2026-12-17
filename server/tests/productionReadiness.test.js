import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "repo-test-jwt-secret-phase5-production";
process.env.JWT_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173,https://pngstudios.vercel.app";

const { default: app } = await import("../src/app.js");
const { default: User } = await import("../src/models/User.model.js");
const { default: Thumbnail } = await import("../src/models/thumbnail.model.js");
const { default: GenerationJob } = await import("../src/models/GenerationJob.model.js");
const { default: PlannerItem } = await import("../src/models/PlannerItem.model.js");
const { default: ApiUsageLog } = await import("../src/models/ApiUsageLog.model.js");
const { ERROR_CODES } = await import("../src/utils/errorCodes.js");
const { redactValue } = await import("../src/utils/redact.js");
const { withTimeout } = await import("../src/utils/withTimeout.js");
const { sanitizeNoSqlPayload } = await import("../src/middleware/security.middleware.js");

const users = [];
const thumbnails = [];
const jobs = [];
const planner = [];
const usageLogs = [];

function makeQuery(resolveFn) {
  let limitVal = Infinity;
  let excluded = "";
  const q = {
    select(spec) {
      excluded = spec || "";
      return q;
    },
    sort() {
      return q;
    },
    limit(n) {
      limitVal = n;
      return q;
    },
    then(onFulfilled, onRejected) {
      return Promise.resolve(resolveFn({ excluded, limitVal })).then(
        onFulfilled,
        onRejected
      );
    },
  };
  return q;
}

User.findById = (id) =>
  makeQuery(({ excluded } = {}) => {
    const u = users.find((r) => String(r._id) === String(id)) || null;
    if (!u) return null;
    const out = { ...u };
    if (excluded.includes("-password")) delete out.password;
    return out;
  });

User.find = () =>
  makeQuery(({ limitVal } = {}) =>
    users.slice(0, limitVal).map(({ password: _p, ...rest }) => rest)
  );

User.countDocuments = async (query = {}) =>
  query.isEmailVerified ? users.filter((u) => u.isEmailVerified).length : users.length;

User.findByIdAndUpdate = (id, update = {}) =>
  makeQuery(() => {
    const u = users.find((r) => String(r._id) === String(id)) || null;
    if (!u) return null;
    if (update.$set) Object.assign(u, update.$set);
    const { password: _p, ...rest } = u;
    return rest;
  });

Thumbnail.countDocuments = async () => thumbnails.length;
GenerationJob.countDocuments = async (q = {}) =>
  q.status ? jobs.filter((j) => j.status === q.status).length : jobs.length;
PlannerItem.countDocuments = async () => planner.length;

ApiUsageLog.create = async (doc) => {
  const row = {
    _id: new mongoose.Types.ObjectId(),
    createdAt: new Date(),
    ...doc,
  };
  usageLogs.push(row);
  return row;
};

ApiUsageLog.find = (query = {}) =>
  makeQuery(({ limitVal } = {}) => {
    let rows = [...usageLogs];
    if (query.category) {
      rows = rows.filter((r) => r.category === query.category);
    }
    if (query.statusCode?.$gte) {
      rows = rows.filter((r) => Number(r.statusCode) >= query.statusCode.$gte);
    }
    return rows.slice(-limitVal).reverse();
  });

describe("PNG Studios Production Readiness Suite", () => {
  let server;
  let baseUrl;
  let normalToken;
  let adminToken;
  let normalUserId;
  let adminUserId;

  before(async () => {
    normalUserId = new mongoose.Types.ObjectId();
    adminUserId = new mongoose.Types.ObjectId();
    users.push(
      {
        _id: normalUserId,
        name: "Regular User",
        email: "regular@example.com",
        password: "secret",
        role: "user",
        credits: 10,
        isEmailVerified: true,
        createdAt: new Date(),
      },
      {
        _id: adminUserId,
        name: "Admin User",
        email: "admin@example.com",
        password: "secret",
        role: "admin",
        credits: 50,
        isEmailVerified: true,
        createdAt: new Date(),
      }
    );

    normalToken = jwt.sign({ userId: String(normalUserId) }, process.env.JWT_SECRET);
    adminToken = jwt.sign({ userId: String(adminUserId) }, process.env.JWT_SECRET);

    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => {
    server.close();
  });

  it("strips MongoDB $ operator keys and prototype pollution keys", () => {
    const req = {
      body: {
        email: "user@example.com",
        $where: "1===1",
        nested: { $gt: "", safe: "ok" },
      },
      query: { $ne: "1", search: "hero" },
      params: {},
    };
    sanitizeNoSqlPayload(req, {}, () => {});
    assert.equal("$where" in req.body, false);
    assert.equal("$gt" in req.body.nested, false);
    assert.equal(req.body.nested.safe, "ok");
    assert.equal("$ne" in req.query, false);
    assert.equal(req.query.search, "hero");
  });

  it("redacts sensitive credentials and connection URIs from logs", () => {
    const redacted = redactValue({
      apiKey: "AIzaSecretKey123",
      uri: "mongodb+srv://admin:supersecret@cluster.mongodb.net/db",
    });
    assert.equal(redacted.apiKey, "[REDACTED]");
    assert.equal(redacted.uri.includes("supersecret"), false);
  });

  it("enforces withTimeout cancellation cleanly", async () => {
    await assert.rejects(
      () => withTimeout(() => new Promise((r) => setTimeout(r, 250)), 25, { label: "Test" }),
      (err) => err.statusCode === 504
    );
  });

  it("sets strict HTTP security headers and removes x-powered-by", async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-powered-by"), null);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
  });

  it("blocks unauthenticated and non-admin requests to /api/admin/*", async () => {
    const unauth = await fetch(`${baseUrl}/api/admin/overview`);
    assert.equal(unauth.status, 401);

    const nonAdmin = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: `token=${normalToken}` },
    });
    assert.equal(nonAdmin.status, 403);
    const body = await nonAdmin.json();
    assert.equal(body.code, ERROR_CODES.FORBIDDEN);
  });

  it("allows admins to view overview telemetry, usage logs, and update credits", async () => {
    const ov = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: `token=${adminToken}` },
    });
    assert.equal(ov.status, 200);
    const ovJson = await ov.json();
    assert.equal(ovJson.data.counts.totalUsers, 2);
    assert.ok(ovJson.data.providerHealth.huggingface);

    const creditRes = await fetch(
      `${baseUrl}/api/admin/users/${normalUserId}/credits`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `token=${adminToken}`,
        },
        body: JSON.stringify({ credits: 25 }),
      }
    );
    assert.equal(creditRes.status, 200);
    const creditJson = await creditRes.json();
    assert.equal(creditJson.data.credits, 25);

    const selfDemote = await fetch(
      `${baseUrl}/api/admin/users/${adminUserId}/role`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `token=${adminToken}`,
        },
        body: JSON.stringify({ role: "user" }),
      }
    );
    assert.equal(selfDemote.status, 400);

    // Wait briefly for res.on('finish') usageTracker persistence
    await new Promise((r) => setTimeout(r, 25));
    const usageRes = await fetch(`${baseUrl}/api/admin/usage?errorsOnly=true`, {
      headers: { Cookie: `token=${adminToken}` },
    });
    assert.equal(usageRes.status, 200);
    const usageJson = await usageRes.json();
    assert.ok(usageJson.data.some((row) => row.statusCode >= 400));
  });
});
