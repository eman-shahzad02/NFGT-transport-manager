/**
 * Nested-interactive-element audit.
 *
 * WHAT IT CHECKS
 * React Native Web renders a pressable as a real `<button>` element ONLY when
 * its accessibility role resolves to "button":
 *
 *   View -> createElement -> AccessibilityUtil.propsToAccessibilityComponent
 *       var roleProp = props.role || props.accessibilityRole;
 *       ... return roleComponents[role];      // roleComponents.button = 'button'
 *
 * If no role is set it returns undefined and the element falls back to a plain
 * `<div>` (node_modules/react-native-web/dist/exports/createElement/index.js,
 * line 22: `var Component = accessibilityComponent || component;`).
 *
 * So a `TouchableOpacity` WITHOUT `accessibilityRole="button"` is a `<div>` and
 * legally contains buttons. Counting every pressable as a button produces false
 * positives -- including on code that was deliberately written this way (see
 * the ReverseLoadCard comment in src/screens/transporter/transporterWidgets.tsx).
 *
 * This therefore flags only: a button-role element inside another button-role
 * element, which is invalid HTML and produces a React hydration warning.
 *
 * Plain Node, no dependencies:
 *   node Scripts/checkNestedButtons.mjs <file-or-dir...>
 */
import fs from 'node:fs';
import path from 'node:path';

/** Pressable primitives, used to decide what to descend into for reporting. */
const PRESSABLE = new Set([
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
  'TouchableNativeFeedback',
  'Pressable',
]);

/**
 * Components that render a button role *internally*, so a call site gives no
 * hint that they are buttons. MAINTENANCE: when you add a shared component
 * that hardcodes accessibilityRole="button", add its name here.
 */
const INTERNAL_BUTTON = new Set([
  // src/components/ui/*
  'ActivityRow', 'AppDrawer', 'AppHeader', 'BottomSheet', 'ChipGroup', 'Fab',
  'GridMenuTile', 'InputField', 'KpiStrip', 'LoadBoardCard', 'OutlineButton',
  'PrimaryButton', 'QuickActionTile', 'RoleCard', 'ScreenHeader', 'SearchBar',
  'SecondaryButton', 'SectionTitle', 'ShareButton', 'StarRating',
  // shared screen widgets that set the role internally
  'CustomerScreenHeader', 'LoadCard', 'OrderCard', 'ChipSelect',
  'DriverScreenHeader', 'TransporterScreenHeader', 'QuickActionButton',
  'RouteLoadCard', 'ReverseLoadCard', 'TransporterOrderCard',
]);

/**
 * Components that render through a React portal (RNW `Modal` calls
 * `createPortal` into a detached div appended to document.body), so their
 * children are NOT DOM descendants of anything wrapping them. Buttons inside
 * them are therefore legal regardless of what surrounds the component.
 * MAINTENANCE: add any component that renders a <Modal> internally.
 */
const PORTAL_BOUNDARY = new Set(['Modal', 'BottomSheet', 'ConfirmModal']);

/**
 * Does this opening tag set a button role?
 * Covers `="button"`, `='button'` and dynamic `{onPress ? 'button' : undefined}`.
 */
function hasButtonRole(tag) {
  return (
    /accessibilityRole\s*=\s*"button"/.test(tag) ||
    /accessibilityRole\s*=\s*'button'/.test(tag) ||
    /accessibilityRole\s*=\s*\{[^}]*'button'/.test(tag) ||
    /\brole\s*=\s*"button"/.test(tag) ||
    /\brole\s*=\s*'button'/.test(tag)
  );
}

/**
 * Blank out comments only, preserving string literals (so role attributes stay
 * readable) and preserving length/newlines so offsets still line up.
 */
function stripComments(src) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    if (src[i] === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') {
        out += ' ';
        i++;
      }
    } else if (src[i] === '/' && src[i + 1] === '*') {
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        out += src[i] === '\n' ? '\n' : ' ';
        i++;
      }
      out += '  ';
      i += 2;
    } else {
      out += src[i];
      i++;
    }
  }
  return out;
}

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
  const raw = fs.readFileSync(file, 'utf8');
  // stripStringsAndComments preserves length and newlines, so any offset into
  // `src` is the same offset into `raw` -- we scan with `src` (so text and
  // comments can't confuse tag detection) but read attributes from `noComments`
  // (comments still blanked, because a comment inside an opening tag may MENTION
  // accessibilityRole="button" without setting it; string literals preserved
  // because string-stripping would erase the role value itself).
  const noComments = stripComments(raw);
  const src = stripStringsAndComments(raw);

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

    // Renders a real <button> on web if it declares the role itself (this is
    // true for ANY element, including a <View>), or if it is a known
    // button-rendering component that hardcodes the role internally.
    const rawTag = noComments.slice(i, j + 1);
    const isPortal = PORTAL_BOUNDARY.has(name);
    const isButton =
      !isPortal && (INTERNAL_BUTTON.has(name) || hasButtonRole(rawTag));

    // Nearest enclosing <button> ancestor. Walking up the stack, a portal
    // boundary terminates the DOM subtree, so nothing above it counts.
    let ancestor = null;
    for (let k = stack.length - 1; k >= 0; k--) {
      if (stack[k].isPortal) break;
      if (stack[k].isButton) {
        ancestor = stack[k];
        break;
      }
    }

    if (isButton) {
      pressables++;
      if (ancestor) {
        nested.push(
          `${path.relative(process.cwd(), file)}:${line} <${name}> (button role) nested inside <${ancestor.name}> (line ${ancestor.line})`
        );
      }
      if (!selfClosing) stack.push({ name, line, isButton: true, isPortal });
    } else if (!selfClosing && !name.includes('.')) {
      stack.push({ name, line, isButton: false, isPortal });
    }

    i = j + 1;
  }
  return { nested, pressables };
}

/** Recursively collect JSX source files under a path (file or directory). */
function collect(target) {
  const stat = fs.statSync(target);
  if (stat.isFile()) return [target];
  const out = [];
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(target, entry.name);
    if (entry.isDirectory()) out.push(...collect(full));
    else if (/\.(tsx|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const targets = process.argv.slice(2);
if (targets.length === 0) {
  console.error('Usage: node Scripts/checkNestedButtons.mjs <file-or-dir...>');
  process.exit(2);
}

const files = targets.flatMap(collect).sort();
let totalPressables = 0;
let totalFiles = 0;
const allNested = [];

for (const file of files) {
  const { nested, pressables } = check(file);
  totalPressables += pressables;
  totalFiles++;
  allNested.push(...nested);
  // Only report per-file when something is wrong, or for a small file list.
  if (nested.length > 0 || files.length <= 20) {
    console.log(`${path.relative(process.cwd(), file)}: ${pressables} pressable(s), ${nested.length} nested`);
  }
}

console.log('');
console.log(`Scanned ${totalFiles} file(s); ${totalPressables} pressable(s) checked.`);
if (allNested.length > 0) {
  console.log(`FAIL - ${allNested.length} nested pressable(s):`);
  allNested.forEach((n) => console.log('  ' + n));
  process.exit(1);
}
console.log('PASS - no nested pressables found.');