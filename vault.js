import { gzipSync, gunzipSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";
const bucket = "mango-private-crm-v2";
const problem = (status, message) =>
  Object.assign(new Error(message), { status });
const unavailable = () =>
  problem(
    503,
    "Private Supabase storage unavailable. Apply migration 0007_crm_state_snapshot.sql or check server storage permissions.",
  );
export function adminClient({ url, admin }) {
  return createClient(url, admin, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function privateBucket(config, create = false) {
  if (!config.admin) return null;
  const storage = adminClient(config).storage;
  const result = await storage.getBucket(bucket);
  if (result.data?.public === false) return storage.from(bucket);
  if (result.data) throw unavailable();
  if (!create) return null;
  const created = await storage.createBucket(bucket, { public: false });
  if (created.error) {
    const retry = await storage.getBucket(bucket);
    if (retry.data?.public !== false) throw unavailable();
  }
  return storage.from(bucket);
}

// Each generation has a unique name. Concurrent writers cannot overwrite
// the same generation. Keep the previous version until the new one commits.
export async function openVault(store, owner) {
  const prefix = owner + "/workspace";
  const result = await store.list(prefix, {
    limit: 3,
    sortBy: { column: "name", order: "desc" },
  });
  if (result.error) throw unavailable();
  const names = result.data
    .map((x) => x.name)
    .filter((n) => /^\d{16}\.gz$/.test(n));
  if (result.data.length && !names.length) throw unavailable();
  let state = {};
  if (names.length) {
    const read = await store.download(prefix + "/" + names[0]);
    if (read.error) throw unavailable();
    state = JSON.parse(
      gunzipSync(new Uint8Array(await read.data.arrayBuffer()), {
        maxOutputLength: 96 * 1024 * 1024,
      }).toString(),
    );
    if (!state.mangoV2) throw unavailable();
  }
  return {
    state,
    async save(mangoV2) {
      const version = Number(names[0]?.split(".")[0] || 0) + 1;
      const bytes = Buffer.from(JSON.stringify({ mangoV2 }));
      if (bytes.length > 90 * 1024 * 1024)
        throw problem(413, "Workspace storage limit reached.");
      const path = prefix + "/" + String(version).padStart(16, "0") + ".gz";
      const { error } = await store.upload(path, gzipSync(bytes), {
        upsert: false,
        contentType: "application/gzip",
        cacheControl: "0",
      });
      if (error) {
        if (
          Number(error.statusCode) === 409 ||
          /duplicate|already exists/i.test(error.message)
        )
          throw problem(
            409,
            "This workspace changed. Refresh before saving again.",
          );
        throw unavailable();
      }
      if (names.length > 1)
        await store
          .remove(names.slice(1).map((n) => prefix + "/" + n))
          .catch(() => {});
    },
  };
}
