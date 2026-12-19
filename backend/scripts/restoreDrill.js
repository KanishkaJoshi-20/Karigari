import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import path from "node:path";
import { stat } from "node:fs/promises";
import mongoose from "mongoose";

const run = promisify(execFile);

export function drillPlan(uri, pid, actualPid, dir) {
  const match = /^mongodb:\/\/127\.0\.0\.1:(\d+)\/(karigari_test_[0-9a-f]{16})\?directConnection=true$/.exec(uri);
  if (!match || !Number.isInteger(pid) || pid <= 0 || pid !== actualPid) {
    throw new Error("Restore drill requires the verified disposable replica set.");
  }
  const [,port,source] = match;
  const target = source + "_restored";
  const archive = path.join(dir, "fixture.archive.gz");
  const local = ["--host=127.0.0.1","--port="+port,"--gzip","--archive="+archive];
  return { source, target, archive, dump: [...local, "--db="+source],
    restore: [...local, "--nsFrom="+source+".*", "--nsTo="+target+".*", "--stopOnError"] };
}

export async function fingerprint(db) {
  const snapshot = {};
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  for (const { name } of collections) {
    if (name.startsWith("system.")) continue;
    const collection = db.collection(name);
    const digest = createHash("sha256");
    let count = 0;
    for await (const document of collection.find({}).sort({ _id: 1 })) {
      digest.update(mongoose.mongo.BSON.serialize(document));
      count++;
    }
    const indexes = (await collection.indexes()).map(i => i.name).sort();
    snapshot[name] = { count, hash:digest.digest("hex"), indexes };
  }
  return snapshot;
}

// Only called by the fixture runner, after writes have stopped.
export async function restoreDrill(connection, uri, pid, dir) {
  const status = await connection.db.admin().command({ serverStatus:1 });
  const plan = drillPlan(uri, pid, status.pid, dir);
  assert.equal(connection.db.databaseName,plan.source);
  const target = connection.getClient().db(plan.target);
  assert.equal((await target.listCollections().toArray()).length,0);
  const before = await fingerprint(connection.db);
  assert.ok(before.orders?.count && before.products?.count && before.users?.count);
  const start = Date.now();
  await run("mongodump",plan.dump,{timeout:60000,windowsHide:true});
  assert.ok((await stat(plan.archive)).size > 0);
  const saved = Date.now();
  await run("mongorestore",plan.restore,{timeout:60000,windowsHide:true});
  assert.deepEqual(await fingerprint(target),before);
  console.log("PASS disposable restore, collection counts, BSON hashes and index names",
    {dumpMs:saved-start,restoreAndCheckMs:Date.now()-saved,collections:Object.keys(before).length});
}
