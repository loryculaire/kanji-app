export function Placeholder({ title }: { title: string }) {
  return (
    <main className="screen">
      <h1>{title}</h1>
      <a className="btn" href="#">
        Retour
      </a>
    </main>
  );
}
