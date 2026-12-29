# Lectura de un estudio TDS o TCATA desde Firestore (API REST), con el token de la sesión del administrador
# que la app "LibreSense" le pasa a Shiny. Las reglas de seguridad de Firebase se aplican igual que en
# la app: sin un token de administrador (dueño del estudio o administrador total) no se puede leer nada privado.
#
# Cada evaluación se guarda en LibreSense como { dur, t: [...], a: [...], on: [...] }:
#   dur = segundos desde "Empezar" hasta el final; t[i] = segundo del i-ésimo toque; a[i] = atributo tocado;
#   on[i] (solo TCATA) = TRUE si lo marcó, FALSE si lo desmarcó. En TDS cada toque cambia la sensación dominante.

fs_base <- function(proyecto) {
  b <- Sys.getenv("PF_FIRESTORE_BASE", "https://firestore.googleapis.com/v1")  # (solo para pruebas)
  sprintf("%s/projects/%s/databases/(default)/documents", b, proyecto)
}
`%||%` <- function(a, b) if (is.null(a)) b else a

fs_valor <- function(v) {
  if (is.null(v)) return(NULL)
  switch(names(v)[1],
    stringValue = v$stringValue,
    integerValue = as.numeric(v$integerValue),
    doubleValue = as.numeric(v$doubleValue),
    booleanValue = isTRUE(v$booleanValue),
    nullValue = NA,
    timestampValue = v$timestampValue,
    mapValue = lapply(v$mapValue$fields %||% list(), fs_valor),
    arrayValue = lapply(v$arrayValue$values %||% list(), fs_valor),
    NA)
}
fs_doc <- function(d) lapply(d$fields %||% list(), fs_valor)

fs_pedir <- function(url, token, query = list()) {
  req <- httr2::request(url) |>
    httr2::req_auth_bearer_token(token) |>
    httr2::req_url_query(!!!query) |>
    httr2::req_timeout(60) |>
    httr2::req_error(is_error = function(resp) FALSE)
  resp <- httr2::req_perform(req)
  st <- httr2::resp_status(resp)
  if (st == 401 || st == 403) stop("Firebase no dio permiso (la sesión venció o no es un administrador de este estudio). Volvé a abrir el análisis desde la app.")
  if (st == 404) stop("No se encontró el estudio en Firebase.")
  if (st >= 400) stop(sprintf("Error %s al leer Firebase.", st))
  httr2::resp_body_json(resp, simplifyVector = FALSE)
}

# Lee estudio + diseño privado + respuestas y arma la tabla de intervalos
fs_leer_estudio <- function(proyecto, eid, token) {
  fs_permiso_shiny(proyecto, token)
  base <- fs_base(proyecto)
  est <- fs_doc(fs_pedir(sprintf("%s/estudios/%s", base, eid), token))
  priv <- fs_doc(fs_pedir(sprintf("%s/estudios/%s/privado/diseno", base, eid), token))
  docs <- list(); tok <- NULL
  repeat {
    q <- list(pageSize = 300); if (!is.null(tok)) q$pageToken <- tok
    r <- fs_pedir(sprintf("%s/estudios/%s/respuestas", base, eid), token, q)
    docs <- c(docs, r$documents %||% list())
    tok <- r$nextPageToken
    if (is.null(tok)) break
  }
  docs <- Filter(function(d) !identical(d$fields$CodigoProducto$stringValue, "PERFIL"), docs)
  modo <- est$tecnica %||% ""
  if (!modo %in% c("tds", "tcata")) stop("Este estudio no es de TDS ni de TCATA.")
  atributos <- unlist(est$atributos %||% list())
  list(estudio = est, modo = modo, atributos = atributos,
       duracion = as.numeric(est$temporal$duracion %||% NA),
       datos = armar_intervalos(priv, lapply(docs, fs_doc), modo))
}

# Intervalos de una evaluación, igual que en LibreSense (src/temporal.js, intervalos())
intervalos_reg <- function(t, a, on, dur, modo) {
  out <- list()
  if (modo == "tds") {
    act <- NULL; desde <- 0
    for (i in seq_along(t)) {
      if (identical(a[i], act)) next
      if (!is.null(act) && t[i] > desde) out[[length(out) + 1]] <- c(act, desde, t[i])
      act <- a[i]; desde <- t[i]
    }
    if (!is.null(act) && dur > desde) out[[length(out) + 1]] <- c(act, desde, dur)
  } else {
    abiertos <- list()
    for (i in seq_along(t)) {
      if (isTRUE(on[i])) { if (is.null(abiertos[[a[i]]])) abiertos[[a[i]]] <- t[i] }
      else if (!is.null(abiertos[[a[i]]])) {
        if (t[i] > abiertos[[a[i]]]) out[[length(out) + 1]] <- c(a[i], abiertos[[a[i]]], t[i])
        abiertos[[a[i]]] <- NULL
      }
    }
    for (x in names(abiertos)) if (dur > abiertos[[x]]) out[[length(out) + 1]] <- c(x, abiertos[[x]], dur)
  }
  if (!length(out)) return(data.frame(Atributo = character(), Inicio = numeric(), Fin = numeric()))
  m <- do.call(rbind, out)
  d <- data.frame(Atributo = m[, 1], Inicio = as.numeric(m[, 2]), Fin = as.numeric(m[, 3]), stringsAsFactors = FALSE)
  d[order(d$Inicio), ]
}

# evaluaciones (una fila por panelista × producto × repetición) + intervalos (una fila por período)
armar_intervalos <- function(priv, resp, modo) {
  filas <- strsplit(unlist(priv$filas %||% list()), "|", fixed = TRUE)
  info <- if (length(filas)) {
    m <- do.call(rbind, lapply(filas, function(x) x[1:6]))
    data.frame(Sesion = m[, 1], Valuador = m[, 2], Orden = as.numeric(m[, 3]), CodigoProducto = m[, 4],
               NombreProducto = m[, 5], Rep = m[, 6], stringsAsFactors = FALSE)
  } else data.frame(Sesion = character(), Valuador = character(), Orden = numeric(), CodigoProducto = character(), NombreProducto = character(), Rep = character())
  resp <- Filter(function(r) !is.null(r$valores$dur) && !is.null(r$valores$t), resp)
  if (!length(resp)) stop("El estudio todavía no tiene respuestas.")
  ev <- list(); iv <- list()
  for (k in seq_along(resp)) {
    r <- resp[[k]]; v <- r$valores
    t <- as.numeric(unlist(v$t)); a <- as.character(unlist(v$a)); on <- as.logical(unlist(v$on %||% list()))
    dur <- as.numeric(v$dur)
    id <- paste(r$Valuador, r$Sesion, r$Orden, sep = "_")
    ev[[k]] <- data.frame(Id = id, Sesion = r$Sesion, Valuador = r$Valuador, Orden = as.numeric(r$Orden), CodigoProducto = r$CodigoProducto,
                          Dur = dur, T0 = if (length(t)) min(t) else NA, stringsAsFactors = FALSE)
    x <- intervalos_reg(t, a, on, dur, modo)
    if (nrow(x)) iv[[k]] <- cbind(Id = id, x, stringsAsFactors = FALSE)
  }
  ev <- do.call(rbind, ev)
  ev <- merge(ev, info, by = c("Sesion", "Valuador", "Orden", "CodigoProducto"), all.x = TRUE)
  ev$NombreProducto[is.na(ev$NombreProducto)] <- ev$CodigoProducto[is.na(ev$NombreProducto)]
  ev$Rep[is.na(ev$Rep)] <- "1"
  iv <- if (length(iv)) do.call(rbind, iv) else data.frame(Id = character(), Atributo = character(), Inicio = numeric(), Fin = numeric())
  list(ev = ev[order(ev$Sesion, ev$Valuador, ev$Orden), ], iv = iv)
}

# CSV de intervalos que baja la app (Resultados → Intervalos): para R (coma) o para Excel (punto y coma)
leer_archivo <- function(ruta, modo = "auto") {
  l1 <- readLines(ruta, n = 1, encoding = "UTF-8", warn = FALSE)
  d <- if (grepl(";", l1) && !grepl(",", gsub('"[^"]*"', "", l1))) utils::read.csv2(ruta, check.names = FALSE, encoding = "UTF-8", stringsAsFactors = FALSE, colClasses = "character")
       else utils::read.csv(ruta, check.names = FALSE, encoding = "UTF-8", stringsAsFactors = FALSE, colClasses = "character")
  names(d) <- sub("^\ufeff", "", names(d))
  need <- c("Valuador", "NombreProducto", "Atributo", "Inicio", "Fin")
  if (!all(need %in% names(d))) stop("No parece el CSV de intervalos de un estudio TDS o TCATA (faltan columnas como Valuador, NombreProducto, Atributo, Inicio y Fin).")
  num <- function(x) suppressWarnings(as.numeric(sub(",", ".", x, fixed = TRUE)))
  for (c in c("Sesion", "Rep", "Orden", "CodigoProducto", "DuracionTotal")) if (!c %in% names(d)) d[[c]] <- NA
  d$Sesion[is.na(d$Sesion) | d$Sesion == ""] <- "S1"; d$Rep[is.na(d$Rep) | d$Rep == ""] <- "1"
  d$CodigoProducto[is.na(d$CodigoProducto) | d$CodigoProducto == ""] <- d$NombreProducto[is.na(d$CodigoProducto) | d$CodigoProducto == ""]
  d$Inicio <- num(d$Inicio); d$Fin <- num(d$Fin); d$Dur <- num(d$DuracionTotal)
  d$Id <- paste(d$Valuador, d$Sesion, d$Rep, d$NombreProducto, sep = "_")
  if (all(is.na(d$Orden))) d$Orden <- ave(seq_len(nrow(d)), d$Valuador, d$Sesion, FUN = function(i) match(d$Id[i], unique(d$Id[i])))
  d$Orden <- num(d$Orden)
  ev <- do.call(rbind, lapply(split(d, d$Id), function(x) data.frame(
    Id = x$Id[1], Sesion = x$Sesion[1], Valuador = x$Valuador[1], Orden = x$Orden[1], CodigoProducto = x$CodigoProducto[1],
    NombreProducto = x$NombreProducto[1], Rep = x$Rep[1],
    Dur = if (all(is.na(x$Dur))) max(x$Fin, na.rm = TRUE) else max(x$Dur, na.rm = TRUE),
    T0 = if (all(is.na(x$Inicio))) NA else min(x$Inicio, na.rm = TRUE), stringsAsFactors = FALSE)))
  iv <- d[!is.na(d$Inicio) & !is.na(d$Fin) & d$Atributo != "", c("Id", "Atributo", "Inicio", "Fin")]
  if (!nrow(iv)) stop("El archivo no tiene intervalos.")
  # TDS o TCATA: en TCATA puede haber atributos marcados a la vez; en TDS los períodos no se superponen
  if (modo == "auto") {
    sup <- any(vapply(split(iv, iv$Id), function(x) { x <- x[order(x$Inicio), ]; nrow(x) > 1 && any(x$Inicio[-1] < x$Fin[-nrow(x)] - 1e-9) }, TRUE))
    modo <- if (sup) "tcata" else "tds"
  }
  atributos <- unique(iv$Atributo)
  list(modo = modo, atributos = atributos, duracion = NA,
       datos = list(ev = ev[order(ev$Sesion, ev$Valuador, ev$Orden), ], iv = iv))
}

# Permiso para el análisis en R: el administrador total siempre lo tiene; a un administrador "solo sus estudios"
# se le puede quitar en LibreSense (Administradores → "Análisis en R"), que guarda shiny = false en admins/{email}.
# El correo sale del token de Firebase; si no se puede leer o no hay documento, decide Firebase con sus reglas.
fs_permiso_shiny <- function(proyecto, token) {
  email <- tryCatch({
    p <- strsplit(token, ".", fixed = TRUE)[[1]][2]
    jsonlite::fromJSON(rawToChar(jsonlite::base64url_dec(p)))$email
  }, error = function(e) NULL)
  if (is.null(email) || !nzchar(email)) return(invisible(TRUE))
  resp <- tryCatch(httr2::request(sprintf("%s/admins/%s", fs_base(proyecto), utils::URLencode(tolower(email), reserved = TRUE))) |>
    httr2::req_auth_bearer_token(token) |> httr2::req_timeout(30) |>
    httr2::req_error(is_error = function(resp) FALSE) |> httr2::req_perform(), error = function(e) NULL)
  if (is.null(resp) || httr2::resp_status(resp) != 200) return(invisible(TRUE))
  a <- fs_doc(httr2::resp_body_json(resp))
  if (!identical(a$rol %||% "super", "super") && identical(a$shiny, FALSE))
    stop("Tu cuenta no tiene permiso para el análisis en R. Pedíselo al administrador total de LibreSense.")
  invisible(TRUE)
}
