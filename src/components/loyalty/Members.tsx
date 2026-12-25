import { useRef, useState, useEffect } from "react";
import { send, notice } from "../api";
import type { Workspace } from "./Studio";

export function Camera({
  en,
  read,
}: {
  en: boolean;
  read: (s: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [running, start] = useState(false),
    [message, say] = useState("");
  useEffect(() => {
    if (!running) return;
    let done = false,
      stream: MediaStream | undefined,
      timer: number | undefined;
    async function scan() {
      try {
        const Detector = (
          window as unknown as {
            BarcodeDetector?: new (options: { formats: string[] }) => {
              detect: (
                source: HTMLVideoElement,
              ) => Promise<{ rawValue: string }[]>;
            };
          }
        ).BarcodeDetector;
        if (!Detector) throw Error();
        const detector = new Detector({ formats: ["qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (done) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        async function frame() {
          if (done) return;
          try {
            const [result] = await detector.detect(v);
            if (done) return;
            if (result) {
              read(result.rawValue.slice(0, 128));
              start(false);
              return;
            }
            timer = window.setTimeout(frame, 250);
          } catch {
            start(false);
            say(en ? "Scan failed" : "Lecture impossible");
          }
        }
        await frame();
      } catch {
        if (!done) {
          start(false);
          say(
            en
              ? "Camera or QR detection unavailable. Paste the code."
              : "Caméra ou détection QR indisponible. Collez le code.",
          );
        }
      }
    }
    void scan();
    return () => {
      done = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [running, en, read]);
  return (
    <>
      <button
        className="dark"
        onClick={() => {
          say("");
          start(!running);
        }}
      >
        {running
          ? en
            ? "Stop"
            : "Arrêter"
          : en
            ? "Scan with camera"
            : "Scanner avec la caméra"}
      </button>
      <video hidden={!running} muted playsInline ref={video} />
      <p role="status">{message}</p>
    </>
  );
}
function Member({
  card,
  en,
  owner,
  refresh,
}: {
  card: Workspace["cards"][number];
  en: boolean;
  owner: boolean;
  refresh: () => void;
}) {
  const [qr, show] = useState(""),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const t = (fr: string, english: string) => (en ? english : fr);
  return (
    <div className="row">
      <button
        onClick={async () => {
          dialog.current?.showModal();
          try {
            const q = await import("qrcode");
            show(
              await q.toDataURL("offclassic:card:" + card.id, { width: 192 }),
            );
          } catch {
            say(t("QR indisponible", "QR unavailable"));
          }
        }}
      >
        {card.label} ↗
      </button>
      <b>{card.points} pts</b>
      <dialog ref={dialog}>
        <div className="line">
          <h2>{card.label}</h2>
          <button onClick={() => dialog.current?.close()}>
            {t("Fermer", "Close")}
          </button>
        </div>
        {qr && (
          <svg width="192" height="192" aria-label="QR" role="img">
            <image href={qr} width="192" height="192" />
          </svg>
        )}
        <p>{card.points} pts</p>
        {owner && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const form = e.currentTarget,
                fd = new FormData(form),
                delta = Number(fd.get("delta"));
              if (
                !delta ||
                !window.confirm(
                  card.label +
                    " · " +
                    (delta > 0 ? "+" : "") +
                    delta +
                    " pts ?",
                )
              )
                return;
              wait(true);
              try {
                await send({
                  action: "points",
                  id: card.id,
                  requestId: (form.dataset.key ??= crypto.randomUUID()),
                  delta,
                  reason: fd.get("reason"),
                });
                dialog.current?.close();
                refresh();
              } catch (err) {
                say(notice(err, en));
              } finally {
                wait(false);
              }
            }}
          >
            <label>
              {t(
                "Points à ajouter (+) ou retirer (−)",
                "Points to add (+) or deduct (−)",
              )}{" "}
              <input
                required
                type="number"
                name="delta"
                min="-10000"
                max="10000"
              />
            </label>
            <label>
              {t("Motif", "Reason")}{" "}
              <input required maxLength={80} name="reason" />
            </label>
            <button disabled={busy} className="dark">
              {t("Vérifier", "Review")}
            </button>
          </form>
        )}
        <p role="status">{message}</p>
      </dialog>
    </div>
  );
}
export default function Members({
  space,
  en,
  refresh,
}: {
  space: Workspace;
  en: boolean;
  refresh: () => void;
}) {
  const [q, find] = useState("");
  const list = space.cards.filter((c) =>
    c.label.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <input
        type="search"
        placeholder={
          en ? "Search first 100 cards" : "Chercher parmi 100 cartes"
        }
        value={q}
        onChange={(e) => find(e.target.value)}
      />
      {list.length ? (
        list.map((c) => (
          <Member
            key={c.id}
            en={en}
            card={c}
            owner={space.role === "owner" && !c.club}
            refresh={refresh}
          />
        ))
      ) : (
        <p>{en ? "No matching cards" : "Aucune carte correspondante"}</p>
      )}
    </>
  );
}
