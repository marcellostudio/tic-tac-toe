# Tic-tac-toe

A tic-tac-toe widget built as a Framer code component, part of
[marcello.design](https://marcello.design).

One px lines, hollow circles, corners that curve exactly around the
O. The system opponent always takes an available win and always
blocks an immediate loss, but plays imperfectly everywhere else — so
a reasonable player wins more often than the system does, and a
sharp player wins convincingly. It also moves faster as the board
fills in and the outcome gets more obvious.

## Usage

Paste `TicTacToe.tsx` into a Framer code component. It's fully
responsive — resize the frame and everything scales, curves included.

## Props

- **Line color** — stroke color for the board, marks, and grid
- **System delay (ms)** — base pause before the system moves
- **System skill (0–1)** — chance it plays the optimal strategic
  move outside of forced wins/blocks; lower = easier to beat

---

Marcello Di Giovanni, product designer
