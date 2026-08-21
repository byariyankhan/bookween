export function ProfilePlaceholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="rounded-card border border-border bg-surface p-8">
      <h2 className="text-xl font-semibold text-text">{title}</h2>
      <p className="mt-3 max-w-xl text-sm leading-6 text-body">{description}</p>
    </section>
  );
}
