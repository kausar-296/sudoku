const boardElement = document.getElementById("sudokuBoard");
const levelButtons = document.querySelectorAll(".level-button");
const numberButtons = document.querySelectorAll("[data-number]");
const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const newGameButton = document.getElementById("newGame");
const hintButton = document.getElementById("hintButton");
const checkButton = document.getElementById("checkButton");
const solveButton = document.getElementById("solveButton");
const notesToggle = document.getElementById("notesToggle");
const tiltRange = document.getElementById("tiltRange");
const rotateRange = document.getElementById("rotateRange");
const depthRange = document.getElementById("depthRange");
const resetViewButton = document.getElementById("resetView");
const statusElement = document.getElementById("status");
const timerElement = document.getElementById("timer");
const mistakesElement = document.getElementById("mistakes");
const clueCountElement = document.getElementById("clueCount");

const BLANK = 0;
const levels = {
  basic: 40,
  intermediate: 32,
  hard: 26
};

let selectedCell = null;
let currentLevel = "basic";
let solution = [];
let puzzle = [];
let playerBoard = [];
let fixedCells = new Set();
let notes = new Map();
let mistakes = 0;
let seconds = 0;
let timerId = null;
let isDraggingBoard = false;
let dragStart = { x: 0, y: 0, tilt: 16, rotate: -8 };

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pattern(row, col) {
  return (row * 3 + Math.floor(row / 3) + col) % 9;
}

function generateSolvedBoard() {
  const rows = shuffle([0, 1, 2]).flatMap(group => shuffle([0, 1, 2]).map(row => group * 3 + row));
  const cols = shuffle([0, 1, 2]).flatMap(group => shuffle([0, 1, 2]).map(col => group * 3 + col));
  const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);

  return rows.map(row => cols.map(col => nums[pattern(row, col)]));
}

function makePuzzle(solved, clues) {
  const nextPuzzle = solved.map(row => [...row]);
  const cells = shuffle(Array.from({ length: 81 }, (_, index) => index));
  const removeCount = 81 - clues;

  for (let i = 0; i < removeCount; i++) {
    const row = Math.floor(cells[i] / 9);
    const col = cells[i] % 9;
    nextPuzzle[row][col] = BLANK;
  }

  return nextPuzzle;
}

function startTimer() {
  clearInterval(timerId);
  seconds = 0;
  updateTimer();
  timerId = setInterval(() => {
    seconds += 1;
    updateTimer();
  }, 1000);
}

function updateTimer() {
  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  timerElement.textContent = `${mins}:${secs}`;
}

function cellKey(row, col) {
  return `${row}-${col}`;
}

function newGame(level = currentLevel) {
  currentLevel = level;
  solution = generateSolvedBoard();
  puzzle = makePuzzle(solution, levels[level]);
  playerBoard = puzzle.map(row => [...row]);
  fixedCells = new Set();
  notes = new Map();
  mistakes = 0;
  selectedCell = null;

  puzzle.forEach((row, rowIndex) => {
    row.forEach((value, colIndex) => {
      if (value !== BLANK) fixedCells.add(cellKey(rowIndex, colIndex));
    });
  });

  mistakesElement.textContent = mistakes;
  clueCountElement.textContent = levels[level];
  statusElement.textContent = "Choose a cell and start solving.";
  levelButtons.forEach(button => button.classList.toggle("active", button.dataset.level === level));
  startTimer();
  renderBoard();
}

function renderBoard() {
  boardElement.innerHTML = "";

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      const cell = document.createElement("button");
      const key = cellKey(row, col);
      const value = playerBoard[row][col];
      const sameBlock = (Math.floor(row / 3) + Math.floor(col / 3)) % 2 === 0;

      cell.className = "cell";
      cell.type = "button";
      cell.dataset.row = row;
      cell.dataset.col = col;
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", `Row ${row + 1}, column ${col + 1}`);

      if (sameBlock) cell.classList.add("block-shade");
      if (fixedCells.has(key)) cell.classList.add("given");

      if (value !== BLANK) {
        cell.textContent = value;
      } else if (notes.has(key)) {
        cell.appendChild(renderNotes(notes.get(key)));
      }

      cell.addEventListener("click", () => selectCell(row, col));
      boardElement.appendChild(cell);
    }
  }

  paintSelection();
}

function renderNotes(values) {
  const wrapper = document.createElement("div");
  wrapper.className = "notes";

  for (let number = 1; number <= 9; number++) {
    const note = document.createElement("span");
    note.textContent = values.has(number) ? number : "";
    wrapper.appendChild(note);
  }

  return wrapper;
}

function selectCell(row, col) {
  selectedCell = { row, col };
  paintSelection();
}

function paintSelection() {
  const cells = boardElement.querySelectorAll(".cell");

  cells.forEach(cell => {
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    const isSelected = selectedCell && selectedCell.row === row && selectedCell.col === col;
    const isRelated = selectedCell && !isSelected && (
      selectedCell.row === row ||
      selectedCell.col === col ||
      sameBox(selectedCell.row, selectedCell.col, row, col)
    );

    cell.classList.toggle("selected", isSelected);
    cell.classList.toggle("related", isRelated);
    cell.classList.toggle("invalid", playerBoard[row][col] !== BLANK && playerBoard[row][col] !== solution[row][col]);
  });
}

function sameBox(rowA, colA, rowB, colB) {
  return Math.floor(rowA / 3) === Math.floor(rowB / 3) && Math.floor(colA / 3) === Math.floor(colB / 3);
}

function enterNumber(number) {
  if (!selectedCell) {
    statusElement.textContent = "Select a cell first.";
    return;
  }

  const { row, col } = selectedCell;
  const key = cellKey(row, col);

  if (fixedCells.has(key)) {
    statusElement.textContent = "That clue is locked.";
    return;
  }

  if (number === BLANK) {
    playerBoard[row][col] = BLANK;
    notes.delete(key);
    renderBoard();
    return;
  }

  if (notesToggle.checked) {
    toggleNote(key, number);
    return;
  }

  playerBoard[row][col] = number;
  notes.delete(key);

  if (number !== solution[row][col]) {
    mistakes += 1;
    mistakesElement.textContent = mistakes;
    statusElement.textContent = mistakes >= 3 ? "Three mistakes. Try a fresh puzzle or keep practicing." : "Not quite. That cell is marked.";
  } else {
    statusElement.textContent = "Nice placement.";
  }

  renderBoard();
  checkWin();
}

function toggleNote(key, number) {
  const set = notes.get(key) || new Set();
  if (set.has(number)) {
    set.delete(number);
  } else {
    set.add(number);
  }

  if (set.size === 0) {
    notes.delete(key);
  } else {
    notes.set(key, set);
  }

  renderBoard();
}

function giveHint() {
  const emptyCells = [];

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (playerBoard[row][col] === BLANK || playerBoard[row][col] !== solution[row][col]) {
        emptyCells.push({ row, col });
      }
    }
  }

  if (emptyCells.length === 0) {
    statusElement.textContent = "The board is already complete.";
    return;
  }

  const hint = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  playerBoard[hint.row][hint.col] = solution[hint.row][hint.col];
  notes.delete(cellKey(hint.row, hint.col));
  selectedCell = hint;
  statusElement.textContent = "A correct value has been filled in.";
  renderBoard();
  checkWin();
}

function checkBoard() {
  let wrong = 0;
  let empty = 0;

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (playerBoard[row][col] === BLANK) empty += 1;
      if (playerBoard[row][col] !== BLANK && playerBoard[row][col] !== solution[row][col]) wrong += 1;
    }
  }

  if (wrong > 0) {
    statusElement.textContent = `${wrong} incorrect ${wrong === 1 ? "cell" : "cells"} found.`;
  } else if (empty > 0) {
    statusElement.textContent = `${empty} empty ${empty === 1 ? "cell" : "cells"} left.`;
  } else {
    statusElement.textContent = "Solved perfectly.";
    clearInterval(timerId);
  }

  paintSelection();
}

function solveBoard() {
  playerBoard = solution.map(row => [...row]);
  notes.clear();
  statusElement.textContent = "Puzzle solved.";
  clearInterval(timerId);
  renderBoard();
}

function checkWin() {
  const complete = playerBoard.every((row, rowIndex) => (
    row.every((value, colIndex) => value === solution[rowIndex][colIndex])
  ));

  if (complete) {
    clearInterval(timerId);
    statusElement.textContent = `Solved in ${timerElement.textContent}.`;
  }
}

function handleKeyboard(event) {
  if (/^[1-9]$/.test(event.key)) {
    enterNumber(Number(event.key));
  }

  if (event.key === "Backspace" || event.key === "Delete" || event.key === "0") {
    enterNumber(BLANK);
  }

  if (!selectedCell) return;

  const moves = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1]
  };

  if (moves[event.key]) {
    event.preventDefault();
    const [rowMove, colMove] = moves[event.key];
    selectedCell = {
      row: Math.max(0, Math.min(8, selectedCell.row + rowMove)),
      col: Math.max(0, Math.min(8, selectedCell.col + colMove))
    };
    paintSelection();
  }
}

function update3DView() {
  document.documentElement.style.setProperty("--tilt", `${tiltRange.value}deg`);
  document.documentElement.style.setProperty("--rotate", `${rotateRange.value}deg`);
  document.documentElement.style.setProperty("--depth", `${depthRange.value}px`);
}

function reset3DView() {
  tiltRange.value = 16;
  rotateRange.value = -8;
  depthRange.value = 14;
  update3DView();
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function startBoardDrag(event) {
  isDraggingBoard = true;
  dragStart = {
    x: event.clientX,
    y: event.clientY,
    tilt: Number(tiltRange.value),
    rotate: Number(rotateRange.value)
  };
  boardElement.classList.add("dragging");
  boardElement.setPointerCapture(event.pointerId);
}

function dragBoard(event) {
  if (!isDraggingBoard) return;

  const nextRotate = clamp(dragStart.rotate + (event.clientX - dragStart.x) * 0.18, -35, 35);
  const nextTilt = clamp(dragStart.tilt + (event.clientY - dragStart.y) * 0.14, 0, 28);

  rotateRange.value = Math.round(nextRotate);
  tiltRange.value = Math.round(nextTilt);
  update3DView();
}

function endBoardDrag(event) {
  if (!isDraggingBoard) return;
  isDraggingBoard = false;
  boardElement.classList.remove("dragging");

  if (boardElement.hasPointerCapture(event.pointerId)) {
    boardElement.releasePointerCapture(event.pointerId);
  }
}

themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  themeIcon.textContent = isDark ? "☀" : "☾";
  localStorage.setItem("sudoku-theme", isDark ? "dark" : "light");
});

levelButtons.forEach(button => {
  button.addEventListener("click", () => newGame(button.dataset.level));
});

numberButtons.forEach(button => {
  button.addEventListener("click", () => enterNumber(Number(button.dataset.number)));
});

newGameButton.addEventListener("click", () => newGame());
hintButton.addEventListener("click", giveHint);
checkButton.addEventListener("click", checkBoard);
solveButton.addEventListener("click", solveBoard);
tiltRange.addEventListener("input", update3DView);
rotateRange.addEventListener("input", update3DView);
depthRange.addEventListener("input", update3DView);
resetViewButton.addEventListener("click", reset3DView);
boardElement.addEventListener("pointerdown", startBoardDrag);
boardElement.addEventListener("pointermove", dragBoard);
boardElement.addEventListener("pointerup", endBoardDrag);
boardElement.addEventListener("pointercancel", endBoardDrag);
document.addEventListener("keydown", handleKeyboard);

if (localStorage.getItem("sudoku-theme") === "dark") {
  document.body.classList.add("dark");
  themeIcon.textContent = "☀";
}

update3DView();
newGame();
