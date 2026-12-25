"use client";
// Turns photos and PDFs into page pictures, on the visitor's own device.
export type Picture = { id: string; src: string; blob: Blob; width: number; height: number };
export class NeedsPassword extends Error {}

export const MOST_PAGES = 20;
const PDF_WIDTH = 1500;
const PHOTO_SIDE = 2200;
const MAX_BYTES = 3.5 * 1024 * 1024;

async function toPicture(canvas: HTMLCanvasElement): Promise<Picture> {
  let blob: Blob | null = null;
  for (const quality of [0.82, 0.65, 0.45]) {
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_BYTES) break;
  }
  if (!blob) throw new Error("picture");
  const picture = { id: crypto.randomUUID(), src: URL.createObjectURL(blob), blob, width: canvas.width, height: canvas.height };
  canvas.width = canvas.height = 0; // Phones have little memory for canvases.
  return picture;
}

function blank(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

async function fromPhoto(file: File): Promise<Picture> {
  const src = URL.createObjectURL(file);
  try {
    // An <img> turns the photo the right way up, so the highlight lands where the words are.
    const image = new Image();
    image.src = src;
    await image.decode();
    const scale = Math.min(1, PHOTO_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const { canvas, context } = blank(image.naturalWidth * scale, image.naturalHeight * scale);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await toPicture(canvas);
  } finally {
    URL.revokeObjectURL(src);
  }
}

async function fromPdf(file: File, room: number, password?: string): Promise<{ pictures: Picture[]; total: number }> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()), password,
    cMapUrl: "/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdfjs/standard_fonts/", wasmUrl: "/pdfjs/wasm/", iccUrl: "/pdfjs/iccs/",
  });
  try {
    const pdf = await task.promise;
    const pictures: Picture[] = [];
    for (let number = 1; number <= Math.min(pdf.numPages, room); number++) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: PDF_WIDTH / page.getViewport({ scale: 1 }).width });
      const { canvas } = blank(viewport.width, viewport.height);
      await page.render({ canvas, viewport }).promise;
      pictures.push(await toPicture(canvas));
      page.cleanup();
    }
    return { pictures, total: pdf.numPages };
  } catch (error) {
    if ((error as Error).name === "PasswordException") throw new NeedsPassword();
    throw error;
  } finally {
    void task.destroy();
  }
}

export const isPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

/** Opens files in order. `left` is how many pages did not fit. */
export async function openFiles(files: File[], room: number, password?: string): Promise<{ pictures: Picture[]; left: number }> {
  const pictures: Picture[] = [];
  let left = 0;
  for (const file of files) {
    const space = room - pictures.length;
    if (isPdf(file)) {
      const found = await fromPdf(file, Math.max(0, space), password);
      pictures.push(...found.pictures);
      left += found.total - found.pictures.length;
    } else if (space > 0) pictures.push(await fromPhoto(file));
    else left++;
  }
  return { pictures, left };
}
