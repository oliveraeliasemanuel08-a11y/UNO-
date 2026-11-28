# UNO LIFE — FASE 0 (motor económico local)

## Alcance de esta entrega

Esta fase incorpora únicamente la base local de UNO$:
- billetera de efectivo y cuenta bancaria individual por identificador de jugador;
- catálogo inicial de 3 bancos centrales ficticios y 6 bancos comerciales seleccionables;
- depósitos y retiros entre efectivo y cuenta;
- cobros y pagos con selección explícita de efectivo o banco;
- libro de movimientos con partida doble e idempotencia;
- cambio de banco: el saldo bancario anterior se pierde, el efectivo se conserva y los instrumentos de tarjeta previos quedan cancelados si existen;
- migración **fresh**: no importa saldos antiguos de UNOcoins, Diamantes, Éter, Nébula ni Póker;
- límite temporal para futuras simulaciones de tiendas desconectadas (máximo 8 horas por período de ausencia).

No se modifica `index.html`, Firebase, las reglas de Firestore, las partidas, el ranking, las tiendas actuales ni los objetos comprados. UNOcoins y los demás balances antiguos permanecen intactos y separados.

## Archivos

- `uno-economy-config.js`: bancos, moneda, límites y política fresh.
- `uno-economy-engine.js`: motor independiente, sin Firebase.
- `tests/economy-engine.test.cjs`: pruebas automatizadas con Node.
- `README.md`: esta documentación.

## Pruebas

Con Node.js 18 o superior:

```bash
node uno-life/tests/economy-engine.test.cjs
```

Las pruebas cubren billeteras fresh, aislamiento por jugador, depósitos/retiros, selección de método, fondos insuficientes, idempotencia, cambio de banco, partida doble y límite offline.

## Integración futura

En una página web, cargar en este orden:

```html
<script src="uno-life/uno-economy-config.js"></script>
<script src="uno-life/uno-economy-engine.js"></script>
```

Luego crear el servicio del jugador:

```js
const economy = UNOClubEconomy.create({ playerId: "ID_LOCAL_DEL_JUGADOR" });
```

Métodos principales:
- `economy.getBanks()`
- `economy.snapshot()`
- `economy.getBalance()`
- `economy.openAccount("fenix")`
- `economy.receive(125000, { method: "choice", choice: "bank", idempotencyKey: "salario:contrato-1:dia-1" })`
- `economy.deposit(5000, "deposito:operacion-1")`
- `economy.withdraw(2500, "retiro:operacion-1")`
- `economy.spend(1000, { method: "cash", idempotencyKey: "compra:pedido-1" })`
- `economy.switchBank("marea", true, "cambio:solicitud-1")`
- `economy.ledger({ limit: 50 })`
- `economy.audit()`

Los importes se expresan en centavos enteros: `125000` representa `UNO$ 1.250,00`.

## Limitaciones deliberadas

Modo local significa que el jugador puede modificar el almacenamiento desde el navegador o restaurar copias antiguas. No hay protección antifraude real, sincronización multidispositivo ni economía compartida entre usuarios. El motor evita errores accidentales y duplicaciones dentro del mismo almacenamiento, pero no equivale a un backend bancario seguro.

Las tarjetas se modelarán en la siguiente fase; FASE 0 deja preparado el historial y la cancelación de tarjetas anteriores al cambiar de banco. El motor no genera intereses, salarios ni ingresos de tiendas todavía: esas funciones pertenecen a fases posteriores.

## Respaldo

Antes de comenzar se creó `backups/index-2026-11-28-pre-uno-life-fase-0.html`, copia íntegra del `index.html` de 962.532 caracteres (blob original `408432d274c9fe660324dc1beb7360294cae25f5`).
