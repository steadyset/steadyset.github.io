// Reads the workouts packed into a link. The format is ADR 0010 in the SteadySet repository:
// https://github.com/keeganirish/SteadySet/blob/main/docs/adr/0010-pack-shared-workouts-into-links.md
import { exercises, muscleGroups, equipment } from "./library.js";

const version = 1;
const checksumLength = 4;
const limits = {
  characters: 1900, routines: 7, exercises: 40, name: 100, sets: 20, reps: 100, rest: 3600,
};

/** Why a link can't be shown: "unreadable" or "newerVersion". */
export class LinkError extends Error {}

function require(condition, reason = "unreadable") {
  if (!condition) throw new LinkError(reason);
}

function checksum(bytes) {
  let remainder = 0xffffffff;
  for (const byte of bytes) {
    remainder ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      remainder = remainder & 1 ? (remainder >>> 1) ^ 0xedb88320 : remainder >>> 1;
    }
  }
  return ~remainder >>> 0;
}

class Reader {
  #bytes;
  #position = 0;

  constructor(bytes) {
    this.#bytes = bytes;
  }

  get isAtEnd() {
    return this.#position === this.#bytes.length;
  }

  number() {
    let value = 0;
    for (let shift = 0; shift < 21; shift += 7) {
      require(!this.isAtEnd);
      const byte = this.#bytes[this.#position++];
      value |= (byte & 0x7f) << shift;
      if (byte < 0x80) return value;
    }
    throw new LinkError("unreadable");
  }

  name() {
    const end = this.number() + this.#position;
    require(end <= this.#bytes.length);
    const bytes = this.#bytes.subarray(this.#position, end);
    this.#position = end;
    let text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new LinkError("unreadable");
    }
    // Control characters and direction overrides could make a name read as something else.
    text = text.replace(/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/gu, "").trim();
    const length = [...new Intl.Segmenter().segment(text)].length;
    require(length >= 1 && length <= limits.name);
    return text;
  }

  list(limit, element) {
    const count = this.number();
    require(count >= 1 && count <= limit);
    return Array.from({ length: count }, () => element());
  }
}

function readExercise(reader) {
  const code = reader.number();
  let name;
  if (code === 0) {
    name = reader.name();
    const muscle = reader.number();
    require(muscle < muscleGroups.length && reader.number() < equipment.length, "newerVersion");
  } else {
    name = exercises[code - 1];
    require(name !== undefined, "newerVersion");
  }
  const sets = reader.number();
  const lowestReps = reader.number();
  const highestReps = lowestReps + reader.number();
  const rest = reader.number() - 1;
  require(sets >= 1 && sets <= limits.sets);
  require(lowestReps >= 1 && highestReps <= limits.reps && rest <= limits.rest);
  return { name, sets, lowestReps, highestReps, rest: rest < 0 ? null : rest };
}

function readRoutine(reader) {
  const name = reader.name();
  const mask = reader.number();
  require(mask < 128);
  const weekdays = [0, 1, 2, 3, 4, 5, 6].filter((day) => mask & (1 << day));
  return { name, weekdays, exercises: reader.list(limits.exercises, () => readExercise(reader)) };
}

/** `packed` without the dash after every 64 characters, which keeps Messages from cutting the link. */
function withoutLinkBreaks(packed) {
  const lines = packed.match(/.{1,65}/g);
  require(lines.every((line) => line.length < 65 || line.endsWith("-")));
  return lines.map((line) => line.slice(0, 64)).join("");
}

/** The routines in the part of a link after `#`. Weekdays count from Sunday, 0. */
export function readWorkouts(packed) {
  require(packed.length <= limits.characters && /^[\w-]+$/.test(packed));
  const unbroken = withoutLinkBreaks(packed);
  let bytes;
  try {
    const text = atob(unbroken.replaceAll("-", "+").replaceAll("_", "/"));
    bytes = Uint8Array.from(text, (character) => character.charCodeAt(0));
  } catch {
    throw new LinkError("unreadable");
  }
  require(bytes.length > checksumLength);
  const content = bytes.subarray(0, -checksumLength);
  const stored = new DataView(bytes.buffer).getUint32(content.length);
  require(checksum(content) === stored);

  const reader = new Reader(content);
  require(reader.number() === version, "newerVersion");
  const routines = reader.list(limits.routines, () => readRoutine(reader));
  const days = routines.flatMap((routine) => routine.weekdays);
  require(reader.isAtEnd && new Set(days).size === days.length);
  return routines;
}
