import { evaluateExpression } from "./math-parser.js";
import { convertCurrency, convertUnit, currencies, fetchCurrencyRate, units } from "./converters.js";
import { readHistory, readMode, readTheme, saveHistory, saveMode, saveTheme } from "./ui-state.js";

(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const expressionInput = $("#expression");
  const resultOutput = $("#result");
  const errorOutput = $("#calc-error");
  const keypad = $("#keypad");
  let angleUnit = "DEG";
  let lastAnswer = 0;
  let activeMode = readMode();

  const evaluate = (source, variables = {}) => evaluateExpression(source, { angleUnit, answer: lastAnswer, variables });

  function formatNumber(value) {
    if (Object.is(value, -0)) value = 0;
    if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value);
    return Number(value.toPrecision(12)).toString();
  }

  function calculate() {
    errorOutput.textContent = "";
    try {
      const value = evaluate(expressionInput.value);
      lastAnswer = value;
      resultOutput.textContent = formatNumber(value);
      return value;
    } catch (error) {
      errorOutput.textContent = error.message;
      resultOutput.textContent = "—";
      return null;
    }
  }

  let historyEntries = readHistory();
  function renderHistory() {
    const list = $("#history-list");
    list.replaceChildren();
    if (!historyEntries.length) {
      const empty = document.createElement("p");
      empty.className = "history-empty";
      empty.textContent = "Your calculations will appear here.";
      list.append(empty);
      return;
    }
    historyEntries.forEach(entry => {
      const row = document.createElement("article");
      row.className = "history-entry";
      const expression = document.createElement("div");
      expression.className = "history-expression";
      expression.textContent = entry.expression;
      const result = document.createElement("button");
      result.type = "button";
      result.className = "history-result";
      result.textContent = `= ${entry.result}`;
      result.title = "Insert this result into the calculator";
      result.addEventListener("click", () => {
        expressionInput.value = entry.result;
        selectMode("basic");
        calculate();
        expressionInput.focus();
      });
      const note = document.createElement("input");
      note.type = "text";
      note.className = "history-note";
      note.value = entry.note || "";
      note.placeholder = "Add a note…";
      note.setAttribute("aria-label", "Note for this calculation");
      note.addEventListener("change", () => {
        entry.note = note.value.trim();
        persistHistory();
      });
      row.append(expression, result, note);
      list.append(row);
    });
  }
  function persistHistory() {
    try {
      saveHistory(historyEntries);
      $("#history-status").textContent = "";
    } catch (error) {
      $("#history-status").textContent = "Could not save history in this browser.";
      console.error("Could not save calculator history.", error);
    }
  }
  function recordHistory() {
    const expression = expressionInput.value.trim();
    const value = calculate();
    if (!expression || value === null) return;
    historyEntries.unshift({ expression, result: formatNumber(value), note: "", timestamp: Date.now() });
    historyEntries = historyEntries.slice(0, 100);
    persistHistory();
    renderHistory();
  }
  $("#history-collapse").addEventListener("click", event => {
    const collapsed = $("#history-panel").classList.toggle("collapsed");
    $("#calculator-layout").classList.toggle("history-collapsed", collapsed);
    event.currentTarget.setAttribute("aria-expanded", String(!collapsed));
    event.currentTarget.setAttribute("aria-label", collapsed ? "Expand history" : "Collapse history");
    event.currentTarget.textContent = collapsed ? "+" : "−";
  });
  $("#history-clear").addEventListener("click", () => {
    historyEntries = [];
    persistHistory();
    renderHistory();
  });
  $("#history-export").addEventListener("click", () => {
    const content = historyEntries.map(entry =>
      `${entry.expression} = ${entry.result}${entry.note ? `\n  Note: ${entry.note}` : ""}`
    ).join("\n\n");
    const url = URL.createObjectURL(new Blob([content || "No calculations in history."], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "orbit-calculator-history.txt";
    link.click();
    URL.revokeObjectURL(url);
  });
  renderHistory();

  function applyTheme(theme) {
    document.body.dataset.theme = theme;
    const light = theme === "light";
    $("#theme-toggle").innerHTML = `${light ? "☾" : "☼"} <span>${light ? "Dark mode" : "Light mode"}</span>`;
    $("#theme-toggle").setAttribute("aria-label", `Switch to ${light ? "dark" : "light"} theme`);
    document.querySelector('meta[name="theme-color"]').content = light ? "#f3f5f8" : "#10131b";
  }
  let currentTheme = readTheme();
  applyTheme(currentTheme);
  $("#theme-toggle").addEventListener("click", () => {
    currentTheme = currentTheme === "dark" ? "light" : "dark";
    applyTheme(currentTheme);
    saveTheme(currentTheme);
    if (activeMode === "graphing") drawGraph();
  });

  const basicKeys = [
    { label: "AC", type: "action", action: "clear" }, { label: "⌫", type: "action", action: "backspace" }, { label: "%", type: "function", value: "%" }, { label: "÷", type: "operator", value: "/" },
    { label: "7", value: "7" }, { label: "8", value: "8" }, { label: "9", value: "9" }, { label: "×", type: "operator", value: "*" },
    { label: "4", value: "4" }, { label: "5", value: "5" }, { label: "6", value: "6" }, { label: "−", type: "operator", value: "-" },
    { label: "1", value: "1" }, { label: "2", value: "2" }, { label: "3", value: "3" }, { label: "+", type: "operator", value: "+" },
    { label: "±", type: "function", action: "sign" }, { label: "0", className: "zero", value: "0" }, { label: ".", value: "." }, { label: "=", type: "equals", action: "equals" }
  ];
  const scientificKeys = [
    { label: "sin", type: "function", value: "sin(" }, { label: "cos", type: "function", value: "cos(" }, { label: "tan", type: "function", value: "tan(" }, { label: "π", type: "function", value: "pi" },
    { label: "asin", type: "function", value: "asin(" }, { label: "acos", type: "function", value: "acos(" }, { label: "atan", type: "function", value: "atan(" }, { label: "e", type: "function", value: "e" },
    { label: "√", type: "function", value: "sqrt(" }, { label: "x²", type: "function", value: "^2" }, { label: "xʸ", type: "function", value: "^" }, { label: "(", type: "function", value: "(" },
    { label: "ln", type: "function", value: "ln(" }, { label: "log", type: "function", value: "log(" }, { label: "!", type: "function", value: "!" }, { label: ")", type: "function", value: ")" },
    ...basicKeys
  ];

  function renderKeys() {
    const keys = activeMode === "scientific" ? scientificKeys : basicKeys;
    keypad.replaceChildren();
    for (const key of keys) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `key ${key.type || ""} ${key.className || ""}`.trim();
      button.textContent = key.label;
      button.addEventListener("click", () => handleKey(key));
      keypad.append(button);
    }
  }

  function handleKey(key) {
    if (key.action === "clear") {
      expressionInput.value = "";
      resultOutput.textContent = "0";
      errorOutput.textContent = "";
    } else if (key.action === "backspace") {
      expressionInput.value = expressionInput.value.slice(0, -1);
      calculate();
    } else if (key.action === "equals") {
      recordHistory();
    } else if (key.action === "sign") {
      expressionInput.value = expressionInput.value ? `-(${expressionInput.value})` : "-";
      expressionInput.focus();
      calculate();
    } else {
      const start = expressionInput.selectionStart;
      const end = expressionInput.selectionEnd;
      expressionInput.setRangeText(key.value, start, end, "end");
      expressionInput.focus();
      calculate();
    }
  }

  const modeDetails = {
    basic: ["QUICK MATH", "Basic calculator"],
    scientific: ["GO BEYOND", "Scientific calculator"],
    graphing: ["SEE THE BIG PICTURE", "Graphing calculator"],
    converter: ["MAKE IT MAKE SENSE", "Unit converter"],
    finance: ["PLAN AHEAD", "Financial calculators"],
    programmer: ["THINK IN BITS", "Programmer calculator"]
  };
  function selectMode(mode) {
    activeMode = mode;
    $$(".mode-button").forEach(button => button.classList.toggle("active", button.dataset.mode === mode));
    $("#mode-eyebrow").textContent = modeDetails[mode][0];
    $("#mode-title").textContent = modeDetails[mode][1];
    $("#calculator-panel").classList.toggle("hidden", !["basic", "scientific"].includes(mode));
    $("#graph-panel").classList.toggle("hidden", mode !== "graphing");
    $("#converter-panel").classList.toggle("hidden", mode !== "converter");
    $("#programmer-panel").classList.toggle("hidden", mode !== "programmer");
    $("#finance-panel").classList.toggle("hidden", mode !== "finance");
    $("#calculator-layout").classList.toggle("hidden", !["basic", "scientific"].includes(mode));
    $("#angle-toggle").classList.toggle("hidden", !["scientific", "graphing"].includes(mode));
    $("#display-mode").textContent = mode.toUpperCase();
    saveMode(mode);
    if (["basic", "scientific"].includes(mode)) renderKeys();
    if (mode === "graphing") requestAnimationFrame(drawGraph);
  }
  $$(".mode-button").forEach(button => button.addEventListener("click", () => selectMode(button.dataset.mode)));
  $$(".angle-button").forEach(button => button.addEventListener("click", () => {
    angleUnit = button.dataset.angle;
    $$(".angle-button").forEach(item => item.classList.toggle("selected", item === button));
    $("#display-angle").textContent = angleUnit;
    calculate();
    drawGraph();
  }));
  expressionInput.addEventListener("input", calculate);
  expressionInput.addEventListener("keydown", event => {
    if (event.key === "Enter") { event.preventDefault(); recordHistory(); }
    if (event.key === "Escape") { expressionInput.value = ""; calculate(); }
  });

  const equationColors = ["#a7f078", "#65b8ff", "#ff8d8d", "#c293ff", "#ffc56f"];
  const equationsContainer = $("#graph-equations");
  function addEquation(value = "") {
    const rows = $$(".equation-row", equationsContainer);
    if (rows.length >= equationColors.length) return;
    const row = document.createElement("div");
    row.className = "equation-row";
    const color = document.createElement("span");
    color.className = "equation-color";
    color.style.background = equationColors[rows.length];
    const input = document.createElement("input");
    input.className = "equation-input";
    input.type = "text";
    input.value = value;
    input.placeholder = `y = expression`;
    input.setAttribute("aria-label", `Graph expression ${rows.length + 1}`);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-equation";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Remove expression");
    input.addEventListener("input", drawGraph);
    remove.addEventListener("click", () => { row.remove(); refreshEquationColors(); drawGraph(); });
    row.append(color, input, remove);
    equationsContainer.append(row);
    drawGraph();
  }
  function refreshEquationColors() {
    $$(".equation-row", equationsContainer).forEach((row, index) => {
      $(".equation-color", row).style.background = equationColors[index];
      $(".equation-input", row).setAttribute("aria-label", `Graph expression ${index + 1}`);
    });
  }
  $("#add-equation").addEventListener("click", () => addEquation());
  addEquation("sin(x)");
  addEquation("x^2 / 4");

  const canvas = $("#graph-canvas");
  const context = canvas.getContext("2d");
  let graphScale = 48;
  let graphCenterX = 0;
  let graphCenterY = 0;
  function drawGraph() {
    if ($("#graph-panel").classList.contains("hidden")) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const width = rect.width;
    const height = rect.height;
    const originX = width / 2 - graphCenterX * graphScale;
    const originY = height / 2 + graphCenterY * graphScale;
    const lightGraph = currentTheme === "light";
    context.fillStyle = lightGraph ? "#fbfcfd" : "#151a23";
    context.fillRect(0, 0, width, height);
    const step = graphScale < 28 ? 5 : graphScale > 95 ? 1 : 2;
    const gridStep = graphScale * step;
    context.lineWidth = 1;
    context.strokeStyle = lightGraph ? "#e5e9ef" : "#232a36";
    context.beginPath();
    for (let x = ((originX % gridStep) + gridStep) % gridStep; x < width; x += gridStep) { context.moveTo(x, 0); context.lineTo(x, height); }
    for (let y = ((originY % gridStep) + gridStep) % gridStep; y < height; y += gridStep) { context.moveTo(0, y); context.lineTo(width, y); }
    context.stroke();
    context.strokeStyle = lightGraph ? "#9ba5b4" : "#566174";
    context.lineWidth = 1.25;
    context.beginPath();
    if (originX >= 0 && originX <= width) { context.moveTo(originX, 0); context.lineTo(originX, height); }
    if (originY >= 0 && originY <= height) { context.moveTo(0, originY); context.lineTo(width, originY); }
    context.stroke();
    context.fillStyle = lightGraph ? "#657184" : "#828da0";
    context.font = "10px 'DM Mono', monospace";
    context.textAlign = "center";
    context.textBaseline = "top";
    for (let x = Math.ceil((0 - originX) / gridStep); originX + x * gridStep < width; x++) {
      const px = originX + x * gridStep;
      if (px > 22 && px < width - 18 && x !== 0) context.fillText(String(x * step), px, Math.min(Math.max(originY + 5, 6), height - 15));
    }
    context.textAlign = "left";
    context.textBaseline = "middle";
    for (let y = Math.ceil((0 - originY) / gridStep); originY + y * gridStep < height; y++) {
      const py = originY + y * gridStep;
      if (py > 12 && py < height - 10 && y !== 0) context.fillText(String(-y * step), Math.min(Math.max(originX + 6, 6), width - 25), py);
    }
    $$(".equation-row", equationsContainer).forEach((row, index) => {
      let expression = $(".equation-input", row).value.trim().replace(/^y\s*=\s*/i, "");
      if (!expression) return;
      if (expression.includes("=") || expression.startsWith("x=")) expression = "";
      if (!expression) return;
      context.strokeStyle = equationColors[index];
      context.lineWidth = 2;
      context.beginPath();
      let drawing = false;
      for (let px = 0; px <= width; px += 2) {
        const x = (px - originX) / graphScale;
        try {
          const y = evaluate(expression, { x });
          const py = originY - y * graphScale;
          if (!Number.isFinite(py) || Math.abs(py) > height * 8) { drawing = false; continue; }
          if (!drawing) { context.moveTo(px, py); drawing = true; }
          else context.lineTo(px, py);
        } catch (_) {
          drawing = false;
        }
      }
      context.stroke();
    });
  }
  $("#reset-graph").addEventListener("click", () => { graphScale = 48; graphCenterX = 0; graphCenterY = 0; drawGraph(); });
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const beforeX = (px - rect.width / 2) / graphScale + graphCenterX;
    const beforeY = (rect.height / 2 - py) / graphScale + graphCenterY;
    graphScale = Math.min(300, Math.max(8, graphScale * (event.deltaY < 0 ? 1.12 : 1 / 1.12)));
    graphCenterX = beforeX - (px - rect.width / 2) / graphScale;
    graphCenterY = beforeY + (py - rect.height / 2) / graphScale;
    drawGraph();
  }, { passive: false });
  let dragStart = null;
  canvas.addEventListener("pointerdown", event => { dragStart = { x: event.clientX, y: event.clientY, cx: graphCenterX, cy: graphCenterY }; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener("pointermove", event => {
    if (!dragStart) return;
    graphCenterX = dragStart.cx - (event.clientX - dragStart.x) / graphScale;
    graphCenterY = dragStart.cy + (event.clientY - dragStart.y) / graphScale;
    drawGraph();
  });
  canvas.addEventListener("pointerup", () => { dragStart = null; });
  window.addEventListener("resize", drawGraph);

  const categorySelect = $("#conversion-category");
  let liveCurrencyRate = null;
  let liveCurrencyPair = null;
  let requestedCurrencyPair = null;
  let currencyRequest = 0;
  function populateUnits() {
    const category = categorySelect.value;
    const entries = Object.entries(category === "currency" ? currencies : units[category]);
    for (const select of [$("#conversion-from"), $("#conversion-to")]) {
      select.replaceChildren(...entries.map(([key, unit]) => {
        const option = document.createElement("option");
        option.value = key;
        option.textContent = category === "currency" ? `${key} — ${unit[0]}` : unit[0];
        return option;
      }));
    }
    $("#conversion-from").value = entries[0][0];
    $("#conversion-to").value = entries[Math.min(1, entries.length - 1)][0];
    liveCurrencyRate = null;
    liveCurrencyPair = null;
    requestedCurrencyPair = null;
    currencyRequest++;
    $("#exchange-status").textContent = category === "currency" ? "Loading latest exchange rate…" : "";
    $$(".converter-tab").forEach(tab => {
      const selected = tab.dataset.category === category;
      tab.classList.toggle("selected", selected);
      tab.setAttribute("aria-selected", String(selected));
    });
    convertUnits();
  }
  function convertUnits() {
    const category = categorySelect.value;
    const value = Number($("#conversion-input").value);
    if (!Number.isFinite(value)) { $("#conversion-output").textContent = "—"; return; }
    const from = $("#conversion-from").value;
    const to = $("#conversion-to").value;
    if (category === "currency") {
      const pair = `${from}:${to}`;
      if (pair !== liveCurrencyPair) liveCurrencyRate = null;
      const fallbackValue = convertCurrency(value, from, to, currencies);
      const output = from === to ? value : liveCurrencyRate === null ? fallbackValue : value * liveCurrencyRate;
      $("#conversion-output").textContent = output === null ? "—" : Number(output.toPrecision(12)).toString();
      if (from === to) {
        $("#exchange-status").textContent = "Same currency.";
      } else if (liveCurrencyRate === null && requestedCurrencyPair !== pair) {
        $("#exchange-status").textContent = "Using approximate offline rates while live rates load.";
        requestedCurrencyPair = pair;
        const requestId = ++currencyRequest;
        fetchCurrencyRate(from, to).then(rate => {
          if (requestId !== currencyRequest || categorySelect.value !== "currency" ||
            `${$("#conversion-from").value}:${$("#conversion-to").value}` !== pair) return;
          liveCurrencyRate = rate;
          liveCurrencyPair = pair;
          $("#exchange-status").textContent = "Live rate loaded.";
          convertUnits();
        }).catch(() => {
          if (requestId !== currencyRequest || categorySelect.value !== "currency") return;
          $("#exchange-status").textContent = "Offline: showing approximate fallback rates.";
        });
      } else {
        $("#exchange-status").textContent = "Live exchange rate.";
      }
      return;
    }
    const output = convertUnit(value, category, from, to);
    $("#conversion-output").textContent = Number(output.toPrecision(12)).toString();
  }
  $$(".converter-tab").forEach(tab => tab.addEventListener("click", () => {
    categorySelect.value = tab.dataset.category;
    populateUnits();
  }));
  $("#swap-currencies").addEventListener("click", () => {
    const from = $("#conversion-from");
    const to = $("#conversion-to");
    const currentFrom = from.value;
    from.value = to.value;
    to.value = currentFrom;
    liveCurrencyRate = null;
    liveCurrencyPair = null;
    requestedCurrencyPair = null;
    currencyRequest++;
    convertUnits();
  });
  categorySelect.addEventListener("change", populateUnits);
  $("#conversion-input").addEventListener("input", convertUnits);
  [$("#conversion-from"), $("#conversion-to")].forEach(select => select.addEventListener("change", () => {
    liveCurrencyRate = null;
    liveCurrencyPair = null;
    requestedCurrencyPair = null;
    currencyRequest++;
    convertUnits();
  }));
  populateUnits();

  function updateBases() {
    const input = $("#programmer-input").value.trim();
    const outputs = ["base-dec", "base-hex", "base-oct", "base-bin"];
    try {
      if (!/^[+-]?\d+$/.test(input)) throw new Error("Enter a whole decimal number.");
      const value = BigInt(input);
      const strings = [value.toString(10), value.toString(16).toUpperCase(), value.toString(8), value.toString(2)];
      outputs.forEach((id, index) => { $(`#${id}`).textContent = strings[index]; });
      $("#bitwise-result").textContent = "Choose an operation to apply it to the values above.";
      $("#bitwise-result").classList.remove("error");
    } catch (error) {
      outputs.forEach(id => { $(`#${id}`).textContent = "—"; });
      $("#bitwise-result").textContent = error.message;
      $("#bitwise-result").classList.add("error");
    }
  }
  $("#programmer-input").addEventListener("input", updateBases);
  $("#programmer-operand").addEventListener("input", () => {
    $("#bitwise-result").textContent = "Choose an operation to apply it to the values above.";
    $("#bitwise-result").classList.remove("error");
  });
  $$(".bitwise-buttons button").forEach(button => button.addEventListener("click", () => {
    try {
      const value = BigInt($("#programmer-input").value.trim());
      const operand = BigInt($("#programmer-operand").value.trim());
      const operation = button.dataset.bitwise;
      if (!/^[+-]?\d+$/.test($("#programmer-input").value.trim()) || !/^[+-]?\d+$/.test($("#programmer-operand").value.trim())) {
        throw new Error("Enter whole decimal numbers first.");
      }
      if ((operation === "SHL" || operation === "SHR") && (operand < 0n || operand > 4096n)) {
        throw new Error("Shift count must be between 0 and 4096.");
      }
      const result = operation === "AND" ? value & operand
        : operation === "OR" ? value | operand
          : operation === "XOR" ? value ^ operand
            : operation === "NOT" ? ~value
              : operation === "SHL" ? value << operand : value >> operand;
      $("#bitwise-result").textContent = `${operation}: ${result.toString(10)} (0x${result.toString(16).toUpperCase()})`;
      $("#bitwise-result").classList.remove("error");
    } catch (error) {
      $("#bitwise-result").textContent = "Enter a whole decimal number first.";
      $("#bitwise-result").classList.add("error");
    }
  }));

  const money = value => new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  function updateLoan() {
    const principal = Number($("#loan-principal").value);
    const annualRate = Number($("#loan-rate").value);
    const tenureValue = Number($("#loan-tenure").value);
    const months = Math.round(tenureValue * ($("#loan-unit").value === "years" ? 12 : 1));
    if (![principal, annualRate, tenureValue].every(Number.isFinite) || principal <= 0 || annualRate < 0 || tenureValue <= 0 || months < 1) {
      $("#loan-monthly").textContent = $("#loan-interest").textContent = $("#loan-total").textContent = "Enter valid inputs";
      return;
    }
    const monthlyRate = annualRate / 1200;
    const monthly = monthlyRate === 0
      ? principal / months
      : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
    const total = monthly * months;
    $("#loan-monthly").textContent = money(monthly);
    $("#loan-interest").textContent = money(total - principal);
    $("#loan-total").textContent = money(total);
  }
  function updateProfit() {
    const cost = Number($("#profit-cost").value);
    const revenue = Number($("#profit-revenue").value);
    if (![cost, revenue].every(Number.isFinite) || cost < 0 || revenue < 0) {
      $("#profit-amount").textContent = $("#profit-margin").textContent = $("#profit-markup").textContent = "Enter valid inputs";
      return;
    }
    const profit = revenue - cost;
    $("#profit-amount").textContent = money(profit);
    $("#profit-margin").textContent = revenue === 0 ? "—" : `${(profit / revenue * 100).toFixed(2)}%`;
    $("#profit-markup").textContent = cost === 0 ? "—" : `${(profit / cost * 100).toFixed(2)}%`;
  }
  ["loan-principal", "loan-rate", "loan-tenure", "loan-unit"].forEach(id =>
    $(`#${id}`).addEventListener("input", updateLoan)
  );
  ["profit-cost", "profit-revenue"].forEach(id =>
    $(`#${id}`).addEventListener("input", updateProfit)
  );

  renderKeys();
  updateBases();
  updateLoan();
  updateProfit();
  selectMode(activeMode);
})();
