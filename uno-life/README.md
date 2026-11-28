# UNO LIFE — integración local

## Qué está conectado en esta entrega

UNO LIFE se carga desde `index.html` mediante cuatro scripts independientes. No utiliza Firebase, no escribe en Firestore y no reemplaza las monedas anteriores del juego.

- Billetera individual por UID anónimo de Firebase si está disponible; si no, crea un ID local persistente.
- Efectivo, cuenta bancaria individual y movimientos locales con partida doble.
- Seis bancos comerciales y tres bancos centrales ficticios.
- Depósitos, retiros y cambio de banco. Al cambiar se pierde el saldo bancario y se cancelan las tarjetas anteriores; el efectivo queda intacto.
- Franja UNO LIFE dentro de la tienda del Club con iconos de efectivo, banco y tarjetas. Los artículos antiguos conservan sus monedas y precios.
- Seis tarjetas: Débito Básica/Plus y Crédito Clásica/Oro/Platino/Black. Compra con Diamantes, máximo cinco, emisión, principal, bloqueo, cancelación, compras con tarjeta, reintegros y pago de resumen.
- Puntaje crediticio inicial 600; los créditos requieren ingresos registrados y puntaje mínimo.
- 30 empresas NPC distribuidas en Norte, Costa y Sur, de distintos tamaños y valuaciones.
- Diez empleos legales con salarios por jornada.
- Ocho tipos de encargos ficticios clandestinos que aparecen con baja frecuencia y se comunican por mensajes NPC.
- Comercios fundados por el jugador y guardados solo en localStorage. Clientes IA locales generan ventas mientras el jugador está fuera, con tope de ocho horas y elección de efectivo, banco o tarjeta (la tarjeta deposita en la cuenta bancaria asociada).
- Verificación narrativa de ingresos bancarios altos (desde UNO$ 20.000). El efectivo no activa esa verificación.
- Negocios legales o turbios y una operación ficticia de regularización con comisión y probabilidad de fallo; no representa instrucciones reales.
- Chat local con agente NPC para explicar el origen de ingresos. Las respuestas son simuladas por reglas; no es un servicio de IA remota.

## Cómo probar

Con Node.js 18 o superior:

```bash
node uno-life/tests/economy-engine.test.cjs
```

Resultado esperado: **18/18 pruebas superadas**.

Para probar visualmente:
1. Actualizá el repositorio con la rama integrada.
2. Abrí el juego mediante un servidor local o GitHub Pages.
3. Entrá a Tienda del Club.
4. En la franja verde aparecerán 💵 Efectivo, 🏦 Banco, 💳 Tarjetas y el botón UNO Banco.
5. Abrí UNO Banco, elegí un banco, postuláte a un trabajo y cobrá tu primera jornada.
6. Con Diamantes, emití una tarjeta de débito. Para crédito primero registrá ingresos suficientes.
7. En Empresas podés revisar las 30 empresas y fundar un comercio local. Procesá clientes IA o esperá el ciclo offline.

## Archivos

- `uno-economy-config.js`: bancos y configuración.
- `uno-economy-engine.js`: billetera, ledger y tarjetas.
- `uno-life-world.js`: catálogo de empresas y trabajos.
- `uno-life-ui.js`: interfaz, tiendas NPC, trabajos y mensajes.
- `tests/economy-engine.test.cjs`: 17 pruebas.
- `../backups/index-2026-11-28-pre-uno-life-ui-integration.html`: respaldo de `index.html` anterior a la integración.

## Importante: modo local

Esta economía es local y editable desde el navegador. No sincroniza el dinero entre dispositivos y no puede impedir que alguien manipule su almacenamiento. El modo local tampoco permite que una tienda abierta en un dispositivo reciba clientes en el dispositivo de otro jugador. Los clientes son NPC locales, tal como se pidió para los comercios desconectados.

Las compras de cosméticos, partidas, ranking, objetos, TCG y monedas históricas permanecen en los sistemas anteriores: esta integración no las migra ni las descuenta. El panel UNO LIFE usa UNO$ para sus propias operaciones.
