# Elastyc: jedna tema celog sajta

Status 13.12.2026: **standardni engine je migriran; globalna tema i pripremljena baza znanja objavljene su na javnom Elastycu.** Izbor svetle/tamne teme provereno ostaje posle reload-a i prelaska na druge stranice.

[Otvori objavljenu bazu znanja](https://elastyc.net/baza-znanja). [Primer članka sa slikama](https://elastyc.net/baza-znanja/prodaja/narudzbina-kupca). Postojeći zahtev za prijavu na KB ostaje.

## Ponašanje

- Jedan standardni dropdown u zaglavlju: Po uređaju / Svetla / Tamna; EN: System / Light / Dark. Podrazumevani izbor prati `prefers-color-scheme`.
- Postojeći native ThemeRuntime upravlja izborom i standardnim `wf-theme:elastycnet` čuvanjem kada browser storage postoji. Povratak na System uklanja ručni izbor. Nema drugog theme controllera.
- Mobilni meni koristi istu kontrolu, bez dupliranja. CTA kontrast koristi native `on-primary` boju. Zaglavlje ostaje u jednom redu pored ugrađenog jezičkog stila.
- Baza znanja preuzima `data-wf-theme`; njen zaseban switch je uklonjen. Light/Dark screenshot parovi, Web/Mobilni izbor, fullscreen i zum ostaju.
- U privatnom sandbox Candidate pregledu ručni izbor teme važi do učitavanja sledeće stranice/reload-a, jer trajni storage nije dostupan. To nije dokaz trajnog pamćenja na javnom sajtu. Web/Mobilni režim u preview linkovima prenosi se kroz `kb_device` i provereno ostaje na drugom članku. Sandbox se ne uklanja.

## Izvori i sledeća primena

`theme.json` definiše native themeVersion 2, darkMode i površine. `site-theme.css` i `site-theme.js` podešavaju Elastyc zaglavlje i raspored iste kontrole. `knowledge-bridge.js` samo prati native temu.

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
- Sačuvane CMS revizije: site 24, main-layout 18, elastyc-main-en 6. Stvarni Candidate: `r-20261213111911-05757ba2-f3a43a8863ba`.
- Provereni System, Light/Dark, SR/EN, jedna kontrola, nula KB switcheva, promena odgovarajućeg screenshot para, 390×844 bez horizontalnog prelivanja, mobilni meni i kontrast obe teme; Web/Mobilni sinhronizacija obe grupe, prenos režima na Ponude, fullscreen i 100% zum. Nema browser console upozorenja ili grešaka. Fizički iOS/Android pinch nije ponovo testiran.
- Objavljen Production `r-20261213114126-0470c62a-23d656080af8`; zasebni Home SR/EN koristi pregledani themed release `r-20261213111911-05757ba2-f3a43a8863ba`. Native KB publisher sačuvao je privatni Candidate `r-20261213114121-8a9d8788-8adec6511696`; kanali su usklađeni. Raniji `upgrade-review.json` čuva istorijski nalaz, a aktuelni status je u `delivery.json`.
- Posle posebne korisničke potvrde objavljeno je 240 pripremljenih KB stranica kroz ugrađeni `publish-knowledge.php` plan/stage/apply; svih 240 zadržava authenticated pristup. Pet članaka „U pripremi” izostavljeno je. Dve stare adrese kategorija pokrivene su postojećim slug-change redirectima.
- Na javnom sajtu provereni su Dark i Light posle reload-a, Dark od Home do KB članka, Light od Narudžbine do Ponuda i O nama. Izbor je na kraju vraćen na Po uređaju. Privatni sandbox i dalje ima opisano ograničenje storage-a.
- Prvi puni Publish vraćen je ugrađenim rollback-om zbog izostanka postojeće KB projekcije. Završni tok objavljuje pregledanu site temu pa KB projekciju standardnim publisherom; istorija prethodne javne verzije `r-20261210150748-c6336731-4ca2a8787dd2` ostaje dostupna.
