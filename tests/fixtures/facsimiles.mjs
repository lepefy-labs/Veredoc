// Phase 5/6 synthetic originals. The extra rows record the printed cells for
// deterministic validation tests only. No OCR or model calls are made here.
import pdf from 'pdf-lib';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { join } from 'node:path';
const {PDFDocument, StandardFonts, rgb} = pdf;
for (const [file,family] of [['Regular','Standard'],['Bold','Heavy']]) {
  const font = join(process.cwd(),'node_modules','pdfjs-dist','standard_fonts','LiberationSans-'+file+'.ttf');
  if (!GlobalFonts.registerFromPath(font,family)) throw Error('Font non disponibile');
}
function color(c) { return rgb(...c.match(/../g).map(a=>parseInt(a,16)/255)); }
const ink='14263d', grey='405366', line='dce3e7', paper='ffffff';
export async function make(id,index) {
  const printed = [];
  const doc = await PDFDocument.create({updateMetadata:false});
  const page = doc.addPage([595,842]);
  const face = await Promise.all([StandardFonts.Helvetica,StandardFonts.HelveticaBold].map(f=>doc.embedFont(f)));
  const sheet = createCanvas(1190,1684);
  const g = sheet.getContext('2d');
  g.scale(2,2);
  const hue=['075267','82381e','243d72','255844'][index];
  function box(x,y,w,h,fill) {
    page.drawRectangle({x,y:842-y-h,width:w,height:h,color:color(fill)});
    g.fillStyle='#'+fill; g.fillRect(x,y,w,h);
  }
  function txt(s,x,y,size=10,bold=false,c=ink,right=false) {
    if (!s) return;
    const font = face[Number(bold)];
    const width=font.widthOfTextAtSize(s,size);
    const left=right?x-width:x;
    if(left<0||left+width>595) throw Error('Testo fuori pagina');
    page.drawText(s,{x:left,y:842-y,size,font,color:color(c)});
    g.font=size+'px '+(bold?'Heavy':'Standard');
    g.fillStyle='#'+c; g.textAlign=right?'right':'left'; g.fillText(s,x,y);
  }
  function pair(label,amount,y,bold=false) {
    printed.push([label, amount]);
    txt(label,44,y,10.6,bold); txt(amount,551,y,11.3,bold,ink,true);box(40,y+8,515,.7,line);
  }
  function block(y,title) {box(36,y,523,25,hue);txt(title,44,y+17,10,true,paper)}
  box(0,0,595,842,paper);box(0,0,595,8,hue);
  txt('FACSIMILE   /   DATI FITTIZI',558,38,9,true,hue,true);
  box(36,780,523,1,line);
  txt('Documento di prova Veredoc   /   Senza valore fiscale o contabile',36,799,9,false,grey);
  txt('Pagina 1 di 1',558,799,9,true,hue,true);
  if(index<2) {
    const light=id==='luce';
    txt(light?'Lumenprova Energia':'Gas Esempio Italia',36,53,22,true,hue);
    txt(light?'Fornitura di energia elettrica   /   Mercato libero':'Fornitura di gas naturale   /   Mercato libero',36,77,11,true);
    txt(light?'Bolletta n. SIM-0041 del 04/04/2026':'Fattura n. SIM-0028 del 06/02/2026',36,97,10,false,grey);
    box(36,118,523,115,'eef3f6');
    txt(light?'Periodo di fatturazione':'Periodo di competenza',49,142,10,true,hue);
    txt(light?'01/02/2026 - 31/03/2026':'Gennaio 2026',49,166,15,true);
    txt(light?'59 giorni   /   Potenza impegnata 3 kW':'31 giorni   /   Uso domestico',49,190,10);
    txt(light?'Offerta Luce Primavera':'Offerta Calore Casa',49,214,10);
    txt(light?'TOTALE DA PAGARE':'IMPORTO DA PAGARE',539,144,10,true,hue,true);
    txt(light?'106,27 €':'110,90 €',539,180,25,true,hue,true);
    txt(light?'Scadenza 21/04/2026':'Addebito diretto in conto',539,210,11,true,ink,true);
    block(252,light?'Riepilogo consumi':'Letture e consumi');
    pair('Consumo fatturato nel periodo',light?'273 kWh':'124,50 Smc',301,true);
    pair('Consumi negli ultimi 12 mesi',light?'1.956 kWh':'968,40 Smc',327);
    block(354,light?'Dettaglio della spesa in euro':'Dettaglio gas naturale in euro');
    const rows = light ? [
      ['Vendita energia    273 kWh x 0,153600 €/kWh','41,93'],
      ['Quota fissa materia energia    2 mesi x 8,00 €','16,00'],
      ['Trasporto e gestione contatore','19,84'],['Oneri di sistema','7,24'],
      ['Accise','3,42'],['IVA','8,84'],['Totale fornitura','97,27'],
      ['Canone TV per uso privato','9,00'],['Totale da pagare','106,27']
    ] : [
      ['Materia gas    124,50 Smc x 0,427800 €/Smc','53,26'],
      ['Quota fissa di vendita del gas','11,50'],['Trasporto e misura','21,80'],
      ['Oneri generali di sistema','3,70'],['Ricalcolo periodo precedente','-7,50'],
      ['Accise e addizionale','18,06'],['IVA','10,08'],['Totale fattura','110,90']
    ];
    rows.forEach(([a,b],i)=>pair(a,b+' €',402+i*31,i===rows.length-1));
    block(680,'Situazione dei pagamenti');
    pair('Ultima bolletta già saldata',light?'86,50 €':'119,30 €',729);
    txt('Nessuna somma da versare per i periodi precedenti.',44,758,9,false,grey);
  } else {
    const a=id==='ordinario';
    txt(a?'CEDOLINO PAGA':'PROSPETTO RETRIBUZIONE',36,54,19,true,hue);
    txt('Datore di lavoro',36,86,9,true,grey);
    txt(a?'Officine Esempio Srl':'Studio Prova Verde',36,106,14,true);
    txt('Mese di competenza',553,86,9,true,grey,true);
    txt(a?'Marzo 2026':'04/2026',553,106,14,true,ink,true);
    box(36,125,523,58,'edf2f7');
    txt('Dipendente   /   Lavoratore di prova',46,147,10,true);
    txt(a?'Impiegato  /  Tempo pieno':'Impiegato  /  Part time 50%',46,169,10);
    txt(a?'Ore ordinarie  168,00':'Ore ordinarie  84,00',548,147,10,true,ink,true);
    txt(a?'Pagamento  07/04/2026':'Pagamento  08/05/2026',548,169,10,false,ink,true);
    const earn=a?423:549, held=a?549:423;
    block(201,'Cod.      Descrizione della voce');
    txt('Competenze',earn,218,10,true,paper,true);txt('Trattenute',held,218,10,true,paper,true);
    const rows=a?[
      ['001','Paga base','2.200,00',''],['042','Straordinario  8,00 ore','142,80',''],
      ['510','Contributi INPS dipendente','','215,30'],['620','IRPEF netta del mese','','311,90'],
      ['633','Addizionale regionale','','29,54'],['634','Addizionale comunale','','13,01']
    ]:[
      ['001','Retribuzione ordinaria','1.085,40',''],['137','Rimborso spese esente','135,50',''],
      ['700','INPS a carico dipendente','','99,75'],['710','IRPEF netta dopo detrazioni','','0,00'],
      ['820','Quota mensa','','29,44']
    ];
    rows.forEach(([code,s,v,w],i)=>{
      printed.push([s, v || w]);
      const y=250+i*30;txt(code,44,y,10,false,grey);txt(s,85,y,10.5);
      txt(v,earn,y,11,false,ink,true);txt(w,held,y,11,false,ink,true);box(38,y+9,518,.6,line);
    });
    box(36,424,523,34,'edf2f7');txt('Totali del mese',44,446,11,true);
    txt(a?'2.342,80':'1.220,90',earn,446,12,true,ink,true);txt(a?'569,75':'129,19',held,446,12,true,ink,true);
    pair('Retribuzione lorda del mese',a?'2.342,80 €':'1.085,40 €',488,true);
    pair('Imponibile fiscale',a?'2.127,50 €':'985,65 €',516);
    pair('IRPEF lorda',a?'489,33 €':'226,70 €',544);
    pair('Detrazioni applicate',a?'177,43 €':'226,70 €',572);
    box(36,598,523,55,hue);
    txt('NETTO IN BUSTA',48,632,12,true,paper);
    txt(a?'1.773,05 €':'1.091,71 €',546,635,23,true,paper,true);
    block(676,'Progressivi da gennaio');
    pair('Imponibile fiscale progressivo',a?'6.010,25 €':'3.917,88 €',725);
    pair('IRPEF trattenuta da inizio anno',a?'912,45 €':'23,47 €',754);
  }
  return {printed, pdf:Buffer.from(await doc.save()), photo:photo(sheet,index)};
}

function photo(sheet,index) {
  const scale=index%2===0?1:0.76;
  const w=Math.round(1450*scale), h=Math.round(1930*scale);
  const scene=createCanvas(w,h), c=scene.getContext('2d');
  c.scale(scale,scale);
  c.fillStyle='#66584c'; c.fillRect(0,0,1450,1930);
  c.translate(725,965);
  c.rotate([0.048,-0.072,0.038,-0.081][index]);
  c.shadowColor='rgba(15,9,3,0.68)'; c.shadowBlur=23; c.shadowOffsetX=16;c.shadowOffsetY=24;
  c.fillStyle='white';c.fillRect(-594,-842,1188,1684);
  c.shadowColor='transparent';
  c.drawImage(sheet,-595,-842);
  c.resetTransform();
  const im=c.getImageData(0,0,w,h), src=im.data, out=c.createImageData(w,h);
  let seed=771+index;
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-0.5}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w-.5,v=y/h-.5;
    const px=x-u*w*v*.067, left=Math.floor(px), f=px-left;
    const start=(y*w+Math.min(w-2,Math.max(0,left)))*4;
    const dst=(y*w+x)*4;
    const light=0.93-0.15*u-0.1*v-0.17*(u*u+v*v);
    const grain=noise()*(index%2?14:7);
    for(let k=0;k<3;k++)out.data[dst+k]=(src[start+k]*(1-f)+src[start+4+k]*f)*light*(1.025-k*.024)+grain;
    out.data[dst+3]=255;
  }
  c.putImageData(out,0,0);
  return scene.toBuffer('image/jpeg',index%2?66:80);
}
