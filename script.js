// The test chooses from these passages when the page loads and after each reset.
const passages = [
    "Learning to type well takes patience and practice. Keep your eyes on the screen, relax your shoulders, and focus on accuracy before speed.",
    "JavaScript can make a web page respond to every click and keystroke. Small functions work together to create a useful interactive experience.",
    "A quiet morning is a great time to study. A warm drink, a clear desk, and a short list of goals can make a difficult assignment feel manageable.",
    "The fastest typists do not simply rush. They build a steady rhythm, correct mistakes calmly, and let their speed improve through regular practice.",
    "Web development combines structure, style, and behavior. HTML provides the content, CSS controls the appearance, and JavaScript adds interaction.",
    "Good code should be understandable as well as functional. Descriptive names and helpful comments make it easier to explain, test, and improve later."
];

const testWrapper = document.querySelector(".test-wrapper");
const testArea = document.querySelector("#test-area");
const originParagraph = document.querySelector("#origin-text p");
const resetButton = document.querySelector("#reset");
const timerDisplay = document.querySelector(".timer");
const wpmDisplay = document.querySelector("#wpm");
const errorDisplay = document.querySelector("#errors");
const statusMessage = document.querySelector("#status-message");
const progressBar = document.querySelector("#progress-bar");
const progressLabel = document.querySelector("#progress-label");
const scoreList = document.querySelector("#score-list");

const SCORE_STORAGE_KEY = "typingTestTopScores";
const borderColors = {
    waiting: "#94a3b8",
    correct: "#2563eb",
    error: "#c2410c",
    complete: "#15803d"
};

let originText = "";
let currentPassageIndex = -1;
let timerInterval = null;
let startTime = 0;
let elapsedTime = 0;
let errorCount = 0;
let previousText = "";
let testComplete = false;

// Add a leading zero so every timer section always uses two digits.
function addLeadingZero(number) {
    return number < 10 ? `0${number}` : String(number);
}

// Convert milliseconds into the required minute:second:hundredths display.
function formatTime(milliseconds) {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const hundredths = Math.floor((milliseconds % 1000) / 10);

    return `${addLeadingZero(minutes)}:${addLeadingZero(seconds)}:${addLeadingZero(hundredths)}`;
}

function calculateWpm(characterCount, milliseconds) {
    if (milliseconds <= 0 || characterCount === 0) {
        return 0;
    }

    // One standard word is five characters: (characters / 5) / minutes.
    return Math.round((characterCount / 5) / (milliseconds / 60000));
}

function updateTimer() {
    elapsedTime = Math.max(1, Date.now() - startTime);
    timerDisplay.textContent = formatTime(elapsedTime);
    wpmDisplay.textContent = calculateWpm(testArea.value.length, elapsedTime);
}

function startTimer() {
    // This guard prevents extra intervals if the user keeps typing or clicks quickly.
    if (timerInterval !== null || testComplete) {
        return;
    }

    startTime = Date.now() - elapsedTime;
    timerInterval = window.setInterval(updateTimer, 10);
}

function stopTimer() {
    if (timerInterval !== null) {
        window.clearInterval(timerInterval);
        timerInterval = null;
    }
}

function changeVisualState(state) {
    // Directly changing borderColor makes the four required states easy to demonstrate.
    testWrapper.style.borderColor = borderColors[state];
    progressBar.style.backgroundColor = state === "complete"
        ? borderColors.complete
        : borderColors.correct;
}

function updateProgress(characterCount) {
    const percentage = originText.length === 0
        ? 0
        : Math.min(100, Math.round((characterCount / originText.length) * 100));

    progressBar.style.width = `${percentage}%`;
    progressLabel.textContent = `${percentage}%`;
}

function loadScores() {
    try {
        const savedScores = JSON.parse(localStorage.getItem(SCORE_STORAGE_KEY)) || [];

        // Only accept usable score objects in case stored data was changed manually.
        return savedScores.filter((score) => Number.isFinite(score.time) && score.time > 0);
    } catch (error) {
        console.warn("Saved scores could not be loaded.", error);
        return [];
    }
}

function renderScores() {
    const scores = loadScores();
    scoreList.replaceChildren();

    if (scores.length === 0) {
        const emptyItem = document.createElement("li");
        emptyItem.className = "empty-score";
        emptyItem.textContent = "No completed tests yet.";
        scoreList.appendChild(emptyItem);
        return;
    }

    scores.forEach((score) => {
        const item = document.createElement("li");
        const time = document.createElement("span");
        const details = document.createElement("span");

        time.className = "score-time";
        time.textContent = formatTime(score.time);
        details.className = "score-details";
        details.textContent = `${score.wpm} WPM | ${score.errors} error${score.errors === 1 ? "" : "s"}`;

        item.append(time, details);
        scoreList.appendChild(item);
    });
}

function saveScore() {
    const scores = loadScores();
    const finishedWpm = calculateWpm(originText.length, elapsedTime);

    scores.push({
        time: elapsedTime,
        wpm: finishedWpm,
        errors: errorCount
    });

    // A numeric callback is necessary because the default sort treats values as text.
    const topThreeScores = scores
        .sort((firstScore, secondScore) => firstScore.time - secondScore.time)
        .slice(0, 3);

    try {
        localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(topThreeScores));
    } catch (error) {
        console.warn("This browser could not save the score.", error);
    }

    renderScores();
}

function finishTest() {
    updateTimer();
    stopTimer();
    testComplete = true;
    testArea.disabled = true;
    changeVisualState("complete");
    updateProgress(originText.length);
    statusMessage.textContent = "Complete! Your score was added to the list.";
    saveScore();
}

function countNewErrors(currentText) {
    // Only newly added characters are checked, so Backspace never increases the count.
    if (currentText.length > previousText.length) {
        for (let index = previousText.length; index < currentText.length; index += 1) {
            if (currentText[index] !== originText[index]) {
                errorCount += 1;
            }
        }
    }

    errorDisplay.textContent = errorCount;
}

function checkText() {
    const typedText = testArea.value;
    const matchingOrigin = originText.substring(0, typedText.length);

    if (typedText.length > 0 && timerInterval === null && !testComplete) {
        startTimer();
    }

    countNewErrors(typedText);
    updateProgress(typedText.length);
    wpmDisplay.textContent = calculateWpm(typedText.length, elapsedTime);

    if (typedText === originText) {
        finishTest();
    } else if (typedText.length === 0) {
        changeVisualState("waiting");
        statusMessage.textContent = "Start typing when you are ready.";
    } else if (typedText === matchingOrigin) {
        changeVisualState("correct");
        statusMessage.textContent = "Looking good - keep going!";
    } else {
        changeVisualState("error");
        statusMessage.textContent = "There is a typo. Check the last few characters.";
    }

    previousText = typedText;
}

function chooseRandomPassage() {
    let newIndex = Math.floor(Math.random() * passages.length);

    // Avoid showing the same passage twice in a row when possible.
    while (newIndex === currentPassageIndex && passages.length > 1) {
        newIndex = Math.floor(Math.random() * passages.length);
    }

    currentPassageIndex = newIndex;
    originText = passages[currentPassageIndex];
    originParagraph.textContent = originText;
}

function resetTest() {
    stopTimer();
    elapsedTime = 0;
    startTime = 0;
    errorCount = 0;
    previousText = "";
    testComplete = false;

    testArea.disabled = false;
    testArea.value = "";
    timerDisplay.textContent = "00:00:00";
    wpmDisplay.textContent = "0";
    errorDisplay.textContent = "0";
    statusMessage.textContent = "Start typing when you are ready.";

    chooseRandomPassage();
    updateProgress(0);
    changeVisualState("waiting");
    testArea.focus();
}

// The input event also catches pasted text and other edits, unlike key-only events.
testArea.addEventListener("input", checkText);
resetButton.addEventListener("click", resetTest);

renderScores();
resetTest();
