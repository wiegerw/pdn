#!/usr/bin/env node

// Copyright: Wieger Wesselink 2011-2024, <wieger at 10x10 dot org>
// Distributed under the Boost Software License, Version 1.0.
// (See accompanying file LICENSE_1_0.txt or http://www.boost.org/LICENSE_1_0.txt)
//
// Portable Draughts Notation (PDN) Reading Grammar — plain JavaScript.
//
// This is a hand-written recursive-descent parser that implements the same
// grammar as ../grammars/pdn_reading_javascript.pegjs (see that file for the
// declarative version and for notes on the DRAW2-vs-normal-move ambiguity
// that a scannerless PEG grammar has to guard against). It has no runtime
// dependency beyond Node itself, the same "always available" trade-off TPG
// makes for the Python side: pip/npm-less, so it never needs to be skipped.
//
// Usage: node pdn_reading_javascript.js <file.pdn>
// Exit code 0 = parsed successfully, 1 = syntax error.

'use strict';

const fs = require('fs');

class SyntaxError_ extends Error {}

class Parser {
  constructor(text) {
    this.text = text;
    this.pos = 0;
  }

  atEnd() {
    return this.pos >= this.text.length;
  }

  skipWs() {
    const re = /(?:[ \t\n\r]+|%[^\n\r]*)*/y;
    re.lastIndex = this.pos;
    re.exec(this.text);
    this.pos = re.lastIndex;
  }

  // Match a literal string at the current position; on success, advance and
  // skip trailing whitespace/comments.
  literal(s) {
    if (!this.text.startsWith(s, this.pos)) return null;
    this.pos += s.length;
    this.skipWs();
    return s;
  }

  // Match a regex anchored at the current position; on success, advance and
  // skip trailing whitespace/comments.
  regex(re) {
    const sticky = new RegExp(re.source, re.flags.includes('y') ? re.flags : re.flags + 'y');
    sticky.lastIndex = this.pos;
    const m = sticky.exec(this.text);
    if (m === null) return null;
    this.pos = sticky.lastIndex;
    this.skipWs();
    return m[0];
  }

  // Try each alternative in order, backtracking on failure (ordered choice).
  choice(...fns) {
    const start = this.pos;
    for (const fn of fns) {
      this.pos = start;
      const r = fn.call(this);
      if (r !== null) return r;
    }
    this.pos = start;
    return null;
  }

  // One-or-more, backtracking to before the failed attempt.
  oneOrMore(fn) {
    const first = fn.call(this);
    if (first === null) return null;
    const results = [first];
    while (true) {
      const start = this.pos;
      const r = fn.call(this);
      if (r === null) {
        this.pos = start;
        break;
      }
      results.push(r);
    }
    return results;
  }

  // ---------------------------------------------------------------------
  // "1-1" is ambiguous with a normal move from square 1 to square 1 (which
  // is otherwise unreachable syntax). Draw2Literal always wins, matching
  // every other implementation's maximal-munch tokenizer.
  // ---------------------------------------------------------------------

  draw2Literal() {
    if (!this.text.startsWith('1-1', this.pos)) return null;
    const next = this.text[this.pos + 3];
    if (next !== undefined && /[0-9]/.test(next)) return null;
    return '1-1';
  }

  // ---------------------------------------------------------------------
  // Tokens
  // ---------------------------------------------------------------------

  WIN1() { return this.literal('1-0'); }
  DRAW1() { return this.literal('1/2-1/2'); }
  LOSS1() { return this.literal('0-1'); }
  WIN2() { return this.literal('2-0'); }
  DRAW2() {
    const start = this.pos;
    const m = this.draw2Literal();
    if (m === null) return null;
    this.pos += m.length;
    this.skipWs();
    return m;
  }
  LOSS2() { return this.literal('0-2'); }
  DOUBLEFORFEIT() { return this.literal('0-0'); }

  ELLIPSES() { return this.literal('...'); }
  MOVENUMBER() { return this.regex(/[0-9]+\.(\.\.)?/); }
  MOVESTRENGTH() { return this.regex(/\([!?]+\)|[!?]+/); }
  NAG() { return this.regex(/\$[0-9]+/); }

  ALPHAMOVE() { return this.regex(/[a-h][1-8][a-h][1-8]/); }
  ALPHASQUARE() { return this.regex(/[a-h][1-8]/); }
  NUMSQUARE() { return this.regex(/[1-9][0-9]?|0[1-9]/); }

  MOVESEPARATOR() { return this.literal('-'); }
  CAPTURESEPARATOR() { return this.regex(/[x:]/); }

  LPAREN() { return this.literal('('); }
  RPAREN() { return this.literal(')'); }
  LBRACKET() { return this.literal('['); }
  RBRACKET() { return this.literal(']'); }
  ASTERISK() { return this.literal('*'); }

  SETUP() { return this.regex(/\/[^/]*\//); }
  STRING() { return this.regex(/"(\\.|[^"])*"/); }
  COMMENT() { return this.regex(/\{[^}]*\}/); }
  IDENTIFIER() { return this.regex(/[A-Z][a-zA-Z0-9_]*/); }

  // ---------------------------------------------------------------------
  // Productions
  // ---------------------------------------------------------------------

  pdnFile() {
    if (this.game() === null) return null;
    while (true) {
      const start = this.pos;
      if (this.gameSeparator() === null) { this.pos = start; break; }
      if (this.game() === null) { this.pos = start; break; }
    }
    const start = this.pos;
    if (this.gameSeparator() === null) this.pos = start;
    return true;
  }

  gameSeparator() {
    return this.choice(this.ASTERISK, this.result);
  }

  game() {
    return this.choice(
      function () {
        if (this.gameHeader() === null) return null;
        const start = this.pos;
        if (this.gameBody() === null) this.pos = start;
        return true;
      },
      this.gameBody,
    );
  }

  gameHeader() {
    return this.oneOrMore(this.pdnTag);
  }

  gameBody() {
    return this.oneOrMore(function () {
      return this.choice(this.gameMove, this.variation, this.COMMENT, this.SETUP, this.NAG);
    });
  }

  pdnTag() {
    const start = this.pos;
    if (this.LBRACKET() === null) return null;
    if (this.IDENTIFIER() === null) { this.pos = start; return null; }
    if (this.STRING() === null) { this.pos = start; return null; }
    if (this.RBRACKET() === null) { this.pos = start; return null; }
    return true;
  }

  gameMove() {
    const start = this.pos;
    const mnStart = this.pos;
    if (this.MOVENUMBER() === null) this.pos = mnStart;
    if (this.move() === null) { this.pos = start; return null; }
    const msStart = this.pos;
    if (this.MOVESTRENGTH() === null) this.pos = msStart;
    return true;
  }

  variation() {
    const start = this.pos;
    if (this.LPAREN() === null) return null;
    if (this.gameBody() === null) { this.pos = start; return null; }
    if (this.RPAREN() === null) { this.pos = start; return null; }
    return true;
  }

  move() {
    return this.choice(
      function () {
        const start = this.pos;
        if (this.draw2Literal() !== null) { this.pos = start; return null; }
        return this.normalMove();
      },
      this.captureMove,
      this.ALPHAMOVE,
      this.ELLIPSES,
    );
  }

  normalMove() {
    const start = this.pos;
    if (this.square() === null) return null;
    if (this.MOVESEPARATOR() === null) { this.pos = start; return null; }
    if (this.square() === null) { this.pos = start; return null; }
    return true;
  }

  captureMove() {
    const start = this.pos;
    if (this.square() === null) return null;
    const rest = this.oneOrMore(function () {
      const s2 = this.pos;
      if (this.CAPTURESEPARATOR() === null) return null;
      if (this.square() === null) { this.pos = s2; return null; }
      return true;
    });
    if (rest === null) { this.pos = start; return null; }
    return true;
  }

  square() {
    return this.choice(this.ALPHASQUARE, this.NUMSQUARE);
  }

  result() {
    return this.choice(this.result1, this.result2);
  }

  result1() {
    return this.choice(this.WIN1, this.DRAW1, this.LOSS1);
  }

  result2() {
    return this.choice(this.WIN2, this.DRAW2, this.LOSS2, this.DOUBLEFORFEIT);
  }
}

function parse(text) {
  const parser = new Parser(text);
  parser.skipWs();
  if (parser.pdnFile() === null) {
    throw new SyntaxError_(`syntax error at offset ${parser.pos}`);
  }
  if (!parser.atEnd()) {
    throw new SyntaxError_(`unexpected input at offset ${parser.pos}`);
  }
}

function main() {
  const path = process.argv[2];
  if (!path) {
    process.stderr.write('usage: node pdn_reading_javascript.js <file.pdn>\n');
    process.exit(2);
  }
  const text = fs.readFileSync(path, 'utf8');
  try {
    parse(text);
    process.exit(0);
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { parse };
