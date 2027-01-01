import push from "web-push";
import { createClient } from "@supabase/supabase-js";
export async function POST(req) {
  const e = process.env;
  if (
    !e.CRON_SECRET ||
    req.headers.get("authorization") !== "Bearer " + e.CRON_SECRET
  )
    return new Response(null, { status: 401 });
  push.setVapidDetails(
    e.VAPID_CONTACT,
    e.NEXT_PUBLIC_VAPID_KEY,
    e.VAPID_PRIVATE_KEY,
  );
  const db = createClient(
    e.NEXT_PUBLIC_SUPABASE_URL,
    e.SUPABASE_SERVICE_ROLE_KEY,
  );
  const now = new Date(),
    zone = { timeZone: "Europe/Rome" },
    today = now.toLocaleDateString("sv-SE", zone),
    clock = now.toLocaleTimeString("it-IT", { ...zone, timeStyle: "short" });
  const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const { data: plans } = await db.from("plans").select().throwOnError();
  let errors = 0;
  for (const { owner, viewer, data } of plans) {
    for (const p of data.plan) {
      if (
        p.start > today ||
        (p.end && p.end < today) ||
        data.logs[today + "_" + p.id]
      )
        continue;
      for (const delay of [0, 10, 20]) {
        const diff = min(clock) - min(p.time) - delay,
          id = delay === 20 ? viewer : owner;
        if (!id || diff < 0 || diff >= 5) continue;
        const { data: device } = await db
          .from("devices")
          .select()
          .eq("id", id)
          .maybeSingle()
          .throwOnError();
        if (!device) continue;
        try {
          const endpoint = new URL(device.subscription.endpoint);
          if (
            endpoint.protocol !== "https:" ||
            endpoint.port ||
            endpoint.username ||
            endpoint.password ||
            ![
              "fcm.googleapis.com",
              "web.push.apple.com",
              "updates.push.services.mozilla.com",
            ].includes(endpoint.hostname)
          )
            continue;
          const token = [today, id, p.id, delay].join("/");
          const { error } = await db.from("sent").insert({ token });
          if (error?.code === "23505") continue;
          if (error) throw error;
          try {
            await push.sendNotification(device.subscription, null, {
              TTL: 120,
              timeout: 5000,
            });
          } catch {
            await db.from("sent").delete().eq("token", token);
            errors++;
          }
        } catch {
          errors++;
        }
      }
    }
  }
  return Response.json({ errors }, { status: errors ? 503 : 200 });
}
