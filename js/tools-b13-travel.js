// ToolKaro Batch 13 — Travel & daily life.
// Every tool registers a render function plus a pure `logic` value
// (callable, with helpers attached) so smoke tests can verify known
// answers without the DOM. Original code, no external assets.
// Date logic uses ONLY dates the user types in — never a hidden today.
// All fares and rates are user inputs; nothing is invented.
(function () {
  "use strict";

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function fmtNum(n) { var r = round2(n); return String(r); }
  function inr(n) { return "₹" + round2(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }); }
  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }
  function tableHTML(headers, rows) {
    return '<table class="inv-table"><thead><tr>' + headers.map(function (h) { return "<th>" + TK.esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + rows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + TK.esc(String(c == null ? "" : c)) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }
  function formula(lines) {
    return '<p class="note">' + lines.map(function (l) { return TK.esc(l); }).join("<br>") + "</p>";
  }

  // Split `total` in proportion to `units`, rounded to paise, with the
  // rounding residual added to the largest share so shares sum exactly.
  function splitByUnits(total, units) {
    var sum = units.reduce(function (a, b) { return a + b; }, 0);
    var shares = units.map(function (u) { return round2(total * u / sum); });
    var diff = round2(total - shares.reduce(function (a, b) { return a + b; }, 0));
    if (diff !== 0 && shares.length) {
      var idx = 0;
      units.forEach(function (u, i) { if (u > units[idx]) idx = i; });
      shares[idx] = round2(shares[idx] + diff);
    }
    return shares;
  }

  // ── Dates (explicit user input only, UTC to avoid TZ drift) ──
  function parseISODate(s, label) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s == null ? "" : s).trim());
    if (!m) throw new Error((label || "Date") + " must be a date in YYYY-MM-DD form — pick it in the date box.");
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
      throw new Error((label || "Date") + " is not a real calendar date — check the day and month.");
    }
    return d;
  }
  function isoOf(d) { return d.toISOString().slice(0, 10); }
  function addDaysISO(iso, n) { var d = parseISODate(iso); d.setUTCDate(d.getUTCDate() + n); return isoOf(d); }
  function diffDays(fromISO, toISO) {
    return Math.round((parseISODate(toISO) - parseISODate(fromISO)) / 86400000);
  }
  function prettyDate(iso) {
    return parseISODate(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }

  // ── Times ──
  function parseTime(s, label) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(s == null ? "" : s).trim());
    if (!m || +m[1] > 23 || +m[2] > 59) throw new Error((label || "Time") + " must be a 24-hour time like 08:30.");
    return (+m[1]) * 60 + (+m[2]);
  }
  function fmtTime(totalMinutes) {
    var t = Math.round(totalMinutes);
    var dayOffset = Math.floor(t / 1440);
    var mins = ((t % 1440) + 1440) % 1440;
    var hh = String(Math.floor(mins / 60)).padStart(2, "0");
    var mm = String(mins % 60).padStart(2, "0");
    return { time: hh + ":" + mm, dayOffset: dayOffset };
  }

  function parseLines(text, label) {
    if (text == null || String(text).trim() === "") throw new Error("Add at least one line for " + label + ".");
    return String(text).split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean);
  }

  // ═══════════════ 1. Bus Pass Cost Calculator ═══════════════
  function busPass(input) {
    input = input || {};
    var passPrice = Number(input.passPrice), fare = Number(input.singleFare);
    var tripsPerDay = Number(input.tripsPerDay), days = Number(input.travelDays);
    if (!isFinite(passPrice) || passPrice <= 0) throw new Error("Monthly pass price must be more than 0 — enter the price printed on the pass, for example 1200.");
    if (!isFinite(fare) || fare <= 0) throw new Error("Single ticket fare must be more than 0 — enter what one ride costs you, for example 25.");
    if (!isFinite(tripsPerDay) || Math.floor(tripsPerDay) !== tripsPerDay || tripsPerDay < 1 || tripsPerDay > 10) throw new Error("Trips per day must be a whole number between 1 and 10.");
    if (!isFinite(days) || Math.floor(days) !== days || days < 1 || days > 31) throw new Error("Travel days in the month must be a whole number between 1 and 31.");
    var totalTrips = tripsPerDay * days;
    var payPerRide = round2(fare * totalTrips);
    var saving = round2(payPerRide - passPrice);
    return {
      totalTrips: totalTrips, payPerRideCost: payPerRide, passPrice: round2(passPrice),
      saving: saving, cheaper: saving > 0 ? "pass" : (saving < 0 ? "pay-per-ride" : "equal"),
      breakEvenTrips: Math.ceil(passPrice / fare),
      costPerTripOnPass: round2(passPrice / totalTrips),
      costPerDayOnPass: round2(passPrice / days)
    };
  }
  TK.register("bus-pass-cost-calculator", function (root) {
    TK.calcTool(root, [
      { id: "passPrice", label: "Monthly bus pass price (₹)", def: 1200, min: 0, step: "any" },
      { id: "singleFare", label: "Single ticket fare (₹) — what one ride costs you", def: 25, min: 0, step: "any" },
      { id: "tripsPerDay", label: "Trips per travel day", def: 2, min: 1, step: 1 },
      { id: "travelDays", label: "Travel days in the month", def: 20, min: 1, step: 1 }
    ], function (v) {
      var r = busPass(v);
      var verdict = r.cheaper === "pass" ? "The pass is cheaper — it saves you " + inr(r.saving) + " this month."
        : r.cheaper === "pay-per-ride" ? "Paying per ride is cheaper — the pass would cost you " + inr(-r.saving) + " extra this month."
        : "Both cost exactly the same this month.";
      return '<p class="big">' + TK.esc(verdict) + "</p>" +
        statGrid([["Pay-per-ride total", inr(r.payPerRideCost)], ["Pass price", inr(r.passPrice)], ["Trips in the month", r.totalTrips], ["Break-even trips", r.breakEvenTrips], ["Cost per trip on the pass", inr(r.costPerTripOnPass)], ["Cost per travel day on the pass", inr(r.costPerDayOnPass)]]) +
        formula(["Formula: pay-per-ride = single fare × trips per day × travel days = ₹" + fmtNum(v.singleFare) + " × " + v.tripsPerDay + " × " + v.travelDays + " = " + inr(r.payPerRideCost) + ".",
          "Break-even trips = pass price ÷ single fare, rounded up = " + r.breakEvenTrips + " trips — ride at least that many times and the pass pays for itself.",
          "Assumption: every trip costs the same single fare you entered, and the pass covers all of them. If some trips use a cheaper stage fare, enter an average fare."]);
    });
  }, makeLogic(busPass, { busPass: busPass }));

  // ═══════════════ 2. Fuel Cost Trip Splitter ═══════════════
  // Differentiated from fuel-cost-calculator: that tool only totals a
  // trip's fuel cost. This one ALLOCATES a cost between passengers by
  // the distance each person actually travelled, times an optional
  // share weight (e.g. driver weight 0.5 if the group agrees).
  function tripFuelCost(input) {
    input = input || {};
    var d = Number(input.distanceKm), m = Number(input.mileageKmPerLitre), p = Number(input.pricePerLitre);
    if (!isFinite(d) || d <= 0) throw new Error("Distance must be more than 0 km.");
    if (!isFinite(m) || m <= 0) throw new Error("Mileage must be more than 0 km per litre.");
    if (!isFinite(p) || p <= 0) throw new Error("Fuel price must be more than 0 ₹ per litre.");
    var litres = round2(d / m);
    return { litres: litres, fuelCost: round2(litres * p) };
  }
  function splitFuel(input) {
    input = input || {};
    var totalCost = Number(input.totalCost);
    var extra = input.extraCosts == null ? 0 : Number(input.extraCosts);
    if (!isFinite(totalCost) || totalCost <= 0) throw new Error("Trip cost to split must be more than 0 — enter the fuel bill, or use the distance helper in the notes to work it out.");
    if (!isFinite(extra) || extra < 0) throw new Error("Extra costs (toll, parking) must be 0 or more.");
    var people = input.passengers;
    if (!Array.isArray(people) || !people.length) throw new Error("Add at least one passenger with the distance they travelled.");
    var parsed = people.map(function (p, i) {
      var name = String(p && p.name != null ? p.name : "").trim();
      if (!name) throw new Error("Passenger " + (i + 1) + " has no name.");
      var km = Number(p.km);
      if (!isFinite(km) || km <= 0) throw new Error("Distance travelled by " + name + " must be more than 0 km — enter the km they were in the car for.");
      var w = p.weight == null || p.weight === "" ? 1 : Number(p.weight);
      if (!isFinite(w) || w <= 0) throw new Error("Share weight for " + name + " must be more than 0 — use 1 for a normal share.");
      return { name: name, km: km, weight: w, units: round2(km * w * 100) / 100 };
    });
    var total = round2(totalCost + extra);
    var shares = splitByUnits(total, parsed.map(function (p) { return p.units; }));
    var rows = parsed.map(function (p, i) { return { name: p.name, km: p.km, weight: p.weight, units: p.units, share: shares[i] }; });
    return { totalToSplit: total, rows: rows };
  }
  function parsePassengers(text) {
    return parseLines(text, "passengers").map(function (line) {
      var parts = line.split(",").map(function (s) { return s.trim(); });
      if (parts.length < 2) throw new Error("Each passenger line needs at least: Name, km travelled — for example \"Asha, 100, 1\".");
      return { name: parts[0], km: Number(parts[1]), weight: parts[2] == null || parts[2] === "" ? 1 : Number(parts[2]) };
    });
  }
  TK.register("fuel-cost-trip-splitter", function (root) {
    var wrap = TK.el('<div class="b13-tool">' +
      '<p class="note">The Fuel Cost Calculator only totals a trip. This tool <strong>splits</strong> a trip cost between passengers by the distance each person actually travelled — someone dropped off halfway pays for half the road — times an optional share weight (use 0.5 for the driver if your group agrees the driver pays less).</p>' +
      '<label class="fld"><span>Trip fuel cost to split (₹)</span><input type="number" class="f-total" value="1800" min="0" step="any"></label>' +
      '<label class="fld"><span>Extra shared costs — toll + parking (₹)</span><input type="number" class="f-extra" value="0" min="0" step="any"></label>' +
      '<label class="fld"><span>Passengers — one per line: Name, km they travelled, share weight (optional, default 1)</span>' +
      '<textarea class="f-people" rows="4">Asha, 100, 1\nRavi, 100, 1\nMeera, 50, 1</textarea></label>' +
      '<p class="note">No fuel bill yet? Fuel cost = distance ÷ mileage × price per litre — e.g. 300 km ÷ 15 km/l × ₹105 = ₹2,100. Enter that as the trip cost.</p>' +
      '<div class="b13-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b13-out");
    function run() {
      try {
        var r = splitFuel({ totalCost: parseFloat(wrap.querySelector(".f-total").value), extraCosts: parseFloat(wrap.querySelector(".f-extra").value), passengers: parsePassengers(wrap.querySelector(".f-people").value) });
        out.innerHTML = statGrid([["Total to split", inr(r.totalToSplit)], ["Passengers", r.rows.length]]) +
          tableHTML(["Passenger", "Km travelled", "Weight", "Share units (km × weight)", "Pays"], r.rows.map(function (x) { return [x.name, fmtNum(x.km), fmtNum(x.weight), fmtNum(x.units), inr(x.share)]; })) +
          formula(["Formula: share = total to split × (your km × your weight) ÷ everyone's (km × weight). Shares are rounded to paise and the few-paise rounding difference goes to the largest share, so the shares add up exactly to the total."]);
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelectorAll("input,textarea").forEach(function (el) { el.addEventListener("input", run); el.addEventListener("change", run); });
    run();
  }, makeLogic(splitFuel, { splitFuel: splitFuel, tripFuelCost: tripFuelCost, parsePassengers: parsePassengers }));

  // ═══════════════ 3. Distance Fare Estimator ═══════════════
  function estimateFare(input) {
    input = input || {};
    var d = Number(input.distanceKm), base = Number(input.baseFare), perKm = Number(input.perKmRate);
    var minFare = input.minimumFare == null ? 0 : Number(input.minimumFare);
    var waitMin = input.waitingMinutes == null ? 0 : Number(input.waitingMinutes);
    var waitRate = input.waitingRatePerMinute == null ? 0 : Number(input.waitingRatePerMinute);
    var toll = input.toll == null ? 0 : Number(input.toll);
    if (!isFinite(d) || d <= 0) throw new Error("Distance must be more than 0 km.");
    if (!isFinite(base) || base < 0) throw new Error("Base fare must be 0 or more — enter the flag-fall / starting fare from your operator's rate card.");
    if (!isFinite(perKm) || perKm < 0) throw new Error("Per-km rate must be 0 or more — enter the rate from your operator's rate card.");
    if (!isFinite(minFare) || minFare < 0) throw new Error("Minimum fare must be 0 or more.");
    if (!isFinite(waitMin) || waitMin < 0) throw new Error("Waiting minutes must be 0 or more.");
    if (!isFinite(waitRate) || waitRate < 0) throw new Error("Waiting charge per minute must be 0 or more.");
    if (!isFinite(toll) || toll < 0) throw new Error("Toll / other fixed charges must be 0 or more.");
    var distanceCharge = round2(base + perKm * d);
    var appliedMinimum = distanceCharge < minFare;
    var meterFare = appliedMinimum ? round2(minFare) : distanceCharge;
    var waitingCharge = round2(waitMin * waitRate);
    return {
      distanceCharge: distanceCharge, meterFare: meterFare, appliedMinimum: appliedMinimum,
      waitingCharge: waitingCharge, toll: round2(toll), total: round2(meterFare + waitingCharge + toll)
    };
  }
  TK.register("distance-fare-estimator", function (root) {
    TK.calcTool(root, [
      { id: "distanceKm", label: "Distance (km)", def: 10, min: 0, step: "any" },
      { id: "baseFare", label: "Base / starting fare (₹) — from your operator's rate card", def: 30, min: 0, step: "any" },
      { id: "perKmRate", label: "Rate per km (₹) — from your operator's rate card", def: 15, min: 0, step: "any" },
      { id: "minimumFare", label: "Minimum fare (₹)", def: 100, min: 0, step: "any" },
      { id: "waitingMinutes", label: "Waiting time (minutes)", def: 10, min: 0, step: "any" },
      { id: "waitingRatePerMinute", label: "Waiting charge per minute (₹)", def: 2, min: 0, step: "any" },
      { id: "toll", label: "Toll / other fixed charges (₹)", def: 0, min: 0, step: "any" }
    ], function (v) {
      var r = estimateFare(v);
      return '<p class="big">Estimated fare: <strong>' + inr(r.total) + "</strong></p>" +
        statGrid([["Base + distance charge", inr(r.distanceCharge)], ["Meter fare after minimum", inr(r.meterFare)], ["Waiting charge", inr(r.waitingCharge)], ["Toll / fixed", inr(r.toll)]]) +
        formula(["Formula: meter fare = max(minimum fare, base fare + per-km rate × distance) = max(₹" + fmtNum(v.minimumFare) + ", ₹" + fmtNum(v.baseFare) + " + ₹" + fmtNum(v.perKmRate) + " × " + fmtNum(v.distanceKm) + " km) = " + inr(r.meterFare) + (r.appliedMinimum ? " (the minimum fare applied)" : "") + ".",
          "Total = meter fare + waiting minutes × waiting rate + toll = " + inr(r.meterFare) + " + " + inr(r.waitingCharge) + " + " + inr(r.toll) + " = " + inr(r.total) + ".",
          "Every rate here is one YOU typed in — this tool invents no taxi or auto fares. Copy the rates from your city operator, app quote or rate card. Night or luggage charges are not included unless you add them to the toll / fixed field."]);
    });
  }, makeLogic(estimateFare, { estimateFare: estimateFare }));

  // ═══════════════ 4. Travel Time Planner ═══════════════
  function journeyMinutes(input) {
    input = input || {};
    var d = Number(input.distanceKm), speed = Number(input.avgSpeedKmh);
    var stops = input.stops == null ? 0 : Number(input.stops);
    var stopMin = input.stopMinutes == null ? 0 : Number(input.stopMinutes);
    var buffer = input.bufferMinutes == null ? 0 : Number(input.bufferMinutes);
    if (!isFinite(d) || d <= 0) throw new Error("Distance must be more than 0 km.");
    if (!isFinite(speed) || speed <= 0) throw new Error("Average speed must be more than 0 km/h — use a realistic average including traffic, not the top speed.");
    if (!isFinite(stops) || Math.floor(stops) !== stops || stops < 0 || stops > 50) throw new Error("Number of stops must be a whole number between 0 and 50.");
    if (!isFinite(stopMin) || stopMin < 0) throw new Error("Minutes per stop must be 0 or more.");
    if (!isFinite(buffer) || buffer < 0) throw new Error("Buffer minutes must be 0 or more.");
    var travel = round2(d / speed * 60);
    var stopTotal = round2(stops * stopMin);
    return { travelMinutes: travel, stopMinutesTotal: stopTotal, bufferMinutes: buffer, journeyMinutes: round2(travel + stopTotal), totalWithBuffer: round2(travel + stopTotal + buffer) };
  }
  function planTravel(input) {
    var j = journeyMinutes(input);
    var depart = parseTime(input.departTime, "Departure time");
    var arr = fmtTime(depart + j.journeyMinutes);
    return Object.assign({}, j, { departTime: fmtTime(depart).time, arrivalTime: arr.time, arrivalDayOffset: arr.dayOffset });
  }
  function latestDeparture(input) {
    var j = journeyMinutes(input);
    var arriveBy = parseTime(input.arriveByTime, "Arrive-by time");
    var dep = fmtTime(arriveBy - j.totalWithBuffer);
    return Object.assign({}, j, { leaveByTime: dep.time, leaveByDayOffset: dep.dayOffset });
  }
  TK.register("travel-time-planner", function (root) {
    var wrap = TK.el('<div class="b13-tool">' +
      '<label class="fld"><span>Distance (km)</span><input type="number" class="f-d" value="120" min="0" step="any"></label>' +
      '<label class="fld"><span>Average speed (km/h) — realistic, including traffic</span><input type="number" class="f-speed" value="60" min="0" step="any"></label>' +
      '<label class="fld"><span>Number of stops</span><input type="number" class="f-stops" value="2" min="0" step="1"></label>' +
      '<label class="fld"><span>Minutes per stop</span><input type="number" class="f-stopmin" value="10" min="0" step="any"></label>' +
      '<label class="fld"><span>Buffer for delays (minutes)</span><input type="number" class="f-buffer" value="15" min="0" step="any"></label>' +
      '<label class="fld"><span>Departure time (24-hour)</span><input type="time" class="f-depart" value="08:00"></label>' +
      '<label class="fld"><span>Or: I must arrive by (24-hour)</span><input type="time" class="f-arriveby" value="11:00"></label>' +
      '<div class="b13-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b13-out");
    function vals() {
      return { distanceKm: parseFloat(wrap.querySelector(".f-d").value), avgSpeedKmh: parseFloat(wrap.querySelector(".f-speed").value), stops: parseFloat(wrap.querySelector(".f-stops").value), stopMinutes: parseFloat(wrap.querySelector(".f-stopmin").value), bufferMinutes: parseFloat(wrap.querySelector(".f-buffer").value) };
    }
    function run() {
      try {
        var v = vals();
        var p = planTravel(Object.assign({}, v, { departTime: wrap.querySelector(".f-depart").value }));
        var l = latestDeparture(Object.assign({}, v, { arriveByTime: wrap.querySelector(".f-arriveby").value }));
        out.innerHTML = '<p class="big">Leave at <strong>' + TK.esc(p.departTime) + '</strong>, reach at <strong>' + TK.esc(p.arrivalTime) + (p.arrivalDayOffset ? " (+" + p.arrivalDayOffset + " day)" : "") + "</strong></p>" +
          statGrid([["Driving time (min)", fmtNum(p.travelMinutes)], ["Stops total (min)", fmtNum(p.stopMinutesTotal)], ["Journey total (min)", fmtNum(p.journeyMinutes)], ["With buffer (min)", fmtNum(p.totalWithBuffer)], ["Latest departure to arrive by " + TK.esc(wrap.querySelector(".f-arriveby").value), l.leaveByTime + (l.leaveByDayOffset ? " (" + l.leaveByDayOffset + " day)" : "")]]) +
          formula(["Formula: driving minutes = distance ÷ average speed × 60 = " + fmtNum(v.distanceKm) + " ÷ " + fmtNum(v.avgSpeedKmh) + " × 60 = " + fmtNum(p.travelMinutes) + " min. Journey = driving + stops × minutes per stop. The buffer is spare time on top — the latest-departure answer counts it, the arrival answer does not spend it."]);
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", run); el.addEventListener("change", run); });
    run();
  }, makeLogic(planTravel, { planTravel: planTravel, latestDeparture: latestDeparture, journeyMinutes: journeyMinutes }));

  // ═══════════════ 5. Packing Checklist Maker ═══════════════
  // Transparent quantity rules (also shown on the tool page):
  // tops = laundry ? min(days,4) : days; bottoms = ceil(tops/2);
  // underwear = laundry ? min(days+1,5) : days+1; socks pairs = bottoms;
  // sleepwear = days<=3 ? 1 : 2; then event/weather extras at qty 1.
  function packingList(input) {
    input = input || {};
    var days = Number(input.days);
    if (!isFinite(days) || Math.floor(days) !== days || days < 1 || days > 60) throw new Error("Trip days must be a whole number between 1 and 60.");
    var formal = input.formalEvents == null ? 0 : Number(input.formalEvents);
    if (!isFinite(formal) || Math.floor(formal) !== formal || formal < 0 || formal > 20) throw new Error("Formal events must be a whole number between 0 and 20.");
    var laundry = !!input.laundry, cold = !!input.cold, rain = !!input.rain, swim = !!input.swim;
    var tops = laundry ? Math.min(days, 4) : days;
    var bottoms = Math.ceil(tops / 2);
    var underwear = laundry ? Math.min(days + 1, 5) : days + 1;
    var items = [
      { item: "Tops / shirts", qty: tops }, { item: "Bottoms (trousers, jeans, skirts)", qty: bottoms },
      { item: "Underwear sets", qty: underwear }, { item: "Socks (pairs)", qty: bottoms },
      { item: "Sleepwear sets", qty: days <= 3 ? 1 : 2 },
      { item: "Charger + cable", qty: 1 }, { item: "Toiletries kit", qty: 1 }, { item: "Medicines you take daily", qty: 1 }
    ];
    if (formal > 0) items.push({ item: "Formal outfits", qty: formal }, { item: "Formal shoes (pairs)", qty: 1 });
    if (cold) items.push({ item: "Warm jacket", qty: 1 }, { item: "Thermal tops", qty: bottoms });
    if (rain) items.push({ item: "Rain jacket", qty: 1 }, { item: "Umbrella", qty: 1 }, { item: "Waterproof shoe covers / spare shoes", qty: 1 });
    if (swim) items.push({ item: "Swimsuit", qty: 1 }, { item: "Quick-dry towel", qty: 1 });
    var totalItems = items.reduce(function (a, x) { return a + x.qty; }, 0);
    var text = items.map(function (x) { return "[ ] " + x.item + " × " + x.qty; }).join("\n");
    return { items: items, totalItems: totalItems, text: text };
  }
  function yes(v) { return v === "yes"; }
  TK.register("packing-checklist-maker", function (root) {
    TK.calcTool(root, [
      { id: "days", label: "Trip days", def: 5, min: 1, step: 1 },
      { id: "laundry", label: "Laundry available during the trip?", type: "select", def: "no", options: [{ v: "no", t: "No" }, { v: "yes", t: "Yes" }] },
      { id: "cold", label: "Cold weather expected?", type: "select", def: "no", options: [{ v: "no", t: "No" }, { v: "yes", t: "Yes" }] },
      { id: "rain", label: "Rain expected?", type: "select", def: "yes", options: [{ v: "no", t: "No" }, { v: "yes", t: "Yes" }] },
      { id: "formalEvents", label: "Formal events (meetings, functions)", def: 1, min: 0, step: 1 },
      { id: "swim", label: "Swimming planned?", type: "select", def: "no", options: [{ v: "no", t: "No" }, { v: "yes", t: "Yes" }] }
    ], function (v) {
      var r = packingList({ days: v.days, laundry: yes(v.laundry), cold: yes(v.cold), rain: yes(v.rain), swim: yes(v.swim), formalEvents: v.formalEvents });
      return '<p class="big"><strong>' + r.totalItems + " items</strong> to pack — tick each one off as it goes in the bag, then print this page if you want a paper copy</p>" +
        r.items.map(function (x) { return '<label style="display:block;margin:4px 0"><input type="checkbox"> ' + TK.esc(x.item) + " × " + x.qty + "</label>"; }).join("") +
        formula(["Quantity rules: tops = trip days (capped at 4 if you have laundry), bottoms = half the tops rounded up, underwear = days + 1 (capped at 5 with laundry), socks = one pair per bottom, sleepwear = 1 set up to 3 days, then 2. Weather and event extras are 1 each. Adjust for your own habits — this is a starting sheet, not a rulebook."]);
    });
  }, makeLogic(packingList, { packingList: packingList }));

  // ═══════════════ 6. Weather Clothing Guide Maker ═══════════════
  // Transparent thresholds, user-entered weather only — no live data.
  function clothingGuide(input) {
    input = input || {};
    var temp = Number(input.tempC);
    if (!isFinite(temp) || temp < -50 || temp > 60) throw new Error("Temperature must be between -50 and 60 °C — type the forecast temperature for where you are going.");
    var condition = String(input.condition || "dry").toLowerCase();
    if (["dry", "rain", "snow"].indexOf(condition) < 0) throw new Error("Condition must be dry, rain or snow — pick the forecast condition.");
    var wind = input.windKmh == null ? 0 : Number(input.windKmh);
    if (!isFinite(wind) || wind < 0 || wind > 300) throw new Error("Wind speed must be between 0 and 300 km/h.");
    var humidity = input.humidityPct == null ? 60 : Number(input.humidityPct);
    if (!isFinite(humidity) || humidity < 0 || humidity > 100) throw new Error("Humidity must be between 0 and 100%.");
    // Feels-like temperature: wind chill (Environment Canada formula)
    // in the cold, Rothfusz heat index in the heat. The clothing band
    // is chosen from the feels-like value, not the raw thermometer.
    var feels = temp;
    if (temp <= 10 && wind > 4.8) { var vp = Math.pow(wind, 0.16); feels = 13.12 + 0.6215 * temp - 11.37 * vp + 0.3965 * temp * vp; }
    else if (temp >= 27) {
      var T = temp * 9 / 5 + 32, R = humidity;
      var hiF = -42.379 + 2.04901523 * T + 10.14333127 * R - 0.22475541 * T * R - 0.00683783 * T * T - 0.05481717 * R * R + 0.00122874 * T * T * R + 0.00085282 * T * R * R - 0.00000199 * T * T * R * R;
      feels = (hiF - 32) * 5 / 9;
    }
    feels = Math.round(feels * 10) / 10;
    temp = feels;
    var band, layers;
    if (temp >= 35) { band = "Very hot"; layers = ["Cotton or linen top", "Breathable, loose bottoms", "Sun cap or hat"]; }
    else if (temp >= 30) { band = "Hot"; layers = ["Light cotton top", "Light bottoms or shorts", "Sun cap or hat"]; }
    else if (temp >= 20) { band = "Mild"; layers = ["T-shirt or light shirt", "Regular bottoms"]; }
    else if (temp >= 10) { band = "Cool"; layers = ["Full-sleeve top", "Regular bottoms", "Light jacket"]; }
    else if (temp >= 0) { band = "Cold"; layers = ["Sweater or fleece", "Warm bottoms", "Warm jacket"]; }
    else { band = "Freezing"; layers = ["Thermal base layer", "Sweater or fleece", "Heavy winter coat", "Woollen cap and gloves"]; }
    var extras = [];
    if (temp >= 30) extras.push("Sunscreen", "Water bottle");
    if (condition === "rain") extras.push("Rain jacket", "Umbrella", "Waterproof footwear");
    if (condition === "snow") extras.push("Waterproof boots", "Extra warm socks");
    if (wind >= 30) extras.push("Windcheater (strong wind at " + fmtNum(wind) + " km/h)");
    else if (wind >= 15) extras.push("Light wind layer (breezy at " + fmtNum(wind) + " km/h)");
    return { band: band, layers: layers, extras: extras, feelsLikeC: feels, text: band + " (feels like " + fmtNum(feels) + " °C): wear " + layers.join(", ") + (extras.length ? ". Also carry: " + extras.join(", ") + "." : ".") };
  }
  TK.register("weather-clothing-guide-maker", function (root) {
    TK.calcTool(root, [
      { id: "tempC", label: "Forecast temperature (°C) — type it from your weather app", def: 8, step: "any" },
      { id: "condition", label: "Forecast condition", type: "select", def: "rain", options: [{ v: "dry", t: "Dry" }, { v: "rain", t: "Rain" }, { v: "snow", t: "Snow" }] },
      { id: "windKmh", label: "Forecast wind speed (km/h)", def: 35, min: 0, step: "any" },
      { id: "humidityPct", label: "Forecast humidity % (for the heat index)", def: 60, min: 0, step: "any" }
    ], function (v) {
      var r = clothingGuide(v);
      return '<p class="big">' + TK.esc(r.band) + " — feels like " + r.feelsLikeC + " °C (wind chill / heat index applied). What to wear for the temperature: <strong>" + TK.esc(r.layers.join(", ")) + "</strong></p>" +
        (r.extras.length ? "<p>Also carry: " + TK.esc(r.extras.join(", ")) + "</p>" : "") +
        formula(["Rule thresholds used: 35 °C and above = Very hot, 30–34 = Hot, 20–29 = Mild, 10–19 = Cool (add a light jacket), 0–9 = Cold (sweater + warm jacket), below 0 = Freezing (thermals + heavy coat). Rain always adds rain jacket, umbrella and waterproof footwear; snow adds waterproof boots; wind at 15 km/h adds a light wind layer and at 30 km/h a windcheater.",
          "This guide uses only the temperature, wind, humidity and condition YOU entered — it does not fetch live weather or know your location. Bands are picked from the feels-like temperature: wind chill at or below 10 °C, the Rothfusz heat index at or above 27 °C."]);
    });
  }, makeLogic(clothingGuide, { clothingGuide: clothingGuide }));

  // ═══════════════ 7. Laundry Schedule Planner ═══════════════
  function laundrySchedule(input) {
    input = input || {};
    parseISODate(input.startDate, "First wash date");
    var washDays = Number(input.washDays), interval = Number(input.intervalDays);
    var totalItems = Number(input.totalItems), capacity = Number(input.capacityPerLoad);
    if (!isFinite(washDays) || Math.floor(washDays) !== washDays || washDays < 1 || washDays > 30) throw new Error("Number of wash days must be a whole number between 1 and 30.");
    if (!isFinite(interval) || Math.floor(interval) !== interval || interval < 1 || interval > 30) throw new Error("Days between washes must be a whole number between 1 and 30.");
    if (!isFinite(totalItems) || Math.floor(totalItems) !== totalItems || totalItems < 1) throw new Error("Total items to wash must be a whole number of 1 or more.");
    if (!isFinite(capacity) || Math.floor(capacity) !== capacity || capacity < 1) throw new Error("Items per load (machine capacity) must be a whole number of 1 or more.");
    var totalLoads = Math.ceil(totalItems / capacity);
    var base = Math.floor(totalLoads / washDays), extraLoads = totalLoads % washDays;
    var schedule = [];
    var remaining = totalItems;
    for (var i = 0; i < washDays; i++) {
      var loads = base + (i < extraLoads ? 1 : 0);
      var items = Math.min(remaining, loads * capacity);
      remaining -= items;
      schedule.push({ date: addDaysISO(input.startDate, i * interval), loads: loads, items: items });
    }
    return { totalLoads: totalLoads, schedule: schedule, lastDate: schedule[schedule.length - 1].date };
  }
  TK.register("laundry-schedule-planner", function (root) {
    TK.calcTool(root, [
      { id: "startDate", label: "First wash date", type: "date", def: "2026-01-05" },
      { id: "washDays", label: "Number of wash days in this plan", def: 2, min: 1, step: 1 },
      { id: "intervalDays", label: "Days between washes", def: 3, min: 1, step: 1 },
      { id: "totalItems", label: "Total items to wash", def: 25, min: 1, step: 1 },
      { id: "capacityPerLoad", label: "Items per load (your machine's comfortable load)", def: 10, min: 1, step: 1 }
    ], function (v) {
      var r = laundrySchedule(v);
      return '<p class="big"><strong>' + r.totalLoads + " loads</strong> across " + r.schedule.length + " wash days, finishing " + TK.esc(prettyDate(r.lastDate)) + "</p>" +
        tableHTML(["Wash date", "Loads", "Items"], r.schedule.map(function (s) { return [prettyDate(s.date), s.loads, s.items]; })) +
        formula(["Formula: total loads = items ÷ items per load, rounded up = " + v.totalItems + " ÷ " + v.capacityPerLoad + " = " + r.totalLoads + " loads. Loads are spread as evenly as possible over the wash days (earlier days take the extra load), and each date is the start date plus whole multiples of the gap you entered. The last load may be part-full."]);
    });
  }, makeLogic(laundrySchedule, { laundrySchedule: laundrySchedule }));

  // ═══════════════ 8. Room Rent Split Calculator ═══════════════
  // Differentiated from split-bill-calculator: that tool splits one bill
  // equally. This one splits rent + utilities by room weight × days
  // stayed, and the one-time deposit by room weight alone.
  function rentSplit(input) {
    input = input || {};
    var rent = Number(input.rent), utilities = input.utilities == null ? 0 : Number(input.utilities);
    var deposit = input.deposit == null ? 0 : Number(input.deposit);
    if (!isFinite(rent) || rent <= 0) throw new Error("Monthly rent must be more than 0.");
    if (!isFinite(utilities) || utilities < 0) throw new Error("Monthly utilities must be 0 or more.");
    if (!isFinite(deposit) || deposit < 0) throw new Error("Deposit must be 0 or more.");
    var people = input.people;
    if (!Array.isArray(people) || !people.length) throw new Error("Add at least one person with a room weight and days stayed.");
    var parsed = people.map(function (p, i) {
      var name = String(p && p.name != null ? p.name : "").trim();
      if (!name) throw new Error("Person " + (i + 1) + " has no name.");
      var w = Number(p.weight);
      if (!isFinite(w) || w <= 0) throw new Error("Room weight for " + name + " must be more than 0 — use 2 for a room twice the size of a weight-1 room.");
      var days = Number(p.days);
      if (!isFinite(days) || Math.floor(days) !== days || days < 1 || days > 31) throw new Error("Days stayed for " + name + " must be a whole number between 1 and 31 — count only the days they lived there this month.");
      return { name: name, weight: w, days: days, units: w * days };
    });
    var monthly = round2(rent + utilities);
    var monthlyShares = splitByUnits(monthly, parsed.map(function (p) { return p.units; }));
    var depositShares = splitByUnits(round2(deposit), parsed.map(function (p) { return p.weight; }));
    var rows = parsed.map(function (p, i) {
      return { name: p.name, weight: p.weight, days: p.days, monthlyShare: monthlyShares[i], depositShare: depositShares[i], firstMonthTotal: round2(monthlyShares[i] + depositShares[i]) };
    });
    return { monthlyTotal: monthly, depositTotal: round2(deposit), rows: rows };
  }
  function parsePeople(text) {
    return parseLines(text, "people").map(function (line) {
      var parts = line.split(",").map(function (s) { return s.trim(); });
      if (parts.length < 3) throw new Error("Each person line needs: Name, room weight, days stayed — for example \"Asha, 2, 30\".");
      return { name: parts[0], weight: Number(parts[1]), days: Number(parts[2]) };
    });
  }
  TK.register("room-rent-split-calculator", function (root) {
    var wrap = TK.el('<div class="b13-tool">' +
      '<p class="note">The Split Bill Calculator divides one bill equally. This one is built for a shared home: rent + utilities are split by <strong>room weight × days stayed</strong> (a bigger room pays more; someone who moved in mid-month pays only for their days), and the one-time deposit is split by room weight alone.</p>' +
      '<label class="fld"><span>Monthly rent (₹)</span><input type="number" class="f-rent" value="18000" min="0" step="any"></label>' +
      '<label class="fld"><span>Monthly utilities — electricity, water, Wi-Fi (₹)</span><input type="number" class="f-util" value="3000" min="0" step="any"></label>' +
      '<label class="fld"><span>One-time deposit (₹)</span><input type="number" class="f-dep" value="60000" min="0" step="any"></label>' +
      '<label class="fld"><span>People — one per line: Name, room weight, days stayed this month</span>' +
      '<textarea class="f-people" rows="3">Asha, 2, 30\nRavi, 1, 30</textarea></label>' +
      '<div class="b13-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b13-out");
    function run() {
      try {
        var r = rentSplit({ rent: parseFloat(wrap.querySelector(".f-rent").value), utilities: parseFloat(wrap.querySelector(".f-util").value), deposit: parseFloat(wrap.querySelector(".f-dep").value), people: parsePeople(wrap.querySelector(".f-people").value) });
        out.innerHTML = statGrid([["Monthly total (rent + utilities)", inr(r.monthlyTotal)], ["Deposit total", inr(r.depositTotal)]]) +
          tableHTML(["Person", "Room weight", "Days", "Monthly share", "Deposit share", "First month total"], r.rows.map(function (x) { return [x.name, fmtNum(x.weight), x.days, inr(x.monthlyShare), inr(x.depositShare), inr(x.firstMonthTotal)]; })) +
          formula(["Formula: monthly share = (rent + utilities) × (your weight × your days) ÷ everyone's (weight × days). Deposit share = deposit × your weight ÷ total weight — days do not affect the deposit, because everyone gets it back in the same proportion. Rounding differences go to the largest share so totals add up exactly."]);
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelectorAll("input,textarea").forEach(function (el) { el.addEventListener("input", run); el.addEventListener("change", run); });
    run();
  }, makeLogic(rentSplit, { rentSplit: rentSplit, parsePeople: parsePeople }));

  // ═══════════════ 9. Semester Break Countdown Maker ═══════════════
  // Differentiated from countdown-timer (a live ticking timer) and
  // exam-countdown-calculator (days to an exam, with study days): this
  // is a static academic-break plan from three explicit dates — days
  // until the break, the break's own length, and the return date.
  function semesterBreak(input) {
    input = input || {};
    parseISODate(input.currentDate, "Current date");
    parseISODate(input.semesterEndDate, "Semester end date");
    parseISODate(input.returnDate, "Return / reopening date");
    var until = diffDays(input.currentDate, input.semesterEndDate);
    if (until < 0) throw new Error("Semester end date is before the current date you entered — check both dates.");
    var breakDays = diffDays(input.semesterEndDate, input.returnDate);
    if (breakDays <= 0) throw new Error("Return date must be after the semester end date — the break is the gap between them.");
    var halfway = addDaysISO(input.semesterEndDate, Math.floor(breakDays / 2));
    return {
      daysUntilBreak: until, wholeWeeksUntil: Math.floor(until / 7), extraDaysUntil: until % 7,
      breakDays: breakDays, breakWholeWeeks: Math.floor(breakDays / 7), breakExtraDays: breakDays % 7,
      halfwayDate: halfway, returnDate: input.returnDate,
      text: until + " days until the break (" + Math.floor(until / 7) + " weeks and " + (until % 7) + " days). The break lasts " + breakDays + " days, halfway is " + halfway + ", and you return on " + input.returnDate + "."
    };
  }
  TK.register("semester-break-countdown-maker", function (root) {
    TK.calcTool(root, [
      { id: "currentDate", label: "Current date (defaults to today — change it if you are planning ahead)", type: "date", def: new Date().toISOString().slice(0, 10) },
      { id: "semesterEndDate", label: "Last day of semester / classes end", type: "date", def: "2026-12-20" },
      { id: "returnDate", label: "Return / college reopens", type: "date", def: "2027-01-05" }
    ], function (v) {
      var r = semesterBreak(v);
      return '<p class="big"><strong>' + r.daysUntilBreak + " days</strong> until your break</p>" +
        statGrid([["Whole weeks to go", r.wholeWeeksUntil], ["Extra days", r.extraDaysUntil], ["Break length (days)", r.breakDays], ["Break length (weeks + days)", r.breakWholeWeeks + "w " + r.breakExtraDays + "d"], ["Halfway through the break", prettyDate(r.halfwayDate)], ["Return date", prettyDate(r.returnDate)]]) +
        formula(["Formula: days until break = semester end date − current date; break length = return date − semester end date. The current date defaults to today and stays editable; unlike the Countdown Timer nothing ticks live. Unlike the Exam Countdown Calculator, this plans a break (its length and halfway point), not study days before an exam."]);
    });
  }, makeLogic(semesterBreak, { semesterBreak: semesterBreak }));

  // ═══════════════ 10. Exam Centre Route Time Planner ═══════════════
  function examRoute(input) {
    input = input || {};
    var exam = parseTime(input.examTime, "Exam start time");
    var report = input.reportingMinutesBefore == null ? 0 : Number(input.reportingMinutesBefore);
    var buffer = input.bufferMinutes == null ? 0 : Number(input.bufferMinutes);
    if (!isFinite(report) || report < 0) throw new Error("Reporting minutes before the exam must be 0 or more — check your admit card for the reporting time gap.");
    if (!isFinite(buffer) || buffer < 0) throw new Error("Buffer minutes must be 0 or more.");
    var segs = input.segments;
    if (!Array.isArray(segs) || !segs.length) throw new Error("Add at least one journey segment with its minutes.");
    var parsed = segs.map(function (s, i) {
      var label = String(s && s.label != null ? s.label : "").trim();
      if (!label) throw new Error("Segment " + (i + 1) + " has no label — name it, for example \"Auto ride\".");
      var mins = Number(s.minutes);
      if (!isFinite(mins) || mins <= 0) throw new Error("Minutes for \"" + label + "\" must be more than 0.");
      return { label: label, minutes: mins };
    });
    var travel = parsed.reduce(function (a, s) { return a + s.minutes; }, 0);
    var leave = exam - report - travel - buffer;
    var leaveFmt = fmtTime(leave);
    var clock = leave, timeline = [{ label: "Leave home", time: leaveFmt.time }];
    parsed.forEach(function (s) { clock += s.minutes; timeline.push({ label: "After: " + s.label, time: fmtTime(clock).time }); });
    var plannedArrival = fmtTime(clock).time;
    timeline.push({ label: "Reporting deadline (exam time − reporting gap)", time: fmtTime(exam - report).time });
    timeline.push({ label: "Exam starts", time: fmtTime(exam).time });
    return {
      travelMinutes: travel, bufferMinutes: buffer, reportingMinutesBefore: report,
      leaveTime: leaveFmt.time, leaveDayOffset: leaveFmt.dayOffset,
      plannedArrivalTime: plannedArrival, reportingDeadline: fmtTime(exam - report).time, timeline: timeline
    };
  }
  function parseSegments(text) {
    return parseLines(text, "journey segments").map(function (line) {
      var parts = line.split(",").map(function (s) { return s.trim(); });
      if (parts.length < 2) throw new Error("Each segment line needs: Label, minutes — for example \"Auto ride, 25\".");
      return { label: parts[0], minutes: Number(parts[1]) };
    });
  }
  TK.register("exam-centre-route-time-planner", function (root) {
    var wrap = TK.el('<div class="b13-tool">' +
      '<p class="note">Work backwards from the exam, segment by segment, so you know the exact minute to leave home — not a rough guess. Enter the reporting gap from your admit card.</p>' +
      '<label class="fld"><span>Exam start time (24-hour)</span><input type="time" class="f-exam" value="09:30"></label>' +
      '<label class="fld"><span>Reporting time — minutes before the exam you must be at the centre</span><input type="number" class="f-report" value="30" min="0" step="any"></label>' +
      '<label class="fld"><span>Buffer for delays (minutes)</span><input type="number" class="f-buffer" value="10" min="0" step="any"></label>' +
      '<label class="fld"><span>Journey segments — one per line: Label, minutes</span>' +
      '<textarea class="f-segs" rows="4">Walk to the stop, 10\nAuto ride, 25\nWait at the gate, 5</textarea></label>' +
      '<div class="b13-out" aria-live="polite"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".b13-out");
    function run() {
      try {
        var r = examRoute({ examTime: wrap.querySelector(".f-exam").value, reportingMinutesBefore: parseFloat(wrap.querySelector(".f-report").value), bufferMinutes: parseFloat(wrap.querySelector(".f-buffer").value), segments: parseSegments(wrap.querySelector(".f-segs").value) });
        out.innerHTML = '<p class="big">Leave home at <strong>' + TK.esc(r.leaveTime) + "</strong></p>" +
          statGrid([["Total travel (min)", r.travelMinutes], ["Planned arrival at centre", r.plannedArrivalTime], ["Reporting deadline", r.reportingDeadline]]) +
          tableHTML(["Step", "Time"], r.timeline.map(function (t) { return [t.label, t.time]; })) +
          formula(["Formula: leave time = exam start − reporting gap − total segment minutes − buffer. The buffer is spare time: if nothing goes wrong you reach early by that much; the planned arrival above does not spend it."]);
      } catch (e) { out.innerHTML = '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
    }
    wrap.querySelectorAll("input,textarea").forEach(function (el) { el.addEventListener("input", run); el.addEventListener("change", run); });
    run();
  }, makeLogic(examRoute, { examRoute: examRoute, parseSegments: parseSegments }));
})();
