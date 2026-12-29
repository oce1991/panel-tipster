# Fuentes avanzadas de Panel Tipster

Acceso: Estadísticas → Análisis avanzado · Fuentes externas. No altera los modelos de mercados, las apuestas, el calendario ni las tablas de Supabase.

## StatsBomb Open Data

- Catálogo oficial: https://github.com/hudl/open-data (competitions, matches, events, lineups, three-sixty).
- Licencia: https://github.com/hudl/open-data/blob/master/LICENSE.pdf. Investigación personal no comercial, sin redistribución de archivos; atribución y logo de StatsBomb. El usuario debe revisar la licencia y confirmar el uso antes de consultar el catálogo.
- Consulta bajo demanda desde el navegador, sin claves de API, sin copiar los archivos al repositorio ni a Supabase. Solo partidos con eventos disponibles. Las temporadas pueden estar incompletas: por ejemplo, la entrada La Liga 2020/21 contenía 35 partidos en la comprobación del 29/12/2026.
- Muestra xG de tiros con cobertura, recuentos de disparos, pases, precisión, centros, córners registrados como pases, presiones, regates, recuperaciones, entradas, tarjetas; detalle por jugador, mapa de tiros y alineaciones. StatsBomb 360 muestra cobertura cuando está disponible, no tracking continuo.
- No se utilizan estos históricos en el modelo de apuestas. Los eventos se analizan en memoria durante la sesión. Las definiciones de eventos varían respecto de otras fuentes.

## Understat y Transfermarkt

- Understat: https://understat.com/ (en la revisión del 29/12/2026 mostraba un aviso de mantenimiento). Usa únicamente archivos exportados o permitidos y revisa sus derechos de uso.
- Transfermarkt: https://www.transfermarkt.es/intern/anb prohíbe la extracción automatizada de su web. No se implementa scraping. Para una integración automática se requeriría su permiso o una fuente alternativa con licencia adecuada.
- Importación local de CSV/TSV, JSON y Excel, hasta 20 MB y 50.000 filas por archivo; no persiste al recargar. Los usuarios pueden buscar y eliminar sus archivos. Se conservan las columnas y se limita la tabla visible para rendimiento.
- Los archivos pueden asociarse a una liga de Panel Tipster. Para Transfermarkt se muestran filas del partido si el club coincide; otras columnas (valor, posición, lesión, sanción, contrato, fichajes...) permanecen accesibles y no se presume vigencia.
- Understat admite sus objetos de partido con `h.title`, `a.title`, `datetime`, `xG.h`, `xG.a`, así como tablas normalizadas con `date,home,away,home_xg,away_xg`. Si hay fecha conocida del encuentro del calendario, se calculan medias descriptivas de hasta diez partidos de local en casa y visitante fuera, con fecha estrictamente anterior al encuentro y al día actual. Se excluyen conflictos y registros incompletos; no se usa un valor de temporada como observación de partido. Mapas de tiro si hay coordenadas normalizadas, xG, jugador, resultado y lado.
- Resolver equipos solo por coincidencia normalizada o alias específicos, nunca por coincidencia parcial. Si un club no coincide, se puede consultar por búsqueda, pero no se une automáticamente.
- Las fuentes de xG son distintas y no se mezclan. No se inventan cifras ni se cambia el motor de predicciones.

## Validación

`node --test tests/*.test.cjs` ejecuta la suite del panel y las nuevas pruebas de importación, nulos, fechas, duplicados, alias y estadísticas de eventos. Los tests emplean datos sintéticos.
