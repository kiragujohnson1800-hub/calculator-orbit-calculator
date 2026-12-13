export const units = {
  length: { m: ["Meters", 1], km: ["Kilometers", 1000], cm: ["Centimeters", .01], mm: ["Millimeters", .001], mi: ["Miles", 1609.344], yd: ["Yards", .9144], ft: ["Feet", .3048], in: ["Inches", .0254] },
  mass: { kg: ["Kilograms", 1], g: ["Grams", .001], mg: ["Milligrams", .000001], lb: ["Pounds", .45359237], oz: ["Ounces", .028349523125], st: ["Stones", 6.35029318] },
  temperature: { C: ["Celsius", 1], F: ["Fahrenheit", 1], K: ["Kelvin", 1] },
  time: { s: ["Seconds", 1], min: ["Minutes", 60], h: ["Hours", 3600], day: ["Days", 86400], week: ["Weeks", 604800] },
  data: { B: ["Bytes", 1], KB: ["Kilobytes", 1000], MB: ["Megabytes", 1e6], GB: ["Gigabytes", 1e9], KiB: ["Kibibytes", 1024], MiB: ["Mebibytes", 1048576], GiB: ["Gibibytes", 1073741824] }
};

const currencyNames = {
  USD: "US Dollar", EUR: "Euro", GBP: "British Pound", JPY: "Japanese Yen",
  CAD: "Canadian Dollar", AUD: "Australian Dollar", CHF: "Swiss Franc",
  CNY: "Chinese Yuan", INR: "Indian Rupee", NZD: "New Zealand Dollar",
  SEK: "Swedish Krona", MXN: "Mexican Peso"
};
const fallbackUsdRates = {
  USD: 1, EUR: .92, GBP: .79, JPY: 149.5, CAD: 1.36, AUD: 1.52,
  CHF: .89, CNY: 7.24, INR: 83.1, NZD: 1.65, SEK: 10.45, MXN: 17.1
};

export const currencies = Object.fromEntries(
  Object.entries(currencyNames).map(([code, name]) => [code, [name, fallbackUsdRates[code]]])
);

export function convertUnit(value, category, from, to) {
  if (!Number.isFinite(value)) return null;
  if (category === "temperature") {
    const celsius = from === "C" ? value : from === "F" ? (value - 32) * 5 / 9 : value - 273.15;
    return to === "C" ? celsius : to === "F" ? celsius * 9 / 5 + 32 : celsius + 273.15;
  }
  return value * units[category][from][1] / units[category][to][1];
}

export function convertCurrency(value, from, to, rates) {
  if (!Number.isFinite(value) || !rates[from] || !rates[to]) return null;
  return value / rates[from][1] * rates[to][1];
}

export async function fetchCurrencyRate(from, to) {
  const response = await fetch(`https://api.frankfurter.app/latest?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
  if (!response.ok) throw new Error("Live exchange rates are unavailable.");
  const data = await response.json();
  const rate = data.rates && data.rates[to];
  if (!Number.isFinite(rate)) throw new Error("The exchange-rate service returned an invalid rate.");
  return rate;
}
