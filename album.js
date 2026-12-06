"use strict";

const photos = [
  { id: "01", name: "The ceremony", slug: "the-ceremony", ratio: 950 / 1332, original: "950 × 1332", coupleRatio: 640 / 730 },
  { id: "02", name: "Arm in arm", slug: "arm-in-arm", ratio: 872 / 1206, original: "872 × 1206", coupleRatio: 640 / 730 },
  { id: "03", name: "The wedding party", slug: "the-wedding-party", ratio: 1370 / 968, original: "1370 × 968", coupleRatio: 550 / 570 },
];

const editions = {
  original: { name: "Original crop", note: "The original print, straightened and cropped to the photograph.", portrait: false },
  restored: { name: "Restored", note: "Dust and grain reduced. Original faces and framing preserved.", portrait: false },
  color: { name: "Restored in color", note: "A restrained, interpretive colorization of the restored print.", portrait: false },
  couple: { name: "Couple only", note: "Guests removed from the original ceremony setting.", portrait: true },
  "couple-color": { name: "Couple in color", note: "The couple-only portrait with interpretive color.", portrait: true },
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

let photoIndex = 0;
let editionKey = "couple-color";
let comparing = false;

function preview(photo, key) {
  return `previews/${photo.id}-${key}.webp${editions[key].portrait ? "?v=ceremony" : ""}`;
}

function setSplit() {
  const value = Number(split.value);
  mat.style.setProperty("--split", `${value}%`);
  split.setAttribute("aria-valuetext", `${value}% original crop, ${100 - value}% restored`);
}

function render() {
  const photo = photos[photoIndex];
  const edition = editions[editionKey];
  photoTitle.textContent = photo.name;
  photoNumber.textContent = `FRAME ${photo.id} / 03`;
  photoButtons.forEach((button, index) => {
    button.setAttribute("aria-pressed", index === photoIndex);
  });
  editionButtons.forEach(button => {
    button.setAttribute("aria-pressed", !comparing && button.dataset.edition === editionKey);
  });
  mat.style.setProperty("--ratio", !comparing && edition.portrait ? photo.coupleRatio : photo.ratio);
  shown.src = preview(photo, comparing ? "original" : editionKey);
  shown.alt = `${photo.name}, ${comparing ? "original crop with restoration comparison" : edition.name.toLowerCase()}`;
  if (comparing) after.src = preview(photo, "restored");
  overlay.hidden = !comparing;
  after.hidden = !comparing;
  compare.setAttribute("aria-pressed", comparing);
  compare.textContent = comparing ? "Close comparison" : "Compare retouching";
  const downloadKey = comparing ? "restored" : editionKey;
  const size = downloadKey === "original" ? photo.original : "4K long edge";
  editionTitle.textContent = comparing ? "Original crop and restoration" : `${edition.name} · ${size} JPEG`;
  editionNote.textContent = comparing ? "Drag the divider or use the arrow keys to reveal the retouched print." : edition.note;
  download.href = `editions/${photo.id}-${downloadKey}.jpg${editions[downloadKey].portrait ? "?v=ceremony" : ""}`;
  download.download = `${photo.id}-${photo.slug}-${downloadKey}.jpg`;
  download.textContent = comparing ? "Download restored" : "Download JPEG";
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

render();
