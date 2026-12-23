# TDS y TCATA · análisis completo (Shiny)

Análisis en R de los estudios **TDS** (Temporal Dominance of Sensations) y **TCATA** (Temporal Check-All-That-Apply) de
LibreSense. Usa el paquete [tempR](https://CRAN.R-project.org/package=tempR) de J. C. Castura. Se publica dentro de la app de
R integrada: **https://acatania.shinyapps.io/libresense/?t=temporal** (ver [../LEEME.md](../LEEME.md)).

La administración la abre con el botón "Análisis completo en R" (Análisis en vivo o Resultados del estudio) y le pasa la
sesión del administrador, como a las demás técnicas. También se puede usar sola subiendo el CSV de intervalos que baja la
app (Resultados → Intervalos), en el formato para R o para Excel. La app reconoce sola si los datos son de TDS o de TCATA y
también se puede elegir a mano.

## Qué hace

- **Curvas** por producto: dominancia (TDS) o citación (TCATA) en 101 instantes, con tiempo en segundos o estandarizado
  (del primer toque al final, igual que en LibreSense), suavizado opcional (`get.smooth`) y bandas de confianza por
  bootstrap (`bootstrap.band`).
  - En TDS: nivel de azar y límite de significación (`get.chance`, `get.significance`; Pineau et al., 2009).
  - En TCATA: cada producto contra el promedio de los demás o de todos, con Fisher exacto (`get.mat.diff.sign`,
    `get.decluttered`; Castura et al., 2016). La curva se engrosa donde difiere y la referencia aparece en esos tramos.
- **Bandas**: band plot de TDS, con la sensación significativamente dominante en cada instante (Galmarini et al., 2017).
  En TCATA, cuándo cada atributo se cita más o menos que en la referencia.
- **Comparaciones**: resumen de todos los pares (% del tiempo con diferencia significativa por atributo) y curvas de
  diferencia de un par.
  - En TDS: diferencia mínima significativa de Pineau et al. (2009, ec. 2), bilateral (`get.significance.diff`).
  - En TCATA: Fisher exacto.
- **Parámetros** por atributo: % de evaluaciones en que aparece, % del tiempo y primer momento. El % del tiempo se compara
  con un ANOVA (producto + panelista) y letras de Tukey.
- **Trayectorias**: ACP de las curvas, como `plot_pca.trajectories`.
- **Panelistas**: atributos usados, períodos por evaluación y acuerdo con el resto del panel.
- **Descargas**: gráficos en PNG, Excel con todas las tablas, intervalos en CSV, informe en Word o HTML y código R
  equivalente con tempR.

## Verificación

- **Curvas:** son idénticas a las de la app web. `pruebas/shiny/csv.R` compara las 1515 proporciones del CSV de curvas de
  LibreSense: diferencia 0.
- **TCATA:** la referencia y los instantes significativos coinciden con `tempR::citation.counts`, tanto con
  `comparison = "average"` como con `"other"`.
- **Prueba de punta a punta:** `pruebas/shiny/probar.js` cubre la técnica con un estudio de cada tipo y con un solo
  panelista.

## Archivos

`app.R` (interfaz), `R/firestore.R` (lectura de Firebase y del CSV), `R/analisis.R` (cálculos con tempR),
`R/graficos.R` (ggplot2), `informe.Rmd`, `ayuda.html` y `www/conexion.js`.

## Publicar sola (normalmente no hace falta)

> Normalmente no hace falta: esta técnica se publica junto con las demás, en la app integrada (ver [../LEEME.md](../LEEME.md)).
> Lo que sigue es solo para publicarla como app suelta.

```r
rsconnect::deployApp("ruta/a/shiny/temporal", appName = "temporal", account = "acatania")
```

Paquetes: shiny, bslib, ggplot2, DT, httr2, jsonlite, writexl, ggrepel, rmarkdown, htmltools y tempR.
