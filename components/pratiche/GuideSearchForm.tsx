"use client";

import { useState } from "react";
import { suggestions } from "@/lib/pratiche/search-intent";

type Props = {
  id: string;
  label?: string;
  query?: string;
};

export default function GuideSearchForm({ id, label = "Cerca una guida", query = "" }: Props) {
  const [input, setInput] = useState("");
  const options = suggestions(input);
  const home = id === "home-search";
  return (
    <form
      action="/guide"
      method="get"
      role="search"
      className="relative max-w-2xl text-ink"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setInput("");
          event.currentTarget.querySelector("input")?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setInput("");
      }}
    >
      <label htmlFor={id} className={home ? "sr-only" : "text-sm font-semibold text-ink"}>
        {label}
      </label>
      <div className="vd-search mt-2 flex items-center gap-2 rounded-2xl border border-brand/25 bg-white p-1.5 focus-within:ring-2 focus-within:ring-brand sm:p-2">
        <svg
          aria-hidden="true"
          className="ml-2 hidden size-5 shrink-0 text-brand min-[360px]:block"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        <input
          id={id}
          name="q"
          type="search"
          defaultValue={query}
          enterKeyHint="search"
          autoComplete="off"
          onChange={(event) => setInput(event.target.value)}
          aria-describedby={id + "-hint"}
          placeholder={home ? "Es. ISEE o gas caro" : "Es. ISEE"}
          maxLength={120}
          className="min-h-11 min-w-0 flex-1 bg-transparent px-1 text-base text-ink placeholder:text-muted focus:outline-none"
        />
        <button
          type="submit"
          className="min-h-11 rounded-xl bg-brand px-4 sm:px-6 text-sm font-semibold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Cerca
        </button>
      </div>
      <p
        id={id + "-hint"}
        className={"mt-2 text-xs leading-5 text-muted sm:text-sm" + (home ? " sm:text-center" : "")}
      >
        Descrivi il bisogno senza inserire dati personali.
      </p>
      <span className="sr-only" role="status">
        {options.length ? "Suggerimenti disponibili dopo il pulsante Cerca." : ""}
      </span>
      {options.length > 0 && (
        <ul
          aria-label="Ricerche suggerite"
          className="absolute inset-x-0 top-full z-30 mt-1 divide-y divide-line rounded-2xl border border-line bg-white p-2 shadow-xl"
        >
          {options.map((term) => (
            <li key={term}>
              <a
                onMouseDown={(event) => event.preventDefault()}
                href={"/guide?q=" + encodeURIComponent(term)}
                className="flex min-h-11 items-center justify-between rounded-xl px-3 text-sm font-semibold text-brand-dark hover:bg-brand-soft focus-visible:bg-brand-soft"
              >
                {term}
                <span aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
