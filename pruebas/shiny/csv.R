# Prueba de la lectura del CSV de intervalos que baja LibreSense (Resultados → Intervalos), en la app de R de TDS y TCATA.
# Usa los archivos que guarda la prueba pruebas/temporal.js (correrla antes). Uso, desde la carpeta del repositorio:
#   Rscript pruebas/shiny/csv.R
suppressMessages({ library(tempR); library(ggplot2) })
setwd("shiny/temporal")
for (f in list.files("R", pattern = "\\.R$", full.names = TRUE)) source(f, encoding = "UTF-8")
salida <- file.path("..", "..", "pruebas", "salida")
ok <- TRUE
afirmar <- function(cond, msg) { cat(if (isTRUE(cond)) "  ✓" else "  ✘", msg, "\n"); if (!isTRUE(cond)) ok <<- FALSE }

r <- leer_archivo(file.path(salida, "temp_tds_intervalos.csv"))
x <- leer_archivo(file.path(salida, "temp_tds_intervalos_excel.csv"))
afirmar(r$modo == "tds", "el CSV de TDS se reconoce como TDS")
afirmar(identical(r$datos$iv[order(r$datos$iv$Id, r$datos$iv$Inicio), ], x$datos$iv[order(x$datos$iv$Id, x$datos$iv$Inicio), ]) &&
        isTRUE(all.equal(r$datos$ev$Dur, x$datos$ev$Dur)), "el CSV para Excel (punto y coma, coma decimal) da lo mismo que el CSV para R")

# el tiempo estandarizado que calcula la app de R coincide con el de LibreSense (columnas InicioEstd y FinEstd)
d <- utils::read.csv(file.path(salida, "temp_tds_intervalos.csv"), check.names = FALSE, encoding = "UTF-8")
names(d) <- sub("^\ufeff", "", names(d))
d <- d[d$Atributo != "", ]
ev <- r$datos$ev
id <- paste(d$Valuador, d$Sesion, d$Rep, d$NombreProducto, sep = "_")
t0 <- ev$T0[match(id, ev$Id)]; dur <- ev$Dur[match(id, ev$Id)]
afirmar(max(abs(round((d$Inicio - t0) / (dur - t0), 3) - d$InicioEstd)) < 0.0015 &&
        max(abs(round((d$Fin - t0) / (dur - t0), 3) - d$FinEstd)) < 0.0015, "tiempo estandarizado igual al de LibreSense")

A <- armar(r$datos, r$modo, r$atributos, NULL, TRUE, 101)
P <- proporciones(A, FALSE)
afirmar(nrow(A$ev) == length(unique(id)) && length(A$productos) >= 2, sprintf("%d evaluaciones y %d productos", nrow(A$ev), length(A$productos)))
# las curvas (sin suavizar, tiempo estandarizado) son las mismas que calcula LibreSense (Resultados → Curvas)
cu <- utils::read.csv(file.path(salida, "temp_tds_curvas.csv"), check.names = FALSE, encoding = "UTF-8"); names(cu) <- sub("^\ufeff", "", names(cu))
cu <- cu[cu$Tiempo == "estandarizado", ]
dif <- max(abs(mapply(function(p, a, x, y) P[[p]][a, round(x * 100) + 1] - y, cu$Producto, cu$Atributo, cu$x, cu$Proporcion)))
afirmar(dif < 1e-4, sprintf("curvas iguales a las de LibreSense (%d valores, diferencia máxima %.1e)", nrow(cu), dif))
# en TDS hay una sola sensación dominante por vez: las tasas de un producto suman a lo sumo 1 en cada instante
afirmar(all(vapply(P, function(M) max(colSums(M)), 0) <= 1 + 1e-9), "en TDS las tasas de dominancia de un instante suman a lo sumo 1")

y <- leer_archivo(file.path(salida, "temp_tds_intervalos.csv"), "tcata")
afirmar(y$modo == "tcata", "se puede forzar a TCATA")
if (!ok) quit(status = 1)
cat("Todo bien.\n")
