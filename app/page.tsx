import { aiAvailable } from "@/lib/generate";
import Quiz from "./Quiz";

export default function Home() {
  return (
    <>
      <header className="top">
        <div className="tiles" aria-hidden="true" />
        <div className="wrap head">
          <h1>مترجم المسابقات</h1>
          <p>أسئلة من قاعدة بيانات المسابقات المفتوحة، مترجمة إلى العربية.</p>
        </div>
      </header>
      <main className="wrap">
        <Quiz aiAvailable={aiAvailable()} />
      </main>
      <footer className="wrap foot">
        أسئلة القاعدة من <a href="https://opentdb.com" dir="ltr">Open Trivia Database</a> بترخيص <span dir="ltr">CC BY-SA 4.0</span>، وترجمتها آلية بواسطة Claude. أسئلة الذكاء الاصطناعي مولّدة آليًا عبر OpenRouter وقد تحتوي على أخطاء.
      </footer>
    </>
  );
}
