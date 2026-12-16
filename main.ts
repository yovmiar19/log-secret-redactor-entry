// Log secret redactor: mask API keys, emails and card numbers, in that
// order, leaving every other byte untouched.
//
// The patterns name only ASCII characters, and every byte of a multi-byte
// UTF-8 character is >= 0x80, so no such byte can take part in a match or
// count as a word character for the card pattern's \b. Working on the raw
// bytes as a latin1 string is therefore byte-for-byte equivalent to
// decoding UTF-8 first, while skipping the decode/encode round trip and
// keeping the string one-byte for the regex engine.
// CommonJS require, not import: with no package.json beside it, an import
// makes Node reparse this file as an ES module, which costs start-up time
// on every run.
const { readdirSync, readFileSync, writeFileSync } = require('node:fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

let name = '';
for (const entry of readdirSync(inDir)) {
  if (entry.endsWith('.in')) {
    name = entry;
    break;
  }
}

// The email pattern /[\w.%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, applied by
// hand. The regex is the slow pass: its local part is tried at every word
// character and backtracks through each word looking for the '@'. But a
// match holds exactly one '@' (neither side's characters include it), so
// scanning '@' to '@' finds the same matches: for each '@', the local part
// is the longest run of local characters ending just before it, bounded
// below by the end of the previous match, and the domain is the longest
// run of domain characters after it, cut at the rightmost dot that has a
// domain character before it and at least two letters after it -- exactly
// where the greedy domain and its backtracking settle. The letters after
// that dot are taken greedily, so a@b.co1 ends before the 1. If either
// side fails, no match can use this '@', and the search moves past it.
const LOCAL = new Uint8Array(256);
const DOMAIN = new Uint8Array(256);
const LETTER = new Uint8Array(256);
for (let c = 48; c <= 57; c++) LOCAL[c] = DOMAIN[c] = 1; // 0-9
for (let c = 65; c <= 90; c++) LOCAL[c] = DOMAIN[c] = LETTER[c] = 1; // A-Z
for (let c = 97; c <= 122; c++) LOCAL[c] = DOMAIN[c] = LETTER[c] = 1; // a-z
for (const ch of '._%+-') LOCAL[ch.charCodeAt(0)] = 1;
LOCAL[95] = 1; // _
DOMAIN[46] = DOMAIN[45] = 1; // . -

function maskEmails(text) {
  const parts = [];
  let copied = 0; // text[..copied] is already in parts
  let from = 0; // search for '@' from here; also the previous match's end
  for (;;) {
    const at = text.indexOf('@', from);
    if (at === -1) break;
    let start = at;
    while (start > from && LOCAL[text.charCodeAt(start - 1)]) start--;
    // Domain run after the '@', remembering the rightmost usable dot.
    let dot = -1;
    let end = at + 1;
    while (end < text.length && DOMAIN[text.charCodeAt(end)]) {
      if (
        text.charCodeAt(end) === 46 && // .
        end > at + 1 &&
        LETTER[text.charCodeAt(end + 1)] &&
        LETTER[text.charCodeAt(end + 2)]
      ) {
        dot = end;
      }
      end++;
    }
    if (start === at || dot === -1) {
      from = at + 1;
      continue;
    }
    let matchEnd = dot + 1;
    while (LETTER[text.charCodeAt(matchEnd)]) matchEnd++;
    parts.push(text.slice(copied, start), '[EMAIL]');
    copied = matchEnd;
    from = matchEnd;
  }
  if (parts.length === 0) return text;
  parts.push(text.slice(copied));
  return parts.join('');
}

let text = readFileSync(inDir + '/' + name, 'latin1');
text = text.replace(/(?:sk|pk|mfk)_[-\w]{12,}/g, '[KEY]');
text = maskEmails(text);
text = text.replace(/\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g, '[CARD]');
writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', text, 'latin1');
