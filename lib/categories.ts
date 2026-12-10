/** OpenTDB category ids with their English names (as the API returns them) and Arabic names. */
export const CATEGORIES = [
  { id: 9, en: "General Knowledge", ar: "معلومات عامة" },
  { id: 10, en: "Entertainment: Books", ar: "الكتب" },
  { id: 11, en: "Entertainment: Film", ar: "الأفلام" },
  { id: 12, en: "Entertainment: Music", ar: "الموسيقى" },
  { id: 13, en: "Entertainment: Musicals & Theatres", ar: "المسرح" },
  { id: 14, en: "Entertainment: Television", ar: "التلفزيون" },
  { id: 15, en: "Entertainment: Video Games", ar: "ألعاب الفيديو" },
  { id: 16, en: "Entertainment: Board Games", ar: "ألعاب الطاولة" },
  { id: 17, en: "Science & Nature", ar: "العلوم والطبيعة" },
  { id: 18, en: "Science: Computers", ar: "الحاسوب" },
  { id: 19, en: "Science: Mathematics", ar: "الرياضيات" },
  { id: 20, en: "Mythology", ar: "الأساطير" },
  { id: 21, en: "Sports", ar: "الرياضة" },
  { id: 22, en: "Geography", ar: "الجغرافيا" },
  { id: 23, en: "History", ar: "التاريخ" },
  { id: 24, en: "Politics", ar: "السياسة" },
  { id: 25, en: "Art", ar: "الفن" },
  { id: 26, en: "Celebrities", ar: "المشاهير" },
  { id: 27, en: "Animals", ar: "الحيوانات" },
  { id: 28, en: "Vehicles", ar: "المركبات" },
  { id: 29, en: "Entertainment: Comics", ar: "القصص المصورة" },
  { id: 30, en: "Science: Gadgets", ar: "الأجهزة" },
  { id: 31, en: "Entertainment: Japanese Anime & Manga", ar: "الأنمي والمانغا" },
  { id: 32, en: "Entertainment: Cartoon & Animations", ar: "الرسوم المتحركة" },
] as const;

export const DIFFICULTIES = [
  { id: "", ar: "كل المستويات" },
  { id: "easy", ar: "سهل" },
  { id: "medium", ar: "متوسط" },
  { id: "hard", ar: "صعب" },
] as const;

export type Difficulty = "easy" | "medium" | "hard";

export function arabicCategory(en: string) {
  return CATEGORIES.find((c) => c.en === en)?.ar ?? en;
}

export function arabicDifficulty(d: string) {
  return DIFFICULTIES.find((x) => x.id === d)?.ar ?? d;
}
