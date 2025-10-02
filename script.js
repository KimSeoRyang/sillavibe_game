const gems = [
    './img/j1png.png',
    './img/j2.png',
    './img/j3.png',
    './img/j4.png'
];

const boardElement = document.getElementById('board');
const scoreElement = document.getElementById('score');
const timerElement = document.getElementById('timer');
const scoreListElement = document.getElementById('score-list');
const gameOverlay = document.getElementById('game-overlay');
const overlayText = document.getElementById('overlay-text');
const overlayButton = document.getElementById('overlay-button');

const rows = 8;
const cols = 8;
const gameTime = 90; // 1 minute 30 seconds

let score = 0;
let board = [];
let timeLeft = gameTime;
let timerInterval;
let isGameOver = true; // Game is over until started
let isAnimating = false; // Prevent clicks during animation

let firstGemClicked = null;

function init() {
    boardElement.innerHTML = ''; // Clear board on init
    gameOverlay.classList.remove('hidden');
    overlayText.textContent = '신라바이브 보석 게임';
    overlayButton.textContent = '게임 시작';
    overlayButton.addEventListener('click', startGame, { once: true });
    renderScoreboard();
}

function endGame() {
    isGameOver = true;
    clearInterval(timerInterval);
    if (firstGemClicked) firstGemClicked.classList.remove('selected');
    
    updateScoreboard();

    gameOverlay.classList.remove('hidden');
    overlayText.textContent = '게임 종료';
    overlayButton.textContent = '다시 플레이';
    overlayButton.addEventListener('click', startGame, { once: true });
}

function startGame() {
    isGameOver = false;
    isAnimating = false;
    firstGemClicked = null;
    score = 0;
    timeLeft = gameTime;
    updateScore(0);
    
    gameOverlay.classList.add('hidden');
    boardElement.innerHTML = '';
    board = [];

    for (let r = 0; r < rows; r++) {
        let row = [];
        for (let c = 0; c < cols; c++) {
            const gem = document.createElement('img');
            gem.src = getRandomGem();
            gem.dataset.r = r;
            gem.dataset.c = c;
            gem.style.transform = ''; // Ensure transform is reset
            gem.addEventListener('click', gemClick);
            boardElement.appendChild(gem);
            row.push(gem);
        }
        board.push(row);
    }

    // Clear initial matches
    (async () => {
        await checkAndHandleCascades();
        score = 0; // Reset score after initial clearing
        updateScore(0);
        startTimer();
    })();
}

async function gemClick() {
    if (isGameOver || isAnimating) return;

    const clickedGem = this;

    if (firstGemClicked === null) {
        firstGemClicked = clickedGem;
        firstGemClicked.classList.add('selected');
    } else {
        const secondGemClicked = clickedGem;
        firstGemClicked.classList.remove('selected');

        if (firstGemClicked === secondGemClicked) {
            firstGemClicked = null;
            return;
        }

        let r1 = Number(firstGemClicked.dataset.r);
        let c1 = Number(firstGemClicked.dataset.c);
        let r2 = Number(secondGemClicked.dataset.r);
        let c2 = Number(secondGemClicked.dataset.c);

        let isAdjacent = Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;

        if (isAdjacent) {
            isAnimating = true;
            await animateSwap(firstGemClicked, secondGemClicked);
            
            const matchesFound = await checkAndHandleCascades();

            if (!matchesFound) {
                await sleep(200);
                await animateSwap(firstGemClicked, secondGemClicked); // Swap back
            }
            firstGemClicked = null;
            isAnimating = false;
        } else {
            firstGemClicked = secondGemClicked;
            firstGemClicked.classList.add('selected');
        }
    }
}

async function animateSwap(gem1, gem2) {
    const r1 = Number(gem1.dataset.r), c1 = Number(gem1.dataset.c);
    const r2 = Number(gem2.dataset.r), c2 = Number(gem2.dataset.c);

    const gemSize = gem1.clientWidth;
    const deltaX = (c2 - c1) * gemSize;
    const deltaY = (r2 - r1) * gemSize;

    gem1.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
    gem2.style.transform = `translate(${-deltaX}px, ${-deltaY}px)`;

    await sleep(200); // Wait for animation

    // Swap src and reset transform
    let tempSrc = gem1.src;
    gem1.src = gem2.src;
    gem2.src = tempSrc;

    gem1.style.transform = '';
    gem2.style.transform = '';
}


function startTimer() {
    clearInterval(timerInterval);
    updateTimerDisplay();
    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerDisplay();
        if (timeLeft <= 0) {
            endGame();
        }
    }, 1000);
}

function updateTimerDisplay() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    timerElement.innerText = `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function endGame() {
    isGameOver = true;
    clearInterval(timerInterval);
    if (firstGemClicked) firstGemClicked.classList.remove('selected');
    
    updateScoreboard();

    gameOverlay.classList.remove('hidden');
    overlayText.textContent = 'Game Over';
    overlayButton.textContent = 'Play Again';
    overlayButton.addEventListener('click', startGame, { once: true });
}

function updateScoreboard() {
    if (score < 3000) return;
    let scores = JSON.parse(localStorage.getItem('gemGameScores')) || [];
    scores.push(score);
    scores.sort((a, b) => b - a);
    scores = scores.slice(0, 5);
    localStorage.setItem('gemGameScores', JSON.stringify(scores));
    renderScoreboard();
}

function renderScoreboard() {
    let scores = JSON.parse(localStorage.getItem('gemGameScores')) || [];
    scoreListElement.innerHTML = '';
    scores.forEach(s => {
        const li = document.createElement('li');
        li.textContent = s;
        scoreListElement.appendChild(li);
    });
}

function getRandomGem() {
    return gems[Math.floor(Math.random() * gems.length)];
}

async function checkAndHandleCascades() {
    let anyMatches = false;
    while (true) {
        // checkAndCrushMatches now handles its own scoring
        let crushed = checkAndCrushMatches();
        if (!crushed) break;
        anyMatches = true;
        await sleep(150);
        slideDown();
        await sleep(150);
        generateNewGems();
    }
    return anyMatches;
}

function checkAndCrushMatches() {
    const toCrush = new Set();
    let bonusScore = 0;

    // Check for 5+ horizontal matches for bonus points
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols - 4; c++) {
            let gem = board[r][c];
            if (!gem.src.includes('blank') && gem.src === board[r][c+1].src && gem.src === board[r][c+2].src && gem.src === board[r][c+3].src && gem.src === board[r][c+4].src) {
                bonusScore += 30;
            }
        }
    }
    // Check for 5+ vertical matches for bonus points
    for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows - 4; r++) {
            let gem = board[r][c];
            if (!gem.src.includes('blank') && gem.src === board[r+1][c].src && gem.src === board[r+2][c].src && gem.src === board[r+3][c].src && gem.src === board[r+4][c].src) {
                bonusScore += 30;
            }
        }
    }

    // Standard check for 3+ matches to crush
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols - 2; c++) {
            if (!board[r][c].src.includes('blank') && board[r][c].src === board[r][c+1].src && board[r][c+1].src === board[r][c+2].src) {
                toCrush.add(board[r][c]); toCrush.add(board[r][c+1]); toCrush.add(board[r][c+2]);
            }
        }
    }
    for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows - 2; r++) {
            if (!board[r][c].src.includes('blank') && board[r][c].src === board[r+1][c].src && board[r+1][c].src === board[r+2][c].src) {
                toCrush.add(board[r][c]); toCrush.add(board[r+1][c]); toCrush.add(board[r+2][c]);
            }
        }
    }

    if (toCrush.size > 0) {
        updateScore(toCrush.size * 10 + bonusScore);
        toCrush.forEach(gem => gem.src = './img/blank.png');
        return true;
    }
    return false;
}

function slideDown() {
    for (let c = 0; c < cols; c++) {
        let emptyRow = rows - 1;
        for (let r = rows - 1; r >= 0; r--) {
            if (!board[r][c].src.includes('blank.png')) {
                if (emptyRow !== r) {
                    board[emptyRow][c].src = board[r][c].src;
                    board[r][c].src = './img/blank.png';
                }
                emptyRow--;
            }
        }
    }
}

function generateNewGems() {
    for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
            if (board[r][c].src.includes('blank.png')) {
                board[r][c].src = getRandomGem();
            }
        }
    }
}

function updateScore(points) {
    score += points;
    scoreElement.innerText = score;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

window.onload = init;