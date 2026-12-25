import { useId } from "react";
import { MODELS } from "../data/cars";
import type { BodyType, Car, Segment } from "../types";

/** Oyundaki renk adı → gövde boyası (açık, ana, koyu) */
const PAINT: Record<string, [string, string, string]> = {
  Beyaz: ["#ffffff", "#e6eaf0", "#a9b2c0"],
  Siyah: ["#5a6170", "#262b35", "#0f1218"],
  Gri: ["#aab1bd", "#787f8c", "#474d58"],
  Gümüş: ["#eef1f5", "#b9c0ca", "#7c8491"],
  Kırmızı: ["#ff7a6b", "#d42f2b", "#83151a"],
  Lacivert: ["#5d7fd0", "#22408c", "#101f4d"],
  Mavi: ["#86c2ff", "#2f7fd6", "#17477f"],
  Bordo: ["#b9526a", "#7a1e35", "#430c1c"],
  Yeşil: ["#7fd08c", "#2f8a48", "#174b27"],
  Kahverengi: ["#b98d66", "#7a5232", "#432a17"],
};

interface Shape {
  body: string;
  windows: string[];
  wheels: [number, number];
  r: number;
  /** kapı çizgileri [x, üst] */
  doors: [number, number][];
  handles: [number, number][];
  /** far ve stop: [x, y, genişlik, yükseklik] */
  lamp: [number, number, number, number];
  tail: [number, number, number, number];
  /** etek hizası */
  sill: number;
  /** yan çizgi */
  crease: string;
  cladding?: boolean;
  extra?: "rails" | "spare";
}

const SHAPES: Record<BodyType, Shape> = {
  sedan: {
    body: "M46,184 L44,152 Q46,134 74,129 L126,123 Q160,88 204,84 L266,84 Q300,87 338,121 L404,133 Q434,140 437,162 L437,184 Z",
    windows: ["M144,122 Q170,97 206,94 L226,94 L226,122 Z", "M235,94 L264,94 Q292,97 318,122 L235,122 Z"],
    wheels: [116, 366], r: 28, doors: [[230, 94], [322, 126]], handles: [[200, 136], [292, 136]],
    lamp: [398, 142, 34, 9], tail: [46, 140, 22, 9], sill: 176, crease: "M60,146 Q240,132 420,150",
  },
  hatch: {
    body: "M64,184 L62,142 Q64,120 82,104 Q98,85 130,82 L252,82 Q286,86 326,121 L392,133 Q420,140 423,162 L423,184 Z",
    windows: ["M94,118 Q106,96 134,92 L196,92 L196,120 Z", "M205,92 L250,92 Q278,96 306,121 L205,120 Z"],
    wheels: [126, 354], r: 28, doors: [[200, 92], [310, 125]], handles: [[172, 134], [274, 135]],
    lamp: [384, 142, 34, 10], tail: [63, 122, 13, 22], sill: 176, crease: "M74,150 Q240,134 408,150",
  },
  suv: {
    body: "M54,180 L52,120 Q56,84 82,71 Q98,65 130,65 L264,65 Q296,69 332,109 L402,120 Q434,127 437,152 L437,180 Z",
    windows: ["M82,106 Q92,80 116,76 L138,76 L138,108 Z", "M147,76 L212,76 L212,109 L147,108 Z", "M221,76 L262,76 Q286,80 312,109 L221,109 Z"],
    wheels: [124, 366], r: 33, doors: [[142, 76], [216, 76], [318, 114]], handles: [[192, 124], [286, 125]],
    lamp: [396, 130, 36, 10], tail: [53, 112, 13, 26], sill: 166, crease: "M66,140 Q240,124 420,142", cladding: true, extra: "rails",
  },
  van: {
    body: "M38,182 L38,66 Q40,48 62,46 L296,46 Q338,50 372,104 L418,122 Q440,130 441,158 L441,182 Z",
    windows: ["M262,60 L294,60 Q324,64 350,104 L262,104 Z"],
    wheels: [112, 366], r: 30, doors: [[150, 58], [254, 58], [356, 110]], handles: [[238, 122], [274, 122]],
    lamp: [402, 132, 34, 12], tail: [38, 104, 9, 34], sill: 172, crease: "M50,134 L420,140",
  },
  classic: {
    body: "M48,182 L48,136 L58,129 L130,126 L164,84 L262,84 L300,124 L414,130 L430,139 L430,182 Z",
    windows: ["M147,123 L171,94 L208,94 L208,123 Z", "M217,94 L256,94 L283,123 L217,123 Z"],
    wheels: [116, 358], r: 27, doors: [[212, 94], [288, 126]], handles: [[188, 135], [264, 135]],
    lamp: [412, 142, 18, 14], tail: [48, 142, 14, 14], sill: 172, crease: "M52,152 L426,152",
  },
  coupe: {
    body: "M42,182 L44,152 Q50,133 94,126 Q152,92 214,87 Q270,87 324,124 L402,139 Q436,147 439,166 L439,182 Z",
    windows: ["M142,121 Q176,99 216,97 Q258,97 298,123 L200,124 Z"],
    wheels: [112, 366], r: 30, doors: [[190, 122], [306, 128]], handles: [[214, 138]],
    lamp: [394, 147, 38, 8], tail: [46, 142, 26, 7], sill: 174, crease: "M56,152 Q160,124 260,144 T424,156",
  },
  offroad: {
    body: "M60,176 L60,68 Q62,58 74,58 L280,58 L306,104 L408,108 Q424,110 424,124 L424,176 Z",
    windows: ["M78,70 L128,70 L128,102 L78,102 Z", "M138,70 L202,70 L202,102 L138,102 Z", "M212,70 L272,70 L291,102 L212,102 Z"],
    wheels: [124, 364], r: 34, doors: [[133, 66], [207, 66], [296, 106]], handles: [[184, 114], [272, 114]],
    lamp: [402, 120, 18, 18], tail: [60, 120, 10, 20], sill: 162, crease: "M60,134 L424,134", cladding: true, extra: "spare",
  },
};

const BY_SEGMENT: Record<Segment, BodyType> = {
  ekonomi: "hatch",
  orta: "sedan",
  ust: "sedan",
  suv: "suv",
  ticari: "van",
  klasik: "classic",
  luks: "coupe",
};

export function bodyOf(car: Pick<Car, "brand" | "model" | "segment">): BodyType {
  return MODELS.find((m) => m.brand === car.brand && m.model === car.model)?.body ?? BY_SEGMENT[car.segment] ?? "sedan";
}

function Wheel({ x, y, r, sport }: { x: number; y: number; r: number; sport: boolean }) {
  const n = sport ? 10 : 5;
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#14161b" />
      <circle cx={x} cy={y} r={r * 0.68} fill={sport ? "#3b414c" : "#c3c9d2"} />
      <circle cx={x} cy={y} r={r * 0.6} fill="#23272f" />
      {Array.from({ length: n }, (_, i) => (
        <rect
          key={i}
          x={x - r * (sport ? 0.045 : 0.09)}
          y={y - r * 0.62}
          width={r * (sport ? 0.09 : 0.18)}
          height={r * 0.6}
          rx={1.5}
          fill={sport ? "#8d95a3" : "#d5dae1"}
          transform={`rotate(${(360 / n) * i} ${x} ${y})`}
        />
      ))}
      <circle cx={x} cy={y} r={r * 0.15} fill="#e8ebf0" />
    </g>
  );
}

/** Aracın gövde tipine ve rengine göre çizilen görsel. Oyuna özgüdür, gerçek bir modeli göstermez. */
export function CarArt({ car, variant }: { car: Car; variant: "thumb" | "hero" }) {
  const id = useId().replace(/:/g, "");
  const s = SHAPES[bodyOf(car)];
  const [hi, main, lo] = PAINT[car.color] ?? PAINT.Gri;
  const luxury = car.segment === "luks" || car.segment === "ust";
  const glass = car.cosmetics?.tint ? ["#2a303b", "#11151c"] : ["#a9c4d8", "#46596b"];
  const ground = 210;
  const wy = ground - s.r;
  return (
    <div className={`car-photo ${variant}`}>
      <svg viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${car.color} ${car.brand} ${car.model}`}>
        <defs>
          <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={hi} />
            <stop offset="0.42" stopColor={main} />
            <stop offset="1" stopColor={lo} />
          </linearGradient>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="0.5" y2="1">
            <stop offset="0" stopColor={glass[0]} />
            <stop offset="1" stopColor={glass[1]} />
          </linearGradient>
          <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#33415c" />
            <stop offset="1" stopColor="#56678a" />
          </linearGradient>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a4358" />
            <stop offset="1" stopColor="#1c2333" />
          </linearGradient>
          <clipPath id={`${id}c`}>
            <path d={s.body} />
          </clipPath>
        </defs>
        <rect width="480" height="192" fill={`url(#${id}w)`} />
        {[60, 180, 300, 420].map((x) => (
          <rect key={x} x={x - 38} y="22" width="76" height="5" rx="2.5" fill="#dfe8ff" opacity="0.5" />
        ))}
        <rect y="190" width="480" height="80" fill={`url(#${id}f)`} />
        <ellipse cx="240" cy={ground + 1} rx="212" ry="11" fill="#000" opacity="0.42" />

        {s.extra === "spare" && <rect x="46" y="88" width="16" height="56" rx="7" fill="#1a1d23" />}
        {s.extra === "rails" && <path d="M112,64 Q116,57 128,57 L256,57 Q268,57 274,65" fill="none" stroke="#1d2129" strokeWidth="4" />}
        <path d={s.body} fill={`url(#${id}b)`} />
        <g clipPath={`url(#${id}c)`}>
          <rect y={s.sill} width="480" height="40" fill={s.cladding ? "#23272f" : "#15181e"} opacity={s.cladding ? 1 : 0.55} />
          <path d={s.crease} fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="2.5" />
          {s.wheels.map((x) => (
            <circle key={x} cx={x} cy={wy} r={s.r + (s.cladding ? 10 : 6)} fill={s.cladding ? "#23272f" : "#0d0f13"} />
          ))}
        </g>
        {s.windows.map((d) => (
          <path key={d} d={d} fill={`url(#${id}g)`} stroke={luxury ? "#dfe4ea" : "#1a1e25"} strokeWidth="2" strokeLinejoin="round" />
        ))}
        {s.doors.map(([x, y]) => (
          <line key={x} x1={x} y1={y} x2={x} y2={s.sill} stroke="#000" strokeOpacity="0.3" strokeWidth="1.6" />
        ))}
        {s.handles.map(([x, y]) => (
          <rect key={x} x={x} y={y} width="17" height="4" rx="2" fill={luxury ? "#e8ecf1" : "#000"} opacity={luxury ? 0.85 : 0.35} />
        ))}
        <rect x={s.lamp[0]} y={s.lamp[1]} width={s.lamp[2]} height={s.lamp[3]} rx="4" fill="#fdf6d8" stroke="#6b7280" strokeWidth="1" />
        <rect x={s.tail[0]} y={s.tail[1]} width={s.tail[2]} height={s.tail[3]} rx="3" fill="#e23b36" />
        {s.wheels.map((x) => (
          <Wheel key={x} x={x} y={wy} r={s.r} sport={luxury || !!car.cosmetics?.rims} />
        ))}
      </svg>
    </div>
  );
}
