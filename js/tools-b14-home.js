// ToolKaro Batch 14 (finale) — Home & construction material estimators.
// Every tool registers a render function plus a pure `logic` value
// (callable, with helpers attached) so smoke tests can verify known
// answers without the DOM. Original code, no external assets.
// Differentiation vs existing tools:
//  - area-converter / unit-converter: convert a single area or unit
//    value. These tools estimate MATERIALS for a job (bags, tiles,
//    litres, bricks) from room / wall / slab dimensions.
//  - pattern-tile-maker: draws a decorative tile PATTERN for design.
//    The Tile Calculator below counts real floor/wall tiles, boxes and
//    wastage for buying — no pattern drawing.
// Shared constants (all stated on each tool's page):
//  - 1 m = 3.28084 ft; 1 m³ = 35.3147 cft; 1 m³ = 1000 litres;
//    1 ft³ ≈ 28.317 litres; cement density 1440 kg/m³; 1 bag = 50 kg.
(function () {
  "use strict";

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function round4(n) { return Math.round((Number(n) + Number.EPSILON) * 10000) / 10000; }
  function fmt(n) { return round2(n).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function makeLogic(main, extra) {
    var fn = function () { return main.apply(null, arguments); };
    Object.keys(extra || {}).forEach(function (k) { fn[k] = extra[k]; });
    return fn;
  }
  function num(v, label, min) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error(label + " must be a number.");
    if (min != null && n < min) throw new Error(label + " must be at least " + min + ".");
    return n;
  }
  function pos(v, label) {
    var n = num(v, label);
    if (!(n > 0)) throw new Error(label + " must be more than 0.");
    return n;
  }
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(String(p[1])) + "</strong><span>" + TK.esc(String(p[0])) + "</span></div>";
    }).join("") + "</div>";
  }

  var CFT_PER_M3 = 35.3147;      // 1 m³ = 35.3147 cubic feet
  var LITRES_PER_M3 = 1000;      // 1 m³ = 1000 litres
  var CEMENT_DENSITY = 1440;     // kg per m³ of cement (stated on page)
  var BAG_KG = 50;               // one cement bag = 50 kg (stated on page)
  var TO_METRE = { ft: 0.3048, m: 1, in: 0.0254 };

  // ═══════════ 1. Concrete Calculator ═══════════
  // Wet volume from the mould dimensions, dry volume = wet × 1.54
  // (standard factor for voids + bulking, stated on the page), split by
  // the mix ratio. Cement bags come from the density route:
  // bags = cement volume (m³) × 1440 kg/m³ ÷ 50 kg per bag.
  var DRY_FACTOR = 1.54;
  var MIXES = {
    M15: { c: 1, s: 2, a: 4 },
    M20: { c: 1, s: 1.5, a: 3 },
    M25: { c: 1, s: 1, a: 2 }
  };
  function concreteCalc(input) {
    input = input || {};
    var unit = input.unit || "ft";
    if (!TO_METRE[unit]) throw new Error("Unit must be feet or metres.");
    var f = TO_METRE[unit];
    var Lm = pos(input.length, "Length") * f;
    var Wm = pos(input.width, "Width") * f;
    var Dm = pos(input.depth, "Depth / thickness") * f;
    var c = pos(input.cement, "Cement part of the mix");
    var s = num(input.sand, "Sand part of the mix", 0);
    var a = num(input.agg, "Aggregate part of the mix", 0);
    var sum = c + s + a;
    var wetM3 = Lm * Wm * Dm;
    var dryM3 = wetM3 * DRY_FACTOR;
    var cementM3 = dryM3 * c / sum;
    var sandM3 = dryM3 * s / sum;
    var aggM3 = dryM3 * a / sum;
    var bagsExact = cementM3 * CEMENT_DENSITY / BAG_KG;
    return {
      unit: unit, ratioSum: sum,
      wetM3: round2(wetM3), wetCft: round2(wetM3 * CFT_PER_M3),
      dryM3: round2(dryM3), dryCft: round2(dryM3 * CFT_PER_M3),
      cementM3: round4(cementM3), cementCft: round2(cementM3 * CFT_PER_M3),
      sandM3: round4(sandM3), sandCft: round2(sandM3 * CFT_PER_M3),
      aggM3: round4(aggM3), aggCft: round2(aggM3 * CFT_PER_M3),
      cementKg: round2(cementM3 * CEMENT_DENSITY),
      bagsExact: round2(bagsExact), bags: Math.ceil(bagsExact)
    };
  }
  TK.register("concrete-calculator", function (root) {
    TK.calcTool(root, [
      { id: "unit", label: "Dimensions are in", type: "select", def: "ft", options: [{ v: "ft", t: "Feet" }, { v: "m", t: "Metres" }] },
      { id: "length", label: "Length of slab / footing", def: 10, min: 0 },
      { id: "width", label: "Width of slab / footing", def: 10, min: 0 },
      { id: "depth", label: "Depth / thickness (0.5 ft = 6 inches)", def: 0.5, min: 0 },
      { id: "mix", label: "Concrete grade (preset mix ratio)", type: "select", def: "M20", options: [{ v: "M15", t: "M15 — 1 : 2 : 4" }, { v: "M20", t: "M20 — 1 : 1.5 : 3" }, { v: "M25", t: "M25 — 1 : 1 : 2" }, { v: "custom", t: "Custom — use the three parts below" }] },
      { id: "cement", label: "Custom mix — cement parts", def: 1, min: 0 },
      { id: "sand", label: "Custom mix — sand parts", def: 1.5, min: 0 },
      { id: "agg", label: "Custom mix — aggregate parts", def: 3, min: 0 }
    ], function (v) {
      var parts = v.mix === "custom" ? { c: v.cement, s: v.sand, a: v.agg } : MIXES[v.mix];
      var r = concreteCalc({ length: v.length, width: v.width, depth: v.depth, unit: v.unit, cement: parts.c, sand: parts.s, agg: parts.a });
      return statGrid([["Cement bags (50 kg)", r.bags], ["Cement", fmt(r.cementCft) + " cft"], ["Sand", fmt(r.sandCft) + " cft"], ["Aggregate", fmt(r.aggCft) + " cft"]]) +
        "<p>Formula: Wet volume = " + v.length + " × " + v.width + " × " + v.depth + " (" + (v.unit === "ft" ? "feet" : "metres") + ") = <strong>" + fmt(r.wetCft) + " cft</strong> (" + fmt(r.wetM3) + " m³). " +
        "Dry volume = wet × 1.54 = <strong>" + fmt(r.dryCft) + " cft</strong> (" + fmt(r.dryM3) + " m³). " +
        "Mix " + parts.c + " : " + parts.s + " : " + parts.a + " (parts add up to " + r.ratioSum + "): cement = " + fmt(r.dryCft) + " × " + parts.c + " ÷ " + r.ratioSum + " = " + fmt(r.cementCft) + " cft, sand = " + fmt(r.sandCft) + " cft (" + fmt(r.sandM3) + " m³), aggregate = " + fmt(r.aggCft) + " cft (" + fmt(r.aggM3) + " m³).</p>" +
        "<p>Bags: cement weighs " + fmt(r.cementKg) + " kg (cement volume " + r.cementM3 + " m³ × 1440 kg/m³). Bags = " + fmt(r.cementKg) + " ÷ 50 kg = " + fmt(r.bagsExact) + " → <strong>" + r.bags + " bags</strong> (rounded up — you cannot buy part of a bag).</p>" +
        "<p class='muted'>Assumptions, all standard site practice: dry volume = wet volume × 1.54 (voids and bulking factor); cement density 1440 kg/m³; one bag = 50 kg; 1 m³ = 35.3147 cft. This estimates a rectangular slab or footing only — beams and columns with steel need a structural design, and ready-mix is ordered by wet m³, not by bags.</p>";
    });
  }, makeLogic(concreteCalc, { concreteCalc: concreteCalc, MIXES: MIXES, DRY_FACTOR: DRY_FACTOR }));

  // ═══════════ 2. Tile Calculator ═══════════
  // Counts real tiles to BUY: area ÷ tile area, plus wastage, rounded
  // UP, then into boxes. (The Pattern Tile Maker only draws a design.)
  var TILE_TO_FT = { ft: 1, in: 1 / 12, cm: 1 / 30.48 };
  function tileCalc(input) {
    input = input || {};
    var area = pos(input.areaSqft, "Floor / wall area (sq ft)");
    var unit = input.tileUnit || "ft";
    if (!TILE_TO_FT[unit]) throw new Error("Tile size unit must be feet, inches or cm.");
    var f = TILE_TO_FT[unit];
    var tileArea = pos(input.tileL, "Tile length") * f * (pos(input.tileW, "Tile width") * f);
    var wastage = num(input.wastagePct == null ? 10 : input.wastagePct, "Wastage percent", 0);
    if (wastage > 90) throw new Error("Wastage percent must be between 0 and 90.");
    var perBox = num(input.tilesPerBox, "Tiles per box");
    if (Math.floor(perBox) !== perBox || perBox < 1) throw new Error("Tiles per box must be a whole number of 1 or more.");
    var skirtLen = num(input.skirtingLenFt == null ? 0 : input.skirtingLenFt, "Skirting length (ft)", 0);
    var skirtHt = num(input.skirtingHtFt == null ? 0.3333 : input.skirtingHtFt, "Skirting height (ft)", 0);
    if (skirtLen > 0 && !(skirtHt > 0)) throw new Error("Skirting height must be more than 0 when a skirting length is given.");
    var skirtArea = skirtLen * skirtHt;
    var mainExact = area / tileArea;
    var skirtExact = skirtArea / tileArea;
    var tiles = Math.ceil((mainExact + skirtExact) * (1 + wastage / 100));
    return {
      tileAreaSqft: round4(tileArea), areaSqft: round2(area), skirtingAreaSqft: round2(skirtArea),
      mainTilesExact: round2(mainExact), skirtingTilesExact: round2(skirtExact),
      wastagePct: wastage, tiles: tiles, boxes: Math.ceil(tiles / perBox), tilesPerBox: perBox
    };
  }
  TK.register("tile-calculator", function (root) {
    TK.calcTool(root, [
      { id: "areaSqft", label: "Total floor / wall area to tile (sq ft) — add rooms together", def: 100, min: 0 },
      { id: "tileUnit", label: "Tile size is given in", type: "select", def: "ft", options: [{ v: "ft", t: "Feet" }, { v: "in", t: "Inches" }, { v: "cm", t: "Centimetres" }] },
      { id: "tileL", label: "Tile length (2 ft = a 2×2 ft tile; 60 in cm)", def: 2, min: 0 },
      { id: "tileW", label: "Tile width", def: 2, min: 0 },
      { id: "wastagePct", label: "Wastage % for cuts and breakage", def: 10, min: 0 },
      { id: "tilesPerBox", label: "Tiles in one box (printed on the box)", def: 5, min: 1 },
      { id: "skirtingLenFt", label: "Skirting length, total (ft) — 0 for none", def: 0, min: 0 },
      { id: "skirtingHtFt", label: "Skirting height (ft) — 0.33 ft ≈ 4 inches", def: 0.3333, min: 0 }
    ], function (v) {
      var r = tileCalc(v);
      return statGrid([["Tiles to buy", r.tiles], ["Boxes to buy", r.boxes], ["One tile covers", r.tileAreaSqft + " sq ft"], ["Skirting area", fmt(r.skirtingAreaSqft) + " sq ft"]]) +
        "<p>Formula: one tile covers " + v.tileL + " × " + v.tileW + " (" + v.tileUnit + ") = " + r.tileAreaSqft + " sq ft. " +
        "Tiles for the area = " + fmt(r.areaSqft) + " ÷ " + r.tileAreaSqft + " = " + fmt(r.mainTilesExact) + "; skirting adds " + fmt(r.skirtingTilesExact) + " tiles. " +
        "With " + r.wastagePct + "% wastage: (" + fmt(r.mainTilesExact) + " + " + fmt(r.skirtingTilesExact) + ") × " + (1 + r.wastagePct / 100) + ", <strong>rounded UP to " + r.tiles + " tiles</strong> = " + r.boxes + " boxes of " + r.tilesPerBox + ".</p>" +
        "<p class='muted'>Counts are always rounded UP (ceil) — a fraction of a tile still means buying a whole tile, and boxes are whole too. Wastage default 10% covers cuts and breakage; diagonal layouts usually need 15%. This counts buying quantities only — the Pattern Tile Maker is the tool for drawing tile designs. Grout gaps are ignored, which the wastage allowance covers.</p>";
    });
  }, makeLogic(tileCalc, { tileCalc: tileCalc }));

  // ═══════════ 3. Paint Calculator ═══════════
  // Wall area from room size, minus doors/windows, then litres from
  // editable coverage figures. Can sizes vary by brand, so the page
  // gives exact litres plus whole-litre round-up, and says can
  // rounding is skipped.
  function paintCalc(input) {
    input = input || {};
    var L = pos(input.length, "Room length (ft)");
    var W = pos(input.width, "Room width (ft)");
    var H = pos(input.height, "Wall height (ft)");
    var doors = num(input.doors == null ? 0 : input.doors, "Number of doors", 0);
    var doorArea = num(input.doorArea == null ? 21 : input.doorArea, "Area of one door (sq ft)", 0);
    var windows = num(input.windows == null ? 0 : input.windows, "Number of windows", 0);
    var winArea = num(input.windowArea == null ? 12 : input.windowArea, "Area of one window (sq ft)", 0);
    var extra = num(input.extraDeduct == null ? 0 : input.extraDeduct, "Other area to deduct (sq ft)", 0);
    var coats = num(input.coats, "Paint coats");
    if (Math.floor(coats) !== coats || coats < 1 || coats > 6) throw new Error("Paint coats must be a whole number between 1 and 6.");
    var paintCov = pos(input.paintCoverage, "Paint coverage (sq ft per litre)");
    var primerCov = pos(input.primerCoverage, "Primer coverage (sq ft per litre)");
    var gross = 2 * (L + W) * H;
    var ceiling = input.includeCeiling === "yes" ? L * W : 0;
    var deductions = doors * doorArea + windows * winArea + extra;
    var net = gross + ceiling - deductions;
    if (!(net > 0)) throw new Error("After deducting doors and windows nothing is left to paint — check the room size and the deductions.");
    var primer = net / primerCov;
    var paint = net * coats / paintCov;
    return {
      grossWallArea: round2(gross), ceilingArea: round2(ceiling), deductions: round2(deductions),
      netArea: round2(net), coats: coats,
      primerLitres: round2(primer), paintLitres: round2(paint),
      primerBuy: Math.ceil(primer), paintBuy: Math.ceil(paint)
    };
  }
  TK.register("paint-calculator", function (root) {
    TK.calcTool(root, [
      { id: "length", label: "Room length (ft)", def: 10, min: 0 },
      { id: "width", label: "Room width (ft)", def: 12, min: 0 },
      { id: "height", label: "Wall height (ft)", def: 10, min: 0 },
      { id: "includeCeiling", label: "Paint the ceiling too?", type: "select", def: "no", options: [{ v: "no", t: "No — walls only" }, { v: "yes", t: "Yes — add the ceiling" }] },
      { id: "doors", label: "Number of doors", def: 1, min: 0 },
      { id: "doorArea", label: "Area of one door (sq ft) — standard door 7 × 3 ft = 21", def: 21, min: 0 },
      { id: "windows", label: "Number of windows", def: 2, min: 0 },
      { id: "windowArea", label: "Area of one window (sq ft) — standard window 4 × 3 ft = 12", def: 12, min: 0 },
      { id: "extraDeduct", label: "Other area NOT painted (sq ft) — tiles, wardrobes, glass", def: 0, min: 0 },
      { id: "coats", label: "Paint coats (primer is always 1 coat)", def: 2, min: 1 },
      { id: "paintCoverage", label: "Paint coverage (sq ft per litre) — typical 100–120, check your tin", def: 110, min: 0 },
      { id: "primerCoverage", label: "Primer coverage (sq ft per litre) — typical 100–120, check your tin", def: 100, min: 0 }
    ], function (v) {
      var r = paintCalc(v);
      return statGrid([["Area to paint", fmt(r.netArea) + " sq ft"], ["Primer", fmt(r.primerLitres) + " L"], ["Paint (" + r.coats + " coats)", fmt(r.paintLitres) + " L"], ["Buy at least", r.primerBuy + " L primer + " + r.paintBuy + " L paint"]]) +
        "<p>Formula: wall area = 2 × (" + v.length + " + " + v.width + ") × " + v.height + " = " + fmt(r.grossWallArea) + " sq ft" +
        (r.ceilingArea ? " + ceiling " + fmt(r.ceilingArea) : "") + " − deductions " + fmt(r.deductions) + " sq ft (doors, windows, other) = <strong>" + fmt(r.netArea) + " sq ft</strong>. " +
        "Primer = " + fmt(r.netArea) + " ÷ " + v.primerCoverage + " = " + fmt(r.primerLitres) + " L (1 coat). " +
        "Paint = " + fmt(r.netArea) + " × " + r.coats + " coats ÷ " + v.paintCoverage + " = <strong>" + fmt(r.paintLitres) + " L</strong>.</p>" +
        "<p class='muted'>Coverage defaults (110 sq ft/L paint, 100 sq ft/L primer) sit inside the typical 100–120 sq ft/L range printed on most tins — edit them to match the exact product you buy, because texture, dark colours and rough plaster drink more paint. Rounding to real can sizes (1 L, 4 L, 10 L, 20 L) is skipped on purpose: brands differ, so buy at least the whole-litre figures shown and keep the leftover for touch-ups.</p>";
    });
  }, makeLogic(paintCalc, { paintCalc: paintCalc }));

  // ═══════════ 4. Brick Calculator ═══════════
  // Bricks counted with the mortar joint included: effective brick
  // volume uses (actual size + 10 mm joint). Mortar: wet mortar ≈ 30%
  // of wall volume, dry mortar = wet × 1.33 — both stated factors.
  var BRICK_TYPES = {
    modular: { label: "Indian modular brick 190 × 90 × 90 mm", effVol: 0.002, effLabel: "200 × 100 × 100 mm" }, // 0.2 × 0.1 × 0.1 m
    nineinch: { label: "Standard 9-inch brick 230 × 110 × 70 mm", effVol: 0.002304, effLabel: "240 × 120 × 80 mm" } // 0.24 × 0.12 × 0.08 m
  };
  var MORTAR_WET_PCT = 0.30;
  var MORTAR_DRY_FACTOR = 1.33;
  function brickCalc(input) {
    input = input || {};
    var unit = input.unit || "m";
    if (!TO_METRE[unit]) throw new Error("Unit must be metres or feet.");
    var f = TO_METRE[unit];
    var wallVol = pos(input.wallL, "Wall length") * f * (pos(input.wallH, "Wall height") * f) * (pos(input.wallT, "Wall thickness") * f);
    var type = BRICK_TYPES[input.brickType || "modular"];
    if (!type) throw new Error("Pick a brick type.");
    var mc = pos(input.mortarCement == null ? 1 : input.mortarCement, "Mortar cement part");
    var ms = num(input.mortarSand == null ? 4 : input.mortarSand, "Mortar sand part", 0);
    var bricks = Math.ceil(wallVol / type.effVol);
    var wetMortar = wallVol * MORTAR_WET_PCT;
    var dryMortar = wetMortar * MORTAR_DRY_FACTOR;
    var cemM3 = dryMortar * mc / (mc + ms);
    var sandM3 = dryMortar * ms / (mc + ms);
    var bagsExact = cemM3 * CEMENT_DENSITY / BAG_KG;
    return {
      wallVolM3: round2(wallVol), wallVolCft: round2(wallVol * CFT_PER_M3),
      effVolM3: type.effVol, bricks: bricks,
      wetMortarM3: round4(wetMortar), dryMortarM3: round4(dryMortar),
      mortarCementM3: round4(cemM3), mortarCementCft: round2(cemM3 * CFT_PER_M3),
      mortarSandM3: round4(sandM3), mortarSandCft: round2(sandM3 * CFT_PER_M3),
      bagsExact: round2(bagsExact), bags: Math.ceil(bagsExact)
    };
  }
  TK.register("brick-calculator", function (root) {
    TK.calcTool(root, [
      { id: "unit", label: "Wall dimensions are in", type: "select", def: "m", options: [{ v: "m", t: "Metres" }, { v: "ft", t: "Feet" }] },
      { id: "wallL", label: "Wall length", def: 1, min: 0 },
      { id: "wallH", label: "Wall height", def: 1, min: 0 },
      { id: "wallT", label: "Wall thickness (a one-brick wall ≈ 0.2 m / 0.65 ft)", def: 1, min: 0 },
      { id: "brickType", label: "Brick size", type: "select", def: "modular", options: [{ v: "modular", t: "Indian modular — 190 × 90 × 90 mm" }, { v: "nineinch", t: "Standard 9-inch — 230 × 110 × 70 mm" }] },
      { id: "mortarCement", label: "Mortar mix — cement parts (1 : 4 is common for brickwork)", def: 1, min: 0 },
      { id: "mortarSand", label: "Mortar mix — sand parts", def: 4, min: 0 }
    ], function (v) {
      var r = brickCalc(v);
      var t = BRICK_TYPES[v.brickType];
      return statGrid([["Bricks needed", r.bricks], ["Cement for mortar", r.bags + " bags"], ["Sand for mortar", fmt(r.mortarSandCft) + " cft"], ["Wall volume", fmt(r.wallVolM3) + " m³"]]) +
        "<p>Formula: wall volume = " + v.wallL + " × " + v.wallH + " × " + v.wallT + " (" + (v.unit === "m" ? "metres" : "feet") + ") = <strong>" + fmt(r.wallVolM3) + " m³</strong>. " +
        "With a 10 mm mortar joint each brick effectively occupies " + t.effLabel + " = " + r.effVolM3 + " m³, so bricks = " + fmt(r.wallVolM3) + " ÷ " + r.effVolM3 + ", rounded UP = <strong>" + r.bricks + " bricks</strong>.</p>" +
        "<p>Mortar: wet mortar ≈ 30% of wall volume = " + r.wetMortarM3 + " m³; dry mortar = wet × 1.33 = " + r.dryMortarM3 + " m³. " +
        "At a " + v.mortarCement + " : " + v.mortarSand + " mix that is cement " + r.mortarCementM3 + " m³ (" + fmt(r.mortarCementCft) + " cft) = " + fmt(r.bagsExact) + " bags → <strong>" + r.bags + " bags of 50 kg</strong> (cement density 1440 kg/m³), and sand " + r.mortarSandM3 + " m³ (" + fmt(r.mortarSandCft) + " cft).</p>" +
        "<p class='muted'>Stated sizes: modular brick 190 × 90 × 90 mm and 9-inch brick 230 × 110 × 70 mm, each with a 10 mm mortar joint added on every side. Stated factors: wet mortar ≈ 30% of wall volume, dry = wet × 1.33. Add about 5% extra bricks for breakage and cuts, and deduct big openings (doors/windows) from the wall size before you start.</p>";
    });
  }, makeLogic(brickCalc, { brickCalc: brickCalc, BRICK_TYPES: BRICK_TYPES }));

  // ═══════════ 5. Carpet Area Calculator ═══════════
  // Indian convention, in plain words:
  //  carpet area   = the floor inside the flat you can actually lay a
  //                  carpet on (inside walls, no wall thickness).
  //  built-up area = carpet + walls, balcony etc. Here: carpet ÷
  //                  (1 − wall deduction %) going up, carpet =
  //                  built-up × (1 − wall deduction %) coming down
  //                  (the RERA-style wall deduction, editable).
  //  super built-up = carpet × (1 + loading %) — loading adds your
  //                  share of stairs, lift, lobby and amenities.
  function carpetCalc(input) {
    input = input || {};
    var carpet = num(input.carpet == null ? 0 : input.carpet, "Carpet area (sq ft)", 0);
    var builtUp = num(input.builtUp == null ? 0 : input.builtUp, "Built-up area (sq ft)", 0);
    if (!(carpet > 0) && !(builtUp > 0)) throw new Error("Enter a carpet area or a built-up area (or both) to convert.");
    var loading = num(input.loadingPct == null ? 25 : input.loadingPct, "Loading percent", 0);
    if (loading > 500) throw new Error("Loading percent must be between 0 and 500.");
    var wall = num(input.wallPct == null ? 20 : input.wallPct, "Wall deduction percent", 0);
    if (wall >= 100) throw new Error("Wall deduction percent must be under 100.");
    var out = { loadingPct: loading, wallPct: wall, carpet: round2(carpet) || null, builtUp: round2(builtUp) || null };
    if (carpet > 0) {
      out.builtUpFromCarpet = round2(carpet / (1 - wall / 100));
      out.superFromCarpet = round2(carpet * (1 + loading / 100));
    }
    if (builtUp > 0) {
      out.carpetFromBuiltUp = round2(builtUp * (1 - wall / 100));
      out.superFromBuiltUp = round2(out.carpetFromBuiltUp * (1 + loading / 100));
    }
    return out;
  }
  TK.register("carpet-area-calculator", function (root) {
    TK.calcTool(root, [
      { id: "carpet", label: "Carpet area (sq ft) — 0 if you only know the built-up area", def: 800, min: 0 },
      { id: "builtUp", label: "Built-up area (sq ft) — 0 if you only know the carpet area", def: 0, min: 0 },
      { id: "loadingPct", label: "Loading % (builder's charge for common areas)", def: 25, min: 0 },
      { id: "wallPct", label: "Wall deduction % — carpet vs built-up (RERA-style, editable)", def: 20, min: 0 }
    ], function (v) {
      var r = carpetCalc(v);
      var pairs = [];
      if (r.carpet) pairs.push(["Carpet area (given)", fmt(r.carpet) + " sq ft"]);
      if (r.builtUpFromCarpet) pairs.push(["Built-up from carpet", fmt(r.builtUpFromCarpet) + " sq ft"]);
      if (r.superFromCarpet) pairs.push(["Super built-up from carpet", fmt(r.superFromCarpet) + " sq ft"]);
      if (r.builtUp) pairs.push(["Built-up area (given)", fmt(r.builtUp) + " sq ft"]);
      if (r.carpetFromBuiltUp) pairs.push(["Carpet from built-up", fmt(r.carpetFromBuiltUp) + " sq ft"]);
      if (r.superFromBuiltUp) pairs.push(["Super built-up from built-up", fmt(r.superFromBuiltUp) + " sq ft"]);
      var lines = "";
      if (r.carpet) lines += "<p>From carpet: built-up = " + fmt(r.carpet) + " ÷ (1 − " + r.wallPct + "%) = <strong>" + fmt(r.builtUpFromCarpet) + " sq ft</strong>; super built-up = " + fmt(r.carpet) + " × (1 + " + r.loadingPct + "%) = <strong>" + fmt(r.superFromCarpet) + " sq ft</strong>.</p>";
      if (r.builtUp) lines += "<p>From built-up: carpet = " + fmt(r.builtUp) + " × (1 − " + r.wallPct + "%) = <strong>" + fmt(r.carpetFromBuiltUp) + " sq ft</strong>; super built-up = " + fmt(r.carpetFromBuiltUp) + " × (1 + " + r.loadingPct + "%) = <strong>" + fmt(r.superFromBuiltUp) + " sq ft</strong>.</p>";
      return statGrid(pairs) + lines +
        "<p class='muted'>Plain words: <strong>carpet area</strong> is the floor inside your flat where a carpet would actually lie — inside the walls only. <strong>Built-up area</strong> adds the walls themselves (and usually the balcony). <strong>Super built-up area</strong> adds your share of the stairs, lift, lobby and amenities — that share is the loading %. RERA sells by carpet area, so if a builder quotes super built-up, convert it back here before comparing prices. The wall deduction (default 20%) is an estimate — RERA carpet area also excludes the balcony and terrace, so measure those separately for an exact figure. The Area Converter only changes sq ft into sq m; this tool converts between the three Indian property measures.</p>";
    });
  }, makeLogic(carpetCalc, { carpetCalc: carpetCalc }));

  // ═══════════ 6. Water Tank Capacity Calculator ═══════════
  // Volume of a rectangular or cylindrical tank → litres.
  // 1 m³ = 1000 litres; 1 ft³ ≈ 28.317 litres (both stated on page).
  // Optional days of supply at an editable litres/person/day figure;
  // the 135 L default is the CPWD norm, labelled a norm, not a rule.
  function tankCalc(input) {
    input = input || {};
    var unit = input.unit || "ft";
    if (!TO_METRE[unit]) throw new Error("Unit must be feet, metres or inches.");
    var f = TO_METRE[unit];
    var volM3;
    if (input.shape === "cyl") {
      var d = pos(input.diameter, "Tank diameter") * f;
      var hc = pos(input.height, "Tank height") * f;
      volM3 = Math.PI * d * d / 4 * hc;
    } else if (input.shape === "rect" || !input.shape) {
      volM3 = pos(input.length, "Tank length") * f * (pos(input.width, "Tank width") * f) * (pos(input.height, "Tank height / depth") * f);
    } else {
      throw new Error("Shape must be rectangular or cylindrical.");
    }
    var litres = volM3 * LITRES_PER_M3;
    var people = num(input.people == null ? 0 : input.people, "People using the water", 0);
    if (Math.floor(people) !== people) throw new Error("People must be a whole number.");
    var perPerson = num(input.perPerson == null ? 135 : input.perPerson, "Litres per person per day", 0);
    var days = null;
    if (people > 0) {
      if (!(perPerson > 0)) throw new Error("Litres per person per day must be more than 0 when people is given.");
      days = round2(litres / (people * perPerson));
    }
    return {
      volM3: round2(volM3), volCft: round2(volM3 * CFT_PER_M3),
      litres: round2(litres), days: days, people: people, perPerson: perPerson
    };
  }
  TK.register("water-tank-capacity-calculator", function (root) {
    TK.calcTool(root, [
      { id: "shape", label: "Tank shape", type: "select", def: "rect", options: [{ v: "rect", t: "Rectangular / square" }, { v: "cyl", t: "Cylindrical (round)" }] },
      { id: "unit", label: "Dimensions are in", type: "select", def: "ft", options: [{ v: "ft", t: "Feet" }, { v: "m", t: "Metres" }, { v: "in", t: "Inches" }] },
      { id: "length", label: "Rectangular — length (also: height is shared below)", def: 1, min: 0 },
      { id: "width", label: "Rectangular — width", def: 1, min: 0 },
      { id: "diameter", label: "Cylindrical — diameter", def: 1, min: 0 },
      { id: "height", label: "Height / depth (both shapes)", def: 1, min: 0 },
      { id: "people", label: "People using this water — 0 to skip days of supply", def: 4, min: 0 },
      { id: "perPerson", label: "Litres per person per day (135 = CPWD norm, editable)", def: 135, min: 0 }
    ], function (v) {
      var r = tankCalc(v);
      var pairs = [["Capacity", fmt(r.litres) + " litres"], ["Volume", fmt(r.volM3) + " m³ / " + fmt(r.volCft) + " ft³"]];
      if (r.days != null) pairs.push(["Days of supply", fmt(r.days) + " days"]);
      var formula = v.shape === "cyl"
        ? "Formula (cylinder): volume = π × diameter² ÷ 4 × height = π × " + v.diameter + "² ÷ 4 × " + v.height + " (" + v.unit + ") = " + fmt(r.volM3) + " m³. "
        : "Formula (rectangle): volume = " + v.length + " × " + v.width + " × " + v.height + " (" + v.unit + ") = " + fmt(r.volM3) + " m³. ";
      return statGrid(pairs) +
        "<p>" + formula + "Litres = " + fmt(r.volM3) + " m³ × 1000 = <strong>" + fmt(r.litres) + " litres</strong>." +
        (r.days != null ? " Days of supply = " + fmt(r.litres) + " ÷ (" + r.people + " people × " + r.perPerson + " L/day) = <strong>" + fmt(r.days) + " days</strong>." : "") + "</p>" +
        "<p class='muted'>Conversions used: 1 m³ = 1000 litres and 1 ft³ ≈ 28.317 litres. Measure the INSIDE of the tank, and a real tank is rarely filled to the brim — knock off 5–10% for the overflow level if you need a safe figure. The 135 litres per person per day default is the CPWD norm for residences — a planning norm, not a rule; homes with gardens, washing machines or many guests use more, so edit it to your household. The Unit Converter changes one volume into another; this tool sizes an actual tank and how long it lasts.</p>";
    });
  }, makeLogic(tankCalc, { tankCalc: tankCalc }));
})();
