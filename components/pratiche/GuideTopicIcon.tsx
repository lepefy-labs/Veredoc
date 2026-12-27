import type { guideTopics } from "@/lib/pratiche/guide-navigation";

type Topic = typeof guideTopics[number]["id"] | "lavoro";

const icons = {
  lavoro: {
    color: "bg-sky-100 text-sky-900",
    path: "M3 7h18v13H3zM8 7V4h8v3M3 12q9 5 18 0M12 13v3",
  },
  immigrazione: {
    color: "bg-indigo-100 text-indigo-800",
    path: "M5 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5V3Zm0 14h14M9 10h6m-3-3v6m3.5-3a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z",
  },
  casa: {
    color: "bg-rose-100 text-rose-800",
    path: "m2 11 10-8 10 8M5 9v11h5v-6h4v6h5V9",
  },
  utenze: {
    color: "bg-amber-100 text-amber-900",
    path: "M14 2 4 14h7l-1 8 10-12h-7l1-8Z",
  },
  famiglia: {
    color: "bg-teal-100 text-teal-900",
    path: "M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20a6 6 0 0 1 12 0m3-15a3.5 3.5 0 1 1 0 7m0 3a5 5 0 0 1 5 5",
  },
};

export default function GuideTopicIcon({ topic }: { topic: Topic }) {
  const { color, path } = icons[topic];
  return (
    <span className={"grid size-11 shrink-0 place-items-center rounded-xl " + color} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-6">
        <path d={path} />
      </svg>
    </span>
  );
}
