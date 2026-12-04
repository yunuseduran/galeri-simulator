import { useState } from "react";
import { carPhotoFor } from "../data/carPhotos";
import type { Car } from "../types";

/** Modelin serbest lisanslı fotoğrafı (yoksa emoji). credit: fotoğrafçı ve lisans altta küçük yazılır. */
export function CarPhoto({ car, variant, credit = false }: { car: Car; variant: "thumb" | "hero"; credit?: boolean }) {
  const p = carPhotoFor(car.brand, car.model);
  const [failed, setFailed] = useState(false);
  if (!p || failed) return <div className={`car-photo ${variant} fallback`}>🚗</div>;
  return (
    <figure className={`car-photo ${variant}`}>
      <img
        src={`${import.meta.env.BASE_URL}cars/${p.file}`}
        alt={`${car.brand} ${car.model}`}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
      {credit && (
        <figcaption>
          📷 {p.author} · {p.license}
          {p.note ? ` · ${p.note}` : ""} · temsilî görsel
        </figcaption>
      )}
    </figure>
  );
}
