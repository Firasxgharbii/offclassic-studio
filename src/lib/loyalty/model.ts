import { z } from "zod";
const colour = z.string().regex(/^#[\da-f]{6}$/i);
export const programs = [
  "stamps",
  "points",
  "cashback",
  "reward",
  "vip",
  "subscription",
  "coupon",
] as const;
const coord = z.number().min(-5000).max(5000);
const size = z.number().positive().max(4000);
export const design = z.strictObject({
  version: z.literal(1),
  bg: colour,
  gradient: z.strictObject({ end: colour, direction: z.enum(["horizontal", "vertical", "diagonal"]) }).optional(),
  program: z.enum(programs),
  layers: z
    .array(
      z
        .strictObject({
          kind: z.enum(["text", "rect", "ellipse", "image"]),
          x: coord,
          y: coord,
          w: size,
          h: size,
          angle: coord,
          opacity: z.number().min(0).max(1),
          locked: z.boolean(),
          group: z.uuid().optional(),
          fill: colour,
          font: z.int().min(0).max(3),
          bold: z.boolean(),
          value: z.string().max(120),
          src: z
            .string()
            .max(1500000)
            .regex(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/)
            .optional(),
        })
        .refine((l) => (l.kind === "image") === !!l.src),
    )
    .max(80),
});
export type Design = z.infer<typeof design>;
export type Layer = Design["layers"][number];
export const fonts = [
  "Manrope",
  "Instrument Serif",
  "Bodoni Moda",
  "Geist Mono",
];
export const vars = ["--commercial", "--editorial", "--display", "--technical"];
export function layer(
  kind: Layer["kind"],
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  value = "",
  font = 0,
  angle = 0,
  bold = false,
): Layer {
  return {
    kind,
    x,
    y,
    w,
    h,
    fill,
    value,
    font,
    angle,
    bold,
    locked: false,
    opacity: 1,
  };
}
const collections = [["Rasoir", "Gentleman", "Mistral", "Bastion", "Rituel", "Velours", "Sculpt"], ["Arabica", "Brume", "Moka", "Aube", "Torréfié", "Crema", "Biscuit"], ["Aura", "Pétale", "Opaline", "Muse", "Éclat", "Satin", "Luna"], ["Bistro", "Safran", "Festin", "Olive", "Terrasse", "Paprika", "Umami"], ["Runway", "Trame", "Épure", "Denim", "Silhouette", "Couture", "Studio"], ["Obsidienne", "Regalia", "Solstice", "Signature", "Aurum", "Élite", "Majestic"], ["Boucle", "Frange", "Gloss", "Nuance", "Halo", "Volume", "Étoffe"], ["Horizon", "Palace", "Oasis", "Belvédère", "Refuge", "Azuré", "Concierge"], ["Sprint", "Atlas", "Endorphine", "Altitude", "Motion", "Énergie", "Peak"], ["Agora", "Local", "Étal", "Bazar", "Quartier", "Mosaïque", "Passage"]];
const palettes = [["#151c20", "#f4e8d3", "#b68c59"], ["#f5e4ce", "#42291e", "#a65e37"], ["#f8e4e8", "#542c45", "#c985a4"], ["#173e34", "#fff0d4", "#e4a44f"], ["#e9e7e2", "#24242a", "#ac4b38"], ["#151322", "#f5e8c6", "#ad9051"], ["#eaded4", "#392d35", "#a65c73"], ["#12364c", "#f2e9d8", "#83b7b5"], ["#17251e", "#e8f8d8", "#a4db58"], ["#f5edda", "#283b50", "#d17b4c"]];
export const names = [
  "Heritage",
  "Maison",
  "Atelier",
  "Social",
  "District",
  "Privilege",
  "Onde",
  "Escale",
  "Pulse",
  "Marché",
  "Coupe",
  "Sillage",
  "Grain",
  "Midi",
  "Iris",
  "Bloc",
  "Rivage",
  "Tempo",
  "Panier",
  "Écrin",
  "Lame",
  "Mèche",
  "Filtre",
  "Table",
  "Rosée",
  "Fibre",
  "Suite",
  "Circuit",
  "Comptoir",
  "Nacre",
  ...collections.flat(),
];
export const templateCategory = (i: number) => i < 10 ? i : i < 30 ? [0, 6, 1, 3, 2, 4, 7, 8, 9, 5][i % 10] : Math.floor((i - 30) / 7);
export function templates(en: boolean): Design[] {
  const ink = "#141413",
    paper = "#f6f2e7",
    gray = "#bbb9ae";
  const t = (
    value: string,
    x: number,
    y: number,
    h: number,
    font = 3,
    fill = ink,
    bold = false,
  ) => layer("text", x, y, 1, h, fill, value, font, 0, bold);
  const r = (x: number, y: number, w: number, h: number, fill = ink, a = 0) =>
    layer("rect", x, y, w, h, fill, "", 0, a);
  const o = (x: number, y: number, w: number, h: number, fill = ink, a = 0) =>
    layer("ellipse", x, y, w, h, fill, "", 0, a);
  const card = (
    bg: string,
    program: Design["program"],
    ...layers: Layer[]
  ): Design => ({ version: 1, bg, program, layers });
  const series = (n: number, f: (i: number) => Layer) =>
    Array.from({ length: n }, (_, i) => f(i));
  return [
    card(
      ink,
      "points",
      r(400, 94, 700, 2, paper),
      t(en ? "BARBER SHOP" : "BARBIER", 126, 56, 21, 3, paper),
      t("H / 01", 696, 56, 21, 3, paper),
      t("HERITAGE", 400, 202, 126, 0, paper, true),
      ...series(19, (i) => r(66 + i * 37, 338, 16, 86, paper, 24)),
      t(en ? "MEMBER" : "MEMBRE", 400, 438, 18, 3, paper),
    ),
    card(
      paper,
      "stamps",
      r(455, 240, 2, 410),
      t("Maison", 225, 135, 140, 1),
      t("CAFÉ", 222, 255, 64, 2),
      t(en ? "COFFEE CLUB" : "CLUB CAFÉ", 220, 414, 20),
      o(624, 190, 222, 304, ink, 30),
      o(624, 190, 21, 280, paper, 30),
      ...series(5, (i) => o(510 + i * 56, 411, 32, 32)),
    ),
    card(
      "#dfdcd4",
      "reward",
      ...series(9, (i) =>
        o(
          400,
          227,
          510 - i * 32,
          360 - i * 23,
          i % 2 ? "#dfdcd4" : "#c6c2b9",
          -24,
        ),
      ),
      t("A t e l i e r", 400, 218, 122, 2),
      t(en ? "B E A U T Y" : "B E A U T É", 400, 421, 19),
    ),
    card(
      "#eeeade",
      "coupon",
      ...series(12, (i) => o(204, 238, 335, 100, ink, i * 15)),
      o(204, 238, 199, 199, paper),
      t("S", 204, 231, 166, 1),
      t("Social", 581, 198, 122, 0, ink, true),
      r(575, 299, 329, 5),
      t(en ? "THE DINING CLUB" : "CLUB DE TABLE", 575, 352, 28),
    ),
    card(
      "#131313",
      "points",
      ...series(10, (i) => r(65 + i * 92, 75, 46, 230, gray, 35)),
      t("DISTRICT", 398, 288, 154, 0, paper, true),
      r(400, 391, 708, 2, paper),
      t(
        en ? "FASHION   /   MEMBER" : "MODE   /   MEMBRE",
        218,
        430,
        22,
        3,
        paper,
      ),
      t("D—05", 708, 430, 22, 3, paper),
    ),
    card(
      "#080808",
      "vip",
      r(400, 240, 742, 422, gray),
      r(400, 240, 739, 419, "#080808"),
      r(400, 125, 55, 55, paper, 45),
      r(400, 125, 49, 49, "#080808", 45),
      t("Privilege", 400, 240, 105, 1, paper),
      t("V   I   P", 400, 388, 19, 3, paper),
    ),
    card(
      paper,
      "reward",
      ...series(14, (i) =>
        o(605, 215, 440 - i * 24, 600 - i * 32, i % 2 ? paper : ink, 26),
      ),
      r(180, 240, 360, 480, paper),
      t("Onde", 179, 189, 137, 1),
      t(en ? "HAIR SALON" : "COIFFURE", 174, 314, 26),
    ),
    card(
      ink,
      "vip",
      ...series(7, (i) =>
        r(400, 227, 676 - i * 22, 368 - i * 18, i % 2 ? ink : gray),
      ),
      r(400, 227, 530, 254, ink),
      t("ESCALE", 400, 210, 93, 2, paper),
      t(en ? "H O T E L" : "H Ô T E L", 400, 305, 19, 3, paper),
    ),
    card(
      "#d7d6ce",
      "stamps",
      ...series(16, (i) =>
        r(35 + i * 49, 119, 26, Math.abs(190 * Math.sin(i * 0.52)) + 10),
      ),
      t("PULSE", 310, 324, 168, 0, ink, true),
      t("SPORT", 690, 330, 31, 3, ink),
      r(400, 439, 738, 9),
    ),
    card(
      paper,
      "points",
      ...series(8, (i) => o(50 + i * 100, 6, 102, 188)),
      ...series(8, (i) => o(50 + i * 100, 474, 102, 188)),
      t("Marché", 400, 215, 158, 1),
      t(en ? "G E N E R A L  S T O R E" : "É P I C E R I E", 400, 338, 23),
    ),

    card(
      paper,
      "stamps",
      r(150, 240, 300, 480),
      ...series(7, (i) => r(150, 50 + 64 * i, 290, 20, paper, -14)),
      t("COUPE", 555, 218, 111, 0, ink, true),
      r(550, 310, 406, 3),
      t("C / 11", 553, 363, 28),
    ),
    card(
      ink,
      "points",
      ...series(15, (i) => o(155 + i * 28, 155, 26, 265, paper, 45 - i * 6)),
      t("Sillage", 545, 355, 124, 1, paper),
      t("N° 12", 115, 389, 23, 3, paper),
    ),
    card(
      "#d8d4c7",
      "stamps",
      t("Grain", 287, 198, 190, 2),
      ...series(12, (i) =>
        o(615 + 53 * (i % 3), 75 + 75 * Math.floor(i / 3), 35, 61, ink, 30),
      ),
      r(400, 354, 705, 3),
      t("CAFÉ   /   XIII", 215, 410, 26),
    ),
    card(
      paper,
      "reward",
      o(400, 306, 520, 520),
      r(400, 382, 800, 203, paper),
      ...series(6, (i) => r(400, 297 + i * 26, 518 - i * 47, 9)),
      t("MIDI", 400, 208, 116, 0, paper, true),
    ),
    card(
      "#e3ded4",
      "vip",
      ...series(7, (i) => o(180, 240, 64, 341, i % 2 ? gray : ink, i * 26)),
      o(180, 240, 70, 70, paper),
      t("I R I S", 570, 238, 98, 2),
      t("XV", 570, 350, 21),
    ),
    card(
      ink,
      "points",
      ...series(12, (i) =>
        r(
          100 + (i % 4) * 200,
          80 + Math.floor(i / 4) * 160,
          193,
          153,
          i % 3 === 0 ? paper : gray,
        ),
      ),
      r(400, 240, 800, 150),
      t("B  L  O  C", 400, 232, 115, 0, paper, true),
    ),
    card(
      paper,
      "vip",
      o(618, 125, 135, 135, gray),
      t("Rivage", 266, 116, 128, 1),
      ...series(11, (i) =>
        o(400, 296 + i * 27, 965, 165, i % 2 ? paper : ink, -5),
      ),
    ),
    card(
      ink,
      "stamps",
      ...series(14, (i) =>
        r(82 + i * 49, 147, 30, 38 + ((i * 37) % 120), paper),
      ),
      r(400, 147, 708, 6, gray),
      t("TEMPO", 400, 298, 143, 0, paper, true),
      t("01    02    03    04    05", 400, 418, 26, 3, gray),
    ),
    card(
      "#eae6dc",
      "coupon",
      ...series(5, (i) => r(580 + i * 36, 284, 20, 200, ink, 12)),
      ...series(4, (i) => r(650, 214 + i * 47, 256, 18)),
      o(665, 154, 154, 198),
      o(665, 154, 125, 167, "#eae6dc"),
      t("Panier", 258, 225, 158, 1),
      t("Nº 19", 240, 351, 25),
    ),
    card(
      ink,
      "vip",
      ...series(7, (i) =>
        r(400, 151, 130 - i * 16, 130 - i * 16, i % 2 ? ink : gray, 45),
      ),
      t("É C R I N", 400, 337, 81, 2, paper),
      r(400, 421, 100, 2, paper),
    ),
    card(
      ink,
      "points",
      r(158, 222, 115, 640, paper, 26),
      r(251, 220, 15, 620, paper, 26),
      t("LAME", 535, 246, 135, 0, paper, true),
      t("XXI", 683, 414, 26, 3, paper),
    ),
    card(
      paper,
      "reward",
      ...series(17, (i) =>
        o(400, 120 + i * 14, 760 - i * 23, 8, gray, 20 - i * 2.5),
      ),
      r(400, 239, 362, 130, paper),
      t("Mèche", 400, 223, 127, 1),
    ),
    card(
      ink,
      "stamps",
      ...series(10, (i) => r(399, 85 + i * 30, 634 - i * 55, 16, paper)),
      r(400, 221, 355, 141),
      t("Filtre", 400, 208, 103, 2, paper),
      o(400, 426, 29, 39, paper),
    ),
    card(
      "#d7d2c8",
      "reward",
      o(14, 240, 585, 586),
      o(14, 240, 510, 510, paper),
      o(14, 240, 426, 426),
      r(355, 240, 7, 361),
      t("Table", 568, 205, 134, 2),
      t("24 / 24", 570, 335, 25),
    ),
    card(
      paper,
      "vip",
      ...series(15, (i) =>
        o(
          105 + (i % 5) * 149,
          90 + Math.floor(i / 5) * 150,
          105 - i * 4,
          105 - i * 4,
          gray,
        ),
      ),
      t("Rosée", 405, 215, 191, 1),
      r(408, 333, 240, 2),
    ),
    card(
      ink,
      "points",
      ...series(14, (i) => r(410 + i * 30, 240, 10, 650, paper, 16)),
      ...series(8, (i) => r(610, 70 + i * 48, 490, 5, gray, -15)),
      r(192, 240, 384, 480),
      t("FIB", 174, 138, 148, 0, paper, true),
      t("RE", 170, 315, 148, 0, paper, true),
    ),
    card(
      "#e2ddcf",
      "vip",
      r(400, 240, 725, 403),
      o(400, 287, 290, 418, paper),
      r(400, 402, 290, 156, paper),
      t("Suite", 400, 254, 97, 1),
      t("27", 400, 378, 38, 2),
      t("S", 146, 233, 52, 2, paper),
      t("H", 654, 233, 52, 2, paper),
    ),
    card(
      paper,
      "stamps",
      ...series(10, (i) =>
        o(400, 237, 1020 - i * 72, 420 - i * 32, i % 2 ? paper : ink, -12),
      ),
      r(400, 240, 800, 122),
      t("C I R C U I T", 400, 236, 76, 0, paper, true),
    ),
    card(
      ink,
      "coupon",
      t("Comptoir", 397, 151, 151, 1, paper),
      r(400, 262, 661, 3, paper),
      ...series(23, (i) => r(88 + i * 28, 345, 5 + (i % 4) * 4, 112, paper)),
      t("C  /  2 9", 400, 439, 19, 3, paper),
    ),
    card(
      "#ede8dd",
      "vip",
      ...series(11, (i) =>
        o(400, 196, 298 - i * 17, 298 - i * 17, i % 2 ? "#ede8dd" : gray),
      ),
      o(400, 196, 85, 85, paper),
      t("N A C R E", 400, 383, 67, 2),
    ),
    ...collections.flatMap((group, c) => group.map((name, j) => {
      const [bg, fg, accent] = palettes[(c + j * 3) % palettes.length];
      const mode = programs[(c + j) % programs.length];
      const subtitle = en ? "MEMBERSHIP COLLECTION" : "COLLECTION PRIVILÈGE";
      const label = en ? "MEMBER" : "MEMBRE";
      const number = String(c * 7 + j + 31).padStart(3, "0");
      const title = (x: number, y: number, h = 76) => t(name, x, y, Math.min(h, 430 / name.length), (c + j) % 3, fg, j % 3 === 0);
      const micro = (x: number, y: number) => t(subtitle, x, y, 15, 3, fg);
      const footer = (x = 400) => t(label + "  /  " + number, x, 435, 15, 3, fg);
      const rule = (x: number, y: number, w: number) => r(x, y, w, 2, fg);
      const motif = (x: number, y: number): Layer[] => {
        switch (c) {
          case 0: return series(9, i => r(x, y, 140-i*13, 140-i*13, i%2 ? bg : accent, 45));
          case 1: return series(9, i => o(x+i*12-48, y, 24, 150, accent, 25));
          case 2: return series(8, i => o(x, y, 170-i*19, 170-i*19, i%2 ? bg : accent));
          case 3: return series(10, i => r(x+i*13-58, y, 5, 125-i*8, accent, -30));
          case 4: return series(12, i => o(x+Math.cos(i*Math.PI/6)*54, y+Math.sin(i*Math.PI/6)*54, 22, 22, accent));
          case 5: return series(8, i => r(x, y, 8, 150, accent, i*22.5));
          case 6: return series(9, i => r(x+(i%3-1)*43, y+(Math.floor(i/3)-1)*43, 28, 28, accent, (i%2)*45));
          case 7: return series(7, i => o(x, y, 160-i*20, 90-i*10, i%2 ? bg : accent, -30));
          case 8: return series(7, i => r(x+i*15-45, y+i*8-24, 18, 100, accent, 35));
          default: return [r(x-25,y-25,85,85,accent), o(x+25,y+25,85,85,fg), r(x,y,38,38,bg,45)];
        }
      };
      switch (j) {
        case 0: return card(bg, mode, ...motif(400,105), rule(400,205,640), title(400,270), micro(400,340), footer());
        case 1: return card(bg, mode, r(615,240,2,390,accent), ...motif(705,240), title(305,200,66), micro(305,285), footer(305));
        case 2: return card(bg, mode, r(400,240,748,428,accent), r(400,240,744,424,bg), ...motif(400,115), title(400,265), micro(400,340), footer());
        case 3: return card(bg, mode, ...motif(125,245), rule(510,125,460), title(510,225,64), micro(510,300), footer(510));
        case 4: return card(bg, mode, ...motif(105,95), ...motif(695,385), title(400,220), micro(400,300), footer());
        case 5: return card(bg, mode, rule(400,45,710), micro(400,80), title(400,185), ...motif(400,330), footer());
        default: return card(bg, mode, ...motif(675,115), ...motif(125,365), title(400,230), micro(400,300), footer());
      }
    })),
    card("#ffffff", "points"),
  ];
}
