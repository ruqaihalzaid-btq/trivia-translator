"use client";

import { useEffect, useState } from "react";
import { arabicCategory, arabicDifficulty, CATEGORIES, DIFFICULTIES } from "@/lib/categories";
import type { QuizQuestion } from "@/lib/types";

type Option = { ar: string; en: string; correct: boolean };
type Round = { q: QuizQuestion; options: Option[] };
type LogEntry = { q: QuizQuestion; picked: Option; ok: boolean };

function shuffle<T>(items: readonly T[]): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function toRound(q: QuizQuestion): Round {
  const options: Option[] = [
    { ar: q.ar.correct, en: q.en.correct, correct: true },
    ...q.ar.incorrect.map((ar, i) => ({ ar, en: q.en.incorrect[i], correct: false })),
  ];
  if (q.type === "boolean") {
    // Always show True before False.
    options.sort((a, b) => (a.en === "True" ? -1 : b.en === "True" ? 1 : 0));
    return { q, options };
  }
  return { q, options: shuffle(options) };
}

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function verdict(right: number, total: number) {
  if (right === total) return "علامة كاملة! أحسنت.";
  if (right >= total * 0.7) return "أداء رائع.";
  if (right >= total * 0.4) return "نتيجة جيدة.";
  return "حظًا أوفر في المرة القادمة.";
}

export default function Quiz({ aiAvailable }: { aiAvailable: boolean }) {
  const [category, setCategory] = useState(0); // 0 means any category
  const [difficulty, setDifficulty] = useState("");
  const [showEnglish, setShowEnglish] = useState(true);
  const [source, setSource] = useState<"opentdb" | "ai">("opentdb");
  const [phase, setPhase] = useState<"home" | "play" | "done">("home");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rounds, setRounds] = useState<Round[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [translated, setTranslated] = useState(true);

  useEffect(() => {
    const s = load("tt-settings", { category: 0, difficulty: "", showEnglish: true, source: "opentdb" });
    setCategory(s.category);
    setDifficulty(s.difficulty);
    setShowEnglish(s.showEnglish);
    setSource(s.source === "ai" && aiAvailable ? "ai" : "opentdb");
  }, []);

  function update(next: Partial<{ category: number; difficulty: string; showEnglish: boolean; source: "opentdb" | "ai" }>) {
    const s = { category, difficulty, showEnglish, source, ...next };
    setCategory(s.category);
    setDifficulty(s.difficulty);
    setShowEnglish(s.showEnglish);
    setSource(s.source);
    save("tt-settings", s);
  }

  async function start() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ amount: "10" });
      if (category) params.set("category", String(category));
      if (difficulty) params.set("difficulty", difficulty);
      if (source === "ai") params.set("source", "ai");
      const res = await fetch(`/api/quiz?${params}`);
      const data = (await res.json()) as { questions?: QuizQuestion[]; translated?: boolean; error?: string };
      if (!res.ok || !data.questions) throw new Error(data.error ?? "تعذر تحميل الأسئلة.");
      setRounds(data.questions.map(toRound));
      setTranslated(data.translated !== false);
      setIndex(0);
      setPicked(null);
      setLog([]);
      setPhase("play");
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل الأسئلة.");
    } finally {
      setLoading(false);
    }
  }

  function choose(k: number) {
    if (picked !== null) return;
    const r = rounds[index];
    const option = r.options[k];
    setPicked(k);
    setLog([...log, { q: r.q, picked: option, ok: option.correct }]);
  }

  function next() {
    if (index + 1 < rounds.length) {
      setIndex(index + 1);
      setPicked(null);
    } else {
      setPhase("done");
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (phase !== "play" || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (picked === null && n >= 1 && n <= rounds[index].options.length) choose(n - 1);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const englishToggle = (
    <button className="ghost" aria-pressed={showEnglish} onClick={() => update({ showEnglish: !showEnglish })}>
      {showEnglish ? "إخفاء النص الإنجليزي" : "إظهار النص الإنجليزي"}
    </button>
  );

  if (phase === "home") {
    return (
      <section className="card" aria-live="polite">
        <h2>اختر موضوعك وابدأ</h2>
        <p className="lead">
          عشرة أسئلة حقيقية من قاعدة بيانات المسابقات المفتوحة، تُترجم إلى العربية لحظة طلبها. يمكنك رؤية النص
          الإنجليزي الأصلي تحت كل سؤال.
        </p>
        <span className="label" id="src">مصدر الأسئلة</span>
        <div className="chips" role="group" aria-labelledby="src">
          <button className="chip" aria-pressed={source === "opentdb"} onClick={() => update({ source: "opentdb" })}>
            قاعدة الأسئلة المفتوحة
          </button>
          <button
            className="chip"
            aria-pressed={source === "ai"}
            disabled={!aiAvailable}
            onClick={() => update({ source: "ai" })}
          >
            أسئلة بالذكاء الاصطناعي
          </button>
        </div>
        {!aiAvailable && <p className="hint">أسئلة الذكاء الاصطناعي غير مفعّلة بعد على هذا الموقع.</p>}
        {aiAvailable && source === "ai" && (
          <p className="hint">أسئلة جديدة يكتبها نموذج ذكاء اصطناعي بالعربية والإنجليزية، وقد تحتوي أحيانًا على أخطاء.</p>
        )}
        <span className="label" id="cat">الموضوع</span>
        <div className="chips" role="group" aria-labelledby="cat">
          <button className="chip" aria-pressed={category === 0} onClick={() => update({ category: 0 })}>
            كل المواضيع
          </button>
          {CATEGORIES.map((c) => (
            <button key={c.id} className="chip" aria-pressed={category === c.id} onClick={() => update({ category: c.id })}>
              {c.ar}
            </button>
          ))}
        </div>
        <span className="label" id="lvl">المستوى</span>
        <div className="chips" role="group" aria-labelledby="lvl">
          {DIFFICULTIES.map((d) => (
            <button key={d.id} className="chip" aria-pressed={difficulty === d.id} onClick={() => update({ difficulty: d.id })}>
              {d.ar}
            </button>
          ))}
        </div>
        <div className="row">
          <button className="go" onClick={start} disabled={loading}>
            {loading ? "جارٍ التحضير…" : "ابدأ المسابقة"}
          </button>
          {englishToggle}
        </div>
        {loading && (
          <div className="loading">
            <span className="spin" aria-hidden="true" /> {source === "ai" ? "نكتب أسئلة جديدة، قد يستغرق ذلك نصف دقيقة تقريبًا." : "نجلب الأسئلة ونترجمها، قد يستغرق ذلك بضع ثوانٍ."}
          </div>
        )}
        {error && <p className="err" dir="auto">{error}</p>}
      </section>
    );
  }

  if (phase === "done") {
    const right = log.filter((l) => l.ok).length;
    return (
      <section className="card" aria-live="polite">
        <h2>{verdict(right, log.length)}</h2>
        <div className="big">
          {right} / {log.length}
        </div>
        <div className="row">
          <button className="go" onClick={start} disabled={loading}>
            {loading ? "جارٍ التحضير…" : "جولة جديدة"}
          </button>
          <button className="ghost" onClick={() => setPhase("home")}>تغيير الموضوع</button>
        </div>
        {error && <p className="err" dir="auto">{error}</p>}
        <ul className="review">
          {log.map((l, i) => (
            <li key={i} className={l.ok ? "y" : "n"}>
              <span className="mark">{l.ok ? "✓" : "✗"}</span>
              <bdi>{l.q.ar.question}</bdi>
              {showEnglish && translated && <small className="en">{l.q.en.question}</small>}
              <small>
                الإجابة: <bdi>{l.q.ar.correct}</bdi>
                {!l.ok && <> · إجابتك: <bdi>{l.picked.ar}</bdi></>}
              </small>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const r = rounds[index];
  const score = log.filter((l) => l.ok).length;
  const last = log[log.length - 1];
  const answered = picked !== null;

  return (
    <section className="card" aria-live="polite">
      <div className="hud">
        <span>السؤال <b>{index + 1}</b> من {rounds.length}</span>
        <div className="prog" aria-hidden="true">
          <i style={{ width: `${(index / rounds.length) * 100}%` }} />
        </div>
        <span>النتيجة <b>{score}</b></span>
      </div>
      <span className="tag">{arabicCategory(r.q.category)}</span>
      <span className="tag lvl">{arabicDifficulty(r.q.difficulty)}</span>
      {!translated && <p className="notice">الترجمة غير مفعّلة حاليًا، لذلك تظهر الأسئلة بلغتها الأصلية.</p>}
      <p className="q" dir={translated ? undefined : "ltr"}>{r.q.ar.question}</p>
      {showEnglish && translated && <p className="en">{r.q.en.question}</p>}
      <div className="opts">
        {r.options.map((o, k) => {
          let cls = "opt";
          if (answered && o.correct) cls += " right";
          else if (answered && k === picked) cls += " wrong";
          return (
            <button key={`${index}-${k}`} className={cls} disabled={answered} onClick={() => choose(k)}>
              <span className="a" dir={translated ? undefined : "ltr"}>{o.ar}</span>
              {showEnglish && translated && <span className="e">{o.en}</span>}
            </button>
          );
        })}
      </div>
      <div className="row">
        <p className={`note ${answered ? (last?.ok ? "ok" : "no") : ""}`}>
          {answered && (last?.ok ? "إجابة صحيحة!" : <>إجابة خاطئة. الصحيح: <bdi>{r.q.ar.correct}</bdi></>)}
        </p>
        {translated && englishToggle}
        {answered && (
          <button className="go" onClick={next} autoFocus>
            {index + 1 < rounds.length ? "التالي" : "النتيجة"}
          </button>
        )}
      </div>
    </section>
  );
}
