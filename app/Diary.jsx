import { useEffect, useRef, useState } from "react";
import { Mic, CheckCircle2 } from "lucide-react";
const scale = ["Bene", "Così così", "Male"];
const questions = [
  ["sleep", "Come hai dormito?", scale],
  ["walk", "Come cammini oggi?", scale],
  ["tremor", "Quanto tremore hai?", ["Nessuno", "Poco", "Molto"]],
  ["mood", "Come ti senti?", scale],
  ["dizzy", "Hai avuto capogiri?", ["Sì", "No"]],
];
export default function Diary({ db, secret, day, patient, onPending }) {
  const [entry, setEntry] = useState(null),
    [draft, setDraft] = useState({}),
    [status, S] = useState("Caricamento…"),
    [issue, I] = useState(""),
    [listening, L] = useState(false);
  const state = useRef({
      entry: null,
      changes: {},
      running: false,
      blocked: false,
    }),
    speech = useRef(null);
  const s = state.current;
  function update(data) {
    s.entry = data;
    setEntry(data);
  }
  async function refresh() {
    if (s.running || Object.keys(s.changes).length) return;
    const serial = (s.serial = (s.serial || 0) + 1);
    const { data, error } = await db.rpc("patient_diary", {
      entry_date: day,
      secret,
    });
    if (serial !== s.serial || s.running || Object.keys(s.changes).length)
      return;
    if (error || !data) {
      S("Aggiornamento non riuscito. Riprovo tra poco.");
      return;
    }
    update(data);
    S("");
  }
  async function flush() {
    clearTimeout(s.timer);
    if (s.running || s.blocked) return;
    s.running = true;
    try {
      while (Object.keys(s.changes).length) {
        const key = Object.keys(s.changes)[0],
          answer = s.changes[key];
        const { data, error } = await db.rpc("patient_diary", {
          entry_date: day,
          secret,
          field_name: key,
          answer,
          previous: s.entry.answers[key] ?? null,
        });
        if (error || !data) throw Error();
        if (data.conflict) {
          s.blocked = true;
          s.remote = data;
          I("conflict");
          S(
            "Modifica non salvata. Un altro dispositivo ha aggiornato il diario.",
          );
          return;
        }
        const previous = s.entry.answers;
        update(data);
        if (s.changes[key] === answer) delete s.changes[key];
        setDraft({ ...s.changes });
        for (const k of Object.keys(s.changes)) {
          if (
            k !== key &&
            previous[k] !== data.answers[k] &&
            s.changes[k] !== data.answers[k]
          ) {
            s.blocked = true;
            s.remote = data;
            I("conflict");
            S(
              "Modifica non salvata. Il diario è cambiato su un altro dispositivo.",
            );
            return;
          }
        }
      }
      I("");
      S("");
      onPending(false);
    } catch {
      s.blocked = true;
      I("retry");
      S("Non salvato. Controlla la connessione e riprova.");
    } finally {
      s.running = false;
    }
  }
  function change(key, value) {
    s.serial++;
    s.changes[key] = value;
    setDraft({ ...s.changes });
    onPending(true);
    if (s.blocked) return;
    S("Salvataggio…");
    clearTimeout(s.timer);
    if (key === "text") s.timer = setTimeout(flush, 650);
    else flush();
  }
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 12000);
    function resume() {
      if (document.hidden) flush();
      else refresh();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearInterval(timer);
      clearTimeout(s.timer);
      document.removeEventListener("visibilitychange", resume);
      speech.current?.abort();
      flush();
    };
  }, []);
  function dictate() {
    if (listening) {
      speech.current?.stop();
      return;
    }
    const Recognizer =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognizer)
      return alert("Tocca la casella e usa il microfono della tastiera.");
    if (
      !confirm(
        "Il servizio vocale del browser può elaborare la voce online. Il testo verrà salvato e condiviso con i familiari. Continuare?",
      )
    )
      return;
    const rec = (speech.current = new Recognizer());
    rec.lang = "it-IT";
    rec.onresult = (e) => {
      const note = (
        (s.changes.text ?? s.entry.answers.text ?? "") +
        " " +
        e.results[0][0].transcript
      ).trim();
      if (note.length > 2000)
        return alert("Testo troppo lungo. Accorcia la nota e riprova.");
      change("text", note);
      flush();
    };
    rec.onend = () => L(false);
    rec.onerror = (e) => {
      L(false);
      if (e.error !== "aborted")
        alert("Dettatura non disponibile. Usa il microfono della tastiera.");
    };
    try {
      rec.start();
      L(true);
    } catch {
      L(false);
    }
  }
  const answers = { ...entry?.answers, ...draft };
  return (
    <div className="diary">
      <section>
        <h2>{patient ? "Come va oggi?" : "Diario del paziente"}</h2>
        {patient && (
          <p>
            Le risposte vengono salvate automaticamente e condivise con i tuoi
            familiari.
          </p>
        )}
        <p role="status">
          {status ||
            (entry?.changed ? (
              <>
                <CheckCircle2 size={20} /> {patient ? "Salvato" : "Aggiornato"}{" "}
                alle{" "}
                {new Date(entry.changed).toLocaleTimeString("it-IT", {
                  timeZone: "Europe/Rome",
                  timeStyle: "short",
                })}
              </>
            ) : patient ? (
              "Rispondi alle domande che vuoi."
            ) : (
              "Nessuna risposta per questa giornata."
            ))}
        </p>
        {issue === "conflict" && (
          <>
            <p>Risposte salvate su un altro dispositivo</p>
            <p>{Object.values(s.remote.answers).join(" · ")}</p>
            <button
              onClick={() => {
                update(s.remote);
                s.changes = {};
                setDraft({});
                s.blocked = false;
                I("");
                S("");
                onPending(false);
              }}
            >
              Usa quelle salvate
            </button>
          </>
        )}
        {issue && (
          <button
            onClick={() => {
              if (issue === "conflict") update(s.remote);
              s.blocked = false;
              I("");
              S("Salvataggio…");
              flush();
            }}
          >
            {issue === "conflict" ? "Salva le mie modifiche" : "Riprova"}
          </button>
        )}
      </section>
      {entry && (patient || entry.changed) && (
        <>
          {questions.map(([key, title, values]) => (
            <section key={key}>
              <h2>{title}</h2>
              {patient ? (
                <div className="answers">
                  {values.map((v, i) => (
                    <button
                      key={v}
                      aria-pressed={answers[key] === v}
                      onClick={() => change(key, v)}
                    >
                      {values.length === 3 && (
                        <span aria-hidden="true">
                          {
                            (key === "tremor"
                              ? ["🟢", "🟠", "🔴"]
                              : ["🙂", "😐", "🙁"])[i]
                          }
                        </span>
                      )}
                      {v}
                    </button>
                  ))}
                </div>
              ) : (
                <b>{answers[key] || "Nessuna risposta"}</b>
              )}
            </section>
          ))}
          <section>
            <h2>Note del paziente</h2>
            {patient ? (
              <>
                <button onClick={dictate}>
                  <Mic />{" "}
                  {listening ? "Termina dettatura" : "Racconta come ti senti"}
                </button>
                <textarea
                  aria-label="Note del paziente"
                  placeholder="Scrivi o detta una nota…"
                  maxLength={2000}
                  rows={5}
                  value={answers.text ?? ""}
                  onBlur={flush}
                  onChange={(e) => change("text", e.target.value)}
                />
                <small>{status || "Salvataggio automatico"}</small>
              </>
            ) : (
              <p style={{ whiteSpace: "pre-wrap" }}>
                {answers.text || "Nessuna nota"}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
