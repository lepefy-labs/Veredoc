import sharp from "sharp";

// On a small greyscale preview, find the slope that aligns horizontal
// edges into rows. Ignore the outer frame and isolated high-contrast lines.
export function rowAngle(pixels: Uint8Array, width: number, height: number) {
  if (width < 240 || height < 240 || pixels.length !== width * height) return 0;
  const xs: number[] = [], ys: number[] = [];
  for (let y = Math.ceil(height * 0.1); y < height * 0.9; y++) {
    for (let x = Math.ceil(width * 0.1); x < width * 0.9; x++) {
      const i = y * width + x;
      if (Math.abs(pixels[i] - pixels[i - width]) < 42) continue;
      xs.push(x);
      ys.push(y);
    }
  }
  if (xs.length < 400) return 0;
  const bins = new Uint32Array(height + width);
  const step = Math.ceil(xs.length / 30000);
  function score(angle: number) {
    bins.fill(0);
    const slope = Math.tan(angle * Math.PI / 180);
    for (let i = 0; i < xs.length; i += step) {
      bins[Math.round(ys[i] + width / 2 - xs[i] * slope)]++;
    }
    let sum = 0, peak = 0;
    for (const n of bins) {
      sum += n * n;
      peak = Math.max(peak, n);
    }
    return sum - peak * peak;
  }
  const straight = score(0);
  let best = straight, angle = 0;
  for (let i = -40; i <= 40; i++) {
    const value = score(i / 5);
    if (value > best) {
      best = value;
      angle = i / 5;
    }
  }
  return best > straight * 1.15 && Math.abs(angle) >= 0.6 && Math.abs(angle) < 8 ? angle : 0;
}

// Keep the original upload untouched. Only transform the model input
// for single-page photographs with a clear tilt and bounded pixel count.
export async function straightenPhoto(base64: string) {
  try {
    const source = sharp(Buffer.from(base64, "base64"), { limitInputPixels: 24000000 });
    const metadata = await source.metadata();
    if ((metadata.pages ?? 1) !== 1) return null;
    const { data, info } = await source.clone().autoOrient()
      .resize(800, 800, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "white" }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const angle = rowAngle(data, info.width, info.height);
    if (!angle) return null;
    const oriented = await source.autoOrient().resize(2100, 2100, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "white" }).raw().toBuffer({ resolveWithObject: true });
    const output = await sharp(oriented.data, { raw: oriented.info })
      .rotate(-angle, { background: "white" }).jpeg({ quality: 95 }).toBuffer();
    return output.length <= 5_000_000 ? output.toString("base64") : null;
  } catch {
    return null;
  }
}

// Keep the full page for context and add one wide, legible view of the
// table. Never crop labels and amounts into separate left/right images.
export async function tableDetail(base64: string) {
  try {
    const source = sharp(Buffer.from(base64, "base64"), { limitInputPixels: 24000000 });
    const { width, height, pages, orientation } = await source.metadata();
    if (!width || !height || (pages ?? 1) !== 1 || (orientation ?? 1) !== 1 ||
        width < 500 || height < width || height > width * 2.5) return null;
    const detail = await source.extract({
      left: 0, top: Math.floor(height * 0.24), width, height: Math.floor(height * 0.52),
    }).flatten({ background: "white" }).resize(1400, 980, { fit: "inside" })
      .greyscale().normalise().sharpen({ sigma: 1 }).jpeg({ quality: 94 }).toBuffer();
    return detail.length <= 1_500_000 ? detail.toString("base64") : null;
  } catch {
    return null;
  }
}
