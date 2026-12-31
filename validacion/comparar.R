# Validación de LibreSense contra R — paso 2: calcula en R lo mismo que LibreSense (con R base, car y FactoMineR)
# sobre los datos de validacion/datos/ y compara con validacion/libresense.json.
# Escribe validacion/resultados.csv (una fila por número comparado) y validacion/RESULTADOS.md (resumen).
# Uso (desde la carpeta del repositorio): node validacion/calcular.mjs && Rscript validacion/comparar.R
suppressPackageStartupMessages({ library(jsonlite); library(car); library(FactoMineR) })
dir <- if (dir.exists("validacion")) "validacion" else "."
L <- fromJSON(file.path(dir, "libresense.json"), simplifyVector = FALSE)
dat <- function(f) read.csv(file.path(dir, "datos", f), check.names = FALSE, stringsAsFactors = FALSE)
res <- list()
# rel = tolerancia relativa; para p-valores y coordenadas se usa además una tolerancia absoluta chica
cmp <- function(seccion, que, ls, rv, tol = 1e-6, abs_ = FALSE) {
  ls <- as.numeric(ls); rv <- as.numeric(rv)
  if (abs_) { ls <- abs(ls); rv <- abs(rv) }
  d <- abs(ls - rv); ok <- is.finite(d) && (d <= tol || d <= tol * abs(rv))
  res[[length(res) + 1]] <<- data.frame(seccion = seccion, que = que, libresense = signif(ls, 10), R = signif(rv, 10), diferencia = signif(d, 3), ok = ok)
}
anova2 <- function(d, y, factor = "NombreProducto") {   # ANOVA de dos factores (producto + panelista), tipo II
  m <- lm(as.formula(paste0("`", y, "` ~ factor(", factor, ") + factor(Valuador)")), data = d)
  a <- Anova(m, type = 2); c(F = a[1, "F value"], p = a[1, "Pr(>F)"])
}

# ---------------------------------------------------------------- 1. QDA y RATA: ANOVA por atributo, medias, PCA
for (clave in c("qda", "qda_desbalanceado", "rata")) {
  d <- dat(paste0(clave, ".csv")); A <- unlist(L[[clave]]$atributos); sec <- switch(clave, qda = "QDA (balanceado)", qda_desbalanceado = "QDA (con datos faltantes)", rata = "RATA")
  for (a in A) {
    x <- anova2(d, a)
    cmp(sec, paste0("ANOVA F · ", a), L[[clave]]$anova[[a]]$F, x["F"])
    cmp(sec, paste0("ANOVA p · ", a), L[[clave]]$anova[[a]]$p, x["p"], tol = 1e-8)
  }
  med <- aggregate(d[, A], list(P = d$NombreProducto), mean); rownames(med) <- med$P; med <- med[, A]
  for (p in rownames(med)) for (a in A) cmp(sec, paste0("media · ", p, " · ", a), L[[clave]]$medias[[p]][[a]], med[p, a])
  pc <- PCA(med, scale.unit = TRUE, graph = FALSE)
  cmp(sec, "PCA % inercia dim 1", L[[clave]]$pca$pct[[1]], pc$eig[1, 2]); cmp(sec, "PCA % inercia dim 2", L[[clave]]$pca$pct[[2]], pc$eig[2, 2])
  for (i in L[[clave]]$pca$ind) { cmp(sec, paste0("PCA coord. dim 1 · ", i$v), i$x, pc$ind$coord[i$v, 1], abs_ = TRUE); cmp(sec, paste0("PCA coord. dim 2 · ", i$v), i$y, pc$ind$coord[i$v, 2], abs_ = TRUE) }
  for (v in L[[clave]]$pca$vars) { cmp(sec, paste0("PCA correlación dim 1 · ", v$a), v$x, pc$var$coord[v$a, 1], abs_ = TRUE); cmp(sec, paste0("PCA correlación dim 2 · ", v$a), v$y, pc$var$coord[v$a, 2], abs_ = TRUE) }
}

# ---------------------------------------------------------------- 2. Desempeño de los panelistas
d <- dat("desempeno.csv"); A <- unlist(L$qda$atributos)
for (V in names(L$desempeno)) for (a in A) {
  mi <- d[d$Valuador == V, ]; resto <- d[d$Valuador != V, ]
  m1 <- tapply(mi[[a]], mi$NombreProducto, mean); m2 <- tapply(resto[[a]], resto$NombreProducto, mean)[names(m1)]
  cmp("Desempeño", paste0("acuerdo r · ", V, " · ", a), L$desempeno[[V]][[a]]$r, cor(m1, m2))
  f <- anova(lm(mi[[a]] ~ factor(mi$NombreProducto)))
  cmp("Desempeño", paste0("discriminación p · ", V, " · ", a), L$desempeno[[V]][[a]]$p, f[1, "Pr(>F)"], tol = 1e-8)
  cmp("Desempeño", paste0("MSE · ", V, " · ", a), L$desempeno[[V]][[a]]$mse, f[2, "Mean Sq"])
}

# ---------------------------------------------------------------- 3. CATA
d <- dat("cata.csv"); T <- unlist(L$cata$terminos); P <- sort(unique(d$NombreProducto))
cochranQ <- function(X) {   # X: bloques × productos (0/1); fórmula clásica de Cochran (1950)
  k <- ncol(X); C <- colSums(X); R <- rowSums(X); N <- sum(X)
  Q <- (k - 1) * (k * sum(C^2) - N^2) / (k * N - sum(R^2)); c(Q = Q, p = pchisq(Q, k - 1, lower.tail = FALSE))
}
for (t in T) {
  X <- as.matrix(reshape(d[, c("Valuador", "NombreProducto", t)], idvar = "Valuador", timevar = "NombreProducto", direction = "wide")[, -1])
  q <- cochranQ(X)
  cmp("CATA", paste0("Q de Cochran · ", t), L$cata$q[[t]]$Q, q["Q"]); cmp("CATA", paste0("Q de Cochran p · ", t), L$cata$q[[t]]$p, q["p"], tol = 1e-8)
}
tab <- t(sapply(P, function(p) colSums(d[d$NombreProducto == p, T])))
ca <- CA(as.data.frame(tab), graph = FALSE)
cmp("CATA", "AC % inercia dim 1", L$cata$ca$pct[[1]], ca$eig[1, 2]); cmp("CATA", "AC % inercia dim 2", L$cata$ca$pct[[2]], ca$eig[2, 2])
ch <- suppressWarnings(chisq.test(tab)); cmp("CATA", "AC chi² de independencia", L$cata$ca$chi2, ch$statistic); cmp("CATA", "AC p", L$cata$ca$p, ch$p.value, tol = 1e-8)
for (f in L$cata$ca$filas) { cmp("CATA", paste0("AC coord. fila dim 1 · ", f$v), f$x, ca$row$coord[f$v, 1], abs_ = TRUE); cmp("CATA", paste0("AC coord. fila dim 2 · ", f$v), f$y, ca$row$coord[f$v, 2], abs_ = TRUE) }
for (f in L$cata$ca$cols) { cmp("CATA", paste0("AC coord. término dim 1 · ", f$a), f$x, ca$col$coord[f$a, 1], abs_ = TRUE); cmp("CATA", paste0("AC coord. término dim 2 · ", f$a), f$y, ca$col$coord[f$a, 2], abs_ = TRUE) }
x <- anova2(d, "Aceptabilidad"); cmp("CATA", "aceptabilidad: ANOVA F", L$cata$agrado$F, x["F"]); cmp("CATA", "aceptabilidad: ANOVA p", L$cata$agrado$p, x["p"], tol = 1e-8)
for (p in P) { cmp("CATA", paste0("aceptabilidad media · ", p), L$cata$agrado$medias[[p]], mean(d$Aceptabilidad[d$NombreProducto == p])); cmp("CATA", paste0("aceptabilidad desvío · ", p), L$cata$agrado$sd[[p]], sd(d$Aceptabilidad[d$NombreProducto == p])) }
for (t in T) {
  con <- d$Aceptabilidad[d[[t]] > 0]; sin <- d$Aceptabilidad[d[[t]] == 0]
  cmp("CATA", paste0("impacto en el agrado · ", t), L$cata$impacto[[t]]$efecto, mean(con) - mean(sin))
  cmp("CATA", paste0("impacto p (t de Welch) · ", t), L$cata$impacto[[t]]$p, t.test(con, sin, var.equal = FALSE)$p.value, tol = 1e-8)
}

# ---------------------------------------------------------------- 4. JAR (penalidades)
d <- dat("jar.csv"); A <- unlist(L$jar$atributos)
x <- anova2(d, "Aceptabilidad"); cmp("JAR", "aceptabilidad: ANOVA F", L$jar$agrado$F, x["F"]); cmp("JAR", "aceptabilidad: ANOVA p", L$jar$agrado$p, x["p"], tol = 1e-8)
for (a in A) for (g in L$jar$penal[[a]]) {
  sel <- if (g$grupo == "poco") d[[a]] < 3 else d[[a]] > 3; justo <- d$Aceptabilidad[d[[a]] == 3]; grupo <- d$Aceptabilidad[sel]
  cmp("JAR", paste0("caída · ", a, " · ", g$grupo), g$caida, mean(justo) - mean(grupo))
  cmp("JAR", paste0("caída p (t de Welch) · ", a, " · ", g$grupo), g$p, t.test(justo, grupo, var.equal = FALSE)$p.value, tol = 1e-8)
}

# ---------------------------------------------------------------- 5. pruebas de diferencia
for (b in L$binomial) {
  bt <- binom.test(b$x, b$n, b$p0, alternative = "greater")$p.value
  cmp("Pruebas de diferencia", sprintf("binomial p · %s · %d de %d", b$prueba, b$x, b$n), b$p, bt, tol = 1e-10)
  minR <- which(pbinom(0:b$n - 1, b$n, b$p0, lower.tail = FALSE) <= 0.05)[1] - 1
  cmp("Pruebas de diferencia", sprintf("mínimo de aciertos (α = 0,05) · %s · n = %d", b$prueba, b$n), b$minimo, minR, tol = 0)
}
for (f in L$fisher) {
  m <- matrix(c(f$a, f$c, f$b, f$d), 2)
  cmp("Pruebas de diferencia", sprintf("Fisher unilateral · [%d %d; %d %d]", f$a, f$b, f$c, f$d), f$mayor, fisher.test(m, alternative = "greater")$p.value, tol = 1e-10)
  cmp("TCATA (Fisher bilateral)", sprintf("Fisher bilateral · [%d %d; %d %d]", f$a, f$b, f$c, f$d), f$bilateral, fisher.test(m)$p.value, tol = 1e-8)
}
for (z in L$z2prop) cmp("TDS (prueba z)", sprintf("z de dos proporciones · %d/%d vs %d/%d", z$x1, z$n1, z$x2, z$n2), z$p, prop.test(c(z$x1, z$x2), c(z$n1, z$n2), correct = FALSE)$p.value, tol = 1e-6)

# ---------------------------------------------------------------- 6. Sorting (MDS clásico)
d <- dat("sorting.csv"); P <- unlist(L$sorting$productos)
W <- reshape(d, idvar = "NombreProducto", timevar = "Valuador", direction = "wide"); rownames(W) <- W$NombreProducto; W <- W[P, -1]
S <- sapply(P, function(i) sapply(P, function(j) mean(unlist(W[i, ]) == unlist(W[j, ]))))
md <- cmdscale(as.dist(1 - S), k = 2, eig = TRUE); pos <- md$eig[md$eig > 1e-10]
cmp("Sorting", "MDS % dim 1", L$sorting$pct[[1]], 100 * pos[1] / sum(pos)); cmp("Sorting", "MDS % dim 2", L$sorting$pct[[2]], 100 * pos[2] / sum(pos))
for (f in L$sorting$filas) { cmp("Sorting", paste0("MDS coord. dim 1 · ", f$v), f$x, md$points[f$v, 1], abs_ = TRUE); cmp("Sorting", paste0("MDS coord. dim 2 · ", f$v), f$y, md$points[f$v, 2], abs_ = TRUE) }

# ---------------------------------------------------------------- 7. AFM (Napping y Perfil Flash) contra FactoMineR::MFA
for (clave in c("napping", "flash")) {
  d <- dat(paste0(clave, ".csv")); rownames(d) <- d$Producto; d <- d[, -1]; g <- unlist(L[[clave]]$grupos)
  m <- MFA(d, group = g, type = rep(if (clave == "napping") "c" else "s", length(g)), graph = FALSE)
  sec <- if (clave == "napping") "Napping (AFM)" else "Perfil Flash (AFM)"
  cmp(sec, "% inercia dim 1", L[[clave]]$pct[[1]], m$eig[1, 2]); cmp(sec, "% inercia dim 2", L[[clave]]$pct[[2]], m$eig[2, 2])
  for (i in L[[clave]]$ind) { cmp(sec, paste0("coord. dim 1 · ", i$v), i$x, m$ind$coord[i$v, 1], abs_ = TRUE); cmp(sec, paste0("coord. dim 2 · ", i$v), i$y, m$ind$coord[i$v, 2], abs_ = TRUE) }
  rv <- m$group$RV[, "MFA"]
  for (k in seq_along(L[[clave]]$rv)) cmp(sec, paste0("RV con el consenso · ", names(L[[clave]]$rv)[k]), L[[clave]]$rv[[k]], rv[k])
}

# ---------------------------------------------------------------- 8. Tiempo-intensidad: parámetros recalculados en R desde los puntos, y ANOVA
d <- dat("ti_puntos.csv")
param <- do.call(rbind, lapply(split(d, paste(d$Valuador, d$NombreProducto)), function(c) {
  c <- c[order(c$Segundo), ]; t <- c$Segundo; y <- c$Intensidad; fin <- c(t[-1], c$dur[1]); dt <- pmax(0, fin - t)
  imax <- max(y); i <- which(y == imax & dt > 0)[1]; pos <- which(y > 0 & dt > 0)
  data.frame(Valuador = c$Valuador[1], NombreProducto = c$NombreProducto[1], Imax = imax, Timax = t[i], Tini = t[min(pos)], Ttot = fin[max(pos)], Area = sum(dt * y))
}))
lsp <- do.call(rbind, lapply(L$ti$parametros, as.data.frame))
for (k in seq_len(nrow(param))) { q <- param[k, ]; l <- lsp[lsp$Valuador == q$Valuador & lsp$NombreProducto == q$NombreProducto, ]
  for (v in c("Imax", "Timax", "Tini", "Ttot", "Area")) cmp("Tiempo-intensidad", paste0(v, " · ", q$Valuador, " · ", q$NombreProducto), l[[v]], q[[v]]) }
for (v in c("Imax", "Timax", "Ttot", "Area")) { x <- anova2(param, v); cmp("Tiempo-intensidad", paste0("ANOVA F · ", v), L$ti$anova[[v]]$F, x["F"]); cmp("Tiempo-intensidad", paste0("ANOVA p · ", v), L$ti$anova[[v]]$p, x["p"], tol = 1e-8) }

# ---------------------------------------------------------------- 9. Ranking (Friedman)
d <- dat("ranking.csv"); m <- as.matrix(d[, -1]); f <- friedman.test(m)
cmp("Ranking", "Friedman χ²", L$ranking$chi2, f$statistic); cmp("Ranking", "Friedman p", L$ranking$p, f$p.value, tol = 1e-8)
for (p in colnames(m)) cmp("Ranking", paste0("suma de rangos · ", p), L$ranking$suma[[p]], sum(m[, p]), tol = 0)

# ---------------------------------------------------------------- 10. distribuciones y t de Welch
for (x in L$distribuciones) {
  if (x$tipo == "F") cmp("Distribuciones", sprintf("P(F > %g), gl %d y %d", x$x, x$d1, x$d2), x$p, pf(x$x, x$d1, x$d2, lower.tail = FALSE), tol = 1e-9)
  else cmp("Distribuciones", sprintf("P(χ² > %g), %d gl", x$x, x$d1), x$p, pchisq(x$x, x$d1, lower.tail = FALSE), tol = 1e-9)
}
for (k in seq_along(L$welch)) { w <- L$welch[[k]]; cmp("Distribuciones", sprintf("t de Welch p · caso %d", k), w$p, t.test(unlist(w$a), unlist(w$b), var.equal = FALSE)$p.value, tol = 1e-8) }

# ---------------------------------------------------------------- 11. GPA (Perfil de libre elección) contra FactoMineR::GPA
d <- dat("libre.csv"); rownames(d) <- d$Producto; d <- d[, -1]; g <- unlist(L$libre$grupos)
gp <- suppressWarnings(GPA(d, group = g, name.group = paste0("V", seq_along(g)), graph = FALSE)); pa <- gp$PANOVA
sec <- "Perfil de libre elección (GPA)"
cmp(sec, "% consenso", L$libre$consensoPct, 100 * pa$objet["sum", "SSfit"] / pa$objet["sum", "SStotal"])
for (k in 1:2) cmp(sec, paste0("% del consenso · dim ", k), L$libre$pct[[k]], 100 * pa$dimension[k, 1] / pa$dimension[nrow(pa$dimension), 1])
for (k in seq_along(g)) { cmp(sec, paste0("factor de escala · V", k), L$libre$escala[[k]], gp$scaling[k])
  cmp(sec, paste0("% del residuo · V", k), L$libre$resPan[[k]], 100 * pa$config[k, "SSresidual"] / pa$config["sum", "SSresidual"]) }
for (i in seq_len(nrow(d))) cmp(sec, paste0("% del residuo · ", rownames(d)[i]), L$libre$resProd[[i]], 100 * pa$objet[i, "SSresidual"] / pa$objet["sum", "SSresidual"])
ac <- PCA(gp$consensus, scale.unit = FALSE, graph = FALSE)   # el consenso, en sus ejes principales
nl <- sqrt(sum(sapply(L$libre$ind, function(i) i$x^2 + i$y^2))); nr <- sqrt(sum(ac$ind$coord[, 1:2]^2))   # misma forma; la escala del consenso es arbitraria
for (i in L$libre$ind) { cmp(sec, paste0("coord. dim 1 (relativa) · ", i$v), i$x / nl, ac$ind$coord[i$v, 1] / nr, abs_ = TRUE); cmp(sec, paste0("coord. dim 2 (relativa) · ", i$v), i$y / nl, ac$ind$coord[i$v, 2] / nr, abs_ = TRUE) }

# ---------------------------------------------------------------- 12. Preguntas abiertas: χ² global y por celda (2 × 2, sin corrección)
d <- dat("abiertas.csv"); rownames(d) <- d$Termino; M <- as.matrix(d[, -1]); sec <- "Preguntas abiertas (χ² por celda)"
g <- suppressWarnings(chisq.test(M, correct = FALSE)); cmp(sec, "χ² global", L$abiertas$chi2, g$statistic); cmp(sec, "p global", L$abiertas$p, g$p.value, tol = 1e-8)
for (x in L$abiertas$celdas) { a <- M[x$t, x$p]; f <- sum(M[x$t, ]); co <- sum(M[, x$p]); N <- sum(M)
  t2 <- suppressWarnings(chisq.test(matrix(c(a, f - a, co - a, N - f - co + a), 2), correct = FALSE))
  cmp(sec, paste0("χ² celda · ", x$t, " · ", x$p), x$chi2, t2$statistic); cmp(sec, paste0("p celda · ", x$t, " · ", x$p), x$pv, t2$p.value, tol = 1e-8) }

# ---------------------------------------------------------------- 13. Perfil ideal
d <- dat("ideal.csv"); A <- unlist(L$ideal$atributos); P <- unlist(L$ideal$productos); sec <- "Perfil ideal"
for (x in L$ideal$t) { s <- d[d$Producto == x$p, ]; tt <- t.test(s[[x$a]], s[[paste0(x$a, "_ideal")]], paired = TRUE)
  cmp(sec, paste0("t pareada · ", x$p, " · ", x$a), x$t, tt$statistic); cmp(sec, paste0("p · ", x$p, " · ", x$a), x$pv, tt$p.value, tol = 1e-8) }
med <- aggregate(d[, A], list(P = d$Producto), mean); rownames(med) <- med$P; med <- med[P, A]
ym <- aggregate(d[, A], list(V = d$Valuador), mean); zm <- aggregate(d[, paste0(A, "_ideal")], list(V = d$Valuador), mean)
corr <- zm[, -1] - (ym[, -1] - matrix(colMeans(d[, A]), nrow(ym), length(A), byrow = TRUE)); colnames(corr) <- A; rownames(corr) <- zm$V
pc <- PCA(rbind(med, corr), ind.sup = (nrow(med) + 1):(nrow(med) + nrow(corr)), scale.unit = TRUE, graph = FALSE)
cmp(sec, "ACP % dim 1", L$ideal$pct[[1]], pc$eig[1, 2]); cmp(sec, "ACP % dim 2", L$ideal$pct[[2]], pc$eig[2, 2])
for (i in L$ideal$ind) { cmp(sec, paste0("ACP coord. dim 1 · ", i$v), i$x, pc$ind$coord[i$v, 1], abs_ = TRUE); cmp(sec, paste0("ACP coord. dim 2 · ", i$v), i$y, pc$ind$coord[i$v, 2], abs_ = TRUE) }
for (i in L$ideal$sup) { cmp(sec, paste0("ideal suplementario dim 1 · ", i$v), i$x, pc$ind.sup$coord[i$v, 1], abs_ = TRUE); cmp(sec, paste0("ideal suplementario dim 2 · ", i$v), i$y, pc$ind.sup$coord[i$v, 2], abs_ = TRUE) }
for (k in L$ideal$r) { s <- d[d$Valuador == k$v, ]; dist <- sqrt(rowSums((as.matrix(s[, A]) - as.matrix(s[, paste0(A, "_ideal")]))^2)); cmp(sec, paste0("r(agrado, distancia al ideal) · ", k$v), k$r, cor(s$h, dist)) }

# ---------------------------------------------------------------- resumen
R <- do.call(rbind, res)
write.csv(R, file.path(dir, "resultados.csv"), row.names = FALSE)
por <- do.call(rbind, lapply(split(R, factor(R$seccion, levels = unique(R$seccion))), function(x)
  data.frame(seccion = x$seccion[1], n = nrow(x), ok = sum(x$ok), max_dif = max(x$diferencia, na.rm = TRUE))))
md <- c("# Validación de LibreSense contra R", "",
  sprintf("Generado el %s con %s, FactoMineR %s y car %s.", format(Sys.Date()), R.version.string, packageVersion("FactoMineR"), packageVersion("car")), "",
  sprintf("**%d de %d valores coinciden** (diferencia ≤ 10⁻⁶; 10⁻⁸ para valores p). El detalle, número por número, está en `resultados.csv`.", sum(R$ok), nrow(R)), "",
  "| Técnica / cálculo | Valores comparados | Coinciden | Diferencia máxima |", "|---|---:|---:|---:|",
  sprintf("| %s | %d | %d | %s |", por$seccion, por$n, por$ok, formatC(por$max_dif, format = "e", digits = 1)), "")
if (any(!R$ok)) md <- c(md, "## Diferencias", "", "| Técnica | Valor | LibreSense | R | Diferencia |", "|---|---|---:|---:|---:|",
  with(R[!R$ok, ], sprintf("| %s | %s | %s | %s | %s |", seccion, que, format(libresense), format(R), format(diferencia))), "")
writeLines(md, file.path(dir, "RESULTADOS.md"))
cat(sprintf("%d de %d valores coinciden\n", sum(R$ok), nrow(R))); print(por, row.names = FALSE)
if (any(!R$ok)) { cat("\nDIFERENCIAS:\n"); print(head(R[!R$ok, ], 40), row.names = FALSE) }
