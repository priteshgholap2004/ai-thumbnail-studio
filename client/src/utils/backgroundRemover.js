function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export function hexToRgb(hex) {
  const clean = String(hex || "").replace("#", "");
  if (clean.length !== 6) return { r: 255, g: 255, b: 255 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function processBackgroundRemovalImageData(
  imageData,
  { mode = "auto", tolerance = 42, targetRgb = null, feather = 1 } = {}
) {
  const { width, height, data } = imageData;
  const output = new Uint8ClampedArray(data);
  const visited = new Uint8Array(width * height);
  const maxDist = Math.max(4, Math.min(240, tolerance * 2.4));

  const getPixel = (idx) => {
    const p = idx * 4;
    return [data[p], data[p + 1], data[p + 2], data[p + 3]];
  };

  if (mode === "chroma" && targetRgb) {
    for (let i = 0; i < width * height; i += 1) {
      const [r, g, b, a] = getPixel(i);
      if (a === 0) continue;
      const d = colorDist(r, g, b, targetRgb.r, targetRgb.g, targetRgb.b);
      if (d <= maxDist) {
        const ratio = Math.max(0, (d - maxDist * 0.65) / (maxDist * 0.35));
        output[i * 4 + 3] =
          feather > 0 && d > maxDist * 0.65 ? Math.round(a * ratio) : 0;
        visited[i] = 1;
      }
    }
    return {
      data: output,
      width,
      height,
      removedPixels: visited.reduce((acc, v) => acc + v, 0),
    };
  }

  // Auto mode: sample 4 corners and flood-fill connected backdrop from image edges
  const cornerCoords = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  let refR = 0;
  let refG = 0;
  let refB = 0;
  for (const [cx, cy] of cornerCoords) {
    const [r, g, b] = getPixel(cy * width + cx);
    refR += r;
    refG += g;
    refB += b;
  }
  const seedRgb = targetRgb || {
    r: Math.round(refR / 4),
    g: Math.round(refG / 4),
    b: Math.round(refB / 4),
  };

  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    const [r, g, b, a] = getPixel(idx);
    if (a === 0) {
      visited[idx] = 1;
      queue[tail++] = idx;
      return;
    }
    if (colorDist(r, g, b, seedRgb.r, seedRgb.g, seedRgb.b) <= maxDist) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x += 1) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    output[idx * 4 + 3] = 0;
    const x = idx % width;
    const y = (idx - x) / width;
    tryEnqueue(x + 1, y);
    tryEnqueue(x - 1, y);
    tryEnqueue(x, y + 1);
    tryEnqueue(x, y - 1);
  }

  // Optional 1px edge softening on pixels adjacent to removed background
  if (feather > 0) {
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const idx = y * width + x;
        if (visited[idx]) continue;
        const hasRemovedNeighbor =
          visited[idx - 1] ||
          visited[idx + 1] ||
          visited[idx - width] ||
          visited[idx + width];
        if (hasRemovedNeighbor) {
          output[idx * 4 + 3] = Math.round(output[idx * 4 + 3] * 0.65);
        }
      }
    }
  }

  return {
    data: output,
    width,
    height,
    removedPixels: tail,
  };
}

export async function removeBackgroundFromUrl(imageUrl, options = {}) {
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = () =>
      reject(new Error("Could not load image for background removal."));
    el.src = imageUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);

  const raw = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const processed = processBackgroundRemovalImageData(raw, options);
  const outImageData = new ImageData(processed.data, processed.width, processed.height);
  ctx.putImageData(outImageData, 0, 0);

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: processed.width,
    height: processed.height,
    removedPixels: processed.removedPixels,
  };
}
