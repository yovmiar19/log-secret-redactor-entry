# Fastest Log Secret Redactor: Mask PII & Keys

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/yovmiar19/log-secret-redactor-entry/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/yovmiar19/log-secret-redactor-entry/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

`main.ts` (Node.js 22, standard library only) reads the one log in
`/input/<id>.in` (or `$MAKEFUN_INPUT_DIR`) and writes the sanitized log to
`/output/<id>.out` (or `$MAKEFUN_OUTPUT_DIR`), replacing, in order, API
keys with `[KEY]`, email addresses with `[EMAIL]`, and 16-digit card
sequences with `[CARD]`, leaving every other byte untouched.

## Why it is fast

- **Bytes, not decoded text.** Every character the three patterns name is
  ASCII, and every byte of a multi-byte UTF-8 character is `>= 0x80`, so no
  such byte can join a match or count as a word character for the card
  pattern's `\b`. Reading and writing as latin1 is therefore byte-for-byte
  equivalent to a UTF-8 round trip, skips decode/encode, and keeps the
  string one-byte for the regex engine.
- **The email pass is scanned by hand.** The email regex is the expensive
  pass: its local part is tried at every word character and backtracks
  through each word hunting for `@`. A match holds exactly one `@`, so the
  entry scans `@` to `@` with `indexOf`, takes the longest local run
  before it (bounded by the previous match's end) and cuts the domain run
  after it at the rightmost dot with a domain character before it and at
  least two letters after it — exactly where the greedy regex settles.
  Keys and cards stay as regex `replace` passes, which are already fast.
- **CommonJS `require`.** With no `package.json` beside it, an `import`
  makes Node reparse `main.ts` as an ES module on every run.

Local check (Node 22.23.5, practice log, whole-process CPU, median of 15):
about 189 ms against about 269 ms for the plain three-`replace` UTF-8
reference, with a do-nothing program at about 148 ms — roughly 41 ms net
against 121 ms net. All four public examples pass byte for byte, and the
entry was fuzz-checked against the brief's three regexes on 40,000 random
tricky inputs with no mismatch.
