-- Phase 36. Apply once after 013. Prepare drafts only. No overwrite of a concurrent edit.
-- paths lists zero-based outcomes in the order shown in the CMS. Omitted = all, [] = full list only.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $audit$
DECLARE
  changes jsonb := $changes$
[
  {
    "slug": "tari-trasloco",
    "base": "62ecd150e6449ee539cbec11e506546a",
    "docs": [
      {
        "title": "Altri occupanti e pertinenze, se presenti",
        "detail": "Se il modulo li richiede, annota anche i conviventi non residenti e le date di ingresso. Per ogni box, cantina o posto coperto recupera identificativi catastali e superficie separatamente dall’abitazione.",
        "paths": [
          1,
          2
        ]
      }
    ],
    "step": {
      "title": "Affitto breve o cambio di inquilino",
      "detail": "Se la detenzione è temporanea e non supera sei mesi nello stesso anno solare, in via ordinaria la TARI resta a carico del possessore, per esempio il proprietario o l’usufruttuario. Porta le date del contratto al Comune prima di aprire una seconda posizione. Se lasci casa, chiedi una ricevuta con data per la consegna delle chiavi.",
      "source": {
        "label": "Comune di Milano · Regolamento TARI e occupazioni temporanee",
        "href": "https://www.comune.milano.it/documents/20126/200280240/Regolamento%2BTari%2Bintegrato%2Bcon%2Bmodifiche%2Bdelibera%2B30%2Bluglio%2B2021.pdf/3f147d04-c82a-0c4c-6208-9decdedc8292?t=1630584201905#page=6"
      }
    }
  },
  {
    "slug": "cambio-medico",
    "base": "a324efabec24c9901d82d7376ba34016",
    "docs": [
      {
        "title": "Iscrizione temporanea fuori residenza",
        "detail": "Annota inizio e fine del soggiorno. Chiedi se per studio o lavoro basta un’autocertificazione o se serve un’attestazione dell’università o del datore. Prima di revocare il medico chiedi alle due ASL come coordinare le date.",
        "paths": [
          0
        ]
      }
    ],
    "step": {
      "title": "Se il domicilio sanitario ha una scadenza",
      "detail": "A Bologna, per esempio, il soggiorno deve superare tre mesi e la scelta temporanea dura da tre mesi a un anno. Se il motivo permane puoi chiedere una proroga. Verifica durata, motivi ammessi e modalità di rientro presso la tua ASL prima della scadenza."
    }
  },
  {
    "slug": "dichiarazione-nascita",
    "base": "3772e9279ebd8452cb6986a33513aa48",
    "docs": [
      {
        "title": "Se i genitori non sono sposati",
        "detail": "Se volete riconoscere entrambi il bambino alla nascita, organizzate la presenza di entrambi con i documenti validi. Se avete già fatto il riconoscimento congiunto prima della nascita, indicate dove e quando è stato registrato."
      }
    ],
    "step": {
      "title": "Se un genitore non può presentarsi",
      "detail": "Dopo il riconoscimento prenatale di entrambi, la dichiarazione può essere resa anche da un solo genitore. Se ha riconosciuto il bambino solo la madre o il riconoscimento deve avvenire in seguito, verifica subito la procedura con lo stato civile senza rinviare la dichiarazione.",
      "source": {
        "label": "Comune di Milano · Riconoscimento prima e dopo la nascita",
        "href": "https://www.comune.milano.it/servizi/anagrafe/riconoscimento-di-figli-nati-fuori-dal-matrimonio"
      }
    }
  },
  {
    "slug": "primo-pediatra",
    "base": "6c426b0fbe935de55ac056c73c256d64",
    "docs": [
      {
        "title": "Se un’altra persona va allo sportello ASL",
        "detail": "Verifica che la sede accetti la delega per la scelta del pediatra. Sul modulo specifica l’operazione e i dati del neonato. Prepara la firma del genitore, copia del suo documento e documento originale di chi si presenta."
      }
    ],
    "step": {
      "title": "Se hai il codice fiscale ma il bambino non compare",
      "detail": "Controlla i dati sul certificato di attribuzione e chiedi all’ASL di verificare prima l’iscrizione al servizio sanitario, poi l’assegnazione del pediatra. Se la richiesta riguarda un neonato già iscritto, evita una seconda iscrizione. Chiedi dove rivolgerti se il pediatra scelto non ha posti."
    }
  },
  {
    "slug": "naspi",
    "base": "db71b539e833ec9564a810fb05583eba",
    "docs": [
      {
        "title": "Precedente contratto a tempo indeterminato",
        "detail": "Recupera la comunicazione di fine del precedente rapporto e il documento che ne spiega il motivo. Affianca l’estratto contributivo del periodo successivo, fino alla perdita involontaria del nuovo impiego.",
        "paths": [
          0
        ]
      },
      {
        "title": "Se invochi la giusta causa",
        "detail": "Porta la ricevuta delle dimissioni e le prove del fatto contestato. Per stipendi non pagati, ad esempio, raccogli le buste paga, le richieste scritte di pagamento e le eventuali diffide o segnalazioni.",
        "paths": [
          0,
          2
        ]
      }
    ],
    "step": {
      "title": "Distingui i due controlli sulle 13 settimane",
      "detail": "Se hai lasciato volontariamente un tempo indeterminato negli ultimi 12 mesi, le settimane maturate prima di quella cessazione possono contare nel quadriennio ma non coprono il requisito aggiuntivo. Fai verificare anche la causa della prima cessazione, soprattutto in caso di giusta causa o dimissioni nel periodo tutelato di maternità o paternità.",
      "source": {
        "label": "INPS · Contributi fra due cessazioni",
        "href": "https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2025.06.naspi-nuovo-requisito-contributivo.html"
      }
    }
  },
  {
    "slug": "dis-coll",
    "base": "84539e3857ec64b952c09d56881debbb",
    "docs": [
      {
        "title": "Maternità o ricovero a cavallo della cessazione",
        "detail": "Se hai avuto un periodo indennizzato, recupera inizio, fine ed esito della relativa domanda INPS. Segna quanti giorni erano già trascorsi dalla cessazione prima dell’evento.",
        "paths": [
          1,
          2
        ]
      }
    ],
    "step": {
      "title": "Calcola il termine con le date dell’indennizzo",
      "detail": "Se la maternità o la degenza ospedaliera indennizzata inizia durante il rapporto e prosegue dopo, i 68 giorni decorrono dalla fine del periodo indennizzato. Se inizia durante il termine, alla fine riprende il conteggio dei giorni residui. La malattia ordinaria non sospende il termine."
    }
  },
  {
    "slug": "siisl-pad",
    "base": "0cc34bd0c2a2343cca5c9ad19ba01130",
    "docs": [
      {
        "title": "Se il portale impedisce la conferma",
        "detail": "Salva la schermata con lo stato del CV o del PAD, data, ora e messaggio. Oscura i dati personali non necessari prima di inviarla all’assistenza. Conserva numero della richiesta e risposta.",
        "paths": [
          0
        ]
      }
    ],
    "step": {
      "title": "Errore tecnico o convocazione del Centro per l’impiego?",
      "detail": "Un problema tecnico nella compilazione di CV o PAD da solo non blocca il pagamento se hai i requisiti. Riprova e conserva la segnalazione. Se ricevi una convocazione, presentati oppure comunica subito l’impedimento al Centro e chiedi come documentarlo. Il ticket di assistenza non giustifica da solo un’assenza.",
      "source": {
        "label": "INPS · Chiarimenti sui problemi tecnici SIISL",
        "href": "https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2025.07.piattaforma-siisl-naspi-e-dis-coll-chiarimenti-per-gli-utenti.html"
      }
    }
  },
  {
    "slug": "permesso-soggiorno-lavoro",
    "base": "b4fb90749e227f0aa7e4d10cbe370f96",
    "docs": [
      {
        "title": "Rinnovo per colf e assistenti familiari",
        "detail": "Per ciascun datore recupera comunicazione di assunzione INPS, ricevute dei versamenti ed estratto contributivo. Se la sede richiede una dichiarazione di rapporto in corso, chiedila firmata con ore, retribuzione e copia del documento del datore. Per un datore extra UE verifica anche il titolo di soggiorno.",
        "paths": [
          2
        ]
      }
    ],
    "step": {
      "title": "Se i contributi del lavoro domestico non coincidono",
      "detail": "Confronta i trimestri coperti dalle ricevute con l’estratto INPS e le date dei singoli rapporti. Se manca un periodo, chiedi al datore prova del versamento e segnala la differenza al patronato prima dell’invio. Verifica quali trimestri e quale modello richiede la tua Questura.",
      "source": {
        "label": "Questura · Facsimile locale per il lavoro domestico",
        "href": "https://questure.poliziadistato.it/statics/38/modulo-dichiarazione-del-datore-di-lavoro-relativa-all.pdf?lang=it#page=1"
      }
    }
  },
  {
    "slug": "permesso-soggiorno-studio",
    "base": "a035c854c225e27d5a0a127e9e5390b9",
    "docs": [
      {
        "title": "Rinnovo con esami mancanti o non verbalizzati",
        "detail": "Se hai superato un esame ancora assente dalla carriera, chiedi alla segreteria un’attestazione con data ed esito. Se un impedimento grave ha inciso sugli esami, raccogli le prove del periodo interessato e chiedi alla Questura come documentarlo.",
        "paths": [
          1,
          2
        ]
      }
    ],
    "step": {
      "title": "Se sei fuori corso o stai facendo un dottorato",
      "detail": "Per la laurea, anche magistrale o a ciclo unico, controlla la durata ufficiale del corso e gli anni già trascorsi. Il rinnovo per studio ha un limite ordinario di tre anni oltre la durata del corso. Per il dottorato chiedi l’attestazione di ammissione all’anno successivo. Un impedimento documentato va valutato dalla sede, senza presumere una deroga automatica.",
      "source": {
        "label": "Portale Immigrazione · Esami per il rinnovo del titolo di studio",
        "href": "https://www.portaleimmigrazione.it/media/documentazione/Tipologie_Richiesta.pdf#page=14"
      }
    }
  },
  {
    "slug": "permesso-ue-lungo-periodo",
    "base": "cd3d9dd1c39d8cbdb4fc489b5858d94b",
    "docs": [
      {
        "title": "Assenze dall’Italia nel quinquennio",
        "detail": "Ricostruisci ogni viaggio con data di partenza e rientro, anche dai vecchi passaporti. Per assenze lunghe raccogli prove della causa e della durata, ad esempio certificazioni sanitarie o documentazione del servizio militare."
      },
      {
        "title": "Se chiedi il titolo anche per figli minori",
        "detail": "Segna la data di nascita di ciascun figlio. Prima di prenotare il test di italiano controlla l’età alla domanda. Per i minori di 14 anni il test non è richiesto. Per chi ha già 14 anni verifica le prove ammesse o le altre esenzioni.",
        "paths": [
          0
        ]
      }
    ],
    "step": {
      "title": "Quando chiedere un controllo sulla continuità",
      "detail": "Nella regola ordinaria le assenze contano nel quinquennio se ciascuna dura meno di sei mesi consecutivi e il totale non supera dieci mesi. Se un viaggio dura esattamente sei mesi o il totale supera dieci, fai valutare le date e gli eventuali gravi motivi documentati. Per percorsi speciali, come la Carta blu UE, chiedi quale calcolo applicare.",
      "source": {
        "label": "Testo unico immigrazione · Articolo 9, assenze dal territorio",
        "href": "https://prefettura.interno.gov.it/sites/default/files/82/2025-12/testo-unico-sull-immigrazione-aggiornato-al-2025_0.pdf#page=27"
      }
    }
  },
  {
    "slug": "coesione-familiare",
    "base": "65aa236514bf1e4b7a4314dee9c91d25",
    "docs": [
      {
        "title": "Genitore oltre i 65 anni · altri figli e copertura sanitaria",
        "detail": "Verifica quali atti del Paese d’origine provano che non vi risiedono altri figli o che gravi motivi di salute documentati impediscono loro di mantenerlo. Chiedi come provare la copertura sanitaria e, se ammessa, l’iscrizione volontaria al SSN con domanda e versamento.",
        "paths": [
          2
        ]
      }
    ],
    "step": {
      "title": "Come documentare il mantenimento del genitore",
      "detail": "Distingui la prova della parentela da quella del sostegno economico. Ordina gli atti delle autorità estere e le eventuali ricevute delle rimesse per data e beneficiario. Le sole ricevute possono non bastare. Verifica i requisiti per età con la Questura prima di pagare traduzioni o polizze.",
      "source": {
        "label": "Questura · Esempio locale per la coesione con un genitore",
        "href": "https://questure.poliziadistato.it/statics/09/6_coesione_familiare_-gennaio-2025.pdf?lang=it#page=3"
      }
    }
  },
  {
    "slug": "conversione-permesso-soggiorno",
    "base": "f2d3a342ecfcc28ab743d54ef55eb8b8",
    "docs": [
      {
        "title": "Da studio a lavoro · stato del percorso",
        "detail": "Se studi ancora, recupera un’attestazione con tipo di corso, ateneo e anno di iscrizione. Se hai concluso, verifica il titolo rilasciato in Italia e la data di conseguimento. Per formazione professionale o tirocinio chiedi la prova finale del percorso.",
        "paths": [
          1,
          2
        ]
      },
      {
        "title": "Da stagionale · versamenti da verificare",
        "detail": "Abbina le giornate di ciascun mese ai contributi versati. Se un periodo non compare ancora, chiedi al datore la documentazione disponibile e alla Prefettura come integrarla.",
        "paths": [
          0
        ]
      },
      {
        "title": "Per l’autonomo · prove distinte per attività",
        "detail": "Se la professione è regolamentata prepara l’iscrizione o l’abilitazione richiesta. Per un’attività d’impresa verifica con la Camera di Commercio se serve il documento sui parametri finanziari. Affiancagli le prove che disponi davvero delle risorse indicate.",
        "paths": [
          2
        ]
      }
    ],
    "step": {
      "title": "Prima di scegliere il modello su ALI",
      "detail": "Per un percorso universitario la conversione in lavoro subordinato può essere ammessa anche prima della laurea. Non estendere questa possibilità a ogni corso o tirocinio. Verifica il modello attuale con lo Sportello Unico. Per l’autonomo distingui il titolo conseguito dalle prove che puoi esercitare la professione, come l’iscrizione all’albo."
    },
    "edit": {
      "index": 6,
      "detail": "Verifica quali dichiarazioni fiscali e ricevute telematiche sono ammesse come prova del reddito. Se l’attività è appena iniziata, chiedi allo Sportello Unico come documentare la situazione economica prima di avere una dichiarazione annuale."
    }
  },
  {
    "slug": "cambio-residenza",
    "base": "5cdaebcc7ab045c14b49e5602ab47760",
    "docs": [],
    "step": {
      "title": "Se sei cittadino straniero",
      "detail": "Per un cittadino extra UE con titolo in rinnovo prepara copia del passaporto valido, del titolo scaduto e della ricevuta di rinnovo. Per il primo permesso gli allegati variano con il motivo d’ingresso. Per un cittadino UE alla prima iscrizione controlla invece l’allegato B del Comune, distinguendo lavoro, studio e disponibilità di risorse e copertura sanitaria.",
      "source": {
        "label": "Comune di Milano · Allegato A per cittadini extra UE",
        "href": "https://www.comune.milano.it/documents/20126/526418/documentazione_cittadini_extra_u.e2.pdf/ba348f98-86db-faaf-7a96-852530d4be73?t=1649410999191#page=1"
      }
    },
    "edit": {
      "index": 4,
      "detail": "Prepara i documenti d’identità di chi si trasferisce. Per un titolo di soggiorno in rinnovo verifica passaporto, permesso scaduto e ricevuta della domanda. Al primo ingresso controlla gli allegati specifici con il Comune. Tieni pronti anche i dati di patente e veicoli se richiesti."
    }
  },
  {
    "slug": "certificati-anagrafici",
    "base": "8a377a223b24381102c2a9c07622920d",
    "docs": [
      {
        "title": "Per un’altra persona o per uso estero",
        "detail": "Annota nome, dati anagrafici e destinatario. Se il certificato serve all’estero chiedi prima quale formato accettano e se occorre un estratto di stato civile. Per una persona fuori dalla tua famiglia anagrafica verifica il canale del Comune.",
        "paths": [
          1,
          2
        ]
      }
    ],
    "step": {
      "title": "Se il documento non compare su ANPR",
      "detail": "Controlla se stai cercando un certificato anagrafico oppure un atto di stato civile, come una copia integrale dell’atto di nascita. Per terzi o per uso consolare verifica come prenotare allo sportello. A Milano, per esempio, questi casi hanno una procedura dedicata. Prima di pagare chiedi conferma del documento esatto.",
      "source": {
        "label": "Comune di Milano · Certificati per terzi e uso estero",
        "href": "https://www.comune.milano.it/servizi/anagrafe/certificati-anagrafici"
      }
    }
  },
  {
    "slug": "preparazione-dsu-isee",
    "base": "8c2841937f0aef9f1754c623d4ec875b",
    "docs": [
      {
        "title": "Rapporti e redditi meno evidenti",
        "detail": "Per ogni componente verifica anche conti esteri o chiusi nell’anno, carte con IBAN e investimenti. Segnala al CAF eventuali redditi esteri o esenti, borse di studio e assegni di mantenimento con la relativa documentazione."
      },
      {
        "title": "Immobili e mutui, se presenti",
        "detail": "Per ciascun immobile in Italia o all’estero annota quota di proprietà e valore richiesto. Per un mutuo di acquisto o costruzione recupera la certificazione del capitale residuo al 31 dicembre dell’anno di riferimento, distinta dalle rate versate."
      },
      {
        "title": "Veicoli e imbarcazioni intestati al nucleo",
        "detail": "Alla data di presentazione della DSU controlla targhe degli autoveicoli e dei motoveicoli da 500 cm³ in su, più gli estremi di registrazione di navi e imbarcazioni da diporto. La soglia di cilindrata riguarda le moto, non le auto."
      },
      {
        "title": "In caso di disabilità",
        "detail": "Recupera gli estremi della certificazione, compresi ente, numero e data. Chiedi alla sede quali altri dati servono per la prestazione richiesta."
      }
    ],
    "step": {
      "title": "Separa le date prima dell’appuntamento",
      "detail": "Per una DSU ordinaria presentata nel 2026 prepara una cartella per redditi e patrimoni 2024 e una per la situazione attuale, come nucleo, contratto di locazione e veicoli. Se un rapporto è stato chiuso nel 2024, chiedi all’intermediario anche la giacenza media e le date di apertura e chiusura.",
      "source": {
        "label": "INPS · Dati dei veicoli nella DSU, articolo 10",
        "href": "https://servizi2.inps.it/servizi/iseeriforma/docs/info/Guide/GU%20n.19%20del%2024-01-2014%20ISEE-NUOVO-REGOLAMENTO-DPCM-5-12-2013-n.159.pdf#page=18"
      }
    }
  },
  {
    "slug": "assegno-unico",
    "base": "fa32e914ea8754249e7cd882b41cb4ab",
    "docs": [
      {
        "title": "Per un figlio maggiorenne a carico",
        "detail": "Annota decorrenza e durata della condizione che dichiari. Recupera i dati di iscrizione al corso, tirocinio o contratto e reddito previsto, registrazione presso il servizio per l’impiego o servizio civile universale. Prepara solo i riscontri pertinenti.",
        "paths": [
          2
        ]
      },
      {
        "title": "Verifica delle situazioni transfrontaliere",
        "detail": "Se tu o tuo figlio vivete in un altro Stato UE, annota residenze, periodi di lavoro in Italia e prestazioni familiari estere. Per il figlio residente in un altro Stato UE fai verificare anche la condizione di familiare fiscalmente a carico secondo le regole italiane."
      }
    ],
    "step": {
      "title": "Al compimento dei 18 anni",
      "detail": "Controlla nella scheda del figlio i requisiti fino al compimento dei 21 anni. Oltre a studio o formazione possono rilevare lavoro o tirocinio, disoccupazione registrata con ricerca di impiego e servizio civile universale. Per tirocinio o lavoro verifica in particolare che il reddito complessivo sia inferiore a 8.000 euro annui. Per i figli a carico con disabilità non c’è limite di età.",
      "source": {
        "label": "INPS · Figli all’estero e lavoratori europei non residenti",
        "href": "https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.09.auu-novit-per-figli-all-estero-e-lavoratori-europei-non-residenti.html"
      }
    },
    "steps": {
      "0": "Di norma la domanda accolta prosegue e devi comunicare eventuali variazioni. Se lavori in Italia senza risiedervi, la domanda riguarda il periodo di attività lavorativa e va rinnovata ogni anno a partire dal 1° marzo. Se tuo figlio vive in un altro Stato UE, verifica con l’INPS il coordinamento con le prestazioni estere."
    },
    "checks": {
      "0": "Nel 2026 la domanda accolta di norma prosegue. Per chi lavora in Italia senza risiedervi è previsto il rinnovo ogni anno dal 1° marzo. Comunica le variazioni, come la nascita di un altro figlio. Senza ISEE valido da marzo si applica il minimo. Per recuperare le differenze da marzo, il termine per la DSU era il 30 giugno 2026."
    }
  },
  {
    "slug": "bonus-asilo-nido",
    "base": "c0fe509e2f27bc953e7468a10510834a",
    "docs": [
      {
        "title": "Dettaglio della retta",
        "detail": "Verifica che il documento permetta di identificare struttura, bambino, mensilità, importo e genitore che paga. Chiedi una distinta se la cifra comprende anche iscrizione, pre-scuola o post-scuola, che non sono rimborsabili."
      }
    ],
    "step": {
      "title": "Se il bambino non può frequentare per una grave patologia cronica",
      "detail": "Per il sostegno a casa presenta l’attestazione del pediatra di libera scelta che documenta l’impossibilità di frequentare il nido per tutto l’anno solare a causa della patologia. La domanda spetta al genitore che coabita con il bambino e ha dimora abituale nello stesso Comune. Per lo stesso bambino e anno scegli una sola forma di contributo. Le fatture delle rette servono per la frequenza.",
      "source": {
        "label": "INPS · Circolare 29/2026, sostegno presso l’abitazione",
        "href": "https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2026/03/Circolare_15207/Allegati/16651_Circolare-numero-29-del-27-03-2026.pdf#page=8"
      }
    },
    "alternative": "Per la retta segui la checklist mensile. Se una grave patologia cronica impedisce la frequenza per tutto l’anno, leggi prima il passaggio sul sostegno a casa. Per questa alternativa serve l’attestazione del pediatra al posto dei giustificativi mensili. Puoi farti assistere da un patronato.",
    "steps": {
      "0": "Per il rimborso delle rette fa domanda il genitore che paga. Se chiedi il contributo per più figli, serve una domanda per ciascuno. Se invece cerchi il sostegno a casa, passa direttamente alla sezione dedicata alla grave patologia cronica.",
      "1": "Dal 2026 la domanda accolta per la frequenza vale fino ad agosto dell’anno in cui il bambino compie tre anni. Ogni anno indica le mensilità richieste. Se devi cambiare i mesi già indicati, entra in «Gestione», poi «Invia Richiesta» e scegli se sostituire o aggiungere mensilità."
    }
  },
  {
    "slug": "bonus-sociale-luce-gas-acqua",
    "base": "3c01af2dddea1516c4b8455bee7aeab2",
    "docs": [
      {
        "title": "Se l’acqua è condominiale",
        "detail": "Controlla con l’amministratore che la fornitura idrica serva l’abitazione e sia attiva. Recupera anche una bolletta di energia elettrica domestica attiva intestata a un componente del nucleo ISEE. Se hai l’acqua condominiale, apri la lista completa senza scegliere «Utenza diretta».",
        "paths": []
      }
    ],
    "step": {
      "title": "Quando la bolletta dell’acqua è intestata al condominio",
      "detail": "Per il bonus idrico indiretto ARERA richiede anche una fornitura elettrica domestica attiva intestata al nucleo. Se l’elettricità è ancora a nome del precedente inquilino, verifica l’intestazione con il venditore. Il codice PDR riguarda il gas. Per l’acqua segui le indicazioni del gestore idrico."
    },
    "alternative": "Puoi fare la DSU sul Portale unico ISEE oppure chiedere aiuto a un CAF. Per l’acqua condominiale usa la lista completa. Nel percorso rapido «Acqua» si riferisce alla fornitura diretta."
  },
  {
    "slug": "come-leggere-bolletta-luce-gas",
    "base": "e9db1e9031240ddb7ea7e7b789ad9e90",
    "docs": [
      {
        "title": "Letture, unità e periodo di riferimento",
        "detail": "Segna per ogni lettura data, valore e origine, ad esempio lettura del distributore, autolettura o stima. Per il gas cerca il coefficiente C. Per la luce annota la potenza impegnata in kW separatamente dai consumi in kWh."
      }
    ],
    "step": {
      "title": "Se i metri cubi del contatore non coincidono con gli Smc",
      "detail": "Per un contatore che misura in m³, moltiplica la differenza tra letture per il coefficiente C indicato in fattura. Ad esempio, 100 m³ con C pari a 1,025 corrispondono a 102,5 Smc. Se parti già dagli Smc, evita una seconda conversione. Se i consumi sono nulli, controlla le quote fisse e, per la luce, la quota potenza.",
      "source": {
        "label": "ARERA · Coefficiente correttivo C",
        "href": "https://www.arera.it/bolletta/glossario-dei-termini/dettaglio/coefficiente-correttivo-c"
      }
    }
  },
  {
    "slug": "voltura-o-subentro-luce-gas",
    "base": "65ae3a5ba88faa32c44c7082e0d71da4",
    "docs": [
      {
        "title": "Se ti chiedono di pagare arretrati",
        "detail": "Recupera il titolo con la data di ingresso, il verbale di consegna e la lettura iniziale. Chiedi al venditore di indicare per iscritto il periodo contestato e l’eventuale modulo per dichiarare l’estraneità al debito.",
        "paths": [
          0,
          1
        ]
      }
    ],
    "step": {
      "title": "Se il precedente intestatario era moroso",
      "detail": "Di regola chi è estraneo al precedente contratto non deve saldare le bollette altrui. Se c’è continuità con il precedente intestatario, per esempio una successione ereditaria, fai verificare la tua posizione prima di firmare una dichiarazione di estraneità. Conserva richiesta, risposta del venditore e protocollo."
    }
  },
  {
    "slug": "isee-corrente",
    "base": "3fad2450acfb46432d41ed5ff8ab36c3",
    "docs": [
      {
        "title": "Date della variazione e periodo di calcolo",
        "detail": "Prepara una cronologia per ogni componente interessato. Se il CAF conferma che puoi usare gli ultimi due mesi, separa i relativi redditi e trattamenti. Altrimenti raccogli quelli degli ultimi dodici mesi.",
        "paths": [
          1,
          2
        ]
      }
    ],
    "step": {
      "title": "Quale variazione consente l’aggiornamento?",
      "detail": "Per la variazione economica verifica con il CAF se l’indicatore reddituale del nucleo è cambiato di oltre il 25% o quello patrimoniale di oltre il 20%. Il confronto riguarda gli indicatori, non il saldo di un conto. Esistono anche specifici eventi lavorativi o interruzioni di trattamenti. Gli ultimi due mesi sono utilizzabili nei casi previsti di perdita, riduzione o sospensione del lavoro a tempo indeterminato o interruzione dei trattamenti. Per il patrimonio si parte dal 1° aprile.",
      "source": {
        "label": "Ministero del Lavoro · Modulo sostitutivo ISEE corrente 2026",
        "href": "https://www.lavoro.gov.it/strumenti-e-servizi/isee-dsu-corrente-2026#page=1"
      }
    }
  },
  {
    "slug": "bonus-nuovi-nati-2026",
    "base": "f0e1d48e0e28ee70096b3935c35b1264",
    "docs": [
      {
        "title": "Genitori non conviventi · residenza del minore",
        "detail": "Controlla che l’indirizzo del genitore richiedente coincida con quello del minore. Se i dati risultano diversi o hai cambiato residenza, segnala la situazione all’INPS prima di inviare la domanda.",
        "paths": [
          2
        ]
      },
      {
        "title": "Se il diritto dipende dal titolo di soggiorno",
        "detail": "Prepara tipo, durata, scadenza e ricevuta di rinnovo se pertinente. L’INPS distingue, fra gli altri, il permesso UE di lungo periodo, il permesso unico di lavoro e quello per ricerca. Verifica nella circolare 45/2026 la durata richiesta per il tuo titolo e la continuità della residenza italiana dalla data dell’evento."
      }
    ],
    "step": {
      "title": "Prima di inoltrare o ripetere una domanda",
      "detail": "Verifica il codice fiscale del bambino nella DSU, la data di ingresso in famiglia in caso di adozione o affido preadottivo e il genitore che presenta la richiesta. Per genitori non conviventi l’INPS indica il genitore residente con il minore. Se il portale mostra una domanda già inviata per quel bambino, recupera il protocollo e chiedi come correggerla.",
      "source": {
        "label": "INPS · Domanda 2026 e genitore residente con il minore",
        "href": "https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.04.bonus-nuovi-nati-2026-al-via-le-domande.html"
      }
    },
    "steps": {
      "0": "Verifica i requisiti di cittadinanza o soggiorno, residenza e ISEE. Se i genitori non convivono, la domanda va presentata dal genitore residente con il minore. Per più bambini controlla i dati di ciascuno."
    },
    "edit": {
      "index": 3,
      "detail": "Se scegli l’accredito, verifica con il servizio INPS la titolarità del conto e ricontrolla l’IBAN prima di confermare. Conserva la conferma della modalità scelta."
    },
    "checks": {
      "1": "Il termine ordinario è di 120 giorni dalla nascita o dall’ingresso in famiglia. Per gli eventi 2026 precedenti all’apertura del servizio il termine speciale era il 12 agosto 2026. Se i genitori non convivono, presenta la domanda il genitore residente con il minore."
    },
    "next": "Se i genitori non convivono, la richiesta spetta al genitore residente con il minore. Verifica anche l’indicatore ISEE riferito al bambino."
  },
  {
    "slug": "permesso-soggiorno-motivi-familiari",
    "base": "2c15c8c430cbfa75a52a775027ecf935",
    "docs": [
      {
        "title": "Se anche il familiare di riferimento sta rinnovando",
        "detail": "Metti insieme copia del suo titolo, ricevuta della sua richiesta di rinnovo e documento d’identità. Se le due pratiche hanno appuntamenti diversi, annota i numeri e verifica con la Questura come collegarle.",
        "paths": [
          2
        ]
      }
    ],
    "step": {
      "title": "Dopo il rinnovo del titolo familiare",
      "detail": "Alla consegna confronta i dati sul titolo con il passaporto. Verifica presso l’ASL la scadenza dell’iscrizione sanitaria tua e dei figli. Se il nuovo documento non è ancora pronto, chiedi come presentare la ricevuta di rinnovo e il titolo precedente per mantenere l’assistenza."
    }
  },
  {
    "slug": "ricongiungimento-familiare",
    "base": "c5549703605b2be25a356fd9ad78eb13",
    "docs": [
      {
        "title": "Se il rapporto di lavoro è recente o domestico",
        "detail": "Per il lavoro dipendente chiedi la dichiarazione aggiornata del datore, sul modello S3 se previsto. Se lavori da meno di un anno verifica se deve riportare il reddito presunto. Per colf e assistenti familiari prepara la denuncia INPS e le prove dei versamenti richieste.",
        "paths": [
          1,
          2
        ]
      },
      {
        "title": "Se il familiare è un figlio minorenne",
        "detail": "Verifica il consenso dell’altro genitore, se esistente, e chiedi al consolato in quale forma presentarlo. Se esiste un provvedimento su affidamento o responsabilità genitoriale, fallo esaminare prima di procurarti traduzioni.",
        "paths": [
          1
        ]
      }
    ],
    "step": {
      "title": "Fascicolo per il nulla osta e documenti per il visto",
      "detail": "Per il lavoro autonomo verifica se occorrono ricevuta telematica dell’ultima dichiarazione e situazione contabile aggiornata. Conserva separatamente gli originali degli atti di parentela che il familiare dovrà presentare al consolato. Prima di usare un modulo di un’altra provincia verifica modello, data e allegati nella tua Prefettura.",
      "source": {
        "label": "Prefettura di Terni · Esempi di documentazione del reddito",
        "href": "https://prefettura.interno.gov.it/sites/default/files/88/2026-04/elenco-documenti-ricongiungimento-familiare.pdf#page=2"
      }
    }
  },
  {
    "slug": "controllare-permesso-di-soggiorno",
    "base": "f4498dcedc073a24270b520f5415df3c",
    "docs": [
      {
        "title": "Verifica dei recapiti per il ritiro",
        "detail": "Annota sede, data dell’ultimo controllo e recapito telefonico comunicato. Se il numero è cambiato, chiedi come aggiornarlo. Porta il riferimento dell’appuntamento se la sede prevede una prenotazione.",
        "paths": [
          1,
          2
        ]
      }
    ],
    "step": {
      "title": "Ritiro con minori o appuntamento saltato",
      "detail": "Lo stato di disponibilità non indica da solo quando presentarsi. Verifica l’avviso della Questura competente, anche se non ricevi l’SMS. Alcune sedi richiedono la presenza dei minori interessati e una nuova prenotazione se perdi l’appuntamento. Chiedi conferma prima di recarti allo sportello.",
      "source": {
        "label": "Questura · Esempio locale di convocazione e consegna",
        "href": "https://questure.poliziadistato.it/statics/88/3.-ita-ritiro-di-permessi-di-soggiorno-elettronici-pronti-per-la-consegna.pdf?lang=it#page=1"
      }
    }
  },
  {
    "slug": "cittadinanza-italiana-per-residenza",
    "base": "6bc220891bdf8a2b853c5ef98d8652c6",
    "docs": [
      {
        "title": "Residenze in Italia e soggiorni all’estero",
        "detail": "Ordina Comuni, indirizzi e date di iscrizione e cancellazione. Per ciascun Paese estero annota durata del soggiorno ed età all’epoca. Se ci sono intervalli tra due iscrizioni recupera gli atti utili a ricostruirli."
      },
      {
        "title": "Prova linguistica o motivo di esonero",
        "detail": "Se usi un titolo di studio verifica l’istituto che lo ha rilasciato. Se usi una certificazione controlla livello almeno B1 ed ente riconosciuto. Se ritieni di essere esente prepara la prova specifica, senza presumere che qualunque permesso basti.",
        "paths": [
          0
        ]
      }
    ],
    "step": {
      "title": "Se sei nato in Italia o sei arrivato prima dei 14 anni",
      "detail": "Prima di richiedere il certificato penale estero verifica la dichiarazione prevista nel portale per chi è nato in Italia o è entrato prima dei 14 anni e dopo quell’età non ha risieduto per più di sei mesi nel Paese d’origine o in un Paese terzo. Se hai avuto più soggiorni o date incerte fai controllare la cronologia in Prefettura.",
      "source": {
        "label": "Prefettura di Firenze · Certificati penali e requisito linguistico",
        "href": "https://prefettura.interno.gov.it/it/prefetture/firenze/faq-cittadinanza"
      }
    }
  }
]
$changes$::jsonb;
  patch jsonb;
  entry record;
  body jsonb;
  doc jsonb;
  branch integer;
  choice integer;
  outcome integer;
  route text[];
  step record;
BEGIN
  IF jsonb_array_length(changes)<>26 OR
     (SELECT count(DISTINCT value->>'slug') FROM jsonb_array_elements(changes))<>26 THEN
    RAISE EXCEPTION 'Expected 26 different guides';
  END IF;
  FOR patch IN SELECT value FROM jsonb_array_elements(changes) ORDER BY value->>'slug' LOOP
    SELECT e.slug,e.revision,e.live,e.draft,p.content INTO STRICT entry
      FROM "EditorialEntry" e JOIN "EditorialPublication" p
      ON (p.module,p.slug,p.revision)=(e.module,e.slug,e.live)
      WHERE e.module='guide' AND e.slug=patch->>'slug' FOR UPDATE OF e;
    IF entry.live<>1 OR entry.revision<>1 OR entry.draft IS NOT NULL
       OR md5(entry.content::text) IS DISTINCT FROM patch->>'base' THEN
      RAISE EXCEPTION 'Review changed guide before import: %',entry.slug;
    END IF;
    body:=entry.content;
    IF patch ? 'edit' THEN
      body:=jsonb_set(body,ARRAY['guide','documents',patch#>>'{edit,index}','detail'],patch#>'{edit,detail}',false);
    END IF;
    IF patch ? 'alternative' THEN
      body:=jsonb_set(body,'{guide,alternative}',patch->'alternative',false);
    END IF;
    FOR step IN SELECT * FROM jsonb_each(patch->'steps') LOOP
      body:=jsonb_set(body,ARRAY['guide','steps',step.key,'detail'],step.value,false);
    END LOOP;
    FOR step IN SELECT * FROM jsonb_each(patch->'checks') LOOP
      body:=jsonb_set(body,ARRAY['checks',step.key,'detail'],step.value,false);
    END LOOP;
    IF patch ? 'next' THEN
      body:=jsonb_set(body,'{path,options,1,options,1,next}',patch->'next',false);
    END IF;
    body:=jsonb_set(body,'{guide,steps}',(body#>'{guide,steps}')||jsonb_build_array(patch->'step'));
    FOR doc IN SELECT value FROM jsonb_array_elements(patch->'docs') LOOP
      body:=jsonb_set(body,'{guide,documents}',(body#>'{guide,documents}')||jsonb_build_array(doc-'paths'));
      IF NOT doc ? 'paths' THEN CONTINUE; END IF;
      outcome:=0;
      FOR branch IN 0..1 LOOP
        FOR choice IN 0..coalesce(jsonb_array_length(body#>ARRAY['path','options',branch::text,'options']),1)-1 LOOP
          route:=ARRAY['path','options',branch::text];
          IF (body#>route) ? 'options' THEN route:=route||ARRAY['options',choice::text]; END IF;
          route:=route||ARRAY['preparation','other'];
          IF NOT (doc->'paths') @> jsonb_build_array(outcome) THEN
            body:=jsonb_set(body,route,coalesce(body#>route,'[]'::jsonb)||jsonb_build_array(doc->'title'));
          END IF;
          outcome:=outcome+1;
        END LOOP;
      END LOOP;
      IF outcome<>3 THEN RAISE EXCEPTION 'Unexpected path for %',entry.slug; END IF;
    END LOOP;
    -- The human reviewer sets reviewedOn on approval.
    UPDATE "EditorialEntry" SET draft=body,revision=entry.revision+1,"updatedAt"=now()
      WHERE module='guide' AND slug=entry.slug;
    INSERT INTO "EditorialAudit"(module,slug,revision,action,actor)
      VALUES('guide',entry.slug,entry.revision+1,'save','editorial-audit-36');
  END LOOP;
END;
$audit$;
COMMIT;
