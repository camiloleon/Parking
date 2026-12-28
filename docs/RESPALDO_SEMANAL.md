# Resumen y copia semanal

Cada lunes, entre las 7 y las 8 a. m., llega un correo con:

- **El resumen de lunes a domingo:** pagos recibidos, vencidos y por vencer, gastos, deuda, quién entró y quién salió, y qué se anuló.
- **Un Excel** que se entiende sin la aplicación: quién está en cada puesto, su teléfono y cuánto debe.
- **Un archivo `.json`** con todos los datos, para restaurar la base.

Los dos archivos quedan también en Google Drive, en la carpeta "Parking San Joseph - Copias de seguridad". Las copias no se borran solas.

Lo hace un programa de [Google Apps Script](https://script.google.com) en la cuenta de Google del administrador. No tiene costo, no necesita un computador encendido y no usa claves.

## Activarlo (una sola vez)

Primero debe estar activa la base ([BASE_DE_DATOS.md](BASE_DE_DATOS.md)). Hazlo desde un computador, con la misma cuenta de Google que es dueña del proyecto de Firebase.

1. Abre [script.google.com/create](https://script.google.com/create) y ponle un nombre, por ejemplo "Copia del parqueadero".
2. En **Configuración del proyecto** (el engranaje), marca **Mostrar el archivo de manifiesto "appsscript.json" en el editor**.
3. En esa misma página, en **Propiedades de la secuencia de comandos**, agrega `CORREOS` con los correos que recibirán el resumen, separados por comas. Sin esta propiedad, llega solo a tu cuenta.
4. En el **Editor**, reemplaza todo el contenido de `Código.gs` por el de [`respaldo/Codigo.gs`](../respaldo/Codigo.gs), y el de `appsscript.json` por el de [`respaldo/appsscript.json`](../respaldo/appsscript.json). Guarda.
5. Arriba, elige la función `activar` y toca **Ejecutar**. Google pedirá permiso. Como el programa es tuyo y no está publicado, dirá que no está verificado: entra a **Configuración avanzada** y continúa.

El primer resumen llega de inmediato. Si llega, quedó activado.

Los permisos son: leer y escribir la base, crear archivos en Drive (solo ve los que él mismo creó), enviar correo y programarse cada semana.

Si Google muestra "Se bloqueó esta app", o el error dice que Firestore no está habilitado, no sigas: hay que asociar el programa al proyecto de Google Cloud `parksanjoseph`, y dejar la pantalla de consentimiento **en producción**. En modo de prueba, el permiso vence a los 7 días y el envío se detiene.

## Si algo falla

- **Se cae la aplicación:** abre el Excel más reciente.
- **No se pudo hacer la copia:** llega un correo que lo dice, con el error.
- **Un lunes no llega nada:** revisa **Ejecuciones** en Apps Script.
- **Hay menos registros que la semana anterior:** el correo lo advierte en rojo. La aplicación nunca borra datos, así que es señal de un problema.

## Restaurar una copia

En Apps Script, elige la función `restaurarCopia` y toca **Ejecutar**. Usa la copia más reciente de la carpeta. Para usar otra, agrega antes la propiedad `COPIA` con el ID del archivo `.json` (lo que va entre `/d/` y `/view` en su enlace).

- Solo escribe si la base está vacía. Si tiene información distinta a la copia, no cambia nada.
- Para restaurar en otro proyecto de Firebase, agrega la propiedad `PROYECTO` con su ID.
- Las cuentas autorizadas (`admins`) no están en la copia: se vuelven a crear como en [BASE_DE_DATOS.md](BASE_DE_DATOS.md).
- El programa solo puede abrir copias que él mismo creó. Un `.json` descargado del correo no lo puede leer aunque lo subas a Drive.

## Cambiar el programa

El código está en `frontend/respaldo/` y usa las mismas reglas de cobro que la app. Desde `frontend/`, `npm run build:respaldo` genera `respaldo/Codigo.gs`, que se vuelve a pegar en Apps Script. `npm run test:bd` lo prueba contra el emulador, incluida la restauración.
