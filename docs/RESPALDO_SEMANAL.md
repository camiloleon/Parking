# Resumen y copia semanal

Cada lunes, entre las 7 y las 8 a. m., llega un correo con el resumen de lunes a domingo: lo que hay por resolver en la app, pagos vencidos, por vencer y recibidos, gastos, deuda, quién entró y quién salió, y qué se anuló.

El correo del administrador trae además la copia:

- **Un Excel** que se entiende sin la aplicación: quién está en cada puesto, su teléfono y cuánto debe.
- **Un archivo `.json`** con todos los datos, para restaurar la base.

Los dos archivos quedan también en su Google Drive, en la carpeta "Parking San Joseph - Copias de seguridad". Las copias no se borran solas.

Lo hace un programa de [Google Apps Script](https://script.google.com) en la cuenta de Google del administrador. No tiene costo, no necesita un computador encendido y no usa claves.

## Activarlo (una sola vez)

Hazlo desde un computador, con la cuenta de Google con la que creaste el proyecto de Firebase. Toma unos 10 minutos.

1. **Crea el programa.** Abre [script.google.com/create](https://script.google.com/create). Toca "Proyecto sin título" y escribe "Copia del parqueadero".
2. **Pega el código.** Borra todo lo que aparece en `Código.gs` y pega el contenido completo de [`respaldo/Codigo.gs`](../respaldo/Codigo.gs). Guarda con Ctrl + S.
3. **Muestra el archivo de permisos.** A la izquierda, toca el engranaje (**Configuración del proyecto**) y marca **Mostrar el archivo de manifiesto "appsscript.json" en el editor**.
4. **Escribe a quién le llega.** En esa misma página, baja hasta **Propiedades de la secuencia de comandos** y agrega una. En Propiedad escribe `CORREOS`. En Valor, los correos separados por comas. Guarda.
5. **Pega los permisos.** Vuelve al editor (el ícono `< >`), abre `appsscript.json`, borra todo y pega el contenido de [`respaldo/appsscript.json`](../respaldo/appsscript.json). Guarda.
6. **Actívalo.** Abre `Código.gs`. Arriba, en la lista de funciones, elige `activar` y toca **Ejecutar**. Google pide permiso: elige tu cuenta. Como el programa es tuyo y no está publicado, dirá que no está verificado. Toca **Configuración avanzada**, luego la opción de ir al proyecto, y permite todo.

El primer correo llega en menos de un minuto. Si llegó, quedó activado.

Los permisos son: leer y escribir la base, crear archivos en Drive (solo ve los que él mismo creó), enviar correo y programarse cada semana.

Si Google muestra "Se bloqueó esta app", o el error dice que Firestore no está habilitado, no sigas: hay que asociar el programa al proyecto de Google Cloud `parksanjoseph`, y dejar la pantalla de consentimiento **en producción**. En modo de prueba, el permiso vence a los 7 días y el envío se detiene.

## Quién recibe qué

| Propiedad | Qué recibe | Si no la agregas |
|---|---|---|
| `CORREOS` | El resumen, sin archivos | Solo lo recibe el administrador |
| `CORREOS_COPIA` | El resumen con la copia completa | La cuenta que activó el programa |

La copia tiene cédulas, teléfonos y las cuentas de los clientes. Conviene que otra persona de confianza también la reciba, por si se pierde el acceso a la cuenta del administrador. Para eso, escribe los dos correos en `CORREOS_COPIA`.

## Si algo falla

- **Se cae la aplicación:** abre el Excel más reciente.
- **Falló la copia o el envío:** llega un correo a quien recibe la copia, con el error.
- **Un lunes no llega nada:** revisa **Ejecuciones** en Apps Script.
- **Hay menos registros que la semana anterior:** el correo lo advierte en rojo. La aplicación nunca borra datos, así que es señal de un problema.

## Restaurar una copia

En Apps Script, elige la función `restaurarCopia` y toca **Ejecutar**. Usa la copia más reciente de la carpeta. Para usar otra, agrega antes la propiedad `COPIA` con el ID del archivo `.json` (lo que va entre `/d/` y `/view` en su enlace).

- Solo escribe si la base está vacía. Si tiene información distinta a la copia, no cambia nada.
- Para restaurar en otro proyecto de Firebase, agrega la propiedad `PROYECTO` con su ID.
- Las cuentas autorizadas (`admins`) no están en la copia: se vuelven a crear como en [BASE_DE_DATOS.md](BASE_DE_DATOS.md).
- El programa solo puede abrir copias que él mismo creó. Para restaurar un `.json` descargado del correo o de la app, usa `restaurar.mjs`, que viene en el paquete de respaldo. Lee el mismo formato.

## Cambiar el programa

La copia incluye las colecciones nuevas aunque el programa no las conozca. El resumen y el Excel sí hay que actualizarlos si cambian las reglas de cobro.

El código está en `frontend/respaldo/` y usa las mismas reglas de cobro que la app. Desde `frontend/`, `npm run build:respaldo` genera `respaldo/Codigo.gs`, que se vuelve a pegar en Apps Script. `npm run test:bd` lo prueba contra el emulador, incluida la restauración.
