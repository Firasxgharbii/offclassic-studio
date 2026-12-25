import { layer, type Layer } from "./model";
const families = [["Rosace", "Rosette"], ["Rayonnement", "Radiance"], ["Tissage", "Weave"], ["Constellation", "Constellation"], ["Architecture", "Architecture"], ["Orbites", "Orbits"], ["Cadence", "Cadence"], ["Chevron", "Chevron"], ["Mosaïque", "Mosaic"], ["Éventail", "Fan"]] as const;
export const creativeItems = families.flatMap(([fr, en], family) => Array.from({ length: 20 }, (_, variant) => ({ id: `${family}-${variant}`, family, variant, fr, en })));
export function creativeLayers(item: typeof creativeItems[number], ink: string): Layer[] {
  const v = item.variant, n = 5 + v % 5, phase = Math.floor(v / 5) * 11;
  const shapes: Layer[] = [];
  const put = (kind: "rect" | "ellipse", x: number, y: number, w: number, h: number, angle = 0, opacity = 1) => shapes.push({ ...layer(kind, 400 + x, 240 + y, w, h, ink, "", 0, angle), opacity });
  for (let i = 0; i < n; i++) {
    const a = i * 360 / n + phase, r = a * Math.PI / 180, x = Math.cos(r), y = Math.sin(r), d = (i - (n - 1) / 2) * 18;
    switch (item.family) {
      case 0: put("ellipse", x * 48, y * 48, 85, 12 + v, a, .65); break;
      case 1: put("rect", x * 65, y * 65, 42 + v, 3 + v % 4, a); break;
      case 2: put("rect", d, 0, 5, 150, 35 + phase, .7); put("rect", 0, d, 150, 5, -35 - phase, .5); break;
      case 3: put("ellipse", x * (35 + i * 7), y * (35 + i * 7), 5 + (i + v) % 12, 5 + (i + v) % 12); break;
      case 4: put("rect", d, 0, 10, 45 + i * 13, phase); break;
      case 5: put("ellipse", x * 65, y * 65, 36 + v, 8, a + 90, .8); break;
      case 6: put("rect", d, Math.sin(i + v) * 35, 10, 65 + v * 2, phase); break;
      case 7: put("rect", d / 2, d / 2, 70, 5, 45 + phase); put("rect", -d / 2, d / 2, 70, 5, -45 + phase); break;
      case 8: put("rect", (i % 3 - 1) * 45, (Math.floor(i / 3) - 1) * 45, 24 + v % 8, 24 + v % 8, phase + i * 10, .55 + i % 3 * .2); break;
      case 9: put("rect", Math.cos((i * 14 + phase) * Math.PI / 180) * 40, Math.sin((i * 14 + phase) * Math.PI / 180) * 40, 105, 4, i * 14 + phase, .8); break;
    }
  }
  return shapes;
}
