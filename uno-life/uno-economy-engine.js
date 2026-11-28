/* UNO! CLUB — UNO LIFE / motor económico local FASE 0
 * Motor aislado: no modifica partidas, ranking, UNOcoins ni inventario.
 * No usa Firebase. Los datos viven en el almacenamiento local del dispositivo.
 */
(function (root, build) {
  "use strict";
  const api = build(root.UNO_ECONOMY_CONFIG || null);
  root.UNOClubEconomy = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (providedConfig) {
  "use strict";

  const DEFAULT_CONFIG = {
    schemaVersion: 1, currency: "UNO$", minorUnit: 100,
    initialCashCents: 0, initialBankCents: 0,
    maxOfflineAccrualMs: 8 * 60 * 60 * 1000,
    maxTransactionCents: 100000000000, maxLedgerEntries: 5000,
    storagePrefix: "uno_life_economy_v1:",
    migration: { strategy: "fresh", importLegacyBalances: false, preserveLegacyGameData: true },
    centralBanks: [],
    commercialBanks: []
  };
  const CONFIG = providedConfig || DEFAULT_CONFIG;
  const BANKS = [...(CONFIG.commercialBanks || [])];
  const CENTRAL_BANKS = [...(CONFIG.centralBanks || [])];
  const VALID_METHODS = new Set(["cash", "bank"]);
  const now = () => Date.now();

  class EconomyError extends Error {
    constructor(code, message) { super(message); this.name = "EconomyError"; this.code = code; }
  }
  const fail = (code, message) => { throw new EconomyError(code, message); };
  const asCents = value => {
    if (!Number.isSafeInteger(value) || value <= 0 || value > CONFIG.maxTransactionCents) {
      fail("INVALID_AMOUNT", "El importe debe ser un entero positivo en centavos.");
    }
    return value;
  };
  const cleanPlayerId = value => {
    const id = String(value == null ? "" : value).trim();
    if (!id || id.length > 128) fail("INVALID_PLAYER", "Se necesita un identificador de jugador válido.");
    return id;
  };
  const clone = value => JSON.parse(JSON.stringify(value));

  function create(options) {
    const opts = options || {};
    const playerId = cleanPlayerId(opts.playerId);
    const storage = opts.storage || (typeof localStorage !== "undefined" ? localStorage : null);
    const storageKey = CONFIG.storagePrefix + encodeURIComponent(playerId);
    const memory = new Map();

    function readRaw() {
      if (storage && typeof storage.getItem === "function") return storage.getItem(storageKey);
      return memory.has(storageKey) ? memory.get(storageKey) : null;
    }
    function writeRaw(value) {
      if (storage && typeof storage.setItem === "function") storage.setItem(storageKey, value);
      else memory.set(storageKey, value);
    }

    function makeFreshAccount() {
      const stamp = now();
      return {
        schemaVersion: CONFIG.schemaVersion,
        playerId,
        currency: CONFIG.currency,
        createdAt: stamp,
        updatedAt: stamp,
        migration: { strategy: "fresh", completedAt: stamp, importedLegacyBalances: false },
        selectedBankId: null,
        cashCents: CONFIG.initialCashCents,
        bankCents: CONFIG.initialBankCents,
        cards: [],
        savingsCents: 0,
        loansCents: 0,
        reputation: { legal: 0, business: 0, underground: 0 },
        ledger: [],
        transactionIds: [],
        offline: { lastSeenAt: stamp, accruedThrough: stamp }
      };
    }

    function validateAccount(account) {
      if (!account || account.playerId !== playerId || account.currency !== CONFIG.currency) {
        fail("CORRUPT_ACCOUNT", "La cuenta local no coincide con el jugador o la moneda.");
      }
      for (const key of ["cashCents", "bankCents", "savingsCents", "loansCents"]) {
        if (!Number.isSafeInteger(account[key]) || account[key] < 0) fail("CORRUPT_BALANCE", "Se detectó un saldo inválido: " + key);
      }
      if (!Array.isArray(account.ledger) || !Array.isArray(account.transactionIds) || !Array.isArray(account.cards)) {
        fail("CORRUPT_ACCOUNT", "La estructura de la cuenta está incompleta.");
      }
      return account;
    }

    function load() {
      const raw = readRaw();
      if (!raw) {
        const fresh = makeFreshAccount();
        save(fresh);
        return fresh;
      }
      let parsed;
      try { parsed = JSON.parse(raw); }
      catch (_) { fail("CORRUPT_JSON", "No se pudo leer la cuenta local."); }
      return validateAccount(parsed);
    }
    function save(account) {
      account.updatedAt = now();
      writeRaw(JSON.stringify(account));
      return clone(account);
    }

    function accountName(kind) {
      if (kind === "cash") return "player:" + playerId + ":cash";
      if (kind === "bank") return "player:" + playerId + ":bank";
      if (kind === "savings") return "player:" + playerId + ":savings";
      if (kind.startsWith("system:")) return kind;
      fail("INVALID_ACCOUNT", "Cuenta contable no permitida.");
    }

    function applyEntries(account, entries) {
      for (const entry of entries) {
        if (entry.account === accountName("cash")) account.cashCents += entry.amountCents;
        else if (entry.account === accountName("bank")) account.bankCents += entry.amountCents;
        else if (entry.account === accountName("savings")) account.savingsCents += entry.amountCents;
      }
      for (const key of ["cashCents", "bankCents", "savingsCents"]) {
        if (!Number.isSafeInteger(account[key]) || account[key] < 0) fail("INSUFFICIENT_FUNDS", "Saldo insuficiente para completar la operación.");
      }
    }

    function post(account, details) {
      const id = String(details.idempotencyKey || "").trim();
      if (!id || id.length > 160) fail("IDEMPOTENCY_REQUIRED", "Cada movimiento necesita una clave única.");
      if (account.transactionIds.includes(id)) {
        return { duplicate: true, account: clone(account), transaction: account.ledger.find(x => x.id === id) || null };
      }
      const entries = details.entries;
      if (!Array.isArray(entries) || entries.length < 2) fail("INVALID_JOURNAL", "El movimiento necesita al menos dos asientos.");
      let total = 0;
      for (const entry of entries) {
        if (!entry || !Number.isSafeInteger(entry.amountCents) || entry.amountCents === 0) fail("INVALID_JOURNAL", "Asiento contable inválido.");
        if (!String(entry.account || "").startsWith("system:") &&
            ![accountName("cash"), accountName("bank"), accountName("savings")].includes(entry.account)) {
          fail("INVALID_ACCOUNT", "El movimiento intenta modificar una cuenta ajena.");
        }
        total += entry.amountCents;
      }
      if (total !== 0) fail("UNBALANCED_JOURNAL", "La partida doble no está balanceada.");
      const next = clone(account);
      applyEntries(next, entries);
      const tx = {
        id, type: String(details.type || "movement"),
        description: String(details.description || "Movimiento UNO LIFE").slice(0, 180),
        amountCents: Number.isSafeInteger(details.amountCents) ? details.amountCents : 0,
        method: details.method || null,
        createdAt: now(),
        entries: clone(entries),
        metadata: details.metadata ? clone(details.metadata) : {}
      };
      next.ledger.push(tx);
      if (next.ledger.length > CONFIG.maxLedgerEntries) next.ledger.splice(0, next.ledger.length - CONFIG.maxLedgerEntries);
      next.transactionIds.push(id);
      if (next.transactionIds.length > CONFIG.maxLedgerEntries * 2) next.transactionIds.splice(0, next.transactionIds.length - CONFIG.maxLedgerEntries * 2);
      save(next);
      return { duplicate: false, account: clone(next), transaction: clone(tx) };
    }

    function resolveMethod(method, choice) {
      const selected = method === "choice" ? choice : method;
      if (!VALID_METHODS.has(selected)) fail("PAYMENT_CHOICE_REQUIRED", "Elegí efectivo o cuenta bancaria para completar el cobro.");
      return selected;
    }

    function requireBank(account) {
      if (!account.selectedBankId) fail("BANK_REQUIRED", "Primero tenés que abrir una cuenta en un banco.");
    }

    function snapshot() { return clone(load()); }
    function getBanks() { return { central: clone(CENTRAL_BANKS), commercial: clone(BANKS) }; }
    function getBalance() {
      const a = load();
      return { currency: CONFIG.currency, cashCents: a.cashCents, bankCents: a.bankCents, totalCents: a.cashCents + a.bankCents, selectedBankId: a.selectedBankId };
    }
    function openAccount(bankId, idempotencyKey) {
      const a = load();
      const bank = BANKS.find(x => x.id === bankId);
      if (!bank) fail("UNKNOWN_BANK", "Ese banco comercial no está disponible.");
      if (a.selectedBankId) fail("ACCOUNT_ALREADY_OPEN", "Ya tenés una cuenta. Usá cambiar de banco para reemplazarla.");
      a.selectedBankId = bankId;
      const id = idempotencyKey || "open:" + playerId + ":" + bankId;
      const tx = {
        id, type: "account_opened", description: "Apertura de cuenta en " + bank.name,
        amountCents: 0, method: null, createdAt: now(), entries: [], metadata: { bankId }
      };
      if (!a.transactionIds.includes(id)) { a.transactionIds.push(id); a.ledger.push(tx); }
      save(a);
      return snapshot();
    }
    function switchBank(bankId, confirmation, idempotencyKey) {
      if (confirmation !== true) fail("CONFIRMATION_REQUIRED", "El cambio de banco requiere confirmación explícita.");
      const a = load();
      const bank = BANKS.find(x => x.id === bankId);
      if (!bank) fail("UNKNOWN_BANK", "Ese banco comercial no está disponible.");
      const id = idempotencyKey || "switch:" + playerId + ":" + a.selectedBankId + ":" + bankId + ":" + now();
      if (a.transactionIds.includes(id)) return snapshot();
      if (!a.selectedBankId) fail("BANK_REQUIRED", "No hay un banco anterior para cambiar.");
      if (a.selectedBankId === bankId) fail("SAME_BANK", "Ya pertenecés a ese banco.");
      const oldBankId = a.selectedBankId;
      const lostBank = a.bankCents;
      const lostCards = a.cards.reduce((sum, card) => sum + (Number.isSafeInteger(card.balanceCents) && card.balanceCents > 0 ? card.balanceCents : 0), 0);
      const entries = [];
      if (lostBank > 0) entries.push({ account: accountName("bank"), amountCents: -lostBank }, { account: "system:bank_switch_loss", amountCents: lostBank });
      for (const card of a.cards) {
        if (Number.isSafeInteger(card.balanceCents) && card.balanceCents > 0) {
          entries.push(
            { account: "system:card_balance_loss", amountCents: card.balanceCents },
            { account: "system:card_balance_source", amountCents: -card.balanceCents }
          );
          card.balanceCents = 0;
        }
        card.status = "cancelled";
        card.cancelledAt = now();
        card.cancelReason = "bank_switch";
      }
      if (entries.length) {
        const sum = entries.reduce((v, e) => v + e.amountCents, 0);
        if (sum !== 0) fail("UNBALANCED_JOURNAL", "No se pudo registrar la pérdida de saldo de tarjetas.");
        applyEntries(a, entries.filter(e => e.account !== "system:card_balance_loss"));
      }
      a.selectedBankId = bankId;
      a.ledger.push({
        id, type: "bank_switch", description: "Cambio de " + oldBankId + " a " + bankId,
        amountCents: -(lostBank + lostCards), method: null, createdAt: now(),
        entries: entries, metadata: { oldBankId, newBankId: bankId, lostBankCents: lostBank, lostCardBalancesCents: lostCards, cashPreservedCents: a.cashCents }
      });
      a.transactionIds.push(id);
      save(a);
      return snapshot();
    }
    function move(amountCents, from, to, type, description, idempotencyKey, metadata) {
      const amount = asCents(amountCents);
      if (from === to) fail("SAME_ACCOUNT", "El origen y destino no pueden ser iguales.");
      if (from === "bank" || to === "bank" || from === "savings" || to === "savings") requireBank(load());
      const entries = [
        { account: accountName(from), amountCents: -amount },
        { account: accountName(to), amountCents: amount }
      ];
      return post(load(), { idempotencyKey, entries, type, description, amountCents: amount, metadata });
    }
    function deposit(amountCents, idempotencyKey) {
      return move(amountCents, "cash", "bank", "deposit", "Depósito de efectivo", idempotencyKey);
    }
    function withdraw(amountCents, idempotencyKey) {
      return move(amountCents, "bank", "cash", "withdrawal", "Retiro de efectivo", idempotencyKey);
    }
    function receive(amountCents, options) {
      const opts = options || {};
      const a = load();
      const method = resolveMethod(opts.method || "choice", opts.choice);
      if (method === "bank") requireBank(a);
      const amount = asCents(amountCents);
      const target = method;
      return post(a, {
        idempotencyKey: opts.idempotencyKey,
        type: opts.type || "income",
        description: opts.description || "Ingreso UNO LIFE",
        amountCents: amount,
        method,
        metadata: opts.metadata,
        entries: [
          { account: "system:" + (opts.source || "income"), amountCents: -amount },
          { account: accountName(target), amountCents: amount }
        ]
      });
    }
    function spend(amountCents, options) {
      const opts = options || {};
      const a = load();
      const method = resolveMethod(opts.method || "choice", opts.choice);
      if (method === "bank") requireBank(a);
      const amount = asCents(amountCents);
      return post(a, {
        idempotencyKey: opts.idempotencyKey,
        type: opts.type || "purchase",
        description: opts.description || "Compra UNO LIFE",
        amountCents: -amount,
        method,
        metadata: opts.metadata,
        entries: [
          { account: accountName(method), amountCents: -amount },
          { account: "system:" + (opts.destination || "merchant"), amountCents: amount }
        ]
      });
    }
    function transferBetweenOwnBalances(amountCents, from, to, idempotencyKey) {
      if (!["cash", "bank"].includes(from) || !["cash", "bank"].includes(to)) fail("INVALID_TRANSFER", "Solo se permiten transferencias entre efectivo y cuenta propia.");
      return move(amountCents, from, to, "internal_transfer", "Transferencia entre efectivo y banco", idempotencyKey);
    }
    function ledger(options) {
      const a = load();
      const opts = options || {};
      const limit = Math.max(1, Math.min(200, Number(opts.limit) || 50));
      return clone(a.ledger.slice(-limit).reverse());
    }
    function format(cents) {
      if (!Number.isSafeInteger(cents)) fail("INVALID_AMOUNT", "Importe inválido.");
      return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2 }).format(cents / CONFIG.minorUnit).replace("ARS", CONFIG.currency);
    }
    function capOfflineElapsed(lastSeenAt, currentTime) {
      const last = Number(lastSeenAt);
      const current = Number(currentTime == null ? now() : currentTime);
      if (!Number.isFinite(last) || !Number.isFinite(current) || current <= last) return 0;
      return Math.min(current - last, CONFIG.maxOfflineAccrualMs);
    }
    function markSeen(timestamp) {
      const a = load();
      const current = Number(timestamp == null ? now() : timestamp);
      const elapsedMs = capOfflineElapsed(a.offline.lastSeenAt, current);
      a.offline.lastSeenAt = current;
      a.offline.accruedThrough = current;
      save(a);
      return { elapsedMs, capped: elapsedMs >= CONFIG.maxOfflineAccrualMs, account: snapshot() };
    }
    function audit() {
      const a = load();
      const errors = [];
      if (a.cashCents < 0 || a.bankCents < 0 || a.savingsCents < 0) errors.push("negative_balance");
      for (const tx of a.ledger) {
        if (tx.entries.length && tx.entries.reduce((sum, entry) => sum + entry.amountCents, 0) !== 0) errors.push("unbalanced:" + tx.id);
      }
      if (new Set(a.transactionIds).size !== a.transactionIds.length) errors.push("duplicate_transaction_ids");
      return { ok: errors.length === 0, errors, ledgerEntries: a.ledger.length, currency: CONFIG.currency, storageMode: "local-only" };
    }

    return Object.freeze({
      playerId, currency: CONFIG.currency, getBanks, snapshot, getBalance, openAccount, switchBank,
      deposit, withdraw, receive, spend, transferBetweenOwnBalances, ledger, format, markSeen,
      capOfflineElapsed, audit,
      errors: Object.freeze({
        EconomyError,
        is: error => error instanceof EconomyError
      })
    });
  }

  return Object.freeze({ create, config: CONFIG, EconomyError });
});
