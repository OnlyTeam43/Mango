// No customer records are accessed. Validate private storage on a production
// deployment using the same write and read paths as the CRM.
import { randomUUID } from "node:crypto";
import { openVault, privateBucket } from "../vault.js";
import { env } from "../cloud.js";

if (process.env.VERCEL_ENV === "production") {
  const config = env();
  const response = await fetch(
    config.url + "/rest/v1/mango_crm_platform_state?select=owner_id&limit=0",
    { headers: { apikey: config.anon } },
  );
  if (response.status === 404 && config.admin) {
    const store = await privateBucket(config, true);
    const owner = "health-" + randomUUID();
    const marker = randomUUID();
    const path = owner + "/workspace/0000000000000001.gz";
    const fresh = await openVault(store, owner);
    await fresh.save({ marker });
    try {
      const check = await openVault(store, owner);
      if (check.state.mangoV2?.marker !== marker)
        throw Error("Supabase storage verification failed");
    } finally {
      const cleanup = await store.remove([path]);
      if (cleanup.error) throw Error("Storage verification cleanup failed");
    }
    console.log("Verified Supabase private workspace storage.");
  }
}
