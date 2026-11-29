# Flag Reality Check



**A Flagsmith-powered CLI for discovering and testing distinct feature-flag configurations.**



Flag Reality Check is an independent developer tool that evaluates representative identities against a self-hosted Flagsmith environment, discovers distinct feature configurations, removes duplicate configurations, and runs application tests against each observed state.



## The problem



Applications use feature flags to expose different behavior to different users.



A test suite that checks only one feature configuration may miss bugs that appear when multiple flags interact.



Flag Reality Check helps developers test different observed flag configurations without repeatedly testing identical states.



## Key features



- Connects to a self-hosted Flagsmith instance.

- Evaluates feature flags for configured identities.

- Discovers distinct observed feature configurations.

- Groups identities with identical configurations.

- Runs application tests once per distinct configuration.

- Generates a JSON test report.

- Provides a reusable command-line interface.



## How it works



1. Load representative identities and traits from `flagcheck.config.json`.

2. Evaluate each identity through the Flagsmith Identity API.

3. Normalize evaluated feature states.

4. Group identities with identical feature configurations.

5. Run the configured application test command for each distinct state.

6. Save the results to `.flagcheck/latest-report.json`.



## Technology stack



- TypeScript

- Node.js

- Commander.js

- Flagsmith Identity API

- npm

- Self-hosted Flagsmith



## Requirements



- Node.js and npm

- A running self-hosted Flagsmith instance

- A Flagsmith project with configured features and segments

- A Flagsmith development environment API key



## Installation



Clone the repository:



```bash

git clone https://github.com/jaganbaditya16-note/flag-reality-check.git

cd flag-reality-check

```



Install dependencies:



```bash

npm install

```



Build the CLI:



```bash

npm run build

```



Link the CLI locally:



```bash

npm link

```



Check the installation:



```bash

flagcheck --help

```



## Flagsmith configuration



Start your own self-hosted Flagsmith instance and configure the appropriate project and development environment.



The demonstration uses three feature flags:



| Feature | Type | Default |

|---|---|---|

| `new_mixer` | Boolean | Disabled |

| `hint_style` | String | Guided |

| `quiz_mode` | Boolean | Disabled |



It also uses two segments:



- **Teachers:** `role` equals `teacher`.

- **Beta Students:** `role` equals `student` AND `beta` equals `true`.



The segment overrides produce different configurations for teachers, beta students, and standard students.



Your Flagsmith environment must contain the corresponding features and segment overrides before running the demonstration.



## Environment variables



Configure the Flagsmith connection using environment variables.



PowerShell:



```powershell

$env:FLAGSMITH_BASE_URL = "http://localhost:8000"

$env:FLAGSMITH_DEV_ENV_KEY = "YOUR_DEVELOPMENT_ENVIRONMENT_KEY"

```



Replace the placeholder with your own development environment API key.



Never commit real API keys, passwords, or other credentials.



## Identity configuration



Representative identities are stored in `flagcheck.config.json`.



The demonstration includes:



| Identity | Role | Beta |

|---|---|---|

| `teacher-demo-001` | teacher | Not specified |

| `beta-student-demo-001` | student | true |

| `standard-student-demo-001` | student | false |

| `standard-student-demo-002` | student | false |



You can change these identities and traits to represent your application's users.



The `environment` and `projectId` fields are report metadata. The Flagsmith API environment is selected using `FLAGSMITH_DEV_ENV_KEY`.



## CLI commands



### 1. Discover feature-flag states



```bash

flagcheck scan

```



Evaluates configured identities and displays their distinct observed configurations.



### 2. Test application configurations



```bash

flagcheck test --test-command "npm run test:chemlab"

```



Executes the supplied test command once for each distinct observed configuration.



### 3. View the latest report



```bash

flagcheck report

```



Displays the latest saved test results without running the tests again.



## Application test adapter



Before running the test command, Flag Reality Check supplies evaluated feature configurations through environment variables:



- `FLAGCHECK_FLAGS_JSON`: Evaluated feature flags in JSON format.

- `FLAGCHECK_SCENARIO_ID`: Current test scenario identifier.

- `FLAGCHECK_IDENTITIES`: Identities grouped into the current scenario.



The included ChemLab demonstration reads these variables and tests application behavior against the supplied configuration.



The CLI obtains evaluated configurations from the real Flagsmith Identity API. ChemLab consumes the configuration passed by the CLI; it does not independently call the Flagsmith SDK.



## Demonstration results



The included configuration contains four identities.



They produce three distinct observed configurations:



| State | Identity group | Hint style | Mixer | Quiz |

|---|---|---|---|---|

| State 1 | Teacher | Visual | ON | OFF |

| State 2 | Beta student | Compact | ON | ON |

| State 3 | Standard students | Guided | OFF | OFF |



The two standard-student identities share an identical configuration and are tested together.



In the verified demonstration run:



- Identities evaluated: 4

- Distinct configurations: 3

- Duplicate configurations: 1

- Test assertions passed: 9

- Test assertions failed: 0



These results describe the supplied sample identities, not every theoretically reachable feature configuration.



## Test reports



The latest report is saved at:



```text

.flagcheck/latest-report.json

```



It includes the generation timestamp, environment metadata, project ID, evaluated identity count, distinct state count, and individual test results.



The `.flagcheck` directory is excluded from Git because reports are generated locally.



## Project structure



```text

flag-reality-check/

├── chemlab/

│   ├── src/

│   │   └── experience.ts

│   └── test/

│       └── experience.test.ts

├── src/

│   └── index.ts

├── flagcheck.config.json

├── package.json

├── package-lock.json

├── tsconfig.json

└── .gitignore

```


## Where can Flag Reality Check be used?

Flag Reality Check is useful for software applications that use Flagsmith to provide different experiences based on user traits, subscription plans, roles, or rollout groups.

Some practical use cases include:

### 1. SaaS applications

Test different feature configurations for Free, Pro, Business, and Enterprise customer groups.

### 2. Beta testing and gradual rollouts

Evaluate representative beta users and standard users before releasing a feature to a wider audience.

### 3. Education platforms

Test different configurations for students, teachers, and administrators.

### 4. Multi-tenant applications

Test configurations for different organizations, account types, and user roles.

### 5. Applications with interacting feature flags

Test combinations of features to identify application behavior problems that might not appear when each feature is tested independently.

For each use case, developers configure representative identities and traits in `flagcheck.config.json`.

**Scope:** The current CLI evaluates only the configured identities. It does not automatically discover every theoretically possible feature configuration.

## Who benefits from Flag Reality Check?

- **Developers:** Verify application behavior across different feature-flag configurations.
- **QA engineers:** Run automated tests against distinct observed configurations and avoid duplicate test runs.
- **Platform and release engineers:** Use the CLI as part of a repeatable testing workflow.
- **Development teams using Flagsmith:** Identify configuration-specific problems before releasing application changes.

The tool is designed primarily for developers and testing teams who already use Flagsmith.


## Current limitations

- Discovery is limited to configured identities and traits.

- The tool does not guarantee exhaustive exploration of all possible feature configurations.

- Test execution is sequential.

- Application integration currently uses an environment-variable-based test adapter.

- The demonstration application is a small TypeScript example.

- Project and environment metadata are not independently validated against each other.



## Security



- Keep Flagsmith environment keys outside source code.

- Use environment variables for credentials.

- Do not commit `.env` files or local secrets.

- Use an appropriately secured Flagsmith deployment for production applications.



## Project background



Flag Reality Check is an independent developer tool built on top of the open-source Flagsmith platform.



It is being developed for WeMakeDevs Flagsmith Toggle Wars 2026, Track 03: Build on Open Source Flagsmith.



## License



A license has not yet been selected.
