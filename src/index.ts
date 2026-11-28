#!/usr/bin/env node
﻿import { Command } from "commander";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { spawn } from "node:child_process";

type TraitValue = string | number | boolean | null;

interface IdentityScenario {
  identifier: string;
  traits: Record<string, TraitValue>;
}

interface ScanConfig {
  environment: string;
  projectId: number;
  identities: IdentityScenario[];
}

interface Feature {
  id: number;
  name: string;
  type: string;
}

interface EvaluatedFlag {
  feature: Feature;
  enabled: boolean;
  feature_state_value: TraitValue;
}

interface IdentityResponse {
  identifier: string;
  flags: EvaluatedFlag[];
  traits: Array<{
    trait_key: string;
    trait_value: TraitValue;
  }>;
}

interface ObservedState {
  flags: EvaluatedFlag[];
  identities: string[];
}

interface DiscoveryResult {
  config: ScanConfig;
  states: ObservedState[];
}

interface TestFlag {
  enabled: boolean;
  value: TraitValue;
}

interface StateTestResult {
  state: string;
  identities: string[];
  flags: Record<string, TestFlag>;
  passed: boolean;
  exitCode: number;
}

async function loadConfig(configPath: string): Promise<ScanConfig> {
  const absolutePath = resolve(process.cwd(), configPath);
  const contents = await readFile(absolutePath, "utf8");

  const config = JSON.parse(
    contents.replace(/^\uFEFF/, "")
  ) as ScanConfig;

  if (
    !config.environment ||
    !Number.isInteger(config.projectId) ||
    !Array.isArray(config.identities) ||
    config.identities.length === 0
  ) {
    throw new Error("Invalid configuration: environment, projectId and identities are required.");
  }

  for (const identity of config.identities) {
    if (
      typeof identity.identifier !== "string" ||
      !identity.identifier.trim() ||
      typeof identity.traits !== "object" ||
      identity.traits === null ||
      Array.isArray(identity.traits)
    ) {
      throw new Error("Invalid identity or traits in configuration.");
    }
  }

  return config;
}

async function evaluateIdentity(
  baseUrl: string,
  environmentKey: string,
  scenario: IdentityScenario
): Promise<IdentityResponse> {
  const traits = Object.entries(scenario.traits).map(
    ([trait_key, trait_value]) => ({
      trait_key,
      trait_value,
      transient: true,
    })
  );

  const response = await fetch(
    `${baseUrl.replace(/\/+$/, "")}/api/v1/identities/`,
    {
      method: "POST",
      headers: {
        "X-Environment-Key": environmentKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        identifier: scenario.identifier,
        transient: true,
        traits,
      }),
    }
  );

  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(
      `Flagsmith HTTP ${response.status}: ${responseText}`
    );
  }

  let result: IdentityResponse;

  try {
    result = JSON.parse(responseText) as IdentityResponse;
  } catch {
    throw new Error("Flagsmith returned invalid JSON.");
  }

  if (!Array.isArray(result.flags)) {
    throw new Error("Flagsmith response has no flags array.");
  }

  return result;
}

function createStateSignature(flags: EvaluatedFlag[]): string {
  const normalized = [...flags]
    .sort((a, b) => a.feature.name.localeCompare(b.feature.name))
    .map((flag) => ({
      feature: flag.feature.name,
      enabled: flag.enabled,
      value: flag.feature_state_value,
    }));

  return JSON.stringify(normalized);
}

async function discoverStates(
  configPath: string,
  showProgress = true
): Promise<DiscoveryResult> {
  const baseUrl = process.env.FLAGSMITH_BASE_URL;
  const environmentKey = process.env.FLAGSMITH_DEV_ENV_KEY;

  if (!baseUrl || !environmentKey) {
    throw new Error(
      "Missing FLAGSMITH_BASE_URL or FLAGSMITH_DEV_ENV_KEY."
    );
  }

  const config = await loadConfig(configPath);
  const states = new Map<string, ObservedState>();

  for (const scenario of config.identities) {
    if (showProgress) {
      console.log(`Evaluating ${scenario.identifier}...`);
    }

    const result = await evaluateIdentity(
      baseUrl,
      environmentKey,
      scenario
    );

    const signature = createStateSignature(result.flags);
    const existing = states.get(signature);

    if (existing) {
      existing.identities.push(result.identifier);
    } else {
      states.set(signature, {
        flags: [...result.flags].sort(
          (a, b) => a.feature.name.localeCompare(b.feature.name)
        ),
        identities: [result.identifier],
      });
    }

    if (showProgress) {
      console.log(`Received ${result.flags.length} feature evaluations.`);
    }
  }

  return {
    config,
    states: Array.from(states.values()),
  };
}

function printStates(result: DiscoveryResult): void {
  console.log("\n======================================");
  console.log("       DISCOVERED FLAG STATES");
  console.log("======================================");

  result.states.forEach((state, index) => {
    console.log(`\nSTATE ${index + 1}`);
    console.log(`Identities: ${state.identities.join(", ")}`);

    for (const flag of state.flags) {
      const status = flag.enabled ? "ON" : "OFF";

      console.log(
        `  ${flag.feature.name.padEnd(16)} ${status.padEnd(4)} value=${String(flag.feature_state_value)}`
      );
    }
  });
}

async function runScan(configPath: string): Promise<void> {
  console.log("\n======================================");
  console.log("       FLAG REALITY CHECK");
  console.log("======================================");
  console.log("Command: SCAN");

  const result = await discoverStates(configPath);

  printStates(result);

  console.log("\n======================================");
  console.log("           SCAN SUMMARY");
  console.log("======================================");

  console.log(`Identities evaluated: ${result.config.identities.length}`);
  console.log(`Distinct observed states: ${result.states.length}`);
  console.log(
    `Duplicate configurations: ${result.config.identities.length - result.states.length}`
  );

  console.log("\nScan completed successfully.");
}

function convertFlags(flags: EvaluatedFlag[]): Record<string, TestFlag> {
  const result: Record<string, TestFlag> = {};

  for (const flag of flags) {
    result[flag.feature.name] = {
      enabled: flag.enabled,
      value: flag.feature_state_value,
    };
  }

  return result;
}

function runShellCommand(
  command: string,
  environment: NodeJS.ProcessEnv
): Promise<number> {
  return new Promise((resolveCode) => {
    const child = spawn(command, {
      cwd: process.cwd(),
      env: environment,
      stdio: "inherit",
      shell: true,
    });

    child.once("error", (error) => {
      console.error(`Could not start test command: ${error.message}`);
      resolveCode(1);
    });

    child.once("close", (code) => {
      resolveCode(code ?? 1);
    });
  });
}

async function runTests(
  configPath: string,
  testCommand: string
): Promise<void> {
  console.log("\n======================================");
  console.log("       FLAG REALITY CHECK");
  console.log("======================================");
  console.log("Command: TEST");
  console.log(`Test command: ${testCommand}`);

  const result = await discoverStates(configPath);

  printStates(result);

  let passed = 0;
  let failed = 0;
  const stateResults: StateTestResult[] = [];

  console.log("\n======================================");
  console.log("       EXECUTING SCENARIO TESTS");
  console.log("======================================");

  for (const [index, state] of result.states.entries()) {
    const stateName = `state-${String(index + 1).padStart(3, "0")}`;

    console.log(`\n--------------------------------------`);
    console.log(`TESTING ${stateName}`);
    console.log(`Identities: ${state.identities.join(", ")}`);
    console.log("--------------------------------------");

    const testEnvironment: NodeJS.ProcessEnv = {
      ...process.env,
      FLAGCHECK_FLAGS_JSON: JSON.stringify(convertFlags(state.flags)),
      FLAGCHECK_SCENARIO_ID: stateName,
      FLAGCHECK_IDENTITIES: state.identities.join(","),
    };

    const exitCode = await runShellCommand(
      testCommand,
      testEnvironment
    );

    const statePassed = exitCode === 0;

    stateResults.push({
      state: stateName,
      identities: [...state.identities],
      flags: convertFlags(state.flags),
      passed: statePassed,
      exitCode,
    });

    if (statePassed) {
      passed++;
      console.log(`\n${stateName}: PASS`);
    } else {
      failed++;
      console.log(`\n${stateName}: FAIL (exit code ${exitCode})`);
    }
  }

  console.log("\n======================================");
  console.log("          TEST SUMMARY");
  console.log("======================================");

  console.log(`Identities evaluated: ${result.config.identities.length}`);
  console.log(`Distinct states tested: ${result.states.length}`);
  console.log(`Passed states: ${passed}`);
  console.log(`Failed states: ${failed}`);

  const report = {
    generatedAt: new Date().toISOString(),
    environment: result.config.environment,
    projectId: result.config.projectId,
    identitiesEvaluated: result.config.identities.length,
    distinctStates: result.states.length,
    passedStates: passed,
    failedStates: failed,
    results: stateResults,
  };

  const reportDirectory = resolve(process.cwd(), ".flagcheck");
  await mkdir(reportDirectory, { recursive: true });

  const reportPath = resolve(reportDirectory, "latest-report.json");

  await writeFile(
    reportPath,
    JSON.stringify(report, null, 2) + "\n",
    "utf8"
  );

  console.log(`\nReport saved: ${reportPath}`);

  console.log("\nCoverage refers to the sampled configurations in this run.");
  console.log(failed === 0 ? "All sampled scenarios passed." : "Some sampled scenarios failed.");

  process.exitCode = failed === 0 ? 0 : 1;
}

async function runReport(reportFile: string): Promise<void> {
  const reportPath = resolve(process.cwd(), reportFile);
  const contents = await readFile(reportPath, "utf8");

  const report = JSON.parse(contents);

  console.log("\n======================================");
  console.log("       FLAG REALITY CHECK");
  console.log("======================================");
  console.log("Command: REPORT");
  console.log(`Generated: ${report.generatedAt}`);
  console.log(`Environment: ${report.environment}`);
  console.log(`Project ID: ${report.projectId}`);

  console.log("\n========== TEST RESULTS ==========");

  for (const item of report.results as StateTestResult[]) {
    console.log(`\n${item.state}: ${item.passed ? "PASS" : "FAIL"}`);
    console.log(`Identities: ${item.identities.join(", ")}`);

    for (const [name, flag] of Object.entries(item.flags)) {
      console.log(
        `  ${name.padEnd(16)} ${flag.enabled ? "ON" : "OFF"} value=${String(flag.value)}`
      );
    }
  }

  console.log("\n========== SUMMARY ==========");
  console.log(`Identities evaluated: ${report.identitiesEvaluated}`);
  console.log(`Distinct states: ${report.distinctStates}`);
  console.log(`Passed states: ${report.passedStates}`);
  console.log(`Failed states: ${report.failedStates}`);
}

const program = new Command();

program
  .name("flagcheck")
  .description("Discover and test Flagsmith feature-flag states.")
  .version("0.1.0");

program
  .command("scan")
  .description("Discover distinct feature-flag states.")
  .option("-c, --config <path>", "Scanner configuration", "flagcheck.config.json")
  .action(async (options: { config: string }) => {
    await runScan(options.config);
  });

program
  .command("test")
  .description("Run application tests against every distinct observed state.")
  .option("-c, --config <path>", "Scanner configuration", "flagcheck.config.json")
  .requiredOption("-t, --test-command <command>", "Application test command")
  .action(async (options: { config: string; testCommand: string }) => {
    await runTests(options.config, options.testCommand);
  });

program
  .command("report")
  .description("Display the most recently saved test report.")
  .option(
    "-f, --file <path>",
    "Path to JSON report",
    ".flagcheck/latest-report.json"
  )
  .action(async (options: { file: string }) => {
    await runReport(options.file);
  });

program.parseAsync(process.argv).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);

  console.error(`\nFlag Reality Check error: ${message}`);
  process.exitCode = 1;
});
