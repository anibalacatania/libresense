# Napping · análisis completo (Shiny)

App Shiny que acompaña a la app **LibreSense**. Analiza los estudios de Napping / mapeo proyectivo con FactoMineR y
SensoMineR, siguiendo a Dehlholm (2015, cap. 9 de *Novel Techniques in Sensory Characterization and Consumer Profiling*).
Se publica dentro de la app de R integrada: **https://acatania.shinyapps.io/libresense/?t=napping** (ver [../LEEME.md](../LEEME.md)).

Pestañas: datos, mapa de consenso (MFA con coordenadas sin estandarizar), elipses de confianza (Dehlholm et al. 2012 o
Cadoret y Husson 2013), palabras (mapa, descfreq, frecuencias, nube), panelistas (RV, uso de la hoja), hojas individuales
(originales y superpuestas al consenso), clasificación (HCPC), repetibilidad (duplicados, índice de Hopfer y Heymann,
sesiones), descargas (PNG, Excel, matriz, informe Word/HTML, código R) y ayuda.

La conexión con la app es la misma que la del Perfil Flash: la administración le pasa a esta app, y solo a ella, el token
de la sesión del administrador; también se puede usar subiendo la matriz o el formato largo (CSV).

## Publicar (desde RStudio)
> Normalmente no hace falta: esta técnica se publica junto con las demás, en la app integrada (ver [../LEEME.md](../LEEME.md)).
> Lo que sigue es solo para publicarla como app suelta.

```r
d <- path.expand("~/perfilflash_app"); z <- tempfile(fileext = ".zip")
download.file("https://github.com/anibalacatania/libresense/archive/refs/heads/main.zip", z, mode = "wb")
unzip(z, exdir = d)
rsconnect::deployApp(file.path(d, "libresense-main/shiny/napping"), appName = "napping", account = "acatania", launch.browser = TRUE)
```

## Usarla desde otra instalación de LibreSense
Solo acepta conexiones de `https://anibalacatania.github.io` y de los sitios anotados en un archivo `origenes.txt` al lado de
`app.R` (uno por renglón, por ejemplo `https://milab.github.io`). Ver el paso 8 de [INSTALACION.md](../../INSTALACION.md).
