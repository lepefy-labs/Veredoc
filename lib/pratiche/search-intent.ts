export function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const energy = /\b(bol{1,2}et{1,2}[ae]|luce|gas|elettricita|energia|utenze|kwh|smc)\b/;
const unrelated =
  /\b(telefono|telefonia|telefonic\w*|cellulare|acqua|internet|fibra|benzina|mutuo|benzinaio|assicurazione|auto|affitto|condominio|gasolio|ricarica|parcheggio)\b/;
const difficulty =
  /\b(non ((ce la faccio|posso|riesco|riusciamo)( a)? (paga\w*|salda\w*)|ho (i )?soldi|ho pagato)|difficolta|arretrat[ae]|insolut[ae]|morosita|rateizz\w*|a rate|distacco|sospensione|scadut[ae]|stacc\w*|aiuto per pagare)\b/;
const pay = /\b(stipendio|cedolin[oi]|busta paga|bustapaga)\b/;

export function spendingIntent(phrase: string) {
  if (unrelated.test(phrase)) return;
  if (energy.test(phrase) && difficulty.test(phrase)) return "difficulty";
  if (/\b(non|senza|mai)\b/.test(phrase)) return;
  if (
    /^(come |come posso |vorrei |voglio |posso |devo )?(risparmi(o|are)|spendere meno|pagare meno)( sulle spese)?$/.test(
      phrase,
    )
  )
    return "saving";
  if (
    pay.test(phrase) &&
    /\b(sbagliat[ao]|errat[oa]|error[ei]|manca|anomal\w*|conguaglio|verificare|controllare)\b/.test(phrase)
  )
    return "payslip";
  if (/\b(voltura|subentro|intestatario|trasloco|bonus|isee|sconto)\b/.test(phrase)) return;
  if (
    /\b(cambi\w*|confront\w*|miglior\w*|scegli\w*|nuov[ao])\b/.test(phrase) &&
    /\b(gestore|fornitor[ei]|tariff[ae]|offert[ae])\b/.test(phrase) &&
    (energy.test(phrase) || /\b(fornitor[ei]|tariff[ae])$/.test(phrase))
  )
    return "switch";
  if (/^(utenze|utenze domestiche|luce e gas)$/.test(phrase)) return "utilities";
  if (
    energy.test(phrase) &&
    /\b(risparmi\w*|ridu(co|rre|ci|zione)|abbassa\w*|meno|car[oaie]|troppo|aument\w*|spend\w*|spes[ae]|pag[oa]|alt[oaie]|cost\w*|rincar\w*|raddoppiat[aoe]|consum\w*|tanto)\b/.test(
      phrase,
    )
  )
    return "expense";
}

// Keep the suggestion list local. No personal query or draft goes into the links.
const hints = [
  ["ISEE al CAF", "isee caf dsu appuntamento"],
  ["Cambio di residenza", "cambio residenza trasferimento"],
  ["Ho cambiato casa", "trasloco cambio casa"],
  ["Bolletta troppo alta", "bolletta energia luce gas"],
  ["Utenze", "utenze"],
  ["Risparmiare", "risparmiare risparmio spendere meno"],
  ["Busta paga", "busta paga cedolino stipendio"],
  ["Bonus bollette", "bonus sociale bollette sconto"],
  ["Rinnovo permesso", "permesso soggiorno rinnovo"],
  ["Ho avuto un figlio", "nascita figlio figlia neonato"],
  ["Ho perso il lavoro", "disoccupazione perso lavoro licenziato naspi"],
  ["Bonus nido", "bonus nido asilo"],
];

export function suggestions(input: string) {
  const phrase = normalize(input);
  if (phrase.length < 2 || unrelated.test(phrase)) return [];
  const intent = spendingIntent(phrase);
  if (intent === "difficulty") return ["Non riesco a pagare la bolletta"];
  if (difficulty.test(phrase) || /\b(non|senza|mai)\b/.test(phrase)) return [];
  if (intent === "switch") return ["Cambio fornitore luce e gas"];
  if (intent === "expense") return ["Bolletta troppo alta", "Bonus bollette"];
  if (intent === "saving") return ["Pagare meno luce", "Bonus bollette"];
  const terms = phrase.split(" ").filter((word) => word.length >= 2);
  return terms.length
    ? hints
        .filter(([, keywords]) => terms.every((t) => keywords.split(" ").some((k) => k.startsWith(t))))
        .map(([label]) => label)
        .slice(0, 3)
    : [];
}
