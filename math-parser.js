const functionNames = new Set([
  "sin", "cos", "tan", "asin", "acos", "atan", "sqrt", "abs", "ln", "log",
  "log10", "exp", "floor", "ceil", "round", "min", "max", "pow"
]);

export function evaluateExpression(source, { angleUnit = "DEG", answer = 0, variables = {} } = {}) {
  const tokens = tokenize(source);
  let cursor = 0;
  const peek = () => tokens[cursor];
  const take = type => {
    if (!peek() || (type && peek().type !== type)) {
      throw new Error(type ? `Expected "${type}".` : "Unexpected end of expression.");
    }
    return tokens[cursor++];
  };
  const requireFinite = value => {
    if (!Number.isFinite(value)) throw new Error("Result is outside the real number range.");
    return value;
  };

  function primary() {
    const token = take();
    if (token.type === "number") return token.value;
    if (token.type === "(") {
      const value = additive();
      take(")");
      return value;
    }
    if (token.type === "name") {
      if (peek() && peek().type === "(") {
        if (!functionNames.has(token.value)) throw new Error(`Unknown function: ${token.value}`);
        take("(");
        const args = [];
        if (!peek() || peek().type !== ")") {
          args.push(additive());
          while (peek() && peek().type === ",") { take(","); args.push(additive()); }
        }
        take(")");
        return callFunction(token.value, args, angleUnit);
      }
      if (token.value === "pi") return Math.PI;
      if (token.value === "e") return Math.E;
      if (token.value === "ans") return answer;
      if (Object.prototype.hasOwnProperty.call(variables, token.value)) return variables[token.value];
      throw new Error(`Unknown value: ${token.value}`);
    }
    throw new Error("Expected a number or parenthesis.");
  }

  function postfix() {
    let value = primary();
    while (peek() && peek().type === "!") {
      take("!");
      if (value < 0 || !Number.isInteger(value) || value > 170) {
        throw new Error("Factorial needs a whole number from 0 to 170.");
      }
      let product = 1;
      for (let i = 2; i <= value; i++) product *= i;
      value = product;
    }
    return value;
  }
  function power() {
    const base = postfix();
    if (peek() && peek().type === "^") {
      take("^");
      return requireFinite(Math.pow(base, unary()));
    }
    return base;
  }
  function unary() {
    if (peek() && (peek().type === "+" || peek().type === "-")) {
      const operator = take().type;
      const value = unary();
      return operator === "-" ? -value : value;
    }
    return power();
  }
  function multiplicative() {
    let value = unary();
    while (peek() && ["*", "/", "%"].includes(peek().type)) {
      const operator = take().type;
      const right = unary();
      if ((operator === "/" || operator === "%") && right === 0) throw new Error("Cannot divide by zero.");
      value = operator === "*" ? value * right : operator === "/" ? value / right : value % right;
    }
    return value;
  }
  function additive() {
    let value = multiplicative();
    while (peek() && (peek().type === "+" || peek().type === "-")) {
      const operator = take().type;
      const right = multiplicative();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  }

  if (!tokens.length) throw new Error("Enter an expression.");
  const value = additive();
  if (cursor !== tokens.length) throw new Error("Check the expression near the end.");
  return requireFinite(value);
}

function tokenize(source) {
  source = source.trim();
  const tokens = [];
  const pattern = /\s*(?:(\d+(?:\.\d*)?|\.\d+)(?:([eE][+-]?\d+))?|([A-Za-z_][A-Za-z_0-9]*)|(.))/gy;
  let position = 0;
  while (position < source.length) {
    pattern.lastIndex = position;
    const match = pattern.exec(source);
    if (!match) throw new Error("Could not read the expression.");
    position = pattern.lastIndex;
    if (match[1] !== undefined) {
      const number = Number(match[1] + (match[2] || ""));
      if (!Number.isFinite(number)) throw new Error("Number is too large.");
      tokens.push({ type: "number", value: number });
    } else if (match[3] !== undefined) {
      tokens.push({ type: "name", value: match[3].toLowerCase() });
    } else if ("+-*/%^(),!".includes(match[4])) {
      tokens.push({ type: match[4], value: match[4] });
    } else {
      throw new Error(`Unexpected character: ${match[4]}`);
    }
  }

  const expanded = [];
  const canEnd = token => token && (token.type === "number" || token.type === "name" || token.type === ")" || token.type === "!");
  const canStart = token => token && (token.type === "number" || token.type === "name" || token.type === "(");
  for (let i = 0; i < tokens.length; i++) {
    const previous = tokens[i - 1];
    const current = tokens[i];
    const isFunctionCall = previous && previous.type === "name" && functionNames.has(previous.value) && current.type === "(";
    if (canEnd(previous) && canStart(current) && !isFunctionCall) expanded.push({ type: "*", value: "*" });
    expanded.push(current);
  }
  return expanded;
}

function callFunction(name, args, angleUnit) {
  const one = () => {
    if (args.length !== 1) throw new Error(`${name} needs one value.`);
    return args[0];
  };
  const angleIn = value => angleUnit === "DEG" ? value * Math.PI / 180 : value;
  const angleOut = value => angleUnit === "DEG" ? value * 180 / Math.PI : value;
  switch (name) {
    case "sin": return Math.sin(angleIn(one()));
    case "cos": return Math.cos(angleIn(one()));
    case "tan": return Math.tan(angleIn(one()));
    case "asin": return angleOut(Math.asin(one()));
    case "acos": return angleOut(Math.acos(one()));
    case "atan": return angleOut(Math.atan(one()));
    case "sqrt": return Math.sqrt(one());
    case "abs": return Math.abs(one());
    case "ln": return Math.log(one());
    case "log": case "log10": return Math.log10(one());
    case "exp": return Math.exp(one());
    case "floor": return Math.floor(one());
    case "ceil": return Math.ceil(one());
    case "round": return Math.round(one());
    case "min": if (!args.length) throw new Error("min needs at least one value."); return Math.min(...args);
    case "max": if (!args.length) throw new Error("max needs at least one value."); return Math.max(...args);
    case "pow": if (args.length !== 2) throw new Error("pow needs two values."); return Math.pow(args[0], args[1]);
    default: throw new Error(`Unknown function: ${name}`);
  }
}
