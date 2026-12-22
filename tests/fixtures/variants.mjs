// Render the fixed, synthetic layouts without importing the answer key.
// Coordinates in PDF points from the top left. Rectangles: x,y,w,h,hex.
// Text: x,baseline,label,pt,bold,hex,rightAligned.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import pdf from "pdf-lib";
import sharp from "sharp";

const { PDFDocument, StandardFonts, rgb } = pdf;
const layouts = JSON.parse(await readFile(new URL("./layouts9.json", import.meta.url), "utf8"));
const profiles = {
  nitida: { width: 1800, tilt: 0.8, shade: 0.07, noise: 3, blur: 0, quality: 94 },
  media: { width: 1230, tilt: -3.2, shade: 0.24, noise: 13, blur: 0.55, quality: 70 },
  difficile: { width: 870, tilt: 5.6, shade: 0.48, noise: 28, blur: 0.85, quality: 42 },
};
for (const [file, alias] of [["Regular", "FixtureRegular"], ["Bold", "FixtureBold"]]) {
  const font = join(process.cwd(), "node_modules", "pdfjs-dist", "standard_fonts", "LiberationSans-" + file + ".ttf");
  if (!GlobalFonts.registerFromPath(font, alias)) throw Error("Font di prova mancante");
}

const color = (hex) => rgb(...hex.match(/../g).map((part) => parseInt(part, 16) / 255));

async function photograph(sheet, profile) {
  const { width, tilt, shade, noise, blur, quality } = profile;
  const height = Math.round(width * 1.36);
  const scene = createCanvas(width, height);
  const g = scene.getContext("2d");
  g.fillStyle = "#675f58";
  g.fillRect(0, 0, width, height);
  g.translate(width / 2, height / 2);
  g.rotate(tilt * Math.PI / 180);
  const scale = width / 724;
  g.scale(scale, scale);
  g.shadowColor = "rgba(25,20,15,0.5)";
  g.shadowBlur = 12;
  g.shadowOffsetX = 7;
  g.shadowOffsetY = 9;
  g.drawImage(sheet, -297.5, -421, 595, 842);
  g.resetTransform();
  const pixels = g.getImageData(0, 0, width, height).data;
  // Same deterministic lighting and noise at a given tier across all layouts.
  let seed = 193 + width;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      const light = 1 - shade * (0.25 + 0.6 * x / width + 0.15 * y / height);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grain = (seed / 4294967296 - 0.5) * noise;
      for (let k = 0; k < 3; k++) pixels[i + k] = pixels[i + k] * light + grain;
    }
  }
  const image = sharp(Buffer.from(pixels), { raw: { width, height, channels: 4 } });
  if (blur) image.blur(blur);
  return image.jpeg({ quality }).toBuffer();
}

export async function makeVariants(id) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const page = doc.addPage([595, 842]);
  const faces = await Promise.all([StandardFonts.Helvetica, StandardFonts.HelveticaBold].map((font) => doc.embedFont(font)));
  const sheet = createCanvas(1785, 2526);
  const g = sheet.getContext("2d");
  g.scale(3, 3);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 595, 842);
  for (const cell of layouts[id]) {
    if (cell.length === 5) {
      const [x, top, width, height, hex] = cell;
      page.drawRectangle({ x, y: 842 - top - height, width, height, color: color(hex) });
      g.fillStyle = "#" + hex;
      g.fillRect(x, top, width, height);
    } else {
      const [x, top, text, size, bold, hex, right] = cell;
      const font = faces[bold];
      const width = font.widthOfTextAtSize(text, size);
      const left = right ? x - width : x;
      if (left < 0 || left + width > 595 || top > 842 || top < size) throw Error("Testo fuori pagina");
      page.drawText(text, { x: left, y: 842 - top, size, font, color: color(hex) });
      g.fillStyle = "#" + hex;
      g.font = size + "px " + (bold ? "FixtureBold" : "FixtureRegular");
      g.textAlign = right ? "right" : "left";
      g.fillText(text, x, top);
    }
  }
  const variants = { pdf: Buffer.from(await doc.save()) };
  for (const [name, profile] of Object.entries(profiles)) variants[name] = await photograph(sheet, profile);
  return variants;
}
