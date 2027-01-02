import push from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";
Deno.serve(async (req) => {
  const ticket = req.headers.get("x-schedule");
  if (req.method !== "POST" || ticket?.length !== 72)
    return new Response(null, { status: 401 });
  const db = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  let { data: pair, error } = await db.rpc("reminder_credentials", { ticket });
  if (error || !pair) return new Response(null, { status: 403 });
  if (!pair.publicKey) {
    const keys = push.generateVAPIDKeys();
    const res = await db.rpc("reminder_credentials", {
      ticket,
      pub: keys.publicKey,
      priv: keys.privateKey,
    });
    pair = res.data;
  }
  push.setVapidDetails(
    "https://terapia-franco.vercel.app",
    pair.publicKey,
    pair.privateKey,
  );
  const now = new Date(),
    zone = { timeZone: "Europe/Rome" },
    today = now.toLocaleDateString("sv-SE", zone),
    clock = now.toLocaleTimeString("it-IT", { ...zone, timeStyle: "short" });
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const { data: plans } = await db
    .from("plans")
    .select("owner,viewer,family2,data")
    .throwOnError();
  let errors = 0;
  for (const { owner, viewer, family2, data } of plans) {
    for (const p of data.plan) {
      if (
        p.start > today ||
        (p.end && p.end < today) ||
        data.logs[today + "_" + p.id]
      )
        continue;
      for (const delay of [0, 10, 20]) {
        const diff = min(clock) - min(p.time) - delay;
        for (const id of delay === 20 ? [viewer, family2] : [owner]) {
          if (!id || diff < 0 || diff >= 5) continue;
          const { data: devices } = await db
            .rpc("reminder_targets", { recipient: id })
            .throwOnError();
          for (const device of devices) {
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
              const token = [today, device.target, p.id, delay].join("/");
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
    }
  }
  return Response.json({ errors }, { status: errors ? 503 : 200 });
});
