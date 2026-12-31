---
title: 'LibreSense: a free, serverless web application for collecting and analysing sensory evaluation data'
tags:
  - sensory analysis
  - sensometrics
  - food science
  - JavaScript
  - Firebase
  - R
authors:
  - name: Aníbal A. Catania
    orcid: 0000-0000-0000-0000   # TODO: completar el ORCID
    affiliation: "1, 2"
  # TODO: agregar coautores si corresponde (por ejemplo, quienes participaron en la versión en R/Shiny de 2018)
affiliations:
  - name: Centro de Estudios de Enología, Estación Experimental Agropecuaria Mendoza, Instituto Nacional de Tecnología Agropecuaria (INTA), Argentina
    index: 1
  - name: Facultad de Ciencias Agrarias, Universidad Nacional de Cuyo, Argentina   # TODO: confirmar si va esta filiación
    index: 2
date: 22 December 2026
bibliography: paper.bib
---

# Summary

Sensory evaluation measures how people perceive foods and beverages: a panel of trained assessors or consumers tastes coded
samples in a balanced order and scores, checks, sorts or ranks them. LibreSense is a free, open-source web application that
covers the whole workflow of a sensory study. The panel leader designs the study (products, sessions, replicates,
attributes, a Williams serving design and three-digit codes), prints a serving sheet and shares a link or QR code. Panelists
answer on their own phones, tablets or computers, without installing anything or creating an account. Results update live
while the session is running, and the panel leader gets the statistical analysis, a report (Word or PDF) and data files ready
for R or Excel.

LibreSense implements twenty methods (\autoref{tab:methods}): quantitative descriptive analysis (QDA), rate-all-that-apply
(RATA), check-all-that-apply (CATA) with liking and an ideal product, just-about-right (JAR) scales with penalty analysis, the ideal profile method,
flash profile, free-choice profile, projective mapping (napping) and free sorting (both also with images instead of products), polarized sensory positioning (PSP), open-ended questions, temporal dominance of
sensations (TDS), temporal CATA (TCATA), time-intensity, ranking, the triangle, duo-trio, tetrad and same-different tests, and
wine competitions with the OIV score sheet, plus a consumer questionnaire. The interface is available in Spanish and English.

Table: Methods available in LibreSense and the main analyses computed in the browser. \label{tab:methods}

| Method | Main analyses |
|---|---|
| QDA, RATA | two-way ANOVA (product + assessor) per attribute; PCA of product means; assessor performance (agreement, discrimination, repeatability) |
| CATA (with liking and ideal) | Cochran's Q per term; correspondence analysis; liking ANOVA; term impact and penalty analysis against the ideal |
| JAR | liking ANOVA; JAR distributions; mean-drop penalty analysis with Welch's t-test |
| Flash profile, napping | multiple factor analysis (consensus map, RV of each assessor) |
| Free-choice profile | generalised Procrustes analysis (consensus, scaling factors, residuals per assessor and product, permutation test) |
| Ideal profile method | deviation from the ideal per product and attribute (paired t-test); PCA with scale-corrected individual ideals as supplementary points; hedonic consistency; penalties on deviations |
| Open-ended questions | semi-automatic grouping of Spanish free comments into terms (reviewed by the panel leader); chi-square per cell; correspondence analysis |
| Polarized sensory positioning | scale: mean distance to each pole with ANOVA and MFA consensus map; triadic: correspondence analysis of the sample × pole table |
| Free sorting | co-occurrence matrix; classical multidimensional scaling; hierarchical clustering; word frequencies |
| TDS, TCATA | dominance/citation curves with significance levels; pairwise product comparison at each instant |
| Time-intensity | mean curves; Imax, Tmax, onset, duration, area and plateau with ANOVA and Fisher's LSD |
| Ranking | Friedman test; ISO 8587 rank-sum comparisons |
| Triangle, duo-trio, tetrad, same-different | exact binomial or Fisher tests; proportion of discriminators; similarity |

# Statement of need

Sensory laboratories in universities, research institutes and small food and wine companies need two things that are rarely
found together: a reliable way to collect data from a panel and a correct statistical analysis. Commercial sensory software
offers both, but its licences are usually beyond the budget of public laboratories and small producers, particularly in Latin
America. The usual alternative is paper ballots or generic online forms followed by manual data entry and analysis in R or
a spreadsheet. Generic forms cannot present samples in a balanced order with blind codes, cannot run temporal methods or
sorting tasks, and leave a long and error-prone path between the tasting session and the results.

LibreSense targets sensory scientists, panel leaders, teachers and students who need a complete, free tool that runs on the
devices they already have. A panel leader without programming knowledge can set up a study in minutes, and the data can be
exported in the formats expected by the standard R packages for further analysis.

# State of the field

The reference open-source tools for sensory data analysis are R packages, mainly SensoMineR [@le2008sensominer] and
FactoMineR [@le2008factominer], together with method-specific packages such as tempR for temporal methods [@castura2022tempr].
They are powerful, but they analyse data that must first be collected and assembled elsewhere, and they require programming
skills that many panel leaders do not have. Commercial platforms (for example Compusense, FIZZ, RedJade or EyeQuestion) integrate
design, data collection and analysis, but are proprietary and paid. A first version of LibreSense, written in R with Shiny
[@catania2018libresense], analysed QDA data in R but needed a running R server and covered a single method.

Rather than extending an existing R package, LibreSense was built as a separate application because its main contribution is
the data-collection side (blind codes, balanced serving orders, panelist screens for each method, offline tolerance, live
progress), which does not fit the scope of an analysis package. For analysis, LibreSense deliberately reproduces the methods of
FactoMineR and SensoMineR and exports data in their formats, so that users can move to R at any time. A companion Shiny
application, also part of the repository and opened from the web app with the study's data, extends the in-browser
analysis with confidence ellipses, DISTATIS, and TDS band plots, TCATA comparisons and bootstrap bands from the tempR
package [@castura2022tempr], among other methods that rely on those packages.

# Software design

LibreSense is a single-page application written in JavaScript (React), compiled to static files and hosted on GitHub Pages.
Data are stored in Google Cloud Firestore through Firebase, whose free tier is enough for a typical laboratory; there is no
server to install or maintain. Each institution can run its own copy with its own Firebase project, so data never leave its
account; installing one takes about an hour in the browser, following the step-by-step guide in the repository. Firestore security rules separate public study designs (codes only) from private data (product names, responses),
restrict each administrator to their own studies, and validate every response written by a panelist. The panelist screens
work with an unstable connection: answers are cached on the device and synchronised when the connection returns.

All statistical analyses run in the browser, in small dependency-free JavaScript modules (ANOVA by least squares, PCA,
correspondence analysis, multiple factor analysis, classical MDS, exact binomial and Fisher tests, Cochran's Q, Friedman,
Welch's t, and the F and χ² distributions). This choice keeps the application serverless and lets results update live during
a session, at the cost of re-implementing methods that already exist in R. To control that cost, the repository includes a
validation suite (`validacion/`) that generates reproducible example data for every method, analyses it with the same modules
used by the app and with R (`car::Anova`, `FactoMineR::PCA`, `CA` and `MFA`, `cmdscale`, `friedman.test`, `binom.test`,
`fisher.test`, `prop.test`, `t.test`), and compares the results value by value. All 829 compared values agree, with
differences below $10^{-11}$. The suite already found and fixed one approximation: the two-way ANOVA is now solved by least
squares (type II sums of squares), so it is exact when some evaluations are missing. In addition, 39 end-to-end tests (`pruebas/`) drive the application in a headless browser
with Playwright, creating studies of every method, answering as panelists and checking the analyses, reports and English
interface; they run with the validation on every change through GitHub Actions.

The source is organised for outside contributors: screens are split by method in `src/ui/` (one module per technique plus
shared pieces), the statistical modules in `src/` have no user-interface dependencies and can be tested with Node alone, and
an in-memory imitation of Firestore that applies the same access rules (`src/datos-falso.js`) lets anyone develop and test
without a Firebase project. Contribution guidelines in Spanish and English (`CONTRIBUTING.md`), issue templates and a
citation file (`CITATION.cff`) are included in the repository.

Serving orders follow Williams Latin squares [@williams1949] and can be extended when assessors join a study that is already
running, keeping the balance of the original design. The analyses follow the methodological literature
[@lawless2010; @varela2014]: for example, RATA data are analysed with unchecked attributes coded as zero
[@meyners2016rata], TDS significance limits follow @pineau2009, TCATA comparisons follow @castura2016tcata, and the CATA penalty
analysis against the ideal follows @ares2014penalty. A demonstration mode runs the whole application in the browser with
simulated data, so that new users can try every method without creating an account.

![Live analysis of a CATA consumer study in LibreSense (demonstration data): liking, citation frequencies with Cochran's Q, and the correspondence analysis map.\label{fig:cata}](figure1.png)

# Research impact statement

LibreSense is the working tool of the wine sensory panel of INTA's Mendoza Experimental Station (Argentina), where it is used
for descriptive studies of experimental wines. It has supported method-comparison research, such as a comparison of RATA and
free sorting for Malbec wines of different price ranges [@draque2026]. <!-- TODO: agregar evidencia concreta y verificable:
cantidad de estudios y de evaluaciones registradas, otras instituciones o empresas que lo usan, cursos donde se enseña,
publicaciones con datos tomados con LibreSense. JOSS pide impacto demostrado, no planes. -->

# AI usage disclosure

<!-- TODO: revisar y completar con la historia real del proyecto antes de enviar. -->
The current web application was developed with extensive assistance from a generative AI model (Anthropic's Claude, Opus
family, used in 2026 through an agentic coding environment). The AI wrote most of the JavaScript code, the companion-app
changes, the user manual and the first draft of this paper, following requirements, sensory methodology and acceptance criteria
defined by the author, who reviewed every feature in use with real panels. Correctness was verified by (i) the validation suite
against R described above, (ii) automated end-to-end browser tests of the panelist and administrator workflows in Spanish and
English, and (iii) routine use of the software by the author's sensory panel. The first version of LibreSense (R/Shiny, 2018)
was written by the author without generative AI.

# Acknowledgements

<!-- TODO: completar con financiamiento (por ejemplo, proyecto INTA) y agradecimientos al panel sensorial. -->
We thank the members of the sensory panel of INTA EEA Mendoza for testing the application.

# References
