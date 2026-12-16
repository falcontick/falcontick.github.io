/* FalconTick free trading calculators — pure maths, no tracking, runs in your browser. */
(function (root) {
  "use strict";
  var C = {};

  /* 1. Position size: how many units so that hitting the stop loses exactly the risk amount */
  C.positionSize = function (balance, riskPct, entry, stop) {
    var riskAmount = balance * riskPct / 100;
    var perUnit = Math.abs(entry - stop);
    if (!(balance > 0) || !(riskPct > 0) || !(entry > 0) || !(stop > 0) || perUnit === 0) return null;
    var units = riskAmount / perUnit;
    return { riskAmount: riskAmount, perUnitRisk: perUnit, units: units,
             positionValue: units * entry, pctOfAccount: units * entry / balance * 100,
             stopDistancePct: perUnit / entry * 100 };
  };

  /* 2. Forex: pip value and lot size. Account currency USD.
     pairType: "xxxusd" (EUR/USD), "usdxxx" (USD/JPY: needs price), "cross" (EUR/GBP: needs quote->USD rate) */
  C.pipSize = function (isJpy) { return isJpy ? 0.01 : 0.0001; };
  C.pipValuePerLot = function (pairType, isJpy, price, quoteToUsd) {
    var pip = C.pipSize(isJpy), units = 100000, inQuote = pip * units;
    if (pairType === "xxxusd") return inQuote;
    if (pairType === "usdxxx") return price > 0 ? inQuote / price : null;
    if (pairType === "cross") return quoteToUsd > 0 ? inQuote * quoteToUsd : null;
    return null;
  };
  C.forexLots = function (balance, riskPct, stopPips, pipValuePerLot) {
    if (!(balance > 0) || !(riskPct > 0) || !(stopPips > 0) || !(pipValuePerLot > 0)) return null;
    var riskAmount = balance * riskPct / 100;
    var lots = riskAmount / (stopPips * pipValuePerLot);
    return { riskAmount: riskAmount, lots: lots, miniLots: lots * 10, microLots: lots * 100,
             units: lots * 100000, pipValueAtSize: lots * pipValuePerLot };
  };

  /* 3. Risk / reward */
  C.riskReward = function (side, entry, stop, target) {
    if (!(entry > 0) || !(stop > 0) || !(target > 0)) return null;
    var risk = side === "long" ? entry - stop : stop - entry;
    var reward = side === "long" ? target - entry : entry - target;
    if (risk <= 0) return { error: side === "long" ? "Stop must be below entry for a long." : "Stop must be above entry for a short." };
    if (reward <= 0) return { error: side === "long" ? "Target must be above entry for a long." : "Target must be below entry for a short." };
    var r = reward / risk;
    return { risk: risk, reward: reward, ratio: r, breakevenWinRate: 100 / (1 + r),
             riskPct: risk / entry * 100, rewardPct: reward / entry * 100 };
  };

  /* 4. Liquidation price — isolated margin, linear USDT perpetual, simplified (fees and funding ignored) */
  C.liquidation = function (side, entry, leverage, mmrPct) {
    if (!(entry > 0) || !(leverage >= 1) || !(mmrPct >= 0)) return null;
    var mmr = mmrPct / 100, im = 1 / leverage;
    if (mmr >= im) return { error: "Maintenance margin is higher than your initial margin — the position would be liquidated at once." };
    var price = side === "long" ? entry * (1 - im + mmr) : entry * (1 + im - mmr);
    return { price: price, movePct: Math.abs(price - entry) / entry * 100, initialMarginPct: im * 100 };
  };

  /* 5. Crypto spot profit / loss with fees on both sides */
  C.cryptoProfit = function (invest, buyPrice, sellPrice, feePct) {
    if (!(invest > 0) || !(buyPrice > 0) || !(sellPrice > 0) || !(feePct >= 0)) return null;
    var f = feePct / 100;
    var coins = invest * (1 - f) / buyPrice;
    var proceeds = coins * sellPrice * (1 - f);
    var profit = proceeds - invest;
    return { coins: coins, proceeds: proceeds, profit: profit, roiPct: profit / invest * 100,
             fees: invest * f + coins * sellPrice * f,
             breakevenPrice: buyPrice / Math.pow(1 - f, 2) };
  };

  /* 6. Compound interest with monthly contributions (added at the end of each month).
     Compounding n times a year is turned into an equivalent monthly rate. */
  C.compound = function (principal, monthly, ratePct, years, perYear) {
    if (!(principal >= 0) || !(monthly >= 0) || !(years > 0) || years > 100 || !(perYear > 0) || !isFinite(ratePct) || ratePct <= -100) return null;
    if (principal === 0 && monthly === 0) return null;
    var r = ratePct / 100, m = Math.pow(1 + r / perYear, perYear / 12) - 1;
    var bal = principal, paid = principal, rows = [], months = Math.round(years * 12);
    for (var i = 1; i <= months; i++) {
      bal = bal * (1 + m) + monthly; paid += monthly;
      if (i % 12 === 0 || i === months) rows.push({ year: Math.ceil(i / 12), balance: bal, paid: paid, interest: bal - paid });
    }
    return { balance: bal, paid: paid, interest: bal - paid, monthlyRatePct: m * 100, rows: rows };
  };

  if (typeof module !== "undefined" && module.exports) module.exports = C; else root.FTCalc = C;
})(this);
