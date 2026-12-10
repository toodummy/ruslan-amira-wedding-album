"use strict";

const photos = [
  { id: "01", slug: "the-ceremony", ratio: 950 / 1332, original: "950 × 1332", coupleRatio: 640 / 730 },
  { id: "02", slug: "arm-in-arm", ratio: 872 / 1206, original: "872 × 1206", coupleRatio: 640 / 730 },
  { id: "03", slug: "the-wedding-party", ratio: 1370 / 968, original: "1370 × 968", coupleRatio: 550 / 570 },
];

const editions = {
  original: { portrait: false },
  restored: { portrait: false },
  color: { portrait: false },
  couple: { portrait: true },
  "couple-color": { portrait: true },
};

const text = {
  en: {
    pageTitle: "Ruslan & Amira — Wedding Album",
    description: "Ruslan and Amira’s wedding album, with original prints, restorations and color editions.",
    familyMark: "THE FAMILY",
    archiveMark: "PHOTO ARCHIVE",
    mainNavigation: "Main navigation",
    fromArchive: "From the family archive",
    ruslan: "Ruslan",
    amira: "& Amira",
    intro: "Three wedding photographs in five editions, from the original prints to restored portraits in color.",
    scrollGuide: "Scroll to look through the lens",
    openAlbum: "Open the album",
    prints: "The prints",
    printsGuide: "Choose a photograph and an edition to view or download.",
    photosNavigation: "Wedding photographs",
    photoNames: ["The ceremony", "Arm in arm", "The wedding party"],
    frame: "FRAME",
    selectedPhoto: "Selected photograph",
    editionsLabel: "Photo edition",
    editions: {
      original: { name: "Original crop", note: "The original print, straightened and cropped to the photograph." },
      restored: { name: "Restored", note: "Dust, scratches, and haze reduced in a clean black-and-white restoration." },
      color: { name: "Restored in color", note: "A restrained, interpretive colorization of the restored print." },
      couple: { name: "Couple only", note: "Guests removed from the original ceremony setting." },
      "couple-color": { name: "Couple in color", note: "The couple-only portrait with interpretive color." },
    },
    comparisonLabel: "Retouching comparison",
    compare: "Compare retouching",
    closeComparison: "Close comparison",
    comparisonTitle: "Original crop and restoration",
    comparisonGuide: "Drag the divider or use the arrow keys to reveal the retouched print.",
    comparisonAlt: "original crop with restoration comparison",
    originalShare: "original crop",
    restoredShare: "restored",
    longEdge: "4K long edge",
    download: "Download JPEG",
    downloadRestored: "Download restored",
    theme: "Dark mode",
    switchTheme: { light: "Switch to light mode", dark: "Switch to dark mode" },
    loadingAlbum: "Loading the album",
    languageLabel: "Language",
  },
  ru: {
    pageTitle: "Руслан и Амира — Свадебный альбом",
    description: "Свадебный альбом Руслана и Амиры. Оригинальные снимки, ретушь и цветные версии.",
    familyMark: "СЕМЕЙНЫЙ",
    archiveMark: "ФОТОАРХИВ",
    mainNavigation: "Основная навигация",
    fromArchive: "Из семейного архива",
    ruslan: "Руслан",
    amira: "и Амира",
    intro: "Три свадебных снимка в пяти версиях — от оригиналов до восстановленных портретов в цвете.",
    scrollGuide: "Прокрутите, чтобы заглянуть в объектив",
    openAlbum: "Открыть альбом",
    prints: "Фотографии",
    printsGuide: "Выберите снимок и версию для просмотра или скачивания.",
    photosNavigation: "Свадебные фотографии",
    photoNames: ["Церемония", "Под руку", "Молодожёны и гости"],
    frame: "КАДР",
    selectedPhoto: "Выбранная фотография",
    editionsLabel: "Версия снимка",
    editions: {
      original: { name: "Оригинал", note: "Исходный снимок выровнен и обрезан по краям фотографии." },
      restored: { name: "Ретушь", note: "Пыль, царапины и дымка уменьшены. Снимок восстановлен в чёрно-белом виде." },
      color: { name: "Ретушь в цвете", note: "Версия восстановленного снимка с воссозданными цветами." },
      couple: { name: "Только молодожёны", note: "Из кадра убраны гости." },
      "couple-color": { name: "Молодожёны в цвете", note: "Портрет молодожёнов с воссозданными цветами." },
    },
    comparisonLabel: "Сравнение до и после ретуши",
    compare: "Сравнить до и после",
    closeComparison: "Закрыть сравнение",
    comparisonTitle: "Оригинал и ретушь",
    comparisonGuide: "Перетащите разделитель или используйте клавиши со стрелками, чтобы сравнить снимки.",
    comparisonAlt: "сравнение оригинального снимка с отретушированным",
    originalShare: "оригинал",
    restoredShare: "ретушь",
    longEdge: "4K по длинной стороне",
    download: "Скачать JPEG",
    downloadRestored: "Скачать с ретушью",
    theme: "Тёмная тема",
    switchTheme: { light: "Включить светлую тему", dark: "Включить тёмную тему" },
    loadingAlbum: "Загрузка альбома",
    languageLabel: "Язык",
  },
  kbd: {
    "pageTitle": "Русланрэ Амирэрэ — Нысэщэ альбом",
    "description": "Русланрэ Амирэрэ я нысэщэ альбом. Сурэт пэжхэр, гъэщІэрэса сурэтхэр, плъыфэ зиІэ сурэтхэр.",
    "familyMark": "УНАГЪУЭ",
    "archiveMark": "СУРЭТ АРХИВ",
    "mainNavigation": "Нэхъыщхьэ меню",
    "fromArchive": "Унагъуэм и архивым къыхэха",
    "ruslan": "Русланрэ",
    "amira": "Амирэрэ",
    "scrollGuide": "ОбъективымкІэ фплъэн папщІэ кІэрыпфщІэ",
    "openAlbum": "Альбомыр Іух",
    "loadingAlbum": "Альбомыр къыщыхьэ",
    "prints": "Сурэтхэр",
    "printsGuide": "Фплъэну е фкъэхыжыну сурэтрэ и версиэрэ къыхэфх.",
    "photosNavigation": "Нысэщэ сурэтхэр",
    "photoNames": [
      "Нысэщэм и хабзэ",
      "ІэпщІэлъхьэу",
      "Нысэмрэ щауэмрэ, хьэщІэхэр"
    ],
    "frame": "СУРЭТ",
    "selectedPhoto": "Къыхэха сурэт",
    "editionsLabel": "Сурэтым и версиэ",
    "editions": {
      "original": {
        "name": "Сурэт пэж",
        "note": "Сурэт пэжыр зэщІэгъэуварэ, и къуиймкІэ къыхэхащ."
      },
      "restored": {
        "name": "ГъэщІэрэса",
        "note": "ГъэщІэрэса фІыцІэ-хужь сурэт."
      },
      "color": {
        "name": "Плъыфэ зиІэ",
        "note": "ГъэщІэрэса сурэтым плъыфэхэр хэгъэхьащ."
      },
      "couple": {
        "name": "Нысэмрэ щауэмрэ",
        "note": "Сурэтым нысэмрэ щауэмрэ закъуэ дэт."
      },
      "couple-color": {
        "name": "Нысэмрэ щауэмрэ плъыфэкІэ",
        "note": "Нысэмрэ щауэмрэ я сурэт, плъыфэхэр хэгъэхьауэ."
      }
    },
    "comparisonLabel": "Сурэтхэр зэщхьэщыкІ",
    "compare": "Сурэтхэр зэщхьэщыкІ",
    "closeComparison": "ЗэщхьэщыкІыныр къыхэгъэув",
    "comparisonTitle": "Сурэт пэжрэ гъэщІэрэса сурэтрэ",
    "comparisonGuide": "ЗэхэщІыкІыр хьэлъхь, е стрелкэ клавишэхэр зэфхыхь.",
    "comparisonAlt": "Сурэт пэжрэ гъэщІэрэса сурэтрэ я зэщхьэщыкІыныгъэ",
    "originalShare": "сурэт пэж",
    "restoredShare": "гъэщІэрэса сурэт",
    "longEdge": "И къуий кІыхьыр 4K",
    "download": "JPEG къэхыж",
    "downloadRestored": "ГъэщІэрэса сурэтыр къэхыж",
    "theme": "Хъуэпс режим",
    "switchTheme": {
      "light": "Нэху режимыр хэгъэхьэ",
      "dark": "Хъуэпс режимыр хэгъэхьэ"
    },
    "languageLabel": "Бзэ"
  },
};

const photoButtons = [...document.querySelectorAll("[data-photo]")];
const editionButtons = [...document.querySelectorAll("[data-edition]")];
const photoTitle = document.querySelector("#photo-title");
const photoNumber = document.querySelector("#photo-number");
const editionTitle = document.querySelector("#edition-title");
const editionNote = document.querySelector("#edition-note");
const mat = document.querySelector("#mat");
const shown = document.querySelector("#shown");
const after = document.querySelector("#after");
const overlay = document.querySelector("#overlay");
const split = document.querySelector("#split");
const compare = document.querySelector("#compare");
const download = document.querySelector("#download");
const album = document.querySelector(".archive-layout");
const workbench = document.querySelector(".workbench");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const stackedPages = matchMedia("(max-width: 820px)");
const root = document.documentElement;
const languageSwitch = document.querySelector("#language-switch");
const localizedImages = new Map([...document.querySelectorAll("[data-kbd-alt]")]
  .map(image => [image, image.alt]));
const themeSwitch = document.querySelector("#theme-switch");
const description = document.querySelector('meta[name="description"]');
const themeColor = document.querySelector('meta[name="theme-color"]');

let photoIndex = 0;
let editionKey = "couple-color";
let comparing = false;
let copy = text.en;
let selectionRequest = 0;
let endPageTurn;

function savePreference(key, value) {
  try {
    localStorage.setItem(`wedding-album-${key}`, value);
  } catch {}
  const url = new URL(location.href);
  url.searchParams.set(key, value);
  history.replaceState(history.state, "", url);
}

function updateThemeControl() {
  const dark = root.dataset.theme === "dark";
  themeColor.content = dark ? "#201813" : "#e9dcc0";
  themeSwitch.setAttribute("aria-pressed", dark);
  themeSwitch.setAttribute("aria-label", copy.theme);
  themeSwitch.title = copy.switchTheme[dark ? "light" : "dark"];
}

function updateLanguage(language) {
  copy = text[language];
  root.lang = language;
  root.dataset.language = language;
  document.title = copy.pageTitle;
  description.content = copy.description;
  for (const node of document.querySelectorAll("[data-copy]")) node.textContent = copy[node.dataset.copy];
  for (const node of document.querySelectorAll("[data-label]")) node.setAttribute("aria-label", copy[node.dataset.label]);
  for (const node of document.querySelectorAll("[data-comparison-label]")) {
    node.textContent = copy.editions[node.dataset.comparisonLabel].name;
  }
  photoButtons.forEach((button, index) => {
    button.querySelector("small").textContent = `${copy.frame} ${photos[index].id}`;
    button.querySelector("[data-photo-name]").textContent = copy.photoNames[index];
  });
  for (const button of editionButtons) button.textContent = copy.editions[button.dataset.edition].name;
  languageSwitch.value = language;
  languageSwitch.setAttribute("aria-label", copy.languageLabel);
  for (const [image, defaultAlt] of localizedImages) {
    image.alt = language === "kbd" ? image.dataset.kbdAlt : defaultAlt;
  }
  updateThemeControl();
  setSplit();
  render();
}

function editionVersion(key) {
  if (key === "restored") return "?v=deep-restoration";
  return editions[key].portrait ? "?v=ceremony" : "";
}

function preview(photo, key) {
  return `previews/${photo.id}-${key}.webp${editionVersion(key)}`;
}

function setSplit() {
  const value = Number(split.value);
  mat.style.setProperty("--split", `${value}%`);
  split.setAttribute("aria-valuetext", `${value}% ${copy.originalShare}, ${100 - value}% ${copy.restoredShare}`);
}

function render() {
  const photo = photos[photoIndex];
  const edition = copy.editions[editionKey];
  const name = copy.photoNames[photoIndex];
  photoTitle.textContent = name;
  photoNumber.textContent = `${copy.frame} ${photo.id} / ${String(photos.length).padStart(2,"0")}`;
  photoButtons.forEach((button, index) => {
    button.setAttribute("aria-pressed", index === photoIndex);
  });
  editionButtons.forEach(button => {
    button.setAttribute("aria-pressed", !comparing && button.dataset.edition === editionKey);
  });
  mat.style.setProperty("--ratio", !comparing && editions[editionKey].portrait ? photo.coupleRatio : photo.ratio);
  shown.src = preview(photo, comparing ? "original" : editionKey);
  shown.alt = `${name}, ${comparing ? copy.comparisonAlt : edition.name.toLowerCase()}`;
  if (comparing) after.src = preview(photo, "restored");
  overlay.hidden = !comparing;
  after.hidden = !comparing;
  compare.setAttribute("aria-pressed", comparing);
  compare.textContent = comparing ? copy.closeComparison : copy.compare;
  const downloadKey = comparing ? "restored" : editionKey;
  const size = downloadKey === "original" ? photo.original : copy.longEdge;
  editionTitle.textContent = comparing ? copy.comparisonTitle : `${edition.name} · ${size} JPEG`;
  editionNote.textContent = comparing ? copy.comparisonGuide : edition.note;
  download.href = `editions/${photo.id}-${downloadKey}.jpg${editionVersion(downloadKey)}`;
  download.download = `${photo.id}-${photo.slug}-${downloadKey}.jpg`;
  download.textContent = comparing ? copy.downloadRestored : copy.download;
}

function pageElement(className, parent) {
  const element = document.createElement("div");
  element.className = className;
  parent.append(element);
  return element;
}

function snapshotPage() {
  const page = workbench.cloneNode(true);
  for (const element of page.querySelectorAll("[id]")) element.removeAttribute("id");
  return page;
}

function warmPage(index, edition, comparison) {
  const photo = photos[index];
  const sources = comparison ? ["original", "restored"] : [edition];
  const imagesReady = Promise.all(sources.map(key => {
    const image = new Image();
    image.src = preview(photo, key);
    return image.decode();
  })).then(() => true, () => false);
  let timer;
  const waitLimit = new Promise(resolve => { timer = setTimeout(() => resolve(false), 260); });
  return Promise.race([imagesReady, waitLimit]).finally(() => clearTimeout(timer));
}

function turnPage(index, backwards) {
  const top = workbench.offsetTop;
  const left = workbench.offsetLeft;
  const width = workbench.offsetWidth;
  const oldHeight = workbench.offsetHeight;
  const outgoing = snapshotPage();
  photoIndex = index;
  render();

  const height = Math.max(oldHeight, workbench.offsetHeight);
  workbench.style.minHeight = `${height}px`;
  const stage = pageElement("page-turn-stage", album);
  stage.inert = true;
  stage.setAttribute("aria-hidden", "true");
  const scene = pageElement("page-turn-scene", stage);
  scene.style.setProperty("--page-width", `${width}px`);
  scene.style.setProperty("--page-height", `${height}px`);
  scene.style.top = `${top}px`;
  scene.style.left = `${left}px`;
  if (backwards) pageElement("page-turn-backing", scene).append(outgoing);

  const shadow = pageElement("page-turn-shadow", scene);
  const leaf = pageElement("turning-leaf", scene);
  const base = pageElement("turning-panel", leaf);
  const tip = pageElement("turning-panel turning-panel-tip", leaf);
  const face = backwards ? snapshotPage() : outgoing;
  pageElement("turning-face turning-front", base).append(face);
  pageElement("turning-face turning-back", base);
  pageElement("turning-face turning-front", tip).append(face.cloneNode(true));
  pageElement("turning-face turning-back", tip);

  const stacked = stackedPages.matches;
  const angle = value => `rotate${stacked ? "X" : "Y"}(${stacked ? value : -value}deg)`;
  const timing = {
    duration: 650, easing: "cubic-bezier(.34,.09,.22,1)",
    direction: backwards ? "reverse" : "normal", fill: "both",
  };
  const flip = leaf.animate([
    { transform: angle(0) },
    { transform: angle(47), offset: .38 },
    { transform: angle(125), offset: .69 },
    { transform: angle(177) },
  ], timing);
  const animations = [
    flip,
    tip.animate([
      { transform: angle(0) },
      { transform: angle(33), offset: .31 },
      { transform: angle(16), offset: .66 },
      { transform: angle(0) },
    ], timing),
    shadow.animate([{ opacity: 0 }, { opacity: .76, offset: .42 }, { opacity: 0 }], timing),
  ];
  if (!backwards) {
    animations.push(scene.animate([{ opacity: 1 }, { opacity: 1, offset: .82 }, { opacity: 0 }], timing));
  }
  const finish = () => {
    if (endPageTurn !== finish) return;
    endPageTurn = undefined;
    clearTimeout(cleanupTimer);
    stage.remove();
    workbench.style.removeProperty("min-height");
    for (const animation of animations) animation.cancel();
  };
  endPageTurn = finish;
  const cleanupTimer = setTimeout(finish, timing.duration + 200);
  flip.finished.then(finish, finish);
}

async function selectPhoto(index) {
  const request = ++selectionRequest;
  endPageTurn?.();
  if (index === photoIndex) return;
  if (reducedMotion.matches || !workbench.animate) {
    photoIndex = index;
    render();
    return;
  }
  const edition = editionKey;
  const comparison = comparing;
  const ready = await warmPage(index, edition, comparison);
  if (request !== selectionRequest) return;
  if (reducedMotion.matches) {
    photoIndex = index;
    render();
    return;
  }
  turnPage(index, index < photoIndex && ready && edition === editionKey && comparison === comparing);
}

photoButtons.forEach((button, index) => {
  button.addEventListener("click", () => selectPhoto(index));
});

editionButtons.forEach(button => {
  button.addEventListener("click", () => {
    endPageTurn?.();
    editionKey = button.dataset.edition;
    comparing = false;
    render();
  });
});

compare.addEventListener("click", () => {
  endPageTurn?.();
  comparing = !comparing;
  if (comparing) {
    split.value = "50";
    setSplit();
  }
  render();
});

split.addEventListener("input", setSplit);

let dragging = false;
function updatePointer(event) {
  const { left, width } = overlay.getBoundingClientRect();
  split.value = Math.max(0, Math.min(100, Math.round((event.clientX - left) / width * 100)));
  setSplit();
}
overlay.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  event.preventDefault();
  split.focus({ preventScroll: true });
  dragging = true;
  overlay.setPointerCapture(event.pointerId);
  updatePointer(event);
});
overlay.addEventListener("pointermove", event => {
  if (dragging) updatePointer(event);
});
overlay.addEventListener("lostpointercapture", () => {
  dragging = false;
});

languageSwitch.addEventListener("change", () => {
  endPageTurn?.();
  const language = languageSwitch.value;
  updateLanguage(language);
  savePreference("lang", language);
});

themeSwitch.addEventListener("click", () => {
  endPageTurn?.();
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = theme;
  updateThemeControl();
  savePreference("theme", theme);
});

updateLanguage(Object.hasOwn(text, root.dataset.language) ? root.dataset.language : "ru");
languageSwitch.hidden = false;
themeSwitch.hidden = false;
window.addEventListener("resize", () => endPageTurn?.());
reducedMotion.addEventListener("change", () => endPageTurn?.());
