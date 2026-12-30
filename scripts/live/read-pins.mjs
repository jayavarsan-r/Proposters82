/** One line of a CSV file. Office names have commas and quotes in them. */
function* readLines(text) {
  let cells = [''];
  let quoted = false;
  for (let at = 0; at < text.length; at += 1) {
    const letter = text[at];
    if (quoted) {
      if (letter !== '"') cells[cells.length - 1] += letter;
      else if (text[at + 1] === '"') { cells[cells.length - 1] += '"'; at += 1; } else quoted = false;
    } else if (letter === '"') quoted = true;
    else if (letter === ',') cells.push('');
    else if (letter === '\n') { yield cells; cells = ['']; } else if (letter !== '\r') cells[cells.length - 1] += letter;
  }
  if (cells.length > 1) yield cells;
}

/** "TAMIL NADU" and "Tamil  Nadu" are the same state. */
const tidyState = (name) =>
  name.trim().toLowerCase().replace(/\s+/g, ' ').replace(/(^|[\s(])[a-z]/g, (letter) => letter.toUpperCase()).replace(/\b(And|Of)\b/g, (word) => word.toLowerCase());
/** The list has used the old name too. */
const STATE = { Pondicherry: 'Puducherry', Tamilnadu: 'Tamil Nadu' };

export function readPins(text) {
  const lines = readLines(text.replace(/^\uFEFF/, ''));
  const names = (lines.next().value ?? []).map((name) => name.toLowerCase().replace(/[^a-z]/g, ''));
  const pinAt = names.indexOf('pincode');
  const stateAt = names.findIndex((name) => name === 'statename' || name === 'state');
  if (pinAt < 0 || stateAt < 0) throw new Error('This file has no columns "pincode" and "statename". Is it the official list?');

  const offices = new Map();
  for (const cells of lines) {
    const pin = cells[pinAt]?.trim() ?? '';
    const name = tidyState(cells[stateAt] ?? '');
    if (!/^[1-9]\d{5}$/.test(pin) || !/[a-z]/i.test(name) || /^(na|null)$/i.test(name)) continue;
    const states = offices.get(pin) ?? new Map();
    const state = STATE[name] ?? name;
    states.set(state, (states.get(state) ?? 0) + 1);
    offices.set(pin, states);
  }
  // A few PIN codes cross a border. The state with most post offices counts, and on a tie not Tamil Nadu:
  // the shop may not sell outside it.
  const shared = [...offices].filter(([, states]) => states.size > 1).map(([pin]) => pin);
  const pins = Object.fromEntries([...offices].map(([pin, states]) => [
    pin,
    [...states].sort(([a, x], [b, y]) => y - x || Number(a === 'Tamil Nadu') - Number(b === 'Tamil Nadu'))[0][0],
  ]));
  return { pins, shared };
}
