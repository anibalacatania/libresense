# RATA · análisis completo (Shiny)

App Shiny que acompaña a la app **LibreSense**. Analiza los estudios RATA (y también ADC, escala 0–10) con R, FactoMineR y
SensoMineR, siguiendo a Meyners, Jaeger y Ares (2016).
Se publica dentro de la app de R integrada: **https://acatania.shinyapps.io/libresense/?t=rata** (ver [../LEEME.md](../LEEME.md)).

Pestañas: datos (panelistas y controles), descriptores (medias con letras de Tukey, % de citación, intensidad cuando se marcó,
ANOVA con panelista aleatorio, detalle por descriptor y gráfico producto × panelista), citación (Cochran y McNemar), mapa (PCA con
elipses por remuestreo de panelistas y clasificación), perfiles (araña), panel (acuerdo, discriminación, repetibilidad),
descargas (PNG, Excel, CSV, informe Word/HTML, código R) y ayuda. Si el estudio agrupa los descriptores (# Aroma, # Boca…),
se puede filtrar por modalidad.

La conexión con la app es la misma que la de las otras técnicas: la administración le pasa a esta app, y solo a ella, el token
de la sesión del administrador. También se puede usar subiendo el CSV de Resultados.

## Publicar (desde RStudio)
> Normalmente no hace falta: esta técnica se publica junto con las demás, en la app integrada (ver [../LEEME.md](../LEEME.md)).
> Lo que sigue es solo para publicarla como app suelta.

```r
d <- path.expand("~/libresense_app"); z <- tempfile(fileext = ".zip")
download.file("https://github.com/anibalacatania/libresense/archive/refs/heads/main.zip", z, mode = "wb")
unzip(z, exdir = d, overwrite = TRUE)
rsconnect::deployApp(file.path(d, "libresense-main/shiny/rata"), appName = "rata", account = "acatania", launch.browser = TRUE)
```

## Usarla desde otra instalación de LibreSense
Solo acepta conexiones de `https://anibalacatania.github.io` y de los sitios anotados en un archivo `origenes.txt` al lado de
`app.R` (uno por renglón, por ejemplo `https://milab.github.io`). Ver el paso 8 de [INSTALACION.md](../../INSTALACION.md).
