// Hammerspoon 2 config, symlinked to ~/.config/Hammerspoon2/init.js by install.sh.
// API docs: hs.docs.show() or https://www.hammerspoon.org/2
// Shortcut reference: SHORTCUTS.md

// Window tiling needs Accessibility (macOS 27.3: Privacy & Security > System & App Protection Override).
if (!hs.permissions.checkAccessibility()) hs.permissions.requestAccessibility()

// --- Reload on change ---
// ~/.config/Hammerspoon2/init.js is a symlink: watch the repo directory, where edits land.
const configDir = hs.fs.pathToAbsolute(hs.appinfo.configPath).replace(/\/[^/]+$/, "")
const configWatcher = hs.fs.createPathWatcher(configDir)
  .setCallback(() => hs.reload())
  .start()

// --- Window tiling (port of the WindowHalfsAndThirds and WindowScreenLeftAndRight spoons) ---
hs.window.animationDuration = 0

// Unit rects {x, y, w, h} relative to the screen's usable frame.
const rects = {
  leftHalf: [0, 0, 0.5, 1],
  rightHalf: [0.5, 0, 0.5, 1],
  topHalf: [0, 0, 1, 0.5],
  bottomHalf: [0, 0.5, 1, 0.5],
  topLeft: [0, 0, 0.5, 0.5],
  topRight: [0.5, 0, 0.5, 0.5],
  bottomLeft: [0, 0.5, 0.5, 0.5],
  bottomRight: [0.5, 0.5, 0.5, 0.5],
  leftThird: [0, 0, 1 / 3, 1],
  middleThirdH: [1 / 3, 0, 1 / 3, 1],
  rightThird: [2 / 3, 0, 1 / 3, 1],
  topThird: [0, 0, 1, 1 / 3],
  middleThirdV: [0, 1 / 3, 1, 1 / 3],
  bottomThird: [0, 2 / 3, 1, 1 / 3],
  max: [0, 0, 1, 1],
}

// Third cycling, from the spoon: {current state: next state}, `default` when no match.
const thirdMoves = {
  left: { default: "leftThird", leftThird: "rightThird", middleThirdH: "leftThird", rightThird: "middleThirdH", rightHalf: "middleThirdH" },
  right: { default: "rightThird", leftThird: "middleThirdH", middleThirdH: "rightThird", rightThird: "leftThird", leftHalf: "middleThirdH" },
  up: { default: "topThird", topThird: "bottomThird", middleThirdV: "topThird", bottomThird: "middleThirdV", bottomHalf: "middleThirdV" },
  down: { default: "bottomThird", topThird: "middleThirdV", middleThirdV: "bottomThird", bottomThird: "topThird", topHalf: "middleThirdV" },
}

// Frame of each window before its last move, for undo and max toggle.
const previousFrames = {}

function setFrame(win, frame) {
  // A no-op move must not overwrite the saved frame, or undo / max toggle restore the same frame.
  if (win.frame.equals(frame)) return
  previousFrames[win.id] = win.frame
  win.moveAndResize(frame)
}

function moveTo(name) {
  const win = hs.window.focusedWindow()
  if (!win) return
  const s = win.screen.frame
  const [x, y, w, h] = rects[name]
  setFrame(win, new HSRect(s.x + x * s.w, s.y + y * s.h, w * s.w, h * s.h).floor())
}

// Name of the rect the window currently fills, matched to 2 decimals like the spoon.
function currentState(win) {
  const s = win.screen.frame
  const f = win.frame
  const key = (r) => r.map((v) => v.toFixed(2)).join(",")
  const current = key([(f.x - s.x) / s.w, (f.y - s.y) / s.h, f.w / s.w, f.h / s.h])
  return Object.keys(rects).find((name) => key(rects[name]) === current)
}

function moveThird(direction) {
  const win = hs.window.focusedWindow()
  if (!win) return
  const moves = thirdMoves[direction]
  moveTo(moves[currentState(win)] || moves.default)
}

function toggleMax() {
  const win = hs.window.focusedWindow()
  if (!win) return
  if (currentState(win) === "max" && previousFrames[win.id]) {
    undo()
  } else {
    moveTo("max")
  }
}

function undo() {
  const win = hs.window.focusedWindow()
  if (!win || !previousFrames[win.id]) return
  setFrame(win, previousFrames[win.id])
}

function center() {
  const win = hs.window.focusedWindow()
  if (!win) return
  previousFrames[win.id] = win.frame
  win.centerOnScreen()
}

function moveToScreen(direction) {
  const win = hs.window.focusedWindow()
  if (!win) return
  previousFrames[win.id] = win.frame
  win.moveToScreen(direction === "left" ? win.screen.previous() : win.screen.next())
}

const cmdCtrl = ["cmd", "ctrl"]
const ctrlAlt = ["ctrl", "alt"]
const cmdAlt = ["cmd", "alt"]
const hyper = ["cmd", "alt", "ctrl"]

hs.hotkey.bind(cmdCtrl, "left", () => moveTo("leftHalf"))
hs.hotkey.bind(cmdCtrl, "right", () => moveTo("rightHalf"))
hs.hotkey.bind(cmdCtrl, "up", () => moveTo("topHalf"))
hs.hotkey.bind(cmdCtrl, "down", () => moveTo("bottomHalf"))
hs.hotkey.bind(cmdCtrl, "1", () => moveTo("topLeft"))
hs.hotkey.bind(cmdCtrl, "2", () => moveTo("topRight"))
hs.hotkey.bind(cmdCtrl, "3", () => moveTo("bottomLeft"))
hs.hotkey.bind(cmdCtrl, "4", () => moveTo("bottomRight"))
hs.hotkey.bind(ctrlAlt, "left", () => moveThird("left"))
hs.hotkey.bind(ctrlAlt, "right", () => moveThird("right"))
hs.hotkey.bind(ctrlAlt, "up", () => moveThird("up"))
hs.hotkey.bind(ctrlAlt, "down", () => moveThird("down"))
hs.hotkey.bind(hyper, "up", () => moveTo("max"))
hs.hotkey.bind(hyper, "f", toggleMax)
hs.hotkey.bind(hyper, "left", () => moveToScreen("left"))
hs.hotkey.bind(hyper, "right", () => moveToScreen("right"))
hs.hotkey.bind(cmdAlt, "c", center)
hs.hotkey.bind(cmdAlt, "z", undo)

// --- Caffeine: menu bar toggle preventing display sleep ---
const caffeine = hs.menubar.create()

function setCaffeineTitle() {
  caffeine.title = hs.power.isSleepPrevented("display") ? "☕" : "💤"
}

caffeine.setClickCallback(() => {
  if (hs.power.isSleepPrevented("display")) {
    hs.power.allowSleep("display")
  } else {
    hs.power.preventSleep("display")
  }
  setCaffeineTitle()
})
setCaffeineTitle()

// --- Pomodoro: menu bar countdown (replaces the Cherry spoon) ---
const pomodoro = { item: hs.menubar.create(), timer: null, remaining: 0 }
const pomodoroMinutes = 25

function pomodoroRender() {
  const m = String(Math.floor(pomodoro.remaining / 60)).padStart(2, "0")
  const s = String(pomodoro.remaining % 60).padStart(2, "0")
  pomodoro.item.title = pomodoro.remaining > 0 ? `🍒 ${m}:${s}` : "🍒"
}

function pomodoroStop() {
  if (pomodoro.timer) pomodoro.timer.stop()
  pomodoro.timer = null
}

function pomodoroTick() {
  pomodoro.remaining -= 1
  if (pomodoro.remaining <= 0) {
    pomodoroStop()
    pomodoro.remaining = 0
    hs.notify.show("Pomodoro", "Time's up, take a break.")
  }
  pomodoroRender()
}

pomodoro.item.setMenu(() => [
  pomodoro.timer
    ? { title: "Pause", fn: () => { pomodoroStop(); pomodoroRender() } }
    : { title: pomodoro.remaining > 0 ? "Resume" : `Start ${pomodoroMinutes} min`, fn: () => {
        if (pomodoro.remaining <= 0) pomodoro.remaining = pomodoroMinutes * 60
        pomodoro.timer = hs.timer.doEvery(1, pomodoroTick)
        pomodoroRender()
      } },
  { title: "Reset", disabled: pomodoro.remaining <= 0, fn: () => { pomodoroStop(); pomodoro.remaining = 0; pomodoroRender() } },
])
pomodoroRender()

// --- Highlight mouse pointer for 3s ---
let mouseCircle = null
let mouseCircleTimer = null

hs.hotkey.bind(["cmd", "alt", "shift"], "d", () => {
  if (mouseCircle) mouseCircle.destroy()
  if (mouseCircleTimer) mouseCircleTimer.stop()
  const p = hs.mouse.absolutePosition()
  mouseCircle = hs.canvas.create({ x: p.x - 40, y: p.y - 40, w: 80, h: 80 })
    .appendElements([{ type: "circle", action: "stroke", center: { x: 40, y: 40 }, radius: 37, strokeColor: "#ff0000", strokeWidth: 5 }])
    .show()
  mouseCircleTimer = hs.timer.doAfter(3, () => {
    mouseCircle.destroy()
    mouseCircle = null
  })
})
