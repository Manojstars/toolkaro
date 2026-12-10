// ToolKaro Batch 9 — Developer & Coding, Cluster C: Web & coding practice.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- helpers (same pattern as tools-b8-units.js) ---------- */
  function fmt(n) {
    if (typeof n !== "number" || !isFinite(n)) throw new Error("That calculation does not give a finite number.");
    var r = parseFloat(n.toFixed(6));
    return r === 0 ? 0 : r;
  }
  function num(v, label) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error("Enter a number for " + label + ".");
    return n;
  }
  function statGrid(pairs) {
    return '<div class="stat-grid">' + pairs.map(function (p) {
      return '<div class="stat"><strong>' + TK.esc(p[1]) + "</strong><span>" + TK.esc(p[0]) + "</span></div>";
    }).join("") + "</div>";
  }
  function errHtml(e) { return '<p class="err">⚠ ' + TK.esc(e.message) + "</p>"; }
  function working(steps) {
    return "<p><strong>Working</strong></p>" + steps.map(function (s) { return "<p>" + TK.esc(s) + "</p>"; }).join("");
  }
  function bind(wrap, update) {
    wrap.querySelectorAll("input,select,textarea").forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }
  function txt(wrap, cls) { return wrap.querySelector("." + cls).value; }
  function pre(text) { return '<pre class="sheet">' + TK.esc(text) + "</pre>"; }

  /* ================= 23. HTML Colour Code Picker =================
     The 148 CSS/HTML colour names (CSS Color Level 4 keywords, including
     rebeccapurple and the gray/grey spelling variants). */
  var NAMED_COLOURS = [
    ["aliceblue", "F0F8FF"], ["antiquewhite", "FAEBD7"], ["aqua", "00FFFF"], ["aquamarine", "7FFFD4"],
    ["azure", "F0FFFF"], ["beige", "F5F5DC"], ["bisque", "FFE4C4"], ["black", "000000"],
    ["blanchedalmond", "FFEBCD"], ["blue", "0000FF"], ["blueviolet", "8A2BE2"], ["brown", "A52A2A"],
    ["burlywood", "DEB887"], ["cadetblue", "5F9EA0"], ["chartreuse", "7FFF00"], ["chocolate", "D2691E"],
    ["coral", "FF7F50"], ["cornflowerblue", "6495ED"], ["cornsilk", "FFF8DC"], ["crimson", "DC143C"],
    ["cyan", "00FFFF"], ["darkblue", "00008B"], ["darkcyan", "008B8B"], ["darkgoldenrod", "B8860B"],
    ["darkgray", "A9A9A9"], ["darkgreen", "006400"], ["darkgrey", "A9A9A9"], ["darkkhaki", "BDB76B"],
    ["darkmagenta", "8B008B"], ["darkolivegreen", "556B2F"], ["darkorange", "FF8C00"], ["darkorchid", "9932CC"],
    ["darkred", "8B0000"], ["darksalmon", "E9967A"], ["darkseagreen", "8FBC8F"], ["darkslateblue", "483D8B"],
    ["darkslategray", "2F4F4F"], ["darkslategrey", "2F4F4F"], ["darkturquoise", "00CED1"], ["darkviolet", "9400D3"],
    ["deeppink", "FF1493"], ["deepskyblue", "00BFFF"], ["dimgray", "696969"], ["dimgrey", "696969"],
    ["dodgerblue", "1E90FF"], ["firebrick", "B22222"], ["floralwhite", "FFFAF0"], ["forestgreen", "228B22"],
    ["fuchsia", "FF00FF"], ["gainsboro", "DCDCDC"], ["ghostwhite", "F8F8FF"], ["gold", "FFD700"],
    ["goldenrod", "DAA520"], ["gray", "808080"], ["green", "008000"], ["greenyellow", "ADFF2F"],
    ["grey", "808080"], ["honeydew", "F0FFF0"], ["hotpink", "FF69B4"], ["indianred", "CD5C5C"],
    ["indigo", "4B0082"], ["ivory", "FFFFF0"], ["khaki", "F0E68C"], ["lavender", "E6E6FA"],
    ["lavenderblush", "FFF0F5"], ["lawngreen", "7CFC00"], ["lemonchiffon", "FFFACD"], ["lightblue", "ADD8E6"],
    ["lightcoral", "F08080"], ["lightcyan", "E0FFFF"], ["lightgoldenrodyellow", "FAFAD2"], ["lightgray", "D3D3D3"],
    ["lightgreen", "90EE90"], ["lightgrey", "D3D3D3"], ["lightpink", "FFB6C1"], ["lightsalmon", "FFA07A"],
    ["lightseagreen", "20B2AA"], ["lightskyblue", "87CEFA"], ["lightslategray", "778899"], ["lightslategrey", "778899"],
    ["lightsteelblue", "B0C4DE"], ["lightyellow", "FFFFE0"], ["lime", "00FF00"], ["limegreen", "32CD32"],
    ["linen", "FAF0E6"], ["magenta", "FF00FF"], ["maroon", "800000"], ["mediumaquamarine", "66CDAA"],
    ["mediumblue", "0000CD"], ["mediumorchid", "BA55D3"], ["mediumpurple", "9370DB"], ["mediumseagreen", "3CB371"],
    ["mediumslateblue", "7B68EE"], ["mediumspringgreen", "00FA9A"], ["mediumturquoise", "48D1CC"], ["mediumvioletred", "C71585"],
    ["midnightblue", "191970"], ["mintcream", "F5FFFA"], ["mistyrose", "FFE4E1"], ["moccasin", "FFE4B5"],
    ["navajowhite", "FFDEAD"], ["navy", "000080"], ["oldlace", "FDF5E6"], ["olive", "808000"],
    ["olivedrab", "6B8E23"], ["orange", "FFA500"], ["orangered", "FF4500"], ["orchid", "DA70D6"],
    ["palegoldenrod", "EEE8AA"], ["palegreen", "98FB98"], ["paleturquoise", "AFEEEE"], ["palevioletred", "DB7093"],
    ["papayawhip", "FFEFD5"], ["peachpuff", "FFDAB9"], ["peru", "CD853F"], ["pink", "FFC0CB"],
    ["plum", "DDA0DD"], ["powderblue", "B0E0E6"], ["purple", "800080"], ["rebeccapurple", "663399"],
    ["red", "FF0000"], ["rosybrown", "BC8F8F"], ["royalblue", "4169E1"], ["saddlebrown", "8B4513"],
    ["salmon", "FA8072"], ["sandybrown", "F4A460"], ["seagreen", "2E8B57"], ["seashell", "FFF5EE"],
    ["sienna", "A0522D"], ["silver", "C0C0C0"], ["skyblue", "87CEEB"], ["slateblue", "6A5ACD"],
    ["slategray", "708090"], ["slategrey", "708090"], ["snow", "FFFAFA"], ["springgreen", "00FF7F"],
    ["steelblue", "4682B4"], ["tan", "D2B48C"], ["teal", "008080"], ["thistle", "D8BFD8"],
    ["tomato", "FF6347"], ["turquoise", "40E0D0"], ["violet", "EE82EE"], ["wheat", "F5DEB3"],
    ["white", "FFFFFF"], ["whitesmoke", "F5F5F5"], ["yellow", "FFFF00"], ["yellowgreen", "9ACD32"]
  ].map(function (row) { return { name: row[0], hex: "#" + row[1] }; });

  function rgbToHslObj(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, s = 0;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function rgbToHsvObj(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) {
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: mx === 0 ? 0 : Math.round(d / mx * 100), v: Math.round(mx * 100) };
  }
  function colourInfo(hex) {
    var s = String(hex == null ? "" : hex).trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.split("").map(function (c) { return c + c; }).join("");
    if (!/^[0-9a-fA-F]{6}$/.test(s)) throw new Error("Enter a hex colour like #FF0000 or #F00 — 3 or 6 hex digits.");
    s = s.toUpperCase();
    var r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
    var name = null;
    for (var i = 0; i < NAMED_COLOURS.length; i++) {
      if (NAMED_COLOURS[i].hex === "#" + s) { name = NAMED_COLOURS[i].name; break; }
    }
    return { hex: "#" + s, rgb: { r: r, g: g, b: b }, hsl: rgbToHslObj(r, g, b), hsv: rgbToHsvObj(r, g, b), name: name };
  }
  var ColourPicker = { colourInfo: colourInfo, NAMED_COLOURS: NAMED_COLOURS };

  /* ================= 24. CSS Unit Converter =================
     CSS reference pixel rules: 1in = 96px, 1pt = 1/72in, 1pc = 12pt = 16px,
     1cm = 96/2.54 px, 1mm = 96/25.4 px. ch is skipped: it depends on the
     width of the "0" glyph in the actual font, which a converter cannot know. */
  var CSS_DEFAULT_CTX = { rootPx: 16, parentPx: 16, viewportW: 1280, viewportH: 800, percentBase: 400 };
  function cssUnits(value, fromUnit, ctx) {
    value = num(value, "the value");
    ctx = ctx || {};
    var c = {
      rootPx: ctx.rootPx != null ? num(ctx.rootPx, "the root font size") : CSS_DEFAULT_CTX.rootPx,
      parentPx: ctx.parentPx != null ? num(ctx.parentPx, "the parent font size") : CSS_DEFAULT_CTX.parentPx,
      viewportW: ctx.viewportW != null ? num(ctx.viewportW, "the viewport width") : CSS_DEFAULT_CTX.viewportW,
      viewportH: ctx.viewportH != null ? num(ctx.viewportH, "the viewport height") : CSS_DEFAULT_CTX.viewportH,
      percentBase: ctx.percentBase != null ? num(ctx.percentBase, "the percentage base") : CSS_DEFAULT_CTX.percentBase
    };
    if (c.rootPx <= 0 || c.parentPx <= 0 || c.viewportW <= 0 || c.viewportH <= 0 || c.percentBase <= 0) {
      throw new Error("Context sizes (root, parent, viewport, percentage base) must all be more than 0.");
    }
    var TO_PX = {
      px: 1, rem: c.rootPx, em: c.parentPx, "%": c.percentBase / 100,
      vw: c.viewportW / 100, vh: c.viewportH / 100,
      pt: 96 / 72, pc: 16, "in": 96, cm: 96 / 2.54, mm: 96 / 25.4
    };
    var unit = String(fromUnit == null ? "" : fromUnit).toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(TO_PX, unit)) {
      throw new Error("Unknown unit \"" + fromUnit + "\" — use px, rem, em, %, vw, vh, pt, pc, in, cm or mm. (ch is not supported: it depends on the font's \"0\" glyph width.)");
    }
    var px = value * TO_PX[unit];
    return {
      px: fmt(px), rem: fmt(px / c.rootPx), em: fmt(px / c.parentPx),
      percent: fmt(px / (c.percentBase / 100)), vw: fmt(px / (c.viewportW / 100)),
      vh: fmt(px / (c.viewportH / 100)), pt: fmt(px / (96 / 72)), pc: fmt(px / 16),
      inch: fmt(px / 96), cm: fmt(px / (96 / 2.54)), mm: fmt(px / (96 / 25.4))
    };
  }

  /* ================= 25. Keyboard Shortcut Reference Maker ================= */
  var SHORTCUT_SETS = {
    vscode: { label: "VS Code", rows: [
      { action: "Command Palette", keys: "Ctrl+Shift+P" },
      { action: "Quick Open file", keys: "Ctrl+P" },
      { action: "Toggle terminal", keys: "Ctrl+`" },
      { action: "Find in file", keys: "Ctrl+F" },
      { action: "Find and replace", keys: "Ctrl+H" },
      { action: "Toggle sidebar", keys: "Ctrl+B" },
      { action: "Duplicate line down", keys: "Shift+Alt+↓" },
      { action: "Move line up/down", keys: "Alt+↑ / Alt+↓" },
      { action: "Select next occurrence", keys: "Ctrl+D" },
      { action: "Format document", keys: "Shift+Alt+F" }
    ] },
    windows: { label: "Windows", rows: [
      { action: "Task View", keys: "Win+Tab" },
      { action: "Snap window left/right", keys: "Win+← / Win+→" },
      { action: "Lock the PC", keys: "Win+L" },
      { action: "Open Settings", keys: "Win+I" },
      { action: "Open File Explorer", keys: "Win+E" },
      { action: "Screenshot snip", keys: "Win+Shift+S" },
      { action: "Clipboard history", keys: "Win+V" },
      { action: "Emoji panel", keys: "Win+." },
      { action: "Switch apps", keys: "Alt+Tab" },
      { action: "Show desktop", keys: "Win+D" }
    ] },
    chrome: { label: "Chrome", rows: [
      { action: "New tab", keys: "Ctrl+T" },
      { action: "Reopen closed tab", keys: "Ctrl+Shift+T" },
      { action: "Close current tab", keys: "Ctrl+W" },
      { action: "Next tab", keys: "Ctrl+Tab" },
      { action: "Jump to address bar", keys: "Ctrl+L" },
      { action: "Bookmark this page", keys: "Ctrl+D" },
      { action: "Open history", keys: "Ctrl+H" },
      { action: "Open downloads", keys: "Ctrl+J" },
      { action: "Hard reload (skip cache)", keys: "Ctrl+Shift+R" },
      { action: "Open DevTools", keys: "F12" }
    ] }
  };
  function shortcutSheet(title, rows) {
    title = String(title == null || title === "" ? "Keyboard Shortcuts" : title).trim();
    if (!Array.isArray(rows) || rows.length === 0) throw new Error("Add at least one shortcut row (an action and its keys).");
    rows.forEach(function (row) {
      if (!row || !String(row.action || "").trim() || !String(row.keys || "").trim()) throw new Error("Every shortcut row needs both an action and its keys.");
    });
    var md = ["# " + title, "", "| Action | Shortcut |", "| --- | --- |"];
    var text = [title, new Array(title.length + 1).join("=")];
    rows.forEach(function (row) {
      md.push("| " + String(row.action).trim() + " | " + String(row.keys).trim() + " |");
      text.push(String(row.keys).trim() + " — " + String(row.action).trim());
    });
    return { markdown: md.join("\n"), text: text.join("\n") };
  }
  var ShortcutMaker = { shortcutSheet: shortcutSheet, SHORTCUT_SETS: SHORTCUT_SETS, STARTER_SETS: SHORTCUT_SETS };

  /* ================= 26. Regular Expression Cheatsheet Maker ================= */
  var REGEX_TOKENS = [
    { pattern: ".", meaning: "Any character except a newline", example: "c", sample: "cat" },
    { pattern: "\\d", meaning: "A digit (0–9)", example: "5", sample: "a5" },
    { pattern: "\\D", meaning: "Not a digit", example: "a", sample: "a5" },
    { pattern: "\\w", meaning: "A word character (letter, digit or _)", example: "a", sample: "a-5" },
    { pattern: "\\W", meaning: "Not a word character", example: "-", sample: "a-5" },
    { pattern: "\\s", meaning: "Whitespace (space, tab, newline)", example: " ", sample: "a b" },
    { pattern: "\\S", meaning: "Not whitespace", example: "a", sample: " a" },
    { pattern: "a*", meaning: "Zero or more of the previous item (*)", example: "aaa", sample: "aaab" },
    { pattern: "a+", meaning: "One or more of the previous item (+)", example: "aaa", sample: "aaab" },
    { pattern: "colou?r", meaning: "Zero or one of the previous item (? makes the u optional — matches colour and color)", example: "colour", sample: "colour" },
    { pattern: "^a", meaning: "Start of the string (or line): ^ anchors the match to the start", example: "a", sample: "abc" },
    { pattern: "c$", meaning: "End of the string (or line): $ anchors the match to the end", example: "c", sample: "abc" },
    { pattern: "^abc$", meaning: "The whole string is exactly abc", example: "abc", sample: "abc" },
    { pattern: "[abc]", meaning: "One character: a, b or c", example: "a", sample: "abc" },
    { pattern: "[^abc]", meaning: "One character that is not a, b or c", example: "z", sample: "abz" },
    { pattern: "[a-z]", meaning: "One lowercase letter in the range a–z", example: "m", sample: "9m9" },
    { pattern: "[0-9]", meaning: "One digit, written as a range (same as \\d)", example: "7", sample: "a7" },
    { pattern: "(abc)", meaning: "A group: matches abc together and captures it", example: "abc", sample: "xabcx" },
    { pattern: "a|b", meaning: "Either a or b (alternation)", example: "a", sample: "ab" },
    { pattern: "a{3}", meaning: "Exactly 3 of the previous item", example: "aaa", sample: "aaa" },
    { pattern: "a{2,4}", meaning: "Between 2 and 4 of the previous item", example: "aaa", sample: "aaa" },
    { pattern: "a{2,}", meaning: "2 or more of the previous item", example: "aaaa", sample: "aaaa" },
    { pattern: "\\bword\\b", meaning: "The whole word \"word\" (\\b is a word boundary)", example: "word", sample: "a word here" },
    { pattern: "\\.", meaning: "A literal dot (backslash escapes a special character)", example: ".", sample: "a.b" },
    { pattern: "\\*", meaning: "A literal asterisk", example: "*", sample: "a*b" },
    { pattern: "\\d+", meaning: "A whole number: one or more digits", example: "42", sample: "room 42" },
    { pattern: "[A-Za-z]+", meaning: "One or more letters (a word)", example: "Hello", sample: "123 Hello!" },
    { pattern: "a(?=b)", meaning: "An a that is followed by b (lookahead — b is not part of the match)", example: "a", sample: "ab" },
    { pattern: "(?:ab)+", meaning: "A non-capturing group, repeated one or more times", example: "abab", sample: "abab" },
    { pattern: "\\n", meaning: "A newline character", example: "\n", sample: "a\nb" }
  ];
  function makeRegexCheatsheet(ids) {
    var chosen = REGEX_TOKENS;
    if (Array.isArray(ids) && ids.length) {
      chosen = REGEX_TOKENS.filter(function (t) { return ids.indexOf(t.pattern) !== -1; });
      if (!chosen.length) throw new Error("None of those token ids match a known regex token.");
    }
    var lines = ["Regular Expression Cheatsheet", "=============================", ""];
    chosen.forEach(function (t) {
      lines.push(t.pattern + "  —  " + t.meaning + "  (example: \"" + t.example.replace(/\n/g, "\\n") + "\" in \"" + t.sample.replace(/\n/g, "\\n") + "\")");
    });
    return lines.join("\n");
  }
  var RegexCheatsheet = { REGEX_TOKENS: REGEX_TOKENS, makeRegexCheatsheet: makeRegexCheatsheet };

  /* ================= 27. Git Command Generator ================= */
  function needOpt(opts, key, label) {
    var v = opts && opts[key] != null ? String(opts[key]).trim() : "";
    if (!v) throw new Error("Enter " + label + " for this action.");
    return v;
  }
  function shellQuote(s) {
    // Single-quote for POSIX shells: the only safe general quoting.
    // Embedded single quotes become '\'' (close, escaped quote, reopen).
    return "'" + String(s).replace(/'/g, "'\\''") + "'";
  }
  function checkBranch(b) {
    // Subset of git check-ref-format rules.
    if (/^-/.test(b) || /\.\.|\.lock$|[~^:?*[\\]|\s|;|&|\||\$|`/.test(b) || b.indexOf("/") === 0 || /\/$/.test(b) || b === "@")
      throw new Error("That is not a safe/valid branch name — branch names cannot contain spaces, shell characters ($ ` ; & |), ~ ^ : ? * [ \\ or '..', cannot end in .lock or /, and cannot start with '-'.");
    return b;
  }
  function gitCommand(action, opts) {
    opts = opts || {};
    switch (action) {
      case "clone": {
        var url = needOpt(opts, "url", "the repository URL");
        return { command: "git clone " + shellQuote(url), explain: "Copies the remote repository at that URL into a new folder on your machine, including its full history." };
      }
      case "create-branch": {
        var b1 = checkBranch(needOpt(opts, "branch", "a branch name"));
        return { command: "git checkout -b " + shellQuote(b1), explain: "Creates a new branch called " + b1 + " and switches to it. The newer equivalent is: git switch -c " + b1 + ". Names are single-quoted so shell characters can never break out of the argument." };
      }
      case "switch-branch": {
        var b2 = checkBranch(needOpt(opts, "branch", "a branch name"));
        return { command: "git switch " + shellQuote(b2), explain: "Switches your working folder to the existing branch " + b2 + ". (Older tutorials use git checkout " + b2 + " for the same job.)" };
      }
      case "commit": {
        var msg = needOpt(opts, "message", "a commit message");
        return { command: "git commit -m " + shellQuote(msg), explain: "Records the changes you have staged (with git add) as a new commit with that message. The message is single-quoted with embedded single quotes escaped as '\\'', so $, backticks and double quotes inside it can NOT execute or expand when you paste this command." };
      }
      case "push": {
        var b3 = opts.branch ? checkBranch(String(opts.branch).trim()) : "main";
        return { command: "git push origin " + shellQuote(b3), explain: "Uploads your local commits on branch " + b3 + " to the remote called origin, so other people can see them." };
      }
      case "pull":
        return { command: "git pull", explain: "Downloads new commits from the remote and merges them into your current branch, bringing your copy up to date." };
      case "merge": {
        var b4 = checkBranch(needOpt(opts, "branch", "a branch name"));
        return { command: "git merge " + shellQuote(b4), explain: "Brings the commits from branch " + b4 + " into the branch you are currently on. Switch to the target branch first." };
      }
      case "undo-last-commit":
        return { command: "git reset --soft HEAD~1", explain: "Undoes your last commit but keeps all its changes staged, so you can edit them and commit again. Nothing is deleted — that is what \"soft\" means here." };
      case "discard-file-changes": {
        var f = needOpt(opts, "file", "a file path");
        return { command: "git checkout -- " + shellQuote(f), explain: "Throws away the uncommitted changes in " + f + " and restores the last committed version. This cannot be undone, so be sure first. (Newer Git: git restore " + f + ".)" };
      }
      case "view-log":
        return { command: "git log --oneline", explain: "Shows the commit history, one commit per line with its short id and message. Press q to leave the list." };
      case "stash":
        return { command: "git stash", explain: "Shelves your uncommitted changes so your working folder becomes clean. Bring them back later with git stash pop." };
      case "add-remote": {
        var name = opts.name ? String(opts.name).trim() : "origin";
        var rurl = needOpt(opts, "url", "the repository URL");
        return { command: "git remote add " + shellQuote(name) + " " + shellQuote(rurl), explain: "Registers the remote repository at that URL under the short name " + name + ", so git push and git pull know where to talk to." };
      }
      default:
        throw new Error("Unknown action \"" + action + "\" — choose clone, create-branch, switch-branch, commit, push, pull, merge, undo-last-commit, discard-file-changes, view-log, stash or add-remote.");
    }
  }

  /* ================= 28. Linux Command Reference Maker ================= */
  var LINUX_COMMANDS = [
    { cmd: "ls", what: "List the files and folders in a directory", example: "ls -la" },
    { cmd: "cd", what: "Change the current directory", example: "cd /home/user/projects" },
    { cmd: "pwd", what: "Print the full path of the current directory", example: "pwd" },
    { cmd: "mkdir", what: "Create a new directory", example: "mkdir notes" },
    { cmd: "rmdir", what: "Remove an empty directory", example: "rmdir notes" },
    { cmd: "touch", what: "Create an empty file (or update its timestamp)", example: "touch list.txt" },
    { cmd: "cp", what: "Copy a file or folder", example: "cp report.txt report-backup.txt" },
    { cmd: "mv", what: "Move or rename a file or folder", example: "mv old.txt new.txt" },
    { cmd: "rm", what: "Delete a file (permanent — there is no recycle bin)", example: "rm temp.txt" },
    { cmd: "cat", what: "Print a whole file to the screen", example: "cat list.txt" },
    { cmd: "less", what: "Read a file one screen at a time (q to quit)", example: "less long-log.txt" },
    { cmd: "head", what: "Show the first lines of a file (10 by default)", example: "head -n 5 data.csv" },
    { cmd: "tail", what: "Show the last lines of a file — handy for logs", example: "tail -f app.log" },
    { cmd: "grep", what: "Search for text inside files", example: "grep \"error\" app.log" },
    { cmd: "find", what: "Find files by name or type under a folder", example: "find . -name \"*.txt\"" },
    { cmd: "chmod", what: "Change a file's permissions", example: "chmod 755 script.sh" },
    { cmd: "chown", what: "Change who owns a file", example: "sudo chown manu report.txt" },
    { cmd: "echo", what: "Print text, or write it into a file with >", example: "echo \"hello\" > hello.txt" },
    { cmd: "wc", what: "Count lines, words and characters in a file", example: "wc -l data.csv" },
    { cmd: "sort", what: "Sort the lines of a file", example: "sort names.txt" },
    { cmd: "uniq", what: "Remove repeated neighbouring lines (sort first)", example: "sort names.txt | uniq" },
    { cmd: "diff", what: "Show the line-by-line differences between two files", example: "diff old.txt new.txt" },
    { cmd: "tar", what: "Bundle files into an archive (often with gzip)", example: "tar -czf backup.tar.gz folder/" },
    { cmd: "df", what: "Show free disk space on each filesystem", example: "df -h" },
    { cmd: "du", what: "Show how much space a folder uses", example: "du -sh projects/" },
    { cmd: "ps", what: "List the processes currently running", example: "ps aux" },
    { cmd: "top", what: "Live view of processes and CPU/memory use (q to quit)", example: "top" },
    { cmd: "kill", what: "Stop a process by its process id (PID)", example: "kill 1234" },
    { cmd: "man", what: "Open the manual page for a command", example: "man grep" },
    { cmd: "history", what: "Show the commands you ran earlier in this shell", example: "history | tail -20" }
  ];
  function makeLinuxSheet(ids, customRows) {
    var chosen = LINUX_COMMANDS;
    if (Array.isArray(ids) && ids.length) {
      chosen = LINUX_COMMANDS.filter(function (c) { return ids.indexOf(c.cmd) !== -1; });
      if (!chosen.length) throw new Error("None of those ids match a known Linux command.");
    }
    var rows = chosen.slice();
    if (Array.isArray(customRows)) {
      customRows.forEach(function (row) {
        if (!row || !String(row.cmd || "").trim()) throw new Error("Every custom row needs a command name.");
        rows.push({ cmd: String(row.cmd).trim(), what: String(row.what || "").trim(), example: String(row.example || "").trim() });
      });
    }
    if (!rows.length) throw new Error("Pick at least one command for the sheet.");
    var lines = ["Linux Command Reference", "=======================", ""];
    rows.forEach(function (c) {
      lines.push(c.cmd + " — " + c.what + (c.example ? "  Example: " + c.example : ""));
    });
    return lines.join("\n");
  }
  var LinuxRef = { LINUX_COMMANDS: LINUX_COMMANDS, makeLinuxSheet: makeLinuxSheet };

  /* ================= 29. SQL Query Practice Worksheet =================
     Checking is pattern-based: it looks for the key parts of the query in
     your text. It does NOT run SQL — the page says so honestly. */
  var EMPLOYEES = [
    { id: 1, name: "Aarav Sharma", dept: "Sales", salary: 60000, city: "Delhi" },
    { id: 2, name: "Priya Nair", dept: "Engineering", salary: 95000, city: "Bengaluru" },
    { id: 3, name: "Rohan Mehta", dept: "Sales", salary: 55000, city: "Mumbai" },
    { id: 4, name: "Sneha Iyer", dept: "HR", salary: 50000, city: "Chennai" },
    { id: 5, name: "Vikram Rao", dept: "Engineering", salary: 105000, city: "Hyderabad" },
    { id: 6, name: "Ananya Das", dept: "Sales", salary: 72000, city: "Kolkata" },
    { id: 7, name: "Kabir Singh", dept: "Marketing", salary: 48000, city: "Delhi" },
    { id: 8, name: "Meera Joshi", dept: "Engineering", salary: 88000, city: "Pune" }
  ];
  var SQL_QUESTIONS = [
    { id: "Q1", q: "Write a query to list the names of employees in the 'Sales' department.",
      check: { mustInclude: ["select", "name", "from employees", "where", "dept", "sales"], mustNotInclude: [] },
      modelAnswer: "SELECT name FROM employees WHERE dept = 'Sales';",
      expectedResult: ["Aarav Sharma", "Rohan Mehta", "Ananya Das"] },
    { id: "Q2", q: "Write a query to list all details of employees who work in Delhi.",
      check: { mustInclude: ["select", "from employees", "where", "city", "delhi"], mustNotInclude: [] },
      modelAnswer: "SELECT * FROM employees WHERE city = 'Delhi';",
      expectedResult: ["Aarav Sharma", "Kabir Singh"] },
    { id: "Q3", q: "Write a query to list the names of employees who earn more than 80000.",
      check: { mustInclude: ["select", "name", "from employees", "where", "salary", ">", "80000"], mustNotInclude: [] },
      modelAnswer: "SELECT name FROM employees WHERE salary > 80000;",
      expectedResult: ["Priya Nair", "Vikram Rao", "Meera Joshi"] },
    { id: "Q4", q: "Write a query to list names and salaries, highest salary first.",
      check: { mustInclude: ["select", "name", "salary", "from employees", "order by", "desc"], mustNotInclude: ["asc"] },
      modelAnswer: "SELECT name, salary FROM employees ORDER BY salary DESC;",
      expectedResult: ["Vikram Rao", "Priya Nair", "Meera Joshi", "Ananya Das", "Aarav Sharma", "Rohan Mehta", "Sneha Iyer", "Kabir Singh"] },
    { id: "Q5", q: "Write a query to count how many employees there are in total.",
      check: { mustInclude: ["select", "count", "from employees"], mustNotInclude: [] },
      modelAnswer: "SELECT COUNT(*) FROM employees;",
      expectedResult: [8] },
    { id: "Q6", q: "Write a query to find the average salary in the Engineering department.",
      check: { mustInclude: ["select", "avg", "salary", "from employees", "where", "dept", "engineering"], mustNotInclude: [] },
      modelAnswer: "SELECT AVG(salary) FROM employees WHERE dept = 'Engineering';",
      expectedResult: [96000] }
  ];
  function checkSql(questionId, sql) {
    var q = null;
    SQL_QUESTIONS.forEach(function (item) { if (item.id === questionId) q = item; });
    if (!q && typeof questionId === "number") q = SQL_QUESTIONS[questionId];
    if (!q) throw new Error("Unknown question \"" + questionId + "\" — use one of Q1 to Q6.");
    var text = String(sql == null ? "" : sql).toLowerCase();
    if (!text.trim()) throw new Error("Write your SQL query first, then check it.");
    var hints = [];
    q.check.mustInclude.forEach(function (frag) {
      if (text.indexOf(frag) === -1) hints.push("Your query is missing \"" + frag + "\" — the model answer uses it.");
    });
    (q.check.mustNotInclude || []).forEach(function (frag) {
      if (text.indexOf(frag) !== -1) hints.push("Your query contains \"" + frag + "\", which this question does not call for.");
    });
    return { ok: hints.length === 0, hints: hints };
  }
  var SqlPractice = { EMPLOYEES: EMPLOYEES, SQL_QUESTIONS: SQL_QUESTIONS, checkSql: checkSql };

  /* ================= 30. Database Normal Form Checker =================
     Attribute closure over the given FDs, candidate keys by subset search,
     then: 2NF — no non-prime attribute in the closure of part of a composite
     candidate key; 3NF — no non-prime attribute in the closure of a
     non-superkey determinant; BCNF — no non-superkey determinant at all.
     Attributes are assumed atomic, so every relation starts at 1NF. */
  function parseAttrs(attrsStr) {
    var s = String(attrsStr == null ? "" : attrsStr).trim();
    if (!s) throw new Error("List the attributes first, like A,B,C.");
    var parts = s.indexOf(",") !== -1 ? s.split(",").map(function (x) { return x.trim(); }) : s.split(/\s+/).filter(Boolean);
    if (parts.length === 1 && s.indexOf(",") === -1 && s.indexOf(" ") === -1 && s.length > 1 && !/\s/.test(s)) {
      // "ABC" written without separators: single letters only.
      if (/^[A-Za-z]+$/.test(s)) parts = s.split("");
    }
    parts = parts.filter(Boolean);
    var seen = {};
    parts.forEach(function (a) {
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(a)) throw new Error("Attribute names must start with a letter and use only letters, digits and _ — check \"" + a + "\".");
      if (seen[a]) throw new Error("Attribute " + a + " is listed twice.");
      seen[a] = true;
    });
    if (parts.length > 8) throw new Error("This checker handles up to 8 attributes so the closure table stays readable.");
    return parts;
  }
  function parseAttrSet(text, attrs, sideLabel) {
    var t = String(text).trim();
    var parts = t.indexOf(",") !== -1 ? t.split(",").map(function (x) { return x.trim(); }) : [t];
    if (parts.length === 1 && /^[A-Za-z]+$/.test(t) && t.length > 1) {
      // "BC" means the set {B, C} when B and C are both single-letter attributes.
      var singles = t.split("");
      if (singles.every(function (ch) { return attrs.indexOf(ch) !== -1; })) parts = singles;
    }
    var set = [];
    parts.filter(Boolean).forEach(function (a) {
      if (attrs.indexOf(a) === -1) throw new Error("The " + sideLabel + " mentions \"" + a + "\", which is not one of the attributes.");
      if (set.indexOf(a) === -1) set.push(a);
    });
    if (!set.length) throw new Error("A functional dependency needs at least one attribute on its " + sideLabel + ".");
    return set;
  }
  function parseFds(fdsStr, attrs) {
    var raw = String(fdsStr == null ? "" : fdsStr).split(/[;\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!raw.length) throw new Error("Enter at least one functional dependency, like A->B; BC->D.");
    return raw.map(function (line) {
      var sides = line.split("->");
      if (sides.length !== 2) throw new Error("Each dependency must look like X->Y — check \"" + line + "\".");
      return { lhs: parseAttrSet(sides[0], attrs, "left side"), rhs: parseAttrSet(sides[1], attrs, "right side") };
    });
  }
  function setKey(set, attrs) { return attrs.filter(function (a) { return set.indexOf(a) !== -1; }).join(""); }
  function closureOf(start, fds, attrs) {
    var result = start.slice();
    var changed = true;
    while (changed) {
      changed = false;
      fds.forEach(function (fd) {
        if (fd.lhs.every(function (a) { return result.indexOf(a) !== -1; })) {
          fd.rhs.forEach(function (a) { if (result.indexOf(a) === -1) { result.push(a); changed = true; } });
        }
      });
    }
    return attrs.filter(function (a) { return result.indexOf(a) !== -1; });
  }
  function analyseNormalForm(attrsStr, fdsStr) {
    var attrs = parseAttrs(attrsStr);
    var fds = parseFds(fdsStr, attrs);
    // All non-empty subsets, smallest first.
    var subsets = [];
    for (var mask = 1; mask < (1 << attrs.length); mask++) {
      var sub = [];
      for (var i = 0; i < attrs.length; i++) if (mask & (1 << i)) sub.push(attrs[i]);
      subsets.push(sub);
    }
    subsets.sort(function (a, b) { return a.length - b.length; });
    var closures = {}, closureSets = {};
    subsets.forEach(function (sub) {
      var cl = closureOf(sub, fds, attrs);
      closures[setKey(sub, attrs)] = setKey(cl, attrs);
      closureSets[setKey(sub, attrs)] = cl;
    });
    function isSuperkey(set) { return closureSets[setKey(set, attrs)].length === attrs.length; }
    var candidateKeys = [];
    subsets.forEach(function (sub) {
      if (!isSuperkey(sub)) return;
      var minimal = !candidateKeys.some(function (k) {
        return k.every(function (a) { return sub.indexOf(a) !== -1; }) && k.length < sub.length;
      });
      if (minimal) candidateKeys.push(sub);
    });
    var primeAttributes = [];
    candidateKeys.forEach(function (k) { k.forEach(function (a) { if (primeAttributes.indexOf(a) === -1) primeAttributes.push(a); }); });
    primeAttributes = attrs.filter(function (a) { return primeAttributes.indexOf(a) !== -1; });
    function isPrime(a) { return primeAttributes.indexOf(a) !== -1; }

    var reasons = [];
    // 2NF: non-prime attribute determined by part of a composite key.
    var partial = [];
    candidateKeys.forEach(function (k) {
      if (k.length < 2) return;
      for (var m = 1; m < (1 << k.length) - 1; m++) {
        var part = [];
        for (var j = 0; j < k.length; j++) if (m & (1 << j)) part.push(k[j]);
        closureSets[setKey(part, attrs)].forEach(function (a) {
          if (part.indexOf(a) === -1 && !isPrime(a)) partial.push({ part: setKey(part, attrs), attr: a, key: setKey(k, attrs) });
        });
      }
    });
    // 3NF / BCNF: scan every determinant subset.
    var transitive = [], bcnfOnly = [];
    subsets.forEach(function (sub) {
      if (isSuperkey(sub)) return;
      closureSets[setKey(sub, attrs)].forEach(function (a) {
        if (sub.indexOf(a) !== -1) return;
        if (!isPrime(a)) transitive.push({ det: setKey(sub, attrs), attr: a });
        else bcnfOnly.push({ det: setKey(sub, attrs), attr: a });
      });
    });
    var highest;
    if (partial.length) {
      highest = "1NF";
      var p0 = partial[0];
      reasons.push("2NF fails: non-prime attribute " + p0.attr + " depends on " + p0.part + ", which is only part of the candidate key " + p0.key + " (a partial dependency).");
    } else {
      reasons.push("2NF holds: no non-prime attribute depends on just part of a candidate key.");
      if (transitive.length) {
        highest = "2NF";
        var t0 = transitive[0];
        reasons.push("3NF fails: " + t0.det + " -> " + t0.attr + " — " + t0.attr + " is a non-prime attribute and " + t0.det + " is not a superkey (a transitive-style dependency).");
      } else {
        reasons.push("3NF holds: every non-trivial determinant is a superkey, or the attribute it determines is prime.");
        if (bcnfOnly.length) {
          highest = "3NF";
          var b0 = bcnfOnly[0];
          reasons.push("BCNF fails: " + b0.det + " -> " + b0.attr + " — " + b0.det + " determines " + b0.attr + " but " + b0.det + " is not a superkey. 3NF still holds because " + b0.attr + " is a prime attribute.");
        } else {
          highest = "BCNF";
          reasons.push("BCNF holds: every non-trivial determinant is a superkey.");
        }
      }
    }
    return {
      candidateKeys: candidateKeys.map(function (k) { return setKey(k, attrs); }),
      primeAttributes: primeAttributes,
      highest: highest,
      reasons: reasons,
      closures: closures
    };
  }
  var NormalForm = { analyseNormalForm: analyseNormalForm };

  /* ================= renders ================= */

  TK.register("html-colour-code-picker-cs-lab", function (root) {
    var grid = NAMED_COLOURS.map(function (c) {
      return '<button type="button" class="swatch" data-hex="' + c.hex + '" title="' + TK.esc(c.name + " " + c.hex) + '" style="background:' + c.hex + '"></button>';
    }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Pick a colour</span><input type="color" class="f-pick" value="#008080"></label>' +
      '<label class="fld"><span>…or type a hex code</span><input type="text" class="f-hex" value="#008080"></label>' +
      '<label class="fld"><span>Search the 148 named colours</span><input type="text" class="f-search" placeholder="try teal, coral, navy…"></label>' +
      '<div class="swatches">' + grid + "</div>" +
      '<p class="note">A picker plus the full named-colour library for HTML/CSS coursework. (The Design Colour Converter instead converts values you type between formats.) Click any swatch to load that colour.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    wrap.querySelectorAll(".swatch").forEach(function (btn) {
      btn.addEventListener("click", function () {
        wrap.querySelector(".f-hex").value = btn.getAttribute("data-hex");
        wrap.querySelector(".f-pick").value = btn.getAttribute("data-hex");
        update();
      });
    });
    wrap.querySelector(".f-pick").addEventListener("input", function () {
      wrap.querySelector(".f-hex").value = wrap.querySelector(".f-pick").value.toUpperCase();
    });
    wrap.querySelector(".f-search").addEventListener("input", function () {
      var q = wrap.querySelector(".f-search").value.trim().toLowerCase();
      wrap.querySelectorAll(".swatch").forEach(function (btn) {
        btn.style.display = btn.getAttribute("title").toLowerCase().indexOf(q) === -1 ? "none" : "";
      });
    });
    function update() {
      try {
        var info = colourInfo(txt(wrap, "f-hex"));
        out.innerHTML =
          '<div class="stat" style="background:' + info.hex + ';min-height:44px"></div>' +
          statGrid([
            ["Hex", info.hex], ["RGB", "rgb(" + info.rgb.r + ", " + info.rgb.g + ", " + info.rgb.b + ")"],
            ["HSL", "hsl(" + info.hsl.h + ", " + info.hsl.s + "%, " + info.hsl.l + "%)"],
            ["HSV", "hsv(" + info.hsv.h + ", " + info.hsv.s + "%, " + info.hsv.v + "%)"],
            ["CSS name", info.name || "— (no named colour matches this hex)"]
          ]) +
          "<p><strong>Copy-ready snippets</strong></p>" +
          pre("color: " + info.hex.toLowerCase() + ";\nbackground-color: " + info.hex.toLowerCase() + ";\n<p style=\"color: " + info.hex.toLowerCase() + "\">Sample text</p>");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, ColourPicker);

  TK.register("css-unit-converter-cs-lab", function (root) {
    var units = ["px", "rem", "em", "%", "vw", "vh", "pt", "pc", "in", "cm", "mm"];
    var opts = units.map(function (u) { return '<option value="' + u + '">' + u + "</option>"; }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Value</span><input type="number" class="f-v" value="16" step="any"></label>' +
      '<label class="fld"><span>From unit</span><select class="f-from">' + opts + "</select></label>" +
      '<label class="fld"><span>Root font size (px, for rem)</span><input type="number" class="f-root" value="16" step="any"></label>' +
      '<label class="fld"><span>Parent font size (px, for em)</span><input type="number" class="f-parent" value="16" step="any"></label>' +
      '<label class="fld"><span>Viewport width (px, for vw)</span><input type="number" class="f-vw" value="1280" step="any"></label>' +
      '<label class="fld"><span>Viewport height (px, for vh)</span><input type="number" class="f-vh" value="800" step="any"></label>' +
      '<label class="fld"><span>Percentage base (px — the size 100% refers to)</span><input type="number" class="f-base" value="400" step="any"></label>' +
      '<p class="note">Rules used (the CSS reference pixel): 1in = 96px, 1pt = 1/72in, 1pc = 12pt, 1cm = 96/2.54px, 1mm = 96/25.4px. The ch unit is not included: 1ch is the width of the "0" glyph in the actual font being used, so no fixed conversion exists without the font.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function ctx() {
      return { rootPx: parseFloat(wrap.querySelector(".f-root").value), parentPx: parseFloat(wrap.querySelector(".f-parent").value), viewportW: parseFloat(wrap.querySelector(".f-vw").value), viewportH: parseFloat(wrap.querySelector(".f-vh").value), percentBase: parseFloat(wrap.querySelector(".f-base").value) };
    }
    function update() {
      try {
        var r = cssUnits(parseFloat(wrap.querySelector(".f-v").value), wrap.querySelector(".f-from").value, ctx());
        out.innerHTML = statGrid([
          ["px", r.px + "px"], ["rem", r.rem + "rem"], ["em", r.em + "em"], ["%", r.percent + "%"],
          ["vw", r.vw + "vw"], ["vh", r.vh + "vh"], ["pt", r.pt + "pt"], ["pc", r.pc + "pc"],
          ["in", r.inch + "in"], ["cm", r.cm + "cm"], ["mm", r.mm + "mm"]
        ]) + working([
          "Everything is converted through pixels first: the value is turned into px using the rule for its unit, then px is turned into every other unit.",
          "rem uses the root font size, em uses the parent font size, % uses the percentage base, and vw/vh use 1% of the viewport width/height."
        ]);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, cssUnits);

  TK.register("keyboard-shortcut-reference-maker", function (root) {
    var setOpts = Object.keys(SHORTCUT_SETS).map(function (k) { return '<option value="' + k + '">' + SHORTCUT_SETS[k].label + "</option>"; }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Sheet title</span><input type="text" class="f-title" value="My VS Code Shortcuts"></label>' +
      '<label class="fld"><span>Starter set</span><select class="f-set">' + setOpts + "</select></label>" +
      '<label class="fld"><span>Your own rows (one per line: Action | Keys) — added after the starter set</span><textarea class="f-custom" rows="3" placeholder="Open settings | Ctrl+,"></textarea></label>' +
      '<p class="note">Pick a starter set (VS Code, Windows or Chrome, 10 shortcuts each), add your own rows, and copy the finished sheet as Markdown or plain text for your notes or lab record.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var set = SHORTCUT_SETS[wrap.querySelector(".f-set").value];
        var rows = set.rows.slice();
        txt(wrap, "f-custom").split("\n").forEach(function (line) {
          var parts = line.split("|");
          if (parts.length === 2 && parts[0].trim() && parts[1].trim()) rows.push({ action: parts[0].trim(), keys: parts[1].trim() });
        });
        var sheet = shortcutSheet(txt(wrap, "f-title"), rows);
        out.innerHTML = "<p><strong>Markdown</strong></p>" + pre(sheet.markdown) + "<p><strong>Plain text</strong></p>" + pre(sheet.text);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, ShortcutMaker);

  TK.register("regex-cheatsheet-maker", function (root) {
    var boxes = REGEX_TOKENS.map(function (t, i) {
      return '<label class="chk"><input type="checkbox" class="f-tok" value="' + TK.esc(t.pattern) + '" checked> ' + TK.esc(t.pattern) + " — " + TK.esc(t.meaning) + "</label>";
    }).join("");
    var wrap = TK.el('<div><p class="note">Tick the syntax tokens you want on your personal cheatsheet. (For ready-made patterns for emails, dates and so on, use the Regex Patterns Library instead — this tool builds a syntax reference.)</p>' +
      '<div class="chk-list">' + boxes + '</div><div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var ids = [];
        wrap.querySelectorAll(".f-tok").forEach(function (box) { if (box.checked) ids.push(box.value); });
        out.innerHTML = pre(makeRegexCheatsheet(ids));
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, RegexCheatsheet);

  TK.register("git-command-generator", function (root) {
    var actions = [
      ["clone", "Clone a repository"], ["create-branch", "Create a branch"], ["switch-branch", "Switch branch"],
      ["commit", "Commit staged changes"], ["push", "Push to remote"], ["pull", "Pull from remote"],
      ["merge", "Merge a branch"], ["undo-last-commit", "Undo last commit (soft)"],
      ["discard-file-changes", "Discard changes in a file"], ["view-log", "View the log"],
      ["stash", "Stash changes"], ["add-remote", "Add a remote"]
    ];
    var opts = actions.map(function (a) { return '<option value="' + a[0] + '">' + a[1] + "</option>"; }).join("");
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>What do you want to do?</span><select class="f-action">' + opts + "</select></label>" +
      '<label class="fld"><span>Repository URL (clone / add-remote)</span><input type="text" class="f-url" value="https://github.com/example/project.git"></label>' +
      '<label class="fld"><span>Branch name (branch / merge / push)</span><input type="text" class="f-branch" value="login"></label>' +
      '<label class="fld"><span>Commit message (commit)</span><input type="text" class="f-message" value="Fix bug"></label>' +
      '<label class="fld"><span>File path (discard changes)</span><input type="text" class="f-file" value="src/app.js"></label>' +
      '<p class="note">Only the fields your chosen action needs are used. The explanation under each command says what it does in plain words — read it before running anything destructive.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = gitCommand(wrap.querySelector(".f-action").value, {
          url: txt(wrap, "f-url"), branch: txt(wrap, "f-branch"),
          message: txt(wrap, "f-message"), file: txt(wrap, "f-file")
        });
        out.innerHTML = pre(r.command) + "<p>" + TK.esc(r.explain) + "</p>";
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, gitCommand);

  TK.register("linux-command-reference-maker", function (root) {
    var boxes = LINUX_COMMANDS.map(function (c) {
      return '<label class="chk"><input type="checkbox" class="f-cmd" value="' + TK.esc(c.cmd) + '" checked> ' + TK.esc(c.cmd) + " — " + TK.esc(c.what) + "</label>";
    }).join("");
    var wrap = TK.el('<div>' +
      '<p class="note">Tick the commands you want, add your own rows, and copy the sheet for your lab record.</p>' +
      '<label class="fld"><span>Your own rows (one per line: command | what it does | example)</span><textarea class="f-custom" rows="3" placeholder="ssh | Log in to a remote machine | ssh user@server"></textarea></label>' +
      '<div class="chk-list">' + boxes + '</div><div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var ids = [];
        wrap.querySelectorAll(".f-cmd").forEach(function (box) { if (box.checked) ids.push(box.value); });
        var custom = [];
        txt(wrap, "f-custom").split("\n").forEach(function (line) {
          var parts = line.split("|");
          if (parts[0] && parts[0].trim()) custom.push({ cmd: parts[0].trim(), what: (parts[1] || "").trim(), example: (parts[2] || "").trim() });
        });
        out.innerHTML = pre(makeLinuxSheet(ids, custom));
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, LinuxRef);

  TK.register("sql-query-practice-worksheet", function (root) {
    var head = "<tr><th>id</th><th>name</th><th>dept</th><th>salary</th><th>city</th></tr>";
    var body = EMPLOYEES.map(function (e) {
      return "<tr><td>" + e.id + "</td><td>" + TK.esc(e.name) + "</td><td>" + TK.esc(e.dept) + "</td><td>" + e.salary + "</td><td>" + TK.esc(e.city) + "</td></tr>";
    }).join("");
    var qOpts = SQL_QUESTIONS.map(function (q) { return '<option value="' + q.id + '">' + q.id + ". " + TK.esc(q.q) + "</option>"; }).join("");
    var wrap = TK.el('<div>' +
      '<p class="note">The sample table <strong>employees(id, name, dept, salary, city)</strong>:</p>' +
      '<table class="tbl">' + head + body + "</table>" +
      '<label class="fld"><span>Question</span><select class="f-q">' + qOpts + "</select></label>" +
      '<label class="fld"><span>Your SQL</span><textarea class="f-sql" rows="3">SELECT name FROM employees WHERE dept = \'Sales\';</textarea></label>' +
      '<p class="note">Honest note: checking looks for the key parts of the query (the columns, table, conditions and keywords) — it does not run SQL, so a query can pass the check and still have a typo a real database would reject. Compare with the expected result and the model answer in the answer key below.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var qid = wrap.querySelector(".f-q").value;
        var q = SQL_QUESTIONS.filter(function (item) { return item.id === qid; })[0];
        var r = checkSql(qid, txt(wrap, "f-sql"));
        var verdict = r.ok
          ? '<p class="ok">✓ Your query contains all the key parts for this question.</p>'
          : r.hints.map(function (h) { return '<p class="err">⚠ ' + TK.esc(h) + "</p>"; }).join("");
        out.innerHTML = verdict +
          "<p><strong>Answer key (expected result)</strong></p>" +
          pre("Expected result: " + q.expectedResult.join(", ") + "\nModel answer: " + q.modelAnswer);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, SqlPractice);

  TK.register("database-normal-form-checker", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Attributes (comma-separated)</span><input type="text" class="f-attrs" value="A,B,C"></label>' +
      '<label class="fld"><span>Functional dependencies (separate with ; — e.g. A->B; BC->D)</span><textarea class="f-fds" rows="3">A->B; B->C</textarea></label>' +
      '<p class="note">This tool assumes every attribute is atomic, so the relation is already in 1NF — it checks 2NF, 3NF and BCNF from your FDs: closures are computed for every attribute set, candidate keys are the smallest sets whose closure is everything, and an attribute in a candidate key is called prime.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = analyseNormalForm(txt(wrap, "f-attrs"), txt(wrap, "f-fds"));
        var closureLines = Object.keys(r.closures).map(function (k) { return "{" + k + "}+ = {" + r.closures[k] + "}"; });
        out.innerHTML = statGrid([
          ["Candidate keys", r.candidateKeys.map(function (k) { return "{" + k + "}"; }).join(", ")],
          ["Prime attributes", r.primeAttributes.join(", ")],
          ["Highest normal form", r.highest]
        ]) + working(r.reasons) + "<p><strong>Closures</strong></p>" + pre(closureLines.join("\n"));
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, NormalForm);
})();
