type Props = {
  id: string;
  label?: string;
  query?: string;
};

export default function GuideSearchForm({ id, label = "Cerca una guida", query = "" }: Props) {
  return (
    <form action="/guide" method="get" role="search" className="max-w-2xl text-ink">
      <label htmlFor={id} className="text-sm font-semibold text-ink">{label}</label>
      <div className="vd-search mt-2 flex items-center gap-2 rounded-2xl border border-line bg-white p-1.5 focus-within:ring-2 focus-within:ring-brand sm:p-2">
        <svg aria-hidden="true" className="ml-2 hidden size-5 shrink-0 text-brand min-[360px]:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input id={id} name="q" type="search" defaultValue={query} placeholder="Es. ISEE" maxLength={120}
          className="min-h-11 min-w-0 flex-1 bg-transparent px-1 text-base text-ink placeholder:text-muted focus:outline-none" />
        <button type="submit" className="min-h-11 rounded-xl bg-brand px-4 sm:px-6 text-sm font-semibold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Cerca</button>
      </div>
      <p className="mt-2 text-xs leading-5 text-muted sm:text-sm">Descrivi il bisogno senza inserire dati personali.</p>
    </form>
  );
}
