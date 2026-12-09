// Paint the uploaded document locally. The intake service owns extraction and confirmation.
import { getDocument, GlobalWorkerOptions } from "./pdf.min.mjs";

GlobalWorkerOptions.workerSrc = new URL("./pdf.worker.min.mjs", import.meta.url).href;

export async function renderResume(file, container) {
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
    useSystemFonts: true,
    disableFontFace: true
  });
  try {
    const document = await task.promise;
    const page = await document.getPage(1);
    const size = page.getViewport({ scale: 1 });
    const scale = 1440 / Math.max(size.width, size.height);
    const viewport = page.getViewport({ scale });
    const canvas = window.document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "First page of " + file.name);
    await page.render({ canvas, viewport }).promise;
    container.replaceChildren(canvas);
  } finally {
    await task.destroy();
  }
}
