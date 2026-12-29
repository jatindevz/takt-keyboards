const key = (label, code, w = 1, shade = 'mod') => ({ label, code, w, shade })
const chars = (text) => Array.from(text, (c) => key(c, 'Key' + c, 1, 'alpha'))
const symbol = (text, code) => key(text, code, 1, 'alpha')
const arrow = (dir) => key(dir, 'Arrow' + dir, 1, 'dark')
const rows = [
  [
    key('Esc', 'Escape', 1, 'accent'),
    ...Array.from('1234567890', (c, i) => symbol('!@#$%^&*()'[i] + ' ' + c, 'Digit' + c)),
    symbol('_ -', 'Minus'),
    symbol('+ =', 'Equal'),
    key('Backspace', 'Backspace', 2),
  ],
  [
    key('Tab', 'Tab', 1.5),
    ...chars('QWERTYUIOP'),
    symbol('{ [', 'BracketLeft'),
    symbol('} ]', 'BracketRight'),
    key('|  \\', 'Backslash', 1.5, 'alpha'),
    key('Del', 'Delete'),
  ],
  [
    key('Caps', 'CapsLock', 1.75),
    ...chars('ASDFGHJKL'),
    symbol(': ;', 'Semicolon'),
    symbol('" \'', 'Quote'),
    key('Enter', 'Enter', 2.25, 'accent'),
    key('PgUp', 'PageUp'),
  ],
  [
    key('Shift', 'ShiftLeft', 2.25),
    ...chars('ZXCVBNM'),
    symbol('< ,', 'Comma'),
    symbol('> .', 'Period'),
    symbol('? /', 'Slash'),
    key('Shift', 'ShiftRight', 1.75),
    arrow('Up'),
    key('PgDn', 'PageDown'),
  ],
  [
    key('Ctrl', 'ControlLeft', 1.25),
    key('Logo', 'MetaLeft', 1.25, 'dark'),
    key('Alt', 'AltLeft', 1.25),
    key('Space', 'Space', 6.25, 'alpha'),
    key('Alt', 'AltRight'),
    key('Fn', 'Fn'),
    key('Ctrl', 'ControlRight'),
    arrow('Left'),
    arrow('Down'),
    arrow('Right'),
  ],
]

const functions = [
  key('Esc', 'Escape', 1, 'accent'),
  ...Array.from({ length: 12 }, (_, i) =>
    key('F' + (i + 1), 'F' + (i + 1), 1, i >= 4 && i < 8 ? 'alpha' : 'mod'),
  ),
  key('Prt', 'PrintScreen'),
  key('End', 'End'),
]
const extended = [
  functions,
  [key('~ ' + String.fromCharCode(96), 'Backquote'), ...rows[0].slice(1), key('Home', 'Home')],
  ...rows.slice(1),
]
// Positions use standard key units. Gaps separate clusters without adding keys.
const gap = (w) => ({ w })
const mini = [
  rows[0],
  rows[1].slice(0, -1),
  rows[2].slice(0, -1),
  [...rows[3].slice(0, -3), key('Shift', 'ShiftRight', 2.75)],
  [
    ...rows[4].slice(0, 4),
    key('Alt', 'AltRight', 1.25),
    key('Fn', 'Fn', 1.25),
    key('Menu', 'ContextMenu', 1.25),
    key('Ctrl', 'ControlRight', 1.25),
  ],
]
const numberLine = extended[1].slice(0, -1)
const fnRow = [
  functions[0],
  gap(1),
  ...functions.slice(1, 5),
  gap(0.5),
  ...functions.slice(5, 9),
  gap(0.5),
  ...functions.slice(9, 13),
]
const tkl = [
  [...fnRow, gap(0.5), key('Prt', 'PrintScreen'), key('Scr', 'ScrollLock'), key('Brk', 'Pause')],
  [...numberLine, gap(0.5), key('Ins', 'Insert'), key('Home', 'Home'), key('PgUp', 'PageUp')],
  [...mini[1], gap(0.5), key('Del', 'Delete'), key('End', 'End'), key('PgDn', 'PageDown')],
  mini[2],
  [...mini[3], gap(1.5), arrow('Up')],
  [...mini[4], gap(0.5), arrow('Left'), arrow('Down'), arrow('Right')],
]
const digits = (seq) => Array.from(seq, (c) => symbol(c, 'Numpad' + c))
const tall = (label, code, shade) => ({ ...key(label, code, 1, shade), h: 2 })
const pad = [
  [
    key('Num', 'NumLock'),
    key('/', 'NumpadDivide'),
    key('*', 'NumpadMultiply'),
    key('−', 'NumpadSubtract'),
  ],
  [...digits('789'), tall('+', 'NumpadAdd')],
  digits('456'),
  [...digits('123'), tall('↵', 'NumpadEnter', 'accent')],
  [key('0', 'Numpad0', 2, 'alpha'), symbol('.', 'NumpadDecimal')],
]
function extendPad(main, start) {
  return main.map((row, i) =>
    i ? [...row, gap(start - row.reduce((w, k) => w + k.w, 0)), ...pad[i - 1]] : row,
  )
}
const compactPad = extendPad(
  [
    [...fnRow, gap(0.5), key('Del', 'Delete'), key('End', 'End')],
    numberLine,
    mini[1],
    mini[2],
    rows[3].slice(0, -1),
    rows[4],
  ],
  16.25,
)
function layout(rows, width, dial = false) {
  const gap = rows.length === 6 ? 0.35 : 0,
    depth = rows.length + gap
  const keys = rows.flatMap((row, r) => {
    let x = -width / 2
    return row
      .map((k, j) => {
        const item = {
          ...k,
          row: r,
          col: j,
          x: x + k.w / 2,
          y: (depth - 1) / 2 - r - (r ? gap : 0) - ((k.h || 1) - 1) / 2,
        }
        x += k.w
        return item
      })
      .filter((k) => k.code)
  })
  return {
    keys,
    depth,
    width,
    grid: Math.ceil(Math.sqrt(keys.length)),
    dial: dial ? { x: (width - 1) / 2, y: (depth - 1) / 2 } : null,
    spacing: gap ? [3.35, 0.95, -1.1, -2.95] : [2.87, 0.81, -1.03, -2.54],
  }
}
export const layouts = {
  k65: layout(rows, 16, true),
  k75: layout(extended, 16, true),
  k60: layout(mini, 15),
  k80: layout(tkl, 18.5),
  k96: layout(compactPad, 20.25, true),
  k100: layout(extendPad(tkl, 19), 23),
}
