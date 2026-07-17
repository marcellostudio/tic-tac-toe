import { useEffect, useRef, useState } from "react"

// ---------------------------------------------------------------------------
// Tic-tac-toe
//
// A 1px-line game. Board drawn as one outer perimeter (true circle
// corners, concentric with the O in that cell) plus 4 internal grid
// lines, so every line is a clean 1px with no doubled seams. The win
// line flashes through a short color cycle, then settles back to a
// plain semi-transparent black. The system plays with an intentional
// mistake rate so it's beatable. Status text is always present under
// the board: instruction while you play, a quip while the system
// thinks, end-of-game copy with a tap-to-restart hint.
//
// Marcello Di Giovanni, product designer
// ---------------------------------------------------------------------------

const VIVID_COLORS = [
    "#E888D4",
    "#A481DE",
    "#8B86CC",
    "#D9BE8E",
    "#B8B0A2",
    "#B98FCB",
    "#8E9DCC",
    "#CC96AE",
]

const IDLE_LINE = "rgba(0,0,0,0.5)"

// Shown while it's the system's turn — playful, first-person, meant to
// feel like a real opponent who isn't going easy on you. One is picked
// at random each time the turn switches.
const AI_QUIPS = [
    "Thinking... slowly, on purpose",
    "I've done this before",
    "Every move, a small revelation",
    "Curiouser and curiouser",
    "Patience — genius takes a moment",
    "I already know how this ends",
    "Down the rabbit hole we go",
    "Let's see if you saw that coming",
]

const S = 44 // cell size, fixed
const BOARD_SIZE = S * 3 // 132
// Board bounds inset by 0.5 on every side so the 1px stroke's own half-
// pixel overflow stays inside the viewBox without needing to pad/rescale
// the viewBox itself — that rescaling (viewBox != container size) was
// what made every line look soft instead of a crisp 1px.
const BOARD_X0 = 0.5
const BOARD_Y0 = 0.5
const BOARD_X1 = BOARD_SIZE - 0.5
const BOARD_Y1 = BOARD_SIZE - 0.5
const R = S / 2 // outer-corner radius = exactly half the cell size, so
// the arc's center lands exactly on the cell's center — same point the
// O is drawn around. A true circle, perfectly concentric with any O in
// that cell (constant gap all the way around, matching the curve to
// the mark instead of just avoiding a collision with it).
const MARK_ARM = 9 // X reach from cell center (bounding box = 18x18)
const CIRCLE_R = 13 // 26px diameter
const X_STROKE_WIDTH = 1.15 // diagonal 1px lines anti-alias thinner than
// straight/curved ones of the same numeric width, so bumped slightly to
// read as equal weight to the O and the grid

const LINES = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
]

// Plain circular-arc rounded corner, radius r.
function roundedBoardPath(x0, y0, x1, y1, r) {
    return `M${x0 + r} ${y0} H${x1 - r} A${r} ${r} 0 0 1 ${x1} ${y0 + r} V${y1 - r} A${r} ${r} 0 0 1 ${x1 - r} ${y1} H${x0 + r} A${r} ${r} 0 0 1 ${x0} ${y1 - r} V${y0 + r} A${r} ${r} 0 0 1 ${x0 + r} ${y0} Z`
}

function cellCenter(i) {
    const row = Math.floor(i / 3)
    const col = i % 3
    return { cx: BOARD_X0 + col * S + S / 2, cy: BOARD_Y0 + row * S + S / 2 }
}

const CELLS = Array.from({ length: 9 }, (_, i) => cellCenter(i))

function checkWinner(cells) {
    for (const line of LINES) {
        const [a, b, c] = line
        if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) {
            return { winner: cells[a], line }
        }
    }
    return null
}

const isFull = (cells) => cells.every(Boolean)
const emptyIndices = (cells) =>
    cells.reduce((acc, c, i) => (c ? acc : [...acc, i]), [])

function minimax(cells, maximizing) {
    const win = checkWinner(cells)
    if (win) return win.winner === "O" ? 10 : -10
    if (isFull(cells)) return 0
    const empties = emptyIndices(cells)
    if (maximizing) {
        let best = -Infinity
        for (const i of empties) {
            const next = [...cells]
            next[i] = "O"
            best = Math.max(best, minimax(next, false))
        }
        return best
    } else {
        let best = Infinity
        for (const i of empties) {
            const next = [...cells]
            next[i] = "X"
            best = Math.min(best, minimax(next, true))
        }
        return best
    }
}

function bestMove(cells) {
    const empties = emptyIndices(cells)
    let bestScore = -Infinity
    let candidates = []
    for (const i of empties) {
        const next = [...cells]
        next[i] = "O"
        const score = minimax(next, false)
        if (score > bestScore) {
            bestScore = score
            candidates = [i]
        } else if (score === bestScore) {
            candidates.push(i)
        }
    }
    return candidates[Math.floor(Math.random() * candidates.length)]
}

// aiSkill = chance (0-1) the AI plays the perfect minimax move. The rest
// of the time it plays a random legal move, so it's beatable.
function aiMove(cells, aiSkill) {
    const empties = emptyIndices(cells)

    // Always take a win that's sitting right there.
    for (const i of empties) {
        const next = [...cells]
        next[i] = "O"
        if (checkWinner(next)) return i
    }
    // Always block an immediate loss.
    for (const i of empties) {
        const next = [...cells]
        next[i] = "X"
        if (checkWinner(next)) return i
    }
    // Otherwise, imperfect strategy is fair game.
    if (Math.random() < aiSkill) return bestMove(cells)
    return empties[Math.floor(Math.random() * empties.length)]
}

// Full delay early on, when the board is still open and there's
// something to weigh. As it fills in and the outcome narrows, the
// wait shrinks — down to a quarter of the base delay with one cell
// left, since there's nothing left to consider at that point.
function moveDelay(baseDelay, emptyCount) {
    const factor = Math.max(0.25, emptyCount / 8)
    return Math.round(baseDelay * factor)
}

export default function TicTacToePreview({
    stroke = "#000000",
    aiDelay = 2200,
    aiSkill = 0.2,
}) {
    const [cells, setCells] = useState(Array(9).fill(null))
    const [turn, setTurn] = useState("human")
    const [result, setResult] = useState(null)
    const [hoverIdx, setHoverIdx] = useState(null)
    const [lineColor, setLineColor] = useState(IDLE_LINE)
    const [aiQuip, setAiQuip] = useState(AI_QUIPS[0])

    const cycleRef = useRef({ interval: 0, timeout: 0 })
    const aiRef = useRef(0)

    useEffect(
        () => () => {
            clearInterval(cycleRef.current.interval)
            clearTimeout(cycleRef.current.timeout)
            clearTimeout(aiRef.current)
        },
        []
    )

    const startColorCycle = () => {
        clearInterval(cycleRef.current.interval)
        clearTimeout(cycleRef.current.timeout)
        let i = 0
        cycleRef.current.interval = window.setInterval(() => {
            setLineColor(VIVID_COLORS[i % VIVID_COLORS.length])
            i++
        }, 90)
        cycleRef.current.timeout = window.setTimeout(() => {
            clearInterval(cycleRef.current.interval)
            setLineColor(IDLE_LINE)
        }, 4000)
    }

    const resetBoard = () => {
        clearInterval(cycleRef.current.interval)
        clearTimeout(cycleRef.current.timeout)
        clearTimeout(aiRef.current)
        setCells(Array(9).fill(null))
        setResult(null)
        setLineColor(IDLE_LINE)
        setTurn("human")
        setHoverIdx(null)
    }

    const handleCellClick = (i) => {
        if (result) {
            resetBoard()
            return
        }
        if (turn !== "human" || cells[i]) return

        const next = [...cells]
        next[i] = "X"
        setCells(next)
        setHoverIdx(null)

        const win = checkWinner(next)
        if (win) {
            setResult(win)
            startColorCycle()
            return
        }
        if (isFull(next)) {
            setResult("draw")
            return
        }

        setAiQuip(AI_QUIPS[Math.floor(Math.random() * AI_QUIPS.length)])
        setTurn("ai")
        aiRef.current = window.setTimeout(() => {
            const move = aiMove(next, aiSkill)
            const next2 = [...next]
            next2[move] = "O"
            setCells(next2)

            const win2 = checkWinner(next2)
            if (win2) {
                setResult(win2)
                startColorCycle()
            } else if (isFull(next2)) {
                setResult("draw")
            } else {
                setTurn("human")
            }
        }, moveDelay(aiDelay, emptyIndices(next).length))
    }

    const canHover = (i) =>
        !result && turn === "human" && !cells[i] && hoverIdx === i

    const winnerLine =
        result && result !== "draw"
            ? {
                  x1: CELLS[result.line[0]].cx,
                  y1: CELLS[result.line[0]].cy,
                  x2: CELLS[result.line[2]].cx,
                  y2: CELLS[result.line[2]].cy,
              }
            : null

    const statusText = result
        ? result === "draw"
            ? "Draw — Tap to play again"
            : result.winner === "X"
              ? "You won — Tap to play again"
              : "I won — Tap to play again"
        : turn === "human"
          ? "Get three in a row to win"
          : aiQuip

    return (
        <div
            style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                background: "transparent",
            }}
        >
            <div style={{ width: BOARD_SIZE, height: BOARD_SIZE }}>
                <svg
                    viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`}
                    width="100%"
                    height="100%"
                    style={{ display: "block", overflow: "visible" }}
                    role="img"
                    aria-label="Tic-tac-toe"
                >
                    {/* outer perimeter, drawn once */}
                    <path
                        d={roundedBoardPath(
                            BOARD_X0,
                            BOARD_Y0,
                            BOARD_X1,
                            BOARD_Y1,
                            R
                        )}
                        stroke={stroke}
                        strokeWidth={1}
                        fill="none"
                        pointerEvents="none"
                    />
                    {/* internal grid, drawn once each so no seam doubles up */}
                    <line
                        x1={S}
                        y1={BOARD_Y0}
                        x2={S}
                        y2={BOARD_Y1}
                        stroke={stroke}
                        strokeWidth={1}
                    />
                    <line
                        x1={2 * S}
                        y1={BOARD_Y0}
                        x2={2 * S}
                        y2={BOARD_Y1}
                        stroke={stroke}
                        strokeWidth={1}
                    />
                    <line
                        x1={BOARD_X0}
                        y1={S}
                        x2={BOARD_X1}
                        y2={S}
                        stroke={stroke}
                        strokeWidth={1}
                    />
                    <line
                        x1={BOARD_X0}
                        y1={2 * S}
                        x2={BOARD_X1}
                        y2={2 * S}
                        stroke={stroke}
                        strokeWidth={1}
                    />

                    {/* invisible hit areas, one per cell */}
                    {CELLS.map((c, i) => (
                        <rect
                            key={i}
                            x={c.cx - S / 2}
                            y={c.cy - S / 2}
                            width={S}
                            height={S}
                            fill="transparent"
                            onClick={() => handleCellClick(i)}
                            onMouseEnter={() => setHoverIdx(i)}
                            onMouseLeave={() =>
                                setHoverIdx((h) => (h === i ? null : h))
                            }
                            style={{ cursor: "pointer" }}
                        />
                    ))}

                    {CELLS.map((c, i) => {
                        const v = cells[i]
                        if (v === "O") {
                            return (
                                <circle
                                    key={`m${i}`}
                                    cx={c.cx}
                                    cy={c.cy}
                                    r={CIRCLE_R}
                                    fill="none"
                                    stroke={stroke}
                                    strokeWidth={1}
                                    pointerEvents="none"
                                />
                            )
                        }
                        if (v === "X") {
                            return (
                                <path
                                    key={`m${i}`}
                                    d={`M${c.cx - MARK_ARM} ${c.cy - MARK_ARM}L${c.cx + MARK_ARM} ${c.cy + MARK_ARM}M${c.cx + MARK_ARM} ${c.cy - MARK_ARM}L${c.cx - MARK_ARM} ${c.cy + MARK_ARM}`}
                                    stroke={stroke}
                                    strokeWidth={X_STROKE_WIDTH}
                                    pointerEvents="none"
                                />
                            )
                        }
                        if (canHover(i)) {
                            return (
                                <path
                                    key={`h${i}`}
                                    d={`M${c.cx - MARK_ARM} ${c.cy - MARK_ARM}L${c.cx + MARK_ARM} ${c.cy + MARK_ARM}M${c.cx + MARK_ARM} ${c.cy - MARK_ARM}L${c.cx - MARK_ARM} ${c.cy + MARK_ARM}`}
                                    stroke={stroke}
                                    strokeOpacity={0.1}
                                    strokeWidth={X_STROKE_WIDTH}
                                    pointerEvents="none"
                                />
                            )
                        }
                        return null
                    })}

                    {winnerLine && (
                        <path
                            d={`M${winnerLine.x1} ${winnerLine.y1}L${winnerLine.x2} ${winnerLine.y2}`}
                            stroke={lineColor}
                            strokeWidth={1}
                            strokeLinecap="round"
                            pointerEvents="none"
                        />
                    )}
                </svg>
            </div>

            <style>{`
                @keyframes tttThinkingPulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.35; }
                }
            `}</style>
            <div
                key={statusText}
                style={{
                    marginTop: 10,
                    minHeight: 26,
                    fontFamily: "Inter, sans-serif",
                    fontSize: 10,
                    fontWeight: 400,
                    letterSpacing: "-0.02em",
                    lineHeight: 1.2,
                    color: "#000",
                    textAlign: "center",
                    whiteSpace: "normal",
                    maxWidth: 170,
                    pointerEvents: "none",
                    animation:
                        !result && turn === "ai"
                            ? "tttThinkingPulse 1.4s ease-in-out infinite"
                            : "none",
                }}
            >
                {statusText}
            </div>
        </div>
    )
}
