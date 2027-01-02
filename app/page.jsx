"use client";
import Diary from "./Diary";
import Devices from "./Devices";
import Medicine from "./Medicine";
import { useEffect, useState } from "react";
import {
  Sun,
  Moon,
  House,
  CalendarDays,
  Pill,
  NotebookPen,
  Users,
  Volume2,
  Check,
  Heart,
  Clock3,
  Bell,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";
// This client key is public. Database access is restricted by RLS.
const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "https://jxzdfdkmdefekhraucvl.supabase.co",
  key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    (process.env.NEXT_PUBLIC_SUPABASE_URL
      ? null
      : "sb_publishable_H7DIXfVqp-GGRWKffpG__g_dj-xTkIC"),
  defaultKey = process.env.NEXT_PUBLIC_VAPID_KEY;
const db =
  process.env.NEXT_PUBLIC_DEMO === "true" ? null : createClient(url, key);
// iPadOS 17.2+ copies Safari cookies, but not localStorage, on installation.
const homeCookie = "__Host-terapia-install";
function homeMode() {
  return (
    navigator.standalone || matchMedia("(display-mode: standalone)").matches
  );
}
function installationCookie(secret = "") {
  if (!("standalone" in navigator)) return;
  document.cookie =
    homeCookie +
    "=" +
    secret +
    "; Path=/; Secure; SameSite=Strict; Max-Age=" +
    (secret ? 1800 : 0);
}
const tabs = ["Oggi", "Agenda", "Farmaci", "Diario", "Famiglia"],
  icons = [House, CalendarDays, Pill, NotebookPen, Users];
const zone = { timeZone: "Europe/Rome" },
  date = (d) => d.toLocaleDateString("sv-SE", zone),
  clock = (d) => d.toLocaleTimeString("it-IT", { ...zone, timeStyle: "short" });
const demo = {
  plan: ["08:00", "13:00", "19:00"].map((time, i) => ({
    time,
    id: String(i),
    name: "Esempio " + ["A", "B", "C"][i],
    dose: "Dose simulata",
  })),
  logs: {},
  notes: {},
};
export default function App() {
  const [dark, setDark] = useState(false);
  function applyTheme(night) {
    document.documentElement.dataset.theme = night ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", night ? "#000000" : "#f2f2f7");
    setDark(night);
  }
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    let stored;
    try {
      stored = localStorage.getItem("terapia-theme");
    } catch {}
    applyTheme(stored ? stored === "dark" : media.matches);
    function follow() {
      if (!document.documentElement.dataset.manual) applyTheme(media.matches);
    }
    if (stored) document.documentElement.dataset.manual = "yes";
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, []);
  const toggle = (
    <button
      className="theme"
      onClick={() => {
        document.documentElement.dataset.manual = "yes";
        applyTheme(!dark);
        try {
          localStorage.setItem("terapia-theme", dark ? "light" : "dark");
        } catch {}
      }}
    >
      {dark ? (
        <>
          <Sun size={20} /> Giorno
        </>
      ) : (
        <>
          <Moon size={20} /> Notte
        </>
      )}
    </button>
  );
  const [pendingNote, setPendingNote] = useState(false);
  const [vapid, setVapid] = useState(defaultKey);
  const [tab, T] = useState(0),
    [user, U] = useState(null),
    [row, R] = useState(null),
    [now, N] = useState(null),
    [error, E] = useState(""),
    [day, D] = useState(""),
    [busy, B] = useState(false);
  const [phone, setPhone] = useState(null);
  const storage = "terapia-phone";
  const [manual, showManual] = useState(false);
  const [hint, setHint] = useState("");
  function connectInvite(value) {
    const link = value.trim();
    const prefix = location.origin + "/#agenda=";
    const token = link.slice(prefix.length);
    if (!link.startsWith(prefix) || !/^[a-f0-9]{64}$/.test(token)) {
      showManual(true);
      setHint("Copia il link completo dal messaggio di invito e riprova.");
      return;
    }
    try {
      localStorage.setItem(storage, token);
    } catch {
      setHint(
        "Impossibile salvare il link. Controlla le impostazioni di archiviazione.",
      );
      return;
    }
    setHint("");
    showManual(false);
    E("");
    setPhone(token);
  }
  async function forget() {
    if (row?.paired) {
      const { error } = await db.rpc("phone_agenda", {
        secret: phone,
        action: "forget",
      });
      if (error) return alert("Connessione non disponibile. Riprova.");
    }
    installationCookie();
    localStorage.removeItem(storage);
    setPhone(null);

    R(null);
    E("");
    T(0);
  }
  useEffect(() => {
    if (!phone || user) return;
    let active = true;
    async function read() {
      const { data, error } = await db.rpc("phone_agenda", { secret: phone });
      if (!active) return;
      if (error || !data) {
        if (error && (document.hidden || pendingNote)) return;
        setPendingNote(false);
        R(null);
        E(
          error
            ? "Connessione non disponibile. Riprovo automaticamente."
            : "Link non valido o revocato. Chiedi un nuovo link a un familiare.",
        );
        return;
      }
      E("");
      if (
        !homeMode() &&
        !document.cookie.split(/; */).includes(homeCookie + "=" + phone)
      )
        installationCookie(phone);
      setVapid(data.key);
      if (!document.hidden) R({ ...data, paired: true });
    }
    if (!pendingNote) read();
    const timer = setInterval(read, 10000);
    function resume() {
      if (document.hidden) return;
      else read();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      active = false;
      clearInterval(timer);
    };
  }, [phone, user, pendingNote]);
  useEffect(() => {
    let timer;
    function tick() {
      clearTimeout(timer);
      const current = new Date();
      N(current);
      timer = setTimeout(tick, 60000 - (current.getTime() % 60000) + 20);
    }
    tick();
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("pageshow", tick);
    navigator.serviceWorker?.register("/sw.js");
    if (!db) R({ data: demo });
    else {
      const invite = location.hash.match(/^#agenda=([a-f0-9]{64})$/)?.[1];
      let token = invite;
      try {
        token ||= localStorage.getItem(storage);
        if (!token && homeMode()) {
          token = document.cookie
            .split(/; */)
            .find((item) => item.startsWith(homeCookie + "="))
            ?.split("=")[1];
        }
        if (token && /^[a-f0-9]{64}$/.test(token)) {
          localStorage.setItem(storage, token);
          if (homeMode()) installationCookie();
          if (invite) history.replaceState(null, "", location.pathname);
        }
      } catch {}
      if (token && /^[a-f0-9]{64}$/.test(token)) setPhone(token);
    }
    function openInvite() {
      if (/^#agenda=[a-f0-9]{64}$/.test(location.hash)) location.reload();
    }
    window.addEventListener("hashchange", openInvite);
    const auth = db?.auth.onAuthStateChange((_, s) => {
      U(s?.user || null);
      if (!s && !localStorage.getItem(storage)) R(null);
    });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("hashchange", openInvite);
      window.removeEventListener("pageshow", tick);
      auth?.data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!user) return;
    let active = true;
    db.from("push_info")
      .select("public_key")
      .maybeSingle()
      .then(({ data }) => {
        if (active && data?.public_key) setVapid(data.public_key);
      });
    async function refresh() {
      const { data, error } = await db.from("plans").select().maybeSingle();
      if (active) {
        if (error) {
          R(null);
          E("Agenda non disponibile. Controlla rete e autorizzazioni.");
        } else if (!data) {
          R(null);
          E(
            "Profilo in attesa di collegamento. La pagina si aggiorna automaticamente.",
          );
        } else {
          E("");
          R((old) =>
            old?.owner === data.owner && old.version > data.version
              ? old
              : data,
          );
        }
      }
    }
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user]);
  async function save(data) {
    if (!db) {
      R({ data });
      return true;
    }
    B(true);
    const res = await db
      .from("plans")
      .update({ data, version: row.version + 1 })
      .eq("owner", row.owner)
      .eq("version", row.version)
      .select()
      .single();
    B(false);
    if (res.error) {
      alert("Modifica non salvata. Ricarica e verifica i dati.");
      return false;
    }
    R(res.data);
    return true;
  }
  async function disablePush() {
    if (!confirm("Disattivare gli avvisi di questo dispositivo o profilo?"))
      return;
    const { data: deviceData, error } = row.paired
      ? await db.rpc("phone_agenda", { secret: phone, action: "unsubscribe" })
      : await db.from("devices").delete().eq("id", user.id);
    if (row.paired && deviceData) R({ ...deviceData, paired: true });
    alert(error ? "Operazione non riuscita. Riprova." : "Avvisi disattivati.");
  }
  async function push() {
    try {
      if ((await Notification.requestPermission()) !== "granted") throw Error();
      if (!("serviceWorker" in navigator) || !("PushManager" in window))
        throw Error();
      const worker = await navigator.serviceWorker.ready;
      const subscriptionKey = Uint8Array.from(
        atob(vapid.replace(/-/g, "+").replace(/_/g, "/")),
        (c) => c.charCodeAt(0),
      );
      const sub = await worker.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: subscriptionKey,
      });
      const { data: deviceData, error } = row.paired
        ? await db.rpc("phone_agenda", {
            secret: phone,
            action: "subscribe",
            payload: sub.toJSON(),
          })
        : await db
            .from("devices")
            .upsert({ id: user.id, subscription: sub.toJSON() });
      if (error || (row.paired && !deviceData)) throw Error();
      if (row.paired) R({ ...deviceData, paired: true });
      alert("Dispositivo registrato. Verifica gli avvisi con una prova.");
    } catch {
      alert(
        "Avvisi non disponibili. Su iPhone apri Terapia dalla schermata Home.",
      );
    }
  }
  if (!now || (phone && !user && !row && !error))
    return <p>Apertura di Terapia…</p>;
  if (
    !row ||
    (db &&
      (row.paired
        ? !phone || user
        : !user || ![row.owner, row.viewer, row.family2].includes(user.id)))
  )
    return (
      <section>
        <div className="line">
          <h1>Terapia</h1>
          {toggle}
        </div>
        {!user && phone ? (
          <>
            <h2>Dispositivo del paziente</h2>
            <button onClick={forget}>Chiudi</button>
          </>
        ) : (
          <>
            {!user && (
              <div>
                <h2>Apri la terapia</h2>
                <p>
                  Copia il link dal messaggio del familiare, poi torna qui.
                  Basta una volta su questo dispositivo.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      connectInvite(await navigator.clipboard.readText());
                    } catch {
                      showManual(true);
                      setHint("Tieni premuto nel campo e scegli Incolla.");
                    }
                  }}
                >
                  Incolla link e apri
                </button>
                <details
                  open={manual}
                  onToggle={(e) => showManual(e.currentTarget.open)}
                >
                  <summary style={{ paddingBlock: 14 }}>
                    Inserisci il link manualmente
                  </summary>
                  <label>
                    Link di invito
                    <input
                      type="url"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="Incolla qui il link"
                      id="invite-link"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      connectInvite(
                        document.getElementById("invite-link").value,
                      )
                    }
                  >
                    Apri terapia
                  </button>
                </details>
                <p role="status">{hint}</p>
              </div>
            )}
            {user ? (
              <button onClick={() => db.auth.signOut()}>Esci</button>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { error } = await db.auth.signInWithPassword(
                    Object.fromEntries(new FormData(e.target)),
                  );
                  E(error ? "Accesso non riuscito" : "");
                }}
              >
                <h2>Accesso familiari</h2>
                <label>
                  Email
                  <input
                    type="email"
                    autoComplete="username"
                    name="email"
                    required
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    autoComplete="current-password"
                    name="password"
                    required
                  />
                </label>
                <button>Accedi</button>
              </form>
            )}
          </>
        )}
        <p role="status">{error}</p>
      </section>
    );
  const today = date(now),
    selected = day || today,
    time = clock(now),
    viewer = !!db && (row.paired || user?.id === row.owner);
  const { plan, logs, notes, draft } = row.data;
  const items = plan
    .filter((p) => (!p.start || p.start <= today) && (!p.end || p.end >= today))
    .sort((a, b) => a.time.localeCompare(b.time));
  const record = (p) => logs[today + "_" + p.id],
    next = items.find((p) => !record(p) && p.time >= time),
    done = items.filter(record).length;
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  function mark(p) {
    if (viewer || busy || record(p) || date(new Date()) !== today) return;
    if (
      confirm(
        (db ? "Confermi di aver già assunto " : "Simulare la conferma di ") +
          p.name +
          " · " +
          p.dose +
          " delle " +
          p.time +
          "?",
      )
    )
      save({
        ...row.data,
        logs: {
          ...logs,
          [today + "_" + p.id]: { ...p, at: clock(new Date()) },
        },
      });
  }
  const wait = next ? minutes(next.time) - minutes(time) : 0;
  async function savePackage(name, photo) {
    const { error } = await db.rpc("save_package", {
      label_in: name,
      photo,
      expected: row.version,
    });
    if (error) {
      alert("Foto non salvata. Ricarica e verifica il nome del farmaco.");
      return false;
    }
    const response = await db.from("plans").select().single();
    if (response.data) R(response.data);
    return true;
  }
  function medicine(name, dose) {
    return (
      <Medicine
        key={name}
        name={name}
        dose={dose}
        refId={row.data.photos?.[name]}
        source={row.data.webPhotos?.[row.data.photos?.[name]]}
        secret={row.paired ? phone : null}
        db={db}
        editor={!!db && !viewer && tab === 2}
        save={savePackage}
      />
    );
  }
  const agenda = items.map((p) => (
    <section key={p.id} className="slot">
      <time className="doseTime">{p.time}</time>
      <div className="details">
        {medicine(p.name, p.dose)}
        <p>{p.dose}</p>
        <small className={record(p) ? "ok" : p.time < time ? "late" : ""}>
          {record(p)
            ? "✓ Confermato alle " + record(p).at
            : p.time < time
              ? "Da verificare"
              : "In programma"}
        </small>
        {!viewer && !record(p) && (!db || p.time <= time) && (
          <div>
            <button disabled={busy} onClick={() => mark(p)}>
              {db ? "Registra assunzione" : "Simula conferma"}
            </button>
          </div>
        )}
      </div>
    </section>
  ));
  return (
    <>
      <header>
        <span>
          <Heart className="heart" fill="currentColor" size={26} /> Terapia
        </span>
        {toggle}
        {row.paired ? null : db ? (
          <button className="text-sm" onClick={() => db.auth.signOut()}>
            Esci
          </button>
        ) : (
          <button className="text-sm" onClick={() => R({ data: demo })}>
            Ricomincia
          </button>
        )}
      </header>
      <small>
        {db
          ? viewer
            ? "Paziente · terapia in sola lettura"
            : "Familiare · gestione terapia"
          : "Demo · Dati di esempio"}
      </small>
      <div className="line heading">
        <div>
          <p>
            {now.toLocaleDateString("it-IT", {
              ...zone,
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
          <h1>
            {viewer && tab === 4
              ? "Avvisi"
              : tab
                ? tabs[tab]
                : viewer
                  ? "Oggi"
                  : "Riepilogo"}
          </h1>
        </div>
        <div className="currentClock">
          <small>Ora italiana</small>
          <time dateTime={time}>{time}</time>
        </div>
        {items.length > 0 && (tab < 2 || tab === 4) && (
          <div
            className="ring"
            style={{ "--amount": (100 * done) / (items.length || 1) + "%" }}
          >
            <b>
              {done} di {items.length}
            </b>
            <span>conferme</span>
          </div>
        )}
      </div>
      {tab === 2 && db && !viewer && (
        <section>
          <b>Foto delle confezioni</b>
          <p>
            Fotografa il fronte della scatola con nome e dosaggio ben leggibili.
            Evita etichette personali. Le icone sono solo simboli.
          </p>
        </section>
      )}
      {(tab < 2 || tab === 4) && (
        <>
          {!tab && !next && (!draft || items.length > 0) && (
            <section className="hero">
              <b>
                <Pill size={22} /> Oggi
              </b>
              <strong>{items.length - done}</strong>
              <p>
                {!items.length
                  ? "Nessun orario"
                  : done === items.length
                    ? "Tutto confermato"
                    : items.length - done === 1
                      ? "Orario da verificare"
                      : "Orari da verificare"}
              </p>
            </section>
          )}
          {!tab && next && (
            <section className="hero">
              <div className="line">
                <b>
                  <Clock3 size={21} /> Prossimo orario
                </b>
                <span>
                  {wait
                    ? "Tra " +
                      (wait >= 60 ? Math.floor(wait / 60) + " h " : "") +
                      (wait % 60 ? (wait % 60) + " min" : "")
                    : "Adesso"}
                </span>
              </div>
              <strong className="text-5xl block my-3">{next.time}</strong>
              {medicine(next.name, next.dose)}
              {next.dose}
              <button
                onClick={() => {
                  if (!window.speechSynthesis)
                    return alert("Voce non disponibile");
                  let msg = new SpeechSynthesisUtterance(
                    next.time + " " + next.name + " " + next.dose,
                  );
                  msg.lang = "it-IT";
                  speechSynthesis.speak(msg);
                }}
              >
                <Volume2 /> Ascolta
              </button>
            </section>
          )}
          {tab === 4 && (!db || !vapid) && (
            <section>
              <b>
                <Bell /> Avvisi non configurati
              </b>
              <p>Le notifiche sul telefono non sono attive.</p>
            </section>
          )}
          {tab === 4 && db && !viewer && <Devices db={db} />}
          {tab === 4 && row.paired && (
            <section>
              <h2>{row.deviceName}</h2>
              <p>{row.alerts ? "Avvisi registrati" : "Avvisi disattivati"}</p>
              <button
                onClick={() =>
                  confirm(
                    "Revocare questo link? Per riaprire l’agenda servirà un nuovo link.",
                  ) && forget()
                }
              >
                Dimentica questo dispositivo
              </button>
            </section>
          )}
          {tab === 4 && (
            <section>
              {db
                ? "Aggiornamento automatico."
                : "Anteprima sullo stesso dispositivo."}{" "}
              Una conferma mancante va verificata con la persona. Evita di
              ripetere una dose nel dubbio.
            </section>
          )}
          {db && vapid && tab === 4 && (
            <section>
              <p>
                Attiva gli avvisi su ogni dispositivo desiderato. Gli avvisi
                possono arrivare in ritardo. Mantieni anche le sveglie del
                telefono.
              </p>
              <button onClick={push}>
                <Bell /> Attiva avvisi
              </button>{" "}
              <button onClick={disablePush}>Disattiva avvisi</button>
            </section>
          )}
          {(!draft || items.length > 0) && (
            <>
              <div className="line">
                <h2>Orari di oggi</h2>
                <small>Ora italiana</small>
              </div>
              <div className="schedule">
                {agenda.length ? agenda : "Nessun orario configurato."}
              </div>
            </>
          )}
          {tab === 1 && (
            <>
              <h2>Storico · {Object.keys(logs).length} conferme</h2>
              {Object.entries(logs)
                .reverse()
                .map(([k, p]) => (
                  <section key={k}>
                    {k.slice(0, 10)} · {p.time} · {p.name} · {p.dose} · ✓ {p.at}
                  </section>
                ))}
              <button onClick={() => print()}>Stampa / PDF</button>
            </>
          )}
        </>
      )}
      {draft?.groups && tab !== 3 && tab !== 4 && (
        <>
          <section className="draft">
            <b>Prescrizione del {draft.date} · Bozza</b>
            <p>
              Da verificare con il medico prima dell’uso. Queste voci non
              generano avvisi né conferme.
            </p>
          </section>
          <article>
            {draft.groups.map((group, groupIndex) => (
              <div key={group.title}>
                <h2>{group.title}</h2>
                <section className="draftList">
                  {group.rows.map(([label, title, detail], index) => (
                    <div key={index}>
                      <div className="timing">
                        {label.split(/(\d{1,2}:\d{2})/).map((part, i) =>
                          i % 2 ? (
                            <time key={i} className="doseTime">
                              {part}
                            </time>
                          ) : (
                            part
                          ),
                        )}
                      </div>
                      <div className="prescription">
                        {groupIndex < 3 ? (
                          medicine(title, detail)
                        ) : (
                          <b>{title}</b>
                        )}
                        <p>{detail}</p>
                      </div>
                    </div>
                  ))}
                </section>
              </div>
            ))}
            {!viewer && (
              <button onClick={() => print()}>Stampa bozza / PDF</button>
            )}
          </article>
        </>
      )}
      {tab === 2 && (
        <>
          {plan.map((p) => (
            <section key={p.id}>
              <time className="doseTime">{p.time}</time>
              {medicine(p.name, p.dose)}
              <p>{p.dose}</p>
              <small>
                {p.start} {p.end && " fino al " + p.end}{" "}
                {p.stock && " · Scorta " + p.stock}
              </small>
              {!viewer && (
                <button
                  onClick={() =>
                    confirm("Rimuovere questo orario dal piano?") &&
                    save({
                      ...row.data,
                      plan: plan.filter((x) => x.id !== p.id),
                    })
                  }
                >
                  Rimuovi
                </button>
              )}
            </section>
          ))}
          {!viewer && (
            <section>
              <h2>Aggiungi orario quotidiano</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  let f = e.target,
                    p = Object.fromEntries(new FormData(f));
                  if (
                    (p.end && p.end < p.start) ||
                    plan.some(
                      (x) =>
                        x.name.trim().toLowerCase() ===
                          p.name.trim().toLowerCase() && x.time === p.time,
                    )
                  )
                    return alert("Verifica date o orario duplicato");
                  if (
                    confirm(
                      "Hai verificato nome, dose e orario con la prescrizione aggiornata?",
                    ) &&
                    (await save({
                      ...row.data,
                      plan: [...plan, { ...p, id: crypto.randomUUID() }],
                    }))
                  )
                    f.reset();
                }}
              >
                {[
                  "Nome e formulazione",
                  "Dose prescritta",
                  "Orario",
                  "Dal",
                  "Fino al (facoltativo)",
                  "Scorta (facoltativa)",
                ].map((l, i) => (
                  <label key={l}>
                    {l}
                    <input
                      name={
                        ["name", "dose", "time", "start", "end", "stock"][i]
                      }
                      type={["text", "text", "time", "date", "date", "text"][i]}
                      defaultValue={i === 3 ? today : ""}
                      required={i < 4}
                    />
                  </label>
                ))}
                <button disabled={busy}>Salva orario</button>
              </form>
            </section>
          )}
        </>
      )}
      {tab === 3 && db && viewer && (
        <Diary
          key={today}
          db={db}
          day={today}
          patient
          secret={row.paired ? phone : null}
          onPending={setPendingNote}
        />
      )}
      {tab === 3 && !viewer && (
        <section>
          <label>
            Data
            <input
              type="date"
              max={today}
              value={selected}
              onChange={(e) => D(e.target.value)}
            />
          </label>
          {db && (
            <Diary
              key={selected}
              db={db}
              day={selected}
              patient={false}
              secret={null}
              onPending={setPendingNote}
            />
          )}
          <h2>Note dei familiari</h2>
          <form
            key={selected}
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await save({
                  ...row.data,
                  notes: { ...notes, [selected]: e.target.note.value },
                })
              )
                alert("Diario aggiornato");
            }}
          >
            <label>
              Mobilità, tremore, sonno e umore
              <textarea
                rows={6}
                name="note"
                defaultValue={notes[selected]}
                readOnly={!!viewer}
              />
            </label>
            {!viewer && <button>Salva diario</button>}
          </form>
          <button onClick={() => print()}>Stampa / PDF</button>
        </section>
      )}
      <nav className={viewer ? "simple" : ""}>
        {tabs.map((t, i) => {
          if (viewer && i === 1) return null;
          const Icon = viewer && i === 4 ? Bell : icons[i];
          return (
            <button
              key={t}
              className={tab === i ? "active" : ""}
              onClick={() => {
                if (pendingNote && i !== 3) {
                  if (
                    !confirm(
                      "Il diario non è ancora salvato. Uscire e rischiare di perdere le modifiche?",
                    )
                  )
                    return;
                  setPendingNote(false);
                }
                T(i);
                scrollTo(0, 0);
              }}
            >
              <Icon />
              {viewer && i === 4 ? "Avvisi" : t}
            </button>
          );
        })}
      </nav>
    </>
  );
}
