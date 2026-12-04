/**
 * Galeri Hayatı Simülatörü logosu: çatılı galeri, tabela ve vitrindeki araba.
 * Aynı çizim android/app/src/main/res/drawable/ic_logo_fg.xml ve
 * scripts/make-icons.py içinde de var; birini değiştirirsen ötekileri de güncelle.
 */
export const LOGO = {
  navy: "#0f1626",
  panel: "#1b2740",
  amber: "#f5a524",
  light: "#ffd166",
};

/** Arabanın gövdesi, 120'lik tuval üzerinde */
export const CAR_BODY =
  "M33 86 L33 77 Q34 72.5 41 71.5 L49 64 Q51.5 62 55 62 L69 62 Q73 62 76 64.5 L83 71.5 Q89 72.5 89 77 L89 86 Z";
export const CAR_GLASS = "M52 70.5 L56.5 66 L68.5 66 L73.5 70.5 Z";

export function Logo({
  size = 96,
  badge = true,
  animated = false,
  className,
}: {
  size?: number;
  /** Koyu yuvarlak zemin; başlıkta kendi zemini olmadan da kullanılabilir */
  badge?: boolean;
  /** Açılış ekranında farlar yanıp söner, araba vitrine kayar */
  animated?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={`logo${animated ? " logo-anim" : ""}${className ? " " + className : ""}`}
      role="img"
      aria-label="Galeri Hayatı Simülatörü logosu"
    >
      {badge && <rect x="2" y="2" width="116" height="116" rx="26" fill={LOGO.navy} />}
      {/* çatı */}
      <path d="M12 47 L60 17 L108 47 L100 47 L60 25 L20 47 Z" fill={LOGO.amber} />
      {/* bina ve vitrin */}
      <rect x="20" y="47" width="80" height="47" rx="3" fill={LOGO.panel} />
      <rect x="20" y="47" width="80" height="47" rx="3" fill="none" stroke={LOGO.amber} strokeWidth="3" />
      {/* tabela */}
      <rect x="31" y="33" width="58" height="15" rx="3.5" fill={LOGO.light} />
      <text
        x="60"
        y="44.3"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="900"
        letterSpacing="1.2"
        fontFamily="'Segoe UI', Roboto, Arial, sans-serif"
        fill={LOGO.navy}
      >
        GALERİ
      </text>
      {/* araba */}
      <g className="logo-car">
        <path d={CAR_BODY} fill={LOGO.amber} />
        <path d={CAR_GLASS} fill={LOGO.navy} />
        <rect className="logo-lamp" x="84" y="75" width="5" height="3.2" rx="1.2" fill="#fff" />
        <rect x="33" y="75" width="4" height="3.2" rx="1.2" fill="#ff5d5d" />
        <circle cx="45" cy="86" r="6" fill={LOGO.navy} />
        <circle cx="45" cy="86" r="2.6" fill={LOGO.light} />
        <circle cx="77" cy="86" r="6" fill={LOGO.navy} />
        <circle cx="77" cy="86" r="2.6" fill={LOGO.light} />
      </g>
      {/* zemin çizgisi */}
      <rect x="26" y="92" width="68" height="2" rx="1" fill={LOGO.amber} opacity="0.55" />
    </svg>
  );
}
