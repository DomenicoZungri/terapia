import { useState, useEffect } from "react";
import { Share, Copy } from "lucide-react";
const hex = (bytes) =>
  Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
export default function Devices({ db }) {
  const [list, set] = useState(null),
    [busy, B] = useState(false),
    [message, M] = useState(""),
    [link, L] = useState(null);
  useEffect(() => {
    let active = true;
    async function refresh() {
      const { data, error } = await db.rpc("manage_phones");
      if (active && !error) set(data);
      if (active && error) M("Elenco non disponibile. Riprova.");
    }
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [db]);
  async function create(e) {
    e.preventDefault();
    const form = e.target,
      name = form.deviceName.value.trim();
    if (!name) return M("Inserisci un nome.");
    B(true);
    try {
      const token = hex(crypto.getRandomValues(new Uint8Array(32)));
      const code = hex(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(token),
          ),
        ).slice(0, 12),
      );
      const { error, data } = await db.rpc("manage_phones", {
        code,
        device_name: name,
      });
      if (error)
        return M(
          error.code === "23505"
            ? "Nome già usato. Scegline un altro."
            : "Operazione non riuscita.",
        );
      set(data);
      L({ name, url: location.origin + "/#agenda=" + token });
      M("");
      form.reset();
    } finally {
      B(false);
    }
  }
  async function remove(d) {
    if (!confirm("Revocare questo link e i suoi avvisi per " + d.name + "?"))
      return;
    const { data, error } = await db.rpc("manage_phones", { remove_id: d.id });
    if (error) return M("Riprova tra poco.");
    if (link?.name === d.name) L(null);
    set(data);
    M("Accesso revocato.");
  }
  async function send(share) {
    try {
      if (share) await navigator.share({ title: "Terapia", url: link.url });
      else {
        await navigator.clipboard.writeText(link.url);
        M("Link copiato.");
      }
    } catch (e) {
      if (e.name !== "AbortError") M("Copia il link dalla casella.");
    }
  }
  return (
    <section>
      <h2>Accesso del paziente</h2>
      <p>
        Crea un link per ogni telefono o tablet. Chi riceve il link può leggere
        la terapia. Invialo solo al paziente.
      </p>
      {link ? (
        <div>
          <h2>{link.name}</h2>
          <p>
            Copia o condividi ora il link. Per sicurezza non verrà mostrato di
            nuovo. Su iPad, copia il link dal messaggio e scegli «Incolla link e
            apri» in Terapia dalla Home.
          </p>
          <input
            aria-label="Link privato"
            readOnly
            value={link.url}
            onFocus={(e) => e.target.select()}
          />
          {typeof navigator !== "undefined" && navigator.share && (
            <button onClick={() => send(true)}>
              <Share /> Condividi
            </button>
          )}{" "}
          <button onClick={() => send(false)}>
            <Copy /> Copia link
          </button>
          <button
            onClick={() => {
              L(null);
              M("");
            }}
          >
            Fine
          </button>
        </div>
      ) : (
        <form onSubmit={create}>
          <label>
            Nome del dispositivo
            <input
              name="deviceName"
              placeholder="Es. Tablet di casa"
              required
              maxLength={60}
            />
          </label>
          <button disabled={busy}>Crea link per il paziente</button>
        </form>
      )}
      <p role="status">{message}</p>
      <h2>Link autorizzati{list ? " · " + list.length : ""}</h2>
      {list?.map((d) => (
        <div key={d.id} className="line device">
          <div>
            <b>{d.name}</b>
            <small>
              {d.alerts ? "Avvisi registrati" : "Avvisi disattivati"}
            </small>
          </div>
          <button disabled={busy} onClick={() => remove(d)}>
            Revoca
          </button>
        </div>
      ))}
    </section>
  );
}
