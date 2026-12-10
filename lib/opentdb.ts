import "server-only";

type RawQuestion = {
  type: "multiple" | "boolean";
  difficulty: string;
  category: string;
  question: string;
  correct_answer: string;
  incorrect_answers: string[];
};

export type EnglishQuestion = {
  type: "multiple" | "boolean";
  difficulty: string;
  category: string;
  question: string;
  correct: string;
  incorrect: string[];
};

export class OpenTDBError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const BASE = "https://opentdb.com";
// OpenTDB allows one request every 5 seconds per address, token requests included,
// and in practice refuses gaps under about 6 seconds, so leave a margin.
const GAP_MS = 6500;
let nextSlot = 0;

async function opentdb(path: string): Promise<Response> {
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  nextSlot = Math.max(now, nextSlot) + GAP_MS;
  if (wait) await new Promise((r) => setTimeout(r, wait));
  return fetch(`${BASE}${path}`, { cache: "no-store" });
}
// A session token stops OpenTDB from sending the same question twice.
let token: string | null = null;

async function getToken(): Promise<string | null> {
  if (token) return token;
  try {
    const res = await opentdb("/api_token.php?command=request");
    const data = (await res.json()) as { response_code: number; token?: string };
    token = data.response_code === 0 && data.token ? data.token : null;
  } catch {
    token = null;
  }
  return token;
}

const decode = (s: string) => decodeURIComponent(s);

export async function fetchQuestions(opts: {
  amount: number;
  category?: number;
  difficulty?: string;
}): Promise<EnglishQuestion[]> {
  const params = new URLSearchParams({ amount: String(opts.amount), encode: "url3986" });
  if (opts.category) params.set("category", String(opts.category));
  if (opts.difficulty) params.set("difficulty", opts.difficulty);
  if (token) params.set("token", token);

  let data: { response_code: number; results: RawQuestion[] } | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await opentdb(`/api.php?${params}`);
    if (res.status === 429) continue; // refused: the next call waits a full gap first
    if (!res.ok) throw new OpenTDBError(`تعذر الاتصال بقاعدة الأسئلة (HTTP ${res.status}).`, 502);
    data = (await res.json()) as { response_code: number; results: RawQuestion[] };
    if (data.response_code !== 5) break;
  }
  if (!data || data.response_code === 5) {
    throw new OpenTDBError("قاعدة الأسئلة مشغولة الآن. انتظر بضع ثوانٍ ثم حاول مجددًا.", 429);
  }

  switch (data.response_code) {
    case 0:
      break;
    case 1:
      throw new OpenTDBError("لا توجد أسئلة كافية لهذا الموضوع وهذا المستوى. جرّب مستوى آخر.", 404);
    case 3:
    case 4:
      // Token expired or used up: drop it so the next request starts fresh.
      token = null;
      throw new OpenTDBError("رأيت كل الأسئلة المتاحة لهذا الاختيار. حاول مجددًا لتبدأ من جديد.", 409);
    default:
      throw new OpenTDBError(`ردّت قاعدة الأسئلة بالرمز ${data.response_code}.`, 502);
  }

  // Get a session token in the background for the next round, so this one isn't slowed down.
  if (!token) void getToken();

  return data.results.map((q) => ({
    type: q.type,
    difficulty: q.difficulty,
    category: decode(q.category),
    question: decode(q.question),
    correct: decode(q.correct_answer),
    incorrect: q.incorrect_answers.map(decode),
  }));
}
