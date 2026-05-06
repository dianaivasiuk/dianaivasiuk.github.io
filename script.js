const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];


$$('.tab').forEach((button) => {
    button.addEventListener('click', () => {
        $$('.tab').forEach((tab) => tab.classList.remove('active'));
        $$('.task-section').forEach((section) => section.classList.remove('active'));

        button.classList.add('active');
        $(`#${button.dataset.task}`).classList.add('active');
    });
});


const createSeededRandom = (seed) => {
    let value = seed % 2147483647;

    if (value <= 0) {
        value += 2147483646;
    }

    return () => {
        value = (value * 16807) % 2147483647;
        return (value - 1) / 2147483646;
    };
};

const shuffleArray = (items, random) => {
    const result = [...items];

    for (let i = result.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
};

const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const restSeconds = seconds % 60;

    return `${String(minutes).padStart(2, '0')}:${String(restSeconds).padStart(2, '0')}`;
};

const toggleValue = (value, first, second) => (value === first ? second : first);


const DIFFICULTY_SECONDS = {
    easy: 180,
    normal: 120,
    hard: 60,
};

const DEFAULT_GAME_SETTINGS = {
    rows: 4,
    cols: 4,
    difficulty: 'easy',
    players: 1,
    rounds: 1,
    names: ['Діана', 'Гравець 2'],
};

const MEMORY_IMAGES = [
    'cat',
    'dog',
    'fox',
    'panda',
    'frog',
    'bear',
    'owl',
    'whale',
    'lion',
    'rabbit',
    'koala',
    'tiger',
    'unicorn',
    'penguin',
    'chick',
    'mouse',
    'pig',
    'hamster',
].map((name) => ({
    name,
    src: `assets/mem-${name}.svg`,
}));



const normalizeGridSize = (rows, cols) => {
    const normalizedRows = Number(rows);
    let normalizedCols = Number(cols);

    if ((normalizedRows * normalizedCols) % 2 !== 0) {
        normalizedCols = normalizedCols === 5 ? 6 : normalizedCols + 1;
    }

    return {
        rows: normalizedRows,
        cols: normalizedCols,
    };
};

const normalizeSettings = (rawSettings) => {
    const grid = normalizeGridSize(rawSettings.rows, rawSettings.cols);

    return {
        ...DEFAULT_GAME_SETTINGS,
        ...rawSettings,
        ...grid,
        rounds: Math.max(1, Number(rawSettings.rounds) || 1),
        players: Number(rawSettings.players) === 2 ? 2 : 1,
        names: [
            rawSettings.names?.[0] || 'Гравець 1',
            rawSettings.names?.[1] || 'Гравець 2',
        ],
    };
};

const createDeck = (settings, seed) => {
    const pairCount = (settings.rows * settings.cols) / 2;
    const selectedImages = MEMORY_IMAGES.slice(0, pairCount);
    const pairedImages = [...selectedImages, ...selectedImages];
    const random = createSeededRandom(seed);

    return shuffleArray(pairedImages, random).map((card, id) => ({
        id,
        name: card.name,
        src: card.src,
        open: false,
        matched: false,
    }));
};

const createInitialGame = (rawSettings, seed) => {
    const settings = normalizeSettings(rawSettings);

    return {
        settings,
        deck: createDeck(settings, seed),
        opened: [],
        moves: 0,
        timeLeft: DIFFICULTY_SECONDS[settings.difficulty],
        round: 1,
        turn: 0,
        scores: [0, 0],
        history: [],
        started: true,
        lock: false,
        preview: false,
        message: 'Налаштуйте параметри та натисніть «Розпочати гру».',
    };
};

const setPreviewMode = (gameState, value, message) => ({
    ...gameState,
    preview: value,
    lock: value,
    message,
});

const openCardById = (gameState, id) => {
    const selectedCard = gameState.deck.find((card) => card.id === id);

    if (
        !selectedCard ||
        selectedCard.open ||
        selectedCard.matched ||
        gameState.lock ||
        gameState.preview
    ) {
        return gameState;
    }

    return {
        ...gameState,
        deck: gameState.deck.map((card) => (
            card.id === id ? { ...card, open: true } : card
        )),
        opened: [...gameState.opened, id],
    };
};

const lockIfTwoCardsOpened = (gameState) => ({
    ...gameState,
    moves: gameState.opened.length === 2 ? gameState.moves + 1 : gameState.moves,
    lock: gameState.opened.length === 2,
});

const resolveOpenedPair = (gameState) => {
    if (gameState.opened.length !== 2) {
        return gameState;
    }

    const [firstId, secondId] = gameState.opened;
    const firstCard = gameState.deck.find((card) => card.id === firstId);
    const secondCard = gameState.deck.find((card) => card.id === secondId);
    const isPair = firstCard?.name === secondCard?.name;

    return {
        ...gameState,
        deck: gameState.deck.map((card) => {
            if (card.id !== firstId && card.id !== secondId) {
                return card;
            }

            return isPair
                ? { ...card, matched: true, open: true }
                : { ...card, open: false };
        }),
        opened: [],
        lock: false,
        scores: isPair
            ? gameState.scores.map((score, index) => (
                index === gameState.turn ? score + 1 : score
            ))
            : gameState.scores,
        turn: isPair || gameState.settings.players === 1
            ? gameState.turn
            : toggleValue(gameState.turn, 0, 1),
    };
};

const isRoundCompleted = (gameState) => gameState.deck.every((card) => card.matched);

const getRoundWinnerName = (gameState, won) => {
    if (!won) {
        return 'Час вийшов';
    }

    if (gameState.settings.players === 1) {
        return gameState.settings.names[0];
    }

    return gameState.scores[0] >= gameState.scores[1]
        ? gameState.settings.names[0]
        : gameState.settings.names[1];
};

const addRoundToHistory = (gameState, won) => {
    const usedSeconds = DIFFICULTY_SECONDS[gameState.settings.difficulty] - gameState.timeLeft;

    return {
        ...gameState,
        history: [
            ...gameState.history,
            {
                round: gameState.round,
                winner: getRoundWinnerName(gameState, won),
                moves: gameState.moves,
                time: formatTime(usedSeconds),
                score: [...gameState.scores],
            },
        ],
    };
};

const createNextRound = (gameState, seed) => ({
    ...gameState,
    round: gameState.round + 1,
    deck: createDeck(gameState.settings, seed),
    opened: [],
    moves: 0,
    timeLeft: DIFFICULTY_SECONDS[gameState.settings.difficulty],
    scores: [0, 0],
    turn: 0,
    lock: false,
    preview: false,
});

const getFinalWinner = (history) => {
    const winsByName = history.reduce((acc, round) => ({
        ...acc,
        [round.winner]: (acc[round.winner] || 0) + 1,
    }), {});

    return Object.entries(winsByName).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Немає';
};

const getSettingsFromForm = () => normalizeSettings({
    rows: $('#rowsSelect').value,
    cols: $('#colsSelect').value,
    difficulty: $('#difficultySelect').value,
    players: $('#playersSelect').value,
    rounds: $('#roundsInput').value,
    names: [
        $('#playerOneName').value.trim() || 'Гравець 1',
        $('#playerTwoName').value.trim() || 'Гравець 2',
    ],
});

const renderMemoryBoard = (gameState) => {
    const board = $('#memoryBoard');

    board.style.gridTemplateColumns = `repeat(${gameState.settings.cols}, minmax(54px, 1fr))`;
    board.innerHTML = gameState.deck.map((card) => `
    <button
      class="memory-card ${(card.open || gameState.preview) ? 'open' : ''} ${card.matched ? 'matched' : ''}"
      data-id="${card.id}"
      aria-label="Memory card"
    >
      <span class="memory-card-inner">
        <span class="card-face card-back"></span>
        <span class="card-face card-front">
          <img src="${card.src}" alt="${card.name}" />
        </span>
      </span>
    </button>
  `).join('');
};

const renderMemoryStats = (gameState) => {
    $('#timer').textContent = formatTime(gameState.timeLeft);
    $('#moves').textContent = gameState.moves;
    $('#roundInfo').textContent = `${gameState.round} / ${gameState.settings.rounds}`;
    $('#turnInfo').textContent = gameState.settings.players === 2
        ? gameState.settings.names[gameState.turn]
        : gameState.settings.names[0];
    $('#gameMessage').textContent = gameState.message;
};

const renderRoundHistory = (gameState) => {
    $('#roundStats').innerHTML = gameState.history.map((round) => `
    <div class="stat-line">
      Раунд ${round.round}: ${round.winner}, ходи: ${round.moves}, час: ${round.time}, пари: ${round.score.join(' / ')}
    </div>
  `).join('');
};

const renderGame = () => {
    renderMemoryBoard(memoryGame);
    renderMemoryStats(memoryGame);
    renderRoundHistory(memoryGame);
};


let memoryGame = createInitialGame(DEFAULT_GAME_SETTINGS, 1);
let timerId = null;
let seedCounter = 2;

const stopTimer = () => clearInterval(timerId);

const startTimer = () => {
    stopTimer();

    timerId = setInterval(() => {
        memoryGame = {
            ...memoryGame,
            timeLeft: memoryGame.timeLeft - 1,
        };

        renderGame();

        if (memoryGame.timeLeft <= 0) {
            finishRound(false);
        }
    }, 1000);
};

const startRoundWithPreviewIfNeeded = (message) => {
    stopTimer();

    if (memoryGame.settings.difficulty !== 'easy') {
        memoryGame = {
            ...memoryGame,
            message,
            lock: false,
            preview: false,
        };

        renderGame();
        startTimer();
        return;
    }

    memoryGame = setPreviewMode(
        memoryGame,
        true,
        `${message} Easy-режим: 4 секунди всі картки відкриті для запам’ятовування.`
    );

    renderGame();

    setTimeout(() => {
        memoryGame = setPreviewMode(memoryGame, false, 'Тепер шукайте пари!');
        renderGame();
        startTimer();
    }, 4000);
};

const finishRound = (won) => {
    stopTimer();

    memoryGame = addRoundToHistory(memoryGame, won);

    if (memoryGame.round < memoryGame.settings.rounds) {
        memoryGame = createNextRound(memoryGame, seedCounter);
        seedCounter += 1;
        startRoundWithPreviewIfNeeded(`Раунд ${memoryGame.round} почався!`);
        return;
    }

    memoryGame = {
        ...memoryGame,
        lock: true,
        message: `Гру завершено! Переможець: ${getFinalWinner(memoryGame.history)}`,
    };

    renderGame();
};

$('#memoryBoard').addEventListener('click', (event) => {
    const cardButton = event.target.closest('.memory-card');

    if (!cardButton || !memoryGame.started) {
        return;
    }

    memoryGame = openCardById(memoryGame, Number(cardButton.dataset.id));
    memoryGame = lockIfTwoCardsOpened(memoryGame);
    renderGame();

    if (memoryGame.opened.length === 2) {
        setTimeout(() => {
            memoryGame = resolveOpenedPair(memoryGame);

            if (isRoundCompleted(memoryGame)) {
                finishRound(true);
                return;
            }

            renderGame();
        }, 900);
    }
});

$('#startGame').addEventListener('click', () => {
    memoryGame = createInitialGame(getSettingsFromForm(), seedCounter);
    seedCounter += 1;
    $('#roundStats').innerHTML = '';
    startRoundWithPreviewIfNeeded('Гра почалась!');
});

$('#restartGame').addEventListener('click', () => {
    memoryGame = createInitialGame(getSettingsFromForm(), seedCounter);
    seedCounter += 1;
    $('#roundStats').innerHTML = '';
    startRoundWithPreviewIfNeeded('Гру перезапущено.');
});

$('#resetSettings').addEventListener('click', () => {
    $('#rowsSelect').value = DEFAULT_GAME_SETTINGS.rows;
    $('#colsSelect').value = DEFAULT_GAME_SETTINGS.cols;
    $('#difficultySelect').value = DEFAULT_GAME_SETTINGS.difficulty;
    $('#playersSelect').value = DEFAULT_GAME_SETTINGS.players;
    $('#roundsInput').value = DEFAULT_GAME_SETTINGS.rounds;
    $('#playerOneName').value = DEFAULT_GAME_SETTINGS.names[0];
    $('#playerTwoName').value = DEFAULT_GAME_SETTINGS.names[1];
    $('#playerTwoLabel').classList.add('hidden');
});

$('#playersSelect').addEventListener('change', (event) => {
    $('#playerTwoLabel').classList.toggle('hidden', event.target.value !== '2');
});

renderGame();


const SLIDER_IMAGES = [
    {
        url: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80',
        title: 'Nature Slide',
        text: 'Слайдер ініціалізується через масив картинок.',
    },
    {
        url: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80',
        title: 'Code Workspace',
        text: 'Можна змінювати duration, autoplay, arrows та dots.',
    },
    {
        url: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1200&q=80',
        title: 'Team Board',
        text: 'Клавіші ← та → перемикають слайди.',
    },
    {
        url: 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1200&q=80',
        title: 'Soft Interface',
        text: 'Autoplay зупиняється при наведенні курсора.',
    },
];



const normalizeSliderConfig = (config = {}) => ({
    images: config.images?.length ? config.images : SLIDER_IMAGES,
    duration: Number(config.duration) || 500,
    autoplay: Boolean(config.autoplay),
    interval: Number(config.interval) || 2500,
    arrows: config.arrows !== false,
    pagination: config.pagination !== false,
    dots: config.dots !== false,
});

const getNextSlideIndex = (currentIndex, step, slidesCount) => (
    (currentIndex + step + slidesCount) % slidesCount
);

const createSliderConfigText = (config) => `createSlider(sliderRoot, {
  images: [/* масив картинок */ ${config.images.length} items],
  duration: ${config.duration},
  autoplay: ${config.autoplay},
  interval: ${config.interval},
  arrows: ${config.arrows},
  pagination: ${config.pagination},
  dots: ${config.dots}
});`;


let sliderCleanup = null;

const createSlider = (root, config = {}) => {
    const sliderConfig = normalizeSliderConfig(config);
    let index = 0;
    let autoplayId = null;

    const stopAutoplay = () => clearInterval(autoplayId);
    const startAutoplay = () => {
        if (!sliderConfig.autoplay) {
            return;
        }

        stopAutoplay();
        autoplayId = setInterval(() => moveSlide(1), sliderConfig.interval);
    };

    const renderSlider = () => {
        const track = $('.slides-track', root);
        const dotsRoot = $('.slider-dots', root);

        track.style.transform = `translateX(-${index * 100}%)`;

        if (dotsRoot) {
            dotsRoot.innerHTML = sliderConfig.images.map((_, dotIndex) => `
        <button
          class="dot ${dotIndex === index ? 'active' : ''}"
          data-index="${dotIndex}"
          aria-label="Слайд ${dotIndex + 1}"
        ></button>
      `).join('');
        }
    };

    function moveSlide(step) {
        index = getNextSlideIndex(index, step, sliderConfig.images.length);
        renderSlider();
    }

    const goToSlide = (slideIndex) => {
        index = slideIndex;
        renderSlider();
    };

    const handleSliderClick = (event) => {
        if (event.target.classList.contains('prev')) {
            moveSlide(-1);
        }

        if (event.target.classList.contains('next')) {
            moveSlide(1);
        }

        if (event.target.classList.contains('dot')) {
            goToSlide(Number(event.target.dataset.index));
        }
    };

    const handleKeyboard = (event) => {
        if (!$('#slider').classList.contains('active')) {
            return;
        }

        if (event.key === 'ArrowLeft') {
            moveSlide(-1);
        }

        if (event.key === 'ArrowRight') {
            moveSlide(1);
        }
    };

    root.innerHTML = `
    <div class="slides-track">
      ${sliderConfig.images.map((slide) => `
        <article class="slide" style="background-image: url('${slide.url}')">
          <div class="slide-content">
            <h3>${slide.title}</h3>
            <p>${slide.text}</p>
          </div>
        </article>
      `).join('')}
    </div>
    ${sliderConfig.arrows ? `
      <button class="slider-arrow prev" aria-label="Попередній слайд">‹</button>
      <button class="slider-arrow next" aria-label="Наступний слайд">›</button>
    ` : ''}
    ${sliderConfig.pagination || sliderConfig.dots ? `
      <div class="slider-dots" aria-label="Пагінація слайдера"></div>
    ` : ''}
  `;

    $('.slides-track', root).style.transition = (
        `transform ${sliderConfig.duration}ms cubic-bezier(.2, .8, .2, 1)`
    );

    root.addEventListener('click', handleSliderClick);
    root.addEventListener('mouseenter', stopAutoplay);
    root.addEventListener('mouseleave', startAutoplay);
    document.addEventListener('keydown', handleKeyboard);

    renderSlider();
    startAutoplay();

    return () => {
        stopAutoplay();
        root.removeEventListener('click', handleSliderClick);
        root.removeEventListener('mouseenter', stopAutoplay);
        root.removeEventListener('mouseleave', startAutoplay);
        document.removeEventListener('keydown', handleKeyboard);
    };
};

const getSliderConfigFromControls = () => normalizeSliderConfig({
    images: SLIDER_IMAGES,
    duration: $('#sliderDuration').value,
    autoplay: $('#sliderAutoplay').checked,
    interval: $('#sliderInterval').value,
    arrows: $('#sliderArrows').checked,
    pagination: $('#sliderDots').checked,
    dots: $('#sliderDots').checked,
});

const initSliderFromControls = () => {
    const config = getSliderConfigFromControls();

    if (sliderCleanup) {
        sliderCleanup();
    }

    sliderCleanup = createSlider($('#sliderRoot'), config);
    $('#sliderConfigCode').textContent = createSliderConfigText(config);
};

$('#applySliderConfig').addEventListener('click', initSliderFromControls);
initSliderFromControls();


const KANBAN_DATA = {
    'To do': ['Зробити HTML розмітку', 'Підключити стилі', 'Підібрати іконки'],
    Working: ['Реалізувати Drag & Drop', 'Перевірити події'],
    Done: ['Створити вкладки', 'Додати адаптивність'],
};

const renderKanban = () => {
    $('#kanbanBoard').innerHTML = Object.entries(KANBAN_DATA).map(([column, tasks]) => `
    <section class="kanban-column">
      <h3>${column}</h3>
      <div class="kanban-list" data-column="${column}">
        ${tasks.map((task) => `
          <article class="task-card" draggable="true">${task}</article>
        `).join('')}
      </div>
    </section>
  `).join('');
};

renderKanban();

let draggedTask = null;

$('#kanbanBoard').addEventListener('dragstart', (event) => {
    if (!event.target.classList.contains('task-card')) {
        return;
    }

    draggedTask = event.target;
    event.target.classList.add('dragging');
});

$('#kanbanBoard').addEventListener('dragend', (event) => {
    event.target.classList?.remove('dragging');
});

$('#kanbanBoard').addEventListener('dragover', (event) => {
    event.preventDefault();

    const list = event.target.closest('.kanban-list');

    if (list) {
        list.classList.add('drag-over');
    }
});

$('#kanbanBoard').addEventListener('dragleave', (event) => {
    event.target.closest('.kanban-list')?.classList.remove('drag-over');
});

$('#kanbanBoard').addEventListener('drop', (event) => {
    event.preventDefault();

    const list = event.target.closest('.kanban-list');

    if (list && draggedTask) {
        list.appendChild(draggedTask);
        list.classList.remove('drag-over');
    }
});


let languages = [
    ['🟨', 'JavaScript', 'веб / скрипти'],
    ['🐍', 'Python', 'дані / AI'],
    ['☕', 'Java', 'бекенд'],
    ['🔷', 'TypeScript', 'типізований JS'],
    ['🦀', 'Rust', 'системи'],
    ['🐹', 'Go', 'мікросервіси'],
    ['💜', 'Kotlin', 'Android'],
    ['🍎', 'Swift', 'iOS'],
    ['⚡', 'C++', 'ігри / системи'],
    ['🐘', 'PHP', 'веб / сервер'],
];

let editMode = false;
let draggedCard = null;
const placeholder = document.createElement('div');
placeholder.className = 'language-placeholder';


const removeLanguageByTitle = (items, title) => items.filter((item) => item[1] !== title);

const orderLanguagesByTitles = (items, titles) => (
    titles.map((title) => items.find((item) => item[1] === title)).filter(Boolean)
);


const renderLanguages = () => {
    $('#languageGrid').classList.toggle('editing', editMode);
    $('#cardHint').textContent = editMode
        ? 'Перетягуйте картки: інші елементи зміщуються вже під час наведення. Натисніть ×, щоб видалити.'
        : 'Натисніть «Редагувати» для керування картками.';
    $('#editCards').textContent = editMode ? 'Готово' : 'Редагувати';

    $('#languageGrid').innerHTML = languages.map((language, index) => `
    <article
      class="language-card"
      draggable="${editMode}"
      data-title="${language[1]}"
      data-index="${index}"
    >
      <button class="delete-card">×</button>
      <div class="icon">${language[0]}</div>
      <b>${language[1]}</b>
      <small>${language[2]}</small>
    </article>
  `).join('');
};

const syncLanguagesFromDom = () => {
    const currentTitles = $$('#languageGrid .language-card').map((card) => card.dataset.title);
    languages = orderLanguagesByTitles(languages, currentTitles);
};

$('#editCards').addEventListener('click', () => {
    editMode = !editMode;
    renderLanguages();
});

$('#languageGrid').addEventListener('click', (event) => {
    if (!editMode || !event.target.classList.contains('delete-card')) {
        return;
    }

    const title = event.target.closest('.language-card').dataset.title;
    languages = removeLanguageByTitle(languages, title);
    renderLanguages();
});

$('#languageGrid').addEventListener('dragstart', (event) => {
    const card = event.target.closest('.language-card');

    if (!editMode || !card) {
        event.preventDefault();
        return;
    }

    draggedCard = card;
    card.classList.add('dragging');
    event.dataTransfer.effectAllowed = 'move';

    setTimeout(() => {
        card.after(placeholder);
    }, 0);
});

$('#languageGrid').addEventListener('dragover', (event) => {
    if (!editMode || !draggedCard) {
        return;
    }

    event.preventDefault();

    const target = event.target.closest('.language-card');

    if (!target || target === draggedCard) {
        return;
    }

    const rect = target.getBoundingClientRect();
    const isAfter = event.clientY > rect.top + rect.height / 2 || event.clientX > rect.left + rect.width / 2;

    target.classList.toggle('drag-over-left', !isAfter);
    target.classList.toggle('drag-over-right', isAfter);

    if (isAfter) {
        target.after(placeholder);
    } else {
        target.before(placeholder);
    }
});

$('#languageGrid').addEventListener('dragleave', (event) => {
    const target = event.target.closest('.language-card');
    target?.classList.remove('drag-over-left', 'drag-over-right');
});

$('#languageGrid').addEventListener('drop', (event) => {
    if (!editMode || !draggedCard) {
        return;
    }

    event.preventDefault();

    placeholder.replaceWith(draggedCard);
    draggedCard.classList.remove('dragging');
    $$('.language-card').forEach((card) => card.classList.remove('drag-over-left', 'drag-over-right'));

    syncLanguagesFromDom();
    draggedCard = null;
});

$('#languageGrid').addEventListener('dragend', () => {
    if (draggedCard) {
        draggedCard.classList.remove('dragging');
    }

    placeholder.remove();
    $$('.language-card').forEach((card) => card.classList.remove('drag-over-left', 'drag-over-right'));

    syncLanguagesFromDom();
    draggedCard = null;
});

renderLanguages();
