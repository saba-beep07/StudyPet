const display = document.getElementById("timer-display");
const message = document.getElementById("timer-message");
const duration = document.getElementById("session-duration");
const preview = document.getElementById("reward-preview");
const start = document.getElementById("start-btn");
const pause = document.getElementById("pause-btn");
const reset = document.getElementById("reset-btn");

let timer = null;
let deadline = 0;
let ticker = null;
let finished = false;
let busy = false;
let ready = false;

function showTime(milliseconds) {
    const seconds = Math.ceil(milliseconds / 1000);
    const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
    display.textContent = minutes + ":" + String(seconds % 60).padStart(2, "0");
}

function selectedMinutes() {
    return duration.valueAsNumber;
}

function render() {
    const minutes = selectedMinutes();
    const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= 120;
    duration.disabled = !ready || busy || timer !== null;
    start.disabled = !ready || busy || !!timer?.running || finished || !valid;
    pause.disabled = !ready || busy || !timer?.running;
    reset.disabled = !ready || busy;
    start.textContent = timer ? "Resume" : "Start";
    preview.textContent = valid
        ? "Earn " + minutes + " XP and " + Math.floor(minutes * 2 / 5) + " coins!"
        : "Enter a duration between 1 and 120 minutes.";
}

function applyTimer(state) {
    clearInterval(ticker);
    ticker = null;
    timer = state;
    if (!timer) {
        showTime(finished ? 0 : selectedMinutes() * 60000 || 0);
        return;
    }
    duration.value = timer.minutes;
    showTime(timer.remainingMs);
    if (timer.running || timer.remainingMs === 0) {
        deadline = performance.now() + timer.remainingMs;
        ticker = setInterval(tick, 200);
    }
}

function tick() {
    const remaining = Math.max(0, deadline - performance.now());
    showTime(remaining);
    if (remaining === 0 && !busy) {
        runAction(async () => {
            clearInterval(ticker);
            ticker = null;
            const result = await api("timer/" + timer.id + "/finish", {});
            finished = Boolean(result.reward);
            applyTimer(result.timer);
            if (result.reward) {
                message.textContent = "Great job! You earned " + result.reward.xp +
                    " XP and " + result.reward.coins + " coins!";
            }
        }, true);
    }
}

async function runAction(action, finishing = false) {
    if (busy) return;
    busy = true;
    render();
    try {
        await action();
    } catch (error) {
        message.textContent = error.message;
        if (finishing) {
            start.textContent = "Retry Save";
        }
    } finally {
        busy = false;
        render();
        if (finishing && timer && ticker === null) {
            start.textContent = "Retry Save";
            start.disabled = false;
            pause.disabled = true;
        }
    }
}

duration.addEventListener("input", () => {
    finished = false;
    showTime(Math.max(0, selectedMinutes() * 60000 || 0));
    message.textContent = "Ready to study!";
    render();
});

start.addEventListener("click", () => {
    if (timer && ticker === null && timer.running) {
        tick();
        return;
    }
    runAction(async () => {
        const result = timer
            ? await api("timer/" + timer.id + "/resume", {})
            : await api("timer/start", { minutes: selectedMinutes() });
        applyTimer(result.timer);
        message.textContent = "Keep focusing! You got this!";
    });
});

pause.addEventListener("click", () => {
    runAction(async () => {
        const result = await api("timer/" + timer.id + "/pause", {});
        applyTimer(result.timer);
        message.textContent = "Timer paused.";
    });
});

reset.addEventListener("click", () => {
    runAction(async () => {
        if (timer) {
            await api("timer/" + timer.id + "/reset", {});
        }
        finished = false;
        if (!duration.checkValidity() || !duration.value) duration.value = 25;
        applyTimer(null);
        message.textContent = "Finish your study session to earn XP and coins!";
    });
});

render();
loadAccount().then(() => api("timer")).then(({ timer: savedTimer }) => {
    ready = true;
    applyTimer(savedTimer);
    if (savedTimer) {
        message.textContent = savedTimer.running ? "Keep focusing! You got this!" : "Timer paused.";
    }
    render();
}).catch(showError);
