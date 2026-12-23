# Gráficos (ggplot2) de TDS y TCATA
library(ggplot2)

# Okabe-Ito (apta para daltonismo) y, si hay más atributos, colores bien distintos entre sí
PALETA <- c("#0072B2", "#D55E00", "#009E73", "#CC79A7", "#E69F00", "#56B4E9", "#7c3aed", "#9f1239",
            "#65a30d", "#475569", "#b45309", "#0f766e", "#db2777", "#1e3a8a", "#a3a3a3", "#000000")
colores <- function(atributos) stats::setNames(rep(PALETA, length.out = length(atributos)), atributos)
tema <- function() theme_minimal(base_size = 13) +
  theme(panel.grid.minor = element_blank(), plot.title = element_text(face = "bold"), legend.position = "bottom",
        plot.title.position = "plot", strip.text = element_text(face = "bold", size = 12))
eje_x <- function(A) if (A$estd) "Tiempo estandarizado (0 = primer toque, 1 = final)" else "Tiempo (segundos)"
titulo <- function(A) if (A$modo == "tds") "Tasa de dominancia" else "Proporción de citación"

# Curvas de cada producto. TDS: con nivel de azar y de significación (Pineau et al., 2009).
# TCATA: la curva se engrosa donde el producto difiere de la referencia (Fisher), y la referencia (punteada)
# aparece solo ahí (Castura et al., 2016).
g_curvas <- function(A, C, niv = NULL, vs = NULL, productos = A$productos, atributos = A$atributos, ncol = 2, suave = FALSE) {
  C <- C[C$Producto %in% productos & C$Atributo %in% atributos, ]
  C$Producto <- factor(C$Producto, levels = productos); C$Atributo <- factor(C$Atributo, levels = A$atributos)
  g <- ggplot(C, aes(x, y, colour = Atributo))
  if (any(!is.na(C$lcl))) g <- g + geom_ribbon(aes(ymin = lcl, ymax = ucl, fill = Atributo), colour = NA, alpha = 0.15, show.legend = FALSE)
  sub <- NULL
  if (A$modo == "tds" && !is.null(niv)) {
    lim <- data.frame(Producto = factor(productos, levels = productos), s = niv$signif[productos])
    g <- g + geom_hline(yintercept = niv$azar, linetype = 3, colour = "grey45") +
      geom_hline(data = lim, aes(yintercept = s), linetype = 2, colour = "grey25")
    sub <- sprintf(tr("Punteada: azar (1/%d = %.2f). Rayada: significación (binomial, α = %s, según la cantidad de evaluaciones de cada producto)."),
                   length(A$atributos), niv$azar, attr(niv, "alfa") %||% num_txt(0.05))
  }
  g <- g + geom_line(linewidth = 0.8)
  if (A$modo == "tcata" && !is.null(vs)) {
    H <- do.call(rbind, lapply(productos, function(p) { v <- vs[[p]]; if (is.null(v)) return(NULL)
      do.call(rbind, lapply(atributos, function(a) data.frame(Producto = p, Atributo = a, x = A$x,
        sig = v$signo[a, ] != 0, ref = if (suave) tempR::get.smooth(v$ref[a, ]) else v$ref[a, ]))) }))
    if (!is.null(H)) {
      H <- merge(C[, c("Producto", "Atributo", "x", "y")], H, by = c("Producto", "Atributo", "x"))
      H$Producto <- factor(H$Producto, levels = productos); H$Atributo <- factor(H$Atributo, levels = A$atributos)
      H <- H[order(H$Producto, H$Atributo, H$x), ]
      H$tramo <- with(H, ave(as.integer(sig), Producto, Atributo, FUN = function(s) cumsum(c(1, diff(s) != 0))))
      Hs <- H[H$sig, ]
      g <- g + geom_line(data = Hs, aes(x, ref, group = interaction(Atributo, tramo)), linetype = 2, linewidth = 0.6) +
        geom_line(data = Hs, aes(x, y, group = interaction(Atributo, tramo)), linewidth = 2.4, alpha = 0.55)
      sub <- "Trazo grueso: el producto difiere de la referencia (Fisher exacto); rayada: la referencia en esos tramos."
    }
  }
  g + facet_wrap(~ Producto, ncol = ncol) + scale_colour_manual(values = colores(A$atributos), drop = FALSE) +
    scale_fill_manual(values = colores(A$atributos), drop = FALSE) +
    scale_y_continuous(limits = c(0, NA), labels = function(v) paste0(round(100 * v), "%")) +
    labs(x = eje_x(A), y = titulo(A), colour = NULL, title = tr("{0} por producto", tr(titulo(A))), subtitle = sub) +
    tema() + guides(colour = guide_legend(nrow = 2))
}

# TDS: band plot. TCATA: dónde cada atributo se cita más (o menos) que en la referencia.
g_bandas <- function(A, B = NULL, vs = NULL) {
  if (A$modo == "tds") {
    R <- do.call(rbind, lapply(A$productos, function(p) { t <- tramos(A$x, B$Atributo[B$Producto == p]); if (nrow(t)) cbind(Producto = p, t) }))
    if (is.null(R)) R <- data.frame(Producto = character(), x0 = numeric(), x1 = numeric(), v = character())
    R$y <- match(R$Producto, rev(A$productos)); R$Atributo <- factor(R$v, levels = A$atributos)
    ggplot(R, aes(xmin = x0, xmax = x1, ymin = y - 0.38, ymax = y + 0.38, fill = Atributo)) + geom_rect() +
      scale_fill_manual(values = colores(A$atributos), drop = FALSE) +
      scale_y_continuous(breaks = seq_along(A$productos), labels = rev(A$productos), limits = c(0.5, length(A$productos) + 0.5)) +
      scale_x_continuous(limits = c(0, A$fin)) +
      labs(x = eje_x(A), y = NULL, fill = NULL, title = "Secuencia de sensaciones dominantes (band plot)",
           subtitle = "En cada instante, el atributo cuya dominancia supera el límite de significación (el mayor, si hay varios); en blanco, ninguno.") +
      tema() + theme(panel.grid.major.y = element_blank())
  } else {
    D <- do.call(rbind, lapply(A$productos, function(p) { v <- vs[[p]]; if (is.null(v)) return(NULL)
      do.call(rbind, lapply(A$atributos, function(a) data.frame(Producto = p, Atributo = a, x = A$x, s = v$signo[a, ]))) }))
    D$Producto <- factor(D$Producto, levels = A$productos); D$Atributo <- factor(D$Atributo, levels = rev(A$atributos))
    D$Lectura <- ifelse(D$s > 0, "Más citado", ifelse(D$s < 0, "Menos citado", NA))
    R <- do.call(rbind, lapply(split(D, list(D$Producto, D$Atributo), drop = TRUE), function(d) { t <- tramos(A$x, d$Lectura)
      if (nrow(t)) cbind(Producto = d$Producto[1], Atributo = as.character(d$Atributo[1]), t) }))
    if (is.null(R)) R <- data.frame(Producto = character(), Atributo = character(), x0 = numeric(), x1 = numeric(), v = character())
    R$Producto <- factor(R$Producto, levels = A$productos); R$y <- match(R$Atributo, rev(A$atributos))
    R$Lectura <- factor(R$v, levels = c("Más citado", "Menos citado"))
    ggplot(R, aes(xmin = x0, xmax = x1, ymin = y - 0.4, ymax = y + 0.4, fill = Lectura)) + geom_rect() +
      facet_wrap(~ Producto, ncol = 2, drop = FALSE) +
      scale_fill_manual(values = c("Más citado" = "#059669", "Menos citado" = "#dc2626"), drop = FALSE) +
      scale_y_continuous(breaks = seq_along(A$atributos), labels = rev(A$atributos), limits = c(0.5, length(A$atributos) + 0.5)) +
      scale_x_continuous(limits = c(0, A$fin)) +
      labs(x = eje_x(A), y = NULL, fill = NULL, title = "Cuándo cada producto se diferencia",
           subtitle = "Verde: el atributo se cita más que en la referencia; rojo: menos (Fisher exacto).") +
      tema() + theme(panel.grid.major.y = element_blank())
  }
}

# Diferencias entre dos productos, por atributo
g_par <- function(A, Cp, p1, p2) {
  Cp$Atributo <- factor(Cp$Atributo, levels = A$atributos)
  Cp$tramo <- with(Cp, ave(as.integer(Significativa), Atributo, FUN = function(s) cumsum(c(1, diff(s) != 0))))
  g <- ggplot(Cp, aes(x, Diferencia, colour = Atributo)) + geom_hline(yintercept = 0, colour = "grey60")
  if (A$modo == "tds") g <- g + geom_ribbon(aes(ymin = -DMS, ymax = DMS), fill = "grey85", colour = NA, alpha = 0.6)
  g + geom_line(linewidth = 0.7) +
    geom_line(data = Cp[Cp$Significativa, ], aes(group = interaction(Atributo, tramo)), linewidth = 2.4, alpha = 0.6) +
    facet_wrap(~ Atributo, ncol = 2) + scale_colour_manual(values = colores(A$atributos), guide = "none") +
    scale_y_continuous(labels = function(v) paste0(round(100 * v), "%")) +
    labs(x = eje_x(A), y = tr("Diferencia de {0}", tolower(tr(titulo(A)))),
         title = sprintf("%s − %s", p1, p2),
         subtitle = paste0(tr("Arriba de 0: más en {0}; abajo: más en {1}. Trazo grueso: diferencia significativa", p1, p2),
                           tr(if (A$modo == "tds") " (supera la diferencia mínima, en gris; Pineau et al., 2009)." else " (Fisher exacto)."))) + tema()
}

# Trayectorias en el plano del ACP
g_trayectorias <- function(A, tj) {
  ind <- tj$ind; var <- tj$var
  esc <- 0.8 * max(abs(c(ind$D1, ind$D2))) / max(sqrt(var$D1^2 + var$D2^2))
  var$D1 <- var$D1 * esc; var$D2 <- var$D2 * esc
  ext <- do.call(rbind, lapply(split(ind, ind$Producto), function(d) d[c(1, nrow(d)), ]))
  ext$et <- ifelse(duplicated(ext$Producto), paste0(ext$Producto, tr(" (final)")), "inicio")
  cols <- stats::setNames(rep(PALETA, length.out = length(A$productos)), A$productos)
  ggplot() +
    geom_hline(yintercept = 0, linetype = 2, colour = "grey75") + geom_vline(xintercept = 0, linetype = 2, colour = "grey75") +
    geom_segment(data = var, aes(0, 0, xend = D1, yend = D2), colour = "grey55", arrow = grid::arrow(length = grid::unit(0.18, "cm"))) +
    ggrepel::geom_text_repel(data = var, aes(D1, D2, label = Atributo), colour = "grey30", size = 3.6) +
    geom_path(data = ind, aes(D1, D2, colour = Producto), linewidth = 1.1, arrow = grid::arrow(length = grid::unit(0.3, "cm"), type = "closed")) +
    geom_point(data = ext[ext$et == "inicio", ], aes(D1, D2, colour = Producto), size = 2.5, shape = 21, fill = "white", stroke = 1.3) +
    ggrepel::geom_text_repel(data = ext[ext$et != "inicio", ], aes(D1, D2, label = Producto, colour = Producto), fontface = "bold", show.legend = FALSE) +
    scale_colour_manual(values = cols) + coord_equal() +
    labs(x = sprintf("Dim 1 (%.1f%%)", tj$pct[1]), y = sprintf("Dim 2 (%.1f%%)", tj$pct[2]), colour = NULL,
         title = "Trayectorias de los productos en el tiempo",
         subtitle = "ACP de las curvas (producto × instante en filas, atributos en columnas). Círculo: inicio; flecha: final.") + tema()
}

# % del tiempo de cada atributo por producto
g_parametros <- function(A, PM) {
  m <- stats::aggregate(PctTiempo ~ Producto + Atributo, data = PM, FUN = mean)
  m$Producto <- factor(m$Producto, levels = A$productos); m$Atributo <- factor(m$Atributo, levels = rev(A$atributos))
  ggplot(m, aes(PctTiempo, Atributo, fill = Producto)) + geom_col(position = position_dodge(width = 0.8), width = 0.75) +
    scale_fill_manual(values = stats::setNames(rep(PALETA, length.out = length(A$productos)), A$productos)) +
    labs(x = if (A$modo == "tds") "% del tiempo como sensación dominante" else "% del tiempo marcado", y = NULL, fill = NULL,
         title = if (A$modo == "tds") "Duración de la dominancia" else "Duración de la citación") + tema()
}
