/* Prosper Paycheck Planner — no external dependencies or network calls. */
(function () {
  "use strict";
  const TYPICAL_COUNTS = Object.freeze({ weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 });
  const ALLOCATIONS = Object.freeze(["essentials", "minimum-debt", "extra-debt", "emergency", "sinking", "other-goals"]);
  const MONEY_FIELDS = Object.freeze(["paycheck", ...ALLOCATIONS]);
  const MAX_CENTS = 99999999999; // $999,999,999.99; all sums and projections remain safe integers.
  const STORAGE_KEY = "season-to-flourish.prosper-paycheck-planner.v1";
  const MONEY_ERROR = "Enter a nonnegative amount up to 999999999.99, with at most two decimal places.";
  const COUNT_ERROR = "Enter a whole number from 1 to 366, or leave blank.";
  const wholeFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

  // Parse the decimal string directly into integer cents. Never do currency math in floats.
  function parseMoney(raw) {
    const value = String(raw).trim();
    if (!value) return { valid: true, cents: 0, blank: true };
    if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) return { valid: false, error: MONEY_ERROR };
    const [whole = "", fraction = ""] = value.split(".");
    const normalized = whole.replace(/^0+/, "") || "0";
    if (normalized.length > 9) return { valid: false, error: MONEY_ERROR };
    const cents = Number(normalized) * 100 + Number(fraction.padEnd(2, "0") || "0");
    if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) return { valid: false, error: MONEY_ERROR };
    return { valid: true, cents, blank: false };
  }
  function parseCount(raw, frequency) {
    const value = String(raw).trim();
    const typical = TYPICAL_COUNTS[frequency];
    if (!typical) return { valid: false, error: "Select a valid pay frequency." };
    if (!value) return { valid: true, count: typical, overridden: false };
    if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 366) return { valid: false, error: COUNT_ERROR };
    return { valid: true, count: Number(value), overridden: true };
  }
  function formatMoney(cents) {
    if (!Number.isSafeInteger(cents)) return "—";
    const magnitude = Math.abs(cents);
    return (cents < 0 ? "-$" : "$") + wholeFormat.format(Math.floor(magnitude / 100)) + "." + String(magnitude % 100).padStart(2, "0");
  }
  function calculate(raw, frequency, override) {
    const amounts = Object.fromEntries(MONEY_FIELDS.map(id => [id, parseMoney(raw[id] ?? "")]));
    const count = parseCount(override, frequency);
    const valid = MONEY_FIELDS.every(id => amounts[id].valid);
    if (!valid) return { valid, amounts, count };
    const income = amounts.paycheck.cents;
    const allocated = ALLOCATIONS.reduce((sum, id) => sum + amounts[id].cents, 0);
    const remaining = income - allocated;
    const savings = amounts.emergency.cents + amounts.sinking.cents;
    const debt = amounts["minimum-debt"].cents + amounts["extra-debt"].cents;
    const state = remaining < 0 ? "shortfall" : remaining > 0 ? "surplus" : amounts.paycheck.blank && allocated === 0 ? "blank" : "zero";
    return {
      valid, amounts, count, income, allocated, remaining, savings, debt, state,
      annual: count.valid ? {
        income: income * count.count,
        savings: savings * count.count,
        debt: debt * count.count,
        remaining: remaining * count.count
      } : null
    };
  }
  const core = Object.freeze({ parseMoney, parseCount, calculate, formatMoney, TYPICAL_COUNTS, MONEY_FIELDS, ALLOCATIONS });
  if (typeof module === "object" && module.exports) module.exports = core;
  if (typeof document === "undefined") return;
  window.ProsperPlannerCore = core;

  function init() {
    const byId = id => document.getElementById(id);
    const fields = Object.fromEntries(MONEY_FIELDS.map(id => [id, byId(id)]));
    const frequency = byId("frequency");
    const override = byId("yearly-count");
    const checks = Array.from({ length: 5 }, (_, i) => byId("check-" + (i + 1)));
    const optedIn = byId("save-opt-in");
    const storageStatus = byId("storage-status");
    const setText = (id, value) => { byId(id).textContent = value; };
    let lastAnnouncement = "";
    let announceTimer;
    const money = cents => formatMoney(cents);

    // Use printed text, not input chrome, so long amounts remain readable.
    const mirrors = new Map();
    [...Object.values(fields), frequency, override].forEach(field => {
      const mirror = document.createElement("span");
      mirror.className = "print-value";
      mirror.setAttribute("aria-hidden", "true");
      const anchor = field.parentElement.classList.contains("money-input") ? field.parentElement : field;
      anchor.after(mirror);
      mirrors.set(field, mirror);
    });
    function showFieldError(field, error) {
      const message = byId(field.id + "-error");
      field.setAttribute("aria-invalid", error ? "true" : "false");
      message.textContent = error || "";
      message.hidden = !error;
    }
    function readInputs() {
      return Object.fromEntries(MONEY_FIELDS.map(id => [id, fields[id].value]));
    }
    function clearInputs() {
      MONEY_FIELDS.forEach(id => { fields[id].value = ""; });
      frequency.value = "biweekly";
      override.value = "";
      checks.forEach(check => { check.checked = false; });
      optedIn.checked = false;
    }
    function announce(message) {
      clearTimeout(announceTimer);
      if (message === lastAnnouncement) return;
      announceTimer = setTimeout(() => {
        if (message !== lastAnnouncement) {
          setText("live-summary", message);
          lastAnnouncement = message;
        }
      }, 450);
    }
    function updateChecklist() {
      setText("checklist-progress", checks.filter(c => c.checked).length + " of 5 complete");
    }
    function render() {
      const result = calculate(readInputs(), frequency.value, override.value);
      const typical = TYPICAL_COUNTS[frequency.value];
      override.placeholder = String(typical);
      setText("count-help", "Blank uses the typical " + typical + " paychecks. Enter your actual count to override; it stays until cleared.");
      MONEY_FIELDS.forEach(id => {
        const parsed = result.amounts[id];
        showFieldError(fields[id], parsed.valid ? "" : parsed.error);
        mirrors.get(fields[id]).textContent = parsed.valid ? money(parsed.cents) : "Invalid amount";
      });
      showFieldError(override, result.count.valid ? "" : result.count.error);
      mirrors.get(frequency).textContent = frequency.selectedOptions[0].textContent;
      mirrors.get(override).textContent = result.count.valid ? result.count.count + (result.count.overridden ? " (override)" : " (typical)") : "Invalid count";

      const card = byId("remaining-card");
      const status = byId("summary-message");
      const valid = result.valid;
      const state = valid ? result.state : "invalid";
      card.dataset.state = state;
      status.dataset.state = state;
      setText("income-display", result.amounts.paycheck.valid ? money(result.amounts.paycheck.cents) : "—");
      setText("allocated-display", valid ? money(result.allocated) : "—");
      setText("remaining-display", valid ? money(result.remaining) : "—");
      let message;
      if (!valid) {
        message = "Check the highlighted amounts. Totals will update when all paycheck amounts are valid.";
      } else if (state === "shortfall") {
        message = "Shortfall: you've allocated " + money(-result.remaining) + " more than this paycheck. Review your allocations before committing to payments or transfers.";
      } else if (state === "surplus") {
        message = "Surplus: you have " + money(result.remaining) + " left to assign or keep as a buffer.";
      } else if (state === "zero") {
        message = "Fully assigned: your allocations equal your take-home pay. There is no unassigned money in this plan.";
      } else {
        message = "Enter your take-home pay to start planning.";
      }
      status.textContent = message;
      const pct = valid && result.income > 0 ? Math.min(100, Math.round(result.allocated / result.income * 100)) : valid && result.allocated > 0 ? 100 : 0;
      byId("progress-fill").style.width = pct + "%";
      setText("allocation-meter", !valid ? "Waiting for valid amounts" : result.income === 0 ? (result.allocated ? "Allocations exceed zero pay" : "No positive paycheck entered") : result.allocated > result.income ? "Overallocated" : pct + "% of paycheck allocated");
      setText("projection-basis", result.count.valid
        ? "Based on " + result.count.count + " paychecks per year (" + (result.count.overridden ? "your override" : "typical") + ")."
        : "Enter a valid yearly paycheck count to see estimates.");
      ["income", "savings", "debt", "remaining"].forEach(key => setText("annual-" + key, valid && result.annual ? money(result.annual[key]) : "—"));
      byId("annual-remaining").classList.toggle("negative", Boolean(valid && result.annual && result.annual.remaining < 0));
      updateChecklist();
      announce((valid ? "Total allocated " + money(result.allocated) + ". Remaining pay " + money(result.remaining) + ". " : "") + message + (result.count.valid ? "" : " Annual estimates unavailable until paycheck count is valid."));
      return result;
    }

    function loadSaved() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (!data || data.version !== 1 || data.optedIn !== true || !data.amounts || !Array.isArray(data.checks) ||
            !Object.hasOwn(TYPICAL_COUNTS, data.frequency) || typeof data.override !== "string" ||
            !MONEY_FIELDS.every(id => typeof data.amounts[id] === "string")) throw new Error("Invalid saved data");
        const result = calculate(data.amounts, data.frequency, data.override);
        if (!result.valid || !result.count.valid) throw new Error("Invalid saved amounts");
        MONEY_FIELDS.forEach(id => { fields[id].value = data.amounts[id]; });
        frequency.value = data.frequency;
        override.value = data.override;
        checks.forEach((check, i) => { check.checked = data.checks[i] === true; });
        optedIn.checked = true;
        storageStatus.textContent = "Your locally saved plan was restored.";
      } catch {
        storageStatus.textContent = "A saved plan could not be restored. Local saving is off. Use Delete saved data to remove any stored copy.";
      }
    }
    function persist(result) {
      if (!optedIn.checked) return;
      if (!result.valid || !result.count.valid) {
        storageStatus.textContent = "Fix invalid entries to save changes. Any previous valid saved plan remains.";
        return;
      }
      try {
        // Store only validated, canonical amounts and settings, never arbitrary input text.
        const amounts = Object.fromEntries(MONEY_FIELDS.map(id => [id, result.amounts[id].blank ? "" : String(Math.floor(result.amounts[id].cents / 100)) + "." + String(result.amounts[id].cents % 100).padStart(2, "0")]));
        const overrideValue = result.count.overridden ? String(result.count.count) : "";
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          version: 1, optedIn: true, amounts, frequency: frequency.value,
          override: overrideValue, checks: checks.map(check => check.checked)
        }));
        storageStatus.textContent = "Plan saved on this device. Changes are saved automatically while enabled.";
      } catch {
        optedIn.checked = false;
        storageStatus.textContent = "Local saving is unavailable. Changes are not saved; a previous stored copy may remain. Use Delete saved data.";
      }
    }
    function removeSaved(message) {
      optedIn.checked = false;
      try {
        localStorage.removeItem(STORAGE_KEY);
        storageStatus.textContent = message;
      } catch {
        storageStatus.textContent = "Could not confirm deletion. Use your browser's site-data or privacy settings to remove any stored copy.";
      }
    }
    function changed() { persist(render()); }

    // Prevent browser form restoration from being treated as consent; restore app data only after opt-in.
    clearInputs();
    loadSaved();
    render();
    MONEY_FIELDS.forEach(id => fields[id].addEventListener("input", changed));
    override.addEventListener("input", changed);
    frequency.addEventListener("change", changed);
    checks.forEach(check => check.addEventListener("change", changed));
    optedIn.addEventListener("change", () => {
      if (optedIn.checked) persist(render());
      else removeSaved("Local saving is off. Stored plan deleted; current entries remain on screen.");
    });
    byId("delete-saved").addEventListener("click", () => {
      removeSaved("Saved data deleted. Current entries remain on screen; use Reset to clear them.");
    });
    byId("reset-checklist").addEventListener("click", () => {
      if (!window.confirm("Clear all weekly money-date checkmarks for a new week?")) return;
      checks.forEach(check => { check.checked = false; });
      changed();
    });
    byId("reset").addEventListener("click", () => {
      if (!window.confirm("Reset all paycheck amounts, frequency, annual override and checkmarks, and delete saved data?")) return;
      clearInputs();
      removeSaved("Planner reset. Local saving is off and stored data was deleted.");
      render();
      fields.paycheck.focus();
    });
    byId("print").addEventListener("click", () => { render(); window.print(); });
    window.addEventListener("beforeprint", render);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
