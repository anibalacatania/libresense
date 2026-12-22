# Borrador del artículo para JOSS

`paper.md` y `paper.bib` son el borrador del artículo para el [Journal of Open Source Software](https://joss.theoj.org/)
(JOSS). Está en inglés porque JOSS publica solo en inglés. JOSS arma el PDF solo a partir de estos dos archivos y de la
figura `figure1.png`; para verlo antes de enviarlo:

```sh
pandoc paper.md --citeproc --bibliography paper.bib -o paper.pdf
```

o con la vista previa oficial: <https://github.com/openjournals/inara>.

## Antes de enviar: lo que falta completar (marcado con `TODO` en `paper.md`)

1. **ORCID** del autor y **filiaciones** definitivas (INTA EEA Mendoza; confirmar si va también la FCA-UNCuyo).
2. **Autores**: decidir si se suman coautores (por ejemplo, quienes participaron en la versión en R/Shiny de 2018).
   JOSS pide que todos los autores hayan contribuido al software.
3. **Impacto demostrado** (sección *Research impact statement*): JOSS pide evidencia concreta, no planes. Sumar, si se
   puede: cantidad de estudios y evaluaciones hechas con LibreSense, otras instituciones o empresas que lo usan, cursos
   donde se enseña, tesis o trabajos con datos tomados con la app.
4. **Declaración de uso de IA** (*AI usage disclosure*): es obligatoria. El borrador describe que la versión web se
   desarrolló con asistencia extensa de Claude (Anthropic) y cómo se verificó. Revisarla y ajustarla a la historia real.
   Ojo: JOSS puede considerar fuera de alcance un software generado en gran parte con IA si no queda clara la
   contribución académica del autor; conviene que el texto muestre bien lo que aportó el autor (metodología sensorial,
   requisitos, criterios estadísticos, uso con paneles reales, validación).
5. **Financiamiento y agradecimientos** (proyecto INTA u otros).
6. **Pruebas automáticas en el repositorio**: JOSS pide que los revisores puedan verificar que el software funciona.
   Hoy están la validación contra R (`validacion/`) y la demo; falta sumar al repositorio las pruebas de punta a punta
   (Playwright) con instrucciones para correrlas, y una guía de instalación paso a paso para otra institución.
7. **Revisar las referencias**: verificar los datos de cada una (y agregar el DOI de Meyners et al. 2016 y del libro de
   Varela y Ares, que quedaron sin DOI por no poder confirmarlos).

## Alternativa: SoftwareX

Si se prefiere [SoftwareX](https://www.sciencedirect.com/journal/softwarex) (Elsevier, acceso abierto con cargo), el mismo
contenido sirve de base, pero hay que pasarlo a su plantilla (artículo de 3000 palabras como máximo, con tabla de metadatos
del código).
