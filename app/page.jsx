"use client";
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
  const [vapid, setVapid] = useState(defaultKey);
  const [tab, T] = useState(0),
    [user, U] = useState(null),
    [row, R] = useState(null),
    [now, N] = useState(null),
    [error, E] = useState(""),
    [day, D] = useState(""),
    [busy, B] = useState(false);
  const [phone, setPhone] = useState(null),
    [code, setCode] = useState("");
  const storage = "terapia-phone";
  function pair() {
    try {
      const token = Array.from(
        crypto.getRandomValues(new Uint8Array(32)),
        (x) => x.toString(16).padStart(2, "0"),
      ).join("");
      localStorage.setItem(storage, token);
      setPhone(token);
    } catch {
      E("Consenti il salvataggio dei dati sul telefono.");
    }
  }
  function forget() {
    localStorage.removeItem(storage);
    setPhone(null);
    setCode("");
    R(null);
    E("");
    T(0);
  }
  async function approve(value) {
    const normalized =
      value === null ? null : value.trim().toLowerCase().replace(/\s/g, "");
    if (value !== null && !/^[a-f0-9]{24}$/.test(normalized))
      return alert("Controlla i 6 gruppi di 4 caratteri.");
    if (
      !confirm(
        value === null
          ? "Revocare l’accesso rapido del paziente?"
          : "Autorizzare il telefono del paziente a leggere terapia, storico e diario? L’eventuale abbinamento precedente e i suoi avvisi verranno disattivati.",
      )
    )
      return;
    const { error } = await db.rpc("link_phone", { code: normalized });
    alert(
      error
        ? "Operazione non riuscita."
        : value === null
          ? "Accesso revocato."
          : "Telefono collegato. Attiva gli avvisi dal telefono del paziente.",
    );
  }
  useEffect(() => {
    if (!phone || user) return;
    let active = true;
    crypto.subtle
      .digest("SHA-256", new TextEncoder().encode(phone))
      .then((buf) => {
        if (active)
          setCode(
            Array.from(new Uint8Array(buf).slice(0, 12), (x) =>
              x.toString(16).padStart(2, "0"),
            )
              .join("")
              .match(/.{4}/g)
              .join(" ")
              .toUpperCase(),
          );
      });
    async function read() {
      const { data, error } = await db.rpc("phone_agenda", { secret: phone });
      if (!active) return;
      if (error || !data) {
        R(null);
        E(
          error
            ? "Connessione non disponibile. Riprovo automaticamente."
            : "In attesa di autorizzazione.",
        );
        return;
      }
      E("");
      setVapid(data.key);
      if (!document.hidden) R({ ...data, paired: true });
    }
    read();
    const timer = setInterval(read, 10000);
    function resume() {
      if (document.hidden) R(null);
      else read();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      active = false;
      clearInterval(timer);
    };
  }, [phone, user]);
  useEffect(() => {
    N(new Date());
    const timer = setInterval(() => N(new Date()), 10000);
    navigator.serviceWorker?.register("/sw.js");
    if (!db) R({ data: demo });
    else
      try {
        setPhone(localStorage.getItem(storage));
      } catch {}
    const auth = db?.auth.onAuthStateChange((_, s) => {
      U(s?.user || null);
      if (!s && !localStorage.getItem(storage)) R(null);
    });
    return () => {
      clearInterval(timer);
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
    if (
      !confirm(
        "Disattivare gli avvisi per questo profilo su tutti i dispositivi?",
      )
    )
      return;
    const { error } = row.paired
      ? await db.rpc("phone_agenda", { secret: phone, action: "unsubscribe" })
      : await db.from("devices").delete().eq("id", user.id);
    alert(
      error
        ? "Operazione non riuscita. Riprova."
        : "Avvisi disattivati per il profilo.",
    );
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
      const { error } = row.paired
        ? await db.rpc("phone_agenda", {
            secret: phone,
            action: "subscribe",
            payload: sub.toJSON(),
          })
        : await db
            .from("devices")
            .upsert({ id: user.id, subscription: sub.toJSON() });
      if (error) throw error;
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
            <h2>Telefono del paziente</h2>
            {code && (
              <>
                <p>
                  Un familiare può autorizzare questo dispositivo da Famiglia →
                  Collega telefono.
                </p>
                <section className="pairCode">{code}</section>
                <button onClick={forget}>Annulla abbinamento</button>
              </>
            )}
          </>
        ) : (
          <>
            {!user && (
              <button className="patient" onClick={pair}>
                Collega telefono paziente
              </button>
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
        secret={row.paired ? phone : null}
        db={db}
        editor={!!db && !viewer && tab === 2}
        save={savePackage}
      />
    );
  }
  const agenda = items.map((p) => (
    <section key={p.id} className="slot">
      <time>{p.time}</time>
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
            ? "Paziente · sola lettura"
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
      {draft?.groups && tab !== 3 && tab !== 4 && (
        <>
          <section className="draft">
            <b>Prescrizione del {draft.date} · Bozza</b>
            <p>
              Da verificare con il medico prima dell’uso. Queste voci non
              generano avvisi né conferme.
            </p>
            {tab !== 2 && tab !== 1 && !(viewer && !tab && !items.length) && (
              <button
                onClick={() => {
                  T(2);
                  scrollTo(0, 0);
                }}
              >
                Vedi prescrizione
              </button>
            )}
          </section>
          {(tab === 1 || tab === 2 || (viewer && !tab && !items.length)) && (
            <article>
              {draft.groups.map((group, groupIndex) => (
                <div key={group.title}>
                  <h2>{group.title}</h2>
                  <section className="draftList">
                    {group.rows.map(([label, title, detail], index) => (
                      <div key={index}>
                        <small>{label}</small>
                        {groupIndex < 3 ? (
                          medicine(title, detail)
                        ) : (
                          <b>{title}</b>
                        )}
                        <p>{detail}</p>
                      </div>
                    ))}
                  </section>
                </div>
              ))}
              {!viewer && (
                <button onClick={() => print()}>Stampa bozza / PDF</button>
              )}
            </article>
          )}
        </>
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
          {tab === 4 && db && !viewer && (
            <section>
              <h2>Collega telefono</h2>
              <p>
                Apri Terapia sul telefono del paziente e scegli “Collega
                telefono paziente”. Inserisci qui solo il codice che vedi sul
                suo schermo.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  approve(e.target.pairing.value);
                }}
              >
                <label>
                  Codice del telefono
                  <input
                    name="pairing"
                    autoComplete="off"
                    spellCheck={false}
                    required
                  />
                </label>
                <button>Autorizza telefono</button>
              </form>
              <button onClick={() => approve(null)}>
                Revoca accesso rapido
              </button>
            </section>
          )}
          {tab === 4 && row.paired && (
            <section>
              <button
                onClick={() =>
                  confirm(
                    "Per riaprire l’agenda servirà un nuovo abbinamento. Continuare?",
                  ) && forget()
                }
              >
                Dimentica questo telefono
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
                Un telefono per profilo. Gli avvisi possono arrivare in ritardo.
                Mantieni anche le sveglie del telefono.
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
      {tab === 2 && (
        <>
          {plan.map((p) => (
            <section key={p.id}>
              <b>{p.time}</b>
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
      {tab === 3 && (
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
          if (viewer && (i === 1 || i === 3)) return null;
          const Icon = viewer && i === 4 ? Bell : icons[i];
          return (
            <button
              key={t}
              className={tab === i ? "active" : ""}
              onClick={() => {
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
