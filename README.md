# Webwork- Group <Your Group Number>

*Write this README for a classmate who is not familiar with your project or your tech stack. Don't assume they know your tools, libraries, or terminology.*

## Source Code


All of the project's source code is located in the extension folder. It is organized into four main sections: calculator, leaderboard, session, and the main extension files.

calculator/ contains the code for the three calculators integrated into the extension: the 3D graphing calculator, the 2D graphing calculator, and the scientific calculator. Each calculator is kept separate so that its functionality can be developed and maintained independently.

leaderboard/ contains the code responsible for tracking and displaying leaderboard activity. It records information such as the time users spend working on questions, the number of attempts they make, and whether they complete questions correctly. It also manages leaderboard membership, retrieves assignment standings, and communicates with the backend server to synchronize activity data. Activity is temporarily stored locally and periodically uploaded to the server. This folder essentially handles the data collection and communication that power the leaderboard feature.

session/ contains the code responsible for managing user sessions and saved answers. This includes functionality such as saving answer snapshots, restoring previously saved answers, and protecting users' work.

Main extension files sit directly inside the extension folder. These files connect the different components and manage the overall extension functionality. For example, they handle the popup interface, the docked panel, and communication between the different features.

We organized the project this way to reflect how the work was divided among the team while keeping the code modular. Each feature has its own dedicated folder, making it easier for developers to locate relevant files, work on individual components, and debug problems without unnecessarily affecting other parts of the extension. This structure also makes the project easier for new contributors to understand and maintain.

## Installation

*How does someone who wasn't involved in building the project install and run it? Write the steps for a classmate who is not familiar with your project or your tech stack: name what needs to be installed and don't skip steps. (Consider using Docker.)*

## Usage

*After the software is installed, how does someone use it? Explain what they do and what to expect, for a classmate who is not familiar with your project or your tech stack.*

## Testing

### Running the Tests

GitHub Actions runs all 20 tests automatically when someone pushes commits or
opens or updates a pull request. To see the results, open the repository's
**Actions** tab and select **Automated tests**.

To run the same tests on your computer, install Python 3.11 and Node.js 24.
Open a terminal in the project folder and run these two commands separately:

```sh
python -B -m unittest discover -s tests -v
node --test "tests/*.test.cjs"
```

You can run the tests without opening Chrome, signing in to WeBWorK, or starting
the backend.

### Testing Approach

- **Six Python tests** use a temporary SQLite database to check leaderboard
  enrollment, nickname uniqueness, assignment totals, ranking, duplicate
  uploads, and deletion when a participant leaves.
- **Fourteen JavaScript tests** simulate Chrome, WeBWorK pages, and backend
  responses. They cover leaderboard enrollment and tracking, study question
  statistics, live math previews, calculator and graphing controls, answer
  backups and session expiry, PDF downloads, and practice-mode entry and exit.

The automated suite does not verify the full extension in a signed-in Chrome
session, the deployed Render service, or the backend's PDF generation. The PDF
download test supplies a simulated server response and checks how the extension
handles it.

### Code Coverage

Line coverage measures how many executable lines the tests ran. Branch coverage
measures how many outcomes of decisions, such as the true and false sides of an
`if` statement, the tests exercised. We measured Python coverage with Coverage.py
and JavaScript coverage with Istanbul. The project totals combine the covered
and total counts from both reports and exclude test files and the bundled KaTeX
library.

| Scope | Line coverage | Branch coverage |
|---|---:|---:|
| **Entire project** | **57.30%** (1,233 / 2,152) | **50.65%** (624 / 1,232) |
| Chrome extension | 64.77% (1,193 / 1,842) | 52.53% (622 / 1,184) |
| Python backend | 12.90% (40 / 310) | 4.17% (2 / 48) |

## Known Bugs

- **Switching from a local leaderboard to Render can show “This leaderboard
  membership has expired.”** Chrome keeps the membership from the local server,
  and Render doesn't recognize it. After switching, select **Leave and delete
  stats**, then **Join** again to register on Render. Stats already saved on the
  local server stay there.

## Contributions Statement

*What did each team member contribute to the project? The statement should be complete, and every student should write their own contributions.*


## Assignment Leaderboard

Open **Leaderboard** in the docked WeBWorK panel or the Chrome toolbar popup,
choose a unique nickname, and select **Join**. Open a WeBWorK assignment or question, then select
**Refresh** to see its standings. Nicknames are unique across the backend,
regardless of capitalization. **Leave and delete stats** removes the nickname,
all its leaderboard activity, and pending uploads from this browser.

The leaderboard adds focused, visible question-page time across each assignment.
It counts distinct questions marked fully correct by WeBWorK and counts
Submit Answers and Check Answers submissions, including incorrect submissions.
Preview Answers does not count. Tracking starts after joining. The standings
sort by questions completed, then by fewer attempts and less time.

The shared FastAPI server must include the leaderboard routes. The extension
uses the existing Render backend by default. For local development, install
the dependencies with `python -m pip install -r requirements.txt`, run
`python -m uvicorn main:app`, and set `LEADERBOARD_API` in
`extension/leaderboard/background.js` to
`http://127.0.0.1:8000/leaderboard`. Load or reload the unpacked
`extension` directory in Chrome. Use separate Chrome profiles to try two
nicknames on the same board. Activity syncs about once a minute or when you
refresh standings.

The server stores leaderboard data in SQLite. Set `LEADERBOARD_DB_PATH` to
a file on persistent storage when deploying. The leaderboard uses a
browser-held membership token and hashed assignment and question identifiers.
It sends no answers or WeBWorK login details.
