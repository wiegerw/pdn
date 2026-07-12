// Copyright: Wieger Wesselink 2026, <wieger at 10x10 dot org>
//
// Distributed under the Boost Software License, Version 1.0.
// http://www.boost.org/LICENSE_1_0.txt
//
// Portable Draughts Notation (PDN) Writing Grammar — Peggy / PEG.js
//
// More restrictive than the reading grammar:
//   - Game separator is '*' only (no result tokens).
//   - Capture separator is 'x' only (not ':').
//   - Square numbers have no zero prefix (1-50, not 01-09).
//   - No ELLIPSES, no DOUBLEFORFEIT, no international results.
// Because no result tokens are produced here, the reading grammar's
// DRAW2-vs-normal-move guard does not apply.

PdnFile
  = _ Game (ASTERISK Game)* ASTERISK?

Game
  = GameHeader GameBody?
  / GameBody

GameHeader
  = PdnTag+

GameBody
  = (GameMove / Variation / COMMENT / SETUP / NAG)+

PdnTag
  = LBRACKET IDENTIFIER STRING RBRACKET

GameMove
  = MOVENUMBER? Move MOVESTRENGTH?

Variation
  = LPAREN GameBody RPAREN

Move
  = NormalMove
  / CaptureMove
  / ALPHAMOVE

NormalMove
  = Square MOVESEPARATOR Square

CaptureMove
  = Square (CAPTURESEPARATOR Square)+

Square
  = ALPHASQUARE
  / NUMSQUARE

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

MOVENUMBER      = DIGIT+ "." ".."? _

MOVESTRENGTH    = "(" [!?]+ ")" _
                / [!?]+ _
NAG             = "$" DIGIT+ _

ALPHAMOVE       = [a-h][1-8][a-h][1-8] _
ALPHASQUARE     = [a-h][1-8] _
NUMSQUARE       = [1-9][0-9]? _

MOVESEPARATOR   = "-" _
CAPTURESEPARATOR = "x" _

LPAREN          = "(" _
RPAREN          = ")" _
LBRACKET        = "[" _
RBRACKET        = "]" _
ASTERISK        = "*" _

SETUP           = "/" [^/]* "/" _
STRING          = "\"" ("\\" . / [^"])* "\"" _
COMMENT         = "{" [^}]* "}" _
IDENTIFIER      = [A-Z][a-zA-Z0-9_]* _

DIGIT           = [0-9]

_ "whitespace"
  = ([ \t\n\r] / "%" [^\n\r]*)*
