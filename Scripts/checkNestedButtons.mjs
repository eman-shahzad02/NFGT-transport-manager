/**
 * Nested-interactive-element audit.
 *
 * React Native Web renders `TouchableOpacity` / `Pressable` as a real
 * `<button>`, so nesting one inside another produces invalid HTML and a
 * hydration warning. This walks the JSX of the files named on the command line
 * and reports every pressable that sits inside another pressable.
 *
 * Plain Node (no dependencies):  node scripts/checkNestedButtons.mjs <file...>
 */
import fs from 'node:fs';
import path from 'node:path';

const PRESSABLE = new Set([
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
  'TouchableNativeFeedback',
  'Pressable',
  'ShareButton',
]);

/** Blank out string/comment bodies so bracket + tag scanning can't trip on text. */
function stripStringsAndComments(src) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const next = src[i + 1];
    if (c === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') {
        out += ' ';
        i++;
      }
    } else if (c === '/' && next === '*') {
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        out += src[i] === '\n' ? '\n' : ' ';
        i++;
      }
      out += '  ';
      i += 2;
    } else if (c === '"' || c === "'" || c === '`') {
      const quote = c;
      out += ' ';
      i++;
      while (i < src.length && src[i] !== quote) {
        if (src[i] === '\\') {
          out += '  ';
          i += 2;
          continue;
        }
        out += src[i] === '\n' ? '\n' : ' ';
        i++;
      }
      out += ' ';
      i++;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

function check(file) {
  const src = stripStringsAndComments(fs.readFileSync(file, 'utf8'));

  const stack = [];
  const nested = [];
  let pressables = 0;
  let i = 0;

  /** Pop back to the matching open element (fragments use a sentinel name). */
  const popTo = (name) => {
    for (let k = stack.length - 1; k >= 0; k--) {
      if (stack[k].name === name) {
        stack.length = k;
        return true;
      }
    }
    return false;
  };

  while (i < src.length) {
    if (src[i] !== '<') {
      i++;
      continue;
    }

    // Closing tag: </Name> or fragment </>.
    if (src[i + 1] === '/') {
      const close = /^<\/\s*([A-Za-z][A-Za-z0-9_.]*)?\s*>/.exec(src.slice(i, i + 80));
      if (!close) {
        i++;
        continue;
      }
      popTo(close[1] ?? '');
      i += close[0].length;
      continue;
    }

    const nameMatch = /^<([A-Za-z][A-Za-z0-9_.]*)/.exec(src.slice(i, i + 80));
    if (!nameMatch) {
      i++;
      continue;
    }
    const name = nameMatch[1];

    // End of this single tag, tracking braces/quotes so that '>' inside an
    // expression (arrow fn, comparison) does not close the tag early.
    let j = i + 1;
    let depth = 0;
    let quote = '';
    for (; j < src.length; j++) {
      const ch = src[j];
      if (quote) {
        if (ch === quote) quote = '';
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch;
        continue;
      }
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      else if (ch === '>' && depth === 0) break;
    }
    const tag = src.slice(i, j + 1);
    const selfClosing = tag.endsWith('/>');
    const line = src.slice(0, i).split('\n').length;

    // Nearest enclosing *interactive* ancestor (fragments/`View`s are skipped).
    const pressableAncestor = [...stack].reverse().find((e) => PRESSABLE.has(e.name));

    if (PRESSABLE.has(name)) {
      pressables++;
      if (pressableAncestor) {
        nested.push(
          `${path.basename(file)}:${line} <${name}> nested inside <${pressableAncestor.name}> (line ${pressableAncestor.line})`
        );
      }
      if (!selfClosing) stack.push({ name, line });
    } else if (!selfClosing && !name.includes('.')) {
      stack.push({ name, line });
    }

    i = j + 1;
  }
  return { nested, pressables };
}

const files = process.argv.slice(2);
let totalPressables = 0;
const allNested = [];

for (const file of files) {
  const { nested, pressables } = check(file);
  totalPressables += pressables;
  allNested.push(...nested);
  console.log(`${path.basename(file)}: ${pressables} pressable(s), ${nested.length} nested`);
}

console.log('');
console.log(`Total pressables checked: ${totalPressables}`);
if (allNested.length > 0) {
  console.log(`FAIL - ${allNested.length} nested pressable(s):`);
  allNested.forEach((n) => console.log('  ' + n));
  process.exit(1);
}
console.log('PASS - no nested pressables found.');