import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createFillableSheet } from "../pdf/fillable-sheet";
import { SigningError } from "./model";
import type { SheetModel } from "../pdf/sheet-model";

export async function signingPdf(model: SheetModel, receipt?: { id: string; at: Date }) {
  for (const item of model.sections.flatMap(s => s.items)) {
    if (item.kind !== "signature" || !item.value) continue;
    const png = Buffer.from(item.value.split(",")[1], "base64");
    if (png.length < 33 || !png.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || png.toString("ascii", 12, 16) !== "IHDR") throw new SigningError("Imagem de assinatura inválida.");
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    if (!width || !height || width > 2400 || height > 1200 || width * height > 1800000) throw new SigningError("Imagem de assinatura inválida.");
  }
  const logo = await readFile(join(process.cwd(), "public/logo-bb.png"));
  return createFillableSheet(model, logo, receipt);
}
