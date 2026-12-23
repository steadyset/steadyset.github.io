import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { equipment, exercises, muscleGroups } from "../workout/library.js";

// Set to a checkout of the SteadySet repository; the comparison is skipped without one.
const app = process.env.STEADYSET_REPO;

test("exercises and classifications are in the app's order", { skip: !app }, async () => {
  const domain = join(app, "Packages/Domain/Sources/Domain");
  const library = await readFile(join(domain, "Library/ExerciseLibrary.swift"), "utf8");
  const packing = await readFile(join(domain, "Sharing/SharedWorkouts+Packing.swift"), "utf8");
  const list = (name) => {
    const [, body] = packing.match(new RegExp(`static let ${name}: \\[\\w+\\] = \\[([^\\]]+)\\]`));
    return [...body.matchAll(/\.(\w+)/g)].map((match) => match[1]);
  };

  assert.deepEqual(exercises, [...library.matchAll(/Entry\("([^"]+)"/g)].map((match) => match[1]));
  assert.deepEqual(muscleGroups, list("muscleGroups"));
  assert.deepEqual(equipment, list("equipment"));
});
