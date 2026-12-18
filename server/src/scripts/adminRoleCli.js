import dotenv from "dotenv";
import path from "path";
import readline from "readline";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import User from "../models/User.model.js";
import AdminAuditLog from "../models/AdminAuditLog.model.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

function parseArgs(argv) {
  const args = { action: "", email: "", yes: false };
  for (const token of argv) {
    if (token === "--yes" || token === "-y") {
      args.yes = true;
    } else if (token.startsWith("--email=")) {
      args.email = token.slice("--email=".length).trim().toLowerCase();
    } else if (token.startsWith("--action=")) {
      args.action = token.slice("--action=".length).trim().toLowerCase();
    } else if (token === "promote" || token === "revoke") {
      args.action = token;
    }
  }
  return args;
}

function formatSafeDbDisplay(uri) {
  try {
    const parsed = new URL(uri);
    const dbName = (parsed.pathname || "/").replace(/^\//, "") || "(default)";
    return `${parsed.protocol}//${parsed.host}/${dbName}`;
  } catch {
    return "Configured MongoDB instance";
  }
}

function askConfirmation(questionText) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(questionText, (answer) => {
      rl.close();
      resolve(String(answer || "").trim());
    });
  });
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const action = args.action === "revoke" ? "revoke" : "promote";
  const email = (
    args.email ||
    (action === "promote" ? String(process.env.ADMIN_EMAIL || "").trim().toLowerCase() : "")
  );

  if (!email || !email.includes("@")) {
    console.error(
      `Usage: npm run admin:${action} -- --email="verified-user@example.com"`
    );
    process.exit(1);
  }

  const mongoUri = String(process.env.MONGODB_URI || "").trim();
  if (!mongoUri) {
    console.error("MONGODB_URI is not configured in server/.env");
    process.exit(1);
  }

  console.log(`Target database: ${formatSafeDbDisplay(mongoUri)}`);
  await mongoose.connect(mongoUri);

  try {
    const user = await User.findOne({ email }).select(
      "_id name email role isEmailVerified accountStatus"
    );

    if (!user) {
      console.error(`No user found with email: ${email}`);
      process.exitCode = 1;
      return;
    }

    if (action === "promote" && user.isEmailVerified !== true) {
      console.error(
        `Refusing to promote ${user.email}: account has not completed email verification.`
      );
      process.exitCode = 1;
      return;
    }

    const nextRole = action === "promote" ? "admin" : "user";
    if (user.role === nextRole) {
      console.log(`User ${user.email} already has role '${nextRole}'. No change made.`);
      return;
    }

    if (!args.yes) {
      const promptMsg = `Type CONFIRM to ${action} '${user.email}' (${user.role} -> ${nextRole}): `;
      const answer = await askConfirmation(promptMsg);
      if (answer !== "CONFIRM") {
        console.log("Operation cancelled.");
        process.exitCode = 1;
        return;
      }
    }

    const prevRole = user.role;
    await User.updateOne({ _id: user._id }, { $set: { role: nextRole } });
    await AdminAuditLog.create({
      actor: null,
      actorEmail: "local-cli",
      source: "cli",
      action: action === "promote" ? "admin_promote" : "admin_revoke",
      targetType: "user",
      targetId: String(user._id),
      reason: `CLI ${action} administrator role for ${user.email}`,
      details: { email: user.email, previousRole: prevRole, nextRole },
    });

    console.log(`Successfully updated ${user.email} role: ${prevRole} -> ${nextRole}`);
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("Admin role CLI failed:", err?.message || err);
  process.exit(1);
});
