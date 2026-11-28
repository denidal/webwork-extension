(() => {
    const panel = document.getElementById("tab-leaderboard");
    const join = document.getElementById("leaderboardJoin");
    const controls = document.getElementById("leaderboardControls");
    const member = document.getElementById("leaderboardMember");
    const status = document.getElementById("leaderboardStatus");
    const assignment = document.getElementById("leaderboardAssignment");
    const standings = document.getElementById("leaderboardStandings");

    async function ask(action, details = {}) {
        const response = await chrome.runtime.sendMessage({
            type: `leaderboard:${action}`, ...details
        });
        if (response.error) throw new Error(response.error);
        return response.data;
    }

    function setMember(username) {
        join.hidden = Boolean(username);
        controls.hidden = !username;
        member.textContent = username ? `Joined as ${username}` : "";
        if (!username) {
            standings.hidden = true;
            standings.tBodies[0].replaceChildren();
            assignment.textContent = "";
        }
    }

    function duration(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor(seconds / 60) % 60;
        return [hours ? `${hours}h` : "", minutes ? `${minutes}m` : "", `${seconds % 60}s`]
            .filter(Boolean).join(" ");
    }

    async function refresh() {
        standings.hidden = true;
        assignment.textContent = "";
        standings.tBodies[0].replaceChildren();
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const data = await ask("standings", { url: tab?.url });
        if (!data) {
            status.textContent = "Open a WeBWorK assignment to see its leaderboard.";
            return;
        }
        assignment.textContent = data.assignment;
        data.rows.forEach((entry, index) => {
            const row = standings.tBodies[0].insertRow();
            const username = document.createElement("th");
            username.scope = "row";
            username.textContent = entry.username;
            row.insertCell().textContent = index + 1;
            row.append(username);
            row.insertCell().textContent = entry.completed;
            row.insertCell().textContent = entry.attempts;
            row.insertCell().textContent = duration(entry.milliseconds);
        });
        standings.hidden = !data.rows.length;
        status.textContent = data.rows.length ? "" : "No activity recorded for this assignment yet.";
    }

    async function run(action) {
        if (panel.getAttribute("aria-busy") === "true") return;
        panel.setAttribute("aria-busy", "true");
        status.textContent = "Loading…";
        const inputs = panel.querySelectorAll("input, button");
        inputs.forEach(input => { input.disabled = true; });
        try {
            await action();
        } catch (error) {
            status.textContent = error.message;
        } finally {
            panel.removeAttribute("aria-busy");
            inputs.forEach(input => { input.disabled = false; });
        }
    }

    document.querySelector('[data-tab="tab-leaderboard"]').addEventListener("click", () => {
        run(async () => {
            const username = await ask("status");
            setMember(username);
            if (username) await refresh();
            else status.textContent = "";
        });
    });
    join.addEventListener("submit", event => {
        event.preventDefault();
        const username = join.elements.username.value.trim();
        run(async () => {
            setMember(await ask("join", { username }));
            join.reset();
            await refresh();
        });
    });
    document.getElementById("leaderboardRefresh").addEventListener("click", () => run(refresh));
    document.getElementById("leaderboardLeave").addEventListener("click", () => {
        run(async () => {
            await ask("leave");
            setMember(null);
            status.textContent = "You left the leaderboard. Your leaderboard stats were deleted.";
        });
    });
})();
