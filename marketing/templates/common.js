// Füllt eine Vorlage aus den URL-Parametern: ?t=Überschrift&s=Unterzeile&img=Pfad
const q = new URLSearchParams(location.search);
for (const [key, sel] of [["t", "h1"], ["s", "p"]]) {
  const el = document.querySelector(`.copy ${sel}`);
  if (el && q.get(key)) el.textContent = q.get(key);
}
const img = document.querySelector("img.shot");
const ready = async () => {
  if (img && q.get("img")) {
    img.src = q.get("img");
    await img.decode();
  }
  await document.fonts.ready;
  document.body.dataset.ready = "1";
};
ready();
