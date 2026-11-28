import test from "node:test";
import assert from "node:assert/strict";

import {
  buildChemLabExperience,
  type FlagMap,
} from "../src/experience.js";

const rawFlags = process.env.FLAGCHECK_FLAGS_JSON;

if (!rawFlags) {
  throw new Error(
    "Missing FLAGCHECK_FLAGS_JSON. Run tests through Flag Reality Check."
  );
}

const flags = JSON.parse(rawFlags) as FlagMap;
const experience = buildChemLabExperience(flags);

test("Mixer controls remain available when the mixer is enabled", () => {
  assert.equal(
    experience.mixerControlsAvailable,
    experience.mixerEnabled,
    "Mixer controls should remain available whenever new_mixer is enabled."
  );
});

test("Hint style uses a supported configuration", () => {
  assert.ok(
    ["Guided", "Visual", "Compact"].includes(experience.hintStyle),
    `Unsupported hint style: ${experience.hintStyle}`
  );
});

test("Quiz mode matches the evaluated feature flag", () => {
  assert.equal(
    experience.quizEnabled,
    flags.quiz_mode?.enabled ?? false
  );
});
