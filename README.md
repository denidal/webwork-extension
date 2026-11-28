# Webwork- Group <Your Group Number>

## Source Code

All of the project's source code is located in the extension folder. It is organized into four main sections: calculator, leaderboard, session, and the main extension files.

calculator/ contains the code for the three calculators integrated into the extension: the 3D graphing calculator, the 2D graphing calculator, and the scientific calculator. Each calculator is kept separate so that its functionality can be developed and maintained independently.

leaderboard/ contains the code responsible for tracking and displaying leaderboard activity. It records information such as the time users spend working on questions, the number of attempts they make, and whether they complete questions correctly. It also manages leaderboard membership, retrieves assignment standings, and communicates with the backend server to synchronize activity data. Activity is temporarily stored locally and periodically uploaded to the server. This folder essentially handles the data collection and communication that power the leaderboard feature.

session/ contains the code responsible for managing user sessions and saved answers. This includes functionality such as saving answer snapshots, restoring previously saved answers, and protecting users' work.

Main extension files sit directly inside the extension folder. These files connect the different components and manage the overall extension functionality. For example, they handle the popup interface, the docked panel, and communication between the different features.

We organized the project this way to reflect how the work was divided among the team while keeping the code modular. Each feature has its own dedicated folder, making it easier for developers to locate relevant files, work on individual components, and debug problems without unnecessarily affecting other parts of the extension. This structure also makes the project easier for new contributors to understand and maintain.

## Installation

You'll need Google Chrome, access to the project files, and a UBC WeBWorK
account. The extension uses the team's hosted backend on Render for features
such as PDF extraction and the shared leaderboard. For normal use, the only
software you need to install is Chrome.

1. Open the group's GitHub repository while signed in. Select the branch your
   group is using for the release, or ask a teammate for a copy of that branch.
   On GitHub, click **Code → Download ZIP**.
2. Extract the ZIP. Open the extracted project folder and find the
   `extension` folder. It contains `manifest.json`.
3. Open Google Chrome, type `chrome://extensions` into the address bar, and
   press **Enter**.
4. Turn on **Developer mode**, click **Load unpacked**, and select the
   `extension` folder. Chrome will list it as **WeBWorK Live Preview**.
5. Sign in to UBC WeBWorK and open an assignment question. Refresh the question
   tab if it was already open. Click Chrome's puzzle-piece icon to find
   **WeBWorK Live Preview** in the toolbar menu.

When you update the project files, click **Reload** on the extension's card at
`chrome://extensions`, then refresh the WeBWorK tab.

### Optional local leaderboard testing

1. Install Python 3.11. Open a terminal in the extracted project folder and run:

   ```sh
   python -m pip install -r requirements.txt
   python -m uvicorn main:app
   ```

   Keep the terminal open while testing.
2. In your project copy, open `extension/leaderboard/background.js` and set
   `LEADERBOARD_API` to `"http://127.0.0.1:8000/leaderboard"`.
3. Save the file, reload the extension, and refresh your WeBWorK question tab.
   Open **Leaderboard** and join with a test nickname.

## Usage

Open a question in a UBC WeBWorK assignment. Use the docked panel on the page,
or click **WeBWorK Live Preview** in Chrome's extensions menu to open the
toolbar popup.

## How to Use the Software

Once the Chrome extension is installed and enabled, users can begin by navigating to their WeBWorK course and opening an assignment as they normally would. The extension integrates additional tools into the WeBWorK experience through a docked panel and a toolbar popup.

### 1. Opening the Extension

Click the extension's icon in the Chrome toolbar to access its popup interface. The extension also provides a docked panel within WeBWorK, allowing users to access tools without leaving their assignment page.

### 2. Using the Calculators

Users can access three integrated calculators:

- **2D Graphing Calculator:** Plot and visualize mathematical functions in two dimensions.
- **3D Graphing Calculator:** Visualize mathematical functions and surfaces in three dimensions.
- **Scientific Calculator:** Perform scientific and mathematical calculations.

Select the calculator you need and use it while working on your assignment.

### 3. Saving and Restoring Answers

While working on a WeBWorK assignment, users can manually save a snapshot of their current answers using the **Save Answers Now** button in the docked panel.

If they later need to recover their work, they can select **Restore Manual Snapshot** to restore the previously saved answers.

### 4. Viewing the Leaderboard

Users can join the leaderboard through the extension's popup. Once enrolled, their activity on WeBWorK questions is tracked, including:

- Time spent working on questions.
- Number of submission attempts.
- Questions completed correctly.

The extension synchronizes this activity with the leaderboard server, allowing users to view assignment standings and compare their progress with other participants.

### 5. Automatic Answer Preview

As users enter answers into WeBWorK, the extension provides an automatic preview of their input. This helps users check how mathematical expressions are displayed before submitting their answers.

### Summary

The extension is designed to work alongside the existing WeBWorK interface. Users can continue completing assignments as they normally would while accessing additional tools for calculations, answer management, progress tracking, and answer previews.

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



