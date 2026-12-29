# Córners 2.0 y perfil de juego
En **Estadísticas → partido**, el nuevo panel ofrece tres vistas independientes del motor anterior: Córners 2.0, Perfil de juego y Validación. No escribe en Supabase ni cambia las apuestas, los favoritos, ni el cálculo de picks preexistente.

## Modelo
- Misma fuente de históricos activos y legados que el backtest, separada por liga. Normalización y alias explícitos; sin coincidencias parciales. Se descartan pares de métricas contradictorios entre duplicados. Ausentes no son cero.
- Corte estricto antes de la fecha del partido o de hoy (Europe/Madrid), la que sea anterior. Últimos 365 días en fase de estimación. No se calcula sin fecha.
- Mínimo 30 partidos de liga y 4 muestras por equipo (local en casa, visitante fuera). Hasta 20 partidos válidos por condición, ponderación exponencial 0,88 por antigüedad y prior de 5 partidos de liga. Mezcla de media aritmética (65 %) y relación multiplicativa ataque/cesión rival normalizada por la media de liga (35 %).
- Contexto de tiros totales: se estima una regresión regularizada de residuos previos contra el promedio reciente de tiros respecto a liga (mínimo 40 predicciones con cobertura), limitada en magnitud. No usa tiros del partido a predecir.
- Distribución binomial negativa NB2, dispersión por residuos walk-forward anteriores (mín. 40; Poisson hasta entonces o si no se estima sobredispersión). Medias del total y por club coherentes; intervalo central discreto 10.º–90.º percentil. Probabilidades más, menos y exacta; no se calculan cuotas ni rentabilidad.
- Comparación con referencia simple de medias local/fuera y Poisson, sobre las mismas filas. Se recorren grupos por fecha antes de actualizar la muestra. Brier y log loss de 7,5–11,5; MAE del total; frecuencia dentro del intervalo; calibración de una línea. Todos son estimadores experimentales, no garantía.

## Perfil descriptivo
Compara últimos 5, 10 o 20 partidos y condición. Goles, tiros, córners, faltas, tarjetas, precisión de tiro y participación en córners; cobertura por métrica. Radar/percentiles dentro de la liga, por condición, con mínimo 5 partidos por club y métrica y 6 clubes comparables. Los percentiles de concesión son invertidos. Si faltan ejes, se oculta el radar y se conservan las barras disponibles. No infiere posesión, presión, bandas ni formaciones sin datos específicos.
