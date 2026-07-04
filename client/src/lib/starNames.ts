// Curated IAU star-name catalog (S-38). Arabic-primary display name + Latin mono tag, assigned
// uniquely to each currently-open star window and kept stable for that star's lifetime
// (P5-SCREEN-STARNAME, P6-STARNAME-1/2). Most of these Latin star names are themselves of
// Arabic origin — the catalog intentionally leans on that etymology.

export interface StarName {
  latin: string;
  arabic: string;
}

// ~40 real IAU-approved proper names, Arabic-primary + Latin.
export const STAR_CATALOG: StarName[] = [
  { latin: "Aldebaran", arabic: "الدَّبَران" },
  { latin: "Altair", arabic: "الطائر" },
  { latin: "Vega", arabic: "النسر الواقع" },
  { latin: "Rigel", arabic: "رِجْل الجبار" },
  { latin: "Deneb", arabic: "ذنب الدجاجة" },
  { latin: "Sirius", arabic: "الشِّعرى" },
  { latin: "Betelgeuse", arabic: "إبط الجوزاء" },
  { latin: "Fomalhaut", arabic: "فم الحوت" },
  { latin: "Canopus", arabic: "سهيل" },
  { latin: "Antares", arabic: "قلب العقرب" },
  { latin: "Spica", arabic: "السماك الأعزل" },
  { latin: "Alnitak", arabic: "النطاق" },
  { latin: "Alnilam", arabic: "النظام" },
  { latin: "Mintaka", arabic: "المنطقة" },
  { latin: "Markab", arabic: "متن الفرس" },
  { latin: "Enif", arabic: "الأنف" },
  { latin: "Thuban", arabic: "الثعبان" },
  { latin: "Alphard", arabic: "الفرد" },
  { latin: "Gienah", arabic: "جناح الغراب" },
  { latin: "Alkaid", arabic: "القائد" },
  { latin: "Algol", arabic: "الغول" },
  { latin: "Pherkad", arabic: "الفرقدان" },
  { latin: "Sadr", arabic: "الصدر" },
  { latin: "Saiph", arabic: "سيف الجبار" },
  { latin: "Wezen", arabic: "الوزن" },
  { latin: "Mirzam", arabic: "المرزم" },
  { latin: "Alcor", arabic: "السها" },
  { latin: "Arcturus", arabic: "السماك الرامح" },
  { latin: "Alphecca", arabic: "منير الفكة" },
  { latin: "Rasalhague", arabic: "رأس الحواء" },
  { latin: "Rasalgethi", arabic: "رأس الجاثي" },
  { latin: "Kochab", arabic: "الكوكب" },
  { latin: "Merak", arabic: "المِرَاق" },
  { latin: "Dubhe", arabic: "الدُّب" },
  { latin: "Megrez", arabic: "المِغرَز" },
  { latin: "Alioth", arabic: "الجَون" },
  { latin: "Mizar", arabic: "الميزر" },
  { latin: "Caph", arabic: "الكف" },
  { latin: "Schedar", arabic: "الصدر" },
  { latin: "Diphda", arabic: "ضِفدَع" },
  { latin: "Hadar", arabic: "الحضار" },
  { latin: "Zubenelgenubi", arabic: "الزُّبانى الجنوبي" },
  { latin: "Baten Kaitos", arabic: "بطن القيطس" },
];

/**
 * Assign a star name not already in use by a currently-open star. Falls back to appending a
 * numeric suffix to the catalog if every entry is taken (never crashes on many open stars).
 * Call once per star lifetime and hold the result in that star's state — reopening (S-35)
 * reuses the star's own stored name rather than re-assigning.
 */
export function assignStarName(taken: Set<string>): StarName {
  for (const candidate of STAR_CATALOG) {
    if (!taken.has(candidate.latin)) return candidate;
  }
  // Exhausted the curated catalog — extremely unlikely, but stay unique.
  let i = 1;
  while (taken.has(`${STAR_CATALOG[0].latin} ${i}`)) i++;
  return { latin: `${STAR_CATALOG[0].latin} ${i}`, arabic: `${STAR_CATALOG[0].arabic} ${i}` };
}
