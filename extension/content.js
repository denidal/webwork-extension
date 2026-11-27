(() => {
    "use strict";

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
    // QUESTION COMPLETION & DIFFICULTY TRACKER
    // ==========================================

    const RECORD_API_URL = "http://127.0.0.1:8000/statistics/record";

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

})();