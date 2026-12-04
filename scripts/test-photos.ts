/** Araç fotoğrafları ve kaynak bilgisi. Çalıştırma: npm run test:photos */
import { existsSync } from "fs";
import { MODELS } from "../src/data/cars";
import { CAR_PHOTOS, carPhotoFor } from "../src/data/carPhotos";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

const missing = MODELS.filter((m) => !carPhotoFor(m.brand, m.model));
assert(missing.length === 0, `her modelin fotoğrafı var (${missing.map((m) => m.model).join(", ") || "eksik yok"})`);
const noFile = Object.values(CAR_PHOTOS).filter((p) => !existsSync("public/cars/" + p.file));
assert(noFile.length === 0, `fotoğraf dosyaları mevcut (${noFile.map((p) => p.file).join(", ") || "tamam"})`);
const okLicense = /^(CC0|Public domain|CC BY(-SA)? [0-9.]+( [a-z]{2})?)$/;
assert(Object.values(CAR_PHOTOS).every((p) => okLicense.test(p.license) && p.author && p.source.startsWith("https://commons.wikimedia.org/")), "her fotoğrafın serbest lisansı, yazarı ve kaynağı var");
console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
