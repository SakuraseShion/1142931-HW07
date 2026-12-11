// ==========================================
// 遊戲常數與主題設定表
// ==========================================
const EMPTY = 0;
const BLACK = 1; // 玩家 (先手)
const WHITE = 2; // 電腦 AI (後手)

const THEMES = [
    {
        id: 'theme-zen',
        shortName: '主題：和風',
        subTitle: '和風圍棋：玩家 (那智黑石) vs 電腦 (蛤碁石)',
        blackLabel: '玩家 (黑石)',
        whiteLabel: '電腦 (白石)',
        turnBlack: '輪到黑石',
        turnWhite: '輪到白石'
    },
    {
        id: 'theme-astral',
        shortName: '主題：星象',
        subTitle: '星象浮雕：玩家 (暗月徽章) vs 電腦 (烈日徽章)',
        blackLabel: '玩家 (暗月)',
        whiteLabel: '電腦 (烈日)',
        turnBlack: '輪到暗月',
        turnWhite: '輪到烈日'
    },
    {
        id: 'theme-chalk',
        shortName: '主題：黑板',
        subTitle: '教室黑板：玩家 (白粉筆盤) vs 電腦 (黃粉筆輪)',
        blackLabel: '玩家 (白粉筆)',
        whiteLabel: '電腦 (黃粉筆)',
        turnBlack: '輪到白粉筆',
        turnWhite: '輪到黃粉筆'
    }
];

const DIRECTIONS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
];

const POSITION_WEIGHTS = [
    [100, -25,  10,   5,   5,  10, -25, 100],
    [-25, -45,  -2,  -2,  -2,  -2, -45, -25],
    [ 10,  -2,   5,   2,   2,   5,  -2,  10],
    [  5,  -2,   2,   1,   1,   2,  -2,   5],
    [  5,  -2,   2,   1,   1,   2,  -2,   5],
    [ 10,  -2,   5,   2,   2,   5,  -2,  10],
    [-25, -45,  -2,  -2,  -2,  -2, -45, -25],
    [100, -25,  10,   5,   5,  10, -25, 100]
];

let board = [];
let currentPlayer = BLACK;
let gameActive = true;
let isAiThinking = false;
let showHints = true;
let aiSearchDepth = 4;
let currentThemeIndex = 0;
let lastMovePos = null;

let soundEnabled = true;
let bgmEnabled = true;
let bgmStarted = false;

const startScreen = document.getElementById('startScreen');
const boardEl = document.getElementById('board');
const subTitleEl = document.getElementById('subTitle');
const statusBar = document.getElementById('statusBar');
const turnBadge = document.getElementById('turnBadge');
const labelBlackEl = document.getElementById('labelBlack');
const labelWhiteEl = document.getElementById('labelWhite');
const scoreBlackEl = document.getElementById('scoreBlack');
const scoreWhiteEl = document.getElementById('scoreWhite');
const boxBlack = document.getElementById('boxBlack');
const boxWhite = document.getElementById('boxWhite');
const btnTheme = document.getElementById('btnTheme');
const btnAiLevel = document.getElementById('btnAiLevel');
const bgmAudio = document.getElementById('bgmAudio');

if (bgmAudio) {
    bgmAudio.volume = 0.35;
}

// ==========================================
// 音效 (Web Audio) 與外部背景音樂控制
// ==========================================
let audioCtx = null;

function ensureAudioContext() {
    try {
        if (!audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) audioCtx = new AudioContextClass();
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    } catch (e) {}

    if (bgmAudio && bgmEnabled && !bgmStarted) {
        bgmAudio.play().then(() => {
            bgmStarted = true;
        }).catch(() => {});
    }
}

function playTone(freq, type, duration, delay = 0, volume = 0.14) {
    if (!soundEnabled) return;
    ensureAudioContext();
    if (!audioCtx) return;

    try {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + delay);

        gain.gain.setValueAtTime(volume, audioCtx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + duration);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + delay);
        osc.stop(audioCtx.currentTime + delay + duration);
    } catch (e) {}
}

function playDropAndFlipSound(flippedCount) {
    playTone(300, 'triangle', 0.09, 0, 0.18);
    const steps = Math.min(flippedCount, 6);
    for (let i = 0; i < steps; i++) {
        playTone(460 + i * 70, 'sine', 0.1, 0.06 + i * 0.055, 0.1);
    }
}

function playEndSound(winner) {
    if (winner === BLACK) {
        playTone(523.25, 'sine', 0.12, 0);
        playTone(659.25, 'sine', 0.12, 0.1);
        playTone(783.99, 'sine', 0.25, 0.2);
    } else if (winner === WHITE) {
        playTone(360, 'sawtooth', 0.15, 0, 0.11);
        playTone(280, 'sawtooth', 0.25, 0.14, 0.11);
    } else {
        playTone(440, 'sine', 0.15, 0);
        playTone(440, 'sine', 0.2, 0.15);
    }
}

// ==========================================
// 主題切換與同步更新介面名稱
// ==========================================
function applyTheme(index) {
    currentThemeIndex = index;
    const theme = THEMES[currentThemeIndex];

    document.body.classList.remove('theme-zen', 'theme-astral', 'theme-chalk');
    document.body.classList.add(theme.id);

    btnTheme.textContent = theme.shortName;
    subTitleEl.textContent = theme.subTitle;
    labelBlackEl.textContent = theme.blackLabel;
    labelWhiteEl.textContent = theme.whiteLabel;

    // 同步開始畫面的主題卡片選取狀態
    document.querySelectorAll('.theme-option').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.theme === theme.id);
    });

    if (gameActive) {
        turnBadge.textContent = (currentPlayer === BLACK) ? theme.turnBlack : theme.turnWhite;
    }
}

// ==========================================
// 開始畫面互動控制
// ==========================================
document.querySelectorAll('.theme-option').forEach(btn => {
    btn.addEventListener('click', () => {
        const idx = THEMES.findIndex(t => t.id === btn.dataset.theme);
        if (idx !== -1) {
            applyTheme(idx);
            playTone(520, 'sine', 0.08);
        }
    });
});

document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        aiSearchDepth = parseInt(btn.dataset.depth);
        btnAiLevel.textContent = (aiSearchDepth === 4) ? 'AI：困難' : 'AI：普通';
        playTone(560, 'sine', 0.08);
    });
});

document.getElementById('btnStartGame').addEventListener('click', () => {
    ensureAudioContext();
    playTone(660, 'sine', 0.12);
    startScreen.classList.add('hidden');
    initGame();
});

document.getElementById('btnHome').addEventListener('click', () => {
    ensureAudioContext();
    playTone(480, 'sine', 0.08);
    startScreen.classList.remove('hidden');
});

// ==========================================
// 初始化 8x8 棋盤 DOM 與開局四子
// ==========================================
function buildBoardDOM() {
    boardEl.innerHTML = '';
    const starCoords = new Set(['2,2', '2,5', '5,2', '5,5']);

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            if (starCoords.has(`${r},${c}`)) {
                cell.classList.add('star-point');
            }
            cell.dataset.row = r;
            cell.dataset.col = c;

            cell.addEventListener('click', () => handleCellClick(r, c));
            cell.addEventListener('mouseenter', () => handleCellHover(r, c, true));
            cell.addEventListener('mouseleave', () => handleCellHover(r, c, false));

            boardEl.appendChild(cell);
        }
    }
}

function initGame() {
    board = Array.from({ length: 8 }, () => Array(8).fill(EMPTY));
    board[3][3] = WHITE;
    board[3][4] = BLACK;
    board[4][3] = BLACK;
    board[4][4] = WHITE;

    currentPlayer = BLACK;
    gameActive = true;
    isAiThinking = false;
    lastMovePos = null;

    renderFullBoard(null, []);
    updateUI();
}

// ==========================================
// 黑白棋核心規則：計算某格可翻轉的敵方棋子
// ==========================================
function getFlippableDiscs(boardState, row, col, player) {
    if (boardState[row][col] !== EMPTY) return [];

    const opponent = (player === BLACK) ? WHITE : BLACK;
    let totalFlips = [];

    for (const [dr, dc] of DIRECTIONS) {
        let r = row + dr;
        let c = col + dc;
        let lineFlips = [];

        while (r >= 0 && r < 8 && c >= 0 && c < 8 && boardState[r][c] === opponent) {
            lineFlips.push([r, c]);
            r += dr;
            c += dc;
        }

        if (lineFlips.length > 0 && r >= 0 && r < 8 && c >= 0 && c < 8 && boardState[r][c] === player) {
            totalFlips = totalFlips.concat(lineFlips);
        }
    }

    return totalFlips;
}

function getAllValidMoves(boardState, player) {
    const moves = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const flips = getFlippableDiscs(boardState, r, c, player);
            if (flips.length > 0) {
                moves.push({ row: r, col: c, flips });
            }
        }
    }
    return moves;
}

// ==========================================
// 畫面渲染與 3D 翻轉動態
// ==========================================
function getCellEl(r, c) {
    return boardEl.children[r * 8 + c];
}

function renderFullBoard(droppedPos, flippedList) {
    const shouldShowPlayerHints = gameActive && currentPlayer === BLACK && !isAiThinking;
    const validMoves = shouldShowPlayerHints ? getAllValidMoves(board, BLACK) : [];
    const validMap = new Map(validMoves.map(m => [`${m.row},${m.col}`, m.flips.length]));
    const flippedSet = new Set(flippedList.map(([r, c]) => `${r},${c}`));

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const cell = getCellEl(r, c);
            const piece = board[r][c];
            const key = `${r},${c}`;

            cell.classList.remove('valid-move', 'preview-flip');
            const oldHint = cell.querySelector('.hint-marker');
            if (oldHint) oldHint.remove();
            const oldTag = cell.querySelector('.flip-count-tag');
            if (oldTag) oldTag.remove();

            let disc = cell.querySelector('.disc');

            if (piece === EMPTY) {
                if (disc) disc.remove();

                if (validMap.has(key)) {
                    cell.classList.add('valid-move');
                    if (showHints) {
                        const dot = document.createElement('div');
                        dot.className = 'hint-marker';
                        cell.appendChild(dot);

                        const tag = document.createElement('span');
                        tag.className = 'flip-count-tag';
                        tag.textContent = `+${validMap.get(key)}`;
                        cell.appendChild(tag);
                    }
                }
            } else {
                const isNewDisc = !disc;
                if (isNewDisc) {
                    disc = document.createElement('div');
                    disc.className = `disc no-transition ${piece === BLACK ? 'is-black' : 'is-white'}`;
                    disc.innerHTML = `
                        <div class="disc-face disc-front-black"></div>
                        <div class="disc-face disc-back-white"></div>
                    `;
                    cell.appendChild(disc);
                    void disc.offsetWidth;
                    disc.classList.remove('no-transition');
                } else {
                    if (flippedSet.has(key) && droppedPos) {
                        const dist = Math.max(Math.abs(r - droppedPos[0]), Math.abs(c - droppedPos[1]));
                        disc.style.transitionDelay = `${dist * 55}ms`;
                    } else {
                        disc.style.transitionDelay = '0ms';
                    }
                    disc.classList.toggle('is-black', piece === BLACK);
                    disc.classList.toggle('is-white', piece === WHITE);
                }

                if (droppedPos && droppedPos[0] === r && droppedPos[1] === c) {
                    disc.classList.remove('just-dropped');
                    void disc.offsetWidth;
                    disc.classList.add('just-dropped');
                }

                const isLast = lastMovePos && lastMovePos[0] === r && lastMovePos[1] === c;
                disc.classList.toggle('last-move', Boolean(isLast));
            }
        }
    }
}

function handleCellHover(r, c, isEntering) {
    document.querySelectorAll('.cell.preview-flip').forEach(el => el.classList.remove('preview-flip'));
    if (!isEntering || !gameActive || currentPlayer !== BLACK || isAiThinking || !showHints) return;

    const flips = getFlippableDiscs(board, r, c, BLACK);
    for (const [fr, fc] of flips) {
        getCellEl(fr, fc).classList.add('preview-flip');
    }
}

// ==========================================
// 玩家點擊與回合推進流程
// ==========================================
function handleCellClick(r, c) {
    ensureAudioContext();
    if (!gameActive || isAiThinking || currentPlayer !== BLACK) return;

    const flips = getFlippableDiscs(board, r, c, BLACK);
    if (flips.length === 0) return;

    applyBoardMoveData(r, c, BLACK, flips);
    advanceTurn([r, c], flips);
}

function applyBoardMoveData(r, c, player, flips) {
    board[r][c] = player;
    for (const [fr, fc] of flips) {
        board[fr][fc] = player;
    }
    lastMovePos = [r, c];
    playDropAndFlipSound(flips.length);
    updateScoreDisplay();
}

function advanceTurn(droppedPos, flips) {
    const nextPlayer = (currentPlayer === BLACK) ? WHITE : BLACK;
    const nextMoves = getAllValidMoves(board, nextPlayer);

    if (nextMoves.length > 0) {
        currentPlayer = nextPlayer;
        if (currentPlayer === WHITE) {
            isAiThinking = true;
            renderFullBoard(droppedPos, flips);
            updateUI();
            triggerAiTurn();
        } else {
            isAiThinking = false;
            renderFullBoard(droppedPos, flips);
            updateUI();
        }
        return;
    }

    const currentMoves = getAllValidMoves(board, currentPlayer);
    if (currentMoves.length > 0) {
        const skippedName = (nextPlayer === WHITE) ? '電腦' : '玩家';
        statusBar.textContent = `${skippedName} 無處可下，自動跳過回合！`;

        if (currentPlayer === WHITE) {
            isAiThinking = true;
            renderFullBoard(droppedPos, flips);
            updateUI(true);
            triggerAiTurn();
        } else {
            isAiThinking = false;
            renderFullBoard(droppedPos, flips);
            updateUI(true);
        }
        return;
    }

    isAiThinking = false;
    renderFullBoard(droppedPos, flips);
    concludeGame('棋局終局！');
}

function triggerAiTurn() {
    setTimeout(() => {
        if (!gameActive) return;
        const bestMove = getBestAiMove(board, aiSearchDepth);

        if (bestMove) {
            applyBoardMoveData(bestMove.row, bestMove.col, WHITE, bestMove.flips);
            advanceTurn([bestMove.row, bestMove.col], bestMove.flips);
        } else {
            advanceTurn(null, []);
        }
    }, 520);
}

// ==========================================
// 智慧電腦 AI：Minimax + Alpha-Beta 剪枝
// ==========================================
function getBestAiMove(boardState, maxDepth) {
    const validMoves = getAllValidMoves(boardState, WHITE);
    if (validMoves.length === 0) return null;
    if (validMoves.length === 1) return validMoves[0];

    let bestScore = -Infinity;
    let bestMove = validMoves[0];

    for (const move of validMoves) {
        const nextBoard = cloneBoard(boardState);
        applyMoveToBoard(nextBoard, move.row, move.col, WHITE, move.flips);
        const score = minimax(nextBoard, maxDepth - 1, -Infinity, Infinity, false);

        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }
    return bestMove;
}

function minimax(boardState, depth, alpha, beta, isMaximizing) {
    const player = isMaximizing ? WHITE : BLACK;
    const moves = getAllValidMoves(boardState, player);

    if (depth === 0 || (moves.length === 0 && getAllValidMoves(boardState, isMaximizing ? BLACK : WHITE).length === 0)) {
        return evaluateBoardScore(boardState);
    }

    if (moves.length === 0) {
        return minimax(boardState, depth - 1, alpha, beta, !isMaximizing);
    }

    if (isMaximizing) {
        let maxEval = -Infinity;
        for (const move of moves) {
            const nextBoard = cloneBoard(boardState);
            applyMoveToBoard(nextBoard, move.row, move.col, WHITE, move.flips);
            const ev = minimax(nextBoard, depth - 1, alpha, beta, false);
            maxEval = Math.max(maxEval, ev);
            alpha = Math.max(alpha, ev);
            if (beta <= alpha) break;
        }
        return maxEval;
    } else {
        let minEval = Infinity;
        for (const move of moves) {
            const nextBoard = cloneBoard(boardState);
            applyMoveToBoard(nextBoard, move.row, move.col, BLACK, move.flips);
            const ev = minimax(nextBoard, depth - 1, alpha, beta, true);
            minEval = Math.min(minEval, ev);
            beta = Math.min(beta, ev);
            if (beta <= alpha) break;
        }
        return minEval;
    }
}

function evaluateBoardScore(boardState) {
    let whiteCount = 0;
    let blackCount = 0;
    let positionalScore = 0;

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (boardState[r][c] === WHITE) {
                whiteCount++;
                positionalScore += POSITION_WEIGHTS[r][c];
            } else if (boardState[r][c] === BLACK) {
                blackCount++;
                positionalScore -= POSITION_WEIGHTS[r][c];
            }
        }
    }

    const totalPieces = whiteCount + blackCount;
    if (totalPieces > 50) {
        return (whiteCount - blackCount) * 15 + positionalScore;
    }
    return positionalScore + (whiteCount - blackCount) * 2;
}

function cloneBoard(b) {
    return b.map(row => [...row]);
}

function applyMoveToBoard(b, r, c, player, flips) {
    b[r][c] = player;
    for (const [fr, fc] of flips) {
        b[fr][fc] = player;
    }
}

// ==========================================
// 記分板、狀態列更新與正常結束結算
// ==========================================
function updateScoreDisplay() {
    let black = 0;
    let white = 0;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (board[r][c] === BLACK) black++;
            else if (board[r][c] === WHITE) white++;
        }
    }
    scoreBlackEl.textContent = black;
    scoreWhiteEl.textContent = white;
    return { black, white };
}

function updateUI(keepStatusText = false) {
    updateScoreDisplay();
    if (!gameActive) return;

    const theme = THEMES[currentThemeIndex];
    if (currentPlayer === BLACK) {
        boxBlack.classList.add('active-turn');
        boxWhite.classList.remove('active-turn');
        turnBadge.textContent = theme.turnBlack;
        if (!keepStatusText) {
            statusBar.textContent = '輪到你了，請點擊亮點位置落子';
        }
    } else {
        boxBlack.classList.remove('active-turn');
        boxWhite.classList.add('active-turn');
        turnBadge.textContent = theme.turnWhite;
        if (!keepStatusText) {
            statusBar.textContent = '電腦正在分析局勢並落子...';
        }
    }
}

function concludeGame(prefixMsg) {
    gameActive = false;
    isAiThinking = false;
    boxBlack.classList.remove('active-turn');
    boxWhite.classList.remove('active-turn');
    turnBadge.textContent = '對局結束';

    renderFullBoard(null, []);
    const { black, white } = updateScoreDisplay();

    if (black > white) {
        statusBar.textContent = `${prefixMsg} ${black} : ${white} — 玩家獲勝！`;
        playEndSound(BLACK);
    } else if (white > black) {
        statusBar.textContent = `${prefixMsg} ${white} : ${black} — 電腦獲勝！`;
        playEndSound(WHITE);
    } else {
        statusBar.textContent = `${prefixMsg} 雙方 ${black} : ${white} 平手！`;
        playEndSound(EMPTY);
    }
}

// ==========================================
// 按鈕事件控制
// ==========================================
document.getElementById('btnRestart').addEventListener('click', () => {
    ensureAudioContext();
    playTone(620, 'sine', 0.1);
    initGame();
    statusBar.textContent = '已重新開啟新局！輪到玩家先手';
});

document.getElementById('btnEndGame').addEventListener('click', () => {
    ensureAudioContext();
    if (!gameActive) {
        statusBar.textContent = '目前對局已結束，請按「重新開始」開啟新局';
        return;
    }
    concludeGame('已手動結束遊戲！');
});

btnAiLevel.addEventListener('click', () => {
    ensureAudioContext();
    aiSearchDepth = (aiSearchDepth === 4) ? 2 : 4;
    btnAiLevel.textContent = (aiSearchDepth === 4) ? 'AI：困難' : 'AI：普通';
    // 同步開始畫面的難度按鈕
    document.querySelectorAll('.diff-btn').forEach(b => {
        b.classList.toggle('active', parseInt(b.dataset.depth) === aiSearchDepth);
    });
    playTone(540, 'sine', 0.08);
});

document.getElementById('btnHint').addEventListener('click', (e) => {
    ensureAudioContext();
    showHints = !showHints;
    e.target.textContent = showHints ? '提示：開' : '提示：關';
    renderFullBoard(null, []);
    playTone(500, 'sine', 0.08);
});

btnTheme.addEventListener('click', () => {
    ensureAudioContext();
    const nextIdx = (currentThemeIndex + 1) % THEMES.length;
    applyTheme(nextIdx);
    playTone(520, 'sine', 0.08);
});

document.getElementById('btnBgm').addEventListener('click', (e) => {
    bgmEnabled = !bgmEnabled;
    e.target.textContent = bgmEnabled ? '音樂：開' : '音樂：關';

    if (bgmAudio) {
        if (bgmEnabled) {
            bgmAudio.play().then(() => { bgmStarted = true; }).catch(() => {});
        } else {
            bgmAudio.pause();
        }
    }
});

document.getElementById('btnSound').addEventListener('click', (e) => {
    ensureAudioContext();
    soundEnabled = !soundEnabled;
    e.target.textContent = soundEnabled ? '音效：開' : '音效：關';
});

// 初始化預設主題與背景棋盤
applyTheme(0);
buildBoardDOM();
initGame();