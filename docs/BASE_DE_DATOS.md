# Base de datos única

Todos los dispositivos leen y escriben en Firestore, y solo entra una cuenta autorizada. Reemplaza los datos que antes quedaban en cada navegador.

## Activarla (una sola vez)

En la [consola de Firebase](https://console.firebase.google.com/project/parksanjoseph), **antes** de publicar el sitio:

1. **Authentication > Método de acceso:** habilita Google.
2. **Authentication > Configuración > Dominios autorizados:** agrega `camiloleon.github.io`.
3. **Firestore Database > Reglas:** reemplaza todo por el contenido de [`firestore.rules`](../firestore.rules) y publica. Si no existe la base de datos, créala en modo de producción.
4. **Firestore Database > Datos:** crea la colección `admins`, con un documento por cada persona que va a entrar. El ID del documento es su correo de Google, en minúsculas. Agrega un campo cualquiera, por ejemplo `activo: true`.
5. Abre la app e ingresa con Google.

Si aparece **Falta un ajuste en Firebase**, las reglas publicadas no son las de `firestore.rules`: repite el paso 3. Si aparece **Esta cuenta no tiene acceso**, falta el documento del paso 4.

Para quitarle el acceso a alguien, borra su documento de `admins`.

## Versión anterior

Al publicar, la versión anterior del sitio queda en `/Parking/anterior/`. Lee los datos que cada navegador guardaba, así que sirve para consultarlos. La página "Más" de la app nueva también los descarga. Para volver atrás del todo, restaura en `gh-pages` el commit `621d84d`.

## Cómo se guardan los datos

Todo está bajo `parqueaderos/san-joseph/`:

| Colección | Qué guarda |
|---|---|
| `puestos` (1 a 20) | Contrato activo |
| `clientes` | Nombre, cédula y teléfono |
| `vehiculos` (ID = placa) | Tipo, color, dueño y contrato activo |
| `contratos` | Cliente, vehículo, puesto, fechas, precios, cambios de puesto, qué pago cubre cada cuota, llaves entregadas y devueltas, y las cámaras que el cliente puede ver (`camaras`) |
| `camaras` | Nombre, QR, puestos que ve y enlace de video, si existe |
| `pagos` | Cuota, valor, fecha, medio de pago y anulación |
| `gastos` | Fecha, categoría, valor y anulación |
| `deudas` | A quién, valor de la cuota, número de cuotas, primera fecha y cuotas pagadas antes de usar la app |
| `abonos` | Pagos de esas deudas, con fecha, medio de pago y anulación |
| `ajustes` | `cobro`: la cuenta o llave que se agrega a los recordatorios de WhatsApp. `contacto`: el celular al que un cliente avisa su retiro |
| `accesos` (ID = correo) | Qué cliente ve cada cuenta de Google, y si sigue activa |
| `invitaciones` (ID = código secreto) | Cliente, vencimiento y si ya se usó o se anuló |
| `registros` (ID = código secreto) | Puesto, precios y vencimiento de un enlace de registro; los datos que escribió el cliente y si avisó el pago |
| `retiros` (ID = contrato) | Día en que el cliente pidió irse, y si lo canceló |

Reglas que mantienen los datos coherentes:

- Cada operación es una transacción: se guarda completa o no se guarda.
- Un puesto tiene un solo contrato activo, y un vehículo también.
- Una cuota se cobra una sola vez, aunque dos dispositivos lo intenten al tiempo.
- Un cliente activo puede pagar por adelantado hasta 12 meses (o 31 días), sin saltarse cuotas. Conservan el valor cobrado aunque después suba el precio. Si sale antes de usarlas, la app avisa cuánto sobra; para devolverlo se anula el pago.
- Nada se borra. Los contratos terminan; los pagos, los gastos y los abonos se anulan con un motivo. `firestore.rules` lo exige.
- Una salida no puede tener fecha futura. Si se registró por error, se deshace mientras el puesto y el carro sigan libres.
- `ajustes/tarifas` guarda los cambios generales de precio, cada uno con su fecha de vigencia. Al guardarlo se agrega el precio a cada contrato activo; las cuotas que empezaron antes conservan su valor.
- Al editar un solo contrato, un precio nuevo rige desde el día en que se cambia. Lo que ya se debía conserva su valor, salvo que se pida corregirlo.
- Los gastos y los pagos llevan fecha de hoy o del último año.
- Las cuotas, la mora y los totales se calculan a partir de contratos y pagos. No se guardan aparte.
- Se paga por adelantado: una cuota vence el día en que empieza el período que cubre. A un cliente en particular se le puede permitir pagar al terminar (`pagaAlFinal`), con el nombre del socio que lo aprobó (`aprobadoPor`), desde **Editar** en la ficha del puesto.

Las colecciones de la versión anterior (`puestos`, `gastos`, `novedades` y `config` en la raíz) quedan de solo lectura.

## Copia semanal

Cada lunes llega por correo un resumen con la copia de seguridad. Ver [RESPALDO_SEMANAL.md](RESPALDO_SEMANAL.md).

## Acceso de los clientes

1. En la ficha del puesto, un administrador pulsa **Invitar al cliente** y envía el enlace por WhatsApp. Sirve una vez y vence en 7 días.
2. El cliente lo abre, entra con Google y queda unido a su registro. Ve su puesto, sus cuotas, sus pagos y cómo pagar.
3. Si se va, pide el retiro con la fecha. El pedido aparece en **Por resolver** a todos los administradores.
4. Un administrador registra la salida al recibir la llave. Solo eso termina el contrato. También puede registrarla sin que el cliente la pida.

Al recibir un carro hay dos opciones: registrarlo el administrador o enviar un enlace para que se registre el cliente. Con el enlace, el cliente ve el valor según su vehículo, escribe sus datos y avisa que pagó. Eso no crea ningún contrato ni pago. Aparece en **Por resolver**, y un administrador revisa los datos, confirma si llegó la plata y acepta. Al aceptar se crean juntos el contrato, el pago y el acceso de esa cuenta.

La cédula la escribe el cliente. Si ya es de otra persona, la app exige confirmar que es la misma antes de unir las cuentas.

Una cuenta de Google se une a un solo cliente. Quien tiene dos carros los ve juntos si ambos se recibieron con la misma cédula. Las reglas solo entregan al cliente sus propios registros. No ve pagos anulados, puestos, cámaras, gastos ni deudas. Sí podría leer la nota de su salida, porque está en su contrato.

El acceso sigue después de la salida, para que consulte lo que quedó debiendo. Se cierra con **Quitar acceso**, en la ficha del puesto o en la del cliente que ya salió.

## Desarrollo

Desde `frontend/`:

- `npm test`: reglas de negocio.
- `npm run test:bd`: operaciones y reglas de seguridad contra el emulador (requiere Java 21).
- `npm run demo`: la app con datos inventados en memoria, sin Firebase. `npm run build:demo` la compila en `dist-demo/`.
- `npm run dev:local`: la app contra el emulador. Inícialo antes, en la raíz del repositorio, con `npx firebase-tools@15 emulators:start --only auth,firestore --project parksanjoseph`.

## Cámaras

Cada cámara se guarda una vez, con todos los puestos que ve. Al compartirla, el cliente también ve los puestos vecinos. Queda pendiente quitarle el acceso cuando sale, o cuando pasa a un puesto que esa cámara no ve. Una cámara puede tener un enlace `https://` de video en vivo, que se muestra dentro de la app. Las cámaras son Vimtag 8310 (2.5K) y en el parqueadero no hay computador, así que se ven en la app Canny Cam, que es la que se usa para configurarlas.

Lo que se sabe (diciembre de 2026, sin probar con las cámaras del parqueadero):

- Canny Cam permite compartir una cámara con otra persona ([notas de la versión](https://apps.apple.com/us/app/canny-cam/id1533623272)). No se encontró documentación de un enlace, un reproductor o una API para mostrar el video en otra página. Soporte: support@cannycam.net.
- En la app Vimtag, la cámara tiene una clave de invitado que se puede desactivar. Falta confirmar si Canny Cam la ofrece ([manual del P1](https://www.manualslib.com/manual/1397545/Vimtag-P1.html)).
- Para ver el video en la app hace falta un equipo encendido en la misma red de las cámaras, que convierta la señal a un formato que el navegador entienda y la publique con clave.
- Algunas Vimtag entregan ONVIF y RTSP, pero la dirección del video [cambia en cada conexión](https://github.com/home-assistant/core/issues/161942): hay que pedirla por ONVIF cada vez.
- Otras no tienen RTSP ni ONVIF. Para la CP3 hay una [integración no oficial](https://github.com/Elleukappa/vimtag-mipc) de Home Assistant.

Una [lista de usuarios](https://www.ispyconnect.com/camera/vimtag) registra RTSP para la 8310, con una dirección del tipo que cambia. Apunta al camino de ONVIF, pero hay que confirmarlo con una cámara antes de comprar un equipo.
