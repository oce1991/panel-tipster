# Comprobación gratuita de API-Football

La API ofrece un plan gratuito de 100 peticiones diarias con temporadas limitadas. Los datos pueden estar sujetos a derechos adicionales. No se ha contratado un plan, activado extracción automática ni incorporado datos al panel.

1. Abre https://dashboard.api-football.com/ y crea una cuenta del plan gratuito (o usa tu cuenta existente).
2. Revisa las condiciones en https://www.api-football.com/terms y confirma que tu caso de uso privado está autorizado.
3. En el repositorio, Settings → Secrets and variables → Actions → New repository secret. Escribe el nombre `API_FOOTBALL_KEY` y pega **solo allí** la clave de la cuenta. No la publiques en el código ni en un chat.
4. Abre Actions → Diagnóstico API-Football (manual) → Run workflow (rama main).
5. Revisa el resumen del job: verifica la cobertura declarada para las ligas priorizadas y prueba una muestra finalizada y una próxima de LaLiga. Podrás decidir qué fuentes integrar solo si los datos actuales son accesibles.

Se ejecuta únicamente por petición manual, no tiene cron ni modifica Supabase. Máximo de siete peticiones por ejecución; no reintenta errores, detiene ante falta de cuota/credenciales. No muestra la respuesta de cuenta, las credenciales, nombres de jugadores ni datos brutos. La cobertura declarada no equivale a acceso con el plan gratuito; se prueba específicamente la temporada actual de LaLiga.

La suscripción no concede automáticamente derechos de publicación, redistribución o uso comercial de terceros. Verificar los permisos aplicables antes de introducir datos en Panel Tipster.
