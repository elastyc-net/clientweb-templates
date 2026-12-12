# Elastyc: jedna tema celog sajta

Status 12.12.2026: **pripremljeno i provereno lokalno; nije primenjeno u Elastyc CMS/runtime**.
Postojeći privatni KB Candidate i javni Production ostali su nepromenjeni u ovom zadatku.

## Dogovoreno ponašanje

- Standardni dropdown u zajedničkom headeru, sa izborom Po uređaju / Svetla / Tamna; EN: System / Light / Dark.
- Bez ručnog izbora tema prati `prefers-color-scheme`; ručni izbor pamti standardni `wf-theme:elastycnet`. Povratak na System uklanja ručni izbor. Vlasnik izbora i čuvanja je postojeći `ThemeRuntime`, bez drugog theme controllera.
- Mobilni prikaz premešta isti control u postojeći mobilni meni. Nema duplih kontrola ili promene prijave/naloga.
- Baza znanja samo posmatra `data-wf-theme` i preuzima zajedničku temu; njen zaseban switch se ne generiše. Postojeći zum i Web/Mobilni režim ostaju.
- SR i EN layout dobijaju isti standardni tok. Boje i Light/Dark logo su eksplicitno definisani u `theme.json`. Dark KB tipografija je očuvana.

## Izvori i priprema

- `theme.json`: kompletna native themeVersion 2 definicija sa darkMode i header/footer površinama.
- `site-theme.css`, `site-theme.js`: Elastyc raspored kontrole, postojeći header/logo i paleta prilagođenih površina. Ne čuvaju izbor teme.
- `knowledge-bridge.js`: KB potrošač native teme, bez KB kontrola, storage-a ili zasebnog URL izbora.
- `prepare.mjs`: iz svežeg CMS snapshot-a priprema tri definicije — site-config/site, layout/main-layout i layout/elastyc-main-en. Menja samo theme, dodaje native control u header i pripadajuće assets; čuva ostale podatke. Ne upisuje CMS.

```sh
node src/sites/elastycnet/site-theme/prepare.mjs fresh-cms-snapshot.json new-output-directory
```

Ulaz mora imati native `items` sa itemType/itemKey/definition/draftRevision. Prihvata i read-only eksport sa `elastycnet.items`. Izlaz ima tri definicije i operations.json sa očekivanim revizijama. Trenutna priprema je na site 23, main-layout 14, elastyc-main-en 2; pre primene ponovo čitati aktuelni snapshot. Generisane definicije nisu autoritativni preimage i ne smeju prepisati kasnije izmene.

Posle migracije ova priprema ide poslednja, posle ostalih header/KB source priprema: ona zamenjuje legacy KB theme selector bridge-om i prenosi CSS na native `data-wf-theme`, uz uklanjanje starog nezavisnog sistemskog fallback-a. Ne primenjivati legacy knowledge-theme/prepare direktno preko aktivirane globalne teme.

## Konkretna prepreka primene

Megapod koristi odobreni paket `wf-code-465-12d592df0ed4`, commit `12d592df0ed4ee246accd83cc22c4815a44b7f36`, SHA-256 `214586a6c01675154a8d1c5ff57563872b4c1e66902baa64b7fb925aa725d951`.
Elastyc ima stariji native ThemeCssCompiler/ThemeDefinitionValidator bez darkMode/ThemeRuntime, nema managed installed.json i nije registrovan u postojećem targets.json.

Read-only `code-install.php --operation=plan` za taj tačan odobreni paket i W:/wwwroot/ElastycNet stao je sa:

> Legacy Webfront must be adopted from a matching verified package in a quiescent maintenance window.

Poređenje poznatih 1.561 putanja iz proverene Megapod package potvrde sa Elastycom: 1.084 iste, 66 izmenjenih, 411 nedostajućih. To nije inventar nepoznatih dodatnih fajlova; njih mora obuhvatiti pun preflight pre adoption-a. Detalji su u upgrade-review.json.

Potreban je administratorski pregled i standardno registrovanje/preuzimanje postojeće Elastyc instalacije, sa potvrđenim terminom održavanja, punim preimage/ACL backupom i pregledom razlika. Ne kopirati ručno theme/runtime fajlove niti uređivati installed.json/targets.json kao prečicu. Poštovati postojeći operatorski tok iz instance-template/webfront/Deployment/README.md i common/.cursor/rules/server-code-delivery.mdc. Posebno proveriti da centralni Elastyc/IIS i njegove aplikacije mogu biti registrovani bez širenja pristupa drugim aplikacijama. Nijedna ACL, auth ili registraciona promena nije urađena ovim taskom.

Tek posle zdravog standardnog engine-a: svež snapshot → ova priprema → native validator → CMS Save Draft sa aktuelnim očekivanim revizijama → Candidate → stvarna SR/EN, desktop/mobile i system/manual provera. Public Publish je odvojena eksplicitna radnja.

## Šta je provereno

Native validator iz odobrenog operator paketa prihvatio je sve tri pripremljene definicije, bez CMS upisa. Provereno očuvanje svih nepovezanih podešavanja/assets i jednog native selecta u svakom layoutu.
Lokalni pregled je generisan pravim `ThemeCssCompiler`, `KnowledgeReadingLayout` i `ThemeRuntime` iz tog privatnog odobrenog paketa, sa jasno označenim probnim sadržajem. To nije proof da je novi engine instaliran na Elastycu.
U browseru: početni System, Light/Dark i KB sinhronizacija, ručni izbor nakon reload-a/navigacije, povratak na System, jedan globalni select i nula KB switcheva; 390×844 sa premeštenom kontrolom, bez overflow-a i console grešaka. Promena same sistemske preference uređaja tokom rada nije testirana; koristi se neizmenjeni standardni handler. Potpuna vizuelna provera svih živih Elastyc stranica ostaje posle odobrene migracije.

Lokalni pregled: http://127.0.0.1:8766/site-theme-preview.html.
