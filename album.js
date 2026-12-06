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
      restored: { name: "Restored", note: "Dust and grain reduced. Original faces and framing preserved." },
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
    language: { code: "RU", lang: "ru", label: "Переключить на русский" },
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
      restored: { name: "Ретушь", note: "Убраны пыль и часть зерна. Лица и кадрирование сохранены." },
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
    language: { code: "EN", lang: "en", label: "Switch to English" },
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
const root = document.documentElement;
const languageSwitch = document.querySelector("#language-switch");
const themeSwitch = document.querySelector("#theme-switch");
const description = document.querySelector('meta[name="description"]');
const themeColor = document.querySelector('meta[name="theme-color"]');

let photoIndex = 0;
let editionKey = "couple-color";
let comparing = false;
let copy = text.en;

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
  languageSwitch.textContent = copy.language.code;
  languageSwitch.lang = copy.language.lang;
  languageSwitch.setAttribute("aria-label", copy.language.label);
  languageSwitch.title = copy.language.label;
  updateThemeControl();
  setSplit();
  render();
}

function preview(photo, key) {
  return `previews/${photo.id}-${key}.webp${editions[key].portrait ? "?v=ceremony" : ""}`;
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
  download.href = `editions/${photo.id}-${downloadKey}.jpg${editions[downloadKey].portrait ? "?v=ceremony" : ""}`;
  download.download = `${photo.id}-${photo.slug}-${downloadKey}.jpg`;
  download.textContent = comparing ? copy.downloadRestored : copy.download;
}

photoButtons.forEach((button, index) => {
  button.addEventListener("click", () => {
    photoIndex = index;
    render();
  });
});

editionButtons.forEach(button => {
  button.addEventListener("click", () => {
    editionKey = button.dataset.edition;
    comparing = false;
    render();
  });
});

compare.addEventListener("click", () => {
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

languageSwitch.addEventListener("click", () => {
  const language = copy.language.lang;
  updateLanguage(language);
  savePreference("lang", language);
});

themeSwitch.addEventListener("click", () => {
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = theme;
  updateThemeControl();
  savePreference("theme", theme);
});

updateLanguage(root.dataset.language === "ru" ? "ru" : "en");
languageSwitch.hidden = false;
themeSwitch.hidden = false;
