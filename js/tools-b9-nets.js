// ToolKaro Batch 9 — Developer & Coding Expansion, Cluster D:
// Encoding, crypto & networks.
// All logic is pure and deterministic, exposed as the third argument to
// TK.register so tests can call it without driving the UI. Original code.
(function () {
  "use strict";

  /* ---------- helpers ---------- */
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
  // Seeded randomness only (same generator as mock-csv-generator) so the
  // practice generators are deterministic and testable.
  function mulberry32(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ================= shared IPv4 helpers ================= */
  function parseIp(ip) {
    var s = String(ip == null ? "" : ip).trim();
    var parts = s.split(".");
    if (parts.length !== 4) throw new Error("An IPv4 address has exactly 4 numbers separated by dots, like 192.168.0.1.");
    return parts.map(function (p) {
      if (!/^\d{1,3}$/.test(p)) throw new Error("\"" + p + "\" is not a whole number — each part of an IPv4 address is a number from 0 to 255.");
      var n = Number(p);
      if (n > 255) throw new Error("The part \"" + p + "\" is too big — each part of an IPv4 address is at most 255.");
      return n;
    });
  }
  function ipToNum(octets) { return ((octets[0] * 256 + octets[1]) * 256 + octets[2]) * 256 + octets[3]; }
  function numToIp(n) {
    return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256].join(".");
  }
  function parsePrefix(prefix) {
    var p = Number(prefix);
    if (!isFinite(p) || p !== Math.floor(p) || p < 0 || p > 32) throw new Error("The prefix length must be a whole number from 0 to 32, like 24.");
    return p;
  }
  function subnetInfo(ip, prefix) {
    var octets = parseIp(ip);
    var p = parsePrefix(prefix);
    var block = Math.pow(2, 32 - p);
    var ipNum = ipToNum(octets);
    var networkNum = Math.floor(ipNum / block) * block;
    var broadcastNum = networkNum + block - 1;
    var maskNum = 4294967296 - block;
    return {
      network: numToIp(networkNum), broadcast: numToIp(broadcastNum),
      mask: numToIp(maskNum),
      firstHost: p >= 31 ? numToIp(networkNum) : numToIp(networkNum + 1),
      lastHost: p >= 31 ? numToIp(broadcastNum) : numToIp(broadcastNum - 1),
      totalHosts: block,
      usableHosts: p >= 31 ? block : block - 2
    };
  }

  /* ================= 31. Caesar Cipher Lab ================= */
  function shiftLetter(ch, shift) {
    var code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) return String.fromCharCode(65 + ((code - 65 + shift) % 26 + 26) % 26);
    if (code >= 97 && code <= 122) return String.fromCharCode(97 + ((code - 97 + shift) % 26 + 26) % 26);
    return ch;
  }
  function normShift(shift) {
    var s = Number(shift);
    if (!isFinite(s) || s !== Math.floor(s)) throw new Error("The shift must be a whole number, like 3.");
    return ((s % 26) + 26) % 26;
  }
  var Caesar = {
    caesarLab: function (text, shift) {
      var s = normShift(shift);
      return String(text == null ? "" : text).split("").map(function (ch) { return shiftLetter(ch, s); }).join("");
    },
    caesarLabDecode: function (text, shift) {
      var s = normShift(shift);
      return String(text == null ? "" : text).split("").map(function (ch) { return shiftLetter(ch, -s); }).join("");
    },
    // All 25 decodes: the row for shift s shows the text decoded by s, so a
    // reader can spot the one row that reads as plain English.
    caesarBrute: function (text) {
      var rows = [];
      for (var s = 1; s <= 25; s++) rows.push({ shift: s, text: Caesar.caesarLabDecode(text, s) });
      return rows;
    },
    caesarMap: function (shift) {
      var s = normShift(shift);
      var pairs = [];
      for (var i = 0; i < 26; i++) {
        var plain = String.fromCharCode(65 + i);
        pairs.push({ plain: plain, cipher: shiftLetter(plain, s) });
      }
      return pairs;
    }
  };

  /* ================= 32. Vigenere Cipher Tool ================= */
  var Vigenere = {
    vigenere: function (text, key, decode) {
      var k = String(key == null ? "" : key).toUpperCase().replace(/[^A-Z]/g, "");
      if (k === "") throw new Error("Enter a key made of letters, like LEMON.");
      var src = String(text == null ? "" : text);
      var keyStream = "", ki = 0, out = "";
      src.split("").forEach(function (ch) {
        if (!/[A-Za-z]/.test(ch)) { out += ch; return; } // non-letters pass through and do not consume key letters
        var keyCh = k.charAt(ki % k.length); ki++;
        keyStream += keyCh;
        var shift = keyCh.charCodeAt(0) - 65;
        out += shiftLetter(ch, decode ? -shift : shift);
      });
      var steps = [
        "The key " + k + " repeats over the letters only (spaces and punctuation are copied unchanged and do not use up key letters): key stream " + (keyStream || "—") + ".",
        decode
          ? "Each letter is shifted BACK by its key letter (A = 0, B = 1, …, Z = 25), wrapping from A round to Z."
          : "Each letter is shifted FORWARD by its key letter (A = 0, B = 1, …, Z = 25), wrapping from Z round to A.",
        "Result: " + out + "."
      ];
      return { result: out, steps: steps, keyStream: keyStream };
    }
  };

  /* ================= 33. Playfair Cipher Tool ================= */
  // Hand-trace of the first digraph of the classic textbook vector
  // (key "PLAYFAIR EXAMPLE", text "Hide the gold in the tree stump"):
  // the square built from the key is
  //   P L A Y F
  //   I R E X M
  //   B C D G H
  //   K N O Q S
  //   T U V W Z
  // H sits at (row 2, col 4) and I at (row 1, col 0). Different row AND
  // different column, so the rectangle rule applies: each letter keeps its
  // own row and takes the OTHER letter's column — H -> (2, 0) = B and
  // I -> (1, 4) = M. So HI -> BM, which matches the start of the known
  // ciphertext "BMODZBXDNABEKUDMUIXMMOUVIF". The implementation below was
  // checked against this trace and against the full vector.
  function playfairSquare(key) {
    var seen = {}, order = [];
    function add(ch) {
      if (ch === "J") ch = "I"; // I/J share one cell
      if (!seen[ch]) { seen[ch] = true; order.push(ch); }
    }
    String(key == null ? "" : key).toUpperCase().split("").forEach(function (ch) { if (/[A-Z]/.test(ch)) add(ch); });
    "ABCDEFGHIKLMNOPQRSTUVWXYZ".split("").forEach(add); // no J in the alphabet run
    var rows = [];
    for (var r = 0; r < 5; r++) rows.push(order.slice(r * 5, r * 5 + 5).join(""));
    return rows;
  }
  function playfairPrepare(text) {
    var letters = String(text == null ? "" : text).toUpperCase().replace(/J/g, "I").replace(/[^A-Z]/g, "");
    var digraphs = [], i = 0;
    while (i < letters.length) {
      var a = letters.charAt(i);
      if (i + 1 >= letters.length) { digraphs.push(a + "X"); i += 1; }        // final padding
      else if (letters.charAt(i + 1) === a) { digraphs.push(a + "X"); i += 1; } // X split between double letters
      else { digraphs.push(a + letters.charAt(i + 1)); i += 2; }
    }
    return digraphs;
  }
  var Playfair = {
    playfair: function (text, key, decode) {
      if (String(key == null ? "" : key).replace(/[^A-Za-z]/g, "") === "") throw new Error("Enter a key made of letters, like MONARCHY.");
      var square = playfairSquare(key);
      var pos = {};
      square.forEach(function (row, r) { row.split("").forEach(function (ch, c) { pos[ch] = [r, c]; }); });
      var digraphs;
      if (decode) {
        var clean = String(text == null ? "" : text).toUpperCase().replace(/J/g, "I").replace(/[^A-Z]/g, "");
        if (clean.length % 2 !== 0) throw new Error("Playfair ciphertext must have an even number of letters — check for a missing letter.");
        digraphs = [];
        for (var i = 0; i < clean.length; i += 2) digraphs.push(clean.slice(i, i + 2));
      } else {
        digraphs = playfairPrepare(text);
      }
      var d = decode ? -1 : 1;
      var result = digraphs.map(function (dg) {
        var p1 = pos[dg.charAt(0)], p2 = pos[dg.charAt(1)];
        var r1 = p1[0], c1 = p1[1], r2 = p2[0], c2 = p2[1];
        if (r1 === r2) { c1 = (c1 + d + 5) % 5; c2 = (c2 + d + 5) % 5; }
        else if (c1 === c2) { r1 = (r1 + d + 5) % 5; r2 = (r2 + d + 5) % 5; }
        else { var t = c1; c1 = c2; c2 = t; } // rectangle: swap columns (same both ways)
        return square[r1].charAt(c1) + square[r2].charAt(c2);
      }).join("");
      return { result: result, square: square, digraphs: digraphs };
    }
  };

  /* ================= 34. Rail Fence Cipher Tool ================= */
  var RailFence = {
    railFence: function (text, rails, decode) {
      var src = String(text == null ? "" : text);
      rails = Number(rails);
      if (!isFinite(rails) || rails !== Math.floor(rails) || rails < 2) throw new Error("The number of rails must be a whole number of 2 or more.");
      if (src.length === 0) return { result: "", grid: [] };
      // Zigzag rail index for each position: 0,1,…,rails-1,rails-2,…,1,0,…
      var railOf = [], r = 0, dir = 1;
      for (var i = 0; i < src.length; i++) {
        railOf.push(r);
        if (r === 0) dir = 1; else if (r === rails - 1) dir = -1;
        r += dir;
      }
      var gridRows = [], j;
      for (j = 0; j < rails; j++) gridRows.push(new Array(src.length).fill("·"));
      var result;
      if (!decode) {
        var railsText = [];
        for (j = 0; j < rails; j++) railsText.push("");
        src.split("").forEach(function (ch, idx) { railsText[railOf[idx]] += ch; gridRows[railOf[idx]][idx] = ch; });
        result = railsText.join("");
      } else {
        // Count how many ciphertext characters belong to each rail, slice
        // the ciphertext into rail runs, then read it back off in zigzag order.
        var counts = new Array(rails).fill(0);
        railOf.forEach(function (rr) { counts[rr]++; });
        var runs = [], off = 0;
        for (j = 0; j < rails; j++) { runs.push(src.slice(off, off + counts[j]).split("")); off += counts[j]; }
        var out = [];
        railOf.forEach(function (rr, idx) { var ch = runs[rr].shift(); out.push(ch); gridRows[rr][idx] = ch; });
        result = out.join("");
      }
      return { result: result, grid: gridRows.map(function (row) { return row.join(""); }) };
    }
  };

  /* ================= 35. IPv4 to IPv6 Format Mapper ================= */
  function ipv4ToIpv6(ip) {
    var o = parseIp(ip);
    var hexGroups = [o[0] * 256 + o[1], o[2] * 256 + o[3]];
    var dotted = o.join(".");
    var mapped = "::ffff:" + dotted;
    // Text form compresses leading zeros, so the hex groups are written
    // WITHOUT padding: 192.168 -> c0a8, 0.1 -> 1, giving "::ffff:c0a8:1".
    var mappedHex = "::ffff:" + hexGroups.map(function (g) { return g.toString(16); }).join(":");
    var compatible = "::" + dotted;
    // 6to4 keeps the full 4-digit groups in the /48 prefix, as in the spec.
    var sixToFour = "2002:" + hexGroups.map(function (g) { return ("000" + g.toString(16)).slice(-4); }).join(":") + "::/48";
    var steps = [
      "IPv4-mapped IPv6 puts the IPv4 address in the last 32 bits after ::ffff: — written with dots it is " + mapped + ".",
      "The same last 32 bits as two 16-bit hex groups: " + o[0] + "." + o[1] + " = " + hexGroups[0].toString(16) + " and " + o[2] + "." + o[3] + " = " + hexGroups[1].toString(16) + ", giving " + mappedHex + " (leading zeros are dropped in IPv6 text form).",
      "The older IPv4-compatible form (deprecated, still seen in textbooks) is " + compatible + ".",
      "6to4 tunnels embed the IPv4 address after 2002: — here " + sixToFour + ", a whole /48 site prefix."
    ];
    return { mapped: mapped, mappedHex: mappedHex, compatible: compatible, sixToFour: sixToFour, steps: steps };
  }

  /* ================= 36. Subnet Practice Generator ================= */
  var SubnetPractice = {
    subnetInfo: subnetInfo,
    subnetPractice: function (seed, count) {
      var n = count == null ? 5 : Number(count);
      if (!isFinite(n) || n !== Math.floor(n) || n < 1 || n > 20) throw new Error("Ask for between 1 and 20 practice questions.");
      var rng = mulberry32(seed == null ? 1 : Number(seed));
      var kinds = [
        { key: "network", ask: "what is the network address?", get: function (i) { return i.network; } },
        { key: "broadcast", ask: "what is the broadcast address?", get: function (i) { return i.broadcast; } },
        { key: "usableHosts", ask: "how many usable host addresses are there?", get: function (i) { return String(i.usableHosts); } },
        { key: "firstHost", ask: "what is the first usable host address?", get: function (i) { return i.firstHost; } },
        { key: "lastHost", ask: "what is the last usable host address?", get: function (i) { return i.lastHost; } }
      ];
      var out = [];
      for (var i = 0; i < n; i++) {
        var ip = [1 + Math.floor(rng() * 223), Math.floor(rng() * 256), Math.floor(rng() * 256), Math.floor(rng() * 256)].join(".");
        var prefix = 8 + Math.floor(rng() * 23); // 8..30
        var info = subnetInfo(ip, prefix);
        var kind = kinds[i % kinds.length];
        out.push({
          question: "For the host " + ip + "/" + prefix + ", " + kind.ask,
          answer: kind.get(info)
        });
      }
      return out;
    }
  };

  /* ================= 37. Binary IP Calculator ================= */
  function toBin8(n) { return ("0000000" + n.toString(2)).slice(-8); }
  var BinaryIp = {
    binaryIp: function (ip, prefix) {
      var o = parseIp(ip);
      var p = parsePrefix(prefix);
      var info = subnetInfo(ip, p);
      var maskOctets = info.mask.split(".").map(Number);
      var netOctets = info.network.split(".").map(Number);
      var ipBinary = o.map(toBin8).join(".");
      var maskBinary = maskOctets.map(toBin8).join(".");
      var networkBinary = netOctets.map(toBin8).join(".");
      var steps = ["The network address is found by AND-ing each bit of the IP address with the subnet mask — a bit survives only where both bits are 1:"];
      o.forEach(function (octet, i) {
        steps.push(toBin8(octet) + " AND " + toBin8(maskOctets[i]) + " = " + toBin8(netOctets[i]) + "  (" + octet + " AND " + maskOctets[i] + " = " + netOctets[i] + ")");
      });
      steps.push("So " + ip + "/" + p + " belongs to network " + info.network + ", with mask " + info.mask + ".");
      return { ipBinary: ipBinary, maskBinary: maskBinary, mask: info.mask, networkBinary: networkBinary, network: info.network, steps: steps };
    }
  };

  /* ================= 38. MAC Address Formatter ================= */
  var Mac = {
    formatMac: function (input) {
      var raw = String(input == null ? "" : input).trim();
      var bareIn = raw.replace(/[:.\-\s]/g, "");
      if (!/^[0-9A-Fa-f]{12}$/.test(bareIn)) {
        throw new Error("A MAC address is exactly 12 hexadecimal characters (0–9, A–F) — colons, hyphens or dots between them are fine.");
      }
      var bareLow = bareIn.toLowerCase();
      var pairs = [];
      for (var i = 0; i < 12; i += 2) pairs.push(bareIn.slice(i, i + 2).toUpperCase());
      var firstOctet = parseInt(bareIn.slice(0, 2), 16);
      var multicast = (firstOctet & 1) === 1;          // least significant bit of first octet
      var locallyAdministered = (firstOctet & 2) === 2; // second bit of first octet
      var steps = [
        "The first three pairs (" + pairs.slice(0, 3).join(":") + ") are the OUI — the maker's registered block; the last three pairs are the device's own serial part.",
        "The least significant bit of the first octet (" + pairs[0] + ") is " + (firstOctet & 1) + ", so this is a " + (multicast ? "multicast (group) address" : "unicast (single device) address") + ".",
        "The second bit of the first octet is " + ((firstOctet >> 1) & 1) + ", so this address is " + (locallyAdministered ? "locally administered (set by software, e.g. a virtual machine or a randomised phone MAC)" : "globally unique (burned in by the maker)") + "."
      ];
      return {
        colon: pairs.join(":"), hyphen: pairs.join("-"),
        cisco: [bareLow.slice(0, 4), bareLow.slice(4, 8), bareLow.slice(8, 12)].join("."),
        bare: bareLow, oui: pairs.slice(0, 3).join(":"),
        multicast: multicast, locallyAdministered: locallyAdministered, steps: steps
      };
    }
  };

  /* ================= 39. Port Number Reference Finder ================= */
  var PORTS = [
    { port: 20, service: "FTP (data)", transport: "TCP", use: "File Transfer Protocol data channel (active mode)." },
    { port: 21, service: "FTP (control)", transport: "TCP", use: "File Transfer Protocol commands and login." },
    { port: 22, service: "SSH", transport: "TCP", use: "Secure Shell — encrypted remote login and file transfer (SFTP/SCP)." },
    { port: 23, service: "Telnet", transport: "TCP", use: "Old plain-text remote login — insecure, replaced by SSH." },
    { port: 25, service: "SMTP", transport: "TCP", use: "Sending email between mail servers." },
    { port: 53, service: "DNS", transport: "UDP/TCP", use: "Domain Name System — turns names like example.com into IP addresses." },
    { port: 67, service: "DHCP (server)", transport: "UDP", use: "Dynamic Host Configuration Protocol — server side handing out IP addresses." },
    { port: 68, service: "DHCP (client)", transport: "UDP", use: "Dynamic Host Configuration Protocol — client side receiving an IP address." },
    { port: 69, service: "TFTP", transport: "UDP", use: "Trivial File Transfer — simple file transfer, often for booting devices." },
    { port: 80, service: "HTTP", transport: "TCP", use: "Unencrypted web traffic." },
    { port: 110, service: "POP3", transport: "TCP", use: "Downloading email to one device (Post Office Protocol)." },
    { port: 123, service: "NTP", transport: "UDP", use: "Network Time Protocol — synchronising clocks." },
    { port: 143, service: "IMAP", transport: "TCP", use: "Reading email stored on the server, synced across devices." },
    { port: 161, service: "SNMP", transport: "UDP", use: "Monitoring and managing network devices." },
    { port: 162, service: "SNMP Trap", transport: "UDP", use: "Alert messages sent by managed network devices." },
    { port: 389, service: "LDAP", transport: "TCP/UDP", use: "Directory lookups — users, groups and logins (e.g. Active Directory)." },
    { port: 443, service: "HTTPS", transport: "TCP", use: "Encrypted web traffic (HTTP over TLS)." },
    { port: 445, service: "SMB", transport: "TCP", use: "Windows file and printer sharing." },
    { port: 465, service: "SMTPS", transport: "TCP", use: "SMTP over TLS (implicit encryption for sending email)." },
    { port: 514, service: "Syslog", transport: "UDP", use: "Sending device log messages to a log server." },
    { port: 587, service: "SMTP Submission", transport: "TCP", use: "Submitting outgoing email from a mail app to its server." },
    { port: 636, service: "LDAPS", transport: "TCP", use: "LDAP over TLS — encrypted directory lookups." },
    { port: 993, service: "IMAPS", transport: "TCP", use: "IMAP over TLS — encrypted email reading." },
    { port: 995, service: "POP3S", transport: "TCP", use: "POP3 over TLS — encrypted email download." },
    { port: 1080, service: "SOCKS Proxy", transport: "TCP", use: "Generic proxy for routing application traffic." },
    { port: 1194, service: "OpenVPN", transport: "UDP/TCP", use: "OpenVPN virtual private network tunnels." },
    { port: 1433, service: "Microsoft SQL Server", transport: "TCP", use: "Connections to Microsoft SQL Server databases." },
    { port: 1521, service: "Oracle Database", transport: "TCP", use: "Connections to Oracle database listeners." },
    { port: 1723, service: "PPTP", transport: "TCP", use: "Point-to-Point Tunneling Protocol — an old VPN protocol." },
    { port: 2049, service: "NFS", transport: "TCP/UDP", use: "Network File System — sharing folders on Unix/Linux networks." },
    { port: 2181, service: "Apache ZooKeeper", transport: "TCP", use: "Coordination service for distributed systems like Kafka." },
    { port: 2375, service: "Docker API", transport: "TCP", use: "Remote Docker daemon API (plain — 2376 is the TLS variant)." },
    { port: 3000, service: "Grafana", transport: "TCP", use: "Default port of the Grafana dashboards web app (also used by many dev servers)." },
    { port: 3306, service: "MySQL", transport: "TCP", use: "Connections to MySQL and MariaDB databases." },
    { port: 3389, service: "RDP", transport: "TCP/UDP", use: "Remote Desktop Protocol — graphical remote control of Windows machines." },
    { port: 5432, service: "PostgreSQL", transport: "TCP", use: "Connections to PostgreSQL databases." },
    { port: 5601, service: "Kibana", transport: "TCP", use: "Kibana log and data dashboards web interface." },
    { port: 5900, service: "VNC", transport: "TCP", use: "Virtual Network Computing — graphical remote desktop sharing." },
    { port: 6379, service: "Redis", transport: "TCP", use: "Redis in-memory data store connections." },
    { port: 8000, service: "HTTP (alternate)", transport: "TCP", use: "Common alternate/development web server port." },
    { port: 8080, service: "HTTP Proxy / alternate", transport: "TCP", use: "Alternate web port and web proxies, common when 80 is taken." },
    { port: 8443, service: "HTTPS (alternate)", transport: "TCP", use: "Alternate encrypted web port, common for admin panels." },
    { port: 9000, service: "SonarQube / PHP-FPM", transport: "TCP", use: "Used by SonarQube dashboards and PHP-FPM." },
    { port: 9090, service: "Prometheus", transport: "TCP", use: "Prometheus monitoring system web interface." },
    { port: 9200, service: "Elasticsearch", transport: "TCP", use: "Elasticsearch search engine HTTP API." },
    { port: 27017, service: "MongoDB", transport: "TCP", use: "Connections to MongoDB databases." }
  ];
  var Ports = {
    PORTS: PORTS,
    searchPorts: function (q) {
      var s = String(q == null ? "" : q).trim().toLowerCase();
      if (s === "") return PORTS.slice();
      return PORTS.filter(function (row) {
        return String(row.port) === s || String(row.port).indexOf(s) === 0 ||
          row.service.toLowerCase().indexOf(s) !== -1 ||
          row.use.toLowerCase().indexOf(s) !== -1 ||
          row.transport.toLowerCase() === s;
      });
    }
  };

  /* ================= 40. HTTP Status Practice Quiz ================= */
  // Bank = the full 61-code IANA set, identical to the one Builder D put
  // in http-status-reference (js/tools-b9-codeutils.js), so the quiz and
  // the reference can never disagree.
  var STATUS_QUIZ = [
    { code: 100, meaning: "Continue" }, { code: 101, meaning: "Switching Protocols" }, { code: 102, meaning: "Processing" }, { code: 103, meaning: "Early Hints" },
    { code: 200, meaning: "OK" }, { code: 201, meaning: "Created" }, { code: 202, meaning: "Accepted" }, { code: 203, meaning: "Non-Authoritative Information" },
    { code: 204, meaning: "No Content" }, { code: 205, meaning: "Reset Content" }, { code: 206, meaning: "Partial Content" }, { code: 207, meaning: "Multi-Status" },
    { code: 208, meaning: "Already Reported" }, { code: 226, meaning: "IM Used" }, { code: 300, meaning: "Multiple Choices" }, { code: 301, meaning: "Moved Permanently" },
    { code: 302, meaning: "Found" }, { code: 303, meaning: "See Other" }, { code: 304, meaning: "Not Modified" }, { code: 307, meaning: "Temporary Redirect" },
    { code: 308, meaning: "Permanent Redirect" }, { code: 400, meaning: "Bad Request" }, { code: 401, meaning: "Unauthorized" }, { code: 402, meaning: "Payment Required" },
    { code: 403, meaning: "Forbidden" }, { code: 404, meaning: "Not Found" }, { code: 405, meaning: "Method Not Allowed" }, { code: 406, meaning: "Not Acceptable" },
    { code: 407, meaning: "Proxy Authentication Required" }, { code: 408, meaning: "Request Timeout" }, { code: 409, meaning: "Conflict" }, { code: 410, meaning: "Gone" },
    { code: 411, meaning: "Length Required" }, { code: 412, meaning: "Precondition Failed" }, { code: 413, meaning: "Content Too Large" }, { code: 414, meaning: "URI Too Long" },
    { code: 415, meaning: "Unsupported Media Type" }, { code: 416, meaning: "Range Not Satisfiable" }, { code: 417, meaning: "Expectation Failed" }, { code: 418, meaning: "I'm a Teapot" },
    { code: 421, meaning: "Misdirected Request" }, { code: 422, meaning: "Unprocessable Content" }, { code: 423, meaning: "Locked" }, { code: 424, meaning: "Failed Dependency" },
    { code: 425, meaning: "Too Early" }, { code: 426, meaning: "Upgrade Required" }, { code: 428, meaning: "Precondition Required" }, { code: 429, meaning: "Too Many Requests" },
    { code: 431, meaning: "Request Header Fields Too Large" }, { code: 451, meaning: "Unavailable For Legal Reasons" }, { code: 500, meaning: "Internal Server Error" }, { code: 501, meaning: "Not Implemented" },
    { code: 502, meaning: "Bad Gateway" }, { code: 503, meaning: "Service Unavailable" }, { code: 504, meaning: "Gateway Timeout" }, { code: 505, meaning: "HTTP Version Not Supported" },
    { code: 506, meaning: "Variant Also Negotiates" }, { code: 507, meaning: "Insufficient Storage" }, { code: 508, meaning: "Loop Detected" }, { code: 510, meaning: "Not Extended" },
    { code: 511, meaning: "Network Authentication Required" }
  ];
  function seededShuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  var StatusQuiz = {
    STATUS_QUIZ: STATUS_QUIZ,
    makeStatusQuiz: function (seed, n) {
      var count = n == null ? 5 : Number(n);
      if (!isFinite(count) || count !== Math.floor(count) || count < 1 || count > STATUS_QUIZ.length) {
        throw new Error("Ask for between 1 and " + STATUS_QUIZ.length + " questions.");
      }
      var rng = mulberry32(seed == null ? 1 : Number(seed));
      var picked = seededShuffle(STATUS_QUIZ, rng).slice(0, count);
      return picked.map(function (entry) {
        var others = seededShuffle(STATUS_QUIZ.filter(function (e) { return e.code !== entry.code; }), rng)
          .slice(0, 3).map(function (e) { return e.meaning; });
        var options = seededShuffle([entry.meaning].concat(others), rng);
        return { code: entry.code, options: options, answerIndex: options.indexOf(entry.meaning) };
      });
    }
  };

  /* ---------- render helpers (same pattern as tools-b8-units.js) ---------- */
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
  function val(wrap, cls) { return parseFloat(wrap.querySelector("." + cls).value); }
  function tableHtml(head, rows) {
    return '<table class="tbl"><thead><tr>' + head.map(function (h) { return "<th>" + TK.esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (row) { return "<tr>" + row.map(function (c) { return "<td>" + TK.esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
  }

  /* ================= 31. Caesar Cipher Lab ================= */
  TK.register("caesar-cipher-cs-lab", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Text</span><input type="text" class="f-text" value="HELLO"></label>' +
      '<label class="fld"><span>Shift (1–25)</span><input type="number" class="f-shift" value="3" step="1"></label>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="enc" selected>Encode (shift forward)</option><option value="dec">Decode (shift back)</option></select></label>' +
      '<p class="note">A Caesar cipher shifts every letter the same number of places through the alphabet. Only letters move — spaces, digits and punctuation stay put, and letter case is preserved. The brute-force table below decodes your text by every shift, which is how this cipher is broken: only one row reads as English.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var text = txt(wrap, "f-text"), shift = val(wrap, "f-shift");
        var dec = wrap.querySelector(".f-mode").value === "dec";
        var result = dec ? Caesar.caesarLabDecode(text, shift) : Caesar.caesarLab(text, shift);
        var map = Caesar.caesarMap(shift).map(function (p) { return p.plain + "→" + p.cipher; }).join("  ");
        var brute = Caesar.caesarBrute(text).map(function (row) { return [row.shift, row.text]; });
        out.innerHTML = statGrid([["Result", result], ["Alphabet map (shift " + shift + ")", map]]) +
          "<p><strong>Brute force — the text decoded by every shift</strong></p>" + tableHtml(["Shift", "Decoded text"], brute);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Caesar);

  /* ================= 32. Vigenere Cipher Tool ================= */
  TK.register("vigenere-cipher-tool", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Text</span><input type="text" class="f-text" value="ATTACKATDAWN"></label>' +
      '<label class="fld"><span>Key (letters only)</span><input type="text" class="f-key" value="LEMON"></label>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="enc" selected>Encode</option><option value="dec">Decode</option></select></label>' +
      '<p class="note">Vigenère uses a repeating key word: each letter of the text is shifted by the matching key letter, so the same letter can come out differently each time — that is what defeated simple frequency analysis for centuries. Non-letters pass through unchanged and do not consume key letters.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Vigenere.vigenere(txt(wrap, "f-text"), txt(wrap, "f-key"), wrap.querySelector(".f-mode").value === "dec");
        out.innerHTML = statGrid([["Result", r.result], ["Key stream used", r.keyStream || "—"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Vigenere);

  /* ================= 33. Playfair Cipher Tool ================= */
  TK.register("playfair-cipher-tool", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Text</span><input type="text" class="f-text" value="Hide the gold in the tree stump"></label>' +
      '<label class="fld"><span>Key</span><input type="text" class="f-key" value="PLAYFAIR EXAMPLE"></label>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="enc" selected>Encode</option><option value="dec">Decode</option></select></label>' +
      '<p class="note">Playfair encrypts letters in pairs (digraphs) using a 5×5 square built from the key. I and J share one cell, an X is inserted between double letters (HELLO becomes HE LX LO) and as padding at the end — so decoded text may contain those filler Xs. Same row: shift right. Same column: shift down. Otherwise: swap columns (the rectangle rule). Decoding reverses the shifts, and the X fillers are left in for you to drop.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Playfair.playfair(txt(wrap, "f-text"), txt(wrap, "f-key"), wrap.querySelector(".f-mode").value === "dec");
        var squareHtml = '<table class="tbl"><tbody>' + r.square.map(function (row) {
          return "<tr>" + row.split("").map(function (ch) { return "<td>" + TK.esc(ch) + "</td>"; }).join("") + "</tr>";
        }).join("") + "</tbody></table>";
        out.innerHTML = statGrid([["Result", r.result], ["Digraphs", r.digraphs.join(" ")]]) +
          "<p><strong>The 5×5 square for this key</strong></p>" + squareHtml;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Playfair);

  /* ================= 34. Rail Fence Cipher Tool ================= */
  TK.register("rail-fence-cipher-tool", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Text</span><input type="text" class="f-text" value="HELLOWORLD"></label>' +
      '<label class="fld"><span>Rails</span><input type="number" class="f-rails" value="3" step="1" min="2"></label>' +
      '<label class="fld"><span>Mode</span><select class="f-mode"><option value="enc" selected>Encode</option><option value="dec">Decode</option></select></label>' +
      '<p class="note">The text is written in a zigzag down and up across the rails, then read off one rail at a time. Every character is used, including spaces. The grid shows the zigzag (· marks an empty spot).</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = RailFence.railFence(txt(wrap, "f-text"), val(wrap, "f-rails"), wrap.querySelector(".f-mode").value === "dec");
        out.innerHTML = statGrid([["Result", r.result]]) +
          "<p><strong>The fence</strong></p>" + r.grid.map(function (row) { return '<p style="font-family:monospace">' + TK.esc(row) + "</p>"; }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, RailFence);

  /* ================= 35. IPv4 to IPv6 Format Mapper ================= */
  TK.register("ipv4-to-ipv6-format-mapper", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>IPv4 address</span><input type="text" class="f-ip" value="192.168.0.1"></label>' +
      '<p class="note">One IPv4 address has several standard IPv6 spellings: the IPv4-mapped form used by dual-stack software, the same address written in hex groups, the old IPv4-compatible form, and the 6to4 tunnel prefix built from it.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = ipv4ToIpv6(txt(wrap, "f-ip"));
        out.innerHTML = statGrid([["IPv4-mapped", r.mapped], ["Mapped, in hex", r.mappedHex], ["IPv4-compatible (old)", r.compatible], ["6to4 prefix", r.sixToFour]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, ipv4ToIpv6);

  /* ================= 36. Subnet Practice Generator ================= */
  TK.register("subnet-practice-generator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Seed (same seed = same questions)</span><input type="number" class="f-seed" value="7" step="1"></label>' +
      '<label class="fld"><span>Questions</span><input type="number" class="f-count" value="5" step="1" min="1" max="20"></label>' +
      '<p class="note">Try each question on paper first — network, broadcast, usable hosts, first and last host — then check yourself against the answer key at the bottom. Change the seed for a fresh set.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var qs = SubnetPractice.subnetPractice(val(wrap, "f-seed"), val(wrap, "f-count"));
        out.innerHTML = "<p><strong>Questions</strong></p>" + qs.map(function (q, i) { return "<p>" + (i + 1) + ". " + TK.esc(q.question) + "</p>"; }).join("") +
          "<p><strong>Answer key</strong></p>" + qs.map(function (q, i) { return "<p>" + (i + 1) + ". " + TK.esc(q.answer) + "</p>"; }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, SubnetPractice);

  /* ================= 37. Binary IP Calculator ================= */
  TK.register("binary-ip-calculator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>IPv4 address</span><input type="text" class="f-ip" value="192.168.1.10"></label>' +
      '<label class="fld"><span>Prefix length (/)</span><input type="number" class="f-prefix" value="24" step="1" min="0" max="32"></label>' +
      '<p class="note">The Subnet Calculator works in decimal; this tool shows the binary bit work underneath — the IP and mask written out in bits, AND-ed together octet by octet to reveal the network address.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = BinaryIp.binaryIp(txt(wrap, "f-ip"), val(wrap, "f-prefix"));
        out.innerHTML = statGrid([["IP address in binary", r.ipBinary], ["Mask in binary", r.maskBinary], ["Subnet mask", r.mask], ["Network in binary", r.networkBinary], ["Network address", r.network]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, BinaryIp);

  /* ================= 38. MAC Address Formatter ================= */
  TK.register("mac-address-formatter", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>MAC address (any common format)</span><input type="text" class="f-mac" value="aabbccddeeff"></label>' +
      '<p class="note">Type a MAC address with colons (AA:BB:…), hyphens, Cisco dots (aabb.ccdd.eeff) or as 12 bare hex characters — it is rewritten in every format, and the two flag bits in the first octet are explained.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = Mac.formatMac(txt(wrap, "f-mac"));
        out.innerHTML = statGrid([["Colon form", r.colon], ["Hyphen form", r.hyphen], ["Cisco form", r.cisco], ["Bare hex", r.bare], ["OUI (maker block)", r.oui], ["Multicast?", r.multicast ? "Yes" : "No"], ["Locally administered?", r.locallyAdministered ? "Yes" : "No"]]) + working(r.steps);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Mac);

  /* ================= 39. Port Number Reference Finder ================= */
  TK.register("port-number-reference-finder", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Search by port number, service or keyword</span><input type="text" class="f-q" value="443"></label>' +
      '<p class="note">Well-known ports 0–1023 are assigned by IANA; 1024–49151 are registered ports. Leave the search blank to browse the whole list of ' + PORTS.length + ' common ports.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var rows = Ports.searchPorts(txt(wrap, "f-q"));
        out.innerHTML = rows.length
          ? tableHtml(["Port", "Service", "Transport", "What it is used for"], rows.map(function (row) { return [row.port, row.service, row.transport, row.use]; }))
          : '<p class="err">⚠ No port matches that search — try a number like 443 or a service like DNS.</p>';
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, Ports);

  /* ================= 40. HTTP Status Practice Quiz ================= */
  TK.register("http-status-practice-quiz", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Seed (same seed = same quiz)</span><input type="number" class="f-seed" value="3" step="1"></label>' +
      '<label class="fld"><span>Questions</span><input type="number" class="f-count" value="5" step="1" min="1" max="61"></label>' +
      '<p class="note">For each status code, pick the meaning you think is right from the four options, then check the answer key at the bottom. 2xx = success, 3xx = redirection, 4xx = the client\'s mistake, 5xx = the server\'s mistake.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var qs = StatusQuiz.makeStatusQuiz(val(wrap, "f-seed"), val(wrap, "f-count"));
        out.innerHTML = "<p><strong>Questions — what does each code mean?</strong></p>" + qs.map(function (q, i) {
          return "<p>" + (i + 1) + ". <strong>" + q.code + "</strong><br>" + q.options.map(function (o, j) { return TK.esc("ABCD".charAt(j)) + ") " + TK.esc(o); }).join("<br>") + "</p>";
        }).join("") +
          "<p><strong>Answer key</strong></p>" + qs.map(function (q, i) {
            return "<p>" + (i + 1) + ". " + q.code + " → " + TK.esc("ABCD".charAt(q.answerIndex)) + ") " + TK.esc(q.options[q.answerIndex]) + "</p>";
          }).join("");
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, StatusQuiz);
})();
