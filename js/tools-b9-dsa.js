// ToolKaro Batch 9 — Developer, Cluster B: Data structures & algorithms.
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

  // Parse "5, 2, 4" into an array of numbers; plain errors on bad tokens.
  function parseNumList(str, label) {
    var s = String(str == null ? "" : str).trim();
    if (s === "") throw new Error("Enter at least one number for " + label + ", separated by commas.");
    return s.split(",").map(function (part) {
      var t = part.trim();
      var n = Number(t);
      if (t === "" || !isFinite(n)) throw new Error("\"" + t + "\" is not a number — use comma-separated numbers like 5, 2, 4.");
      return fmt(n);
    });
  }

  // Generic step-through controls: Prev / Next / Play buttons plus a
  // "Step k of n" label. draw(viewEl, step, index) renders one step.
  function makeStepper(wrap, steps, draw) {
    var box = TK.el('<div><div class="step-view"></div>' +
      '<p><button type="button" class="btn step-prev">← Prev</button> ' +
      '<button type="button" class="btn step-next">Next →</button> ' +
      '<button type="button" class="btn step-play">▶ Play</button> ' +
      '<span class="step-label"></span></p></div>');
    wrap.appendChild(box);
    var view = box.querySelector(".step-view"), label = box.querySelector(".step-label");
    var i = 0, timer = null;
    function show() {
      draw(view, steps[i], i);
      label.textContent = " Step " + (i + 1) + " of " + steps.length;
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; box.querySelector(".step-play").textContent = "▶ Play"; } }
    box.querySelector(".step-prev").addEventListener("click", function () { stop(); if (i > 0) i--; show(); });
    box.querySelector(".step-next").addEventListener("click", function () { stop(); if (i < steps.length - 1) i++; show(); });
    box.querySelector(".step-play").addEventListener("click", function () {
      if (timer) { stop(); return; }
      box.querySelector(".step-play").textContent = "⏸ Pause";
      timer = setInterval(function () {
        if (i >= steps.length - 1) { stop(); return; }
        i++; show();
      }, 700);
    });
    show();
    return box;
  }
  function barsHtml(arr, comparing, swapped) {
    var max = Math.max.apply(null, arr.map(function (v) { return Math.abs(v); }).concat([1]));
    return '<div style="display:flex;align-items:flex-end;gap:4px;min-height:90px">' + arr.map(function (v, idx) {
      var hot = comparing && comparing.indexOf(idx) !== -1;
      var h = Math.max(8, Math.round(Math.abs(v) / max * 80));
      return '<div style="flex:1;text-align:center"><div style="height:' + h + 'px;background:' +
        (hot ? (swapped ? "#e67e22" : "#3b82f6") : "#94a3b8") +
        ';border-radius:3px 3px 0 0"></div><div>' + TK.esc(v) + "</div></div>";
    }).join("") + "</div>";
  }
  function boxesHtml(arr, marks) {
    marks = marks || {};
    return '<div style="display:flex;gap:4px;flex-wrap:wrap">' + arr.map(function (v, idx) {
      var bg = marks[idx] || "#e2e8f0";
      return '<div style="min-width:38px;text-align:center;padding:8px 4px;border-radius:6px;background:' + bg + '">' + TK.esc(v) + "</div>";
    }).join("") + "</div>";
  }

  /* ================= 13. Sorting Algorithm Visualiser ================= */
  function sortTrace(algo, arr) {
    if (["bubble", "selection", "insertion", "merge", "quick"].indexOf(algo) === -1) throw new Error("Choose an algorithm: bubble, selection, insertion, merge or quick.");
    if (!Array.isArray(arr) || arr.length === 0) throw new Error("Enter at least one number to sort.");
    if (arr.length > 20) throw new Error("Keep the array to at most 20 values so the steps stay readable.");
    arr.forEach(function (v) { if (typeof v !== "number" || !isFinite(v)) throw new Error("Every value in the array must be a number."); });
    var a = arr.slice(), steps = [], comparisons = 0, swaps = 0, n = a.length, i, j;
    function snap(comparing, swapped, note) {
      steps.push({ array: a.slice(), comparing: comparing, swapped: swapped, note: note });
    }
    if (algo === "bubble") {
      for (i = 0; i < n - 1; i++) {
        var didSwap = false;
        for (j = 0; j < n - 1 - i; j++) {
          comparisons++;
          if (a[j] > a[j + 1]) {
            var t = a[j]; a[j] = a[j + 1]; a[j + 1] = t; swaps++; didSwap = true;
            snap([j, j + 1], true, "Compare " + a[j + 1] + " and " + a[j] + ": out of order, so swap them.");
          } else {
            snap([j, j + 1], false, "Compare " + a[j] + " and " + a[j + 1] + ": already in order, leave them.");
          }
        }
        if (!didSwap) break;
      }
    } else if (algo === "selection") {
      for (i = 0; i < n - 1; i++) {
        var minIdx = i;
        for (j = i + 1; j < n; j++) {
          comparisons++;
          snap([minIdx, j], false, "Is " + a[j] + " smaller than the current minimum " + a[minIdx] + "?" + (a[j] < a[minIdx] ? " Yes — new minimum." : " No."));
          if (a[j] < a[minIdx]) minIdx = j;
        }
        if (minIdx !== i) {
          var t2 = a[i]; a[i] = a[minIdx]; a[minIdx] = t2; swaps++;
          snap([i, minIdx], true, "Swap the minimum " + a[i] + " into position " + (i + 1) + ".");
        }
      }
    } else { // insertion
      for (i = 1; i < n; i++) {
        var key = a[i]; j = i - 1;
        while (j >= 0) {
          comparisons++;
          if (a[j] > key) {
            a[j + 1] = a[j];
            snap([j, j + 1], true, key + " is smaller than " + a[j] + ", so shift " + a[j] + " one place right.");
            j--;
          } else {
            snap([j, j + 1], false, key + " is not smaller than " + a[j] + ", so it belongs just after it.");
            break;
          }
        }
        a[j + 1] = key;
        if (j + 1 !== i) snap([j + 1], true, "Insert " + key + " into the gap.");
      }
    }
    if (algo === "merge") {
      (function mergeSort(lo, hi) {
        if (hi - lo < 1) return;
        var mid = Math.floor((lo + hi) / 2);
        mergeSort(lo, mid); mergeSort(mid + 1, hi);
        var left = a.slice(lo, mid + 1), right = a.slice(mid + 1, hi + 1), x = 0, y = 0, k = lo;
        while (x < left.length && y < right.length) {
          comparisons++;
          if (left[x] <= right[y]) { a[k] = left[x]; x++; } else { a[k] = right[y]; y++; }
          snap([k], true, "Merge the two sorted halves: place " + a[k] + " next."); k++;
        }
        while (x < left.length) { a[k] = left[x]; x++; snap([k], true, "Copy the remaining " + a[k] + " from the left half."); k++; }
        while (y < right.length) { a[k] = right[y]; y++; snap([k], true, "Copy the remaining " + a[k] + " from the right half."); k++; }
      })(0, n - 1);
    } else if (algo === "quick") {
      (function quickSort(lo, hi) {
        if (lo >= hi) return;
        var pivot = a[hi], store = lo;
        for (var q = lo; q < hi; q++) {
          comparisons++;
          if (a[q] < pivot) { var tq = a[store]; a[store] = a[q]; a[q] = tq; if (store !== q) swaps++; snap([store, q], true, a[store] + " is smaller than pivot " + pivot + " — move it to the left partition."); store++; }
          else snap([q, hi], false, a[q] + " is not smaller than pivot " + pivot + " — leave it on the right.");
        }
        var tp = a[store]; a[store] = a[hi]; a[hi] = tp; swaps++;
        snap([store, hi], true, "Place pivot " + pivot + " in its final position.");
        quickSort(lo, store - 1); quickSort(store + 1, hi);
      })(0, n - 1);
    }
    if (steps.length === 0) snap(null, false, "The array is already sorted.");
    return { steps: steps, comparisons: comparisons, swaps: swaps };
  }

  TK.register("sorting-algorithm-visualiser", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Numbers (comma-separated)</span><input type="text" class="f-arr" value="5, 2, 4, 1, 3"></label>' +
      '<label class="fld"><span>Algorithm</span><select class="f-algo"><option value="bubble" selected>Bubble sort</option><option value="selection">Selection sort</option><option value="insertion">Insertion sort</option><option value="merge">Merge sort</option><option value="quick">Quick sort</option></select></label>' +
      '<p class="note">Step through the sort one comparison at a time. Blue bars are being compared; orange bars have just been swapped or shifted. Keep to at most 12 values so the steps stay readable.</p>' +
      '<div class="tool-out out"></div><div class="step-zone"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), zone = wrap.querySelector(".step-zone");
    function update() {
      zone.innerHTML = "";
      try {
        var arr = parseNumList(txt(wrap, "f-arr"), "the array");
        var r = sortTrace(wrap.querySelector(".f-algo").value, arr);
        out.innerHTML = statGrid([["Sorted array", r.steps[r.steps.length - 1].array.join(", ")], ["Comparisons", r.comparisons], ["Swaps / shifts", r.swaps]]);
        makeStepper(zone, r.steps, function (view, step) {
          view.innerHTML = barsHtml(step.array, step.comparing, step.swapped) + "<p>" + TK.esc(step.note) + "</p>";
        });
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, sortTrace);

  /* ================= 14. Binary Search Visualiser ================= */
  function binarySearchTrace(sortedArr, target) {
    if (!Array.isArray(sortedArr) || sortedArr.length === 0) throw new Error("Enter at least one number to search.");
    target = num(target, "the target");
    for (var k = 1; k < sortedArr.length; k++) {
      if (sortedArr[k] < sortedArr[k - 1]) throw new Error("Binary search needs the list sorted in ascending order — this list is not sorted.");
    }
    var steps = [], lo = 0, hi = sortedArr.length - 1, index = -1;
    while (lo <= hi) {
      var mid = Math.floor((lo + hi) / 2), midVal = sortedArr[mid], note;
      if (midVal === target) { note = "Middle value " + midVal + " is the target — found it."; index = mid; }
      else if (midVal < target) note = "Middle value " + midVal + " is smaller than " + target + ", so search the right half.";
      else note = "Middle value " + midVal + " is bigger than " + target + ", so search the left half.";
      steps.push({ lo: lo, hi: hi, mid: mid, midVal: midVal, note: note });
      if (midVal === target) break;
      if (midVal < target) lo = mid + 1; else hi = mid - 1;
    }
    return { steps: steps, found: index !== -1, index: index };
  }

  TK.register("binary-search-visualiser", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Sorted numbers (comma-separated, ascending)</span><input type="text" class="f-arr" value="1, 3, 5, 7, 9"></label>' +
      '<label class="fld"><span>Target</span><input type="number" class="f-target" value="7" step="any"></label>' +
      '<p class="note">Binary search halves the list each step, so it only works on a sorted list. The orange box is the middle value being checked; grey boxes are outside the current search range.</p>' +
      '<div class="tool-out out"></div><div class="step-zone"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out"), zone = wrap.querySelector(".step-zone");
    function update() {
      zone.innerHTML = "";
      try {
        var arr = parseNumList(txt(wrap, "f-arr"), "the list");
        var target = num(txt(wrap, "f-target"), "the target");
        var r = binarySearchTrace(arr, target);
        out.innerHTML = statGrid([["Result", r.found ? "Found at position " + (r.index + 1) + " (index " + r.index + ")" : "Not in the list"], ["Steps taken", r.steps.length]]);
        makeStepper(zone, r.steps, function (view, step) {
          var marks = {};
          arr.forEach(function (v, idx) {
            if (idx === step.mid) marks[idx] = "#f59e0b";
            else if (idx < step.lo || idx > step.hi) marks[idx] = "#cbd5e1";
            else marks[idx] = "#bfdbfe";
          });
          view.innerHTML = boxesHtml(arr, marks) + "<p>" + TK.esc(step.note) + "</p>";
        });
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, binarySearchTrace);

  /* ================= 15. Stack Operation Simulator ================= */
  function runStack(ops) {
    if (!Array.isArray(ops)) throw new Error("Operations must be a list.");
    var stack = [], states = [], log = [], outputs = [], error = null;
    ops.forEach(function (o) {
      if (!o || typeof o.op !== "string") throw new Error("Each operation needs an op name.");
      if (o.op === "push") {
        if (o.value === undefined || o.value === null || o.value === "") throw new Error("A push needs a value.");
        stack.push(o.value); log.push("Push " + o.value + " → stack is now [" + stack.join(", ") + "] (top = " + o.value + ").");
      } else if (o.op === "pop") {
        if (stack.length === 0) { error = "Stack underflow"; log.push("Stack underflow — pop was tried on an empty stack, nothing was removed."); }
        else { var v = stack.pop(); outputs.push(v); log.push("Pop → removed " + v + ". Stack is now [" + stack.join(", ") + "]."); }
      } else if (o.op === "peek") {
        if (stack.length === 0) { error = "Stack underflow"; log.push("Stack underflow — peek was tried on an empty stack."); }
        else { outputs.push(stack[stack.length - 1]); log.push("Peek → top is " + stack[stack.length - 1] + " (nothing removed)."); }
      } else if (o.op === "clear") {
        stack = []; log.push("Clear → the stack is now empty.");
      } else {
        throw new Error("Unknown stack operation \"" + o.op + "\" — use push, pop, peek or clear.");
      }
      states.push(stack.slice());
    });
    return { states: states, log: log, outputs: outputs, error: error };
  }

  TK.register("stack-operation-simulator", function (root) {
    var ops = [{ op: "push", value: "1" }, { op: "push", value: "2" }, { op: "pop" }];
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Value to push</span><input type="text" class="f-val" value="3"></label>' +
      '<p><button type="button" class="btn primary b-push">Push</button> <button type="button" class="btn b-pop">Pop</button> <button type="button" class="btn b-peek">Peek</button> <button type="button" class="btn b-clear">Clear</button></p>' +
      '<p class="note">A stack is last-in, first-out (LIFO) — like a pile of plates, you can only add or remove from the top. Popping an empty stack is called stack underflow.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = runStack(ops);
        var cur = r.states.length ? r.states[r.states.length - 1] : [];
        var view = cur.length
          ? '<div style="display:flex;flex-direction:column-reverse;gap:3px;max-width:220px">' + cur.map(function (v, idx) {
              return '<div style="text-align:center;padding:7px;border-radius:6px;background:' + (idx === cur.length - 1 ? "#f59e0b" : "#bfdbfe") + '">' + TK.esc(v) + (idx === cur.length - 1 ? " ← top" : "") + "</div>";
            }).join("") + "</div>"
          : "<p>(empty stack)</p>";
        out.innerHTML = statGrid([["Size", cur.length], ["Top", cur.length ? cur[cur.length - 1] : "—"]]) + view + working(r.log);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".b-push").addEventListener("click", function () { ops.push({ op: "push", value: txt(wrap, "f-val") }); update(); });
    wrap.querySelector(".b-pop").addEventListener("click", function () { ops.push({ op: "pop" }); update(); });
    wrap.querySelector(".b-peek").addEventListener("click", function () { ops.push({ op: "peek" }); update(); });
    wrap.querySelector(".b-clear").addEventListener("click", function () { ops = [{ op: "clear" }]; update(); });
    update();
  }, runStack);

  /* ================= 16. Queue Operation Simulator ================= */
  function runQueue(ops) {
    if (!Array.isArray(ops)) throw new Error("Operations must be a list.");
    var queue = [], states = [], log = [], outputs = [], error = null;
    ops.forEach(function (o) {
      if (!o || typeof o.op !== "string") throw new Error("Each operation needs an op name.");
      if (o.op === "enqueue") {
        if (o.value === undefined || o.value === null || o.value === "") throw new Error("An enqueue needs a value.");
        queue.push(o.value); log.push("Enqueue " + o.value + " at the back → queue is now [" + queue.join(", ") + "].");
      } else if (o.op === "dequeue") {
        if (queue.length === 0) { error = "Queue is empty"; log.push("Queue is empty — dequeue was tried with nothing waiting, nothing was removed."); }
        else { var v = queue.shift(); outputs.push(v); log.push("Dequeue → removed " + v + " from the front." + (queue.length ? " Front is now " + queue[0] + "." : " The queue is now empty.")); }
      } else if (o.op === "front") {
        if (queue.length === 0) { error = "Queue is empty"; log.push("Queue is empty — there is no front item."); }
        else { outputs.push(queue[0]); log.push("Front → " + queue[0] + " is next to leave (nothing removed)."); }
      } else if (o.op === "clear") {
        queue = []; log.push("Clear → the queue is now empty.");
      } else {
        throw new Error("Unknown queue operation \"" + o.op + "\" — use enqueue, dequeue, front or clear.");
      }
      states.push(queue.slice());
    });
    return { states: states, log: log, outputs: outputs, error: error };
  }

  TK.register("queue-operation-simulator", function (root) {
    var ops = [{ op: "enqueue", value: "A" }, { op: "enqueue", value: "B" }, { op: "dequeue" }];
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Value to enqueue</span><input type="text" class="f-val" value="C"></label>' +
      '<p><button type="button" class="btn primary b-enq">Enqueue</button> <button type="button" class="btn b-deq">Dequeue</button> <button type="button" class="btn b-front">Front</button> <button type="button" class="btn b-clear">Clear</button></p>' +
      '<p class="note">A queue is first-in, first-out (FIFO) — like a ticket line, new items join at the back and items leave from the front.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = runQueue(ops);
        var cur = r.states.length ? r.states[r.states.length - 1] : [];
        var marks = {};
        cur.forEach(function (v, idx) { marks[idx] = idx === 0 ? "#f59e0b" : "#bfdbfe"; });
        out.innerHTML = statGrid([["Size", cur.length], ["Front", cur.length ? cur[0] : "—"], ["Back", cur.length ? cur[cur.length - 1] : "—"]]) +
          (cur.length ? boxesHtml(cur, marks) + "<p>Front (orange) leaves first; new items join at the back.</p>" : "<p>(empty queue)</p>") + working(r.log);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    wrap.querySelector(".b-enq").addEventListener("click", function () { ops.push({ op: "enqueue", value: txt(wrap, "f-val") }); update(); });
    wrap.querySelector(".b-deq").addEventListener("click", function () { ops.push({ op: "dequeue" }); update(); });
    wrap.querySelector(".b-front").addEventListener("click", function () { ops.push({ op: "front" }); update(); });
    wrap.querySelector(".b-clear").addEventListener("click", function () { ops = [{ op: "clear" }]; update(); });
    update();
  }, runQueue);

  /* ================= 17. Linked List Visualiser ================= */
  function runLinkedList(ops) {
    if (!Array.isArray(ops)) throw new Error("Operations must be a list.");
    var list = [], states = [], log = [];
    function needValue(o) {
      if (o.value === undefined || o.value === null || o.value === "") throw new Error("Operation \"" + o.op + "\" needs a value.");
    }
    ops.forEach(function (o) {
      if (!o || typeof o.op !== "string") throw new Error("Each operation needs an op name.");
      if (o.op === "insertHead") {
        needValue(o); list.unshift(o.value); log.push("Insert " + o.value + " at the head → [" + list.join(", ") + "].");
      } else if (o.op === "insertTail") {
        needValue(o); list.push(o.value); log.push("Insert " + o.value + " at the tail → [" + list.join(", ") + "].");
      } else if (o.op === "insertAt") {
        needValue(o);
        var idx = Number(o.index);
        if (!isFinite(idx) || idx !== Math.floor(idx) || idx < 0 || idx > list.length) {
          log.push("Insert at position " + o.index + " is out of range (the list has " + list.length + " node" + (list.length === 1 ? "" : "s") + ", so positions 0 to " + list.length + " work) — nothing inserted.");
        } else {
          list.splice(idx, 0, o.value); log.push("Insert " + o.value + " at index " + idx + " → [" + list.join(", ") + "].");
        }
      } else if (o.op === "deleteValue") {
        needValue(o);
        var at = list.indexOf(o.value);
        if (at === -1) log.push("Delete " + o.value + ": it is not in the list, nothing changed.");
        else { list.splice(at, 1); log.push("Delete " + o.value + " (it was at position " + (at + 1) + ") → [" + list.join(", ") + "]."); }
      } else if (o.op === "search") {
        needValue(o);
        var pos = list.indexOf(o.value);
        if (pos === -1) log.push("Search for " + o.value + ": not found in the list.");
        else log.push("Search for " + o.value + ": found at position " + (pos + 1) + " (counting from 1).");
      } else if (o.op === "clear") {
        list = []; log.push("Clear → the list is now empty.");
      } else {
        throw new Error("Unknown linked-list operation \"" + o.op + "\" — use insertHead, insertTail, insertAt, deleteValue, search or clear.");
      }
      states.push(list.slice());
    });
    return { states: states, log: log };
  }

  TK.register("linked-list-visualiser", function (root) {
    var ops = [
      { op: "insertTail", value: "10" }, { op: "insertTail", value: "20" },
      { op: "insertHead", value: "5" }, { op: "deleteValue", value: "10" },
      { op: "search", value: "20" }
    ];
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Value</span><input type="text" class="f-val" value="30"></label>' +
      '<label class="fld"><span>Index (for Insert at index, counting from 0)</span><input type="number" class="f-idx" value="1" step="1" min="0"></label>' +
      '<p><button type="button" class="btn primary b-head">Insert at head</button> <button type="button" class="btn b-tail">Insert at tail</button> <button type="button" class="btn b-at">Insert at index</button> <button type="button" class="btn b-del">Delete value</button> <button type="button" class="btn b-search">Search</button> <button type="button" class="btn b-clear">Clear</button></p>' +
      '<p class="note">Each node holds a value and a pointer to the next node; the last node points to NULL. Search positions on this page count from 1.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function nodesHtml(cur) {
      if (!cur.length) return "<p>(empty list — head points straight to NULL)</p>";
      return '<div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">' + cur.map(function (v) {
        return '<span style="padding:8px 10px;border-radius:6px;background:#bfdbfe">' + TK.esc(v) + '</span><span>→</span>';
      }).join("") + '<span style="padding:8px 10px;border-radius:6px;background:#e2e8f0">NULL</span></div>';
    }
    function update() {
      try {
        var r = runLinkedList(ops);
        var cur = r.states.length ? r.states[r.states.length - 1] : [];
        out.innerHTML = statGrid([["Length", cur.length], ["Head", cur.length ? cur[0] : "—"], ["Tail", cur.length ? cur[cur.length - 1] : "—"]]) + nodesHtml(cur) + working(r.log);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    function val() { return txt(wrap, "f-val"); }
    wrap.querySelector(".b-head").addEventListener("click", function () { ops.push({ op: "insertHead", value: val() }); update(); });
    wrap.querySelector(".b-tail").addEventListener("click", function () { ops.push({ op: "insertTail", value: val() }); update(); });
    wrap.querySelector(".b-at").addEventListener("click", function () { ops.push({ op: "insertAt", index: Number(wrap.querySelector(".f-idx").value), value: val() }); update(); });
    wrap.querySelector(".b-del").addEventListener("click", function () { ops.push({ op: "deleteValue", value: val() }); update(); });
    wrap.querySelector(".b-search").addEventListener("click", function () { ops.push({ op: "search", value: val() }); update(); });
    wrap.querySelector(".b-clear").addEventListener("click", function () { ops = [{ op: "clear" }]; update(); });
    update();
  }, runLinkedList);

  /* ================= 18. Binary Tree Traversal Tool ================= */
  function treeTraversals(levelOrderArray) {
    if (!Array.isArray(levelOrderArray) || levelOrderArray.length === 0) throw new Error("Enter the tree in level order, like 1, 2, 3, 4, 5 — use null for a missing node.");
    var a = levelOrderArray.map(function (v) {
      if (v === null || v === undefined || v === "") return null;
      var n = Number(v);
      if (!isFinite(n)) throw new Error("\"" + v + "\" is not a number or null.");
      return fmt(n);
    });
    if (a[0] === null) throw new Error("The root (first value) cannot be null — an empty tree has nothing to traverse.");
    function nodeAt(i) { return i < a.length ? a[i] : null; }
    function reachable(i) {
      // A slot only counts if every ancestor slot above it is filled.
      if (nodeAt(i) === null) return false;
      while (i > 0) { i = Math.floor((i - 1) / 2); if (nodeAt(i) === null) return false; }
      return true;
    }
    var inorder = [], preorder = [], postorder = [], steps = [];
    (function walk(i) {
      if (!reachable(i)) return;
      walk(2 * i + 1);
      inorder.push(a[i]); steps.push("Inorder visits " + a[i] + " after its left subtree.");
      walk(2 * i + 2);
    })(0);
    (function walkPre(i) {
      if (!reachable(i)) return;
      preorder.push(a[i]); steps.push("Preorder visits " + a[i] + " before its subtrees.");
      walkPre(2 * i + 1); walkPre(2 * i + 2);
    })(0);
    (function walkPost(i) {
      if (!reachable(i)) return;
      walkPost(2 * i + 1); walkPost(2 * i + 2);
      postorder.push(a[i]); steps.push("Postorder visits " + a[i] + " after both subtrees.");
    })(0);
    var levelorder = [];
    a.forEach(function (v, i) { if (reachable(i)) levelorder.push(v); });
    steps.push("Level order reads the tree row by row, top to bottom: " + levelorder.join(", ") + ".");
    return { inorder: inorder, preorder: preorder, postorder: postorder, levelorder: levelorder, steps: steps };
  }

  function treeSvg(a) {
    var filled = [];
    a.forEach(function (v, i) { if (v !== null && v !== undefined && v !== "") filled.push(i); });
    if (!filled.length) return "";
    var maxDepth = 0;
    filled.forEach(function (i) { maxDepth = Math.max(maxDepth, Math.floor(Math.log2(i + 1))); });
    var W = 620, H = (maxDepth + 1) * 58 + 16;
    function pos(i) {
      var d = Math.floor(Math.log2(i + 1)), p = i - (Math.pow(2, d) - 1);
      return { x: (p + 0.5) * W / Math.pow(2, d), y: 26 + d * 58 };
    }
    var s = '<svg viewBox="0 0 ' + W + " " + H + '" style="width:100%;max-width:620px" role="img" aria-label="Binary tree diagram">';
    filled.forEach(function (i) {
      [2 * i + 1, 2 * i + 2].forEach(function (c) {
        if (filled.indexOf(c) !== -1) {
          var p1 = pos(i), p2 = pos(c);
          s += '<line x1="' + p1.x + '" y1="' + p1.y + '" x2="' + p2.x + '" y2="' + p2.y + '" stroke="#94a3b8" stroke-width="2"/>';
        }
      });
    });
    filled.forEach(function (i) {
      var p = pos(i);
      s += '<circle cx="' + p.x + '" cy="' + p.y + '" r="16" fill="#bfdbfe" stroke="#3b82f6"/>' +
        '<text x="' + p.x + '" y="' + (p.y + 5) + '" text-anchor="middle" font-size="13">' + TK.esc(a[i]) + "</text>";
    });
    return s + "</svg>";
  }

  TK.register("binary-tree-traversal-tool", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Tree in level order (comma-separated; use null for a gap)</span><input type="text" class="f-tree" value="1, 2, 3, 4, 5"></label>' +
      '<p class="note">Level order lists the tree row by row: root, then its left and right children, then their children, and so on. Inorder = left, root, right · Preorder = root, left, right · Postorder = left, right, root · Level order = row by row.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var raw = txt(wrap, "f-tree").split(",").map(function (part) {
          var t = part.trim();
          return (t === "" || t.toLowerCase() === "null") ? null : t;
        });
        var r = treeTraversals(raw);
        out.innerHTML = '<div class="tree-zone"></div>' + statGrid([
          ["Inorder", r.inorder.join(", ")], ["Preorder", r.preorder.join(", ")],
          ["Postorder", r.postorder.join(", ")], ["Level order", r.levelorder.join(", ")]
        ]) + working(r.steps);
        out.querySelector(".tree-zone").innerHTML = treeSvg(raw.map(function (v) { return v === null ? null : fmt(Number(v)); }));
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, treeTraversals);

  /* ================= 19. Big-O Complexity Cheatsheet Maker ================= */
  function bigOGrowth(kind, n) {
    if (kind === "one") return 1;
    if (kind === "logn") return Math.round(Math.log2(n));
    if (kind === "n") return n;
    if (kind === "nlogn") return Math.round(n * Math.log2(n));
    if (kind === "nsq") return n * n;
    if (kind === "twon") {
      if (n > 100) return "> 10^300 (capped — 2^" + n + " is far too big to print)";
      return Math.pow(2, n);
    }
    if (kind === "nfact") {
      if (n > 20) return "> 10^300 (capped — factorials explode even faster than 2^n)";
      var f = 1; for (var i = 2; i <= n; i++) f *= i; return f;
    }
    throw new Error("Unknown growth kind \"" + kind + "\".");
  }
  var BIG_O_ROWS = [
    { id: "o1", notation: "O(1)", name: "Constant", kind: "one", example: "Reading one item from an array by its index" },
    { id: "ologn", notation: "O(log n)", name: "Logarithmic", kind: "logn", example: "Binary search in a sorted list" },
    { id: "on", notation: "O(n)", name: "Linear", kind: "n", example: "Scanning every item in a list once" },
    { id: "onlogn", notation: "O(n log n)", name: "Linearithmic", kind: "nlogn", example: "Merge sort / quick sort (average case)" },
    { id: "onsq", notation: "O(n²)", name: "Quadratic", kind: "nsq", example: "Bubble sort, or comparing every pair of items" },
    { id: "o2n", notation: "O(2^n)", name: "Exponential", kind: "twon", example: "Trying every subset of items (brute-force combinations)" },
    { id: "onfact", notation: "O(n!)", name: "Factorial", kind: "nfact", example: "Trying every possible ordering (brute-force travelling salesman)" }
  ].map(function (row) {
    row.growth10 = bigOGrowth(row.kind, 10);
    row.growth100 = bigOGrowth(row.kind, 100);
    row.growth1000 = bigOGrowth(row.kind, 1000);
    return row;
  });
  function makeBigOCheatsheet(ids) {
    var rows = BIG_O_ROWS.filter(function (r) { return !ids || ids.length === 0 || ids.indexOf(r.id) !== -1; });
    if (rows.length === 0) throw new Error("Tick at least one row to include in the cheatsheet.");
    var lines = [
      "BIG-O COMPLEXITY CHEATSHEET",
      "How the number of steps grows as the input size n grows.",
      "",
      "Notation | Name | Steps at n=10 | Steps at n=100 | Steps at n=1000 | Example"
    ];
    rows.forEach(function (r) {
      lines.push(r.notation + " | " + r.name + " | " + r.growth10 + " | " + r.growth100 + " | " + r.growth1000 + " | " + r.example);
    });
    lines.push("");
    lines.push("Note: exponential and factorial rows are capped — beyond n = 100 their true step counts are astronomically large, so the table shows a capped label instead of an endless number.");
    return lines.join("\n");
  }
  var BigO = { BIG_O_ROWS: BIG_O_ROWS, makeBigOCheatsheet: makeBigOCheatsheet };

  TK.register("big-o-cheatsheet-maker", function (root) {
    var checks = BIG_O_ROWS.map(function (r) {
      return '<label class="fld"><span><input type="checkbox" class="f-row" value="' + TK.esc(r.id) + '" checked> ' + TK.esc(r.notation + " — " + r.name) + "</span></label>";
    }).join("");
    var wrap = TK.el('<div>' + checks +
      '<p class="note">Big-O describes how the number of steps grows as the input grows — not the exact time. Exponential and factorial rows are capped in the table: past n = 100 the real counts are astronomically large.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var ids = [];
        wrap.querySelectorAll(".f-row").forEach(function (c) { if (c.checked) ids.push(c.value); });
        var sheet = makeBigOCheatsheet(ids);
        var table = '<div style="overflow-x:auto"><table><thead><tr><th>Notation</th><th>Name</th><th>n = 10</th><th>n = 100</th><th>n = 1000</th><th>Example</th></tr></thead><tbody>' +
          BIG_O_ROWS.filter(function (r) { return ids.indexOf(r.id) !== -1; }).map(function (r) {
            return "<tr><td>" + TK.esc(r.notation) + "</td><td>" + TK.esc(r.name) + "</td><td>" + TK.esc(r.growth10) + "</td><td>" + TK.esc(r.growth100) + "</td><td>" + TK.esc(r.growth1000) + "</td><td>" + TK.esc(r.example) + "</td></tr>";
          }).join("") + "</tbody></table></div>";
        out.innerHTML = table + '<p><strong>Printable sheet</strong></p><pre>' + TK.esc(sheet) + "</pre>";
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, BigO);

  /* ================= 20. Recursion Trace Worksheet ================= */
  function recursionTrace(kind, n, base) {
    n = Number(n);
    if (!isFinite(n) || n !== Math.floor(n) || n < 0) throw new Error("Enter a whole number 0 or more for n.");
    var lines = [], calls = 0;
    function pad(depth) { var s = ""; for (var i = 0; i < depth; i++) s += "  "; return s; }
    var result;
    if (kind === "factorial") {
      if (n > 20) throw new Error("Keep factorial at n = 20 or less — the trace gets very long.");
      var fact = function (k, depth) {
        calls++;
        lines.push(pad(depth) + "call factorial(" + k + ")");
        if (k <= 1) { lines.push(pad(depth) + "return 1 (base case)"); return 1; }
        var sub = fact(k - 1, depth + 1);
        var val = k * sub;
        lines.push(pad(depth) + "return " + k + " × factorial(" + (k - 1) + ") = " + k + " × " + sub + " = " + val);
        return val;
      };
      result = fact(n, 0);
    } else if (kind === "fibonacci") {
      if (n > 12) throw new Error("Keep fibonacci at n = 12 or less — the naive version repeats work and the call tree explodes (fibonacci(12) already needs 465 calls).");
      var fib = function (k, depth) {
        calls++;
        lines.push(pad(depth) + "call fibonacci(" + k + ")");
        if (k < 2) { lines.push(pad(depth) + "return " + k + " (base case)"); return k; }
        var left = fib(k - 1, depth + 1), right = fib(k - 2, depth + 1);
        var val = left + right;
        lines.push(pad(depth) + "return fibonacci(" + (k - 1) + ") + fibonacci(" + (k - 2) + ") = " + left + " + " + right + " = " + val);
        return val;
      };
      result = fib(n, 0);
    } else if (kind === "power") {
      var b = base === undefined || base === null || base === "" ? 2 : Number(base);
      if (!isFinite(b)) throw new Error("Enter a number for the base.");
      if (n > 30) throw new Error("Keep the power at exponent 30 or less so the trace stays short.");
      var pow = function (e, depth) {
        calls++;
        lines.push(pad(depth) + "call power(" + b + ", " + e + ")");
        if (e === 0) { lines.push(pad(depth) + "return 1 (base case: anything to the power 0 is 1)"); return 1; }
        var sub = pow(e - 1, depth + 1);
        var val = b * sub;
        lines.push(pad(depth) + "return " + b + " × power(" + b + ", " + (e - 1) + ") = " + b + " × " + sub + " = " + val);
        return val;
      };
      result = pow(n, 0);
    } else {
      throw new Error("Choose a kind: factorial, fibonacci or power.");
    }
    return { lines: lines, result: result, calls: calls };
  }

  TK.register("recursion-trace-worksheet", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Function</span><select class="f-kind"><option value="factorial" selected>factorial(n)</option><option value="fibonacci">fibonacci(n) — naive version</option><option value="power">power(base, n)</option></select></label>' +
      '<label class="fld"><span>n (for power: the exponent)</span><input type="number" class="f-n" value="4" step="1" min="0"></label>' +
      '<label class="fld"><span>Base (power only)</span><input type="number" class="f-base" value="2" step="any"></label>' +
      '<p class="note">Each call indents one level deeper; the returns unwind back out. The fibonacci here is the naive textbook version — it repeats the same calls many times, which is exactly why its call count grows so fast.</p>' +
      '<div class="tool-out out"></div>' +
      '<div class="practice-zone"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var kind = wrap.querySelector(".f-kind").value;
        var r = recursionTrace(kind, wrap.querySelector(".f-n").value, wrap.querySelector(".f-base").value);
        out.innerHTML = statGrid([["Result", r.result], ["Total calls", r.calls]]) + '<pre>' + TK.esc(r.lines.join("\n")) + "</pre>";
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
    // Practice: three traces to work out by hand, answers kept apart in a key.
    var practice = [
      { label: "1. Trace factorial(3) by hand — what is the result and how many calls are made?", trace: recursionTrace("factorial", 3) },
      { label: "2. Trace fibonacci(4) by hand — what is the result and how many calls are made?", trace: recursionTrace("fibonacci", 4) },
      { label: "3. Trace power(2, 4) by hand — what is the result and how many calls are made?", trace: recursionTrace("power", 4, 2) }
    ];
    var pz = wrap.querySelector(".practice-zone");
    pz.innerHTML = "<p><strong>Practice — try these before opening the answer key</strong></p>" +
      practice.map(function (p) { return "<p>" + TK.esc(p.label) + "</p>"; }).join("") +
      '<details><summary>Answer key (open only after trying)</summary>' +
      practice.map(function (p) {
        return "<p><strong>" + TK.esc(p.label) + "</strong></p>" +
          statGrid([["Result", p.trace.result], ["Total calls", p.trace.calls]]) +
          "<pre>" + TK.esc(p.trace.lines.join("\n")) + "</pre>";
      }).join("") + "</details>";
  }, recursionTrace);

  /* ================= 21. Pseudocode to Flowchart Outline ================= */
  function pseudocodeOutline(text) {
    var rawLines = String(text == null ? "" : text).split(/\r?\n/);
    var nodes = [], outlineLines = [], stack = [];
    function addNode(type, label, extra) {
      var node = { type: type, text: label, depth: stack.length, line: extra && extra.line };
      if (extra && extra.condition !== undefined) node.condition = extra.condition;
      nodes.push(node);
      return node;
    }
    rawLines.forEach(function (raw, li) {
      var lineNo = li + 1;
      var line = raw.trim();
      if (line === "") return;
      var upper = line.toUpperCase(), m;
      if ((m = upper.match(/^END\s+(IF|WHILE|FOR)\b/))) {
        var want = m[1] === "IF" ? "decision" : "loop";
        if (stack.length === 0 || stack[stack.length - 1].kind !== want) {
          throw new Error("Line " + lineNo + ": \"" + line + "\" has no matching " + (m[1] === "IF" ? "IF" : m[1]) + " above it to close.");
        }
        var opened = stack.pop();
        outlineLines.push("  ".repeat(stack.length) + "▷ End " + opened.label);
        addNode("end", "End " + opened.label, { line: lineNo });
      } else if ((m = line.match(/^IF\s+(.+)$/i))) {
        var cond = m[1].trim();
        addNode("decision", "IF " + cond, { condition: cond, line: lineNo });
        outlineLines.push("  ".repeat(stack.length) + "◆ Decision: is " + cond + "?");
        stack.push({ kind: "decision", label: "IF", line: lineNo });
      } else if (/^ELSE\b/i.test(line)) {
        if (stack.length === 0 || stack[stack.length - 1].kind !== "decision") {
          throw new Error("Line " + lineNo + ": ELSE has no matching IF above it.");
        }
        addNode("else", "ELSE", { line: lineNo });
        nodes[nodes.length - 1].depth = stack.length - 1;
        outlineLines.push("  ".repeat(stack.length - 1) + "◆ Else branch:");
      } else if ((m = line.match(/^WHILE\s+(.+)$/i))) {
        addNode("loop", "WHILE " + m[1].trim(), { condition: m[1].trim(), line: lineNo });
        outlineLines.push("  ".repeat(stack.length) + "◆ Loop while " + m[1].trim() + ":");
        stack.push({ kind: "loop", label: "WHILE", line: lineNo });
      } else if ((m = line.match(/^FOR\s+(.+)$/i))) {
        addNode("loop", "FOR " + m[1].trim(), { condition: m[1].trim(), line: lineNo });
        outlineLines.push("  ".repeat(stack.length) + "◆ Loop for " + m[1].trim() + ":");
        stack.push({ kind: "loop", label: "FOR", line: lineNo });
      } else if ((m = line.match(/^INPUT\s+(.+)$/i))) {
        addNode("input", "INPUT " + m[1].trim(), { line: lineNo });
        outlineLines.push("  ".repeat(stack.length) + "▶ Input: " + m[1].trim());
      } else if ((m = line.match(/^OUTPUT\s+(.+)$/i))) {
        addNode("output", "OUTPUT " + m[1].trim(), { line: lineNo });
        outlineLines.push("  ".repeat(stack.length) + "▶ Output: " + m[1].trim());
      } else {
        addNode("process", line, { line: lineNo });
        outlineLines.push("  ".repeat(stack.length) + "▶ Process: " + line);
      }
    });
    if (stack.length) {
      var open = stack[stack.length - 1];
      throw new Error("Line " + open.line + ": this " + open.label + " is never closed — add an END " + open.label + " line.");
    }
    if (nodes.length === 0) throw new Error("Type at least one line of pseudocode.");
    return { outline: outlineLines.join("\n"), nodes: nodes };
  }

  function flowchartSvg(nodes) {
    var W = 460, rowH = 56, H = nodes.length * rowH + 16;
    var s = '<svg viewBox="0 0 ' + W + " " + H + '" style="width:100%;max-width:460px" role="img" aria-label="Flowchart">';
    nodes.forEach(function (node, i) {
      var cx = 90 + node.depth * 34, y = 8 + i * rowH, label = node.text.length > 34 ? node.text.slice(0, 33) + "…" : node.text;
      if (i > 0) s += '<line x1="' + (90 + nodes[i - 1].depth * 34) + '" y1="' + (8 + (i - 1) * rowH + 38) + '" x2="' + cx + '" y2="' + y + '" stroke="#94a3b8" stroke-width="2"/>';
      if (node.type === "decision" || node.type === "loop") {
        s += '<polygon points="' + (cx + 95) + "," + y + " " + (cx + 190) + "," + (y + 19) + " " + (cx + 95) + "," + (y + 38) + " " + cx + "," + (y + 19) + '" fill="#fef3c7" stroke="#d97706"/>';
        s += '<text x="' + (cx + 95) + '" y="' + (y + 23) + '" text-anchor="middle" font-size="11">' + TK.esc(label) + "</text>";
      } else {
        var fill = node.type === "input" || node.type === "output" ? "#dcfce7" : node.type === "end" || node.type === "else" ? "#e2e8f0" : "#dbeafe";
        s += '<rect x="' + cx + '" y="' + y + '" width="190" height="38" rx="6" fill="' + fill + '" stroke="#64748b"/>';
        s += '<text x="' + (cx + 95) + '" y="' + (y + 23) + '" text-anchor="middle" font-size="11">' + TK.esc(label) + "</text>";
      }
    });
    return s + "</svg>";
  }

  TK.register("pseudocode-to-flowchart-outline", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Pseudocode (one statement per line)</span><textarea class="f-code" rows="7">INPUT n\nIF n &gt; 0\nOUTPUT "Positive"\nELSE\nOUTPUT "Not positive"\nEND IF</textarea></label>' +
      '<p class="note">Supported school-pseudocode subset: INPUT, OUTPUT, IF / ELSE / END IF, WHILE / END WHILE, FOR / END FOR — anything else is treated as a process step. ◆ marks a decision or loop, ▶ marks an action.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = pseudocodeOutline(txt(wrap, "f-code"));
        out.innerHTML = '<div class="chart-zone"></div><p><strong>Outline</strong></p><pre>' + TK.esc(r.outline) + "</pre>" +
          working(r.nodes.map(function (nd) { return "Line " + nd.line + ": " + nd.type + " — " + nd.text; }));
        out.querySelector(".chart-zone").innerHTML = flowchartSvg(r.nodes);
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, pseudocodeOutline);

  /* ================= 22. Truth Table Generator ================= */
  function tokenizeBool(expr) {
    var s = String(expr == null ? "" : expr), tokens = [], i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      if (/\s/.test(ch)) { i++; continue; }
      if (s.substr(i, 3) === "<->") { tokens.push({ t: "iff", pos: i }); i += 3; continue; }
      if (s.substr(i, 2) === "->") { tokens.push({ t: "implies", pos: i }); i += 2; continue; }
      if (ch === "(" || ch === ")") { tokens.push({ t: ch, pos: i }); i++; continue; }
      if (ch === "!" || ch === "~") { tokens.push({ t: "not", pos: i }); i++; continue; }
      if (ch === "&") { tokens.push({ t: "and", pos: i }); i += s.charAt(i + 1) === "&" ? 2 : 1; continue; }
      if (ch === "|") { tokens.push({ t: "or", pos: i }); i += s.charAt(i + 1) === "|" ? 2 : 1; continue; }
      if (ch === "^") { tokens.push({ t: "xor", pos: i }); i++; continue; }
      if (/[A-Za-z]/.test(ch)) {
        var j = i;
        while (j < s.length && /[A-Za-z]/.test(s.charAt(j))) j++;
        var word = s.slice(i, j).toUpperCase();
        if (word === "NOT") tokens.push({ t: "not", pos: i });
        else if (word === "AND") tokens.push({ t: "and", pos: i });
        else if (word === "OR") tokens.push({ t: "or", pos: i });
        else if (word === "XOR") tokens.push({ t: "xor", pos: i });
        else if (word === "IMPLIES") tokens.push({ t: "implies", pos: i });
        else if (word === "IFF") tokens.push({ t: "iff", pos: i });
        else if (word.length === 1) tokens.push({ t: "var", name: word, pos: i });
        else throw new Error("Unknown word \"" + word + "\" at position " + (i + 1) + " — variables are single letters A–Z, operators are NOT, AND, OR, XOR, -> and <->.");
        i = j; continue;
      }
      throw new Error("Unexpected character \"" + ch + "\" at position " + (i + 1) + ".");
    }
    return tokens;
  }
  // Recursive-descent parser → AST. Precedence: NOT > AND > XOR > OR > -> > <->.
  function parseBool(tokens) {
    var pos = 0;
    function peek() { return tokens[pos]; }
    function parseIff() {
      var left = parseImplies();
      while (peek() && peek().t === "iff") { pos++; left = { op: "iff", a: left, b: parseImplies() }; }
      return left;
    }
    function parseImplies() {
      var left = parseOr();
      if (peek() && peek().t === "implies") { pos++; return { op: "implies", a: left, b: parseImplies() }; }
      return left;
    }
    function parseOr() {
      var left = parseXor();
      while (peek() && peek().t === "or") { pos++; left = { op: "or", a: left, b: parseXor() }; }
      return left;
    }
    function parseXor() {
      var left = parseAnd();
      while (peek() && peek().t === "xor") { pos++; left = { op: "xor", a: left, b: parseAnd() }; }
      return left;
    }
    function parseAnd() {
      var left = parseUnary();
      while (peek() && peek().t === "and") { pos++; left = { op: "and", a: left, b: parseUnary() }; }
      return left;
    }
    function parseUnary() {
      var tk = peek();
      if (!tk) throw new Error("The expression ends suddenly — an operator is missing its value.");
      if (tk.t === "not") { pos++; return { op: "not", a: parseUnary() }; }
      if (tk.t === "var") { pos++; return { op: "var", name: tk.name }; }
      if (tk.t === "(") {
        pos++;
        var inner = parseIff();
        if (!peek() || peek().t !== ")") throw new Error("Missing a closing bracket for the one at position " + (tk.pos + 1) + ".");
        pos++;
        return inner;
      }
      throw new Error("Unexpected \"" + tk.t + "\" at position " + (tk.pos + 1) + " — expected a variable, NOT or an opening bracket.");
    }
    var ast = parseIff();
    if (pos < tokens.length) throw new Error("Unexpected extra input at position " + (tokens[pos].pos + 1) + " — check for a missing operator between values.");
    return ast;
  }
  function evalBool(ast, values) {
    switch (ast.op) {
      case "var": return values[ast.name];
      case "not": return evalBool(ast.a, values) ? 0 : 1;
      case "and": return evalBool(ast.a, values) && evalBool(ast.b, values) ? 1 : 0;
      case "or": return evalBool(ast.a, values) || evalBool(ast.b, values) ? 1 : 0;
      case "xor": return evalBool(ast.a, values) !== evalBool(ast.b, values) ? 1 : 0;
      case "implies": return evalBool(ast.a, values) === 1 && evalBool(ast.b, values) === 0 ? 0 : 1;
      case "iff": return evalBool(ast.a, values) === evalBool(ast.b, values) ? 1 : 0;
    }
    throw new Error("Internal error: unknown operator.");
  }
  function truthTable(expr) {
    var tokens = tokenizeBool(expr);
    if (tokens.length === 0) throw new Error("Enter an expression, like A AND NOT B.");
    var variables = [];
    tokens.forEach(function (tk) { if (tk.t === "var" && variables.indexOf(tk.name) === -1) variables.push(tk.name); });
    if (variables.length === 0) throw new Error("The expression needs at least one variable (a single letter A–Z).");
    if (variables.length > 4) throw new Error("This generator handles up to 4 variables — this expression has " + variables.length + ".");
    var ast = parseBool(tokens);
    var rows = [], total = Math.pow(2, variables.length);
    for (var mask = 0; mask < total; mask++) {
      var inputs = [], values = {};
      variables.forEach(function (v, vi) {
        var bit = (mask >> (variables.length - 1 - vi)) & 1;
        inputs.push(bit); values[v] = bit;
      });
      rows.push({ inputs: inputs, result: evalBool(ast, values) });
    }
    return { variables: variables, rows: rows, expression: String(expr) };
  }

  TK.register("truth-table-generator", function (root) {
    var wrap = TK.el('<div>' +
      '<label class="fld"><span>Expression (variables A–Z, up to 4)</span><input type="text" class="f-expr" value="A -> B"></label>' +
      '<p class="note">Operators: NOT (or !), AND, OR, XOR, -&gt; (implies), &lt;-&gt; (if and only if). Precedence: NOT first, then AND, XOR, OR, then -&gt; and &lt;-&gt;. This tool builds the full table for every combination; the Boolean Expression Evaluator in the CS maths tools evaluates one set of values instead.</p>' +
      '<div class="tool-out out"></div></div>');
    root.appendChild(wrap);
    var out = wrap.querySelector(".out");
    function update() {
      try {
        var r = truthTable(txt(wrap, "f-expr"));
        var allOne = r.rows.every(function (row) { return row.result === 1; });
        var allZero = r.rows.every(function (row) { return row.result === 0; });
        var kind = allOne ? "Tautology — true for every combination" : allZero ? "Contradiction — false for every combination" : "Depends on the inputs";
        var table = '<div style="overflow-x:auto"><table><thead><tr>' + r.variables.map(function (v) { return "<th>" + TK.esc(v) + "</th>"; }).join("") +
          "<th>" + TK.esc(r.expression) + "</th></tr></thead><tbody>" +
          r.rows.map(function (row) {
            return "<tr>" + row.inputs.map(function (b) { return "<td>" + b + "</td>"; }).join("") + "<td><strong>" + row.result + "</strong></td></tr>";
          }).join("") + "</tbody></table></div>";
        out.innerHTML = statGrid([["Variables", r.variables.join(", ")], ["Rows", r.rows.length], ["Kind", kind]]) + table;
      } catch (e) { out.innerHTML = errHtml(e); }
    }
    bind(wrap, update);
  }, truthTable);
})();
