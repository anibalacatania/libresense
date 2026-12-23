# Análisis completo en R · app integrada (Shiny)

Una sola app de Shiny reúne los análisis en R de las técnicas que los tienen. El archivo es
`app.R`, en esta carpeta:

| Técnica | Dirección | Carpeta con el código |
|---|---|---|
| Perfil flash | `…/libresense/?t=perfilflash` | `perfilflash/` |
| Napping | `…/libresense/?t=napping` | `napping/` |
| CATA con aceptabilidad | `…/libresense/?t=cata` | `cata/` |
| Sorting | `…/libresense/?t=sorting` | `sorting/` |
| RATA | `…/libresense/?t=rata` | `rata/` |
| TDS y TCATA (paquete tempR) | `…/libresense/?t=temporal` | `temporal/` |

La administración de LibreSense abre la dirección de cada técnica, configurada en `config.json`, y le pasa la
sesión del administrador, igual que antes a las apps sueltas. Sin `?t=`, la app muestra una portada para elegir la
técnica y trabajar subiendo el CSV de la app.

**Cómo está hecha.** Cada técnica se carga una sola vez, la primera vez que alguien la abre, y en su propio entorno
de R. Así las funciones con el mismo nombre en distintas técnicas no se pisan. Con todas cargadas, la app usa
unos 250 MB, casi lo mismo que una sola, porque los paquetes se comparten.

Cada carpeta sigue funcionando también como app suelta, por ejemplo con `shiny::runApp("shiny/cata")`, y tiene su
propio `LEEME.md` con los métodos.

## Español e inglés

La app está en los dos idiomas. Toma el idioma de `?lang=en` (o `?lang=es`) en la dirección, y en cada técnica
hay un selector ES/EN arriba a la derecha. LibreSense agrega `&lang=en` sola cuando la administración está en
inglés. El informe en Word o HTML, las planillas de Excel y los gráficos descargados salen en el idioma elegido.

**Cómo agregar o corregir una traducción.** Los textos se escriben en castellano en el código, envueltos en
`tr("…")`. Las traducciones están en `traducciones/`: `comun.tsv` (las compartidas) y un archivo por técnica, con
el texto en castellano, un tabulador y el texto en inglés. Después de editarlos:

```sh
python3 shiny/traducciones/generar.py
```

Eso regenera el `R/en.R` de cada técnica (no editarlo a mano). La ayuda en inglés de cada técnica está en
`ayuda_en.html`. La prueba `IDIOMA=en node pruebas/shiny/probar.js` falla si queda texto en castellano en alguna
pestaña o en el informe; con la variable `PF_FALTAN=archivo.txt`, R anota ahí los textos sin traducción.

## Publicar en shinyapps.io (desde RStudio)

```r
d <- path.expand("~/libresense_app"); z <- tempfile(fileext = ".zip")
download.file("https://github.com/anibalacatania/libresense/archive/refs/heads/main.zip", z, mode = "wb")
unzip(z, exdir = d, overwrite = TRUE)
rsconnect::deployApp(file.path(d, "libresense-main/shiny"), appPrimaryDoc = "app.R",
                     appName = "libresense", account = "acatania", launch.browser = TRUE)
```

La app queda en `https://acatania.shinyapps.io/libresense/`. Si R pide actualizar paquetes, conviene aceptar.

### Pasar de las cinco apps sueltas a la integrada

La cuenta gratuita de shinyapps.io admite 5 apps, y hoy las ocupan las cinco sueltas. Para hacer lugar:

1. En shinyapps.io, **archivá** una de las apps sueltas (por ejemplo `sorting`). Si la cuenta la sigue contando,
   eliminala. Mientras tanto, el botón de análisis en R de esa técnica no va a andar.
2. Publicá la app integrada con el código de arriba.
3. En `config.json` de LibreSense, cambiá las direcciones por las de la tabla:

```json
  "shiny": "https://acatania.shinyapps.io/libresense/?t=perfilflash",
  "shinyNapping": "https://acatania.shinyapps.io/libresense/?t=napping",
  "shinyCata": "https://acatania.shinyapps.io/libresense/?t=cata",
  "shinySorting": "https://acatania.shinyapps.io/libresense/?t=sorting",
  "shinyRata": "https://acatania.shinyapps.io/libresense/?t=rata",
  "shinyTemporal": "https://acatania.shinyapps.io/libresense/?t=temporal"
```

4. Probá el botón de análisis en R de cada técnica. Cuando todo ande, archivá las otras cuatro apps sueltas.

## Usarla desde otra instalación de LibreSense

La app solo acepta conexiones de `https://anibalacatania.github.io` y de los sitios anotados en un archivo
**`origenes.txt`** en esta carpeta, uno por renglón (por ejemplo `https://milab.github.io`). La variable de
entorno `PF_ORIGENES_EXTRA` (sitios separados por comas) hace lo mismo. Ver el paso 8 de
[INSTALACION.md](../INSTALACION.md).

## Prueba automática

`node pruebas/shiny/probar.js` recorre todas las técnicas en la app integrada. Necesita R con los paquetes de las
apps y Playwright. La prueba hace lo siguiente:

- levanta un Firestore simulado con un estudio de cada técnica;
- abre la app como lo hace LibreSense y le pasa la sesión;
- revisa que ninguna pestaña muestre errores de R;
- genera el informe en Word y en HTML.

Con `APP=shiny/cata node pruebas/shiny/probar.js cata` prueba una app suelta. `Rscript pruebas/shiny/csv.R` (después de
`node pruebas/correr.mjs temporal`) comprueba que el CSV de intervalos de LibreSense se lee bien y da las mismas curvas.

Paquetes de R que usan las apps: shiny, bslib, ggplot2, FactoMineR, SensoMineR, DT, httr2, jsonlite, writexl,
ggrepel, rmarkdown, htmltools, wordcloud, gtools y tempR.
