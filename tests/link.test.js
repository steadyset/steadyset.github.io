import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32 } from "node:zlib";
import { readWorkouts } from "../workout/link.js";

/** A link's packed part holding `content` behind a valid checksum, as a hostile sender could make. */
function pack(content) {
  const bytes = Buffer.alloc(content.length + 4);
  bytes.set(content);
  bytes.writeUInt32BE(crc32(Buffer.from(content)), content.length);
  return bytes.toString("base64url").replace(/.{64}(?=.)/g, "$&-");
}

const reads = (content) => () => readWorkouts(pack(content));
const unreadable = { message: "unreadable" };

test("the first version's link from the app's own tests reads the same here", () => {
  assert.deepEqual(readWorkouts("AQEEUHVzaAIBAQMIBLUBPvOlkQ"), [
    {
      name: "Push",
      weekdays: [1],
      exercises: [{ name: "Barbell Bench Press", sets: 3, lowestReps: 8, highestReps: 12, rest: 180 }],
    },
  ]);
});

test("a custom exercise shows the name the sender gave it, without hidden characters", () => {
  const name = Buffer.from("Sled\u202e Push");
  const [routine] = readWorkouts(pack([1, 1, 1, 65, 0, 1, 0, name.length, ...name, 7, 3, 1, 5, 0, 0]));
  assert.equal(routine.exercises[0].name, "Sled Push");
  assert.equal(routine.exercises[0].rest, null);
});

test("a long link needs a dash after every 64 characters", () => {
  const exercise = [0, 9, ...Buffer.from("Sled Push"), 7, 3, 3, 8, 4, 0xb5, 1];
  const packed = pack([1, 1, 4, ...Buffer.from("Push"), 0, 40, ...Array(40).fill(exercise).flat()]);
  assert.equal(packed[64], "-");
  assert.equal(readWorkouts(packed)[0].exercises.length, 40);
  assert.throws(() => readWorkouts(`${packed.slice(0, 64)}A${packed.slice(65)}`), unreadable);
});

test("a link that was cut or changed is refused", () => {
  const packed = "AQEEUHVzaAIBAQMIBLUBPvOlkQ";
  for (let index = 0; index < packed.length - 1; index++) {
    const changed = packed.slice(0, index) + (packed[index] === "A" ? "B" : "A") + packed.slice(index + 1);
    assert.throws(() => readWorkouts(packed.slice(0, index)), unreadable);
    assert.throws(() => readWorkouts(changed), unreadable);
  }
  assert.throws(() => readWorkouts("A".repeat(1901)), unreadable);
});

// The same cases as SharedWorkoutsPackingTests.swift, so the page and the app refuse the same links.
test("one value the app would refuse rejects the whole link", () => {
  const cases = [
    [1, 0], [1, 8], [1, 1, 1, 65, 2, 0], [1, 1, 1, 65, 2, 41], [1, 1, 0, 2, 1, 1, 3, 8, 4, 0],
    [1, 1, 9, 65], [1, 1, 1, 0xff, 2, 1, 1, 3, 8, 4, 0], [1, 1, 1, 65, 0x80, 1, 1, 1, 3, 8, 4, 0],
    [1, 1, 1, 65, 2, 1, 1, 0, 8, 4, 0], [1, 1, 1, 65, 2, 1, 1, 21, 8, 4, 0], [1, 1, 1, 65, 2, 1, 1, 3, 0, 4, 0],
    [1, 1, 1, 65, 2, 1, 1, 3, 8, 93, 0], [1, 1, 1, 65, 2, 1, 1, 3, 8, 4, 0x92, 0x1c],
    [1, 1, 1, 65, 2, 1, 1, 3, 8, 4, 0xff, 0xff, 0xff, 0x01],
    [1, 2, 1, 65, 2, 1, 1, 3, 8, 4, 0, 1, 66, 2, 1, 1, 3, 8, 4, 0], [1, 1, 1, 65, 2, 1, 1, 3, 8, 4, 0, 0],
  ];
  for (const content of cases) assert.throws(reads(content), unreadable, `${content}`);
});

test("content from a later version is reported as newer", () => {
  const newer = { message: "newerVersion" };
  assert.throws(reads([2, 1]), newer);
  assert.throws(reads([1, 1, 1, 65, 2, 1, 0xff, 0x7f, 3, 8, 4, 0]), newer);
  assert.throws(reads([1, 1, 1, 65, 2, 1, 0, 1, 66, 99, 0, 3, 8, 4, 0]), newer);
  assert.throws(reads([1, 1, 1, 65, 2, 1, 0, 1, 66, 0, 99, 3, 8, 4, 0]), newer);
});
