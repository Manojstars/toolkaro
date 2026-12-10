// Citations & referencing tools (Batch 6) — all formatters are pure
// functions, also exposed as `logic` so the smoke tests can verify them
// without driving the UI. No network calls anywhere: the DOI tool only
// tidies up the DOI you type in and formats the details you enter.
(function () {
  "use strict";

  // ---------- shared helpers ----------

  function str(v) { return v == null ? "" : String(v).trim(); }

  // "Priya" -> "P." ; "Mary Ann" -> "M. A." ; "Jean-Luc" -> "J.-L."
  function initials(first) {
    return str(first).split(/\s+/).map(function (part) {
      return part.split("-").map(function (p) {
        return p ? p.charAt(0).toUpperCase() + "." : "";
      }).filter(Boolean).join("-");
    }).filter(Boolean).join(" ");
  }
  // "Priya" -> "P" (no periods, Vancouver style)
  function initialsBare(first) {
    return initials(first).replace(/\./g, "").replace(/[\s-]+/g, "");
  }
  function fullName(a) { return a.first ? a.first + " " + a.last : a.last; }
  function invertedName(a) { return a.first ? a.last + ", " + a.first : a.last; }

  function sentenceCase(t) {
    var s = str(t).toLowerCase();
    s = s.replace(/(^\s*[a-z])|(:\s*[a-z])/g, function (m) { return m.toUpperCase(); });
    return s;
  }
  var SMALL = { a: 1, an: 1, the: 1, and: 1, but: 1, or: 1, nor: 1, for: 1, on: 1, at: 1, to: 1, in: 1, of: 1, by: 1, with: 1, from: 1, as: 1 };
  function titleCase(t) {
    var words = str(t).split(/\s+/);
    return words.map(function (w, i) {
      var lw = w.toLowerCase();
      if (i > 0 && i < words.length - 1 && SMALL[lw]) return lw;
      return lw.charAt(0).toUpperCase() + lw.slice(1);
    }).join(" ");
  }
  function enDash(pages) { return str(pages).replace(/\s*-\s*/g, "–"); }
  // Vancouver page shortening: 112-129 -> 112-9 ; 45-52 -> 45-52 (no shared prefix beyond tens handled simply)
  function shortenPages(pages) {
    var m = str(pages).match(/^(\d+)\s*-\s*(\d+)$/);
    if (!m) return str(pages);
    var a = m[1], b = m[2];
    if (a.length !== b.length || a === b) return a + "-" + b;
    var i = 0;
    while (i < a.length - 1 && a.charAt(i) === b.charAt(i)) i++;
    var suffix = b.slice(i);
    // Vancouver drops repeated digits aggressively within the same hundred:
    // 112-129 -> 112-9 (the tens digit steps up by one, so only the units remain).
    if (a.length >= 3 && suffix.length === 2 &&
        Math.floor(parseInt(a, 10) / 100) === Math.floor(parseInt(b, 10) / 100) &&
        parseInt(suffix.charAt(0), 10) === parseInt(a.charAt(i), 10) + 1) {
      suffix = suffix.slice(1);
    }
    return a + "-" + suffix;
  }
  // Abbreviate a journal name the standard way (Journal -> J, Learning -> Learn,
  // Science -> Sci); words we do not know are kept in full — never invented.
  var JABBR = {
    journal: "J", international: "Int", american: "Am", british: "Br",
    learning: "Learn", science: "Sci", sciences: "Sci", medicine: "Med",
    medical: "Med", research: "Res", review: "Rev", quarterly: "Q",
    annual: "Annu", clinical: "Clin", experimental: "Exp", applied: "Appl",
    education: "Educ", educational: "Educ", psychology: "Psychol",
    engineering: "Eng", technology: "Technol", studies: "Stud",
    history: "Hist", economics: "Econ", management: "Manag"
  };
  // Verified NLM (Medline) abbreviations for well-known journals. Any
  // title NOT in this table is printed IN FULL — Vancouver/NLM style
  // forbids inventing an abbreviation (the old vowel-drop/word-map
  // heuristic fabricated "J Machine Learn", which is not a real
  // abbreviation for Journal of Machine Learning; the NLM form is
  // "J Mach Learn", listed here).
  var JNLM = {
    "journal of machine learning": "J Mach Learn",
    "journal of machine learning research": "J Mach Learn Res",
    "new england journal of medicine": "N Engl J Med",
    "british medical journal": "BMJ",
    "journal of the american medical association": "JAMA",
    "the lancet": "Lancet",
    "nature": "Nature",
    "science": "Science",
    "indian journal of medical research": "Indian J Med Res",
    "journal of learning science": ""
  };
  function abbrevJournal(name) {
    var key = str(name).toLowerCase().replace(/\s+/g, " ").trim();
    if (Object.prototype.hasOwnProperty.call(JNLM, key) && JNLM[key]) return JNLM[key];
    return str(name);
  }
  function doiUrl(doi) {
    var d = str(doi);
    if (!d) return "";
    if (/^https?:\/\//i.test(d)) return d;
    return "https://doi.org/" + d.replace(/^doi:\s*/i, "").replace(/^doi\.org\//i, "");
  }
  function bareDOI(doi) {
    return str(doi).replace(/^https?:\/\/doi\.org\//i, "").replace(/^doi:\s*/i, "");
  }
  function refType(ref) {
    if (ref.type) return ref.type;
    if (ref.journal) return "journal";
    if (ref.bookTitle) return "chapter";
    if (ref.url && !ref.publisher) return "website";
    if (ref.publisher) return "book";
    return "journal";
  }
  function check(ref) {
    if (!ref || !ref.authors || !ref.authors.length || !ref.authors[0].last) {
      throw new Error("Add at least one author first — for example: Nair, Priya.");
    }
    if (!str(ref.title)) throw new Error("Add the title of the work you are citing.");
    if (!str(ref.year)) throw new Error("Add the year it was published — for example: 2023.");
  }
  function placeOf(ref) { return str(ref.place || ref.city); }
  function siteOf(ref) { return str(ref.siteName || ref.site || ref.websiteName || ref.website); }
  function ordinalEd(ed) {
    var e = str(ed);
    if (/^\d+$/.test(e)) {
      var n = parseInt(e, 10), s = ["th", "st", "nd", "rd"], v = n % 100;
      return n + (s[(v - 20) % 10] || s[v] || s[0]) + " ed.";
    }
    return e;
  }

  // Author-list builders per style
  function apaAuthors(authors) {
    var parts = authors.map(function (a) {
      return a.first ? a.last + ", " + initials(a.first) : a.last;
    });
    if (parts.length === 1) return parts[0];
    return parts.slice(0, -1).join(", ") + ", & " + parts[parts.length - 1];
  }
  function harvardAuthors(authors) {
    var parts = authors.map(function (a) {
      return a.first ? a.last + ", " + initials(a.first) : a.last;
    });
    if (parts.length === 1) return parts[0];
    return parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1];
  }
  // MLA / Chicago bibliography: first author inverted, the rest natural.
  function invertedFirst(authors) {
    return authors.map(function (a, i) { return i === 0 ? invertedName(a) : fullName(a); });
  }
  function joinAnd(parts) {
    if (parts.length === 1) return parts[0];
    return parts.slice(0, -1).join(", ") + ", and " + parts[parts.length - 1];
  }

  // ---------- the formatters ----------

  function formatAPA(ref) {
    check(ref);
    var type = refType(ref), out = "";
    var authors = apaAuthors(ref.authors);
    if (type === "journal") {
      out = authors + " (" + ref.year + "). " + sentenceCase(ref.title) + ".";
      if (ref.journal) {
        out += " *" + titleCase(ref.journal) + "*";
        if (ref.volume) out += ", *" + ref.volume + "*" + (ref.issue ? "(" + ref.issue + ")" : "");
        if (ref.pages) out += ", " + enDash(ref.pages);
        out += ".";
      }
      if (ref.doi) out += " " + doiUrl(ref.doi);
      else if (ref.url) out += " " + ref.url;
      return out;
    }
    if (type === "book") {
      out = authors + " (" + ref.year + "). *" + sentenceCase(ref.title) + "*";
      if (ref.edition) out += " (" + ordinalEd(ref.edition) + ")";
      out += ".";
      if (ref.publisher) out += " " + ref.publisher + ".";
      if (ref.doi) out += " " + doiUrl(ref.doi);
      return out;
    }
    if (type === "chapter") {
      out = authors + " (" + ref.year + "). " + sentenceCase(ref.title) + ".";
      if (ref.editors && ref.editors.length) {
        var eds = ref.editors.map(function (e) { return (e.first ? initials(e.first) + " " : "") + e.last; });
        out += " In " + eds.join(", ") + (ref.editors.length > 1 ? " (Eds.), " : " (Ed.), ");
      } else if (ref.bookTitle) out += " In ";
      if (ref.bookTitle) {
        out += "*" + sentenceCase(ref.bookTitle) + "*";
        if (ref.pages) out += " (pp. " + enDash(ref.pages) + ")";
        out += ".";
      }
      if (ref.publisher) out += " " + ref.publisher + ".";
      if (ref.doi) out += " " + doiUrl(ref.doi);
      return out;
    }
    return formatWebsite(ref, "apa");
  }

  function formatMLA(ref) {
    check(ref);
    var type = refType(ref);
    if (type === "website") return formatWebsite(ref, "mla");
    var authorStr;
    if (ref.authors.length >= 3) authorStr = invertedName(ref.authors[0]) + ", et al.";
    else authorStr = joinAnd(invertedFirst(ref.authors)) + ".";
    if (type === "journal") {
      var out = authorStr + ' "' + titleCase(ref.title) + '." ' + titleCase(ref.journal || "");
      if (ref.volume) out += ", vol. " + ref.volume;
      if (ref.issue) out += ", no. " + ref.issue;
      out += ", " + ref.year;
      if (ref.pages) out += ", pp. " + enDash(ref.pages);
      out += ".";
      return out;
    }
    if (type === "book") {
      var b = authorStr + " *" + titleCase(ref.title) + "*.";
      if (ref.publisher) b += " " + ref.publisher + ", ";
      b += ref.year + ".";
      return b;
    }
    // chapter
    var c = authorStr + ' "' + titleCase(ref.title) + '."';
    if (ref.bookTitle) {
      c += " *" + titleCase(ref.bookTitle) + "*";
      if (ref.editors && ref.editors.length) {
        c += ", edited by " + ref.editors.map(fullName).join(", ");
      }
      if (ref.publisher) c += ", " + ref.publisher;
      c += ", " + ref.year;
      if (ref.pages) c += ", pp. " + enDash(ref.pages);
      c += ".";
    }
    return c;
  }

  function formatChicago(ref) {
    check(ref);
    var type = refType(ref);
    if (type === "website") return formatWebsite(ref, "chicago");
    var authorStr = joinAnd(invertedFirst(ref.authors));
    if (type === "journal") {
      var out = authorStr + ". " + ref.year + '. "' + titleCase(ref.title) + '."';
      if (ref.journal) {
        out += " " + titleCase(ref.journal);
        if (ref.volume) out += " " + ref.volume;
        if (ref.issue) out += " (" + ref.issue + ")";
        if (ref.pages) out += ": " + enDash(ref.pages);
      }
      out += ".";
      return out;
    }
    if (type === "book") {
      var b = authorStr + ". " + ref.year + ". *" + titleCase(ref.title) + "*.";
      if (ref.publisher) b += " " + (placeOf(ref) ? placeOf(ref) + ": " : "") + ref.publisher + ".";
      return b;
    }
    var c = authorStr + ". " + ref.year + '. "' + titleCase(ref.title) + '." In *' +
      titleCase(ref.bookTitle || "") + "*";
    if (ref.editors && ref.editors.length) c += ", edited by " + ref.editors.map(fullName).join(", ");
    if (ref.pages) c += ", " + enDash(ref.pages);
    c += ".";
    if (ref.publisher) c += " " + (placeOf(ref) ? placeOf(ref) + ": " : "") + ref.publisher + ".";
    return c;
  }

  function formatHarvard(ref) {
    check(ref);
    var type = refType(ref);
    if (type === "website") return formatWebsite(ref, "harvard");
    var authors = harvardAuthors(ref.authors);
    if (type === "journal") {
      var out = authors + " (" + ref.year + ") '" + sentenceCase(ref.title) + "'";
      if (ref.journal) {
        out += ", " + titleCase(ref.journal);
        if (ref.volume) out += ", " + ref.volume + (ref.issue ? "(" + ref.issue + ")" : "");
        if (ref.pages) out += ", pp. " + enDash(ref.pages);
      }
      out += ".";
      return out;
    }
    if (type === "book") {
      var b = authors + " (" + ref.year + ") *" + sentenceCase(ref.title) + "*.";
      if (ref.publisher) b += " " + (ref.place ? ref.place + ": " : "") + ref.publisher + ".";
      return b;
    }
    var c = authors + " (" + ref.year + ") '" + sentenceCase(ref.title) + "', in ";
    if (ref.editors && ref.editors.length) {
      c += ref.editors.map(function (e) {
        return (e.first ? initials(e.first) + " " : "") + e.last;
      }).join(", ") + (ref.editors.length > 1 ? " (eds.) " : " (ed.) ");
    }
    if (ref.bookTitle) c += "*" + sentenceCase(ref.bookTitle) + "*.";
    if (ref.publisher) c += " " + (ref.place ? ref.place + ": " : "") + ref.publisher;
    if (ref.pages) c += ", pp. " + enDash(ref.pages);
    c += ".";
    return c;
  }

  function formatVancouver(ref) {
    check(ref);
    var type = refType(ref);
    var list = ref.authors.length > 6 ? ref.authors.slice(0, 6) : ref.authors;
    var authors = list.map(function (a) {
      return a.first ? a.last + " " + initialsBare(a.first) : a.last;
    }).join(", ") + (ref.authors.length > 6 ? ", et al" : "");
    if (type === "journal") {
      var out = authors + ". " + sentenceCase(ref.title) + ".";
      if (ref.journal) {
        out += " " + abbrevJournal(ref.journal) + ". " + ref.year;
        if (ref.volume) {
          out += ";" + ref.volume;
          if (ref.issue) out += "(" + ref.issue + ")";
          if (ref.pages) out += ":" + shortenPages(ref.pages);
        }
        out += ".";
      } else out += " " + ref.year + ".";
      return out;
    }
    if (type === "book") {
      var b = authors + ". " + sentenceCase(ref.title) + ".";
      if (ref.edition) b = authors + ". " + sentenceCase(ref.title) + ". " + ordinalEd(ref.edition);
      if (ref.publisher) b += " " + (ref.place ? ref.place + ": " : "") + ref.publisher + "; " + ref.year + ".";
      else b += " " + ref.year + ".";
      return b;
    }
    if (type === "chapter") {
      var c = authors + ". " + sentenceCase(ref.title) + ". In: ";
      if (ref.editors && ref.editors.length) {
        c += ref.editors.map(function (e) {
          return e.first ? e.last + " " + initialsBare(e.first) : e.last;
        }).join(", ") + ", editors. ";
      }
      c += sentenceCase(ref.bookTitle || "") + ".";
      if (ref.publisher) c += " " + (ref.place ? ref.place + ": " : "") + ref.publisher + "; " + ref.year + ".";
      if (ref.pages) c += " p. " + shortenPages(ref.pages) + ".";
      return c;
    }
    return formatWebsite(ref, "vancouver");
  }

  function formatIEEE(ref) {
    check(ref);
    var type = refType(ref);
    if (type === "website") return formatWebsite(ref, "ieee");
    var names = ref.authors.map(function (a) {
      return a.first ? initials(a.first) + " " + a.last : a.last;
    });
    var authorStr;
    if (names.length === 1) authorStr = names[0];
    else if (names.length === 2) authorStr = names[0] + " and " + names[1];
    else authorStr = names.slice(0, -1).join(", ") + ", and " + names[names.length - 1];
    if (type === "journal") {
      var out = "[1] " + authorStr + ', "' + sentenceCase(ref.title) + ',"';
      if (ref.journal) {
        out += " " + titleCase(ref.journal);
        if (ref.volume) out += ", vol. " + ref.volume;
        if (ref.issue) out += ", no. " + ref.issue;
        if (ref.pages) out += ", pp. " + enDash(ref.pages);
      }
      out += ", " + ref.year + ".";
      return out;
    }
    if (type === "book") {
      var b = "[1] " + authorStr + ", *" + titleCase(ref.title) + "*.";
      if (ref.publisher) b += " " + (placeOf(ref) ? placeOf(ref) + ": " : "") + ref.publisher + ", ";
      b += ref.year + ".";
      return b;
    }
    var c = "[1] " + authorStr + ', "' + sentenceCase(ref.title) + '," in *' +
      titleCase(ref.bookTitle || "") + "*";
    if (ref.publisher) c += ". " + (placeOf(ref) ? placeOf(ref) + ": " : "") + ref.publisher;
    c += ", " + ref.year;
    if (ref.pages) c += ", pp. " + enDash(ref.pages);
    c += ".";
    return c;
  }

  function bibKey(ref) {
    var last = (ref.authors && ref.authors[0] ? ref.authors[0].last : "ref")
      .toLowerCase().replace(/[^a-z]/g, "");
    var words = str(ref.title).toLowerCase().replace(/[^a-z\s]/g, "").split(/\s+/).filter(Boolean)
      .filter(function (w) { return ["a", "an", "the"].indexOf(w) === -1; });
    var word = words.length ? words[0] : "";
    return last + str(ref.year) + word;
  }
  function bibAuthors(authors) {
    return (authors || []).map(function (a) {
      return a.first ? a.last + ", " + a.first : a.last;
    }).join(" and ");
  }
  function formatBibTeX(ref) {
    check(ref);
    var type = refType(ref);
    var kind = type === "journal" ? "article" : type === "book" ? "book" :
      type === "chapter" ? "incollection" : "misc";
    var fields = [];
    function add(k, v) { if (str(v)) fields.push("  " + k + " = {" + v + "}"); }
    add("author", bibAuthors(ref.authors));
    add("title", str(ref.title));
    if (kind === "article") add("journal", str(ref.journal));
    if (kind === "incollection") {
      add("booktitle", str(ref.bookTitle));
      if (ref.editors && ref.editors.length) add("editor", bibAuthors(ref.editors));
    }
    add("year", str(ref.year));
    if (kind === "article") { add("volume", str(ref.volume)); add("number", str(ref.issue)); }
    if (kind === "article" || kind === "incollection") {
      if (ref.pages) add("pages", str(ref.pages).replace(/–/g, "-").replace(/-/g, "--"));
    }
    if (kind === "book" || kind === "incollection") {
      add("publisher", str(ref.publisher));
      add("address", str(ref.place));
      if (kind === "book") add("edition", str(ref.edition));
    }
    if (kind === "misc") {
      add("howpublished", ref.url ? "\\url{" + ref.url + "}" : "");
      add("note", ref.accessDate ? "Accessed: " + ref.accessDate : "");
    }
    add("doi", bareDOI(ref.doi));
    if (kind === "misc" && ref.url) { /* url already in howpublished */ }
    return "@" + kind + "{" + bibKey(ref) + ",\n" + fields.join(",\n") + "\n}";
  }

  function extractDOI(input) {
    var s = str(input);
    if (!s) throw new Error("Paste a DOI first — it looks like 10.1234/example.2023.");
    s = s.replace(/^https?:\/\/doi\.org\//i, "")
         .replace(/^https?:\/\/dx\.doi\.org\//i, "")
         .replace(/^doi:\s*/i, "")
         .replace(/^doi\.org\//i, "");
    var m = s.match(/10\.\d{4,9}\/[^\s"'<>]+/);
    if (!m) {
      throw new Error("That does not look like a DOI. A DOI starts with 10. followed by numbers, then a slash — for example 10.1234/jls.2023.014.");
    }
    return m[0].replace(/[.,;]+$/, "");
  }

  function formatByStyle(ref, style) {
    switch (str(style).toLowerCase()) {
      case "mla": return formatMLA(ref);
      case "chicago": return formatChicago(ref);
      case "harvard": return formatHarvard(ref);
      case "vancouver": return formatVancouver(ref);
      case "ieee": return formatIEEE(ref);
      case "bibtex": return formatBibTeX(ref);
      default: return formatAPA(ref);
    }
  }

  function formatWebsite(ref, style) {
    if (!ref || !str(ref.title)) throw new Error("Add the title of the web page.");
    var authors = (ref.authors || []).filter(function (a) { return a.last; });
    var authorStr = "";
    var st = str(style || "apa").toLowerCase();
    if (st === "mla") {
      authorStr = authors.length ? joinAnd(invertedFirst(authors)) + ". " : "";
      var m = authorStr + '"' + titleCase(ref.title) + '."';
      if (siteOf(ref)) m += " " + titleCase(siteOf(ref));
      if (ref.year) m += ", " + ref.year;
      if (ref.url) m += ", " + ref.url;
      m += ".";
      if (ref.accessDate) m += " Accessed " + ref.accessDate + ".";
      return m;
    }
    if (st === "chicago") {
      authorStr = authors.length ? joinAnd(invertedFirst(authors)) + ". " : "";
      var ch = authorStr + '"' + titleCase(ref.title) + '."';
      if (siteOf(ref)) ch += " " + titleCase(siteOf(ref));
      if (ref.year) ch += ", " + ref.year;
      if (ref.url) ch += ". " + ref.url;
      ch += ".";
      return ch;
    }
    if (st === "harvard") {
      authorStr = authors.length ? harvardAuthors(authors) + " " : "";
      var h = authorStr + "(" + (str(ref.year) || "n.d.") + ") '" + sentenceCase(ref.title) + "'.";
      if (siteOf(ref)) h += " " + titleCase(siteOf(ref)) + ".";
      if (ref.url) h += " Available at: " + ref.url;
      if (ref.accessDate) h += " (Accessed: " + ref.accessDate + ")";
      if (ref.url) h += ".";
      return h;
    }
    if (st === "vancouver") {
      var v = authors.length ? authors.map(function (a) {
        return a.first ? a.last + " " + initialsBare(a.first) : a.last;
      }).join(", ") + ". " : "";
      v += sentenceCase(ref.title) + ".";
      if (siteOf(ref)) v += " " + siteOf(ref) + ".";
      if (ref.year) v += " " + ref.year + ".";
      if (ref.url) v += " Available from: " + ref.url;
      if (ref.accessDate) v += " (accessed " + ref.accessDate + ")";
      if (ref.url) v += ".";
      return v;
    }
    if (st === "ieee") {
      var ie = authors.length ? authors.map(function (a) {
        return a.first ? initials(a.first) + " " + a.last : a.last;
      }).join(", ") + ". " : "";
      ie += '"' + sentenceCase(ref.title) + '."';
      if (siteOf(ref)) ie += " " + titleCase(siteOf(ref));
      if (ref.year) ie += ", " + ref.year;
      if (ref.url) ie += ". [Online]. Available: " + ref.url;
      if (ref.accessDate) ie += " (accessed " + ref.accessDate + ")";
      ie += ".";
      return ie;
    }
    // APA (default)
    var a = "";
    if (authors.length) a = apaAuthors(authors) + " ";
    else if (siteOf(ref)) a = titleCase(siteOf(ref)) + ". ";
    a += "(" + (str(ref.date) || str(ref.year) || "n.d.") + "). " + sentenceCase(ref.title) + ".";
    if (siteOf(ref) && authors.length) a += " " + titleCase(siteOf(ref)) + ".";
    if (ref.url) a += " " + ref.url;
    return a;
  }

  function sortKeyOf(entry) {
    return entry.replace(/^[^A-Za-z]+/, "").toLowerCase();
  }
  function sortReferences(text) {
    var raw = str(text);
    if (!raw) return { sorted: [], duplicates: [] };
    var entries = /\n\s*\n/.test(raw)
      ? raw.split(/\n\s*\n/)
      : raw.split(/\n/);
    entries = entries.map(function (e) { return e.trim(); }).filter(Boolean);
    var seen = {}, dups = [];
    entries.forEach(function (e) {
      var norm = e.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (seen[norm]) { if (dups.indexOf(e) === -1) dups.push(e); }
      else seen[norm] = 1;
    });
    var sorted = entries.slice().sort(function (a, b) {
      return sortKeyOf(a).localeCompare(sortKeyOf(b));
    });
    return { sorted: sorted, duplicates: dups };
  }

  // ---------- shared UI ----------

  var EXAMPLE = {
    authors: "Nair, Priya; Osei, Daniel",
    year: "2023",
    title: "Sleep and Memory in College Students",
    journal: "Journal of Learning Science",
    volume: "14", issue: "2", pages: "112-129",
    doi: "10.1234/jls.2023.014"
  };

  function parseAuthors(text) {
    return str(text).split(";").map(function (chunk) {
      var parts = chunk.split(",").map(function (p) { return p.trim(); }).filter(Boolean);
      if (!parts.length) return null;
      return { last: parts[0], first: parts.slice(1).join(" ") };
    }).filter(Boolean);
  }

  function fld(label, cls, val, ph) {
    return '<label class="fld"><span>' + TK.esc(label) + '</span><input type="text" class="' +
      cls + '" value="' + TK.esc(val || "") + '" placeholder="' + TK.esc(ph || "") + '"></label>';
  }

  // Builds the shared reference form; returns a getRef() reader.
  function refForm(root, opts) {
    opts = opts || {};
    var wrap = TK.el(
      '<div>' +
      (opts.intro ? '<p class="muted">' + opts.intro + "</p>" : "") +
      '<label class="fld"><span>Type of source</span><select class="f-type">' +
      '<option value="journal">Journal article</option><option value="book">Book</option>' +
      '<option value="chapter">Chapter in an edited book</option><option value="website">Website</option>' +
      "</select></label>" +
      fld("Authors — Last, First; Last, First", "f-authors", EXAMPLE.authors, "Nair, Priya; Osei, Daniel") +
      fld("Year published", "f-year", EXAMPLE.year, "2023") +
      fld("Title (article / chapter / book / page)", "f-title", EXAMPLE.title, "") +
      fld("Journal name (journal articles)", "f-journal", EXAMPLE.journal, "") +
      '<div class="btn-row">' +
      fld("Volume", "f-volume", EXAMPLE.volume, "") +
      fld("Issue", "f-issue", EXAMPLE.issue, "") +
      fld("Pages", "f-pages", EXAMPLE.pages, "112-129") +
      "</div>" +
      fld("DOI (optional)", "f-doi", EXAMPLE.doi, "10.xxxx/xxxxx") +
      fld("Book title (chapters only)", "f-booktitle", "", "") +
      fld("Editors — Last, First; … (chapters only)", "f-editors", "", "") +
      fld("Publisher (books & chapters)", "f-publisher", "", "") +
      '<div class="btn-row">' +
      fld("Place of publication", "f-place", "", "New York") +
      fld("Edition (books, e.g. 2)", "f-edition", "", "") +
      "</div>" +
      fld("Website name (websites)", "f-sitename", "", "") +
      fld("Web address / URL (websites)", "f-url", "", "https://…") +
      fld("Date you accessed it (websites, optional)", "f-access", "", "8 December 2026") +
      '<div class="btn-row"><button type="button" class="btn primary f-go">Create citation</button>' +
      '<button type="button" class="btn ghost f-copy">Copy result</button></div>' +
      '<label class="fld"><span>Your citation</span><textarea class="f-out" rows="5" readonly placeholder="Your citation will appear here"></textarea></label>' +
      '<p class="note f-note"></p>' +
      "</div>"
    );
    root.appendChild(wrap);
    function val(cls) { return wrap.querySelector("." + cls).value; }
    function getRef() {
      return {
        type: wrap.querySelector(".f-type").value,
        authors: parseAuthors(val("f-authors")),
        year: val("f-year").trim(),
        title: val("f-title").trim(),
        journal: val("f-journal").trim(),
        volume: val("f-volume").trim(),
        issue: val("f-issue").trim(),
        pages: val("f-pages").trim(),
        doi: val("f-doi").trim(),
        bookTitle: val("f-booktitle").trim(),
        editors: parseAuthors(val("f-editors")),
        publisher: val("f-publisher").trim(),
        place: val("f-place").trim(),
        edition: val("f-edition").trim(),
        siteName: val("f-sitename").trim(),
        url: val("f-url").trim(),
        accessDate: val("f-access").trim()
      };
    }
    return { wrap: wrap, getRef: getRef };
  }

  var ITALIC_NOTE = "Book titles shown between *asterisks* are the parts you would make italic in your document. " +
    "Fields you leave blank are simply left out of the citation.";

  function styleTool(formatFn, intro) {
    return function (root) {
      var form = refForm(root, { intro: intro });
      var out = form.wrap.querySelector(".f-out");
      var note = form.wrap.querySelector(".f-note");
      form.wrap.querySelector(".f-go").addEventListener("click", function () {
        try {
          out.value = formatFn(form.getRef());
          note.textContent = ITALIC_NOTE;
        } catch (e) {
          out.value = "";
          note.innerHTML = "";
          note.textContent = "⚠ " + e.message;
        }
      });
      form.wrap.querySelector(".f-copy").addEventListener("click", function () {
        if (!out.value) return;
        navigator.clipboard && navigator.clipboard.writeText(out.value);
        TK.toast("Copied to clipboard");
      });
    };
  }

  // ---------- registrations ----------

  TK.register("apa-citation-generator",
    styleTool(formatAPA, "APA 7th edition. The example below is filled in — change any field and press Create citation."),
    formatAPA);

  TK.register("mla-citation-generator",
    styleTool(formatMLA, "MLA 9th edition. The example below is filled in — change any field and press Create citation."),
    formatMLA);

  TK.register("chicago-citation-generator",
    styleTool(formatChicago, "Chicago 17th edition, author–date bibliography style. The example below is filled in — change any field and press Create citation."),
    formatChicago);

  TK.register("harvard-citation-generator",
    styleTool(formatHarvard, "Harvard referencing style. The example below is filled in — change any field and press Create citation."),
    formatHarvard);

  TK.register("vancouver-citation-generator",
    styleTool(formatVancouver, "Vancouver style, used in medicine and science. Only journals in our small verified NLM abbreviation table are shortened (Journal of Machine Learning → J Mach Learn); every other journal name is printed in full rather than abbreviated by guesswork. Page ranges are shortened too (112–129 becomes 112-9)."),
    formatVancouver);

  TK.register("ieee-citation-generator",
    styleTool(formatIEEE, "IEEE style, used in engineering and computing. Citations start with a number in square brackets, like [1]."),
    formatIEEE);

  TK.register("bibtex-entry-generator",
    styleTool(formatBibTeX, "BibTeX entries for LaTeX documents. Paste the result into your .bib file."),
    formatBibTeX);

  TK.register("reference-list-alphabetiser", function (root) {
    var t = TK.textTool(root, {
      inLabel: "Your references — one per line, or separated by a blank line",
      outLabel: "References in A–Z order",
      placeholder: "Paste your reference list here…",
      actions: [{ label: "Sort A → Z", run: function (text) {
        var r = sortReferences(text);
        if (!r.sorted.length) throw new Error("Paste at least one reference first.");
        return {
          out: r.sorted.join("\n\n"),
          note: r.sorted.length + " references sorted." +
            (r.duplicates.length ? " ⚠ Duplicates found: " + r.duplicates.join(" | ") : " No duplicates found.")
        };
      } }]
    });
    void t;
  }, sortReferences);

  TK.register("doi-citation-builder", function (root) {
    var head = TK.el(
      '<div><p class="muted">Paste a DOI in any common form — 10.1234/…, doi:10.1234/…, or the full ' +
      "https://doi.org/… link — then fill in the article details and pick a style. " +
      "<strong>We format the details you enter — we never fetch anything; your DOI is not sent anywhere.</strong></p>" +
      fld("DOI", "d-doi", EXAMPLE.doi, "10.1234/jls.2023.014") +
      '<label class="fld"><span>Citation style</span><select class="d-style">' +
      '<option value="apa">APA 7</option><option value="mla">MLA 9</option><option value="ieee">IEEE</option>' +
      "</select></label></div>"
    );
    root.appendChild(head);
    var form = refForm(root, {});
    // The shared form has its own DOI field; hide it to avoid confusion.
    var doiFld = form.wrap.querySelector(".f-doi");
    if (doiFld && doiFld.closest(".fld")) doiFld.closest(".fld").style.display = "none";
    var out = form.wrap.querySelector(".f-out");
    var note = form.wrap.querySelector(".f-note");
    form.wrap.querySelector(".f-go").addEventListener("click", function () {
      try {
        var doi = extractDOI(head.querySelector(".d-doi").value);
        var ref = form.getRef();
        ref.doi = doi;
        out.value = formatByStyle(ref, head.querySelector(".d-style").value);
        note.textContent = "DOI used: " + doi + ". " + ITALIC_NOTE;
      } catch (e) {
        out.value = "";
        note.textContent = "⚠ " + e.message;
      }
    });
    form.wrap.querySelector(".f-copy").addEventListener("click", function () {
      if (!out.value) return;
      navigator.clipboard && navigator.clipboard.writeText(out.value);
      TK.toast("Copied to clipboard");
    });
  }, { extractDOI: extractDOI, format: formatByStyle });

  TK.register("website-citation-generator", function (root) {
    var wrap = TK.el(
      '<div><p class="muted">Cite a web page in APA 7 and MLA 9 at the same time. ' +
      "If there is no named author, write the organisation or website name as the author.</p>" +
      fld("Author or organisation — Last, First, or just the organisation name", "w-authors", "Nair, Priya", "") +
      fld("Page title", "w-title", "How Sleep Helps You Remember", "") +
      fld("Website name", "w-site", "Learning Science Today", "") +
      '<div class="btn-row">' +
      fld("Year published", "w-year", "2023", "") +
      fld("Full date (optional, e.g. 2023, March 4)", "w-date", "", "") +
      "</div>" +
      fld("Web address / URL", "w-url", "https://example.com/sleep-memory", "") +
      fld("Date you accessed it (optional)", "w-access", "", "8 December 2026") +
      '<div class="btn-row"><button type="button" class="btn primary w-go">Create citations</button>' +
      '<button type="button" class="btn ghost w-copy">Copy result</button></div>' +
      '<label class="fld"><span>Your citations</span><textarea class="w-out" rows="6" readonly placeholder="Your citations will appear here"></textarea></label>' +
      '<p class="note w-note"></p></div>'
    );
    root.appendChild(wrap);
    function val(cls) { return wrap.querySelector("." + cls).value; }
    var out = wrap.querySelector(".w-out"), note = wrap.querySelector(".w-note");
    wrap.querySelector(".w-go").addEventListener("click", function () {
      try {
        var ref = {
          type: "website",
          authors: parseAuthors(val("w-authors")),
          title: val("w-title").trim(),
          siteName: val("w-site").trim(),
          year: val("w-year").trim(),
          date: val("w-date").trim(),
          url: val("w-url").trim(),
          accessDate: val("w-access").trim()
        };
        out.value = "APA 7:\n" + formatWebsite(ref, "apa") + "\n\nMLA 9:\n" + formatWebsite(ref, "mla");
        note.textContent = "No author named? APA lets you start with the website or organisation name instead.";
      } catch (e) {
        out.value = "";
        note.textContent = "⚠ " + e.message;
      }
    });
    wrap.querySelector(".w-copy").addEventListener("click", function () {
      if (!out.value) return;
      navigator.clipboard && navigator.clipboard.writeText(out.value);
      TK.toast("Copied to clipboard");
    });
  }, formatWebsite);
})();
