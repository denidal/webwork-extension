const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const script = readFileSync(join(__dirname, "../extension/study/question-stats.js"), "utf8");

function createStudySession() {
    const records = {};
    const submissionMarkers = new Map();
    let submit;
    let stats;

    function element() {
        return {
            children: [],
            append(...children) { this.children.push(...children); },
            replaceChildren(...children) { this.children = children; },
            addEventListener() {}
        };
    }

    async function openQuestion(at, { problem = 4, correct = false } = {}) {
        const form = {
            querySelector: () => ({ value: "student" }),
            addEventListener: (type, listener) => {
                assert.equal(type, "submit");
                submit = listener;
            }
        };

        // Each results page runs a fresh content script with the same browser storage.
        stats = runInNewContext(script + "\nstudyQuestionStats", {
            document: {
                querySelector: selector => selector.startsWith("form#") ? form : null,
                createElement: element
            },
            location: { pathname: "/webwork2/CPEN/Assignment0/" + problem + "/" },
            Date: { now: () => at },
            navigator: { locks: { request: async (key, update) => update() } },
            sessionStorage: {
                getItem: key => submissionMarkers.get(key),
                setItem: (key, value) => submissionMarkers.set(key, value),
                removeItem: key => submissionMarkers.delete(key)
            },
            chrome: {
                storage: {
                    local: {
                        get: async key => key ? { [key]: records[key] } : { ...records },
                        set: async changes => Object.assign(records, changes)
                    },
                    onChanged: { addListener() {} }
                }
            }
        });
        await stats.track(() => correct);
    }

    return {
        records,
        openQuestion,
        submit(name = "submitAnswers") { submit({ submitter: { name } }); },
        async render() {
            const elements = new Map([
                ["#studyQuestionList", element()],
                ["#studyQuestionStatus", element()],
                ["#refreshStudyQuestions", element()]
            ]);
            stats.mount({ querySelector: selector => elements.get(selector) });
            await new Promise(resolve => setImmediate(resolve));
            return elements.get("#studyQuestionList").children;
        }
    };
}

test("saves attempts and elapsed time across page loads while Study is closed", async () => {
    const session = createStudySession();
    await session.openQuestion(1000);
    const key = Object.keys(session.records)[0];

    session.submit("previewAnswers");
    await session.openQuestion(3000);
    assert.equal(session.records[key].attempts, 0);

    session.submit();
    await session.openQuestion(5000);
    assert.equal(session.records[key].attempts, 1);
    assert.equal(session.records[key].completedAt, undefined);

    await session.openQuestion(8000);
    assert.equal(session.records[key].attempts, 1);
    await session.openQuestion(9000, { problem: 5 });
    await session.openQuestion(17000);
    session.submit();
    await session.openQuestion(19000, { correct: true });
    assert.equal(session.records[key].attempts, 2);
    assert.equal(session.records[key].startedAt, 1000);
    assert.equal(session.records[key].completedAt, 17000);
    assert.equal(Object.values(session.records).find(record => record.problem === "5").attempts, 0);

    await session.openQuestion(21000, { correct: true });
    assert.equal(session.records[key].attempts, 2);
    assert.equal(session.records[key].completedAt, 17000);
    const [row] = await session.render();
    const [[label, details], badge] = [row.children[0].children, row.children[1]];
    assert.equal(label.textContent, "Assignment0 #4");
    assert.match(details.textContent, /Tracked attempts: 2.*Time to complete: 16s/);
    assert.equal(badge.textContent, "Completed");
});

test("skips questions that are already correct on the first visit", async () => {
    const session = createStudySession();
    await session.openQuestion(1000, { correct: true });
    assert.deepEqual(session.records, {});
});

test("shows the saved time for older completed records without an attempt count", async () => {
    const session = createStudySession();
    await session.openQuestion(1000, { correct: true });
    session.records["wwStudyQuestion:older"] = {
        course: "CPEN", assignment: "Older", problem: "3", startedAt: 1000, completedAt: 5000
    };
    const [row] = await session.render();
    assert.match(row.children[0].children[1].textContent, /Tracked attempts: —.*Time to complete: 4s/);
});

