# Tema javnog Elastyc sajta

Jedini izvor osnovnih boja je `theme.json` i standardni ThemeRuntime. U novim komponentama koristite native `--wf-color-background`, `--wf-color-surface`, `--wf-color-secondary`, `--wf-color-text`, `--wf-color-muted`, `--wf-color-border`, `--wf-color-primary` i `--wf-color-on-primary`.

- Svaka površina i njen tekst moraju da prate istu aktivnu temu. Primarna akcija koristi par primary/on-primary. Ne koristiti surface kao boju teksta.
- Custom CSS ne dobija sopstveni izbor teme, localStorage ili sistemski media fallback. Koristi `html[data-wf-theme]`; System/Light/Dark i pamćenje pripadaju postojećem runtime-u.
- Custom SVG ikonice koriste currentColor. Ilustracije koriste semantičke tokene za papir, unutrašnju površinu, istaknuti oblik i linije. Geometrija ostaje ista; SVG tekst se proverava zajedno sa svojom podlogom. Spoljni logotipi i snimci ekrana zadržavaju svoje piksele; screenshotovi koriste ranije definisane Light/Dark parove.
- Pre isporuke pregledati sve objavljene tipove stranica u obe teme, desktop i mobilni prikaz, hero, kartice, SVG, forme, dugmad i otvorenu navigaciju. Proveriti najveće svetle površine u tamnoj temi i kontrast teksta na stvarnoj pozadini, ne samo izbor u dropdown-u.

`component-theme.mjs` je kompatibilnost za postojeće CMS komponente koje imaju fiksne Light boje. Iz svežeg snapshot-a priprema samo Dark CSS pravila sa native tokenima, uključujući ugnježdene responsive uslove. Ne menja Light CSS, URL-ove, maske, var() fallback-e, forme ili njihove provajdere. Iste boje u različitim ulogama tretiraju se zasebno: tekst, podloga, ivica, akcija, SVG. Inline SVG paint dobija semantički token sa originalnom Light bojom kao fallback-om.

`prepare.mjs` dodaje jedan shared asset u oba jezička layout-a i samo potrebne SVG izmene komponenti, uz očekivane revizije. `theme-coverage.json` beleži obuhvat svake komponente. To nije automatska Save/Build/Publish radnja. Nove komponente treba odmah pisati native tokenima, a ne oslanjati se na prepoznavanje starih literalnih boja.

Objava: native validator → Save Draft sa preimages i revision zaštitom → Build → pregled stvarnog Candidate-a → Production publisher i zasebni standardni KB plan/stage/apply. Puna objava sama ne materijalizuje KB candidateExact stranice; KB korak je obavezan da članci ne nestanu iz javnog kanala. Home SR/EN se čuva i ažurira standardnim publisherom. Statusi članaka i postojeća prijava moraju ostati provereni.

Namenski zeleni AI demo zadržava originalni usklađeni set `--ai-*` boja, tabove i različite serije grafikona u obe teme; samo spoljna sekcija prati podlogu sajta. Automatsko mapiranje literalnih boja ne sme da ukloni značenje serija.

Integracioni Elastyc logo koristi jedan `img` sa Light/Dark referencama iz `theme.json`. Postojeći potrošač native teme postavlja samo aktivni `src`; nema drugog skladišta izbora teme niti dve skrivene slike.

Obe Help Desk stranice u Draft-u čuvaju ranije objavljeni `permission` pristup za postojeće B2B grupe. Backing pilot, članstva korisnika i auth provajder se ne menjaju. Native production kontrola zahteva taj ugovor i inače vraća 404 i prijavljenom korisniku.
