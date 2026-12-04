import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

/**
 * File storage on local disk. On Railway attach a Volume (e.g. mounted at /data) and set
 * STORAGE_DIR=/data/storage so uploads survive redeploys.
 * Files are always saved under generated names; user-supplied names are never used as paths.
 */
const ROOT = path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR ?? "./storage");

export const ALLOWED_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function saveUpload(file: File, folder: "cv" | "products" | "branding" | "attachments") {
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) throw new Error("نوع الملف غير مسموح");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("حجم الملف أكبر من 5 ميغابايت");
  const relative = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
  const full = path.join(/*turbopackIgnore: true*/ ROOT, relative);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, Buffer.from(await file.arrayBuffer()));
  return { path: relative, mime: file.type, size: file.size };
}

export async function readStored(relative: string) {
  const full = path.resolve(/*turbopackIgnore: true*/ ROOT, relative);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("invalid path");
  return readFile(full);
}
