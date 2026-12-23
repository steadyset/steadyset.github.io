import { LinkError, readWorkouts } from "./link.js";

const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const listFormat = new Intl.ListFormat("en", { type: "conjunction" });
const messages = {
  missing: ["No workout in this link", "Ask the person who sent it to share the workout again."],
  unreadable: [
    "This link can't be read",
    "Part of it may be missing. Ask the person who sent it to share the workout again.",
  ],
  newerVersion: ["This link needs a newer page", "Reload the page to see the workout."],
};

/** An element holding plain text: names in a link are written by strangers and never parsed as HTML. */
function element(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function restText(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = [minutes && `${minutes} min`, seconds % 60 && `${seconds % 60} sec`].filter(Boolean);
  return rest.length ? `${rest.join(" ")} rest` : "no rest";
}

function exerciseRow({ name, sets, lowestReps, highestReps, rest }) {
  const reps = lowestReps === highestReps ? `${lowestReps}` : `${lowestReps} to ${highestReps}`;
  const target = `${sets} ${sets === 1 ? "set" : "sets"} of ${reps}`;
  const details = rest === null ? target : `${target}, ${restText(rest)}`;
  return element("li", "", element("span", "exercise", name), element("span", "details", details));
}

function routineCard({ name, weekdays, exercises }) {
  const mondayFirst = [...weekdays.filter((day) => day > 0), ...weekdays.filter((day) => day === 0)];
  const days = listFormat.format(mondayFirst.map((day) => dayNames[day]));
  const heading = element("h2", "", name);
  const card = element("section", "card", heading);
  if (days) card.append(element("p", "details", days));
  card.append(element("ul", "", ...exercises.map(exerciseRow)));
  return card;
}

function show(title, message, cards = []) {
  document.getElementById("title").textContent = title;
  document.getElementById("message").textContent = message;
  document.getElementById("workouts").replaceChildren(...cards);
  document.getElementById("app").hidden = cards.length === 0;
}

function showLink() {
  const packed = location.hash.slice(1);
  if (!packed) {
    show(...messages.missing);
    return;
  }
  try {
    const routines = readWorkouts(packed);
    const note = "Written by the person who sent this link. SteadySet has not checked it.";
    const title = routines.length === 1 ? "A workout for you" : `${routines.length} workouts for you`;
    show(title, note, routines.map(routineCard));
  } catch (error) {
    if (!(error instanceof LinkError)) throw error;
    show(...messages[error.message]);
  }
}

addEventListener("hashchange", showLink);
showLink();
