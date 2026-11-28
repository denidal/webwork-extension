(() => {
    "use strict";

    const API_BASE_URL = "https://webwork-extension.onrender.com";

    // Load KaTeX CSS directly from the Chrome extension.
    const katexStylesheet = document.createElement("link");

    katexStylesheet.rel = "stylesheet";
    katexStylesheet.href = chrome.runtime.getURL("katex.min.css");

    document.head.appendChild(katexStylesheet);

    const PANEL = "wwlp-panel";
    const SELECTOR =
        'input[type="text"], input:not([type]), textarea';

    let enabled = true;

    // Convert common WeBWorK-style mathematical input into LaTeX.
    function toLatex(input) {
        let s = input.trim();

        if (!s) return "";

        // Convert common mathematical words into symbols.
        const symbols = {
            infinity: "\\infty",
            inf: "\\infty",
            pi: "\\pi",
            theta: "\\theta",
            alpha: "\\alpha",
            beta: "\\beta",
            gamma: "\\gamma"
        };

        for (const [word, symbol] of Object.entries(symbols)) {
            s = s.replace(
                new RegExp("\\b" + word + "\\b", "gi"),
                symbol
            );
        }

        // Convert square roots: sqrt(x) -> \sqrt{x}
        s = s.replace(
            /sqrt\(([^()]*)\)/gi,
            "\\sqrt{$1}"
        );

        // Convert powers: x^2 -> x^{2}
        s = s.replace(
            /\^([A-Za-z0-9]+)/g,
            "^{$1}"
        );

        // Convert multiplication: 2*x -> 2 \cdot x
        s = s.replace(/\*/g, " \\cdot ");

        // Convert simple fractions: 7/5 -> \frac{7}{5}
        // Also supports expressions in parentheses, e.g. (x+1)/2.
        s = s.replace(
            /(\([^()]+\)|[A-Za-z0-9.]+)\s*\/\s*(\([^()]+\)|[A-Za-z0-9.]+)/g,
            "\\frac{$1}{$2}"
        );

        // Convert common functions: sin(x) -> \sin(x)
        s = s.replace(
            /\b(sin|cos|tan|ln|log|exp)\(([^()]*)\)/gi,
            "\\$1\\left($2\\right)"
        );

        return s;
    }

    // Determine whether a field is a WeBWorK answer field.
    function isAnswerField(field) {
        if (
            !(field instanceof HTMLInputElement ||
              field instanceof HTMLTextAreaElement)
        ) {
            return false;
        }

        if (field.disabled || field.readOnly) {
            return false;
        }

        const info =
            `${field.name || ""} ${field.id || ""} ${field.className || ""}`;

        return /answer|ans|math/i.test(info) ||
            !!field.closest("#answers, #problem, .problem-content");
    }

    // Render the mathematical preview using local KaTeX.
    function renderMathPreview(field, target) {
        const latex = toLatex(field.value || "");

        if (!latex) {
            target.replaceChildren();
            return;
        }

        if (typeof katex === "undefined") {
            console.error(
                "[WeBWorK Preview] KaTeX has not loaded."
            );
            target.textContent = "Math renderer unavailable";
            return;
        }

        try {
            katex.render(latex, target, {
                throwOnError: false,
                displayMode: false,
                strict: "ignore"
            });
        } catch (error) {
            console.error(
                "[WeBWorK Preview] KaTeX rendering error:",
                error
            );
            target.textContent = "Could not render expression";
        }
    }

    // Update the preview when the answer changes.
    function update(field, panel) {
        if (!enabled) return;

        const target = panel.querySelector(".wwlp-math");

        if (target) {
            renderMathPreview(field, target);
        }
    }

    // Attach a preview panel beneath an answer field.
    function attach(field) {
        if (
            field.dataset.wwlpAttached === "true" ||
            !isAnswerField(field)
        ) {
            return;
        }

        field.dataset.wwlpAttached = "true";

        const panel = document.createElement("div");
        panel.className = PANEL;

        const math = document.createElement("div");
        math.className = "wwlp-math";

        panel.appendChild(math);

        // Insert the preview after the entire WeBWorK answer container,
        // rather than inside its horizontal flex layout.
        const answerContainer = field.closest(".mv-container");

        if (answerContainer) {
            answerContainer.insertAdjacentElement("afterend", panel);
        } else {
            field.insertAdjacentElement("afterend", panel);
        }

        field.addEventListener("input", () => {
            update(field, panel);
        });

        field.addEventListener("change", () => {
            update(field, panel);
        });

        update(field, panel);
    }

    // Find answer fields on the page.
    function scan(root = document) {
        if (!enabled) return;

        if (root.matches?.(SELECTOR)) {
            attach(root);
        }

        root.querySelectorAll?.(SELECTOR).forEach(attach);
    }

    // Apply the ON/OFF setting.
    function applyEnabledState() {
        document.querySelectorAll("." + PANEL).forEach(panel => {
            panel.hidden = !enabled;
        });

        if (enabled) {
            scan();
        }
    }

    // Load the saved toggle setting.
    chrome.storage.local.get(
        { previewEnabled: true },
        result => {
            enabled = result.previewEnabled !== false;
            applyEnabledState();
        }
    );

    // Listen for changes made in the popup.
    chrome.storage.onChanged.addListener((changes, area) => {
        if (
            area === "local" &&
            changes.previewEnabled
        ) {
            enabled = changes.previewEnabled.newValue !== false;
            applyEnabledState();
        }
    });

    // Detect answer fields added dynamically.
    const observer = new MutationObserver(mutations => {
        if (!enabled) return;

        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(node => {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    scan(node);
                }
            });
        });
    });

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true
    });

    // Confirm that the local KaTeX script loaded.
    console.log(
        "[WeBWorK Preview] KaTeX available:",
        typeof katex !== "undefined"
    );

    // ==========================================
    // ALWAYS-OPEN FULL POPUP DOCKED PANE
    // ==========================================

    const HOST_ID = "wwlp-full-popup-host";
    const STATS_URL = `${API_BASE_URL}/statistics`;
    const PDF_URL = `${API_BASE_URL}/extract-questions`;
    const PANE_WIDTH = 356;

    async function mountFullPopupPane() {
        if (document.getElementById(HOST_ID) || !document.body) return;

        const host = document.createElement("aside");
        host.id = HOST_ID;
        host.style.cssText = `
            position: fixed;
            top: 12px;
            right: 12px;
            width: ${PANE_WIDTH}px;
            max-width: calc(100vw - 24px);
            max-height: calc(100vh - 24px);
            overflow: hidden;
            display: flex;
            flex-direction: column;
            z-index: 2147483647;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 12px;
            box-shadow: 0 12px 32px rgba(15, 23, 42, 0.2);
        `;

        const shadow = host.attachShadow({ mode: "open" });

        const styleLink = document.createElement("link");
        styleLink.rel = "stylesheet";
        styleLink.href = chrome.runtime.getURL("popup.css");

        const extraStyle = document.createElement("style");
        extraStyle.textContent = `
            :host {
                display: block;
                background: #f8fafc;
            }
            body {
                width: 100% !important;
                min-height: 0 !important;
                padding: 10px 14px 14px !important;
                margin: 0 !important;
                background: #f8fafc !important;
                border-radius: 0 0 12px 12px;
                box-sizing: border-box;
            }
            .wwlp-dock-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 10px 14px 6px;
                background: #f1f5f9;
                border-bottom: 1px solid #e2e8f0;
            }
            .wwlp-dock-label {
                font-size: 10px;
                font-weight: 700;
                color: #64748b;
                text-transform: uppercase;
                letter-spacing: 0.06em;
            }
            .wwlp-dock-actions {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .wwlp-dock-btn {
                padding: 3px 9px;
                font-size: 11px;
                font-weight: 600;
                line-height: 1.2;
                border-radius: 6px;
                background: #ffffff;
                border: 1px solid #cbd5e1;
                color: #334155;
                cursor: pointer;
                transition: background 0.15s ease, color 0.15s ease;
            }
            .wwlp-dock-btn:hover {
                background: #e2e8f0;
                color: #0f172a;
            }
            .wwlp-dock-close {
                padding: 2px 7px;
                font-size: 13px;
                font-weight: 700;
            }
            .wwlp-dock-body {
                background: #f8fafc;
            }
            .wwlp-collapsed .wwlp-dock-body {
                display: none !important;
            }
            .wwlp-collapsed .wwlp-dock-bar {
                border-bottom: none;
                padding: 8px 12px;
            }
            .stat-item {
                transition: border-color 0.15s ease, background 0.15s ease;
            }
            .stat-item:hover {
                background: #f1f5f9 !important;
                border-color: #cbd5e1 !important;
            }
            .stats-list {
                max-height: 280px !important;
            }
            .stats-list::-webkit-scrollbar {
                width: 6px;
            }
            .stats-list::-webkit-scrollbar-thumb {
                background: #cbd5e1;
                border-radius: 999px;
            }
        `;

        const res = await fetch(chrome.runtime.getURL("popup.html"));
        const htmlText = await res.text();
        const parser = new DOMParser();
        const parsedDoc = parser.parseFromString(htmlText, "text/html");

        shadow.appendChild(styleLink);
        shadow.appendChild(extraStyle);

        const dockBar = document.createElement("div");
        dockBar.className = "wwlp-dock-bar";

        const dockLabel = document.createElement("span");
        dockLabel.className = "wwlp-dock-label";
        dockLabel.textContent = "Docked Panel";

        const dockActions = document.createElement("div");
        dockActions.className = "wwlp-dock-actions";

        const toggleCollapseBtn = document.createElement("button");
        toggleCollapseBtn.type = "button";
        toggleCollapseBtn.className = "wwlp-dock-btn";
        toggleCollapseBtn.textContent = "Minimize";

        const closePaneBtn = document.createElement("button");
        closePaneBtn.type = "button";
        closePaneBtn.className = "wwlp-dock-btn wwlp-dock-close";
        closePaneBtn.setAttribute("aria-label", "Close panel");
        closePaneBtn.title = "Close panel";
        closePaneBtn.textContent = "×";

        dockActions.append(toggleCollapseBtn, closePaneBtn);
        dockBar.append(dockLabel, dockActions);
        shadow.appendChild(dockBar);

        const dockBody = document.createElement("div");
        dockBody.className = "wwlp-dock-body";
        dockBody.style.cssText = "overflow-y: auto; flex: 1; max-height: calc(100vh - 70px);";
        Array.from(parsedDoc.body.childNodes).forEach(node => {
            dockBody.appendChild(node.cloneNode(true));
        });
        dockBody.querySelectorAll("[data-toolbar-only]").forEach(node => node.remove());
        shadow.appendChild(dockBody);

        document.body.appendChild(host);

        let isCollapsed = false;
        let isPaneEnabled = true;
        let hiddenForCalc = false;

        function syncLayoutSpacing() {
            const shouldPad =
                isPaneEnabled && !hiddenForCalc && !isCollapsed && window.innerWidth >= 1150;
            document.body.style.paddingRight = shouldPad
                ? `${PANE_WIDTH + 24}px`
                : "";
        }

        function setDockedHiddenForCalc(shouldHide) {
            if (shouldHide) {
                if (isPaneEnabled && !host.hidden) {
                    hiddenForCalc = true;
                    host.hidden = true;
                    syncLayoutSpacing();
                }
            } else if (hiddenForCalc) {
                hiddenForCalc = false;
                if (isPaneEnabled) {
                    host.hidden = false;
                    syncLayoutSpacing();
                }
            }
        }

        function turnOffDockedPane() {
            isPaneEnabled = false;
            hiddenForCalc = false;
            host.hidden = true;
            syncLayoutSpacing();
            chrome.storage.local.set({ floatingPanelEnabled: false });
        }

        toggleCollapseBtn.addEventListener("click", () => {
            isCollapsed = !isCollapsed;
            host.classList.toggle("wwlp-collapsed", isCollapsed);
            host.style.width = isCollapsed ? "220px" : `${PANE_WIDTH}px`;
            toggleCollapseBtn.textContent = isCollapsed ? "Expand" : "Minimize";
            syncLayoutSpacing();
        });

        closePaneBtn.addEventListener("click", turnOffDockedPane);

        chrome.storage.local.get({ wwCalcOpen: false }, res => {
            if (res.wwCalcOpen) {
                setDockedHiddenForCalc(true);
            }
        });

        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === "local" && changes.wwCalcOpen) {
                setDockedHiddenForCalc(Boolean(changes.wwCalcOpen.newValue));
            }
        });

        window.addEventListener("resize", syncLayoutSpacing);

        wireDockedPopupEvents(shadow, host, visible => {
            isPaneEnabled = visible;
            host.hidden = !visible || hiddenForCalc;
            syncLayoutSpacing();
        });
    }

    function wireDockedPopupEvents(shadow, host, onVisibilityChange) {
        const q = selector => shadow.querySelector(selector);
        const qAll = selector => Array.from(shadow.querySelectorAll(selector));

        // Tab switching
        const tabButtons = qAll(".tab-btn");
        const tabPanels = qAll(".tab-panel");

        function selectTab(tabId) {
            tabButtons.forEach(btn => {
                btn.classList.toggle("active", btn.dataset.tab === tabId);
            });
            tabPanels.forEach(panel => {
                panel.classList.toggle("active", panel.id === tabId);
            });
        }

        tabButtons.forEach(btn => {
            btn.addEventListener("click", () => {
                if (btn.dataset.tab) selectTab(btn.dataset.tab);
            });
        });

        const defaultTab =
            tabButtons.find(b => b.classList.contains("active"))?.dataset.tab ||
            tabPanels[0]?.id;
        if (defaultTab) selectTab(defaultTab);

        // Manual answer snapshot buttons
        const saveAnswersBtn = q("#saveAnswers");
        const restoreAnswersBtn = q("#restoreAnswers");
        const sessionStatus = q("#sessionStatus");

        function sendDockedSessionCommand(action) {
            document.dispatchEvent(
                new CustomEvent("wwlp-session-command", {
                    detail: { action }
                })
            );
        }

        saveAnswersBtn?.addEventListener("click", () => {
            sendDockedSessionCommand("SAVE_ANSWERS_NOW");
        });

        restoreAnswersBtn?.addEventListener("click", () => {
            sendDockedSessionCommand("RESTORE_ANSWERS");
        });

        chrome.storage.onChanged.addListener((changes, area) => {
            if (
                area === "local" &&
                changes.wwlpProtectionStatus &&
                sessionStatus
            ) {
                sessionStatus.textContent =
                    changes.wwlpProtectionStatus.newValue?.message || "";
            }
        });

        // Toggle switches synced with chrome.storage.local
        const previewToggle = q("#enabled");
        const protectionToggle = q("#protectionEnabled");
        const panelToggle = q("#floatingPanelEnabled");

        chrome.storage.local.get(
            ["previewEnabled", "protectionEnabled", "floatingPanelEnabled"],
            result => {
                if (previewToggle) {
                    previewToggle.checked =
                        result.previewEnabled === undefined ? true : result.previewEnabled;
                }
                if (protectionToggle) {
                    protectionToggle.checked =
                        result.protectionEnabled === undefined ? true : result.protectionEnabled;
                }
                const paneVisible =
                    result.floatingPanelEnabled === undefined
                        ? true
                        : result.floatingPanelEnabled;
                if (panelToggle) panelToggle.checked = paneVisible;
                onVisibilityChange(paneVisible);
            }
        );

        previewToggle?.addEventListener("change", () => {
            chrome.storage.local.set({ previewEnabled: previewToggle.checked });
        });

        protectionToggle?.addEventListener("change", () => {
            chrome.storage.local.set({ protectionEnabled: protectionToggle.checked });
        });

        panelToggle?.addEventListener("change", () => {
            chrome.storage.local.set({ floatingPanelEnabled: panelToggle.checked });
        });

        chrome.storage.onChanged.addListener((changes, area) => {
            if (area !== "local") return;
            if (changes.floatingPanelEnabled) {
                const visible = changes.floatingPanelEnabled.newValue !== false;
                if (panelToggle) panelToggle.checked = visible;
                onVisibilityChange(visible);
            }
        });

        // Stats tab loader
        const refreshStatsBtn = q("#refreshStatsBtn");
        const statsStatus = q("#statsStatus");
        const statsList = q("#statsList");

        async function loadStats() {
            if (!statsStatus || !statsList) return;
            statsStatus.textContent = "Loading statistics...";
            statsList.innerHTML = "";
            try {
                const r = await fetch(STATS_URL);
                if (!r.ok) throw new Error(`Server returned ${r.status}`);
                const data = await r.json();
                const questions = Array.isArray(data.questions) ? data.questions : [];
                if (!questions.length) {
                    statsStatus.textContent = "No question completions recorded yet.";
                    return;
                }
                statsStatus.textContent = `Showing ${questions.length} question(s):`;
                questions.forEach(itemData => {
                    const row = document.createElement("div");
                    row.className = "stat-item";
                    row.innerHTML = `
                        <div>
                            <strong>${itemData.question_id}</strong>
                            <div class="stat-meta">
                                Avg attempts: ${Number(itemData.avg_attempts).toFixed(1)} · Avg time: ${Math.round(Number(itemData.avg_time))}s · Users: ${itemData.correct_users}
                            </div>
                        </div>
                        <span class="badge badge-${itemData.difficulty}">${itemData.difficulty}</span>
                    `;
                    statsList.appendChild(row);
                });
            } catch (err) {
                statsStatus.textContent = `Could not load stats: ${err.message}`;
            }
        }

        refreshStatsBtn?.addEventListener("click", loadStats);
        q('[data-tab="tab-stats"]')?.addEventListener("click", loadStats);
        loadStats();

        // PDF extractor handler
        const pdfFileInput = q("#pdfFileInput");
        const extractPdfBtn = q("#extractPdfBtn");
        const clearPdfBtn = q("#clearPdfBtn");
        const pdfExtractStatus = q("#pdfExtractStatus");
        const pdfExtractOutput = q("#pdfExtractOutput");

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
            if (extractPdfBtn) extractPdfBtn.disabled = true;
            try {
                const formData = new FormData();
                formData.append("file", file);
                const r = await fetch(PDF_URL, { method: "POST", body: formData });
                if (!r.ok) throw new Error(`Server returned ${r.status}`);
                const blob = await r.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "practice_questions.pdf";
                shadow.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
                if (pdfExtractStatus) {
                    pdfExtractStatus.textContent = "Done! Downloaded practice_questions.pdf.";
                }
                if (pdfExtractOutput) {
                    pdfExtractOutput.value =
                        `Generated practice_questions.pdf from "${file.name}" (${(blob.size / 1024).toFixed(1)} KB).`;
                }
            } catch (err) {
                if (pdfExtractStatus) {
                    pdfExtractStatus.textContent =
                        `Extraction failed: ${err.message}. Check that the Render backend is awake and reachable.`;
                }
            } finally {
                if (extractPdfBtn) extractPdfBtn.disabled = false;
            }
        });

        clearPdfBtn?.addEventListener("click", () => {
            if (pdfFileInput) pdfFileInput.value = "";
            if (pdfExtractOutput) pdfExtractOutput.value = "";
            if (pdfExtractStatus) pdfExtractStatus.textContent = "No PDF selected.";
        });

        // Docked panel leaderboard tab
        const lbJoinForm = q("#leaderboardJoin");
        const lbUsernameInput = q("#leaderboardUsername");
        const lbControls = q("#leaderboardControls");
        const lbMember = q("#leaderboardMember");
        const lbRefreshBtn = q("#leaderboardRefresh");
        const lbLeaveBtn = q("#leaderboardLeave");
        const lbStatus = q("#leaderboardStatus");
        const lbTable = q("#leaderboardStandings");
        const lbCaption = q("#leaderboardAssignment");
        const lbTbody = lbTable?.querySelector("tbody");

        function sendLbMsg(payload) {
            return new Promise((resolve, reject) => {
                chrome.runtime.sendMessage(payload, resp => {
                    if (chrome.runtime.lastError) {
                        reject(new Error(chrome.runtime.lastError.message));
                        return;
                    }
                    if (resp?.error) {
                        reject(new Error(resp.error));
                        return;
                    }
                    resolve(resp?.data);
                });
            });
        }

        function setLbStatus(text) {
            if (lbStatus) lbStatus.textContent = text;
        }

        function renderLbStandings(data) {
            if (!lbTable || !lbTbody) return;
            lbTbody.innerHTML = "";
            if (!data || !Array.isArray(data.rows) || !data.rows.length) {
                lbTable.hidden = true;
                setLbStatus("No standings recorded for this assignment yet.");
                return;
            }
            if (lbCaption) {
                lbCaption.textContent = data.assignment ? `Assignment: ${data.assignment}` : "Standings";
            }
            data.rows.forEach((row, i) => {
                const tr = document.createElement("tr");
                const mins = Math.round((row.milliseconds || 0) / 60000);
                tr.innerHTML = `
                    <td>${i + 1}</td>
                    <td>${row.username}</td>
                    <td>${row.completed ?? 0}</td>
                    <td>${row.attempts ?? 0}</td>
                    <td>${mins}m</td>
                `;
                lbTbody.appendChild(tr);
            });
            lbTable.hidden = false;
        }

        async function refreshDockedLeaderboard() {
            if (!lbStatus) return;
            setLbStatus("Loading leaderboard...");
            if (lbTable) lbTable.hidden = true;
            try {
                const username = await sendLbMsg({ type: "leaderboard:status" });
                const joined = Boolean(username);
                if (lbJoinForm) lbJoinForm.hidden = joined;
                if (lbControls) lbControls.hidden = !joined;
                if (lbMember) lbMember.textContent = joined ? `Joined as ${username}` : "";
                if (!joined) {
                    setLbStatus("Pick a nickname above to join the leaderboard.");
                    return;
                }
                const standings = await sendLbMsg({
                    type: "leaderboard:standings",
                    url: window.location.href
                });
                if (!standings) {
                    setLbStatus("Open a WeBWorK assignment or question page to view standings.");
                    return;
                }
                setLbStatus("");
                renderLbStandings(standings);
            } catch (err) {
                setLbStatus(`Could not load leaderboard: ${err.message}`);
            }
        }

        lbJoinForm?.addEventListener("submit", async e => {
            e.preventDefault();
            const username = lbUsernameInput?.value.trim();
            if (!username) return;
            try {
                await sendLbMsg({ type: "leaderboard:join", username });
                if (lbUsernameInput) lbUsernameInput.value = "";
                await refreshDockedLeaderboard();
            } catch (err) {
                setLbStatus(`Join failed: ${err.message}`);
            }
        });

        lbLeaveBtn?.addEventListener("click", async () => {
            try {
                await sendLbMsg({ type: "leaderboard:leave" });
                await refreshDockedLeaderboard();
            } catch (err) {
                setLbStatus(`Leave failed: ${err.message}`);
            }
        });

        lbRefreshBtn?.addEventListener("click", refreshDockedLeaderboard);
        q('[data-tab="tab-leaderboard"]')?.addEventListener("click", refreshDockedLeaderboard);
    }

    mountFullPopupPane();

    // ==========================================
    // QUESTION COMPLETION & DIFFICULTY TRACKER
    // ==========================================

    const RECORD_API_URL = `${API_BASE_URL}/statistics/completions`;

    function getWeBWorKMetadata() {
        const userId =
            document.querySelector('input[name="user"]')?.value?.trim() ||
            document.querySelector('input[name="effectiveUser"]')?.value?.trim() ||
            "";

        const pathParts = window.location.pathname
            .split("/")
            .filter(Boolean);
        // Typical UBC WeBWorK URL: /webwork2/<course>/<set>/<problem>/
        const setId =
            document.querySelector('input[name="set"]')?.value?.trim() ||
            pathParts[2] ||
            "";
        const probNum =
            document.querySelector('input[name="problem"]')?.value?.trim() ||
            pathParts[3] ||
            "";

        const questionId = setId && probNum ? `${setId} #${probNum}` : probNum;

        const rawAttempts =
            document.querySelector('input[name="numAttempts"]')?.value ||
            document.querySelector('input[name="num_attempts"]')?.value;
        const attempts = rawAttempts ? parseInt(rawAttempts, 10) : 1;

        return {
            userId,
            questionId,
            attempts: Number.isFinite(attempts) && attempts > 0 ? attempts : 1
        };
    }

    function isQuestionFullyCorrect() {
        // Check WeBWorK result banner / score summary for 100% completion
        const resultSummary = document.querySelector(
            "#score_summary, .ResultsWithoutError, .ResultsWithError, #problem_result_summary"
        );
        if (!resultSummary) return false;

        const text = resultSummary.textContent || "";
        // Matches "100%" or "all of the answers are correct"
        if (/100%/.test(text) || /all of the answers are correct/i.test(text)) {
            return true;
        }

        // Fallback: check individual answer rows in #attemptResults table
        const rows = document.querySelectorAll("#attemptResults tbody tr");
        if (rows.length > 0) {
            return Array.from(rows).every(row =>
                /correct/i.test(row.textContent || "") &&
                !/incorrect/i.test(row.textContent || "")
            );
        }

        return false;
    }
    const MEMBER_STORAGE_KEY = "wwLeaderboardMember";
    const SESSION_STORAGE_PREFIX = "wwLeaderboardSession:";

    function getOrCreateQuestionSession(pathKey) {
        const key = SESSION_STORAGE_PREFIX + pathKey;
        let session = sessionStorage.getItem(key);
        if (!session) {
            session = crypto.randomUUID();
            sessionStorage.setItem(key, session);
        }
        return session;
    }

    async function trackLeaderboardQuestion(checkCompleted) {
        const parts = window.location.pathname.split("/").filter(Boolean);
        // Expect /webwork2/<course>/<set>/<problem>
        if (
            window.location.origin !== "https://webwork.elearning.ubc.ca" ||
            parts[0] !== "webwork2" ||
            parts.length < 4 ||
            !/^\d+$/.test(parts[3])
        ) {
            return;
        }

        const stored = await chrome.storage.local.get(MEMBER_STORAGE_KEY);
        const currentMember = stored[MEMBER_STORAGE_KEY];
        if (!currentMember?.id) return;

        const pathKey = parts.slice(0, 4).join("/");
        const session = getOrCreateQuestionSession(pathKey);
        const startKey = `wwlp_lb_start_${session}`;

        let startedAt = Number(sessionStorage.getItem(startKey));
        if (!startedAt) {
            startedAt = Date.now();
            sessionStorage.setItem(startKey, String(startedAt));
        }

        const { attempts } = getWeBWorKMetadata();
        const milliseconds = Math.max(0, Math.min(2147483647, Date.now() - startedAt));
        const completed = Boolean(checkCompleted?.());

        chrome.runtime.sendMessage(
            {
                type: "leaderboard:activity",
                memberId: currentMember.id,
                session,
                milliseconds,
                attempts,
                completed
            },
            () => {
                // Ignore runtime.lastError if the background worker is restarting
                void chrome.runtime.lastError;
            }
        );
    }

    async function trackQuestionCompletion() {
        const { userId, questionId, attempts } = getWeBWorKMetadata();
        if (!userId || !questionId) return;

        const timerKey = `wwlp_start_${userId}_${questionId}`;
        const sentKey = `wwlp_sent_${userId}_${questionId}`;

        // Already reported this completion from this browser
        if (localStorage.getItem(sentKey) === "true") return;

        // Start timer on first visit to this problem
        let startTime = Number(localStorage.getItem(timerKey));
        if (!startTime) {
            startTime = Date.now();
            localStorage.setItem(timerKey, String(startTime));
        }

        if (!isQuestionFullyCorrect()) return;

        const timeSpent = Math.max(
            1,
            Math.round((Date.now() - startTime) / 1000)
        );

        try {
            const res = await fetch(RECORD_API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: userId,
                    question_id: questionId,
                    attempts,
                    time_spent: timeSpent
                })
            });

            if (res.ok) {
                localStorage.setItem(sentKey, "true");
                localStorage.removeItem(timerKey);
                console.log("[WeBWorK Stats] Recorded completion:", {
                    userId,
                    questionId,
                    attempts,
                    timeSpent
                });
            }
        } catch (err) {
            console.error("[WeBWorK Stats] Failed to record completion:", err);
        }
    }

    trackQuestionCompletion();
    trackLeaderboardQuestion(isQuestionFullyCorrect);

})();