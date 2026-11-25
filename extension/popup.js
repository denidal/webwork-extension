
const previewToggle = document.getElementById("enabled");
const protectionToggle = document.getElementById("protectionEnabled");
const panelToggle = document.getElementById("floatingPanelEnabled");

const sessionStatus = document.getElementById("sessionStatus");
const saveButton = document.getElementById("saveAnswers");
const restoreButton = document.getElementById("restoreAnswers");

const STATUS_KEY = "wwlpProtectionStatus";

let activeTabId = null;
let connected = false;

// ==========================================
// LOAD SETTINGS
// ==========================================

chrome.storage.local.get(
    [
        "previewEnabled",
        "protectionEnabled",
        "floatingPanelEnabled"
    ],
    result => {
        previewToggle.checked =
            result.previewEnabled === undefined
                ? true
                : result.previewEnabled;

        protectionToggle.checked =
            result.protectionEnabled === undefined
                ? true
                : result.protectionEnabled;

        panelToggle.checked =
            result.floatingPanelEnabled === undefined
                ? true
                : result.floatingPanelEnabled;
    }
);

// ==========================================
// SAVE SETTINGS
// ==========================================

previewToggle.addEventListener("change", () => {
    chrome.storage.local.set({
        previewEnabled: previewToggle.checked
    });
});

protectionToggle.addEventListener("change", () => {
    chrome.storage.local.set({
        protectionEnabled: protectionToggle.checked
    });
});

panelToggle.addEventListener("change", () => {
    chrome.storage.local.set({
        floatingPanelEnabled: panelToggle.checked
    });
});

// ==========================================
// STATUS DISPLAY
// ==========================================

function displayStatus(message) {
    sessionStatus.textContent = message;
}

function setControlsEnabled(enabled) {
    saveButton.disabled = !enabled;
    restoreButton.disabled = !enabled;
}

// ==========================================
// SEND COMMANDS TO THE ACTIVE TAB
// ==========================================

function sendCommand(action) {
    if (!connected || activeTabId === null) {
        displayStatus("Open a WeBWorK question page first.");
        return;
    }

    chrome.tabs.sendMessage(
        activeTabId,
        { action },
        response => {
            if (chrome.runtime.lastError) {
                connected = false;
                setControlsEnabled(false);

                displayStatus(
                    "Connection lost. Refresh the WeBWorK page."
                );
                return;
            }

            if (response && response.message) {
                displayStatus(response.message);

                // A successful manual save means a snapshot exists.
                if (
                    action === "SAVE_ANSWERS_NOW" &&
                    response.ok
                ) {
                    restoreButton.disabled = false;
                }
            }
        }
    );
}

// ==========================================
// CHECK THE ACTIVE TAB
// ==========================================

function checkActiveTab() {
    setControlsEnabled(false);

    displayStatus(
        "Checking for an open WeBWorK question..."
    );

    chrome.tabs.query(
        { active: true, currentWindow: true },
        tabs => {
            const tab = tabs[0];

            if (!tab || !tab.id || !tab.url) {
                displayStatus(
                    "Could not identify the active tab."
                );
                return;
            }

            const isWeBWorK =
                tab.url.startsWith(
                    "https://webwork.elearning.ubc.ca/webwork2/"
                );

            if (!isWeBWorK) {
                displayStatus(
                    "Open a WeBWorK question page to use answer protection."
                );
                return;
            }

            activeTabId = tab.id;

            chrome.tabs.sendMessage(
                activeTabId,
                { action: "GET_STATUS" },
                response => {
                    if (chrome.runtime.lastError || !response) {
                        connected = false;
                        setControlsEnabled(false);

                        displayStatus(
                            "WeBWorK page found, but protection could not connect. Refresh the question page."
                        );
                        return;
                    }

                    connected = true;

                    if (response.answerCount === 0) {
                        setControlsEnabled(false);

                        displayStatus(
                            "This page does not appear to contain answer fields."
                        );
                        return;
                    }

                    setControlsEnabled(true);

                    restoreButton.disabled =
                        !response.hasBackup;

                    if (response.hasBackup) {
                        const savedTime =
                            new Date(
                                response.manualSavedAt
                            ).toLocaleTimeString();

                        displayStatus(
                            "Connected. " +
                            response.answerCount +
                            " answer fields found. Manual snapshot saved at " +
                            savedTime + "."
                        );
                    } else {
                        displayStatus(
                            "Connected. " +
                            response.answerCount +
                            " answer fields found. No manual snapshot exists yet."
                        );
                    }
                }
            );
        }
    );
}

// ==========================================
// BUTTON ACTIONS
// ==========================================

saveButton.addEventListener("click", () => {
    sendCommand("SAVE_ANSWERS_NOW");
});

restoreButton.addEventListener("click", () => {
    sendCommand("RESTORE_ANSWERS");
});

// ==========================================
// UPDATE STATUS WHEN THE PAGE SAVES
// ==========================================

chrome.storage.onChanged.addListener(
    (changes, area) => {
        if (
            area === "local" &&
            changes[STATUS_KEY]
        ) {
            const status =
                changes[STATUS_KEY].newValue;

            if (status && status.message) {
                displayStatus(status.message);
            }
        }
    }
);

// ==========================================
// INITIALIZE
// ==========================================

checkActiveTab();