/* Pruebas automatizadas FASE 0 — ejecutar: node uno-life/tests/economy-engine.test.cjs */
"use strict";
const assert = require("node:assert/strict");
const config = require("../uno-economy-config.js");
global.UNO_ECONOMY_CONFIG = config;
const Economy = require("../uno-economy-engine.js");
const world = require("../uno-life-world.js");

class MemoryStorage {
  constructor(seed) { this.data = new Map(Object.entries(seed || {})); }
  getItem(key) { return this.data.has(key) ? this.data.get(key) : null; }
  setItem(key, value) { this.data.set(key, String(value)); }
}
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; process.stdout.write("✓ " + name + "\n"); }
  catch (error) { process.stderr.write("✗ " + name + "\n" + error.stack + "\n"); process.exitCode = 1; }
}
function make(playerId, storage) { return Economy.create({ playerId, storage }); }
function expectCode(fn, code) { assert.throws(fn, e => e && e.code === code); }

test("crea billetera fresh en cero e ignora balances heredados", () => {
  const storage = new MemoryStorage({
    uno_club_points: "999999", uno_plus_balance: "888888", uno_capital_ether: "777777"
  });
  const a = make("pepe", storage);
  assert.deepEqual(a.getBalance(), { currency: "UNO$", cashCents: 0, bankCents: 0, totalCents: 0, selectedBankId: null });
  assert.equal(a.snapshot().migration.importedLegacyBalances, false);
  assert.equal(a.snapshot().migration.strategy, "fresh");
});
test("cada jugador tiene almacenamiento y saldo independiente", () => {
  const storage = new MemoryStorage();
  const pepe = make("pepe", storage), pablo = make("pablo", storage);
  pepe.receive(25000, { method: "cash", idempotencyKey: "pay-pepe" });
  assert.equal(pepe.getBalance().cashCents, 25000);
  assert.equal(pablo.getBalance().cashCents, 0);
});
test("apertura de banco y depósito/retiro conservan el total", () => {
  const a = make("deposit-test", new MemoryStorage());
  a.openAccount("fenix");
  a.receive(100000, { method: "cash", idempotencyKey: "salary-1" });
  a.deposit(40000, "deposit-1");
  assert.equal(a.getBalance().cashCents, 60000);
  assert.equal(a.getBalance().bankCents, 40000);
  a.withdraw(10000, "withdraw-1");
  assert.equal(a.getBalance().cashCents, 70000);
  assert.equal(a.getBalance().bankCents, 30000);
  assert.equal(a.audit().ok, true);
});
test("rechaza pagos sin elegir método cuando se usa choice", () => {
  const a = make("choice-test", new MemoryStorage());
  expectCode(() => a.receive(1000, { method: "choice", idempotencyKey: "missing-choice" }), "PAYMENT_CHOICE_REQUIRED");
});
test("bloquea saldo insuficiente", () => {
  const a = make("insufficient-test", new MemoryStorage());
  expectCode(() => a.spend(100, { method: "cash", idempotencyKey: "too-much" }), "INSUFFICIENT_FUNDS");
});
test("idempotencia impide cobrar dos veces", () => {
  const a = make("idempotency-test", new MemoryStorage());
  const first = a.receive(5000, { method: "cash", idempotencyKey: "salary-once" });
  const second = a.receive(5000, { method: "cash", idempotencyKey: "salary-once" });
  assert.equal(first.duplicate, false);
  assert.equal(second.duplicate, true);
  assert.equal(a.getBalance().cashCents, 5000);
});
test("cambiar de banco elimina saldo bancario y conserva efectivo", () => {
  const a = make("switch-test", new MemoryStorage());
  a.openAccount("fenix");
  a.receive(20000, { method: "cash", idempotencyKey: "cash-income" });
  a.deposit(15000, "deposit-before-switch");
  a.switchBank("marea", true, "switch-1");
  assert.equal(a.getBalance().cashCents, 5000);
  assert.equal(a.getBalance().bankCents, 0);
  assert.equal(a.getBalance().selectedBankId, "marea");
  assert.equal(a.ledger().some(tx => tx.type === "bank_switch"), true);
});
test("cambio de banco requiere confirmación y un banco distinto", () => {
  const a = make("switch-guard-test", new MemoryStorage());
  a.openAccount("fenix");
  expectCode(() => a.switchBank("marea", false, "no-confirm"), "CONFIRMATION_REQUIRED");
  expectCode(() => a.switchBank("fenix", true, "same"), "SAME_BANK");
});
test("libro contable conserva partida doble", () => {
  const a = make("ledger-test", new MemoryStorage());
  a.openAccount("delta");
  a.receive(10000, { method: "cash", idempotencyKey: "cash-in" });
  a.deposit(2500, "deposit");
  a.spend(1000, { method: "cash", idempotencyKey: "purchase" });
  assert.equal(a.audit().ok, true);
});
test("repetir el mismo cambio de banco no lo ejecuta dos veces", () => {
  const a = make("switch-retry-test", new MemoryStorage());
  a.openAccount("fenix");
  a.receive(5000, { method: "cash", idempotencyKey: "switch-retry-income" });
  a.deposit(2000, "switch-retry-deposit");
  a.switchBank("marea", true, "switch-retry-key");
  const retry = a.switchBank("marea", true, "switch-retry-key");
  assert.equal(retry.selectedBankId, "marea");
  assert.equal(a.getBalance().cashCents, 3000);
  assert.equal(a.getBalance().bankCents, 0);
});
test("el cambio cancela tarjetas previas y registra saldos perdidos", () => {
  const storage = new MemoryStorage();
  const a = make("card-switch-test", storage);
  a.openAccount("fenix");
  const storageKey = "uno_life_economy_v1:" + encodeURIComponent("card-switch-test");
  const raw = JSON.parse(storage.getItem(storageKey));
  raw.bankCents = 3000;
  raw.cards = [{ id: "debit-1", balanceCents: 1500, status: "active" }];
  storage.setItem(storageKey, JSON.stringify(raw));
  const account = make("card-switch-test", storage);
  account.switchBank("delta", true, "card-switch-key");
  assert.equal(account.snapshot().cards[0].balanceCents, 0);
  assert.equal(account.snapshot().cards[0].status, "cancelled");
  assert.equal(account.audit().ok, true);
});
test("tiendas desconectadas tienen un límite de tiempo calculable", () => {
  const a = make("offline-test", new MemoryStorage());
  const cap = config.maxOfflineAccrualMs;
  assert.equal(a.capOfflineElapsed(1000, 1000 + cap * 3), cap);
  assert.equal(a.capOfflineElapsed(1000, 900), 0);
});


test("tarjeta débito paga desde banco y devuelve cashback", () => {
  const a = make("debit-cashback", new MemoryStorage());
  a.openAccount("fenix");
  a.receive(100000, { method: "cash", idempotencyKey: "income" });
  a.deposit(100000, "deposit");
  a.issueCard({ id: "debit-plus", name: "Débito Plus", kind: "debit", cashbackBps: 100 }, "issue");
  const card = a.snapshot().cards[0];
  a.payWithCard(card.id, 10000, "purchase", "Compra de prueba");
  assert.equal(a.getBalance().bankCents, 90100);
  assert.equal(a.audit().ok, true);
});
test("crédito exige puntaje e ingreso y calcula límite", () => {
  const a = make("credit-eligibility", new MemoryStorage());
  a.openAccount("fenix");
  expectCode(() => a.issueCard({ id: "gold", kind: "credit", requiredScore: 650, incomeMultiplier: 2 }, "nope"), "CREDIT_SCORE_LOW");
  a.receiveSalary(100000, { method: "cash", idempotencyKey: "salary-1" });
  assert.equal(a.snapshot().monthlyIncomeCents, 100000);
  a.issueCard({ id: "classic", kind: "credit", requiredScore: 550, incomeMultiplier: 1, cashbackBps: 50 }, "classic");
  const card = a.snapshot().cards[0];
  assert.equal(card.limitCents, 100000);
  a.payWithCard(card.id, 10000, "credit-purchase");
  assert.equal(a.snapshot().cards[0].balanceCents, 10000);
  assert.equal(a.getBalance().bankCents, 50);
});
test("tarjeta bloqueada no permite compras", () => {
  const a = make("blocked-card", new MemoryStorage());
  a.openAccount("fenix");
  a.issueCard({ id: "debit", kind: "debit" }, "issue");
  const card = a.snapshot().cards[0];
  a.setCardStatus(card.id, "blocked");
  expectCode(() => a.payWithCard(card.id, 100, "blocked-purchase"), "CARD_NOT_ACTIVE");
});
test("reintentar una compra con tarjeta no duplica el cobro", () => {
  const a = make("card-idempotency", new MemoryStorage());
  a.openAccount("fenix");
  a.receive(50000, { method: "cash", idempotencyKey: "in" });
  a.deposit(50000, "dep");
  a.issueCard({ id: "debit", kind: "debit" }, "issue");
  const card = a.snapshot().cards[0];
  a.payWithCard(card.id, 5000, "same-purchase");
  a.payWithCard(card.id, 5000, "same-purchase");
  assert.equal(a.getBalance().bankCents, 45000);
});
test("cambiar de banco cancela deuda de tarjetas antiguas sin dejar deuda huérfana", () => {
  const storage = new MemoryStorage();
  const a = make("credit-bank-switch", storage);
  a.openAccount("fenix");
  a.receiveSalary(100000, { method: "cash", idempotencyKey: "salary" });
  a.issueCard({ id: "classic", kind: "credit", requiredScore: 550, incomeMultiplier: 1 }, "issue");
  const card = a.snapshot().cards[0];
  a.payWithCard(card.id, 5000, "purchase");
  assert.equal(a.snapshot().loansCents, 5000);
  a.switchBank("marea", true, "switch-credit");
  assert.equal(a.snapshot().loansCents, 0);
  assert.equal(a.snapshot().cards[0].balanceCents, 0);
  assert.equal(a.snapshot().cards[0].status, "cancelled");
  assert.equal(a.audit().ok, true);
});
test("catálogo local ofrece 30 empresas, 10 empleos y encargos ficticios", () => {
  assert.equal(world.companies.length, 30);
  assert.equal(world.legalJobs.length, 10);
  assert.equal(world.undergroundJobs.length, 8);
  assert.equal(new Set(world.companies.map(x => x.region)).size, 3);
});
process.stdout.write("\n" + passed + "/18 pruebas superadas.\n");
