import { useEffect, useRef, useState } from "react";
import { Camera, Droplets, Package, Tablets, ZoomIn } from "lucide-react";

async function compress(file) {
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 900 / Math.max(img.width, img.height));
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  for (const q of [0.82, 0.68, 0.5]) {
    const jpeg = canvas.toDataURL("image/jpeg", q);
    if (jpeg.length < 350000) return jpeg;
  }
  throw Error();
}

export default function Medicine({
  name,
  dose,
  refId,
  secret,
  db,
  editor,
  save,
}) {
  const [photo, setPhoto] = useState(null),
    [preview, P] = useState(null),
    [pending, B] = useState(false);
  const file = useRef(),
    dialog = useRef();
  useEffect(() => {
    let active = true;
    setPhoto(null);
    if (refId)
      db.rpc("read_package", { photo_id: refId, secret }).then(({ data }) => {
        if (active && data?.startsWith("data:image/jpeg;base64,"))
          setPhoto({ id: refId, url: data });
      });
    return () => {
      active = false;
    };
  }, [refId, secret, db]);
  const src = photo?.id === refId ? photo?.url : null;
  const drops = /gocce/i.test(dose),
    tablets = /compress/i.test(dose);
  const Icon = drops ? Droplets : tablets ? Tablets : Package;
  async function change(value) {
    B(true);
    try {
      if (await save(name, value)) {
        P(null);
        dialog.current.close();
      }
    } finally {
      B(false);
    }
  }
  return (
    <div className="medicine">
      <div className="drugLabel">
        {src ? (
          <button
            className="pack"
            aria-label={"Ingrandisci " + name}
            onClick={() => dialog.current.showModal()}
          >
            <img src={src} alt={name} />
            <ZoomIn size={20} />
          </button>
        ) : (
          <span
            className={drops ? "symbol drops" : "symbol"}
            aria-hidden="true"
          >
            <Icon size={34} strokeWidth={2} />
          </span>
        )}
        <strong>{name}</strong>
      </div>
      {refId && !src && <small>Foto non disponibile al momento</small>}
      {editor && (
        <>
          <input
            hidden
            ref={file}
            type="file"
            accept="image/*"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                P(await compress(f));
                dialog.current.showModal();
              } catch {
                alert("Immagine non leggibile. Prova con una foto JPEG.");
              }
            }}
          />
          <button className="camera" onClick={() => file.current.click()}>
            <Camera size={19} /> {refId ? "Cambia foto" : "Aggiungi foto"}
          </button>
          {refId && (
            <button
              className="camera"
              disabled={pending}
              onClick={() =>
                confirm("Rimuovere la foto di " + name + "?") && change(null)
              }
            >
              Rimuovi foto
            </button>
          )}
        </>
      )}
      <dialog ref={dialog} onClose={() => P(null)}>
        <h2>{name}</h2>
        {(preview || src) && <img src={preview || src} alt={name} />}
        {preview && (
          <>
            <p>
              Controlla nome, dosaggio e formulazione. La foto sarà visibile per
              tutte le voci con questo stesso nome.
            </p>
            <button disabled={pending} onClick={() => change(preview)}>
              Salva foto
            </button>
          </>
        )}
        <button disabled={pending} onClick={() => dialog.current.close()}>
          {preview ? "Annulla" : "Chiudi"}
        </button>
      </dialog>
    </div>
  );
}
