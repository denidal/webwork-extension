document.addEventListener("DOMContentLoaded", async () => {

    let startTime = null;
    let passedTime = 0;

    const display = document.getElementById("timer-display");
    const status = document.getElementById("timer-status");

    const toggleButton = document.getElementById("timer-toggle");
    const resetButton = document.getElementById("timer-reset");

    async function saveTimer() {
        await chrome.storage.local.set({
            studyTimer : {
                startTime : startTime,
                passedTime : passedTime
            }
        });
    }

    async function loadTimer(){
        const data = await chrome.storage.local.get("studyTimer");

        if (data.studyTimer) {
            startTime = data.studyTimer.startTime ?? null;
            elapsedTime = data.studyTimer.elapsedTime ?? 0;
        }

        updateTimer();
    }

    function getElapsedTime() {
        if (startTime === null) {
            return passedTime;
        }

        return passedTime + (Date.now() - startTime);
    }

    function formatTime(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);

        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor(seconds / 60) % 60;
        const remainingSeconds = seconds % 60;

        return String(hours).padStart(2, "0") + ":" +
               String(minutes).padStart(2, "0") + ":" +
               String(remainingSeconds).padStart(2, "0");
    }

    function updateTimer() {
        display.textContent = formatTime(getElapsedTime());

        if (startTime !== null){
            toggleButton.textContent = "Pause";
            toggleButton.classList.add("running");
            status.textContent = "Timer running";
        }else{
            toggleButton.textContent = "Start";
            toggleButton.classList.remove("running");

            if (elapsedTime > 0){
                status.textContent = "Timer paused";
            } else{
                status.textContent = "Ready to start";
            }
        }
    }

    async function startTimer() {
        if (startTime !== null) {
            return;
        }

        startTime = Date.now();

        updateTimer();
        await saveTimer();
    }

    async function pauseTimer() {
        if (startTime === null) {
            return;
        }

        passedTime += Date.now() - startTime;
        startTime = null;

        updateTimer();
        await saveTimer();
    }

    async function resetTimer() {
        startTime = null;
        passedTime = 0;

        updateTimer();
        await saveTimer();
    }

    await loadTimer();

    toggleButton.addEventListener("click", async () => {
        if(startTime === null) {
            await startTimer();
        }else {
            await pauseTimer();
        }
    });
    resetButton.addEventListener("click", resetTimer);

    setInterval(updateTimer, 100);
});