import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { PDFDocument, PDFName } from "pdf-lib";
import { configured, service } from "./server";
import { insertRecord } from "./classroom-repository";
import type { Material } from "./classroom";
import { LiveDomainError } from "./live-errors";
const root = () =>
  resolve(
    process.cwd(),
    process.env.AI_HORIZON_LOCAL_DATABASE_PATH
      ? join(
          process.env.AI_HORIZON_LOCAL_DATABASE_PATH,
          "..",
          "classroom-materials",
        )
      : ".data/classroom-materials",
  );
export async function uploadPdf(file: File) {
  if (!file.size || file.size > 3 * 1024 * 1024)
    throw new LiveDomainError(
      "VALIDATION_ERROR",
      "Choisissez un PDF de 3 Mo maximum.",
      400,
    );
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder().decode(bytes.slice(0, 1024)).includes("%PDF-"))
    throw new LiveDomainError(
      "VALIDATION_ERROR",
      "Ce fichier n’est pas un PDF valide.",
      400,
    );
  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    if (pdf.isEncrypted || !pdf.getPageCount() || pdf.getPageCount() > 100)
      throw Error();
  } catch {
    throw new LiveDomainError(
      "VALIDATION_ERROR",
      "PDF illisible, chiffré ou de plus de 100 pages. Exportez une copie PDF simple.",
      400,
    );
  } // Rebuild the page tree: omit attachments, document scripts, forms and page actions.
  const clean = await PDFDocument.create();
  for (const p of await clean.copyPages(pdf, pdf.getPageIndices())) {
    p.node.delete(PDFName.of("Annots"));
    p.node.delete(PDFName.of("AA"));
    clean.addPage(p);
  }
  const data = await clean.save();
  if (data.length > 3 * 1024 * 1024)
    throw new LiveDomainError(
      "VALIDATION_ERROR",
      "Le PDF préparé dépasse 3 Mo. Compressez-le.",
      400,
    );
  const id = randomUUID(),
    path = `${id}.pdf`;
  if (configured) {
    const r = await service()
      .storage.from("classroom-materials")
      .upload(path, data, { contentType: "application/pdf", upsert: false });
    if (r.error) {
      console.error("Classroom PDF upload", r.error);
      throw new LiveDomainError(
        "UNAVAILABLE",
        "Le stockage PDF est indisponible.",
        503,
      );
    }
  } else {
    await mkdir(root(), { recursive: true, mode: 0o700 });
    await writeFile(join(root(), path), data, { mode: 0o600 });
  }
  const m: Material = {
    id,
    path,
    name: file.name.replace(/[\r\n<>]/g, "").slice(0, 160),
    pages: clean.getPageCount(),
    bytes: data.length,
  };
  await insertRecord("material", id, m);
  return { id, name: m.name, pages: m.pages, bytes: m.bytes };
}
export async function pdfBytes(m: Material, page: number | null) {
  let bytes: Uint8Array;
  if (configured) {
    const r = await service()
      .storage.from("classroom-materials")
      .download(m.path);
    if (r.error || !r.data)
      throw new LiveDomainError(
        "UNAVAILABLE",
        "Le PDF est temporairement indisponible.",
        503,
      );
    bytes = new Uint8Array(await r.data.arrayBuffer());
  } else bytes = await readFile(join(root(), m.path));
  if (page === null) return bytes;
  if (!Number.isInteger(page) || page < 1 || page > m.pages)
    throw new LiveDomainError("NOT_FOUND", "Page introuvable.", 404);
  const source = await PDFDocument.load(bytes),
    target = await PDFDocument.create();
  const [p] = await target.copyPages(source, [page - 1]);
  target.addPage(p);
  return target.save();
}
