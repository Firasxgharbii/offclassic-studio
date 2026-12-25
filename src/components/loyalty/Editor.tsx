"use client";
import { barbeCercleVerso } from "@/lib/loyalty/barbe-blanche";
import { useState, useEffect, useRef } from "react";
import { Canvas, FabricText, FabricImage, Rect, Ellipse, Gradient } from "fabric";
import {
  Undo2,
  Redo2,
  Lock,
  Copy,
  Trash2,
  MoveUp,
  MoveDown,
  Smartphone,
  ZoomIn,
  ZoomOut,
  Save,
  Download,
  LayoutTemplate, Shapes, Type, ImagePlus, SlidersHorizontal, Layers3,
} from "lucide-react";
import {
  design,
  layer,
  fonts,
  vars,
  programs,
  templates,
  names,
  type Design,
  type Layer,
} from "@/lib/loyalty/model";
import { barbeBlanche, barbeBlancheBlack, barbeContrast } from "@/lib/loyalty/barbe-blanche";
import { creativeItems, creativeLayers } from "@/lib/loyalty/creative";
import { send, notice } from "../api";
import { Preview, type Workspace } from "./Studio";
import CercleExperience from "./CercleExperience";

async function object(l: Layer) {
  const props = {
    left: l.x,
    top: l.y,
    angle: l.angle,
    originX: "center" as const,
    originY: "center" as const,
    fill: l.fill,
    opacity: l.opacity,
    selectable: !l.locked,
    evented: !l.locked,
    strokeWidth: 0,
    lockScalingFlip: true,
    lockSkewingX: true,
    lockSkewingY: true,
    borderColor: "#787878",
    cornerColor: "#333",
    cornerStyle: "circle" as const,
    transparentCorners: false,
  };
  if (l.kind === "text") {
    const fontFamily = getComputedStyle(document.body)
      .getPropertyValue(vars[l.font])
      .split(",")[0]
      .trim();
    await document.fonts.load(l.h + "px " + fontFamily);
    return new FabricText(l.value, {
      ...props,
      fontSize: l.h,
      fontFamily,
      fontWeight: l.bold ? 800 : 400,
      lockUniScaling: true,
    });
  }
  if (l.src) {
    const img = await FabricImage.fromURL(l.src);
    return img.set({
      ...props,
      scaleX: l.w / img.width,
      scaleY: l.h / img.height,
    });
  }
  return l.kind === "ellipse"
    ? new Ellipse({ ...props, rx: l.w / 2, ry: l.h / 2 })
    : new Rect({ ...props, width: l.w, height: l.h });
}
async function png(file: File) {
  if (
    file.size > 2 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 12000000) throw Error();
    const c = document.createElement("canvas"),
      scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
    c.width = Math.max(1, Math.round(bitmap.width * scale));
    c.height = Math.max(1, Math.round(bitmap.height * scale));
    c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
    return {
      ...layer("image", 400, 240, c.width * 0.42, c.height * 0.42, "#ffffff"),
      src: c.toDataURL(),
    };
  } finally {
    bitmap.close();
  }
}
export default function Editor({
  doc,
  set,
  en,
  space,
  saved,
}: {
  doc: Design;
  set: (d: Design) => void;
  en: boolean;
  space?: Workspace;
  saved: (d: Design, id: string) => void;
}) {
  const t = (fr: string, english: string) => (en ? english : fr);
  const ref = useRef<HTMLCanvasElement>(null),
    canvas = useRef<Canvas | null>(null),
    stage = useRef<HTMLDivElement>(null);
  const [index, pick] = useState(-1),
    [past, before] = useState<Design[]>([]),
    [future, after] = useState<Design[]>([]),
    [zoom, magnify] = useState(1),
    [phone, show] = useState(false),
    [status, msg] = useState(""),
    [busy, wait] = useState(false),
    [ready, rendered] = useState<Design>();
  const [drawer, open] = useState(""),
    [grid, snap] = useState(0),
    [left, width] = useState(260),
    [right, resizePanel] = useState(300),
    [selected, mark] = useState<number[]>([]),
    [auto, enable] = useState(false);
  const [templateQuery, setTemplateQuery] = useState("");
  const [templateLimit, setTemplateLimit] = useState(12);
  const [creativeQuery, setCreativeQuery] = useState("");
  const [creativeFamily, setCreativeFamily] = useState(-1);
  const layers = doc.layers,
    current = layers[index];
  const invalid = t(
    "Format ou taille invalide. PNG, JPEG, WebP ≤ 2 Mo, 12 Mpx. Design ≤ 2,9 Mo, 80 calques.",
    "Invalid format or size. PNG, JPEG, WebP ≤ 2 MB, 12 MP. Design ≤ 2.9 MB, 80 layers.",
  );
  function commit(d: Design, next = index) {
    if (
      !design.safeParse(d).success ||
      new Blob([JSON.stringify(d)]).size > 2900000
    ) {
      msg(invalid);
      set({ ...doc });
      return;
    }
    mark([]);
    before([...past.slice(-39), doc]);
    after([]);
    set(d);
    pick(next);
    msg("");
  }
  function change(p: Partial<Layer>, i = index) {
    commit(
      { ...doc, layers: layers.map((l, j) => (i === j ? { ...l, ...p } : l)) },
      i,
    );
  }
  function add(l: Layer) {
    commit({ ...doc, layers: [...layers, l] }, layers.length);
    show(false);
    open("right");
  }
  function remove() {
    if (current && !current.locked)
      commit({ ...doc, layers: layers.filter((_, j) => j !== index) }, -1);
  }
  function move(step: number) {
    const a = layers.slice();
    a.splice(index, 1);
    a.splice(index + step, 0, current);
    commit({ ...doc, layers: a }, index + step);
  }
  useEffect(() => {
    const c = (canvas.current = new Canvas(ref.current!, {
      width: 800,
      height: 480,
      selection: false,
      preserveObjectStacking: true,
      uniformScaling: true,
    }));
    return () => {
      void c.dispose();
    };
  }, []);
  useEffect(() => {
    const c = canvas.current!,
      el = stage.current!;
    function resize() {
      const w = Math.round(
        Math.max(160, Math.min(800, el.clientWidth - (window.innerWidth <= 740 ? 24 : 48))) *
          zoom,
      );
      c.setDimensions({ width: w, height: w * 0.6 });
      c.setZoom(w / 800);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    return () => observer.disconnect();
  }, [zoom]);
  useEffect(() => {
    const c = canvas.current!;
    let cancelled = false;
    Promise.all(layers.map(object))
      .then((objects) => {
        if (cancelled) return;
        c.clear();
        c.backgroundColor = doc.gradient ? new Gradient({
          type: "linear", gradientUnits: "pixels",
          coords: { x1: 0, y1: 0, x2: doc.gradient.direction === "vertical" ? 0 : 800, y2: doc.gradient.direction === "horizontal" ? 0 : 480 },
          colorStops: [{ offset: 0, color: doc.bg }, { offset: 1, color: doc.gradient.end }],
        }) : doc.bg;
        objects.forEach((o, i) => {
          if (o instanceof FabricText)
            o.setControlsVisibility({
              mt: false,
              mb: false,
              ml: false,
              mr: false,
            });
          o.on("selected", () => pick(i));
          o.on("moving", () => {
            if (grid) {
              o.left = Math.round(o.left / grid) * grid;
              o.top = Math.round(o.top / grid) * grid;
            }
          });
          o.on("modified", () => {
            const p = {
              x: o.left,
              y: o.top,
              angle: o.angle,
              h: layers[i].h * o.scaleY,
              w: o instanceof FabricText ? 1 : o.width * o.scaleX,
            };
            const start = layers[i];
            commit(
              {
                ...doc,
                layers: layers.map((l, j) =>
                  j === i
                    ? { ...l, ...p }
                    : !l.locked &&
                        ((start.group && start.group === l.group) ||
                          (selected.includes(i) && selected.includes(j)))
                      ? { ...l, x: l.x + p.x - start.x, y: l.y + p.y - start.y }
                      : l,
                ),
              },
              i,
            );
          });
          c.add(o);
        });
        if (objects[index]?.selectable) c.setActiveObject(objects[index]);
        c.requestRenderAll();
        rendered(doc);
      })
      .catch(() => {
        if (!cancelled) msg(invalid);
      });
    return () => {
      cancelled = true;
    };
    // Selection changes are applied directly to avoid interrupting pointer drags.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, grid, selected]);
  function choose(i: number) {
    pick(i);
    open("right");
    const c = canvas.current!;
    c.discardActiveObject();
    if (c.item(i)?.selectable) c.setActiveObject(c.item(i));
    c.requestRenderAll();
  }
  function history(back: boolean) {
    mark([]);
    const source = back ? past : future;
    if (!source.length) return;
    before(back ? past.slice(0, -1) : [...past, doc]);
    after(back ? [...future, doc] : future.slice(0, -1));
    set(source[source.length - 1]);
    pick(-1);
    msg("");
  }
  function download(json: boolean) {
    const c = canvas.current!,
      a = document.createElement("a");
    a.download = "offclassic." + (json ? "json" : "png");
    a.href = json
      ? URL.createObjectURL(
          new Blob([JSON.stringify(doc)], { type: "application/json" }),
        )
      : c.toDataURL({
          format: "png",
          multiplier: 3 / c.getZoom(),
          enableRetinaScaling: false,
        });
    a.click();
    if (json) URL.revokeObjectURL(a.href);
  }
  function exportVector() {
    if (ready !== doc) return;
    const c = canvas.current!;
    const svg = c.toSVG({ width: "800", height: "480", viewBox: { x: 0, y: 0, width: 800, height: 480 } });
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "offclassic.svg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function printCard() {
    if (ready !== doc) return;
    const c = canvas.current!;
    const url = c.toDataURL({ format: "png", multiplier: 3 / c.getZoom(), enableRetinaScaling: false });
    const win = window.open("", "_blank");
    if (!win) { msg(t("Autorisez les fenêtres contextuelles", "Allow pop-ups")); return; }
    win.opener = null;
    win.document.title = "OffClassic — Print";
    const style = win.document.createElement("style");
    style.textContent = "@page{size:A4;margin:15mm}body{margin:0}img{display:block;width:85.6mm;height:51.36mm;print-color-adjust:exact}";
    win.document.head.append(style);
    const img = win.document.createElement("img");
    img.alt = "OffClassic";
    img.onload = () => { win.focus(); win.print(); };
    win.document.body.append(img);
    img.src = url;
  }
  async function save() {
    wait(true);
    try {
      if (space) {
        const result = await send({
          action: "loyalty",
          owner: space.owner,
          requestId: crypto.randomUUID(),
          document: doc,
        });
        if (result.id) saved(doc, result.id);
        msg(t("Révision enregistrée", "Revision saved"));
      } else {
        localStorage.setItem("oc-draft", JSON.stringify(doc));
        msg(t("Enregistré sur cet appareil", "Saved on this device"));
      }
    } catch (e) {
      msg(space ? notice(e, en) : invalid);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!auto || !past.length || busy || space?.role === "employee") return;
    const timer = setTimeout(() => void save(), 6000);
    return () => clearTimeout(timer);
    // Only schedule on edits and opt-in changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, doc]);
  function restore() {
    try {
      commit(
        design.parse(
          space
            ? space.latest?.document
            : JSON.parse(localStorage.getItem("oc-draft") ?? "null"),
        ),
        -1,
      );
    } catch {
      msg(t("Aucune sauvegarde valide", "No valid save"));
    }
  }
  const kinds = t(
    "Texte|Rectangle|Ellipse|Image",
    "Text|Rectangle|Ellipse|Image",
  ).split("|");
  const types = ["text", "rect", "ellipse", "image"] as const;
  const labels = t(
    "Tampons|Points|Remise|Récompense|VIP|Abonnement|Coupon",
    "Stamps|Points|Cashback|Reward|VIP|Subscription|Coupon",
  ).split("|");
  const ink = parseInt(doc.bg.slice(1, 3), 16) > 125 ? "#111111" : "#f8f5ee";
  function tool(i: number, x = 400, y = 240) {
    add(
      layer(
        types[i],
        x,
        y,
        180,
        i === 0 ? 48 : 110,
        ink,
        i === 0 ? kinds[0] : "",
      ),
    );
  }
  return (
    <div
      className="oc-editor-v6"
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).matches("input,select,textarea")) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          history(!e.shiftKey);
        }
        if (
          (e.ctrlKey || e.metaKey) &&
          e.key.toLowerCase() === "d" &&
          current &&
          !current.locked
        ) {
          e.preventDefault();
          add({
            ...current,
            x: current.x + 12,
            y: current.y + 12,
            group: undefined,
          });
        }
        if (e.key === "Delete") remove();
        if (current && !current.locked && e.key.startsWith("Arrow")) {
          e.preventDefault();
          change({
            x:
              current.x +
              (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0),
            y:
              current.y +
              (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0),
          });
        }
      }}
    >
      <div className="tools oc-editor-toolbar">
        <strong className="oc-editor-title"><LayoutTemplate size={19} /> {t("Atelier de création", "Design workspace")}</strong>
        <button onClick={() => commit(templates(en).at(-1)!, -1)}>
          {t("Page blanche", "Blank card")}
        </button>
        <button
          aria-label={t("Annuler", "Undo")}
          disabled={!past.length}
          onClick={() => history(true)}
        >
          <Undo2 size={16} />
        </button>
        <button
          aria-label={t("Rétablir", "Redo")}
          disabled={!future.length}
          onClick={() => history(false)}
        >
          <Redo2 size={16} />
        </button>
        <button
          aria-label="Zoom −"
          onClick={() => magnify(Math.max(0.4, zoom - 0.2))}
        >
          <ZoomOut size={16} />
        </button>
        {Math.round(zoom * 100)}%
        <button
          aria-label="Zoom +"
          onClick={() => magnify(Math.min(3, zoom + 0.2))}
        >
          <ZoomIn size={16} />
        </button>
        <button aria-pressed={phone} onClick={() => show(!phone)}>
          <Smartphone size={16} />
          {phone ? t("Éditer", "Edit") : t("Aperçu", "Preview")}
        </button>
        <button
          title="2400 × 1440"
          onClick={() => download(false)}
          disabled={ready !== doc}
        >
          <Download size={16} /> PNG
        </button>
        <details className="oc-editor-advanced">
          <summary>{t("Plus d’options", "More options")}</summary>
          <button onClick={() => download(true)}>{t("Exporter JSON", "Export JSON")}</button>
          <button disabled={ready !== doc} onClick={exportVector}>SVG</button>
          <button disabled={ready !== doc} onClick={printCard}>{t("Imprimer / PDF", "Print / PDF")}</button>
          <button onClick={restore}>{t("Restaurer", "Restore")}</button>
        </details>
        <button
          className="dark"
          onClick={save}
          disabled={busy || space?.role === "employee"}
        >
          <Save size={16} />
          {t("Enregistrer", "Save")} ·{" "}
          {space ? t("compte", "account") : t("local", "device")}
        </button>
        <span role="status">{status}</span>
      </div>
      <div className="mobile-tools">
        <button
          aria-expanded={drawer === "left"}
          onClick={() => open(drawer === "left" ? "" : "left")}
        >
          {t("Éléments", "Elements")}
        </button>
        <button
          aria-expanded={drawer === "right"}
          onClick={() => open(drawer === "right" ? "" : "right")}
        >
          {t("Calques et propriétés", "Layers and properties")}
        </button>
      </div>
      <div
        className={"desk " + drawer}
        style={
          {
            "--left": left + "px",
            "--right": right + "px",
          } as React.CSSProperties
        }
      >
        <div className="panel">
          <h3 className="oc-panel-heading"><Shapes size={18} /> {t("Création", "Create")}</h3>
          <div className="oc-workspace-nav">
            <button onClick={(e) => { const panel = e.currentTarget.closest(".panel"); const library = panel?.querySelector<HTMLDetailsElement>(".oc-creative-library"); if (library) { library.open = true; library.scrollIntoView({ block: "nearest" }); } }}><Shapes size={18}/>{t("Graphismes", "Graphics")}</button>
            <button onClick={() => tool(0)}><Type size={18}/>{t("Texte", "Text")}</button>
            <button onClick={(e) => e.currentTarget.closest(".panel")?.querySelector<HTMLInputElement>('input[aria-label="Image"]')?.click()}><ImagePlus size={18}/>{t("Image", "Image")}</button>
            <button onClick={(e) => { const kit = e.currentTarget.closest(".panel")?.querySelector<HTMLDetailsElement>(".oc-brand-kit"); if (kit) { kit.open = true; kit.scrollIntoView({ block: "nearest" }); } }}><SlidersHorizontal size={18}/>{t("Identité", "Brand")}</button>
          </div>
          <section className="oc-template-library">
            <p><strong>{t("Création exclusive", "Exclusive design")}</strong></p>
            <div className="oc-template-grid" style={{ gridTemplateColumns: "1fr" }}>
              <button type="button" onClick={() => { if (layers.length && !window.confirm(t("Remplacer le design actuel ? Vous pourrez annuler.", "Replace the current design? You can undo."))) return; commit(barbeBlanche, -1); open(""); }}>
                <Preview doc={barbeBlanche} /><span>Salon Barbe Blanche — Ivory</span>
              </button>
              <button type="button" onClick={() => { if (layers.length && !window.confirm(t("Remplacer le design actuel ? Vous pourrez annuler.", "Replace the current design? You can undo."))) return; commit(barbeBlancheBlack, -1); open(""); }}>
                <Preview doc={barbeBlancheBlack} /><span>Salon Barbe Blanche — Black</span>
              </button>
<button type="button" onClick={() => { if (layers.length && !window.confirm(t("Remplacer le design actuel ? Vous pourrez annuler.", "Replace the current design? You can undo."))) return; commit(barbeCercleVerso, -1); open(""); }}>
                <Preview doc={barbeCercleVerso} /><span>Le Cercle — Verso Ivoire</span>
              </button>
            </div>
          </section>
          <details className="oc-template-library" open>
            <summary>{t("Modèles Signature", "Signature templates")} · {names.length}</summary>
            <input aria-label={t("Rechercher un modèle", "Search templates")} placeholder={t("Rechercher un modèle…", "Search templates…")} value={templateQuery} onChange={(e) => { setTemplateQuery(e.target.value); setTemplateLimit(12); }} />
            <div className="oc-template-grid">
              {templates(en).slice(0, names.length).map((card, i) => ({ card, name: names[i], i })).filter(({ name }) => name.toLowerCase().includes(templateQuery.trim().toLowerCase())).slice(0, templateLimit).map(({ card, name, i }) => (
                <button type="button" key={i} onClick={() => { if (layers.length && !window.confirm(t("Remplacer le design actuel ? Vous pourrez annuler.", "Replace the current design? You can undo."))) return; commit(card, -1); open(""); }}>
                  <Preview doc={card} /><span>{name}</span>
                </button>
              ))}
            </div>
            {names.filter((name) => name.toLowerCase().includes(templateQuery.trim().toLowerCase())).length > templateLimit && <button type="button" className="oc-more-templates" onClick={() => setTemplateLimit((n) => n + 12)}>{t("Afficher plus de modèles", "Show more templates")}</button>}
            {!names.some((name) => name.toLowerCase().includes(templateQuery.trim().toLowerCase())) && <p>{t("Aucun modèle trouvé.", "No matching templates.")}</p>}
          </details>
          <label className="resize">
            {t("Volet", "Panel")}
            <input
              type="range"
              min="155"
              max="285"
              value={left}
              onChange={(e) => width(+e.target.value)}
            />
          </label>
          <label>
            {t("Grille", "Grid")}
            <select value={grid} onChange={(e) => snap(+e.target.value)}>
              {[0, 10, 20, 40].map((n) => (
                <option key={n} value={n}>
                  {n ? n + " px" : "—"}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Sauvegarde auto", "Autosave")}
            <input
              type="checkbox"
              checked={auto}
              disabled={space?.role === "employee"}
              onChange={(e) => enable(e.target.checked)}
            />
          </label>
          {space && (
            <select
              value=""
              aria-label="Versions"
              onChange={async (e) => {
                if (!e.target.value) return;
                try {
                  const r = await fetch(
                    "/api/studio?loyalty=" +
                      space.owner +
                      "&revision=" +
                      e.target.value,
                  );
                  commit(design.parse((await r.json()).document), -1);
                } catch {
                  msg(invalid);
                }
              }}
            >
              <option value="">Versions</option>
              {space.versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {new Date(v.created).toLocaleString(en ? "en-CA" : "fr-CA")}
                </option>
              ))}
            </select>
          )}
          <details className="oc-brand-kit">
            <summary>{t("Identité express", "Quick branding")}</summary>
            <label>{t("Nom commercial", "Business name")}
              <input maxLength={120} placeholder={t("Votre entreprise", "Your business")} onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const value = e.currentTarget.value.trim();
                if (!value) return;
                const target = doc.layers.reduce((best, l, i) => l.kind === "text" && !l.locked && (best < 0 || l.h > doc.layers[best].h) ? i : best, -1);
                if (target >= 0) change({ value }, target);
                else add(layer("text", 400, 240, 180, 48, ink, value));
              }} />
            </label>
            <small>{t("Entrée pour appliquer le nom au titre principal.", "Press Enter to apply the name to the main title.")}</small>
            <div className="oc-brand-palettes">
              {[["#171714", "#e6d2a1"], ["#eeeae0", "#242420"], ["#171d35", "#c4d0ff"], ["#164b42", "#f3d7a0"], ["#e4c7bd", "#673c35"], ["#e9ed49", "#191919"], ["#b7a48b", "#382c21"], ["#421d2c", "#e5c69b"], ["#e44d30", "#ffffff"], ["#e9e8e3", "#233c90"]].map(([bg, fill], i) => (
                <button key={bg} type="button" aria-label={t("Palette ", "Palette ") + (i + 1)} title={bg + " / " + fill} style={{ background: bg, color: fill }} onClick={() => commit({ ...doc, bg, gradient: undefined, layers: doc.layers.map(l => l.kind === "text" && !l.locked ? { ...l, fill } : l) })}>Aa</button>
              ))}
            </div>
          </details>
          <small>{t("Motifs", "Patterns")}</small>
          {[0, 1].map((mode) => (
            <button
              key={mode}
              onClick={() => {
                const group = crypto.randomUUID();
                commit(
                  {
                    ...doc,
                    layers: [
                      ...layers,
                      ...Array.from({ length: 12 }, (_, i) => ({
                        ...layer(
                          mode ? "ellipse" : "rect",
                          mode ? 310 + (i % 4) * 60 : 235 + i * 30,
                          mode ? 180 + Math.floor(i / 4) * 60 : 240,
                          mode ? 26 : 12,
                          mode ? 26 : 150,
                          ink,
                          "",
                          0,
                          mode ? 0 : 22,
                        ),
                        group,
                      })),
                    ],
                  },
                  layers.length,
                );
                open("right");
              }}
            >
              {mode ? t("Pois", "Dots") : t("Rayures", "Stripes")}
            </button>
          ))}
          <small>{t("Éléments", "Elements")}</small>
          {kinds.slice(0, 3).map((k, i) => (
            <button
              draggable
              onDragStart={(e) => e.dataTransfer.setData("oc", String(i))}
              key={i}
              onClick={() => tool(i)}
            >
              + {k}
            </button>
          ))}
          <details className="oc-creative-library">
            <summary>{t("Collection graphique · 200", "Graphic collection · 200")}</summary>
            <input aria-label={t("Rechercher un élément", "Search elements")} placeholder={t("Rechercher…", "Search…")} value={creativeQuery} onChange={(e) => setCreativeQuery(e.target.value)} />
            <select aria-label={t("Collection", "Collection")} value={creativeFamily} onChange={(e) => setCreativeFamily(+e.target.value)}>
              <option value={-1}>{t("Toutes les collections", "All collections")}</option>
              {creativeItems.filter((item) => item.variant === 0).map((item) => <option key={item.family} value={item.family}>{en ? item.en : item.fr}</option>)}
            </select>
            <div className="oc-creative-grid">
              {creativeItems.filter((item) => (creativeFamily === -1 || item.family === creativeFamily) && `${item.fr} ${item.en} ${item.variant + 1}`.toLowerCase().includes(creativeQuery.toLowerCase())).map((item) => {
                const shapes = creativeLayers(item, ink);
                const label = `${en ? item.en : item.fr} ${item.variant + 1}`;
                return <button type="button" key={item.id} title={label} disabled={layers.length + shapes.length > 80} onClick={() => {
                  const group = crypto.randomUUID();
                  commit({ ...doc, layers: [...layers, ...shapes.map((shape) => ({ ...shape, group }))] }, layers.length);
                  open("right");
                }}><svg viewBox="280 120 240 240" aria-hidden="true" style={{ background: doc.bg }}>
                  {shapes.map((shape, i) => <g key={i} transform={`translate(${shape.x} ${shape.y}) rotate(${shape.angle})`} opacity={shape.opacity}>{shape.kind === "ellipse" ? <ellipse rx={shape.w / 2} ry={shape.h / 2} fill={shape.fill} /> : <rect x={-shape.w / 2} y={-shape.h / 2} width={shape.w} height={shape.h} fill={shape.fill} />}</g>)}
                </svg><span>{label}</span></button>;
              })}
            </div>
            <small>{t("Éléments vectoriels groupés, modifiables après insertion. Limite : 80 calques.", "Grouped vector elements, editable after insertion. Limit: 80 layers.")}</small>
          </details>
          <small>{t("Logo ou image", "Logo or image")}</small>
          <input
            aria-label="Image"
            style={{ width: "100%" }}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file)
                try {
                  add(await png(file));
                } catch {
                  msg(invalid);
                }
            }}
          />
          <small>
            PNG / JPG / WebP
            <br />2 MB · 12 MP
          </small>
          <details className="oc-import-advanced">
          <summary>{t("Importer un design JSON", "Import JSON design")}</summary>
          <input
            aria-label="JSON"
            style={{ width: "100%" }}
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f)
                try {
                  if (f.size > 2900000) throw Error();
                  commit(design.parse(JSON.parse(await f.text())), -1);
                } catch {
                  msg(invalid);
                }
            }}
          />
          </details>
          <label>
            {t("Fond", "Fill")}
            <input
              type="color"
              value={doc.bg}
              onChange={(e) => commit(barbeContrast({ ...doc, bg: e.target.value }))}
            />
          </label>
          <details className="oc-gradient-library" open>
            <summary>{t("Dégradés Signature", "Signature gradients")}</summary>
            <div className="oc-gradient-swatches">
              {[["#101014", "#6d5734"], ["#47132e", "#c58b9a"], ["#102f32", "#81ad98"], ["#171b38", "#7776b8"], ["#e8dcc6", "#ad8664"], ["#20252b", "#a0a9b4"], ["#422619", "#c98d57"], ["#181818", "#525252"]].map(([bg, end], i) => (
                <button type="button" key={bg} aria-label={t("Dégradé ", "Gradient ") + (i + 1)} style={{ background: `linear-gradient(135deg, ${bg}, ${end})` }} onClick={() => commit(barbeContrast({ ...doc, bg, gradient: { end, direction: "diagonal" } }))}/>
              ))}
            </div>
            {doc.gradient && <>
              <label>{t("Couleur finale", "End colour")}<input type="color" value={doc.gradient.end} onChange={e => commit(barbeContrast({ ...doc, gradient: { ...doc.gradient!, end: e.target.value } }))}/></label>
              <label>{t("Direction", "Direction")}<select value={doc.gradient.direction} onChange={e => { const direction = e.target.value; if (direction === "horizontal" || direction === "vertical" || direction === "diagonal") commit({ ...doc, gradient: { ...doc.gradient!, direction } }); }}><option value="horizontal">{t("Horizontal", "Horizontal")}</option><option value="vertical">{t("Vertical", "Vertical")}</option><option value="diagonal">{t("Diagonal", "Diagonal")}</option></select></label>
              <button type="button" onClick={() => commit(barbeContrast({ ...doc, gradient: undefined }))}>{t("Fond uni", "Solid background")}</button>
            </>}
          </details>
          <small>{t("Programme", "Program")}</small>
          <select
            value={doc.program}
            aria-label="Program"
            style={{ width: "100%" }}
            onChange={(e) =>
              commit({ ...doc, program: programs[e.target.selectedIndex] })
            }
          >
            {programs.map((p, i) => (
              <option key={p} value={p}>
                {labels[i]}
              </option>
            ))}
          </select>
          <p>
            {t(
              "Seul le registre de points est actif.",
              "Only the points ledger is active.",
            )}
          </p>
        </div>
        <div
          className="stage"
          ref={stage}
          tabIndex={0}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const i = e.dataTransfer.getData("oc");
            if (!phone && /^[012]$/.test(i)) {
              const b = ref.current!.getBoundingClientRect();
              tool(
                +i,
                ((e.clientX - b.left) * 800) / b.width,
                ((e.clientY - b.top) * 480) / b.height,
              );
            }
          }}
        >
          <div
            style={{
              position: "relative",
              display: phone ? "none" : "flex",
              margin: "auto",
              width: "100%",
            }}
          >
            <canvas ref={ref} />
            {!!grid && (
              <div
                aria-hidden
                style={{
                  position: "absolute",
                  pointerEvents: "none",
                  inset: 0,
                  margin: "auto",
                  width: "min(100%, " + 800 * zoom + "px)",
                  aspectRatio: "5 / 3",
                  backgroundImage:
                    "linear-gradient(#8886 1px,transparent 1px),linear-gradient(90deg,#8886 1px,transparent 1px)",
                  backgroundSize: grid / 8 + "% " + grid / 4.8 + "%",
                }}
              />
            )}
          </div>
          {phone && (
            <div className="phone">
              <Preview doc={doc} />
              <CercleExperience />
              <p>
                {t(
                  "Aperçu graphique • Carte Wallet non émise",
                  "Visual preview • No Wallet pass issued",
                )}
              </p>
            </div>
          )}
        </div>
        <div className="panel">
          <h3 className="oc-panel-heading"><Layers3 size={18}/> {t("Personnalisation", "Customize")}</h3>
          <label className="resize">
            {t("Volet", "Panel")}
            <input
              type="range"
              min="210"
              max="330"
              value={right}
              onChange={(e) => resizePanel(+e.target.value)}
            />
          </label>
          <small>{t("Propriétés", "Properties")}</small>
          {current ? (
            <>
              <button onClick={() => change({ locked: !current.locked })}>
                <Lock size={15} />
                {current.locked
                  ? t("Déverrouiller", "Unlock")
                  : t("Verrouiller", "Lock")}
              </button>
              <fieldset disabled={current.locked}>
                {current.kind === "text" && (
                  <>
                    <label>
                      {kinds[0]}
                      <input
                        maxLength={120}
                        value={current.value}
                        onChange={(e) => change({ value: e.target.value })}
                      />
                    </label>
                    <label>
                      {t("Police", "Font")}
                      <select
                        value={current.font}
                        onChange={(e) => change({ font: +e.target.value })}
                      >
                        {fonts.map((f, i) => (
                          <option key={f} value={i}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      aria-pressed={current.bold}
                      onClick={() => change({ bold: !current.bold })}
                    >
                      {t("Gras", "Bold")}
                    </button>
                  </>
                )}
                {current.kind !== "image" && (
                  <label>
                    {t("Couleur", "Colour")}
                    <input
                      type="color"
                      value={current.fill}
                      onChange={(e) => change({ fill: e.target.value })}
                    />
                  </label>
                )}
                {(["x", "y", "w", "h", "angle", "opacity"] as const).map(
                  (key, i) =>
                    key === "w" && current.kind === "text" ? null : (
                      <label key={key}>
                        {
                          [
                            "X",
                            "Y",
                            t("Largeur", "Width"),
                            current.kind === "text"
                              ? t("Taille", "Size")
                              : t("Hauteur", "Height"),
                            "Rotation",
                            t("Opacité", "Opacity"),
                          ][i]
                        }
                        <input
                          type={i === 5 ? "range" : "number"}
                          min={i === 5 ? 0 : undefined}
                          max={i === 5 ? 1 : undefined}
                          step={i === 5 ? 0.01 : 1}
                          value={+current[key].toFixed(2)}
                          onChange={(e) => change({ [key]: +e.target.value })}
                        />
                      </label>
                    ),
                )}
                <button onClick={() => change({ x: 400 })}>
                  {t("Centrer horizontalement", "Centre horizontally")}
                </button>
                <button onClick={() => change({ y: 240 })}>
                  {t("Centrer verticalement", "Centre vertically")}
                </button>
                <div className="tools">
                  <button
                    aria-label={t("Dupliquer", "Duplicate")}
                    onClick={() =>
                      add({ ...current, x: current.x + 15, y: current.y + 15 })
                    }
                  >
                    <Copy size={16} />
                  </button>
                  <button
                    aria-label={t("Supprimer", "Delete")}
                    onClick={remove}
                  >
                    <Trash2 size={16} />
                  </button>
                  <button
                    aria-label={t("Monter", "Raise")}
                    disabled={index === layers.length - 1}
                    onClick={() => move(1)}
                  >
                    <MoveUp size={16} />
                  </button>
                  <button
                    aria-label={t("Descendre", "Lower")}
                    disabled={!index}
                    onClick={() => move(-1)}
                  >
                    <MoveDown size={16} />
                  </button>
                </div>
              </fieldset>
            </>
          ) : (
            <p>{t("Sélectionnez un calque.", "Select a layer.")}</p>
          )}
          <small>
            {t("Calques", "Layers")} / {layers.length}
          </small>
          {selected.length > 1 && (
            <button
              onClick={() => {
                const group = crypto.randomUUID();
                commit({
                  ...doc,
                  layers: layers.map((l, j) =>
                    selected.includes(j) ? { ...l, group } : l,
                  ),
                });
              }}
            >
              {t("Grouper", "Group")} ({selected.length})
            </button>
          )}
          {current?.group && (
            <button
              onClick={() =>
                commit({
                  ...doc,
                  layers: layers.map((l) =>
                    l.group === current.group ? { ...l, group: undefined } : l,
                  ),
                })
              }
            >
              {t("Dégrouper", "Ungroup")}
            </button>
          )}
          {layers
            .map((l, i) => (
              <div key={i} className="layerrow">
                <input
                  type="checkbox"
                  aria-label={t("Calque ", "Layer ") + (i + 1)}
                  disabled={l.locked}
                  checked={selected.includes(i)}
                  onChange={(e) =>
                    mark(
                      e.target.checked
                        ? [...selected, i]
                        : selected.filter((j) => j !== i),
                    )
                  }
                />
                <button
                  className={index === i ? "active" : ""}
                  onClick={() => choose(i)}
                >
                  {l.locked && <Lock size={13} />}
                  {i + 1} — {l.value || kinds[types.indexOf(l.kind)]}
                </button>
              </div>
            ))
            .reverse()}
        </div>
      </div>
    </div>
  );
}
