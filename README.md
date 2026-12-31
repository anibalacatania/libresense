# LibreSense

[![Pruebas](https://github.com/anibalacatania/libresense/actions/workflows/pruebas.yml/badge.svg)](https://github.com/anibalacatania/libresense/actions/workflows/pruebas.yml)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25796193.svg)](https://doi.org/10.5281/zenodo.25796193)

**Website:** [anibalacatania.github.io/libresense/web](https://anibalacatania.github.io/libresense/web/) (English: [/web/en](https://anibalacatania.github.io/libresense/web/en/)) · **App:** [anibalacatania.github.io/libresense](https://anibalacatania.github.io/libresense/)

**Free web app for sensory analysis of food and beverages, with several studies running at once.**

LibreSense handles the whole workflow of a sensory panel: designing the study (sessions, replicates, Williams Latin-square serving order, blind 3-digit codes), collecting the panelists' answers on their own phones, tablets or laptops, monitoring progress live, and analysing the results — in the browser and, in depth, in companion R/Shiny apps.

The user interface and the user manual are in **Spanish** (rioplatense); this README is in English.

- **Panelists:** https://anibalacatania.github.io/libresense/
- **Administration:** https://anibalacatania.github.io/libresense/#admin (sign in with a Google account)
- **Demo (no account needed):** https://anibalacatania.github.io/libresense/demo/ — comes with example studies and answers (descriptive, triangle, CATA, JAR, TDS); everything stays in the visitor's browser, nothing is written to Firebase.
- **User manual (PDF):** [English](manual/LibreSense-manual-en.pdf) · [Spanish](manual/LibreSense-manual.pdf) — also linked from the app, in the language of the interface.

**Author:** Aníbal Catania (anibalacatania@gmail.com).

## Techniques

| Technique | Panel | Samples | The panelist… | Main output |
|---|---|---|---|---|
| **Quantitative Descriptive Analysis (QDA)** | Trained, 8–12 | One at a time, Williams design | Rates each attribute on a 0–10 line scale | Means, ANOVA, PCA |
| **RATA** (Rate-All-That-Apply) | Trained or semi-trained; also consumers | One at a time, Williams design | Ticks the attributes present and rates their intensity (low/medium/high, or a 5-point scale) | Citation frequencies and intensities, PCA |
| **CATA with liking** | Consumers, 50–100+ | One at a time, Williams design | Rates liking (9-point hedonic scale), then ticks every term that describes the sample; optional *ideal* product at the end | Liking, Cochran's Q, correspondence analysis, mean-impact and penalty analysis |
| **Flash Profile** | Semi-trained or experts, 5–10 | All together, letter codes | Creates their own descriptors and ranks all the samples on each one by drag-and-drop | Consensus map (MFA), RV coefficients |
| **Free-Choice Profile** | Semi-trained (8–24) or consumers (25–35) | One at a time, Williams order | Builds their own list of descriptors, then rates each sample 0–10 with it | Consensus map (GPA), scaling factors, residuals, permutation test |
| **Polarized Sensory Positioning (PSP)** | Anyone; 40+ consumers | One at a time, Williams order, with 3–8 reference poles at hand | Compares each sample with the poles: how different it is from each (scale), or which it resembles most and least (triadic) | Distance to each pole with ANOVA and MFA map (scale); correspondence analysis (triadic) |
| **Ideal profile (IPM)** | Consumers, 60–100+ | One at a time, Williams order | Liking and, per attribute, the perceived and the ideal intensity | Deviation from the ideal (paired t), map with the ideals, consistency, penalties |
| **Open-ended questions** | Consumers, 50+ | One at a time, Williams order | Describes each sample in their own words, up to 4 words, or what they liked and disliked | Semi-automatic grouping into terms (reviewed by you), chi-square per cell, correspondence map |
| **Napping** (projective mapping) | Anyone, 10–30 | One at a time, then all on the sheet | Places the samples on a sheet: close = similar; optional words per sample (Ultra Flash Profile); also with images instead of products; global or partial napping | MFA consensus map, panelist performance |
| **Sorting** (free sorting) | Anyone, 15–30+ | All together — samples or **images** (packaging, labels, photos) | Drags samples or images into groups of similar ones; optional words per group | MDS/MCA/DISTATIS map, co-occurrence matrix |
| **Wine competition** (OIV-UIOE sheet) | Juries of 5–7 | One at a time, same order for all, 3-digit service number | Scores each sample on the OIV-UIOE tasting sheet (still wines, sparkling and semi-sparkling wines, or wine-based spirits; 100 points) and can flag it as eliminated for a major defect | Final score (discarding scores 7+ points from the mean), medals (Grand Gold ≥ 92, Gold ≥ 85, Silver ≥ 82, Bronze ≥ 80) and the 30 % cap on awards, per the OIV Standard for international competitions |
| **Triangle test** (ISO 4120) | Trained or untrained, 24–30+ | Triads (two alike, one odd), the 6 presentation orders balanced | Picks the odd sample (forced choice), optional comment | Exact binomial (p₀ = 1/3), minimum correct answers, proportion of discriminators with confidence limit (similarity), sample-size calculator |
| **Acceptability with JAR** | Consumers, 60–100+ | One at a time, Williams order | 9-point hedonic liking plus a 5- (or 3-) point just-about-right scale per attribute | Liking means with two-way ANOVA, JAR distributions, penalty analysis (mean drops, weighted penalties, Welch tests, penalty plot) |
| **Duo-trio** (ISO 10399) | 32–40+ | Reference + 2 coded samples, balanced or constant reference | Picks the sample that matches the reference | Exact binomial (p₀ = 1/2), minimum correct, similarity, sample-size calculator |
| **Tetrad** (unspecified) | 18–30 | 4 coded samples, 2 of each product, 6 orders balanced | Groups the samples into two alike pairs | Exact binomial (p₀ = 1/3), minimum correct, similarity |
| **Same-different** | 30+ | One matched and one unmatched pair per panelist | Says "same" or "different" | One-sided Fisher exact test (different vs same pairs) |
| **TDS** (Temporal Dominance of Sensations) | Trained or semi-trained, 10–20 | One at a time, Williams order, up to ~10 attributes | Taps the dominant sensation at each moment, with a timer (Start/Stop, free or fixed duration) | Dominance-rate curves (standardized or in seconds) with chance and significance levels, A−B difference curves with z tests, duration table in the app; full analysis with tempR in the R/Shiny app |
| **TCATA** (Temporal CATA) | Consumers or panel, 30+ | One at a time, Williams order | Checks and unchecks every sensation perceived over time, with a timer | Citation-proportion curves, A−B contrast curves with Fisher exact tests, summary table — all in the app |
| **Time-intensity (TI)** | Trained, 8–15 | One at a time, Williams order; 1–3 attributes | Moves a 0–10 bar to follow the intensity of one attribute over time, with a timer | Mean curves; Imax, Tmax, onset, total time, duration, area, plateau and Td with ANOVA and Fisher's LSD — all in the app |
| **Ranking** (ISO 8587) | Consumers (preference) or panel (intensity) | All together, 3–6 | Ranks the samples by preference or by the intensity of one attribute, no ties | Rank sums, Friedman test (matches R's `friedman.test`), ISO 8587 pairwise comparisons with letters, distribution of positions |
| **Questionnaire** (like Google Forms) | Anyone, unlimited responses | No samples: link or QR | Short answer, paragraph, multiple choice, checkboxes, dropdown, linear scale, grid, number, date; required questions; sections as pages; optional "Other" | Live summary with charts, individual responses, spreadsheet view, CSV for Excel and R |

Methods follow *Novel Techniques in Sensory Characterization and Consumer Profiling* (Varela & Ares, eds.) and related literature; the in-browser analyses were validated against R (FactoMineR and base R).


## Automatic report

Each study has a **📄 Informe** button that builds a report (design, participation and the main results of its technique: means and ANOVA, panel performance, CATA frequencies, JAR penalties, difference-test conclusions, TDS/TCATA curves, time-intensity curves and parameters, contest medals…). Download it as **Word (.docx)** to edit, or print it / save it as **PDF** from the browser.

## Panelist file and performance

- **Panelist file** (*Panelistas* in the top bar): people in your panel with group, optional contact details and notes; add one by one or paste a list. Each admin sees only their own people; the super-admin sees all.
- **Who is who**: in each study (Configuración) map V1, V2… to people, or link automatically by the names panelists typed.
- **History and performance**: each person's card lists their studies with completion and performance. In QDA and RATA, *Análisis en vivo → Desempeño de los panelistas* shows agreement with the panel (correlation with the rest), discrimination (one-way ANOVA with replicates) and repeatability (MSE relative to the panel median), like PanelCheck / SensoMineR::panelperf. Difference tests show each person's correct answers.
- Requires publishing the updated `firestore.rules` (new `fichero` collection).

## Features

**For panelists**
- Pick the study (or open it straight from a link / QR code), their panelist number and the session.
- Every answer is saved on the device instantly and uploaded automatically, so it keeps working if the internet drops.
- Blind evaluation: product names **never reach the panelist's device**, only the serving codes.
- Optional per-study **access code** (like a Zoom passcode), enforced by the database rules.
- Works on phones (including iPhone), tablets and computers.

**For administrators**
- **Roles:** the *full administrator* sees and manages everything; an *administrator* only sees and manages the studies they created. The full administrator can **share** a study read-only with specific administrators, and set **permissions** per administrator: which techniques they may use to create new studies, and whether they may open the R/Shiny analysis. All of this is enforced by the Firestore security rules, not just hidden in the UI.
- **New study:** technique, name, optional **description**, products, replicates, products per session, number of panelists and attributes (optionally grouped as `# Modality` / `## Category`) → preview → publish. Optional randomised attribute order per panelist, hidden duplicates (Flash, Napping, Sorting), and a **fixed-order teaching mode** (everyone tastes in the same order, samples shown as "Muestra 1, Muestra 2…" or A, B, C…).
- **Design:** one Williams square per session, a product never repeats within a session, unique 3-digit codes across the study, reproducible from a seed. Printable serving sheet and labels.
- **Inside each study:** live progress (panelist × session), printable serving sheet, **live analysis**, results download (CSV for R, or for Spanish-locale Excel), and a button that opens the full **R/Shiny analysis** with the study's data.
- **Consumer questionnaire** (optional, per study): age, gender, consumption frequency, where they buy it, product knowledge and custom questions, asked once per panelist before or after tasting; summary in Results and consumer segmentation in the CATA analysis.
- **Download all data**: one ZIP with a CSV per study, all answers together in long format, a study index and a full JSON backup.
- **⋮ menu on every study card** (like Google Drive): edit, duplicate, archive, close/reopen, delete data.
  - **Edit** an existing study (products, attributes, design…) keeping its link, QR code and access code. If it already has answers they must be deleted first, since they would no longer match.
  - **Duplicate** a study (copies the whole setup, new name, no answers).
  - **Archive** studies into **folders**, WhatsApp-style: they leave the main list but keep all their data.
- **Direct link and QR code** for panelists, per study.
- **Firebase usage bars** (full administrator): estimated storage against the free 1 GB, and estimated writes today against the free daily quota.
- Browser **back/forward buttons** work inside the administration (every screen has its own URL).

## Validation against R

All in-browser analyses are checked against R in [`validacion/`](validacion/): example data for every technique is analysed with the
same JavaScript modules the app uses and with R (`car::Anova`, `FactoMineR::PCA`/`CA`/`MFA`, `cmdscale`, `friedman.test`,
`binom.test`, `fisher.test`, `prop.test`, `t.test`…). **829 of 829 values match** (differences ≤ 10⁻¹²). Rerun with
`node validacion/calcular.mjs && Rscript validacion/comparar.R`.

## Installing your own copy

Any laboratory or university can run its own LibreSense, with its data in its own Firebase project, using only the free plans of GitHub and Firebase and without installing anything: fork the repository, create a Firebase project, publish `firestore.rules`, edit `config.json` and turn on GitHub Pages. Step-by-step guide: **[INSTALL.md](INSTALL.md)** (castellano: [INSTALACION.md](INSTALACION.md)).

## Automated tests

[`pruebas/`](pruebas/) has 39 end-to-end tests that drive the app in a headless browser (Playwright + Chromium) the way a
person would: they create studies of every technique, answer as panelists on a phone-sized screen, and check the live analysis,
results, report, GitHub backup (with a mocked API) and the English interface. Key results are asserted (for example the binomial
p-values of the triangle test and Friedman's χ² for ranking), and any JavaScript error on the page fails the test.

```bash
npm install && npx playwright install chromium
npm test                      # builds the test and demo versions and runs all tests (~12 min)
```

Tests and the validation of the calculations run on GitHub Actions on every change to the code
([`.github/workflows/pruebas.yml`](.github/workflows/pruebas.yml)).

## R / Shiny companion app

A single Shiny app ([`shiny/app.R`](shiny/app.R)) holds the full R analysis of seven techniques. The technique is chosen with
the address (`?t=perfilflash`, `napping`, `cata`, `sorting`, `rata`, and `temporal` for TDS and TCATA with the tempR package). The web app opens it with a short-lived token, so it
reads the study's data directly from Firestore with the administrator's permissions. Each technique lives in its own
folder (`shiny/perfilflash`, `shiny/napping`, `shiny/cata`, `shiny/sorting`, `shiny/rata`, `shiny/temporal`), is loaded on first use into its
own R environment, and still runs as a standalone app. The app is bilingual (Spanish/English): `?lang=en` or the ES/EN switch, and LibreSense passes the admin's language; reports, Excel sheets and plots follow it. Deployment and migration notes: [`shiny/LEEME.md`](shiny/LEEME.md)
(Spanish). An end-to-end test (`node pruebas/shiny/probar.js`) drives every technique against a mocked Firestore and
renders their reports; for TDS and TCATA, `pruebas/shiny/csv.R` checks that the R curves equal the web app's and the
TCATA tests equal `tempR::citation.counts`.

The analyses include mixed-model ANOVA with Tukey tests, Cochran/McNemar tests, PCA/MFA/CA/MCA/DISTATIS maps with confidence ellipses, TDS band plots and TCATA curves with bootstrap bands, pairwise product comparisons and trajectories (tempR), preference mapping, consumer segmentation, panel performance, and Word/HTML/Excel reports. Each technique folder has a `LEEME.md` (Spanish) describing its methods. The app accepts connections only from the sites it lists: besides `anibalacatania.github.io`, an `origenes.txt` file in `shiny/` (one site per line) or the `PF_ORIGENES_EXTRA` variable adds others (see [INSTALL.md](INSTALL.md#8-optional-the-r-shiny-apps)).

## Architecture

- **Front end:** React + Tailwind, bundled with esbuild into a static site served by **GitHub Pages**.
- **Data:** **Firebase** (Cloud Firestore + Google sign-in), free Spark plan. The same Firebase project also hosts a sister app (`paneles` collection), so `firestore.rules` contains the rules for both apps and must always be published with both.
- No server of its own: security comes entirely from the Firestore rules.

### Firestore layout

| Path | Contents | Readable by |
|---|---|---|
| `estudios/{id}` | name, description, technique, active, attributes, structure, scale, sessions, panelists, owner (`dueno`), sharing (`compartido`), folder (`carpeta`), access-code hash | everyone |
| `estudios/{id}/publico/diseno` | session, panelist, order, serving code | everyone |
| `estudios/{id}/privado/diseno` | + product and replicate, design parameters | administrators of the study |
| `estudios/{id}/privado/acceso` | access code (plain) | administrators of the study |
| `estudios/{id}/respuestas/{panelist_session_order}` | values per attribute | administrators of the study |
| `estudios/{id}/progreso/{panelist}` | answered samples per session | everyone |
| `admins/{email}` | administrators, their role and permissions (`tecnicas`, `shiny`) | full administrator / oneself |

## Building

The source is in `src/`; `index.html` and `js/` are generated. `src/app.jsx` is the entry point; the screens live in `src/ui/` (one file per technique plus shared pieces) and the calculations, without UI, in `src/*.js`. The full map is in [CONTRIBUTING.md](CONTRIBUTING.md).

```bash
npm install                   # build and test dependencies (package.json)
npm run build                 # production build (node src/build.mjs)
npm run build:prueba          # build with an in-memory fake backend, for testing (do not publish)
npm run build:demo            # demo mode in demo/: fake backend in the browser + example studies (src/demo.js)
```

`config.json` holds the Firebase web configuration and the Shiny app URLs (the Firebase web config is public by design; security is in the rules). The security rules are in `firestore.rules` and are published from the Firebase console (Firestore → Rules).

The manual is generated from `manual/fuente/` with `node manual/fuente/generar_pdf.js` (Playwright/Chromium).

## How to cite

If you use LibreSense in published work, please cite it. GitHub shows a **"Cite this repository"** button built from
[`CITATION.cff`](CITATION.cff); each release is archived in Zenodo with its own DOI.

> Catania, A. A. (2026). *LibreSense: a free, serverless web application for collecting and analysing sensory evaluation data*
> (version 1.0.0) [Software]. Zenodo. https://doi.org/10.5281/zenodo.25796193

## Contributing

Bug reports, ideas, translations and code are welcome: see **[CONTRIBUTING.md](CONTRIBUTING.md)** (Spanish and English)
for how to set up the project, the code layout, the conventions and the tests.

## Contact

Developed by Aníbal Catania — anibalacatania@gmail.com. Questions, suggestions and collaborations are welcome.

## Support

LibreSense is free. If it is useful for your work or your teaching, you can buy me a coffee at **[cafecito.app/acatania77](https://cafecito.app/acatania77)** (Mercado Pago, Argentine pesos), or from abroad send it with **PayPal** to **anibalacatania@gmail.com**.

## License

Copyright © 2026 Aníbal Catania.

LibreSense is free software: you can redistribute it and/or modify it under the terms of the **GNU General Public License version 3** as published by the Free Software Foundation, or (at your option) any later version. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See [LICENSE](LICENSE) for the full text.

This covers the web app, the R/Shiny apps in `shiny/` and the website in `web/`. The fonts in `web/fuentes/` (Young Serif and Atkinson Hyperlegible) keep their own SIL Open Font License; their license files are in that folder.

