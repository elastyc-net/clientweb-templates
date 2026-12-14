# Elastyc KB — tema, Web/Mobilni i pregled originala

Dogovor12.12.2026: jedan sadržaj baze znanja sa dve teme prikaza. Izbor se
primenjuje na čitaoca i njegova zaglavlja; svetla tema koristi postojeće boje
sajta, tamna Elastyc navy/mint izgled. Kontrole imaju SR/EN nazive, vidljiv
fokus i aktivno stanje. Drugi sadržaji sajta nemaju ove lokalne izmene.

`knowledge-theme.css` i `knowledge-theme.js` su assets postojećeg `main-layout`.
Skripta radi samo kada postoji `.wf-kb-reading`. Nema izmene engine-a, router-a,
prijave, sandboxa, transporta, library paketa ili kanala javne objave.

Izbor se čuva u browser storage-u kada je dozvoljen. Zaštićeni Candidate namerno
ima opaque sandbox i odbija storage/history, pa isti izbor prenosi kao klijentski
`kb_theme=light|dark` u već postojećem URL-u i KB navigacionim linkovima. Ako
History nije dozvoljen, promena teme ponovo otvara istu stranicu sa istim release-om
i tim parametrom. Parametar ne menja serverske dozvole ili sadržaj. Početni izbor,
kada nema URL-a ili sačuvane vrednosti, prati sistemsku temu.

## Slike

`image-pairs.json` sadrži izričite Light/Dark Media Library URL parove. Slika
ostaje obična Markdown slika, sa semantičkim alt tekstom. Čitalac menja `src`
samo za poznat par; ne nagađa po imenu, ne invertuje sliku i ne menja njene
stvarne piksele. U native editoru bez ove site skripte prikazuje se sačuvani
osnovni original. Bez JavaScript-a osnovni screenshot ostaje dostupan.

Prvi parovi NR-ENTRY-01-W/M su ista narudžbina26S01000554, dokument2601000000011,
Acme demo, ID00017/22KOM, Ceka prenos nakon ranijeg kreiranja naloga. W je1280×720,
M390×844 responsive mobilni web, SR UI. Nema novih poslovnih upisa radi ovog
snimanja. M pokazuje olovku koja otvara Atribute. To nije proba fizičke aplikacije.
Izvor i novi prikazi su dodati u roditeljski SR/EN članak Narudžbina kupca.

Raniji NR-ALLOC-02-W/M su **drugi korak**, nacrt raspodele22/20/2. Zadržani su kao
stvarni tamni dokaz; nemaju matching Light original. Ne uparivati ih sa novim
stanjem niti prepravljati piksele da bi izgledali kao svetla aplikacija. Njihovo
ponovno snimanje ostaje evidentiran artefakt zadatak.

## Priprema i čuvanje

Prvo pročitati aktuelni CMS `main-layout` i njegovu reviziju. Zatim:

```sh
node src/sites/elastycnet/knowledge-theme/prepare.mjs current-layout.json new-layout.json
```

Alat čuva sve postojeće podatke/assets i menja samo dva imenovana assets-a.
Proveriti native `WorkspaceDefinitionValidator`, sačuvati `layout/main-layout`
postojećim CMS Save Draft CLI-jem uz aktuelnu očekivanu reviziju, pa native CMS
**Pripremi Candidate** ili postojeći `webfront/bin/build-candidate-db.php`
CLI sa runtime putanjama iz postojeće konfiguracije. Stari immutable Candidate se ne menja. Ne koristiti legacy
webtemplate apply/import, instalaciju engine-a ili ručno kopiranje tenant PHP-a.
Dalje izmene header-footer izvora moraju očuvati ova dva dodatna layout assets-a.

Posle novog snimka dopuniti par i manifest porekla, ponovo pripremiti samo ova
dva assets-a uz svež layout preimage i proveriti oba jezika, teme, W/M, reload,
prelaz na drugi članak i učitavanje slika. Lokalni izvori i Git/IIS sync nisu
CMS Save, Candidate Build ili public Publish; ti ishodi se beleže zasebno.

Aktuelni rezultati su u `delivery.json` i u common kanonskom KB manifestu
`docs/plans/kb-nabavka-pilot.json` → `extendedReview.readerAppearance`.


## Primenjeni prikaz slika i navigacije — 12.12.2026.

Dogovoreni lokalni predlog sada je deo sačuvanog CMS `main-layout` (revizija 13)
i novog privatnog Candidate-a, navedenog u `delivery.json`. Public Publish nije
pokrenut. Obični Markdown sadržaj i poslovni podaci nisu menjani ovim taskom.

- `knowledge-media.js` je zajednička site komponenta za sve KB čitaoce. Čita
  `media-groups.json`, spaja samo izričito potvrđene susedne W/M slike istog
  scenarija i čuva postojeće alt opise. Ne povezuje slike po sličnom nazivu.
- Izbor Web/Mobilni važi za sve komponente u članku. `elastyc.kb.media.v1`
  pamti ga u dozvoljenom browser storage-u; postojeći URL `kb_device` prenosi ga
  kada Candidate sandbox odbije storage/history. U tom slučaju izbor može
  ponovo otvoriti istu Candidate stranicu. KB linkovi, pretraga i jezički prelaz
  čuvaju režim. Ovo nije serverska prijavljena korisnička postavka.
- Jedan kompaktan pregled, bez hover efekta, okvira ili senke. Stalna SVG lupica
  i klik na sliku otvaraju original preko celog browser ekrana. Dijalog nudi
  uklapanje, 100%, +/− do 300%, pomeranje mišem/jednim prstom, pinch oko sredine
  dva prsta i wheel/trackpad zum. Esc zatvara i vraća fokus.
- Horizontalni swipe u članku bira Web/Mobilni za sve kadrove, vertikalno
  skrolovanje ostaje browser-u. Dva prsta u članku ne biraju drugi kadar.
- `knowledge-media.css` uklanja spoljašnji okvir i linije stabla, koristi 14 px
  uvlačenja po nivou, lakši font članaka i aktivno stanje bez leve trake. Sačuvani
  su native otvaranje grana i mobilna pretraga. Dodirne kontrole su najmanje 44 px.
- NR-ENTRY-01 ima stvarne Light/Dark i W/M originale i postojeće WebP preglede.
  NR-ALLOC-02 je odvojen nacrt 22/20/2, samo Dark: u svetloj temi dobija jasan
  opis da svetli snimak nedostaje. Ne koristi se drugi poslovni trenutak kao par.
- Nepovezane Markdown slike dobijaju isti pregled originala bez izmišljene
  W/M ili tematske varijante. Bez JavaScript-a izvorni Markdown ostaje dostupan.

`prepare.mjs` proverava manifest i spaja theme/media izvore u postojeća dva
imenovana layout assets-a; ostali layout podaci i assets ostaju isti.
Za nove kadrove agent dodaje proverene Media Library URL-ove, realne dimenzije
originala i odgovarajući optimizovani preview u `media-groups.json`, čuva isti
scenario/predmet i alt opis, pa koristi isti prepare → CMS Save Draft → Candidate
tok. Izostalu temu ostaviti izostavljenom i evidentirati zadatak za snimanje.

Provereno na stvarnim NR SR/EN stranicama: oba para, izbor teme i W/M, original,
100/125%, Escape/fokus, reload, NR → NO → NR, prenos jezika, 1280×800 i 390×844,
bez vodoravnog prelivanja ili zabeleženih console grešaka. Osam provera stvarnih
gesture handlera prošlo je u Node VM sa minimalnim pointer/DOM stubovima.
Fizički iOS/Android dodirni test nije obavljen; responsive test i VM nisu taj dokaz.

**Granica optimizacije:** komponenta koristi odgovarajući optimizovani preview,
a original otvara na klik. Međutim native PHP i dalje prvo emituje obične
Markdown `<img src>` elemente, koje browser može početi da preuzima pre ove
site skripte. Zato ova isporuka ne garantuje samo jedan inicijalni image request.
Odvojeni originali se više ne preuzimaju samo zato što se promenila tema nakon
što ih je komponenta zamenila. Potpuna kontrola početnih zahteva traži poseban
pregled i odobrenu izmenu native media markup ugovora u vlasničkom renderer-u;
ovde nisu menjani engine, transport, sandbox niti deploy mehanizam.


### Čitljivost tamne teme — 12.12.2026.

Revizija 14 pojačava razliku običnog i boldovanog teksta samo u tamnoj temi:
članak koristi #ced8e2 / 400, semantički strong/b #fff / 800; meni ima mirnije
obične stavke #b5c6d2 / 400, grupe #edf3f8 / 700, koren #fff / 750 i aktivni
članak u postojećem akcentu / 700. Naslovi su beli. Svetla tema nema ove override-e
(provereno: običan tekst 400, strong 700, oba #172033). Native grane, uvlačenje,
media skripta i ostali layout assets nisu menjani. Provereno u stvarnom Candidate-u
kroz computed stilove, screenshot, prelaz Light/Dark i praznu console evidenciju.

## Pojedinačni kadrovi u izabranoj temi, 14.12.2026.

Na elastyc.net merodavan je [zajednički izbor teme sajta](../site-theme/README.md).
Za objavu koristi njegovu pripremu sa knowledge-bridge.js. Ne primenjuj
stari samostalni izgled preko zajedničkog birača. Čitač dobija aktivnu temu
iz data-wf-theme i pri promeni osvežava i pregled i otvoreni original.

Za jedan kadar u dve teme u media-groups.json registruj samo web.light i
web.dark, sa različitim proverenim originalima istog kadra. U Markdown unesi
jedan original. Oba URL-a direktno identifikuju isti par. Izostavi mobile kada
ne postoji drugi uređaj. Na uskom prikazu ostaje isti prilagodljivi kadar.
Postojeći susedni Web/Mobilni parovi i neregistrovane slike zadržavaju svoj tok.

U izdanju r-20261214102122-b10ce9dc-ab3784727ac7 oba jezička izgleda koriste
istu skriptu (main-layout 25, elastyc-main-en 13). Za MCP je provereno devet
parova, uključujući dve jezičke šeme za Codex. Fiksni prozor sa statusom ima
zaseban link. Evidencija je u common/docs/plans/kb-ai-mcp-20261214.json.

Za kadrove MCP oznaka za uvećanje zauzima svoj red ispod slike. Razmak je
8 px u obe teme, uključujući široke ekrane na kojima najširi snimak može
zauzeti celu kolonu. Slika i oznaka ostaju jedno dugme. Ostale KB grupe
zadržavaju svoj postojeći prikaz.


## Podrazumevani linkovi i lista potkategorija — 14.12.2026.

Linkovi u KB članku nemaju podvlačenje, uključujući hover i fokus. Postojeći
akcenat teme, blago istaknut hover i native focus outline ostaju vidljivi;
linkovi neposredno u pasusima imaju težinu600, a putanja i postojeća hijerarhija kategorija
zadržavaju svoje stilove. Pravilo je u knowledge-theme.css, jednom za sve članke.

Razmak pripada glavnoj `.wf-kb-reading__category-list`, ne bočnom stablu.
Padding stavke na desktopu/tabletu menja se sa .8rem na .6rem po vertikalnoj ivici
(12.8→9.6px pri root fontu16px). Razmak iznad liste je1.4→1rem, a na mobilnom
.75rem. Do620px stavka nema dodatni vertikalni padding: sam link zauzima ceo red,
ima najmanje44px visine i .25rem unutrašnjeg padding-a, pa ostaje upotrebljiva
dodirna površina. Opis, kada postoji, ima .5rem razmaka ispod sebe. Dugački naslovi
slobodno rastu u više redova. Stablo, uvlačenje i njegovih44px na mobilnom nisu menjani.

Primeniti kroz postojeći site-theme/prepare.mjs nad svežim CMS snapshot-om;
očekivana izmena je samo `elastyc-kb-appearance.css` u main-layout/elastyc-main-en.
Izbor teme i ostali assets moraju ostati isti. Status primene i granica vizuelne
provere beleže se u delivery.json → readingDefaults.
