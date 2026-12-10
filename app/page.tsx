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
        <Quiz />
      </main>
      <footer className="wrap foot">
        الأسئلة من <a href="https://opentdb.com" dir="ltr">Open Trivia Database</a> بترخيص <span dir="ltr">CC BY-SA 4.0</span>، والترجمة آلية بواسطة Claude.
      </footer>
    </>
  );
}
