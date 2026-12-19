// Numele aplicatiei. Schimba-l aici.
window.APP = {
  name: "swave mods gen",
  mark: "S"
};

/* =====================================================================
   MODURILE TALE — adauga-le in window.MODS de mai jos.
   Lista goala nu afiseaza carduri.

   Categoriile disponibile (category):
     "modpacks", "improvements", "effects", "interface",
     "sounds", "skins", "clothing", "mapping"

   Campuri acceptate pentru fiecare mod:
     id         : string, optional (unic; daca lipseste se genereaza)
     title      : numele modului (sau "name")
     sub        : subtitlu scurt afisat pe cardul din Biblioteca
     text       : { ro: "...", en: "..." } descriere scurta (fallback pt sub/desc)
     desc       : { ro: "...", en: "..." } sau "text simplu" — descrierea
                  completa afisata pe pagina detaliului modului
     category   : una din categoriile de mai sus (filtrul din Biblioteca)
     badges     : ["Nou"] — insigna afisata pe card
     badge      : "LS 2.0" — insigna directa (optional)
     crown      : true/false — mod premium (afiseaza coroana)
     installed  : true/false — apare ca instalat
     image      : "backgrounds/day.svg" — imagine principala (sau "img")
     images     : ["poze/mod1.jpg", "poze/mod2.jpg"] — galerie poze detaliu
     video      : "moduri/demo.mp4" — redat in galeria de detaliu
     tags       : ["Modpacks","Free","Mapping"] — etichete pe pagina detaliu
     downloads  : 12345 — numar afisat pe detaliu
     size       : "12.4 MB" — dimensiune afisata pe detaliu

   Exemplu complet:
   {
     id: "modul-meu",
     title: "Modul meu",
     sub: "Modul meu - pachet grafic",
     text: { ro: "Descriere scurta", en: "Short description" },
     desc: {
       ro: "Descrierea completa a modului, afisata pe pagina detaliu.",
       en: "Full mod description, shown on the detail page."
     },
     category: "modpacks",
     badges: ["Nou"],
     crown: false,
     installed: false,
     image: "backgrounds/day.svg",
     images: ["backgrounds/day.svg", "backgrounds/snow.svg"],
     video: null,
     tags: ["Modpacks", "Free"],
     downloads: 1500,
     size: "24 MB"
   }
   ===================================================================== */
window.MODS = [];
