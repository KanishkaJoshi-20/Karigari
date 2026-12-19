import mongoose from "mongoose";
import { databaseTarget } from "./targets.js";

export async function checkDatabase(db, env) {
  if (!["staging","production"].includes(env.APP_ENV)) return;
  if (!db || db.databaseName !== databaseTarget(env.MONGO_URI)?.name) throw new Error("Incorrect database");
  const hello = await db.admin().command({ hello:1 }, { timeoutMS:5000 });
  if (!hello.isWritablePrimary || !(hello.setName || hello.msg === "isdbgrid")) {
    throw new Error("A writable replica set or sharded cluster is required");
  }
}

export default async function connectDB() {
  try {
    const client = await mongoose.connect(process.env.MONGO_URI);
    await checkDatabase(client.connection.db, process.env);
    console.log("MongoDB connected");
  } catch {
    console.error("Check database connectivity, name and writable cluster topology.");
    process.exit(1);
  }
}
