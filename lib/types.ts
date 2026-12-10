export type Side = { question: string; correct: string; incorrect: string[] };

export type QuizQuestion = {
  category: string;
  difficulty: string;
  type: "multiple" | "boolean";
  en: Side;
  ar: Side;
};
