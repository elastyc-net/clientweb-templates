# Elastyc KB — svetla/tamna tema i snimci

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
