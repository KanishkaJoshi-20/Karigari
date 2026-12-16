import mongoose from "mongoose";
import "../config/env.js";
import { validateDeployment } from "../config/deployment.js";
import { databaseTarget } from "../config/targets.js";
import User from "../models/user.js";

// Run privately after verifying the owner controls this specific Google-linked account.
const [id, database, option] = process.argv.slice(2);
if (!mongoose.isObjectIdOrHexString(id) || !database || !["--check", "--apply"].includes(option)) {
  throw new Error("Usage: npm run owner:provision -- <verified-user-id> <expected-database-name> --check|--apply");
}
validateDeployment(process.env);
if (databaseTarget(process.env.MONGO_URI)?.name !== database) throw new Error("Wrong target database.");
try {
  await mongoose.connect(process.env.MONGO_URI, { autoIndex: false, autoCreate: false });
  if (mongoose.connection.name !== database) throw new Error("Unexpected database; stopping.");
  const filter = { _id: id, googleId: { $type: "string", $ne: "" }, password: null, oauthProvider: "google" };
  if (!await User.exists(filter)) throw new Error("The selected account must be Google-linked with no separate password.");
  if (option === "--apply") {
    const result = await User.updateOne(filter, { $set: { isAdmin: true } });
    if (result.matchedCount !== 1) throw new Error("The account changed before provisioning.");
    console.log("Owner role provisioned for the selected account.");
  } else console.log("Eligible account. No roles changed.");
} finally { await mongoose.disconnect(); }
