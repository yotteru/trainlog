/** まだ作っていない画面 */
export function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <main className="screen">
      <h1 className="title">{title}</h1>
      <section className="card">
        <p className="note">{text}</p>
      </section>
    </main>
  );
}
