# Análisis de TDS (Temporal Dominance of Sensations) y TCATA (Temporal Check-All-That-Apply) con tempR.
# Las pruebas y el suavizado son los de tempR (Castura): get.chance, get.significance, get.significance.diff
# y get.differences para TDS (Pineau et al., 2009); get.mat.diff.sign y get.decluttered (Fisher exacto) para
# TCATA (Castura et al., 2016); bootstrap.band para las bandas de confianza; get.smooth para suavizar.
suppressPackageStartupMessages(library(tempR))

orden_nat <- function(x) { x <- unique(as.character(x)); x[order(as.numeric(gsub("\\D", "", x)), x, na.last = TRUE)] }

# Prepara los datos: grilla de tiempo y matrices 0/1 (evaluaciones × instantes) de cada atributo.
# Tiempo estandarizado: de 0 = primer toque a 1 = final de la evaluación (como en LibreSense y Pineau et al., 2009).
# Tiempo en segundos: desde "Empezar" hasta la evaluación más larga (o la duración fijada en el estudio).
armar <- function(D, modo, atributos, sesiones = NULL, estd = TRUE, K = 101, duracion = NA) {
  ev <- D$ev
  if (length(sesiones)) ev <- ev[ev$Sesion %in% sesiones, ]
  ev <- ev[!is.na(ev$Dur) & ev$Dur > 0 & (!estd | (!is.na(ev$T0) & ev$Dur > ev$T0)), ]
  if (!nrow(ev)) stop("No hay evaluaciones completas para analizar.")
  iv <- D$iv[D$iv$Id %in% ev$Id & D$iv$Atributo %in% atributos, ]
  fin <- if (estd) 1 else max(1, duracion, ev$Dur, na.rm = TRUE)
  x <- seq(0, fin, length.out = K)
  I <- lapply(stats::setNames(atributos, atributos), function(a) matrix(0L, nrow(ev), K, dimnames = list(ev$Id, NULL)))
  pos <- stats::setNames(seq_len(nrow(ev)), ev$Id)
  for (j in seq_len(nrow(iv))) {
    e <- pos[[iv$Id[j]]]; w0 <- if (estd) ev$T0[e] else 0; w1 <- ev$Dur[e]
    s <- if (estd) c(w0 + x[-K] * (w1 - w0), w1) else x
    # lo que sigue activo hasta el final de la evaluación cuenta también en ese último instante
    on <- s >= iv$Inicio[j] & (s < iv$Fin[j] | (s == iv$Fin[j] & iv$Fin[j] >= w1))
    I[[iv$Atributo[j]]][e, on] <- 1L
  }
  ev$Producto <- ev$NombreProducto
  productos <- orden_nat(ev$Producto)
  list(ev = ev, iv = iv, I = I, x = x, K = K, estd = estd, fin = fin, modo = modo, atributos = atributos,
       productos = productos, n = vapply(productos, function(p) sum(ev$Producto == p), 0),
       panelistas = orden_nat(ev$Valuador))
}

filas_de <- function(A, p) which(A$ev$Producto == p)

# proporciones (dominancia o citación): lista por producto de matrices atributos × instantes
proporciones <- function(A, suave = FALSE, spar = 0.5) {
  lapply(stats::setNames(A$productos, A$productos), function(p) {
    f <- filas_de(A, p)
    M <- t(vapply(A$atributos, function(a) colMeans(A$I[[a]][f, , drop = FALSE]), numeric(A$K)))
    if (length(A$atributos) == 1) M <- matrix(M, nrow = 1, dimnames = list(A$atributos, NULL))
    if (suave) M[] <- tempR::get.smooth(M, spar = spar)
    M
  })
}

# TDS: nivel de azar (1 / cantidad de atributos) y límite de significación para cada producto (Pineau et al., 2009)
niveles_tds <- function(A, alfa = 0.05) {
  azar <- tempR::get.chance(A$atributos)
  list(azar = azar, signif = vapply(A$productos, function(p) tempR::get.significance(azar, A$n[[p]], alfa), 0))
}

# curvas en formato largo (para ggplot), con bandas de confianza por bootstrap si se piden
curvas_largo <- function(A, P, bandas = FALSE, boot = 199, alfa = 0.05, suave = FALSE) {
  do.call(rbind, lapply(A$productos, function(p) do.call(rbind, lapply(A$atributos, function(a) {
    d <- data.frame(Producto = p, Atributo = a, x = A$x, y = P[[p]][a, ], lcl = NA_real_, ucl = NA_real_)
    if (bandas) { f <- filas_de(A, p)
      if (length(f) > 1) { b <- tempR::bootstrap.band(A$I[[a]][f, , drop = FALSE], boot = boot, alpha = alfa)
        # con las curvas suavizadas, las bandas también (si no, no coinciden con la curva que se ve)
        d$lcl <- if (suave) tempR::get.smooth(b$lcl) else b$lcl; d$ucl <- if (suave) tempR::get.smooth(b$ucl) else b$ucl } }
    d }))))
}
# tramos continuos de un valor a lo largo del tiempo (para dibujar bandas sin cortes)
tramos <- function(x, v) {
  if (!length(v)) return(data.frame(x0 = numeric(), x1 = numeric(), v = character()))
  r <- rle(ifelse(is.na(v), "\r", as.character(v))); fin <- cumsum(r$lengths); ini <- fin - r$lengths + 1
  paso <- if (length(x) > 1) diff(x[1:2]) else 1
  d <- data.frame(x0 = pmax(min(x), x[ini] - paso / 2), x1 = pmin(max(x), x[fin] + paso / 2), v = r$values)
  d[d$v != "\r", ]
}

# TCATA: cada producto contra el promedio de los demás (o de todos), en cada atributo e instante (Fisher exacto).
# Devuelve la proporción de referencia, el p y el signo de la diferencia (+1 más citado, −1 menos citado, 0 sin diferencia).
tcata_vs_ref <- function(A, ref = "otros", alfa = 0.05) {
  lapply(stats::setNames(A$productos, A$productos), function(p) {
    f <- filas_de(A, p); g <- if (ref == "otros") which(A$ev$Producto != p) else seq_len(nrow(A$ev))
    x <- t(vapply(A$atributos, function(a) colSums(A$I[[a]][f, , drop = FALSE]), numeric(A$K)))
    y <- t(vapply(A$atributos, function(a) colSums(A$I[[a]][g, , drop = FALSE]), numeric(A$K)))
    if (length(A$atributos) == 1) { x <- matrix(x, 1); y <- matrix(y, 1) }
    nx <- length(f); ny <- length(g)
    if (!ny) return(NULL)
    pv <- tempR::get.mat.diff.sign(x, y, nx, ny)
    signo <- sign(x / nx - y / ny) * (pv < alfa)
    dimnames(pv) <- dimnames(signo) <- list(A$atributos, NULL)
    list(ref = y / ny, p = pv, signo = signo, declutter = matrix(tempR::get.decluttered(c(x), nx, c(y), ny, alfa), nrow(x)))
  })
}

# Comparación de dos productos, atributo por atributo e instante por instante:
# TDS: diferencia de tasas de dominancia y diferencia mínima significativa (Pineau et al., 2009, ec. 2; bilateral);
# TCATA: diferencia de proporciones de citación y Fisher exacto.
comparar_par <- function(A, p1, p2, alfa = 0.05) {
  f1 <- filas_de(A, p1); f2 <- filas_de(A, p2)
  do.call(rbind, lapply(A$atributos, function(a) {
    X <- A$I[[a]][f1, , drop = FALSE]; Y <- A$I[[a]][f2, , drop = FALSE]
    dif <- tempR::get.differences(X, Y)
    if (A$modo == "tds") {
      dms <- tempR::get.significance.diff(X, Y, alfa / 2)
      sig <- !is.na(dms) & abs(dif) > dms & (colSums(X) + colSums(Y)) > 0
    } else {
      dms <- NA
      pv <- c(tempR::get.mat.diff.sign(matrix(colSums(X), 1), matrix(colSums(Y), 1), nrow(X), nrow(Y)))
      sig <- pv < alfa
    }
    data.frame(Atributo = a, x = A$x, Diferencia = dif, DMS = dms, Significativa = sig)
  }))
}

# Resumen de todos los pares: % del tiempo con diferencia significativa en cada atributo
resumen_pares <- function(A, alfa = 0.05) {
  pr <- utils::combn(A$productos, 2, simplify = FALSE)
  if (!length(pr)) return(NULL)
  do.call(rbind, lapply(pr, function(q) {
    c <- comparar_par(A, q[1], q[2], alfa)
    r <- vapply(A$atributos, function(a) { s <- c[c$Atributo == a, ]
      paste0(round(100 * mean(s$Significativa)), "%", if (any(s$Significativa)) { d <- mean(s$Diferencia[s$Significativa]); if (d > 0) " ↑" else " ↓" } else "") }, "")
    data.frame(Par = paste(q[1], "vs", q[2]), t(r), check.names = FALSE)
  }))
}

# TDS: "band plot" (Galmarini et al., 2017): en cada instante, el atributo con dominancia significativa (el mayor, si hay varios)
bandas_tds <- function(A, P, niv) {
  do.call(rbind, lapply(A$productos, function(p) {
    M <- P[[p]]; s <- niv$signif[[p]]
    a <- apply(M, 2, function(v) if (any(v > s)) A$atributos[which.max(v)] else NA_character_)
    data.frame(Producto = p, x = A$x, Atributo = a)
  }))
}

# Parámetros por evaluación y atributo: si apareció, duración, % del tiempo y primer momento (como en Pineau et al., 2009)
parametros <- function(A) {
  ev <- A$ev
  out <- do.call(rbind, lapply(A$atributos, function(a) {
    v <- A$iv[A$iv$Atributo == a, ]
    dur <- tapply(v$Fin - v$Inicio, v$Id, sum); ini <- tapply(v$Inicio, v$Id, min)
    d <- data.frame(Id = ev$Id, Valuador = ev$Valuador, Producto = ev$Producto, Rep = ev$Rep, Atributo = a,
                    Aparece = as.integer(ev$Id %in% names(dur)), Duracion = as.numeric(dur[ev$Id]))
    d$Duracion[is.na(d$Duracion)] <- 0
    w <- if (A$estd) ev$Dur - ev$T0 else ev$Dur
    d$PctTiempo <- 100 * d$Duracion / w
    d$PrimerMomento <- as.numeric(ini[ev$Id]) - if (A$estd) ev$T0 else 0
    d
  }))
  out
}

# Tabla de medias por producto con ANOVA (producto + panelista) y letras de Tukey sobre el % del tiempo
tabla_parametros <- function(A, PM) {
  do.call(rbind, lapply(A$atributos, function(a) {
    d <- PM[PM$Atributo == a, ]
    m <- tapply(d$PctTiempo, d$Producto, mean)[A$productos]
    fr <- tapply(d$Aparece, d$Producto, mean)[A$productos]
    pm <- tapply(d$PrimerMomento, d$Producto, function(z) mean(z, na.rm = TRUE))[A$productos]
    letras <- stats::setNames(rep("", length(A$productos)), A$productos); pval <- NA
    if (length(unique(d$Valuador)) >= 2 && stats::var(d$PctTiempo) > 0) {
      d$Producto <- factor(d$Producto); d$Valuador <- factor(d$Valuador)
      mod <- stats::aov(PctTiempo ~ Producto + Valuador, data = d)
      pval <- summary(mod)[[1]]["Producto", "Pr(>F)"]
      tk <- tryCatch(stats::TukeyHSD(mod, "Producto")$Producto, error = function(e) NULL)
      if (!is.null(tk) && !is.na(pval) && pval < 0.05) letras <- letras_tukey(m, tk)
    }
    data.frame(Atributo = a, Producto = A$productos,
               `Aparece (% de evaluaciones)` = round(100 * fr, 1),
               `% del tiempo` = paste0(sprintf("%.1f", m), ifelse(nzchar(letras), paste0(" ", letras), "")),
               `Primer momento` = ifelse(is.na(pm), "", sprintf(if (A$estd) "%.2f" else "%.1f s", pm)),
               `p (ANOVA)` = ifelse(A$productos == A$productos[1], ifelse(is.na(pval), "—", format.pval(pval, digits = 2)), ""),
               check.names = FALSE)
  }))
}
letras_tukey <- function(medias, tk) {
  P <- names(medias); k <- length(P); sig <- matrix(FALSE, k, k, dimnames = list(P, P))
  for (nm in rownames(tk)) { q <- strsplit(nm, "-", fixed = TRUE)[[1]]
    if (length(q) == 2 && all(q %in% P)) sig[q[1], q[2]] <- sig[q[2], q[1]] <- tk[nm, "p adj"] < 0.05 }
  ord <- P[order(-medias)]; grupos <- list()
  for (p in ord) { ok <- FALSE
    for (g in seq_along(grupos)) if (!any(sig[p, grupos[[g]]])) { grupos[[g]] <- c(grupos[[g]], p); ok <- TRUE }
    if (!ok) grupos[[length(grupos) + 1]] <- p }
  vapply(P, function(p) paste(letters[which(vapply(grupos, function(g) p %in% g, TRUE))], collapse = ""), "")
}

# Trayectorias: ACP de la tabla (producto × instante) × atributo, como plot_pca.trajectories de tempR
trayectorias <- function(A, P, paso = 5) {
  idx <- unique(c(seq(1, A$K, by = paso), A$K))
  M <- do.call(rbind, lapply(A$productos, function(p) { X <- t(P[[p]][, idx, drop = FALSE]); rownames(X) <- paste(p, idx, sep = "@"); X }))
  M <- M[, apply(M, 2, stats::var) > 0, drop = FALSE]
  if (ncol(M) < 2) stop("Hacen falta al menos 2 atributos con variación para el mapa de trayectorias.")
  pc <- stats::prcomp(M, center = TRUE, scale. = FALSE)
  pct <- 100 * pc$sdev^2 / sum(pc$sdev^2)
  ind <- data.frame(Producto = sub("@.*", "", rownames(M)), x = A$x[as.integer(sub(".*@", "", rownames(M)))],
                    D1 = pc$x[, 1], D2 = if (ncol(pc$x) > 1) pc$x[, 2] else 0)
  var <- data.frame(Atributo = colnames(M), D1 = pc$rotation[, 1], D2 = if (ncol(pc$rotation) > 1) pc$rotation[, 2] else 0)
  list(ind = ind, var = var, pct = pct)
}

# Panelistas: cuánto usan el método y cuánto se parecen sus curvas a las del resto del panel
panelistas <- function(A) {
  do.call(rbind, lapply(A$panelistas, function(v) {
    f <- which(A$ev$Valuador == v); g <- which(A$ev$Valuador != v)
    ivv <- A$iv[A$iv$Id %in% A$ev$Id[f], ]
    usa <- length(unique(ivv$Atributo))
    acuerdo <- NA
    if (length(g)) {
      cs <- vapply(A$productos, function(p) {
        fp <- intersect(f, filas_de(A, p)); gp <- intersect(g, filas_de(A, p))
        if (!length(fp) || !length(gp)) return(NA_real_)
        a <- unlist(lapply(A$atributos, function(z) colMeans(A$I[[z]][fp, , drop = FALSE])))
        b <- unlist(lapply(A$atributos, function(z) colMeans(A$I[[z]][gp, , drop = FALSE])))
        if (stats::sd(a) == 0 || stats::sd(b) == 0) NA_real_ else stats::cor(a, b) }, 0)
      acuerdo <- mean(cs, na.rm = TRUE)
    }
    data.frame(Panelista = v, Evaluaciones = length(f),
               `Atributos usados` = tr("{0} de {1}", usa, length(A$atributos)),
               `Períodos por evaluación` = round(nrow(ivv) / length(f), 1),
               `Duración media (s)` = round(mean(A$ev$Dur[f]), 1),
               `Acuerdo con el panel (r)` = round(acuerdo, 2), check.names = FALSE)
  }))
}
