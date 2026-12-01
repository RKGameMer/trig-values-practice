"use strict";

const angles = [
  { degrees: -90, radians: ["−π", "2"], values: ["-1", "0", "undefined"] },
  { degrees: -60, radians: ["−π", "3"], values: ["-√3/2", "1/2", "-√3"] },
  { degrees: -45, radians: ["−π", "4"], values: ["-√2/2", "√2/2", "-1"] },
  { degrees: -30, radians: ["−π", "6"], values: ["-1/2", "√3/2", "-√3/3"] },
  { degrees: 0, radians: ["0"], values: ["0", "1", "0"] },
  { degrees: 30, radians: ["π", "6"], values: ["1/2", "√3/2", "√3/3"] },
  { degrees: 45, radians: ["π", "4"], values: ["√2/2", "√2/2", "1"] },
  { degrees: 60, radians: ["π", "3"], values: ["√3/2", "1/2", "√3"] },
  { degrees: 90, radians: ["π", "2"], values: ["1", "0", "undefined"] },
  { degrees: 120, radians: ["2π", "3"], values: ["√3/2", "-1/2", "-√3"] },
  { degrees: 135, radians: ["3π", "4"], values: ["√2/2", "-√2/2", "-1"] },
  { degrees: 150, radians: ["5π", "6"], values: ["1/2", "-√3/2", "-√3/3"] },
  { degrees: 180, radians: ["π"], values: ["0", "-1", "0"] },
  { degrees: 270, radians: ["3π", "2"], values: ["-1", "0", "undefined"] },
  { degrees: 360, radians: ["2π"], values: ["0", "1", "0"] }
];

const functions = ["sin", "cos", "tan"];
const functionNames = { sin: "正弦", cos: "余弦", tan: "正切" };
const commonValues = ["0", "1", "-1", "1/2", "-1/2", "√2/2", "-√2/2", "√3/2", "-√3/2"];
const tangentValues = ["0", "1", "-1", "√3", "-√3", "√3/3", "-√3/3", "undefined"];
const modes = ["ordered", "random", "review"];
const letters = ["A", "B", "C", "D"];
const storageKey = "trig-values-practice.v1";

function shuffle(values, random = Math.random) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function choicesFor(answer, name, index) {
  const pool = name === "tan" ? tangentValues : commonValues;
  const counterpart = answer.startsWith("-") ? answer.slice(1) : `-${answer}`;
  const choices = [answer];
  if (pool.includes(counterpart)) choices.push(counterpart);

  const distractors = shuffle(pool.filter(value => !choices.includes(value)), seededRandom(index + 1));
  return [...choices, ...distractors.slice(0, 4 - choices.length)];
}

const questions = angles.flatMap((angle, angleIndex) => functions.map((name, functionIndex) => {
  const id = `${name}:${angle.degrees}`;
  const answer = angle.values[functionIndex];
  const index = angleIndex * functions.length + functionIndex;
  return { id, angle, name, answer, index, options: choicesFor(answer, name, index) };
}));
const questionIds = questions.map(question => question.id);
const questionById = new Map(questions.map(question => [question.id, question]));

function createRound(mode, mistakes) {
  const ids = mode === "review" ? mistakes : questionIds;
  const seed = Math.floor(Math.random() * 4294967296);
  return { ids: mode === "random" ? shuffle(ids) : [...ids], answers: {}, index: 0, complete: false, seed };
}

function restoreRound(saved, mode) {
  if (!Array.isArray(saved?.ids) || saved.ids.length === 0) return null;
  const ids = saved.ids.filter(id => questionById.has(id));
  if (ids.length !== saved.ids.length || new Set(ids).size !== ids.length) return null;
  if (mode === "random" && ids.length !== questionIds.length) return null;
  if (mode === "ordered" && questionIds.join() !== ids.join()) return null;

  const answers = {};
  for (const id of ids) {
    const answer = saved.answers?.[id];
    if (questionById.get(id).options.includes(answer)) answers[id] = answer;
  }
  const index = Number.isInteger(saved.index) && saved.index >= 0 && saved.index < ids.length ? saved.index : 0;
  const seed = Number.isInteger(saved.seed) ? saved.seed >>> 0 : 0;
  return { ids, answers, index, complete: saved.complete === true && Object.keys(answers).length === ids.length, seed };
}

let canSave = true;
function restoreState() {
  let stored;
  try {
    stored = localStorage.getItem(storageKey);
  } catch {
    canSave = false;
  }
  let saved;
  try {
    saved = JSON.parse(stored || "null");
  } catch {
    saved = null;
  }

  const mode = modes.includes(saved?.mode) ? saved.mode : "ordered";
  const unit = saved?.unit === "radians" ? "radians" : "degrees";
  const mistakes = Array.isArray(saved?.mistakes) ? [...new Set(saved.mistakes.filter(id => questionById.has(id)))] : [];
  const rounds = Object.fromEntries(modes.map(name => [name, restoreRound(saved?.rounds?.[name], name)]));
  rounds[mode] ??= createRound(mode, mistakes);
  return { mode, unit, mistakes, rounds };
}

const state = restoreState();
const byId = id => document.getElementById(id);
const modeButtons = [...document.querySelectorAll("[data-mode]")];
const unitButtons = [...document.querySelectorAll("[data-unit]")];
const prompt = byId("question-prompt");
const options = byId("options");
const feedback = byId("feedback");
const previousButton = byId("previous");
const nextButton = byId("next");
const questionView = byId("question-view");
const endView = byId("end-view");
const reference = byId("reference");
const navigator = byId("navigator");

function saveState() {
  try {
    if (canSave) localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    canSave = false;
  }
  if (!canSave) byId("storage-note").textContent = "当前浏览器无法保存进度，刷新页面后会重新开始。";
}

function currentRound() {
  return state.rounds[state.mode];
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className, text, action) {
  const node = element("button", className, text);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}

function math(numerator, denominator) {
  const value = element("span", "math");
  if (!denominator) {
    value.textContent = numerator;
    return value;
  }
  if (numerator.startsWith("−")) {
    value.append("−");
    numerator = numerator.slice(1);
  }
  const fraction = element("span", "fraction");
  fraction.append(element("span", "", numerator), element("span", "", denominator));
  value.append(fraction);
  return value;
}

function showValue(value) {
  return value === "undefined" ? element("span", "text-value", "不存在") : math(...value.replace("-", "−").split("/"));
}

function speakValue(value) {
  if (value === "undefined") return "不存在";
  const sign = value.startsWith("-") ? "负" : "";
  const [numerator, denominator] = value.replace("-", "").split("/");
  const term = numerator.replace("√", "根号 ");
  return denominator ? `${sign}${denominator} 分之 ${term}` : `${sign}${term}`;
}

function showDegrees(degrees) {
  return `${degrees}`.replace("-", "−") + "°";
}

function showQuestion(question, answer, seed) {
  const angle = question.angle;
  const useRadians = state.unit === "radians";
  const expression = element("span", "formula");
  expression.setAttribute("aria-hidden", "true");
  expression.append(`${question.name}(`, useRadians ? math(...angle.radians) : math(showDegrees(angle.degrees)), ")", element("span", "equals", "= ?"));
  const [, denominator] = angle.radians;
  const numerator = angle.radians[0].replace("−", "").replace("π", "派");
  const sign = angle.degrees < 0 ? "负" : "";
  const spokenAngle = useRadians
    ? `${sign}${denominator ? `${denominator} 分之 ` : ""}${numerator}弧度`
    : `${sign}${Math.abs(angle.degrees)} 度`;
  prompt.setAttribute("aria-label", `${spokenAngle}的${functionNames[question.name]}是多少？`);
  prompt.replaceChildren(expression);

  const answered = answer !== undefined;
  const choiceOrder = shuffle(question.options, seededRandom(seed ^ Math.imul(question.index + 1, 2654435761)));
  const correctLetter = letters[choiceOrder.indexOf(question.answer)];
  const answerButtons = choiceOrder.map((value, index) => {
    const correct = answered && value === question.answer;
    const wrong = answered && value === answer && value !== question.answer;
    const node = button("option", "", () => choose(value));
    node.disabled = answered;
    node.setAttribute("aria-label", `选项 ${letters[index]}，${speakValue(value)}${correct ? "，正确答案" : wrong ? "，你的选择" : ""}`);
    node.append(element("span", "option-letter", letters[index]), showValue(value));
    if (correct || wrong) {
      node.classList.add(correct ? "correct" : "wrong");
      const marker = element("span", "option-marker", correct ? "✓" : "×");
      marker.setAttribute("aria-hidden", "true");
      node.append(marker);
    }
    return node;
  });
  options.replaceChildren(...answerButtons);
  feedback.className = `answer-feedback${answered ? (answer === question.answer ? " correct" : " wrong") : ""}`;
  const feedbackText = answered ? (answer === question.answer ? "回答正确" : `回答错误，正确答案是 ${correctLetter}（${speakValue(question.answer)}）`) : "";
  if (feedback.textContent !== feedbackText) feedback.textContent = feedbackText;
}

function statsFor(round) {
  const answers = Object.entries(round.answers);
  const correct = answers.filter(([id, value]) => questionById.get(id).answer === value).length;
  return { answered: answers.length, correct, incorrect: answers.length - correct };
}

function showAnswerCard(round, stats) {
  byId("answered-count").textContent = stats.answered;
  byId("correct-count").textContent = stats.correct;
  byId("incorrect-count").textContent = stats.incorrect;
  byId("answer-card-meta").hidden = !round.ids.length;
  byId("navigator-empty").hidden = Boolean(round.ids.length);
  byId("legend").hidden = !round.ids.length;

  const links = round.ids.map((id, index) => {
    const submitted = round.answers[id];
    const status = submitted === undefined ? "" : submitted === questionById.get(id).answer ? "correct" : "wrong";
    const label = status === "correct" ? "正确" : status === "wrong" ? "错误" : "未答";
    const link = button(status, index + 1, () => goToQuestion(index));
    link.setAttribute("aria-label", `第 ${index + 1} 题，${label}`);
    if (!round.complete && round.index === index) link.setAttribute("aria-current", "step");
    return link;
  });
  navigator.replaceChildren(...links);
}

function showEndView(round, stats) {
  const complete = round.complete;
  const accuracy = complete ? Math.round(stats.correct / round.ids.length * 100) : 0;
  const mark = element("span", "result-mark", complete ? "✓" : "∠");
  mark.setAttribute("aria-hidden", "true");
  const title = element("h2", "", complete ? "本轮练习完成" : "暂时没有错题");
  title.tabIndex = -1;
  const description = element("p", "", complete
    ? `答对 ${stats.correct} / ${round.ids.length} 题，正确率 ${accuracy}%。`
    : "练习中答错的题会自动加入这里。");
  const actions = element("div", "end-actions");
  if (!complete) {
    actions.append(button("button button-primary", "继续顺序练习", () => changeMode("ordered", true)));
  } else {
    if (state.mistakes.length) {
      actions.append(button("button button-primary", "重练尚未答对的错题", () => {
        state.mode = "review";
        restartRound();
      }));
    }
    if (state.mode !== "review" || state.mistakes.length === 0) {
      const reviewFinished = state.mode === "review";
      const action = reviewFinished ? () => changeMode("ordered", true) : restartRound;
      actions.append(button(`button ${state.mistakes.length ? "button-secondary" : "button-primary"}`, reviewFinished ? "返回顺序练习" : "再练一轮", action));
    }
  }
  endView.replaceChildren(mark, title, description, actions);
}

function render() {
  const round = currentRound();
  const stats = statsFor(round);
  for (const item of modeButtons) item.setAttribute("aria-pressed", String(item.dataset.mode === state.mode));
  for (const item of unitButtons) item.setAttribute("aria-pressed", String(item.dataset.unit === state.unit));
  const wrongCount = byId("wrong-count");
  wrongCount.hidden = state.mistakes.length === 0;
  wrongCount.textContent = state.mistakes.length;

  const active = round.ids.length > 0 && !round.complete;
  questionView.hidden = !active;
  endView.hidden = active;
  if (active) {
    const id = round.ids[round.index];
    byId("question-count").replaceChildren(`第 ${round.index + 1} 题`, element("span", "", `/ 共 ${round.ids.length} 题`));
    const progress = byId("progress");
    progress.max = round.ids.length;
    progress.value = stats.answered;
    showQuestion(questionById.get(id), round.answers[id], round.seed);
    previousButton.disabled = round.index === 0;
    nextButton.textContent = round.index < round.ids.length - 1 ? "下一题" : stats.answered === round.ids.length ? "查看结果" : "做未答题";
  } else {
    showEndView(round, stats);
  }
  showAnswerCard(round, stats);
  saveState();
}

function focusCurrent() {
  const destination = questionView.hidden ? endView.querySelector("h2") : prompt;
  destination.focus({ preventScroll: true });
  const bounds = destination.getBoundingClientRect();
  if (bounds.top < 0 || bounds.bottom > window.innerHeight) destination.scrollIntoView({ block: "center" });
}

function changeMode(mode, focus = false) {
  const enteringReview = mode === "review" && state.mode !== "review";
  state.mode = mode;
  const round = currentRound();
  if (!round || (enteringReview && (round.complete || !round.ids.length))) {
    state.rounds[mode] = createRound(mode, state.mistakes);
  }
  render();
  if (focus) focusCurrent();
}

function restartRound() {
  state.rounds[state.mode] = createRound(state.mode, state.mistakes);
  render();
  focusCurrent();
}

function goToQuestion(index) {
  const round = currentRound();
  if (index < 0 || index >= round.ids.length) return;
  round.index = index;
  round.complete = false;
  render();
  focusCurrent();
}

function choose(value) {
  const round = currentRound();
  if (questionView.hidden) return;
  const id = round.ids[round.index];
  const question = questionById.get(id);
  if (round.answers[id] !== undefined || !question.options.includes(value)) return;

  round.answers[id] = value;
  if (value !== question.answer && !state.mistakes.includes(id)) state.mistakes.push(id);
  if (value === question.answer && state.mode === "review") {
    state.mistakes = state.mistakes.filter(mistake => mistake !== id);
  }
  render();
  nextButton.focus({ preventScroll: true });
}

function advance() {
  const round = currentRound();
  if (questionView.hidden) return;
  if (round.index < round.ids.length - 1) {
    goToQuestion(round.index + 1);
    return;
  }
  const firstUnanswered = round.ids.findIndex(id => round.answers[id] === undefined);
  if (firstUnanswered !== -1) {
    goToQuestion(firstUnanswered);
    return;
  }
  round.complete = true;
  render();
  focusCurrent();
}

for (const item of modeButtons) item.addEventListener("click", () => changeMode(item.dataset.mode));
for (const item of unitButtons) item.addEventListener("click", () => {
  state.unit = item.dataset.unit;
  render();
});
previousButton.addEventListener("click", () => goToQuestion(currentRound().index - 1));
nextButton.addEventListener("click", advance);
byId("show-table").addEventListener("click", () => reference.showModal());

document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || reference.open || questionView.hidden) return;
  if (event.repeat || event.target.closest?.("a, input, textarea, select, [contenteditable]")) return;
  const index = ["1", "2", "3", "4"].indexOf(event.key);
  if (index !== -1) {
    event.preventDefault();
    options.children[index].click();
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    goToQuestion(currentRound().index - 1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    advance();
  }
});

for (const angle of angles) {
  const row = element("tr");
  const degrees = element("th");
  degrees.scope = "row";
  degrees.append(math(showDegrees(angle.degrees)));
  const radians = element("td");
  radians.append(math(...angle.radians));
  row.append(degrees, radians);
  for (const value of angle.values) {
    const cell = element("td");
    cell.append(showValue(value));
    row.append(cell);
  }
  byId("reference-body").append(row);
}

render();
