/* UNO! CLUB — UNO LIFE / FASE 0
 * Configuración local. No contiene credenciales ni conexión a Firebase.
 */
(function (root) {
  "use strict";
  const config = Object.freeze({
    schemaVersion: 1,
    currency: "UNO$",
    minorUnit: 100,
    initialCashCents: 0,
    initialBankCents: 0,
    maxOfflineAccrualMs: 8 * 60 * 60 * 1000,
    maxTransactionCents: 100000000000,
    maxLedgerEntries: 5000,
    storagePrefix: "uno_life_economy_v1:",
    migration: Object.freeze({
      strategy: "fresh",
      importLegacyBalances: false,
      preserveLegacyGameData: true
    }),
    centralBanks: Object.freeze([
      { id: "central-fenix", name: "Banco Central Fénix", role: "central", region: "Norte", description: "Institución monetaria ficticia de referencia." },
      { id: "central-marea", name: "Banco Central Marea", role: "central", region: "Costa", description: "Institución monetaria ficticia de referencia." },
      { id: "central-aurora", name: "Banco Central Aurora", role: "central", region: "Sur", description: "Institución monetaria ficticia de referencia." }
    ]),
    commercialBanks: Object.freeze([
      { id: "fenix", name: "Fénix Banco", tier: "estandar", monthlyFeeCents: 0, transferFeeBps: 0, savingsRateBps: 180, description: "Cuenta sencilla, sin mantenimiento." },
      { id: "marea", name: "Marea Financiera", tier: "comercio", monthlyFeeCents: 2500, transferFeeBps: 0, savingsRateBps: 240, description: "Pensado para comercios y transferencias." },
      { id: "aurora", name: "Aurora Bank", tier: "premium", monthlyFeeCents: 12000, transferFeeBps: 0, savingsRateBps: 320, description: "Servicios premium y ahorro mejorado." },
      { id: "condor", name: "Cóndor Cooperativo", tier: "cooperativo", monthlyFeeCents: 500, transferFeeBps: 0, savingsRateBps: 210, description: "Banco cooperativo para nuevos clientes." },
      { id: "delta", name: "Delta Capital", tier: "inversion", monthlyFeeCents: 8000, transferFeeBps: 5, savingsRateBps: 280, description: "Orientado a inversores y empresas." },
      { id: "estrella", name: "Estrella Popular", tier: "popular", monthlyFeeCents: 0, transferFeeBps: 10, savingsRateBps: 150, description: "Cuenta popular con servicios básicos." }
    ])
  });
  root.UNO_ECONOMY_CONFIG = config;
  if (typeof module !== "undefined" && module.exports) module.exports = config;
})(typeof globalThis !== "undefined" ? globalThis : this);
