# Sorting · análisis completo (Shiny)

App Shiny que acompaña a la app **LibreSense**. Analiza los estudios de Sorting (agrupamiento libre) con R y FactoMineR,
siguiendo a Chollet, Valentin y Abdi (2014, cap. "Free sorting task" de *Novel Techniques in Sensory Characterization and
Consumer Profiling*), Cadoret, Lê y Pagès (2009), Abdi et al. (2007) y Cadoret y Husson (2013).
Se publica dentro de la app de R integrada: **https://acatania.shinyapps.io/libresense/?t=sorting** (ver [../LEEME.md](../LEEME.md)).

Pestañas: datos (panelistas y controles), mapa (MCA, DISTATIS o MDS, con palabras, grupos y elipses por bootstrap),
co-ocurrencias y clasificación, palabras (frecuencias, descfreq, palabras por grupo), panelistas (pesos DISTATIS, mapa,
RV), repetibilidad (duplicados, sesiones), descargas (PNG, Excel, matriz, informe Word/HTML, código R) y ayuda.

La conexión con la app es la misma que la de las otras técnicas: la administración le pasa a esta app, y solo a ella, el
token de la sesión del administrador. También se puede usar subiendo el formato largo o la matriz de grupos (CSV).

## Publicar (desde RStudio)
> Normalmente no hace falta: esta técnica se publica junto con las demás, en la app integrada (ver [../LEEME.md](../LEEME.md)).
> Lo que sigue es solo para publicarla como app suelta.

```r
d <- path.expand("~/libresense_app"); z <- tempfile(fileext = ".zip")
download.file("https://github.com/anibalacatania/libresense/archive/refs/heads/main.zip", z, mode = "wb")
unzip(z, exdir = d, overwrite = TRUE)
rsconnect::deployApp(file.path(d, "libresense-main/shiny/sorting"), appName = "sorting", account = "acatania", launch.browser = TRUE)
```

## Usarla desde otra instalación de LibreSense
Solo acepta conexiones de `https://anibalacatania.github.io` y de los sitios anotados en un archivo `origenes.txt` al lado de
`app.R` (uno por renglón, por ejemplo `https://milab.github.io`). Ver el paso 8 de [INSTALACION.md](../../INSTALACION.md).
