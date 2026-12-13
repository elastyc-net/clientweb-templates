# Elastyc: jedna tema celog sajta

Status 13.12.2026: **globalna tema i baza znanja su objavljene, a Dark paleta je dodatno usaglašena na svim dostupnim tipovima stranica, uključujući custom SVG i otvorenu navigaciju.** Izbor se pamti posle reload-a i prelaska na druge stranice.

[Popravljena javna Prodaja](https://elastyc.net/resenja/prodaja). Pravila za naredne komponente: [theme-contract.md](theme-contract.md).

[Otvori objavljenu bazu znanja](https://elastyc.net/baza-znanja). [Primer članka sa slikama](https://elastyc.net/baza-znanja/prodaja/narudzbina-kupca). Postojeći zahtev za prijavu na KB ostaje.

## Ponašanje

- Jedan standardni dropdown u zaglavlju: Po uređaju / Svetla / Tamna; EN: System / Light / Dark. Podrazumevani izbor prati `prefers-color-scheme`.
- Postojeći native ThemeRuntime upravlja izborom i standardnim `wf-theme:elastycnet` čuvanjem kada browser storage postoji. Povratak na System uklanja ručni izbor. Nema drugog theme controllera.
- Mobilni meni koristi istu kontrolu, bez dupliranja. CTA kontrast koristi native `on-primary` boju. Zaglavlje ostaje u jednom redu pored ugrađenog jezičkog stila.
- Baza znanja preuzima `data-wf-theme`; njen zaseban switch je uklonjen. Light/Dark screenshot parovi, Web/Mobilni izbor, fullscreen i zum ostaju.
- U privatnom sandbox Candidate pregledu ručni izbor teme važi do učitavanja sledeće stranice/reload-a, jer trajni storage nije dostupan. To nije dokaz trajnog pamćenja na javnom sajtu. Web/Mobilni režim u preview linkovima prenosi se kroz `kb_device` i provereno ostaje na drugom članku. Sandbox se ne uklanja.

## Izvori i sledeća primena

`theme.json` definiše native themeVersion 2, darkMode i površine. `site-theme.css` i `site-theme.js` podešavaju Elastyc zaglavlje i raspored iste kontrole. `knowledge-bridge.js` samo prati native temu. `component-theme.mjs` priprema Dark pravila za postojeće fiksne boje komponenti i shared header-a, sa native tokenima za površine, tekst, akcije, error/success i SVG. `component-theme.css` čuva kontrast native akcija i labela. Light CSS ostaje isti; inline SVG ima originalni Light paint kao fallback.

```
node src/sites/elastycnet/site-theme/prepare.mjs fresh-cms-snapshot.json new-output-directory
```

Priprema čita native `items` i čuva nepovezana polja; generiše site-config/site, layout/main-layout i layout/elastyc-main-en sa očekivanim revizijama. Nema automatski CMS upis. Uvek prvo čitati svež snapshot; ne koristiti stare generisane definicije kao preimage.

Priprema ide poslednja posle header/KB source priprema: legacy KB appearance zamenjuje bridge-om, prenosi CSS na `data-wf-theme` i uklanja nezavisni sistemski fallback. Legacy knowledge-theme/prepare ne primenjivati preko ove globalne teme.

Dalji tok: native validator → Save Draft sa aktuelnim očekivanim revizijama → Build Candidate → stvarna SR/EN i desktop/mobile provera. Javna objava je posebna eksplicitna radnja.

## Isporuka i provere

- Instaliran i zdrav engine `wf-code-474-c5049def7504`, svih 1599 hash-eva odgovara, bez journal/maintenance markera. Koristi se standardni native installer sa preimage/ACL backupom, health proverom i recovery-jem; receipt nije ručno napravljen.
- Administrator kit iz uspešnog CI 49037358519, commit `2f7e49d90eb491a31ff61ec49e3a83b322dca825`; artifact digest i svih 1776 fajlova provereni su pre izvršavanja.
- Korisnik je izričito potvrdio da četiri Webfront ulaza pređu sa IUSR na postojeći izdvojeni pool. Root, legacy aplikacije, prijava, drugi sajtovi i CMS autorizacija nisu menjani. Privatni `.before-iis.json` i `.before-acl.json` preimages su sačuvani.
- Sačuvane CMS revizije: site 24, main-layout 23, elastyc-main-en 11. Pet SVG komponenti ažurirano je samo po paint atributima, uz nepromenjenu geometriju i tekst. Theme source Candidate: `r-20261213121642-1e5645ec-a6ec25858f24`.
- Provereni System, Light/Dark, SR/EN, jedna kontrola, nula KB switcheva, promena odgovarajućeg screenshot para, 390×844 bez horizontalnog prelivanja, mobilni meni i kontrast obe teme; Web/Mobilni sinhronizacija obe grupe, prenos režima na Ponude, fullscreen i 100% zum. Nema browser console upozorenja ili grešaka. Fizički iOS/Android pinch nije ponovo testiran.
- Objavljen Production `r-20261213121942-78049afd-9812193bc99d`; zasebni Home SR/EN koristi themed release `r-20261213121642-1e5645ec-a6ec25858f24`. Native KB publisher sačuvao je privatni Candidate `r-20261213121937-a810aa1e-c7d0c56322da`; kanali su usklađeni. Raniji `upgrade-review.json` čuva istorijski nalaz, a aktuelni status je u `delivery.json`.
- Posle posebne korisničke potvrde objavljeno je 240 pripremljenih KB stranica kroz ugrađeni `publish-knowledge.php` plan/stage/apply; svih 240 zadržava authenticated pristup. Pet članaka „U pripremi” izostavljeno je. Dve stare adrese kategorija pokrivene su postojećim slug-change redirectima.
- Na javnom sajtu provereni su Dark i Light posle reload-a, Dark od Home do KB članka, Light od Narudžbine do Ponuda i O nama. Izbor je na kraju vraćen na Po uređaju. Privatni sandbox i dalje ima opisano ograničenje storage-a.
- Prvi puni Publish vraćen je ugrađenim rollback-om zbog izostanka postojeće KB projekcije. Završni tok objavljuje pregledanu site temu pa KB projekciju standardnim publisherom; istorija prethodne javne verzije `r-20261210150748-c6336731-4ca2a8787dd2` ostaje dostupna.

## Obuhvat Dark dopune

- Pregledano 98 CMS ruta; 95 dostupnih provereno je na desktopu i 390×844. Preostale tri imaju postojeći permission pristup i u pregledu vraćaju 404; prava nisu proširivana.
- Dark pravila obuhvataju 27 postojećih komponentnih stilova i oba shared header layout-a. Pet komponenti dobilo je 83 SVG paint tokena. Nema detektovanih velikih svetlih površina ili horizontalnog prelivanja u 95 pregledanih Dark stranica. Završne labele prijave i svi otvoreni desktop/mobilni meniji provereni su zasebno.
- Provereno na javnoj Prodaji i KB članku, uključujući menu, reload i prelazak sa sajta na KB; Light SVG fallback vraća originalni paint. Theme izbor je na kraju vraćen na System. Osam testova pripreme prolazi; ponovljena priprema nad završnim CMS snapshot-om daje nula izmena.
- Pre objave potvrđen je potpuno isti sadržaj, stablo, linkovi i statusi svih 240 KB stranica, uz postojeći authenticated pristup i pet izostavljenih članaka. Svih 98 CMS page definicija, njihove rute, sadržaj i prava, kao i provider definicije ostali su isti.
- Provera boja i DOM kontrasta je pomoćna provera, ne formalna WCAG potvrda. Privatni sandbox ne podržava neke native interaktivne provider tokove; njihovo ponašanje nije menjano. Sitni tekst postojeće Light KB prezentacije ima ranije niske kontraste i ostaje odvojena dorada.

## Ciljane ispravke posle pregleda 13.12.2026.

Objava `r-20261213125614-82e58b0d-f283a97b77f0` vraća originalno B2B `permission` pravilo za `/help-desk` i `/en/help-desk` i čuva ga u Draft-u. Native Production kontroler zahteva upravo taj ugovor; prethodni puni build ga je zamenio sa `authenticated` i time izazvao 404 čak i kod odgovarajućeg prijavljenog korisnika. Backing `/help-desk-pilot`, članstva i auth kod ostaju isti.

AI prikaz zadržava izvornu zelenu paletu u sva tri taba i različite trake grafikona. Integracioni hub na početnoj i kanalima koristi standardne Light/Dark logo URL-ove, jedan aktivni `img.src` i postojeći native izbor teme. Avatar dobija eksplicitan primary/on-primary par. Deset regresionih testova prolazi; ponovna priprema je prazna. Svih 240 KB stranica ima sačuvan zahtev za prijavu; pet članaka u pripremi ostaje isključeno.

Privatni i javni desktop pregled potvrđuju boje AI prikaza, oba logotipa, prelazak između stranica i reload uz zapamćenu tamnu temu. Avatar je proveren kroz izračunate stilove stvarnog, trenutno skrivenog account markup-a. Za konačan funkcionalni prolaz kroz Help Desk i prikaz prijavljenog avatara potreban je aktivan Front korisnički nalog; dostupni pregledač trenutno prikazuje prijavu. Mobilna provera ovog dodatnog koraka nije potvrđena jer viewport override nije promenio stvarnu širinu od 1280px.
