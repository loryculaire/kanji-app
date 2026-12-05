import './screens.css';

export function Placeholder({ title, text }: { title: string; text?: string }) {
  return (
    <main className="screen">
      <h1>{title}</h1>
      {text && <p>{text}</p>}
      <a className="btn" href="#">
        Retour
      </a>
    </main>
  );
}
