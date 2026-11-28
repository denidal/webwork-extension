const API_BASE_URL = "https://webwork-extension.onrender.com";

const previewToggle = document.getElementById("enabled");
const protectionToggle = document.getElementById("protectionEnabled");
const panelToggle = document.getElementById("floatingPanelEnabled");

const sessionStatus = document.getElementById("sessionStatus");
const saveButton = document.getElementById("saveAnswers");
const restoreButton = document.getElementById("restoreAnswers");

const STATUS_KEY = "wwlpProtectionStatus";

// Add near the top of popup.js
const dockRoot = document.currentScript?.getRootNode?.();
const uiRoot =
  dockRoot && dockRoot.host
    ? dockRoot
    : document;

const $ = (id) => uiRoot.getElementById(id) || document.getElementById(id);
const $$ = (sel) => Array.from(uiRoot.querySelectorAll(sel));

let activeTabId = null;
let connected = false;
let calcMounted = false;

// ==========================================
// CALCULATOR (WWCalcUI)
// ==========================================

function initCalculator() {
    const appEl = $("app");
    if (!appEl || typeof WWCalcUI === "undefined") return;

    if (!calcMounted) {
        const targetHead = uiRoot === document ? document.head : uiRoot;
        const style = document.createElement("style");
        style.textContent = WWCalcUI.CSS;
        targetHead.append(style);

        WWCalcUI.mount(appEl).focus();
        calcMounted = true;
    } else {
        appEl.querySelector("input, button, [tabindex]")?.focus();
    }
}

// ==========================================
// TAB SWITCHING
// ==========================================

function setupTabs() {
    const buttons = document.querySelectorAll(".tab-btn");
    const panels = document.querySelectorAll(".tab-panel");

    if (!buttons.length || !panels.length) return;

    function selectTab(tabId) {
        buttons.forEach(btn => {
            btn.classList.toggle("active", btn.dataset.tab === tabId);
        });

        panels.forEach(panel => {
            const active = panel.id === tabId;
            panel.classList.toggle("active", active);
            panel.style.display = active ? "block" : "none";
        });

        if (tabId === "tab-calc") {
            initCalculator();
        }
    }

    buttons.forEach(btn => {
        btn.addEventListener("click", () => {
            if (btn.dataset.tab) {
                selectTab(btn.dataset.tab);
            }
        });
    });

    const defaultTab =
        document.querySelector(".tab-btn.active")?.dataset.tab ||
        panels[0].id;
    selectTab(defaultTab);
}

setupTabs();

// ==========================================
// PDF EXTRACTOR (FASTAPI /extract-questions)
// ==========================================

const pdfFileInput = document.getElementById("pdfFileInput");
const extractPdfBtn = document.getElementById("extractPdfBtn");
const clearPdfBtn = document.getElementById("clearPdfBtn");
const pdfExtractStatus = document.getElementById("pdfExtractStatus");
const pdfExtractOutput = document.getElementById("pdfExtractOutput");

const PDF_API_URL = `${API_BASE_URL}/extract-questions`;

pdfFileInput?.addEventListener("change", () => {
    const file = pdfFileInput.files?.[0];
    if (pdfExtractStatus) {
        pdfExtractStatus.textContent = file
            ? `Selected: ${file.name}`
            : "No PDF selected.";
    }
});

extractPdfBtn?.addEventListener("click", async () => {
    const file = pdfFileInput?.files?.[0];
    if (!file) {
        if (pdfExtractStatus) {
            pdfExtractStatus.textContent = "Please choose a PDF file first.";
        }
        return;
    }

    if (pdfExtractStatus) {
        pdfExtractStatus.textContent = "Generating practice_questions.pdf...";
    }
    if (extractPdfBtn) {
        extractPdfBtn.disabled = true;
    }

    try {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch(PDF_API_URL, {
            method: "POST",
            body: formData
        });

        if (!res.ok) {
            throw new Error(`Server returned ${res.status}`);
        }

        const pdfBlob = await res.blob();
        const downloadUrl = URL.createObjectURL(pdfBlob);

        const link = document.createElement("a");
        link.href = downloadUrl;
        link.download = "practice_questions.pdf";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(downloadUrl);

        if (pdfExtractStatus) {
            pdfExtractStatus.textContent = "Done! Downloaded practice_questions.pdf.";
        }
        if (pdfExtractOutput) {
            pdfExtractOutput.value =
                `Generated practice_questions.pdf from "${file.name}" (${(pdfBlob.size / 1024).toFixed(1)} KB).`;
        }
    } catch (err) {
        if (pdfExtractStatus) {
            pdfExtractStatus.textContent =
                `Extraction failed: ${err.message}. Check that the Render backend is awake and reachable.`;
        }
    } finally {
        if (extractPdfBtn) {
            extractPdfBtn.disabled = false;
        }
    }
});

clearPdfBtn?.addEventListener("click", () => {
    if (pdfFileInput) pdfFileInput.value = "";
    if (pdfExtractOutput) pdfExtractOutput.value = "";
    if (pdfExtractStatus) pdfExtractStatus.textContent = "No PDF selected.";
});

// ==========================================
// QUESTION STATISTICS
// ==========================================

const refreshStatsBtn = document.getElementById("refreshStatsBtn");
const statsStatus = document.getElementById("statsStatus");
const statsList = document.getElementById("statsList");

const STATS_API_URL = `${API_BASE_URL}/statistics`;

async function loadStatistics() {
    if (!statsStatus || !statsList) return;
    statsStatus.textContent = "Loading statistics...";
    statsList.innerHTML = "";

    try {
        const res = await fetch(STATS_API_URL);
        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        const data = await res.json();
        const questions = Array.isArray(data.questions) ? data.questions : [];

        if (!questions.length) {
            statsStatus.textContent = "No question completions recorded yet.";
            return;
        }

        statsStatus.textContent = `Showing ${questions.length} question(s):`;
        questions.forEach(q => {
            const item = document.createElement("div");
            item.className = "stat-item";
            item.innerHTML = `
                <div>
                    <strong>${q.question_id}</strong>
                    <div class="stat-meta">
                        Avg attempts: ${q.avg_attempts.toFixed(1)} · Avg time: ${q.avg_time.toFixed(0)}s · Users: ${q.correct_users}
                    </div>
                </div>
                <span class="badge badge-${q.difficulty}">${q.difficulty}</span>
            `;
            statsList.appendChild(item);
        });
    } catch (err) {
        statsStatus.textContent = `Could not load stats: ${err.message}`;
    }
}

refreshStatsBtn?.addEventListener("click", loadStatistics);
document.querySelector('[data-tab="tab-stats"]')?.addEventListener("click", loadStatistics);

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
        if (previewToggle) {
            previewToggle.checked =
                result.previewEnabled === undefined
                    ? true
                    : result.previewEnabled;
        }

        if (protectionToggle) {
            protectionToggle.checked =
                result.protectionEnabled === undefined
                    ? true
                    : result.protectionEnabled;
        }

        if (panelToggle) {
            panelToggle.checked =
                result.floatingPanelEnabled === undefined
                    ? true
                    : result.floatingPanelEnabled;
        }
    }
);

// ==========================================
// SAVE SETTINGS
// ==========================================

previewToggle?.addEventListener("change", () => {
    chrome.storage.local.set({
        previewEnabled: previewToggle.checked
    });
});

protectionToggle?.addEventListener("change", () => {
    chrome.storage.local.set({
        protectionEnabled: protectionToggle.checked
    });
});

panelToggle?.addEventListener("change", () => {
    chrome.storage.local.set({
        floatingPanelEnabled: panelToggle.checked
    });
});

// ==========================================
// STATUS DISPLAY
// ==========================================

function displayStatus(message) {
    if (sessionStatus) {
        sessionStatus.textContent = message;
    }
}

function setControlsEnabled(enabled) {
    if (saveButton) saveButton.disabled = !enabled;
    if (restoreButton) restoreButton.disabled = !enabled;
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

                if (
                    action === "SAVE_ANSWERS_NOW" &&
                    response.ok &&
                    restoreButton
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

                    if (restoreButton) {
                        restoreButton.disabled = !response.hasBackup;
                    }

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

saveButton?.addEventListener("click", () => {
    sendCommand("SAVE_ANSWERS_NOW");
});

restoreButton?.addEventListener("click", () => {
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
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.wwCalcOpen?.newValue === true) {
        window.close();
    }
});

// ==========================================
// LEADERBOARD
// ==========================================

const leaderboardJoinForm = $("leaderboardJoin");
const leaderboardUsernameInput = $("leaderboardUsername");
const leaderboardControls = $("leaderboardControls");
const leaderboardMemberEl = $("leaderboardMember");
const leaderboardRefreshBtn = $("leaderboardRefresh");
const leaderboardLeaveBtn = $("leaderboardLeave");
const leaderboardStatusEl = $("leaderboardStatus");
const leaderboardStandingsTable = $("leaderboardStandings");
const leaderboardAssignmentCaption = $("leaderboardAssignment");
const leaderboardStandingsBody = leaderboardStandingsTable?.querySelector("tbody");

let activeTabUrl = null;

function sendLeaderboardMessage(payload) {
    return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(payload, response => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
                return;
            }
            if (response?.error) {
                reject(new Error(response.error));
                return;
            }
            resolve(response?.data);
        });
    });
}

function getActiveTabUrl() {
    return new Promise(resolve => {
        chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
            const url = tabs?.[0]?.url || activeTabUrl || null;
            if (url) activeTabUrl = url;
            resolve(url);
        });
    });
}

function setLeaderboardStatus(msg) {
    if (leaderboardStatusEl) {
        leaderboardStatusEl.textContent = msg;
    }
}

function renderLeaderboardStandings(data) {
    if (!leaderboardStandingsTable || !leaderboardStandingsBody) return;
    leaderboardStandingsBody.innerHTML = "";

    if (!data || !Array.isArray(data.rows) || !data.rows.length) {
        leaderboardStandingsTable.hidden = true;
        setLeaderboardStatus("No standings recorded for this assignment yet.");
        return;
    }

    if (leaderboardAssignmentCaption) {
        leaderboardAssignmentCaption.textContent = data.assignment
            ? `Assignment: ${data.assignment}`
            : "Standings";
    }

    data.rows.forEach((row, idx) => {
        const tr = document.createElement("tr");
        const minutes = Math.round((row.milliseconds || 0) / 60000);
        tr.innerHTML = `
            <td>${idx + 1}</td>
            <td>${row.username}</td>
            <td>${row.completed ?? 0}</td>
            <td>${row.attempts ?? 0}</td>
            <td>${minutes}m</td>
        `;
        leaderboardStandingsBody.appendChild(tr);
    });

    leaderboardStandingsTable.hidden = false;
}

async function refreshLeaderboard() {
    if (!leaderboardStatusEl) return;
    setLeaderboardStatus("Loading leaderboard...");
    if (leaderboardStandingsTable) leaderboardStandingsTable.hidden = true;

    try {
        const username = await sendLeaderboardMessage({ type: "leaderboard:status" });
        const joined = Boolean(username);

        if (leaderboardJoinForm) leaderboardJoinForm.hidden = joined;
        if (leaderboardControls) leaderboardControls.hidden = !joined;
        if (leaderboardMemberEl) {
            leaderboardMemberEl.textContent = joined ? `Joined as ${username}` : "";
        }

        if (!joined) {
            setLeaderboardStatus("Pick a nickname above to join the leaderboard.");
            return;
        }

        const currentUrl = await getActiveTabUrl();
        if (!currentUrl || !currentUrl.startsWith("https://webwork.elearning.ubc.ca/webwork2/")) {
            setLeaderboardStatus("Open a WeBWorK assignment or question tab to view standings.");
            return;
        }

        const standings = await sendLeaderboardMessage({
            type: "leaderboard:standings",
            url: currentUrl
        });
        setLeaderboardStatus("");
        renderLeaderboardStandings(standings);
    } catch (err) {
        setLeaderboardStatus(`Could not load leaderboard: ${err.message}`);
    }
}

leaderboardJoinForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const username = leaderboardUsernameInput?.value.trim();
    if (!username) {
        setLeaderboardStatus("Please enter a valid nickname.");
        return;
    }
    const submitBtn = leaderboardJoinForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
        await sendLeaderboardMessage({ type: "leaderboard:join", username });
        if (leaderboardUsernameInput) leaderboardUsernameInput.value = "";
        await refreshLeaderboard();
    } catch (err) {
        setLeaderboardStatus(`Join failed: ${err.message}`);
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

leaderboardLeaveBtn?.addEventListener("click", async () => {
    leaderboardLeaveBtn.disabled = true;
    try {
        await sendLeaderboardMessage({ type: "leaderboard:leave" });
        await refreshLeaderboard();
    } catch (err) {
        setLeaderboardStatus(`Leave failed: ${err.message}`);
    } finally {
        leaderboardLeaveBtn.disabled = false;
    }
});

leaderboardRefreshBtn?.addEventListener("click", refreshLeaderboard);
document.querySelector('[data-tab="tab-leaderboard"]')?.addEventListener("click", refreshLeaderboard);

// ==========================================
// INITIALIZE
// ==========================================

checkActiveTab();