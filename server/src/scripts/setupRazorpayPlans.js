import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Razorpay from "razorpay";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const PLAN_SPECS = [
  {
    envKey: "RAZORPAY_CREATOR_PLAN_ID",
    name: "PNG Studios Creator",
    amount: 9900,
    currency: "INR",
    description: "PNG Studios Creator monthly plan (150 monthly credits)",
  },
  {
    envKey: "RAZORPAY_PRO_PLAN_ID",
    name: "PNG Studios Pro",
    amount: 24900,
    currency: "INR",
    description: "PNG Studios Pro monthly plan (450 monthly credits)",
  },
];

async function run() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  const paymentMode = String(process.env.PAYMENT_MODE || "test").trim().toLowerCase();

  if (paymentMode !== "test" || keyId.startsWith("rzp_live_")) {
    console.error("Refusing to create plans outside Razorpay Test Mode.");
    process.exit(1);
  }

  if (!keyId.startsWith("rzp_test_") || !keySecret) {
    console.error(
      "Missing valid RAZORPAY_KEY_ID (rzp_test_...) or RAZORPAY_KEY_SECRET in server/.env"
    );
    process.exit(1);
  }

  const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
  const existingRes = await rzp.plans.all({ count: 100 });
  const existingItems = Array.isArray(existingRes?.items) ? existingRes.items : [];

  console.log("Configuring Razorpay Test Mode subscription plans...\n");

  for (const spec of PLAN_SPECS) {
    const match = existingItems.find(
      (item) =>
        item?.period === "monthly" &&
        Number(item?.interval) === 1 &&
        item?.item?.name === spec.name &&
        Number(item?.item?.amount) === spec.amount &&
        String(item?.item?.currency).toUpperCase() === spec.currency
    );

    if (match) {
      console.log(`Reusing existing ${spec.name}: ${spec.envKey}=${match.id}`);
      continue;
    }

    const created = await rzp.plans.create({
      period: "monthly",
      interval: 1,
      item: {
        name: spec.name,
        amount: spec.amount,
        currency: spec.currency,
        description: spec.description,
      },
    });
    console.log(`Created ${spec.name}: ${spec.envKey}=${created.id}`);
  }

  console.log(
    "\nAdd the plan IDs above to server/.env and your deployment environment variables."
  );
}

run().catch((err) => {
  console.error("Failed to configure Razorpay plans:", err?.message || err);
  process.exit(1);
});
