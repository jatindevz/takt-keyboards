// Keep versioned storage keys and browser failures out of the shopping rules.
const key = 'takt.bag.v2'
const previous = 'takt.k65.bag.v1'
export const browserStorage = {
  read() {
    try {
      return JSON.parse(localStorage.getItem(key) ?? localStorage.getItem(previous))
    } catch {
      return []
    }
  },
  write(items) {
    try {
      localStorage.setItem(key, JSON.stringify(items))
    } catch {
      // A blocked or full storage area still permits shopping in memory.
    }
  },
  subscribe(refresh) {
    window.addEventListener('storage', (e) => {
      if (e.key === key || e.key === null) refresh()
    })
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) refresh()
    })
  },
}

const motionKey = 'takt.motion.v1'
export const motionPreference = {
  read() {
    try {
      return localStorage.getItem(motionKey)
    } catch {
      return null
    }
  },
  write(value) {
    try {
      localStorage.setItem(motionKey, value)
    } catch {}
  },
  subscribe(onChange) {
    window.addEventListener('storage', (event) => {
      if (event.key === motionKey) onChange(event.newValue)
    })
  },
}
export function rememberBoard(id) {
  try {
    localStorage.setItem('takt.board', id)
  } catch {}
}
