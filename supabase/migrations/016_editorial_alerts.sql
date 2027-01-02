BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE "EditorialRenewal" (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 module text NOT NULL, slug text NOT NULL, live integer NOT NULL,
 actor text NOT NULL, note text NOT NULL, previous date NOT NULL, deadline date NOT NULL,
 evidence jsonb NOT NULL, created timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(module,slug,live) REFERENCES "EditorialPublication"(module,slug,revision)
);
CREATE INDEX ON "EditorialRenewal"(module,slug,id DESC);
CREATE TABLE "EditorialDispatch" (
 recipient text NOT NULL, event text NOT NULL, batch uuid NOT NULL,
 state text NOT NULL CHECK(state IN ('sending','sent','retry','failed','unknown')),
 attempts int NOT NULL DEFAULT 1, updated timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(recipient,event)
);
CREATE INDEX ON "EditorialDispatch"(batch);
ALTER TABLE "EditorialRenewal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EditorialDispatch" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "EditorialRenewal","EditorialDispatch" FROM PUBLIC;
DO $$ DECLARE r text;
BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
   EXECUTE format('REVOKE ALL ON "EditorialRenewal","EditorialDispatch" FROM %I',r);
 END LOOP;
END $$;

-- Catalog only. Use the same publication triggers as guides for shared URL monitoring.
DO $$ DECLARE item jsonb; k text; BEGIN
 FOR item IN SELECT jsonb_array_elements($items$[
 {
  "slug": "newborn",
  "title": "Bonus nuovi nati",
  "reviewedOn": "2027-01-01",
  "deadline": "2027-03-31",
  "links": [
   {
    "label": "Scheda INPS",
    "href": "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.bonus-nuovi-nati.html"
   }
  ]
 },
 {
  "slug": "children",
  "title": "Assegno unico e universale",
  "reviewedOn": "2027-01-01",
  "deadline": "2027-03-31",
  "links": [
   {
    "label": "Scheda INPS",
    "href": "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.assegno-unico-e-universale-per-i-figli-a-carico-55984.assegno-unico-e-universale-per-i-figli-a-carico.html"
   }
  ]
 },
 {
  "slug": "nursery",
  "title": "Bonus asilo nido",
  "reviewedOn": "2027-01-01",
  "deadline": "2027-03-31",
  "links": [
   {
    "label": "Scheda INPS",
    "href": "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.bonus-asilo-nido-e-forme-di-supporto-presso-la-propria-abitazione-51105.bonus-asilo-nido-e-forme-di-supporto-presso-la-propria-abitazione.html"
   },
   {
    "label": "Termini INPS",
    "href": "https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.03.bonus-asilo-nido-2026-attivo-il-servizio-per-la-domanda.html"
   }
  ]
 },
 {
  "slug": "electricity",
  "title": "Bonus sociale elettrico",
  "reviewedOn": "2027-01-01",
  "deadline": "2027-03-31",
  "links": [
   {
    "label": "Requisiti ARERA",
    "href": "https://www.arera.it/consumatori/bonus-sociale/bonus-sociale-per-disagio-economico/quali-sono-i-requisiti"
   },
   {
    "label": "Soglie ARERA",
    "href": "https://www.arera.it/comunicati-stampa/dettaglio/bonus-sociali-arera-alza-a-9796-euro-la-soglia-isee-per-laccesso-alle-agevolazioni-per-acqua-luce-gas-e-rifiuti"
   }
  ]
 },
 {
  "slug": "heating",
  "title": "Bonus sociale gas",
  "reviewedOn": "2027-01-01",
  "deadline": "2027-03-31",
  "links": [
   {
    "label": "Requisiti ARERA",
    "href": "https://www.arera.it/consumatori/bonus-sociale/bonus-sociale-per-disagio-economico/quali-sono-i-requisiti"
   },
   {
    "label": "Soglie ARERA",
    "href": "https://www.arera.it/comunicati-stampa/dettaglio/bonus-sociali-arera-alza-a-9796-euro-la-soglia-isee-per-laccesso-alle-agevolazioni-per-acqua-luce-gas-e-rifiuti"
   }
  ]
 },
 {
  "slug": "water",
  "title": "Bonus sociale idrico",
  "reviewedOn": "2027-01-01",
  "deadline": "2027-03-31",
  "links": [
   {
    "label": "Requisiti ARERA",
    "href": "https://www.arera.it/consumatori/bonus-sociale/bonus-sociale-per-disagio-economico/quali-sono-i-requisiti"
   },
   {
    "label": "Soglie ARERA",
    "href": "https://www.arera.it/comunicati-stampa/dettaglio/bonus-sociali-arera-alza-a-9796-euro-la-soglia-isee-per-laccesso-alle-agevolazioni-per-acqua-luce-gas-e-rifiuti"
   }
  ]
 },
 {
  "slug": "waste",
  "title": "Bonus sociale rifiuti",
  "reviewedOn": "2027-01-01",
  "deadline": "2027-03-31",
  "links": [
   {
    "label": "Requisiti ARERA",
    "href": "https://www.arera.it/consumatori/bonus-sociale/bonus-sociale-per-disagio-economico/bonus-sociale-rifiuti-2-1"
   },
   {
    "label": "Soglie ARERA",
    "href": "https://www.arera.it/comunicati-stampa/dettaglio/bonus-sociali-arera-alza-a-9796-euro-la-soglia-isee-per-laccesso-alle-agevolazioni-per-acqua-luce-gas-e-rifiuti"
   }
  ]
 }
]$items$::jsonb) LOOP
   k:=item->>'slug';
   INSERT INTO "EditorialEntry"(module,slug,edition) VALUES('bonus',k,k);
   INSERT INTO "EditorialPublication"(module,slug,revision,content,author) VALUES('bonus',k,1,item,'catalog');
   UPDATE "EditorialEntry" SET live=1,summary=item-'links' WHERE module='bonus' AND slug=k;
 END LOOP;
END $$;
COMMIT;
