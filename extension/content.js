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

})();