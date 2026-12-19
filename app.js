/* swave mods — Full Application Controller (All 1,129 Mods + 13 Redux Packs) */
(function () {
  "use strict";

  var STORAGE_KEY = "sm_swavemodsgen_state_v2";
  var PUBLIC_ID = "NTW-4054-8821";
  var USERNAME = "mgl.oficiali";
  var PAGE_STEP = 60;

  var CAT_FALLBACK = {
    modpacks: "assets/mods/redux-network.jpg",
    improvements: "assets/mods/mod-highway-lights.jpg",
    effects: "assets/mods/mod-tracers.jpg",
    "interface": "assets/mods/mod-minimap.svg",
    sounds: "assets/weapon.webp",
    skins: "assets/weapon.webp",
    clothing: "assets/mods/mod-armor.svg"
  };

  function fallbackForCat(cat) {
    return CAT_FALLBACK[cat] || "assets/mods/redux-network.jpg";
  }

  function loadSaved() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  var saved = loadSaved();

  var FIVEM_DEFAULT_DIR = "C:\\Users\\regel\\AppData\\Local\\FiveM\\FiveM.app";
  var initGtaDir = saved.gtaDir;
  if (!initGtaDir || initGtaDir.indexOf("Grand Theft Auto V") !== -1) {
    initGtaDir = FIVEM_DEFAULT_DIR;
  }

  var initialOptMap = defaultOptMap();
  if (saved.optPresetMaxFpsV1 && saved.optApplied) {
    initialOptMap = Object.assign({}, initialOptMap, saved.optApplied);
  }

  var state = {
    route: "graphics", // graphics | graphics-detail | graphics-install | optimization | mods | mod-detail | mods-old | settings | custom-preset | custom-preset-install
    lang: saved.lang || "ro",
    isGold: !!saved.isGold,
    goldPlan: saved.goldPlan || "year",
    scale: typeof saved.scale === "number" ? saved.scale : 1,
    gtaDir: initGtaDir,
    snowEnabled: !!saved.snowEnabled,
    seasonEffect: saved.seasonEffect || "none",
    installedMods: saved.installedMods || {
      "1932": { date: "17.12.2026" },
      "1591": { date: "17.12.2026" },
      "363": { date: "17.12.2026" }
    },
    installedGraphics: saved.installedGraphics !== undefined ? saved.installedGraphics : { id: 1, presetId: "preset_0", date: "17.12.2026" },
    pastMods: Array.isArray(saved.pastMods) ? saved.pastMods : ["1932", "1592", "2235", "1591", "363"],
    optCur: Object.assign({}, initialOptMap),
    optApplied: Object.assign({}, initialOptMap),
    optSel: "preset",
    optSavedFlash: false,
    optUnsavedDanger: false,

    // View states
    gfxSelectedId: (window.SM_GRAPHICS_MODS && window.SM_GRAPHICS_MODS[0] && window.SM_GRAPHICS_MODS[0].id) || 1,
    gfxGalleryIdx: 0,
    gfxPresetIdx: 0,
    customPresets: Array.isArray(saved.customPresets) ? saved.customPresets : [],
    customPresetDraft: null,
    libTab: "library", // library | installed
    libSort: "new", // new | popular
    libCat: "all",
    libSubCatId: null,
    libSearch: "",
    libSearchOpen: false,
    libLimit: PAGE_STEP,
    sortDropOpen: false,
    detailModId: null,
    detailShotIdx: 0,

    // Overlays
    dlOpen: false,
    discountOpen: false,
    dialog: null,
    soundsModId: null,
    soundSelectedIdx: 0,
    soundVolume: typeof saved.soundVolume === "number" ? saved.soundVolume : 0.6,
    safetyModal: null,
    toast: null,

    // Download engine
    dlActive: null,
    dlQueue: [],
    dlDone: Array.isArray(saved.dlDone) ? saved.dlDone : []
  };

  /* Auto-updater state is kept outside persisted app state on purpose:
     update availability is runtime data and must not change user settings. */
  var updateUi = {
    status: "idle",
    version: null,
    installedVersion: null,
    percent: 0,
    transferred: 0,
    total: 0,
    bytesPerSecond: 0,
    message: null
  };
  var updaterBound = false;

  function defaultOptMap() {
    var map = {};
    (window.NG_OPT_ITEMS || []).forEach(function (o) { map[o.key] = o.def; });
    return map;
  }

  function locText(val) {
    if (!val) return "";
    if (typeof val === "string") return val;
    if (state.lang === "ro") return val.ro || val.en || "";
    return val.en || val.ro || "";
  }

  /* Etichetele de optiuni din NG_OPT_ITEMS pot fi siruri simple sau {ro, en} */
  function locOptText(val) {
    if (!val) return "";
    if (typeof val === "object") {
      if (state.lang === "ro") return val.ro || val.en || "";
      return val.en || val.ro || "";
    }
    return String(val);
  }

  /* Indexul neutru al unui item de optimizare: prima varianta fara castig
     sau pierdere de FPS. Indexul 0 nu e intotdeauna cel neutru. */
  function optNeutralIdx(it) {
    for (var i = 0; i < it.fps.length; i++) {
      if (!(it.fps[i] || 0)) return i;
    }
    return 0;
  }

  function optIsOff(it, idx) {
    var opt = it.opts[idx];
    if (!opt) return false;
    var label = typeof opt === "object" ? (opt.en || "") : String(opt);
    return label === "Off" || label === "Dezactivat";
  }

  /* Patch traduceri RO + titluri curate (fara emoji) pentru NG_CATEGORIES */
  (function patchCatRo() {
    /* Titluri curate pentru categorii - suprascriu titlurile cu emoji stricate din catalog */
    var cleanTitles = {
      modpacks:    { ro: "\uD83E\uDDE9 Modpack-uri",   en: "\uD83E\uDDE9 Modpacks",     ru: "\uD83E\uDDE9 \u0421\u0431\u043E\u0440\u043A\u0438",       de: "\uD83E\uDDE9 Modpacks" },
      improvements:{ ro: "\u2699\uFE0F Imbunatatiri",  en: "\u2699\uFE0F Improvements", ru: "\u2699\uFE0F \u0423\u043B\u0443\u0447\u0448\u0435\u043D\u0438\u044F",    de: "\u2699\uFE0F Verbesserungen" },
      effects:     { ro: "\u2728 Efecte",        en: "\u2728 Effects",       ru: "\u2728 \u042D\u0444\u0444\u0435\u043A\u0442\u044B",      de: "\u2728 Effekte" },
      "interface": { ro: "\uD83D\uDDA5\uFE0F Interfata",     en: "\uD83D\uDDA5\uFE0F Interface",     ru: "\uD83D\uDDA5\uFE0F \u0418\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441",    de: "\uD83D\uDDA5\uFE0F Schnittstelle" },
      sounds:      { ro: "\uD83D\uDD0A Sunete",        en: "\uD83D\uDD0A Sounds",        ru: "\uD83D\uDD0A \u0417\u0432\u0443\u043A\u0438",        de: "\uD83D\uDD0A Sounds" },
      skins:       { ro: "\uD83D\uDD2B Skinuri",       en: "\uD83D\uDD2B Skins",         ru: "\uD83D\uDD2B \u0421\u043A\u0438\u043D\u044B",        de: "\uD83D\uDD2B Skins" },
      clothing:    { ro: "\uD83D\uDC55 Imbracaminte",  en: "\uD83D\uDC55 Clothing",      ru: "\uD83D\uDC55 \u041E\u0434\u0435\u0436\u0434\u0430",       de: "\uD83D\uDC55 Kleidung" }
    };

    /* Subcategorii curate - suprascriu titlurile cu emoji stricate */
    var cleanSubs = {
      modpacks: {
        181: { ro:"\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67 Familii",          en:"\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67 Families",          ru:"\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67 \u0421\u0435\u043C\u044C\u0438",           de:"\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67 Familien" },
        155: { ro:"\uD83C\uDFDA\uFE0F Ghetto",           en:"\uD83C\uDFDA\uFE0F Ghetto",            ru:"\uD83C\uDFDA\uFE0F \u0413\u0435\u0442\u0442\u043E",           de:"\uD83C\uDFDA\uFE0F Ghetto" },
        153: { ro:"\uD83C\uDFAC Media",            en:"\uD83C\uDFAC Media",             ru:"\uD83C\uDFAC \u041C\u0435\u0434\u0438\u0430",           de:"\uD83C\uDFAC Medien" },
        154: { ro:"\uD83C\uDF38 Primavara si Vara",en:"\uD83C\uDF38 Spring and Summer", ru:"\uD83C\uDF38 \u0412\u0435\u0441\u043D\u0430 \u0438 \u043B\u0435\u0442\u043E",    de:"\uD83C\uDF38 Fr\u00FChling & Sommer" },
        185: { ro:"\uD83C\uDF42 Toamna",           en:"\uD83C\uDF42 Autumn",            ru:"\uD83C\uDF42 \u041E\u0441\u0435\u043D\u044C",           de:"\uD83C\uDF42 Herbst" },
        184: { ro:"\u2744\uFE0F Iarna",            en:"\u2744\uFE0F Winter",            ru:"\u2744\uFE0F \u0417\u0438\u043C\u0430",            de:"\u2744\uFE0F Winter" }
      },
      improvements: {
        64:  { ro:"\uD83D\uDEE3\uFE0F Sosele",           en:"\uD83D\uDEE3\uFE0F Roads",             ru:"\uD83D\uDEE3\uFE0F \u0414\u043E\u0440\u043E\u0433\u0438",          de:"\uD83D\uDEE3\uFE0F Stra\u00DFen" },
        68:  { ro:"\uD83D\uDCA1 Becuri strada",    en:"\uD83D\uDCA1 Streetlights",      ru:"\uD83D\uDCA1 \u0424\u043E\u043D\u0430\u0440\u0438",          de:"\uD83D\uDCA1 Laternen" },
        166: { ro:"\uD83E\uDEA7 Reclame",          en:"\uD83E\uDEA7 Billboards",        ru:"\uD83E\uDEA7 \u0411\u0438\u043B\u0431\u043E\u0440\u0434\u044B",        de:"\uD83E\uDEA7 Werbetafeln" },
        179: { ro:"\u26FD Benzinarii",       en:"\u26FD Gas Stations",      ru:"\u26FD \u0417\u0430\u043F\u0440\u0430\u0432\u043A\u0438",        de:"\u26FD Tankstellen" },
        180: { ro:"\uD83C\uDFE2 Cladiri",          en:"\uD83C\uDFE2 Buildings",         ru:"\uD83C\uDFE2 \u0417\u0434\u0430\u043D\u0438\u044F",          de:"\uD83C\uDFE2 Geb\u00E4ude" },
        172: { ro:"\uD83D\uDEA8 Lumini sirena",    en:"\uD83D\uDEA8 Siren Lights",      ru:"\uD83D\uDEA8 \u0421\u0438\u0440\u0435\u043D\u044B",          de:"\uD83D\uDEA8 Sirenenlichter" },
        156: { ro:"\uD83C\uDF3F Vegetatie",        en:"\uD83C\uDF3F Vegetation",        ru:"\uD83C\uDF3F \u0420\u0430\u0441\u0442\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C",  de:"\uD83C\uDF3F Vegetation" },
        168: { ro:"\uD83D\uDCA7 Apa",              en:"\uD83D\uDCA7 Water",             ru:"\uD83D\uDCA7 \u0412\u043E\u0434\u0430",            de:"\uD83D\uDCA7 Wasser" },
        133: { ro:"\u2601\uFE0F Nori",             en:"\u2601\uFE0F Clouds",            ru:"\u2601\uFE0F \u041E\u0431\u043B\u0430\u043A\u0430",           de:"\u2601\uFE0F Wolken" },
        112: { ro:"\uD83C\uDF03 Cer de noapte",    en:"\uD83C\uDF03 Night sky",         ru:"\uD83C\uDF03 \u041D\u043E\u0447\u043D\u043E\u0435 \u043D\u0435\u0431\u043E",     de:"\uD83C\uDF03 Nachthimmel" },
        176: { ro:"\uD83C\uDF0C Calea Lactee",     en:"\uD83C\uDF0C Milky Way",         ru:"\uD83C\uDF0C \u041C\u043B\u0435\u0447\u043D\u044B\u0439 \u043F\u0443\u0442\u044C", de:"\uD83C\uDF0C Milchstra\u00DFe" },
        148: { ro:"\uD83C\uDF20 Aurora Boreala",   en:"\uD83C\uDF20 Northern Lights",   ru:"\uD83C\uDF20 \u0421\u0435\u0432\u0435\u0440\u043D\u043E\u0435 \u0441\u0438\u044F\u043D\u0438\u0435", de:"\uD83C\uDF20 Nordlichter" },
        157: { ro:"\uD83D\uDDFA\uFE0F Mapping",    en:"\uD83D\uDDFA\uFE0F Mapping",     ru:"\uD83D\uDDFA\uFE0F \u041C\u0430\u043F\u043F\u0438\u043D\u0433",         de:"\uD83D\uDDFA\uFE0F Mapping" },
        164: { ro:"\uD83D\uDCE6 Obiecte",          en:"\uD83D\uDCE6 Objects",           ru:"\uD83D\uDCE6 \u041E\u0431\u044A\u0435\u043A\u0442\u044B",          de:"\uD83D\uDCE6 Objekte" },
        178: { ro:"\uD83C\uDFA8 Decaluri",         en:"\uD83C\uDFA8 Decals",            ru:"\uD83C\uDFA8 \u0414\u0435\u043A\u0430\u043B\u0438",           de:"\uD83C\uDFA8 Aufkleber" },
        177: { ro:"\uD83D\uDECB\uFE0F Interioare",  en:"\uD83D\uDECB\uFE0F Interiors",   ru:"\uD83D\uDECB\uFE0F \u0418\u043D\u0442\u0435\u0440\u044C\u0435\u0440\u044B",      de:"\uD83D\uDECB\uFE0F Innenr\u00E4ume" },
        76:  { ro:"\uD83D\uDCA8 Motion blur",      en:"\uD83D\uDCA8 Motion blur",       ru:"\uD83D\uDCA8 \u0420\u0430\u0437\u043C\u044B\u0442\u0438\u0435",         de:"\uD83D\uDCA8 Bewegungsunsch\u00E4rfe" },
        129: { ro:"\u2728 Aspect",           en:"\u2728 Appearance",        ru:"\u2728 \u0412\u043D\u0435\u0448\u043D\u043E\u0441\u0442\u044C",        de:"\u2728 Erscheinungsbild" },
        183: { ro:"\uD83E\uDE79 Patch-uri",         en:"\uD83E\uDE79 Patches",           ru:"\uD83E\uDE79 \u041F\u0430\u0442\u0447\u0438",            de:"\uD83E\uDE79 Patches" }
      },
      effects: {
        80:  { ro:"\uD83D\uDCA5 Efecte la impact", en:"\uD83D\uDCA5 On-hit effects",    ru:"\uD83D\uDCA5 \u042D\u0444\u0444\u0435\u043A\u0442\u044B \u043F\u043E\u043F\u0430\u0434\u0430\u043D\u0438\u044F", de:"\uD83D\uDCA5 Treffereffekte" },
        149: { ro:"\uD83D\uDD34 Tracere",          en:"\uD83D\uDD34 Tracers",           ru:"\uD83D\uDD34 \u0422\u0440\u0430\u0441\u0441\u0435\u0440\u044B",         de:"\uD83D\uDD34 Tracer" },
        173: { ro:"\uD83D\uDD25 Afterburn",        en:"\uD83D\uDD25 Afterburn",         ru:"\uD83D\uDD25 \u0414\u043E\u0433\u043E\u0440\u0430\u043D\u0438\u0435",        de:"\uD83D\uDD25 Auspuffknallen" },
        113: { ro:"\uD83D\uDCA8 Fum drift",        en:"\uD83D\uDCA8 Drift smoke",       ru:"\uD83D\uDCA8 \u0414\u044B\u043C \u0434\u0440\u0438\u0444\u0442\u0430",      de:"\uD83D\uDCA8 Drift-Rauch" },
        174: { ro:"\uD83D\uDD2B Foc teava",        en:"\uD83D\uDD2B Muzzle",            ru:"\uD83D\uDD2B \u0412\u0441\u043F\u044B\u0448\u043A\u0438",          de:"\uD83D\uDD2B M\u00FCndungsfeuer" },
        175: { ro:"\uD83D\uDCA3 Foc si explozii",  en:"\uD83D\uDCA3 Fire & Explosions", ru:"\uD83D\uDCA3 \u041E\u0433\u043E\u043D\u044C \u0438 \u0432\u0437\u0440\u044B\u0432\u044B",  de:"\uD83D\uDCA3 Feuer & Explosionen" }
      },
      "interface": {
        135: { ro:"\uD83D\uDD0D Zoom minimap",     en:"\uD83D\uDD0D Minimap Zoom",      ru:"\uD83D\uDD0D \u0417\u0443\u043C \u043C\u0438\u043D\u0438\u043A\u0430\u0440\u0442\u044B",   de:"\uD83D\uDD0D Minimap-Zoom" },
        65:  { ro:"\uD83D\uDDFA\uFE0F Harta",      en:"\uD83D\uDDFA\uFE0F Map",         ru:"\uD83D\uDDFA\uFE0F \u041A\u0430\u0440\u0442\u0430",           de:"\uD83D\uDDFA\uFE0F Karte" },
        62:  { ro:"\uD83C\uDFA8 Design minimap",   en:"\uD83C\uDFA8 Minimap design",    ru:"\uD83C\uDFA8 \u0414\u0438\u0437\u0430\u0439\u043D \u043C\u0438\u043D\u0438\u043A\u0430\u0440\u0442\u044B", de:"\uD83C\uDFA8 Minimap-Design" },
        150: { ro:"\uD83D\uDCCC Layout minimap",   en:"\uD83D\uDCCC Minimap layout",    ru:"\uD83D\uDCCC \u041F\u043E\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u043C\u0438\u043D\u0438\u043A\u0430\u0440\u0442\u044B", de:"\uD83D\uDCCC Minimap-Layout" },
        67:  { ro:"\uD83C\uDFAF Reticul",          en:"\uD83C\uDFAF Crosshair",         ru:"\uD83C\uDFAF \u041F\u0440\u0438\u0446\u0435\u043B",           de:"\uD83C\uDFAF Fadenkreuz" },
        79:  { ro:"\uD83E\uDDEA Efecte substante", en:"\uD83E\uDDEA Substance effects", ru:"\uD83E\uDDEA \u042D\u0444\u0444\u0435\u043A\u0442\u044B \u0432\u0435\u0449\u0435\u0441\u0442\u0432", de:"\uD83E\uDDEA Substanzeffekte" },
        110: { ro:"\uD83D\uDDA5\uFE0F Monitoare 21:9", en:"\uD83D\uDDA5\uFE0F For 21:9 monitors", ru:"\uD83D\uDDA5\uFE0F \u0414\u043B\u044F 21:9",         de:"\uD83D\uDDA5\uFE0F F\u00FCr 21:9-Monitore" }
      },
      sounds: {
        111: { ro:"\uD83D\uDD2B Sunete arme",      en:"\uD83D\uDD2B Weapon sounds",     ru:"\uD83D\uDD2B \u0417\u0432\u0443\u043A\u0438 \u043E\u0440\u0443\u0436\u0438\u044F",    de:"\uD83D\uDD2B Waffensounds" },
        170: { ro:"\uD83D\uDEA8 Semnale urgenta",  en:"\uD83D\uDEA8 Emergency signals", ru:"\uD83D\uDEA8 \u0421\u043F\u0435\u0446\u0441\u0438\u0433\u043D\u0430\u043B\u044B",     de:"\uD83D\uDEA8 Sondersignale" },
        171: { ro:"\uD83C\uDF2C\uFE0F Zgomot fundal", en:"\uD83C\uDF2C\uFE0F Background noise", ru:"\uD83C\uDF2C\uFE0F \u0424\u043E\u043D\u043E\u0432\u044B\u0439 \u0448\u0443\u043C", de:"\uD83C\uDF2C\uFE0F Hintergrundger\u00E4usch" },
        78:  { ro:"\uD83D\uDD0A Sunet la impact",  en:"\uD83D\uDD0A Sound on hit",      ru:"\uD83D\uDD0A \u0417\u0432\u0443\u043A \u043F\u043E\u043F\u0430\u0434\u0430\u043D\u0438\u044F",  de:"\uD83D\uDD0A Treffersound" },
        105: { ro:"\uD83C\uDFB5 Muzica incarcare", en:"\uD83C\uDFB5 Loading Screen Music", ru:"\uD83C\uDFB5 \u041C\u0443\u0437\u044B\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438", de:"\uD83C\uDFB5 Ladebildschirmmusik" }
      },
      skins: {
        186: { ro:"\uD83C\uDF92 Gunpacks", en:"\uD83C\uDF92 Gunpacks", ru:"\uD83C\uDF92 \u0413\u0430\u043D\u043F\u0430\u043A\u0438", de:"\uD83C\uDF92 Waffenpakete" }
      },
      clothing: {
        89:  { ro:"\uD83E\uDDBA Vesta protectie",  en:"\uD83E\uDDBA Body Armor",        ru:"\uD83E\uDDBA \u0411\u0440\u043E\u043D\u0435\u0436\u0438\u043B\u0435\u0442",      de:"\uD83E\uDDBA K\u00F6rperpanzer" },
        90:  { ro:"\uD83C\uDF92 Accesorii spate",  en:"\uD83C\uDF92 Back accessories",  ru:"\uD83C\uDF92 \u041D\u0430 \u0441\u043F\u0438\u043D\u0443",        de:"\uD83C\uDF92 R\u00FCckenzubeh\u00F6r" },
        99:  { ro:"\uD83E\uDE7A Trusa medicala",   en:"\uD83E\uDE7A First aid kit",     ru:"\uD83E\uDE7A \u0410\u043F\u0442\u0435\u0447\u043A\u0430",          de:"\uD83E\uDE7A Erste-Hilfe-Kasten" },
        100: { ro:"\uD83C\uDFAD Masca",            en:"\uD83C\uDFAD Mask",              ru:"\uD83C\uDFAD \u041C\u0430\u0441\u043A\u0430",            de:"\uD83C\uDFAD Maske" },
        101: { ro:"\uD83E\uDDE5 Pulover guler",    en:"\uD83E\uDDE5 Turtleneck",        ru:"\uD83E\uDDE5 \u0412\u043E\u0434\u043E\u043B\u0430\u0437\u043A\u0430",        de:"\uD83E\uDDE5 Rollkragenpullover" },
        123: { ro:"\u26D3\uFE0F Lant",             en:"\u26D3\uFE0F Chain",             ru:"\u26D3\uFE0F \u0426\u0435\u043F\u044C",            de:"\u26D3\uFE0F Kette" },
        130: { ro:"\uD83D\uDC54 Uniforma",         en:"\uD83D\uDC54 Uniform",           ru:"\uD83D\uDC54 \u0424\u043E\u0440\u043C\u0430",           de:"\uD83D\uDC54 Uniform" },
        72:  { ro:"\uD83D\uDC56 Pantaloni",        en:"\uD83D\uDC56 Pants",             ru:"\uD83D\uDC56 \u0428\u0442\u0430\u043D\u044B",           de:"\uD83D\uDC56 Hosen" },
        88:  { ro:"\uD83D\uDC5F Pantofi",          en:"\uD83D\uDC5F Shoes",             ru:"\uD83D\uDC5F \u041E\u0431\u0443\u0432\u044C",           de:"\uD83D\uDC5F Schuhe" }
      }
    };

    (window.NG_CATEGORIES || []).forEach(function(cat) {
      if (cleanTitles[cat.key]) {
        cat.title = cleanTitles[cat.key];
      }
      var subMap = cleanSubs[cat.key] || {};
      (cat.subcategories || []).forEach(function(s) {
        if (subMap[s.id]) {
          s.title = subMap[s.id];
        }
      });
    });
  })();

  // Merge custom mods from mods.js (window.MODS) with full 1,129 swave mods Catalog
  var cachedMergedMods = null;
  function getAllMods() {
    if (!cachedMergedMods) {
      var base = (window.NG_LIB_MODS || []).slice();
      if (Array.isArray(window.MODS) && window.MODS.length) {
        var custom = window.MODS.map(function (m, idx) {
          var id = String(m.id || ("custom_" + idx));
          var textObj = m.text || {};
          var shortText = textObj[state.lang] || textObj.ro || textObj.en || "";
          if (m.installed && state.installedMods[id] === undefined && !saved.installedMods) {
            state.installedMods[id] = { date: "17.12.2026" };
          }
          return {
            id: id,
            numId: id,
            title: typeof m.title === "object" ? m.title : { en: m.title || m.name || ("Mod " + (idx + 1)), ro: m.title || m.name },
            sub: m.sub || shortText,
            category: m.category || "improvements",
            subcatId: m.subcatId || null,
            subcatTitle: { en: m.sub || "" },
            tiers: m.crown ? ["premium"] : ["free"],
            crown: !!m.crown,
            free: !m.crown,
            tryFree: false,
            tempFree: false,
            best: false,
            beta: !!m.beta,
            gen: ["gen8", "gen9"],
            downloads: m.downloads || 0,
            created_at: m.created_at || "2026-12-17",
            img: m.img || m.image || "backgrounds/day.svg",
            images: (m.images && m.images.length) ? m.images : [m.img || m.image || "backgrounds/day.svg"],
            video: m.video || null,
            youtube: null,
            desc: m.desc || shortText || "",
            tags: m.tags || [],
            gunshot_sounds: null
          };
        });
        cachedMergedMods = custom.concat(base);
      } else {
        cachedMergedMods = base;
      }
      for (var i = 0; i < cachedMergedMods.length; i++) {
        var mm = cachedMergedMods[i];
        mm._ts = Date.parse(mm.created_at || "2026-01-01") || 0;
        mm._search = ((mm.title && (mm.title.en || "")) + " " + (mm.title && (mm.title.ru || "")) + " " + (mm.title && (mm.title.ro || "")) + " " + (mm.subcatTitle && (mm.subcatTitle.en || "") + " " + (mm.subcatTitle.ro || "") + " " + (mm.subcatTitle.ru || ""))).toLowerCase();
      }
    }
    return cachedMergedMods;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        lang: state.lang,
        isGold: state.isGold,
        goldPlan: state.goldPlan,
        scale: state.scale,
        gtaDir: state.gtaDir,
        snowEnabled: state.snowEnabled,
        seasonEffect: state.seasonEffect,
        customPresets: state.customPresets,
        installedMods: state.installedMods,
        installedGraphics: state.installedGraphics,
        pastMods: state.pastMods,
        optApplied: state.optApplied,
        optPresetMaxFpsV1: true,
        soundVolume: state.soundVolume,
        dlDone: state.dlDone.slice(0, 14)
      }));
    } catch (e) {}
  }

  function t() {
    return window.NG_TRANS[state.lang] || window.NG_TRANS.en;
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDl(n) {
    n = Number(n) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
    if (n >= 1000) return Math.round(n / 1000) + "K";
    return String(n);
  }

  function findMod(id) {
    return getAllMods().find(function (m) { return String(m.id) === String(id); }) || null;
  }

  function findGfx(id) {
    return (window.SM_GRAPHICS_MODS || []).find(function (g) { return Number(g.id) === Number(id); }) || window.SM_GRAPHICS_MODS[0];
  }

  var toastTimer = null;
  function showToast(title, sub) {
    state.toast = { title: title, sub: sub || "" };
    renderOverlays();
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      state.toast = null;
      renderOverlays();
    }, 3400);
  }

  function applyScale() {
    var root = document.getElementById("appRoot");
    if (!root) return;
    var s = Number(state.scale) || 1;
    root.style.zoom = "";
    if (Math.abs(s - 1) < 0.001) {
      root.style.width = "";
      root.style.height = "";
      root.style.transform = "";
      root.style.transformOrigin = "";
    } else {
      root.style.width = (100 / s).toFixed(4) + "%";
      root.style.height = (100 / s).toFixed(4) + "%";
      root.style.transform = "scale(" + s + ")";
      root.style.transformOrigin = "0 0";
    }
    positionFloatingBar(false);
  }

  function updateRangeFill(input) {
    if (!input || !input.style) return;
    var min = parseFloat(input.min || "0");
    var max = parseFloat(input.max || "100");
    var val = parseFloat(input.value || "0");
    var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    pct = Math.max(0, Math.min(100, pct));
    if (input.style.setProperty) input.style.setProperty("--slider-pct", pct.toFixed(1) + "%");
  }

  /* ------------------------------------------------------------------ */
  /* Snowfall Canvas Effect                                             */
  /* ------------------------------------------------------------------ */
  var snowRaf = null;
  var flakes = [];
  function syncSnowEffect() {
    var ice = document.getElementById("iceOverlay");
    var canvas = document.getElementById("snowCanvas");
    var season = state.seasonEffect || "none";
    var active = season !== "none";
    if (ice) ice.classList.toggle("visible", season === "winter");
    if (!canvas) return;
    canvas.style.opacity = active ? "1" : "0";
    canvas.classList.toggle("visible", active);
    if (active && !snowRaf) {
      var ctx = canvas.getContext("2d");
      canvas.width = window.screen.width;
      canvas.height = window.screen.height;
      flakes = [];
      for (var i = 0; i < 55; i++) {
        flakes.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          r: 5 + Math.random() * 7,
          s: 0.3 + Math.random() * 0.5,
          d: (Math.random() - 0.5) * 0.3,
          rot: Math.random() * Math.PI * 2,
          sway: Math.random() * Math.PI * 2,
          swaySpeed: 0.005 + Math.random() * 0.01
        });
      }

      function drawWinter(ctx, f) {
        var r = f.r;
        ctx.strokeStyle = "rgba(244,247,255,0.75)";
        ctx.lineWidth = r * 0.35;
        ctx.lineCap = "round";
        for (var a = 0; a < 6; a++) {
          ctx.save();
          ctx.rotate(a * Math.PI / 3);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, -r * 0.5); ctx.lineTo(r * 0.28, -r * 0.72); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, -r * 0.5); ctx.lineTo(-r * 0.28, -r * 0.72); ctx.stroke();
          ctx.restore();
        }
      }

      function drawLeaf(ctx, f, r, colorInner, colorOuter) {
        ctx.save();
        ctx.scale(r / 10, r / 10);
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.bezierCurveTo(5, -6, 7, 0, 5, 6);
        ctx.bezierCurveTo(3, 10, -3, 10, -5, 6);
        ctx.bezierCurveTo(-7, 0, -5, -6, 0, -10);
        ctx.fillStyle = colorInner;
        ctx.fill();
        ctx.strokeStyle = colorOuter;
        ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -4); ctx.bezierCurveTo(4, -1, 5, 3, 3, 7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -4); ctx.bezierCurveTo(-4, -1, -5, 3, -3, 7); ctx.stroke();
        ctx.restore();
      }

      function drawAutumn(ctx, f) {
        var cols = [
          ["rgba(220,80,20,0.85)","rgba(160,40,0,0.7)"],
          ["rgba(230,120,30,0.85)","rgba(170,70,10,0.7)"],
          ["rgba(200,150,30,0.85)","rgba(140,90,10,0.7)"],
          ["rgba(180,60,20,0.85)","rgba(120,30,0,0.7)"]
        ];
        var c = cols[Math.floor(f.rot * 3) % cols.length];
        drawLeaf(ctx, f, f.r, c[0], c[1]);
      }

      function drawSpring(ctx, f) {
        var r = f.r * 1.1;
        ctx.save();
        ctx.scale(r / 10, r / 10);
        var cols = ["rgba(255,182,215,0.88)","rgba(255,160,200,0.85)","rgba(250,200,225,0.88)","rgba(255,140,185,0.85)"];
        var col = cols[Math.floor(f.sway * 3) % cols.length];
        for (var p = 0; p < 5; p++) {
          ctx.save();
          ctx.rotate(p * Math.PI * 2 / 5);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(3, -2, 4, -6, 0, -9);
          ctx.bezierCurveTo(-4, -6, -3, -2, 0, 0);
          ctx.fillStyle = col;
          ctx.fill();
          ctx.strokeStyle = "rgba(220,100,150,0.4)";
          ctx.lineWidth = 0.4;
          ctx.stroke();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,220,100,0.9)";
        ctx.fill();
        ctx.restore();
      }

      function drawSummer(ctx, f) {
        var cols = [
          ["rgba(80,170,50,0.85)","rgba(40,120,20,0.7)"],
          ["rgba(60,150,40,0.85)","rgba(30,100,15,0.7)"],
          ["rgba(100,190,60,0.85)","rgba(55,135,25,0.7)"]
        ];
        var c = cols[Math.floor(f.rot * 2) % cols.length];
        drawLeaf(ctx, f, f.r, c[0], c[1]);
      }

      function tick() {
        var curSeason = state.seasonEffect || "none";
        if (curSeason === "none") { snowRaf = null; return; }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        flakes.forEach(function (f) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          if (curSeason === "winter") drawWinter(ctx, f);
          else if (curSeason === "spring") drawSpring(ctx, f);
          else if (curSeason === "summer") drawSummer(ctx, f);
          else if (curSeason === "autumn") drawAutumn(ctx, f);
          ctx.restore();
          f.y += f.s;
          f.sway += f.swaySpeed;
          f.x += f.d + Math.sin(f.sway) * 0.5;
          f.rot += (curSeason === "winter") ? 0.008 : 0.015;
          if (f.y > canvas.height + 10) { f.y = -10; f.x = Math.random() * canvas.width; }
          if (f.x > canvas.width + 10) f.x = -10;
          if (f.x < -10) f.x = canvas.width + 10;
        });
        snowRaf = requestAnimationFrame(tick);
      }
      snowRaf = requestAnimationFrame(tick);
    }
    if (!active) { flakes = []; snowRaf = null; }
  }

  /* ------------------------------------------------------------------ */
  /* Optimization Helpers                                               */
  /* ------------------------------------------------------------------ */
  function optTotalFps() {
    var total = 0;
    window.NG_OPT_ITEMS.forEach(function (item) {
      var idx = state.optCur[item.key] || 0;
      /* delta fata de prima optiune cu fps 0 (starea neutra) */
      var neutralFps = 0;
      for (var n = 0; n < item.fps.length; n++) {
        if (!(item.fps[n] || 0)) { neutralFps = 0; break; }
      }
      total += (item.fps[idx] || 0) - neutralFps;
    });
    return total;
  }

  function optHasPending() {
    return window.NG_OPT_ITEMS.some(function (item) {
      return (state.optCur[item.key] || 0) !== (state.optApplied[item.key] || 0);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Download Queue & Installer Engine                                  */
  /* ------------------------------------------------------------------ */
  var dlInterval = null;
  var dlTotalBatch = 0;
  var dlDoneBatch = 0;

  function enqueueInstall(item) {
    var activeCount = (state.dlActive ? 1 : 0) + state.dlQueue.length;
    if (!state.isGold && activeCount >= 3) {
      state.discountOpen = true;
      renderOverlays();
      return;
    }
    var job = {
      uid: Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      kind: item.kind,
      id: item.id,
      title: item.title,
      img: item.img || fallbackForCat(item.category),
      sizeMb: item.sizeMb || (item.kind === "graphics" ? 950 : 28),
      progress: 0,
      stage: 0,
      speed: state.isGold ? (140 + Math.random() * 65) : (22 + Math.random() * 18),
      presetId: item.presetId || null
    };
    state.dlQueue.push(job);
    dlTotalBatch++;
    if (!state.dlActive) startNextDownload();
    updateSidebarDlUI();
    if (state.dlOpen) renderOverlays();
  }

  function startNextDownload() {
    if (state.dlActive || !state.dlQueue.length) {
      if (!state.dlActive && !state.dlQueue.length) {
        dlTotalBatch = 0;
        dlDoneBatch = 0;
        if (dlInterval) { clearInterval(dlInterval); dlInterval = null; }
      }
      updateSidebarDlUI();
      return;
    }
    state.dlActive = state.dlQueue.shift();
    updateSidebarDlUI();
    if (dlInterval) clearInterval(dlInterval);
    dlInterval = setInterval(function () {
      if (!state.dlActive) return;
      var step = state.isGold ? 14 : 7;
      state.dlActive.progress += step;
      if (state.dlActive.progress < 65) state.dlActive.stage = 0;
      else if (state.dlActive.progress < 85) state.dlActive.stage = 1;
      else state.dlActive.stage = 2;

      if (state.dlActive.progress >= 100) {
        finishActiveDownload();
      } else {
        updateSidebarDlUI();
        if (state.dlOpen) updateDlDrawerProgress();
      }
    }, 170);
  }

  function finishActiveDownload() {
    var job = state.dlActive;
    if (!job) return;
    state.dlActive = null;
    dlDoneBatch++;

    var today = new Date().toLocaleDateString("ro-RO");
    if (job.kind === "graphics") {
      state.installedGraphics = { id: Number(job.id), presetId: job.presetId || "preset_0", date: today };
    } else {
      state.installedMods[String(job.id)] = { date: today };
      if (state.pastMods.indexOf(String(job.id)) === -1) state.pastMods.unshift(String(job.id));
    }

    state.dlDone.unshift({
      kind: job.kind,
      id: job.id,
      title: job.title,
      img: job.img,
      date: today
    });
    state.dlDone = state.dlDone.slice(0, 14);
    saveState();

    var tr = t();
    showToast(tr.notification.installDoneTitle, job.title + " — " + tr.notification.installDoneSub);

    startNextDownload();
    renderMainContent();
    if (state.dlOpen) renderOverlays();
  }

  function skipActiveDownload() {
    if (state.dlActive) finishActiveDownload();
    else { state.dlOpen = false; renderOverlays(); }
  }

  function cancelQueuedJob(uid) {
    if (state.dlActive && state.dlActive.uid === uid) {
      state.dlActive = null;
      if (dlInterval) { clearInterval(dlInterval); dlInterval = null; }
      startNextDownload();
    } else {
      state.dlQueue = state.dlQueue.filter(function (j) { return j.uid !== uid; });
    }
    updateSidebarDlUI();
    renderOverlays();
  }

  function uninstallMod(modId) {
    delete state.installedMods[String(modId)];
    saveState();
    var tr = t();
    showToast(tr.notification.removedTitle, tr.notification.removedSub);
    renderMainContent();
    renderOverlays();
  }

  function requestInstallMod(mod) {
    if (mod.crown && !state.isGold) {
      state.discountOpen = true;
      renderOverlays();
      return;
    }
    state.safetyModal = {
      mod: mod,
      onConfirm: function () {
        enqueueInstall({
          kind: "mod",
          id: mod.id,
          title: locText(mod.title),
          img: mod.img || fallbackForCat(mod.category),
          category: mod.category,
          sizeMb: 24 + (Number(mod.numId || 10) % 180)
        });
      }
    };
    renderOverlays();
  }

  /* ------------------------------------------------------------------ */
  /* Audio Preview (Real swave mods MP3 + Web Audio fallback)     */
  /* ------------------------------------------------------------------ */
  var currentAudioEl = null;
  var audioCtx = null;

  function playRealOrSynthSound(url, vol) {
    if (currentAudioEl) {
      try { currentAudioEl.pause(); currentAudioEl.currentTime = 0; } catch (e) {}
      currentAudioEl = null;
    }
    if (url) {
      try {
        var a = new Audio(url);
        a.volume = Math.max(0, Math.min(1, vol));
        currentAudioEl = a;
        var p = a.play();
        if (p && p.catch) p.catch(function () { playSynthFallback(vol); });
        return;
      } catch (e) {}
    }
    playSynthFallback(vol);
  }

  function playSynthFallback(vol) {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      var now = audioCtx.currentTime;
      var gain = audioCtx.createGain();
      gain.gain.setValueAtTime(Math.max(0.02, vol * 0.45), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      gain.connect(audioCtx.destination);
      var osc = audioCtx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.23);
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ */
  /* Navigation & Sidebar Floating Bar                                  */
  /* ------------------------------------------------------------------ */
  var sidebarMounted = false;
  var lastRenderedRoute = null;
  var lastOptRouteAnim = false;
  var lastModsViewAnimated = false;
  var dlCloseTimer = null;

  function navKeyForRoute(route) {
    if (route === "graphics" || route === "graphics-detail" || route === "graphics-install") return "graphics";
    if (route === "optimization") return "optimization";
    if (route === "mods" || route === "mod-detail" || route === "mods-old") return "mods";
    return "settings";
  }

  function closeDownloadsDrawer(afterCb) {
    if (!state.dlOpen) {
      if (afterCb) afterCb();
      return;
    }
    state.dlOpen = false;
    updateSidebar();
    var backdrop = document.getElementById("dlBackdrop");
    var drawer = document.getElementById("dlDrawer");
    if (backdrop && drawer) {
      if (dlCloseTimer) clearTimeout(dlCloseTimer);
      backdrop.classList.add("closing");
      drawer.classList.add("closing");
      dlCloseTimer = setTimeout(function () {
        dlCloseTimer = null;
        renderOverlays();
        if (afterCb) afterCb();
      }, 210);
    } else {
      renderOverlays();
      if (afterCb) afterCb();
    }
  }

  function positionFloatingBar(animate) {
    var navEl = document.getElementById("sidebarNav");
    var bar = document.getElementById("floatingBar");
    if (!navEl || !bar) return;
    var activeKey = navKeyForRoute(state.route);
    var targetBtn = state.dlOpen
      ? document.getElementById("dlToggleBtn")
      : navEl.querySelector('[data-nav="' + activeKey + '"]');
    if (!targetBtn) return;

    if (!animate) {
      bar.classList.add("floating-bar--no-anim");
    } else {
      bar.classList.remove("floating-bar--no-anim");
    }
    bar.style.opacity = "1";
    bar.style.transform = "translateY(" + targetBtn.offsetTop + "px)";

    if (!animate) {
      void bar.offsetWidth;
      requestAnimationFrame(function () {
        bar.classList.remove("floating-bar--no-anim");
      });
    }
  }

  function navigateTo(nextRoute, extra) {
    if (state.route === "optimization" && nextRoute !== "optimization" && optHasPending()) {
      state.optUnsavedDanger = true;
      renderMainContent();
      var notif = document.querySelector(".optimization-notification");
      if (notif) {
        notif.classList.remove("pulse");
        void notif.offsetWidth;
        notif.classList.add("pulse");
      }
      showToast(t().optimization.unsavedWarn, "");
      return;
    }
    state.optUnsavedDanger = false;
    state.dlOpen = false;
    state.sortDropOpen = false;
    closeSubcatDropdown();
    if (extra) Object.assign(state, extra);
    state.route = nextRoute;
    renderAll();
    var rEl = document.getElementById("routerLayout");
    if (rEl) rEl.scrollTop = 0;
  }

  function initSidebar() {
    var navEl = document.getElementById("sidebarNav");
    if (!navEl) return;
    var tr = t();
    var items = [
      { key: "graphics", icon: window.NG_ICONS.graphics, label: tr.menu.graphics },
      { key: "optimization", icon: window.NG_ICONS.optimization, label: tr.menu.optimization },
      { key: "mods", icon: window.NG_ICONS.mods, label: tr.menu.mods },
      { key: "settings", icon: window.NG_ICONS.settings, label: tr.menu.settings }
    ];

    var html =
      '<div class="floating-bar floating-bar--no-anim" id="floatingBar"><div class="floating-bar__block"></div></div>' +
      '<div class="main-menu__logo" id="ngLogoBtn" title="Swave Mods (Click: Snowfall)">' + window.NG_ICONS.logo + "</div>";

    items.forEach(function (it) {
      html +=
        '<button type="button" class="main-menu__item" data-nav="' + it.key + '">' +
          it.icon +
          '<div class="main-menu__item-description" data-nav-label="' + it.key + '">' + esc(it.label) + "</div>" +
        "</button>";
    });

    html +=
      '<div class="main-menu__item-layout">' +
        '<button type="button" class="main-menu__item" id="dlToggleBtn">' +
          window.NG_ICONS.downloads +
          '<div class="main-menu__estimate" id="dlEstimate">0 / 0</div>' +
          '<div class="main-menu__item-progress-bar-layout" id="dlBarLayout">' +
            '<div class="main-menu__item-progress-bar" id="dlBarFill"></div>' +
          "</div>" +
          '<div class="main-menu__item-description" data-nav-label="downloads">' + esc(tr.menu.downloads) + "</div>" +
        "</button>" +
      "</div>";

    navEl.innerHTML = html;
    sidebarMounted = true;

    document.getElementById("ngLogoBtn").addEventListener("click", function () {
      syncSnowEffect();
    });

    var winMin = document.getElementById("winMinBtn");
    var winClose = document.getElementById("winCloseBtn");
    if (winMin && window.windowControls) winMin.addEventListener("click", function () { window.windowControls.minimize(); });
    if (winClose && window.windowControls) winClose.addEventListener("click", function () { window.windowControls.close(); });

    navEl.querySelectorAll("[data-nav]").forEach(function (btn) {
      btn.addEventListener("click", function () { navigateTo(btn.getAttribute("data-nav")); });
    });

    document.getElementById("dlToggleBtn").addEventListener("click", function () {
      if (state.dlOpen) {
        closeDownloadsDrawer();
      } else {
        if (dlCloseTimer) { clearTimeout(dlCloseTimer); dlCloseTimer = null; }
        state.dlOpen = true;
        updateSidebar();
        renderOverlays();
      }
    });

    updateSidebar(false);
    updateSidebarDlUI();
  }

  function updateSidebar(animateBar) {
    var navEl = document.getElementById("sidebarNav");
    if (!navEl) return;
    if (!sidebarMounted || !document.getElementById("floatingBar")) {
      initSidebar();
      return;
    }
    var tr = t();
    var activeKey = navKeyForRoute(state.route);
    var labelMap = {
      graphics: tr.menu.graphics,
      optimization: tr.menu.optimization,
      mods: tr.menu.mods,
      settings: tr.menu.settings,
      downloads: tr.menu.downloads
    };

    navEl.querySelectorAll("[data-nav]").forEach(function (btn) {
      var key = btn.getAttribute("data-nav");
      var isActive = !state.dlOpen && activeKey === key;
      btn.classList.toggle("active", isActive);
    });
    var dlBtn = document.getElementById("dlToggleBtn");
    if (dlBtn) dlBtn.classList.toggle("active", !!state.dlOpen);

    navEl.querySelectorAll("[data-nav-label]").forEach(function (el) {
      var k = el.getAttribute("data-nav-label");
      if (labelMap[k]) el.textContent = labelMap[k];
    });

    positionFloatingBar(animateBar !== false);
  }

  function renderSidebar() {
    updateSidebar(true);
  }

  function updateSidebarDlUI() {
    var est = document.getElementById("dlEstimate");
    var barLayout = document.getElementById("dlBarLayout");
    var barFill = document.getElementById("dlBarFill");
    if (!est || !barLayout || !barFill) return;
    var active = !!state.dlActive;
    est.classList.toggle("visible", active);
    barLayout.classList.toggle("visible", active);
    if (active) {
      var total = Math.max(1, dlTotalBatch);
      var done = Math.min(total, dlDoneBatch + 1);
      est.textContent = done + " / " + total;
      barFill.style.width = Math.min(100, state.dlActive.progress) + "%";
    }
  }

  var activeSubDrop = null;
  function closeSubcatDropdown() {
    if (activeSubDrop) { activeSubDrop.remove(); activeSubDrop = null; }
  }

  /* ------------------------------------------------------------------ */
  /* VIEW 1: GRAPHICS MODS (13 Official Redux Packs + Presets)          */
  /* ------------------------------------------------------------------ */
  function buildGfxInfoInnerHtml(sel, tr) {
    var isInstalled = state.installedGraphics && Number(state.installedGraphics.id) === Number(sel.id);
    var tiers = sel.tiers || [];
    var isBest = tiers.indexOf("best") !== -1;
    var isGold = tiers.indexOf("premium") !== -1;
    var isTryFree = tiers.indexOf("tryFree") !== -1;
    var isFree = tiers.indexOf("free") !== -1;
    var isTempFree = tiers.indexOf("temp_free") !== -1;
    var selTitle = locText(sel.title);

    var tagsHtml = "";
    if (isBest) tagsHtml += '<span class="graphics-modifications-info__tag">' + esc(tr.tags.best) + "</span>";
    if (isGold) tagsHtml += '<span class="graphics-modifications-info__tag graphics-modifications-info__tag--gold">' + window.NG_ICONS.gold + " Gold</span>";
    if (isFree) tagsHtml += '<span class="graphics-modifications-info__tag">' + window.NG_ICONS.free + " " + esc(tr.tags.free) + "</span>";
    if (isTempFree) tagsHtml += '<span class="graphics-modifications-info__tag">' + esc(tr.tags.tempFree) + "</span>";
    if (isTryFree) tagsHtml += '<span class="graphics-modifications-info__tag">' + esc(tr.tags.tryFree) + "</span>";
    tagsHtml += '<span class="graphics-modifications-info__tag">' + window.NG_ICONS.downloadArrow + " " + fmtDl(sel.downloads) + "</span>";
    if (isInstalled) tagsHtml += '<span class="graphics-modifications-info__tag" style="background:rgba(0,152,70,0.28);color:#2ecc71;">' + window.NG_ICONS.check + " " + esc(tr.tags.installed) + "</span>";

    return (
      '<div class="graphics-modifications-info__brand">' +
        (sel.logoLocal
          ? '<img class="graphics-modifications-info__logo" src="' + esc(sel.logoLocal) + '" alt="' + esc(selTitle) + '" />'
          : '<h1 class="graphics-modifications-info__title">' + esc(selTitle) + "</h1>") +
      "</div>" +
      '<p class="graphics-modifications-info__description">' + esc(locText(sel.desc)) + "</p>" +
      '<div class="graphics-modifications-info__tags">' + tagsHtml + "</div>"
    );
  }

  function bindGfxInfoActions() {
    var instBtn = document.getElementById("gfxOpenInstall");
    if (instBtn) instBtn.addEventListener("click", function () {
      state.gfxPresetIdx = 0;
      navigateTo("graphics-install");
    });
    var detBtn = document.getElementById("gfxOpenDetail");
    if (detBtn) detBtn.addEventListener("click", function () {
      state.gfxGalleryIdx = 0;
      navigateTo("graphics-detail");
    });
  }

  function crossfadeBg(curEl, nextBgStyle) {
    if (!curEl || !curEl.parentNode) return;
    var prev = curEl.cloneNode(false);
    prev.removeAttribute("id");
    prev.classList.add(curEl.className.split(" ")[0] + "--prev");
    prev.style.opacity = "1";
    curEl.parentNode.insertBefore(prev, curEl);
    curEl.style.opacity = "0";
    curEl.style.backgroundImage = nextBgStyle;
    void curEl.offsetWidth;
    requestAnimationFrame(function () {
      curEl.style.opacity = "1";
      prev.style.opacity = "0";
    });
    setTimeout(function () {
      if (prev && prev.parentNode) prev.remove();
    }, 480);
  }

  function updateGraphicsSelectionInPlace(root) {
    var tr = t();
    var sel = findGfx(state.gfxSelectedId);
    var bgUrl = sel.imgLocal || sel.imgRemote;
    var bgEl = document.getElementById("gfxBgLayer");
    crossfadeBg(bgEl, "url('" + esc(bgUrl) + "')");

    var infoEl = document.getElementById("gfxInfoPanel");
    if (infoEl) {
      infoEl.innerHTML = buildGfxInfoInnerHtml(sel, tr);
      infoEl.classList.remove("anim-slide-down", "anim-info-refresh");
      void infoEl.offsetWidth;
      infoEl.classList.add("anim-info-refresh");
      bindGfxInfoActions();
    }

    root.querySelectorAll("[data-gfx-card]").forEach(function (card) {
      var id = Number(card.getAttribute("data-gfx-card"));
      card.classList.toggle("active", id === Number(sel.id));
    });
  }

  function renderGraphicsView(root) {
    var tr = t();
    var packs = (window.SM_GRAPHICS_MODS || []).concat(
      state.customPresets.map(function(cp) {
        return {
          id: cp.id,
          title: { en: cp.title, ro: cp.title },
          imgLocal: cp.photos && cp.photos[0] ? cp.photos[0] : "",
          imgRemote: "",
          tiers: [],
          photos: cp.photos || [],
          desc: { en: cp.desc, ro: cp.desc },
          custom: true
        };
      })
    );
    var sel = packs.find(function(p) { return String(p.id) === String(state.gfxSelectedId); }) || packs[0];
    var animateEntrance = lastRenderedRoute !== "graphics";

    function renderCardItem(p, idx, isClone) {
      var active = Number(p.id) === Number(state.gfxSelectedId) || String(p.id) === String(state.gfxSelectedId);
      var pInstalled = state.installedGraphics && (Number(state.installedGraphics.id) === Number(p.id) || String(state.installedGraphics.id) === String(p.id));
      var pTiers = p.tiers || [];
      var pBest = pTiers.indexOf("best") !== -1;
      var pGold = pTiers.indexOf("premium") !== -1;
      var pTitle = locText(p.title);
      var isCustom = !!p.custom;
      return (
        '<div class="graphics-modifications-card' + (active ? " active" : "") + (!isClone && animateEntrance ? " anim-card-stagger" : "") + '" style="--stagger-i:' + Math.min(idx, 12) + '" data-gfx-card="' + p.id + '">' +
          (p.photos && p.photos[0]
            ? '<img class="graphics-modifications-card__img" decoding="async" src="' + esc(p.photos[0]) + '" alt="' + esc(pTitle) + '" />'
            : '<img class="graphics-modifications-card__img" decoding="async" src="' + esc(p.imgLocal || p.imgRemote || "") + '" onerror="this.src=\'' + esc(p.imgRemote || "assets/mods/redux-network.jpg") + '\'" alt="' + esc(pTitle) + '" />') +
          '<div class="graphics-modifications-card__shade"></div>' +
          (pBest ? '<div class="graphics-modifications-card__best-tag">' + esc(tr.tags.best) + "</div>" : "") +
          (p.logoLocal
            ? '<img class="graphics-modifications-card__logo" src="' + esc(p.logoLocal) + '" alt="' + esc(pTitle) + '" />'
            : '<div class="graphics-modifications-card__logo-text">' + esc(pTitle) + "</div>") +
          '<div class="graphics-modifications-card__tags">' +
            (isCustom ? '<span style="font-size:10px;opacity:0.7;color:#f4f7ff;">Personal</span>' : (pGold ? window.NG_ICONS.gold : window.NG_ICONS.free)) +
            (pInstalled ? '<span style="color:#2ecc71;display:flex;">' + window.NG_ICONS.check + "</span>" : "") +
            (isCustom ? '<button type="button" class="mod-card__icon" data-gfx-delete-custom="' + p.id + '" title="Șterge definitiv" style="color:#ff6b7f;background:transparent;border:none;cursor:pointer;display:flex;align-items:center;">' + window.NG_ICONS.deleteIcon + "</button>" : "") +
          "</div>" +
        "</div>"
      );
    }

    var page0 = packs.slice(0, 8);
    var page1 = packs.slice(8);
    var renderRow = function (list, offset, isClone) {
      return '<div class="graphics-modifications-card-row">' + list.map(function (p, i) { return renderCardItem(p, offset + i, isClone); }).join("") + "</div>";
    };
    var hasTwoPages = page1.length > 0;
    var slidesHtml = hasTwoPages
      ? renderRow(page1, 8, true) + renderRow(page0, 0, false) + renderRow(page1, 8, false) + renderRow(page0, 0, true)
      : renderRow(page0, 0, false);

    var bgUrl = sel.imgLocal || sel.imgRemote;
    root.className = "router-layout router-layout--full";
    root.innerHTML =
      '<div class="graphics-modifications-layout">' +
        '<div class="graphics-modifications-layout__background" id="gfxBgLayer" style="background-image:url(\'' + esc(bgUrl) + '\')"></div>' +
        '<div class="graphics-modifications-layout__scrim"></div>' +
        '<div class="graphics-modifications-info' + (animateEntrance ? " anim-slide-down" : "") + '" id="gfxInfoPanel">' +
          buildGfxInfoInnerHtml(sel, tr) +
        "</div>" +
        '<div class="graphics-modifications-card-slider-container' + (animateEntrance ? " anim-slide-up" : "") + '">' +
          '<div class="graphics-slider-header">' +
            '<span class="graphics-slider-header__title">' + esc(tr.graphics.collectionTitle) + " (" + packs.length + ")</span>" +
            '<button type="button" class="button button--white-text" id="gfxAddPresetBtn" style="padding:6px 14px;font-size:13px;height:auto;display:flex;align-items:center;gap:6px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Preset nou</button>' +
          "</div>" +
          '<div class="gfx-grid-wrap">' +
            '<div class="gfx-loop-viewport" id="gfxViewport">' +
              '<div class="gfx-loop-track" id="gfxLoopTrack">' + slidesHtml + "</div>" +
            "</div>" +
            (hasTwoPages
              ? '<div class="opt-pagination" id="gfxPagination">' +
                  '<button type="button" class="opt-pagination__dot active" id="gfxDot0" title="1–8"></button>' +
                  '<button type="button" class="opt-pagination__dot" id="gfxDot1" title="9–' + packs.length + '"></button>' +
                "</div>"
              : "") +
          "</div>" +
        "</div>" +
      "</div>";

    bindGfxInfoActions();

    var gfxAddBtn = document.getElementById("gfxAddPresetBtn");
    if (gfxAddBtn) gfxAddBtn.addEventListener("click", function () {
      state.customPresetDraft = { title: "", desc: "", photos: [] };
      navigateTo("custom-preset");
    });

    var track = document.getElementById("gfxLoopTrack");
    var viewport = document.getElementById("gfxViewport");
    var gfxDot0 = document.getElementById("gfxDot0");
    var gfxDot1 = document.getElementById("gfxDot1");
    if (hasTwoPages && track && viewport) {
      var ROW_H = 256;
      var trackIdx = 1; // [clone page1, page0, page1, clone page0]
      var sliding = false;
      var wrapTimer = null;

      var setTrack = function (idx, animate) {
        if (!animate) track.classList.add("gfx-loop-track--no-anim");
        else track.classList.remove("gfx-loop-track--no-anim");
        track.style.transform = "translateY(-" + (idx * ROW_H) + "px)";
        if (!animate) void track.offsetWidth;
        var logical = (idx === 1 || idx === 3) ? 0 : 1;
        if (gfxDot0 && gfxDot1) {
          gfxDot0.classList.toggle("active", logical === 0);
          gfxDot1.classList.toggle("active", logical === 1);
        }
      };

      var stepLoop = function (dir) {
        if (sliding) return;
        sliding = true;
        if (wrapTimer) clearTimeout(wrapTimer);
        trackIdx += dir;
        setTrack(trackIdx, true);
        wrapTimer = setTimeout(function () {
          if (trackIdx === 0) { trackIdx = 2; setTrack(trackIdx, false); }
          else if (trackIdx === 3) { trackIdx = 1; setTrack(trackIdx, false); }
          sliding = false;
        }, 360);
      };

      setTrack(trackIdx, false);
      viewport.addEventListener("wheel", function (ev) {
        if (Math.abs(ev.deltaY) < 4) return;
        ev.preventDefault();
        stepLoop(ev.deltaY > 0 ? 1 : -1);
      }, { passive: false });
      if (gfxDot0) gfxDot0.addEventListener("click", function () {
        if (trackIdx !== 1) { trackIdx = 1; setTrack(1, true); }
      });
      if (gfxDot1) gfxDot1.addEventListener("click", function () {
        if (trackIdx !== 2) { trackIdx = 2; setTrack(2, true); }
      });
    }

    root.querySelectorAll("[data-gfx-delete-custom]").forEach(function(btn) {
      btn.addEventListener("click", function(e) {
        e.stopPropagation();
        var pid = btn.getAttribute("data-gfx-delete-custom");
        var preset = state.customPresets.find(function(cp) { return String(cp.id) === String(pid); });
        var ptitle = preset ? preset.title : "Preset";
        state.dialog = {
          title: "Șterge preset",
          desc: "Ștergi \"" + ptitle + "\" definitiv. Nu se poate recupera.",
          confirmText: "Șterge definitiv",
          variant: "red",
          onConfirm: function() {
            state.customPresets = state.customPresets.filter(function(cp) { return String(cp.id) !== String(pid); });
            if (state.installedGraphics && String(state.installedGraphics.id) === String(pid)) state.installedGraphics = null;
            if (String(state.gfxSelectedId) === String(pid)) state.gfxSelectedId = (window.SM_GRAPHICS_MODS && window.SM_GRAPHICS_MODS[0]) ? window.SM_GRAPHICS_MODS[0].id : 1;
            saveState();
            showToast("Preset șters", ptitle);
            renderMainContent();
          }
        };
        renderOverlays();
      });
    });

    root.querySelectorAll("[data-gfx-card]").forEach(function (card) {
      var rawId = card.getAttribute("data-gfx-card");
      var id = isNaN(rawId) ? rawId : Number(rawId);
      card.addEventListener("mouseenter", function () {
        var p = packs.find(function(pk) { return String(pk.id) === String(rawId); });
        if (p && p.gallery) p.gallery.slice(0, 3).forEach(prefetchUrl);
      });
      card.addEventListener("click", function (e) {
        if (e.target.closest("[data-gfx-delete-custom]")) return;
        if (String(state.gfxSelectedId) === String(rawId)) {
          state.gfxGalleryIdx = 0;
          navigateTo("graphics-detail");
        } else {
          state.gfxSelectedId = id;
          updateGraphicsSelectionInPlace(root);
        }
      });
    });
  }

  function initPhotoCarousel(trackId, prevId, nextId, count, getIdx, setIdx) {
    var track = document.getElementById(trackId);
    var prevBtn = document.getElementById(prevId);
    var nextBtn = document.getElementById(nextId);
    if (!track) return;
    function hydrateAround(cur) {
      var panes = track.querySelectorAll("img[data-src]");
      if (!panes || !panes.length) return;
      for (var i = Math.max(0, cur - 1); i <= Math.min(panes.length - 1, cur + 3); i++) {
        var im = panes[i];
        var dsrc = im.getAttribute("data-src");
        if (dsrc && im.getAttribute("src") !== dsrc) {
          im.setAttribute("src", dsrc);
          im.removeAttribute("data-src");
        }
      }
    }
    function applySlide() {
      var isSingle = window.innerWidth <= 900;
      var maxIdx = Math.max(0, count - (isSingle ? 1 : 2));
      var cur = Math.max(0, Math.min(maxIdx, getIdx()));
      setIdx(cur);
      hydrateAround(cur);
      track.style.transform = isSingle
        ? "translateX(calc(-" + cur + " * (100% + 10px)))"
        : "translateX(calc(-" + cur + " * (50% + 5px)))";
    }
    applySlide();
    if (prevBtn) prevBtn.addEventListener("click", function () {
      var isSingle = window.innerWidth <= 900;
      var maxIdx = Math.max(0, count - (isSingle ? 1 : 2));
      if (maxIdx <= 0) return;
      var cur = getIdx();
      setIdx(cur <= 0 ? maxIdx : cur - 1);
      applySlide();
    });
    if (nextBtn) nextBtn.addEventListener("click", function () {
      var isSingle = window.innerWidth <= 900;
      var maxIdx = Math.max(0, count - (isSingle ? 1 : 2));
      if (maxIdx <= 0) return;
      var cur = getIdx();
      setIdx(cur >= maxIdx ? 0 : cur + 1);
      applySlide();
    });
  }

  function renderSwiperPanesHtml(urls, fbUrl) {
    return urls.map(function (src, i) {
      var eager = i < 4;
      return '<div class="modification-swiper__pane" style="background-image:url(\'' + esc(fbUrl) + '\')">' +
        '<img class="modification-swiper__img" decoding="async" ' +
          (eager ? 'fetchpriority="high" src="' + esc(src) + '"' : 'data-src="' + esc(src) + '"') +
          ' onload="this.classList.add(\'loaded\')" onerror="this.style.display=\'none\'" alt="" />' +
      "</div>";
    }).join("");
  }

  function renderGraphicsDetailView(root) {
    var tr = t();
    var sel = findGfx(state.gfxSelectedId);
    var rawGal = (sel.gallery && sel.gallery.length) ? sel.gallery : [sel.imgLocal];
    var gallery = rawGal.length === 1 ? [rawGal[0], sel.imgLocal] : rawGal;
    var isInstalled = state.installedGraphics && Number(state.installedGraphics.id) === Number(sel.id);
    var selTitle = locText(sel.title);
    var anim = lastRenderedRoute !== "graphics-detail";

    root.className = "router-layout router-layout--full";
    root.innerHTML =
      '<div class="graphics-modification">' +
        '<div class="graphics-modification-header' + (anim ? " anim-slide-down" : "") + '">' +
          '<div class="graphics-modification-header__left-side">' +
            '<button type="button" class="button-icon" id="gfxBackBtn">' + window.NG_ICONS.caret + "</button>" +
            (sel.logoLocal
              ? '<img class="graphics-modification-header__logo" src="' + esc(sel.logoLocal) + '" alt="' + esc(selTitle) + '" />'
              : '<h1 class="graphics-modification-header__title">' + esc(selTitle) + "</h1>") +
          "</div>" +
          '<div class="graphics-modification-header__right-side">' +
            (isInstalled
              ? '<span class="modification-tag" style="background:rgba(0,152,70,0.25);color:#2ecc71;">' + window.NG_ICONS.check + " " + esc(tr.tags.installed) + "</span>" +
                '<button type="button" class="button button--selected" id="gfxGoPresets">' + window.NG_ICONS.presets + " " + esc(tr.buttons.presets) + "</button>" +
                '<button type="button" class="button-icon" id="gfxDeleteBtn" title="' + esc(tr.buttons.delete) + '">' + window.NG_ICONS.deleteIcon + "</button>"
              : '<button type="button" class="button button--selected" id="gfxGoInstall">' + window.NG_ICONS.downloadArrow + " " + esc(tr.buttons.install) + "</button>"
            ) +
          "</div>" +
        "</div>" +
        '<div class="modification-swiper' + (anim ? " anim-slide-up" : "") + '" style="margin:22px 0;">' +
          '<div class="modification-swiper__track" id="gfxGalTrack">' +
            renderSwiperPanesHtml(gallery, sel.imgLocal) +
          "</div>" +
          '<button type="button" class="swiper-nav-btn left" id="gfxGalPrev">' + window.NG_ICONS.caret + "</button>" +
          '<button type="button" class="swiper-nav-btn right" id="gfxGalNext" style="transform:translateY(-50%) rotate(180deg)">' + window.NG_ICONS.caret + "</button>" +
        "</div>" +
        '<div class="modification-tags' + (anim ? " anim-slide-up" : "") + '">' +
          ((sel.tiers || []).indexOf("premium") !== -1 ? '<span class="modification-tag">' + window.NG_ICONS.gold + '<span class="modification-tag__span--gold">Gold</span></span>' : "") +
          '<span class="modification-tag">' + window.NG_ICONS.downloadArrow + " " + fmtDl(sel.downloads) + "</span>" +
        "</div>" +
        '<p class="modification__text' + (anim ? " anim-slide-up" : "") + '">' + esc(locText(sel.desc)) + "</p>" +
      "</div>";

    document.getElementById("gfxBackBtn").addEventListener("click", function () { navigateTo("graphics"); });
    gallery.forEach(prefetchUrl);
    initPhotoCarousel("gfxGalTrack", "gfxGalPrev", "gfxGalNext", gallery.length,
      function () { return state.gfxGalleryIdx; },
      function (v) { state.gfxGalleryIdx = v; }
    );
    var goBtn = document.getElementById("gfxGoInstall") || document.getElementById("gfxGoPresets");
    if (goBtn) goBtn.addEventListener("click", function () {
      state.gfxPresetIdx = 0;
      navigateTo("graphics-install");
    });
    var delBtn = document.getElementById("gfxDeleteBtn");
    if (delBtn) delBtn.addEventListener("click", function () {
      state.installedGraphics = null;
      saveState();
      showToast(tr.notification.removedTitle, selTitle);
      renderMainContent();
    });
  }

  function renderCustomPresetView(root) {
    var draft = state.customPresetDraft || { title: "", desc: "", photos: [] };
    root.className = "router-layout";
    root.innerHTML =
      '<div class="graphics-modification" style="max-width:640px;margin:0 auto;">' +
        '<div class="graphics-modification-header anim-slide-down">' +
          '<div class="graphics-modification-header__left-side">' +
            '<button type="button" class="button-icon" id="cpBackBtn">' + window.NG_ICONS.caret + '</button>' +
            '<h1 class="graphics-modification-header__title">Preset nou</h1>' +
          '</div>' +
        '</div>' +
        '<div class="anim-slide-up" style="display:flex;flex-direction:column;gap:18px;padding:8px 0 32px;">' +
          '<div>' +
            '<label style="font-size:13px;opacity:0.6;display:block;margin-bottom:6px;">Titlu preset</label>' +
            '<input id="cpTitle" type="text" placeholder="ex: Vice City Sunset..." maxlength="60" value="' + esc(draft.title) + '" style="width:100%;box-sizing:border-box;background:rgba(244,247,255,0.06);border:1px solid rgba(244,247,255,0.12);border-radius:12px;padding:11px 14px;color:#f4f7ff;font-size:15px;outline:none;" />' +
          '</div>' +
          '<div>' +
            '<label style="font-size:13px;opacity:0.6;display:block;margin-bottom:6px;">Descriere</label>' +
            '<textarea id="cpDesc" placeholder="Descrie cum arată presetul tău..." maxlength="300" rows="4" style="width:100%;box-sizing:border-box;background:rgba(244,247,255,0.06);border:1px solid rgba(244,247,255,0.12);border-radius:12px;padding:11px 14px;color:#f4f7ff;font-size:14px;outline:none;resize:none;font-family:inherit;">' + esc(draft.desc) + '</textarea>' +
          '</div>' +
          '<div>' +
            '<label style="font-size:13px;opacity:0.6;display:block;margin-bottom:10px;">Poze (selectează folder din PC)</label>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;" id="cpPhotosGrid">' +
              draft.photos.map(function(src, i) {
                return '<div style="position:relative;width:120px;height:80px;border-radius:10px;overflow:hidden;background:#1a1b22;">' +
                  '<img src="' + src + '" style="width:100%;height:100%;object-fit:cover;" />' +
                  '<button type="button" data-rm-photo="' + i + '" style="position:absolute;top:4px;right:4px;background:rgba(0,0,0,0.6);border:none;border-radius:50%;width:22px;height:22px;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#f4f7ff;">' + window.NG_ICONS.closeX + '</button>' +
                '</div>';
              }).join('') +
              '<label style="width:120px;height:80px;border-radius:10px;border:1.5px dashed rgba(244,247,255,0.2);display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;gap:6px;color:rgba(244,247,255,0.5);font-size:12px;" for="cpFileInput">' +
                '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>' +
                'Folder' +
              '</label>' +
              '<input type="file" id="cpFileInput" accept="image/*" multiple webkitdirectory directory style="display:none;" />' +
              '<label style="width:120px;height:80px;border-radius:10px;border:1.5px dashed rgba(244,247,255,0.2);display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;gap:6px;color:rgba(244,247,255,0.5);font-size:12px;" for="cpSingleInput">' +
                '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>' +
                'Poze' +
              '</label>' +
              '<input type="file" id="cpSingleInput" accept="image/*" multiple style="display:none;" />' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;gap:10px;margin-top:8px;">' +
            '<button type="button" class="button button--selected" id="cpSaveBtn" style="flex:1;">Salvează preset</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById("cpBackBtn").addEventListener("click", function () { navigateTo("graphics"); });

    document.getElementById("cpFileInput").addEventListener("change", function(e) {
      var files = Array.from(e.target.files || []).filter(function(f){ return f.type.indexOf("image/") === 0; });
      var readers = files.map(function(file) {
        return new Promise(function(resolve) {
          var fr = new FileReader();
          fr.onload = function(ev) { resolve(ev.target.result); };
          fr.readAsDataURL(file);
        });
      });
      Promise.all(readers).then(function(results) {
        state.customPresetDraft.photos = (state.customPresetDraft.photos || []).concat(results);
        navigateTo("custom-preset");
      });
    });

    var singleInput = document.getElementById("cpSingleInput");
    if (singleInput) singleInput.addEventListener("change", function(e) {
      var files = Array.from(e.target.files || []).filter(function(f){ return f.type.indexOf("image/") === 0; });
      var readers = files.map(function(file) {
        return new Promise(function(resolve) {
          var fr = new FileReader();
          fr.onload = function(ev) { resolve(ev.target.result); };
          fr.readAsDataURL(file);
        });
      });
      Promise.all(readers).then(function(results) {
        state.customPresetDraft.photos = (state.customPresetDraft.photos || []).concat(results);
        navigateTo("custom-preset");
      });
    });

    root.querySelectorAll("[data-rm-photo]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        var idx = parseInt(btn.getAttribute("data-rm-photo"), 10);
        state.customPresetDraft.photos.splice(idx, 1);
        navigateTo("custom-preset");
      });
    });

    document.getElementById("cpTitle").addEventListener("input", function(e) {
      state.customPresetDraft.title = e.target.value;
    });
    document.getElementById("cpDesc").addEventListener("input", function(e) {
      state.customPresetDraft.desc = e.target.value;
    });

    document.getElementById("cpSaveBtn").addEventListener("click", function() {
      var title = (document.getElementById("cpTitle").value || "").trim();
      if (!title) {
        document.getElementById("cpTitle").style.border = "1px solid rgba(255,80,80,0.6)";
        return;
      }
      state.customPresetDraft.title = title;
      state.customPresetDraft.desc = document.getElementById("cpDesc").value || "";
      navigateTo("custom-preset-install");
    });
  }

  function renderCustomPresetInstallView(root) {
    var draft = state.customPresetDraft || {};
    var photos = draft.photos || [];
    var anim = lastRenderedRoute !== "custom-preset-install";
    root.className = "router-layout router-layout--full";

    var bgStyle = photos.length ? "background-image:url('" + photos[0] + "')" : "background:#1a1b22";
    root.innerHTML =
      '<div class="graphics-modification" style="min-height:100%;">' +
        '<div class="graphics-modifications-layout__background" id="cpInstBg" style="' + bgStyle + ';filter:blur(2px) brightness(0.4);position:absolute;inset:0;background-size:cover;background-position:center;"></div>' +
        '<div class="graphics-modifications-layout__scrim"></div>' +
        '<div class="graphics-modification-header' + (anim ? " anim-slide-down" : "") + '">' +
          '<div class="graphics-modification-header__left-side">' +
            '<button type="button" class="button-icon" id="cpInstBack">' + window.NG_ICONS.caret + '</button>' +
            '<h1 class="graphics-modification-header__title">' + esc(draft.title || "Preset") + '</h1>' +
          '</div>' +
          '<div class="graphics-modification-header__right-side">' +
            '<span class="modification-tag" style="background:rgba(0,152,70,0.25);color:#2ecc71;">' + window.NG_ICONS.check + ' Verificat</span>' +
          '</div>' +
        '</div>' +
        '<div class="modification-swiper' + (anim ? " anim-slide-up" : "") + '" style="margin:22px 0;">' +
          (photos.length
            ? '<div class="modification-swiper__track" id="cpInstTrack">' +
                photos.map(function(src) {
                  return '<div class="modification-swiper__pane" style="background:#0a0a0f;">' +
                    '<img class="modification-swiper__img loaded" src="' + src + '" alt="" style="object-fit:contain;" />' +
                  '</div>';
                }).join('') +
              '</div>' +
              (photos.length > 1
                ? '<button type="button" class="swiper-nav-btn left" id="cpInstPrev">' + window.NG_ICONS.caret + '</button>' +
                  '<button type="button" class="swiper-nav-btn right" id="cpInstNext" style="transform:translateY(-50%) rotate(180deg)">' + window.NG_ICONS.caret + '</button>'
                : '')
            : '<div style="height:160px;display:flex;align-items:center;justify-content:center;opacity:0.3;font-size:14px;">Fără poze</div>'
          ) +
        '</div>' +
        '<div class="modification-tags' + (anim ? " anim-slide-up" : "") + '">' +
          '<span class="modification-tag">' + window.NG_ICONS.free + ' <span>Personal</span></span>' +
        '</div>' +
        '<p class="modification__text' + (anim ? " anim-slide-up" : "") + '">' + esc(draft.desc || "") + '</p>' +
        '<div style="padding:0 0 32px;" class="' + (anim ? "anim-slide-up" : "") + '">' +
          '<button type="button" class="button button--selected" id="cpInstConfirmBtn" style="width:100%;justify-content:center;gap:8px;">' +
            window.NG_ICONS.downloadArrow + ' Instalează preset' +
          '</button>' +
        '</div>' +
      '</div>';

    document.getElementById("cpInstBack").addEventListener("click", function() { navigateTo("custom-preset"); });

    if (photos.length > 1) {
      var cpGalIdx = 0;
      initPhotoCarousel("cpInstTrack", "cpInstPrev", "cpInstNext", photos.length,
        function() { return cpGalIdx; },
        function(v) { cpGalIdx = v; }
      );
    }

    document.getElementById("cpInstConfirmBtn").addEventListener("click", function() {
      var newPreset = {
        id: "custom_" + Date.now(),
        title: draft.title,
        desc: draft.desc,
        photos: draft.photos,
        date: new Date().toLocaleDateString("ro-RO")
      };
      state.customPresets.push(newPreset);
      state.installedGraphics = { id: newPreset.id, presetId: "preset_0", date: newPreset.date, custom: true };
      state.customPresetDraft = null;
      saveState();
      showToast("Preset instalat", newPreset.title);
      navigateTo("graphics");
    });
  }

  function renderGraphicsInstallView(root) {
    var tr = t();
    var sel = findGfx(state.gfxSelectedId);
    var presets = (sel.presets && sel.presets.length) ? sel.presets : [{ id: "preset_0", name: { en: "Standard" }, desc: sel.desc, preview: sel.imgLocal }];
    var activePreset = presets[state.gfxPresetIdx] || presets[0];
    var needGold = (sel.tiers || []).indexOf("premium") !== -1 && !state.isGold;
    var selTitle = locText(sel.title);
    var anim = lastRenderedRoute !== "graphics-install";

    root.className = "router-layout router-layout--full";
    root.innerHTML =
      '<div class="graphics-modification" style="min-height:100%;">' +
        '<div class="graphics-modifications-layout__background" id="gfxInstBg" style="background-image:url(\'' + esc(activePreset.preview || sel.imgLocal) + '\'), url(\'' + esc(sel.imgLocal) + '\')"></div>' +
        '<div class="graphics-modifications-layout__scrim"></div>' +
        '<div class="graphics-modification-header' + (anim ? " anim-slide-down" : "") + '">' +
          '<div class="graphics-modification-header__left-side">' +
            '<button type="button" class="button-icon" id="gfxInstBack">' + window.NG_ICONS.caret + "</button>" +
            (sel.logoLocal
              ? '<img class="graphics-modification-header__logo" src="' + esc(sel.logoLocal) + '" alt="' + esc(selTitle) + '" />'
              : '<h1 class="graphics-modification-header__title">' + esc(selTitle) + "</h1>") +
          "</div>" +
          '<div class="graphics-modification-header__right-side">' +
          "</div>" +
        "</div>" +
        '<div class="graphics-modification-install-body' + (anim ? " anim-slide-up" : "") + '" style="margin-top:auto;">' +
          '<h2 class="graphics-modification-install-body__title" style="opacity:1;">' + esc(tr.graphics.choosePreset) + "</h2>" +
          '<p class="graphics-modification-install-body__description" id="gfxPresetDesc" style="opacity:1;">' + esc(locText(activePreset.desc) || tr.graphics.choosePresetDesc) + "</p>" +
          '<div class="graphics-modification-install-body__grid">' +
            presets.map(function (pr, idx) {
              var isSel = idx === state.gfxPresetIdx;
              return '<button type="button" class="graphics-modification-install-body__item' + (isSel ? " graphics-modification-install-body__item--selected" : "") + (anim ? " anim-card-stagger" : "") + '" style="--stagger-i:' + idx + '" data-preset-idx="' + idx + '">' +
                '<span>' + esc(locText(pr.name)) + "</span>" +
                (isSel
                  ? (needGold
                      ? '<span style="color:#fed47d;">' + window.NG_ICONS.gold + "</span>"
                      : '<button type="button" class="button button--selected" style="padding:6px 14px;font-size:13px;height:auto;" id="gfxInstConfirm">' + window.NG_ICONS.downloadArrow + " " + esc(tr.buttons.install) + "</button>"
                    )
                  : ""
                ) +
              "</button>";
            }).join("") +
          "</div>" +
        "</div>" +
      "</div>";

    document.getElementById("gfxInstBack").addEventListener("click", function () { navigateTo("graphics-detail"); });
    root.querySelectorAll("[data-preset-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.gfxPresetIdx = parseInt(btn.getAttribute("data-preset-idx"), 10) || 0;
        var nextPr = presets[state.gfxPresetIdx] || presets[0];
        crossfadeBg(document.getElementById("gfxInstBg"), "url('" + esc(nextPr.preview || sel.imgLocal) + "'), url('" + esc(sel.imgLocal) + "')");
        var dEl = document.getElementById("gfxPresetDesc");
        if (dEl) dEl.textContent = locText(nextPr.desc) || tr.graphics.choosePresetDesc;
        root.querySelectorAll("[data-preset-idx]").forEach(function (b2, i2) {
          var isS = i2 === state.gfxPresetIdx;
          b2.classList.toggle("graphics-modification-install-body__item--selected", isS);
          b2.innerHTML = '<span>' + esc(locText(presets[i2].name)) + "</span>" +
            (isS
              ? (needGold
                  ? '<span style="color:#fed47d;">' + window.NG_ICONS.gold + "</span>"
                  : '<button type="button" class="button button--selected" style="padding:6px 14px;font-size:13px;height:auto;" id="gfxInstConfirm">' + window.NG_ICONS.downloadArrow + " " + esc(tr.buttons.install) + "</button>"
                )
              : ""
            );
        });
        /* re-bind install btn after innerHTML update */
        var newInstBtn = document.getElementById("gfxInstConfirm");
        if (newInstBtn) newInstBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          var chosen = presets[state.gfxPresetIdx] || presets[0];
          enqueueInstall({ kind: "graphics", id: sel.id, title: selTitle + " (" + locText(chosen.name) + ")", img: sel.imgLocal || chosen.preview, sizeMb: 1200, presetId: chosen.id || ("preset_" + state.gfxPresetIdx) });
          navigateTo("graphics");
          state.dlOpen = true;
          updateSidebar();
          renderOverlays();
        });
      });
    });
    var subBtn = document.getElementById("gfxInstSub");
    if (subBtn) subBtn.addEventListener("click", function () { state.discountOpen = true; renderOverlays(); });
    var instBtn = document.getElementById("gfxInstConfirm");
    if (instBtn) instBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var chosen = presets[state.gfxPresetIdx] || presets[0];
      enqueueInstall({
        kind: "graphics",
        id: sel.id,
        title: selTitle + " (" + locText(chosen.name) + ")",
        img: sel.imgLocal || chosen.preview,
        sizeMb: 1200,
        presetId: chosen.id || ("preset_" + state.gfxPresetIdx)
      });
      navigateTo("graphics");
      state.dlOpen = true;
      updateSidebar();
      renderOverlays();
    });
  }

  /* ------------------------------------------------------------------ */
  /* VIEW 2: OPTIMIZATION                                               */
  /* ------------------------------------------------------------------ */
  var preloadedUrls = {};
  var prefetchQueue = [];
  var prefetchActive = 0;
  function pumpPrefetch() {
    if (typeof Image === "undefined") { prefetchQueue.length = 0; return; }
    while (prefetchActive < 6 && prefetchQueue.length) {
      var u = prefetchQueue.shift();
      if (!u || preloadedUrls[u] === 2) continue;
      preloadedUrls[u] = 2;
      prefetchActive++;
      (function (src) {
        var im = new Image();
        im.decoding = "async";
        var done = function () {
          prefetchActive = Math.max(0, prefetchActive - 1);
          if (prefetchQueue.length) pumpPrefetch();
        };
        im.onload = done;
        im.onerror = done;
        im.src = src;
      })(u);
    }
  }
  function prefetchUrl(url, highPriority) {
    if (!url || preloadedUrls[url] || typeof Image === "undefined") return;
    preloadedUrls[url] = 1;
    if (highPriority) prefetchQueue.unshift(url);
    else prefetchQueue.push(url);
    pumpPrefetch();
  }
  function prefetchMods(list, highPriority) {
    if (!list || !list.length) return;
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].img) prefetchUrl(list[i].img, highPriority);
    }
  }

  function buildOptNotifHtml(tr) {
    var pending = optHasPending();
    if (state.optSavedFlash) {
      return '<div class="optimization-notification-saved">' + window.NG_ICONS.check + " <span>" + esc(tr.optimization.savedMsg) + "</span></div>";
    }
    if (pending) {
      return (
        '<div class="optimization-notification' + (state.optUnsavedDanger ? " danger" : "") + '">' +
          '<span class="optimization-notification__text">' + esc(tr.optimization.applyPrompt) + "</span>" +
          '<button type="button" class="button button--reset" id="optResetPending">' + esc(tr.buttons.reset) + "</button>" +
          '<button type="button" class="button button--selected" style="height:36px;" id="optApplyBtn">' + esc(tr.buttons.apply) + "</button>" +
        "</div>"
      );
    }
    return "";
  }

  function buildOptOptionsHtml(selItem) {
    /* Itemele cu noBar:true nu afiseaza bara de optiuni */
    if (selItem.noBar) return "";
    return selItem.opts.map(function (optName, idx) {
      var curIdx = state.optCur[selItem.key] || 0;
      var active = idx === curIdx;
      var f = selItem.fps[idx] || 0;
      var fCls = f > 0 ? "option-item__fps--green" : (f < 0 ? "option-item__fps--red" : "option-item__fps--default");
      var fStr = f > 0 ? ("+" + f + " FPS") : (f < 0 ? (f + " FPS") : "0 FPS");
      return (
        '<button type="button" class="option-item' + (active ? " option-item--active" : "") + '" data-opt-idx="' + idx + '">' +
          '<span class="option-item__title">' + esc(locOptText(optName)) + "</span>" +
          '<span class="option-item__fps ' + fCls + '">' + fStr + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function bindOptBarEvents(root, selItem) {
    var tr = t();
    var applyBtn = document.getElementById("optApplyBtn");
    if (applyBtn) applyBtn.addEventListener("click", function () {
      state.optApplied = Object.assign({}, state.optCur);
      state.optUnsavedDanger = false;
      state.optSavedFlash = true;
      saveState();
      /* Aplica setarile real in GTA V settings.xml */
      if (window.swaveOpt && typeof window.swaveOpt.apply === "function") {
        window.swaveOpt.apply({ optApplied: state.optApplied, gtaDir: state.gtaDir })
          .then(function (res) {
            if (!res.ok) console.warn("Optimization apply error:", res.error);
          }).catch(function () {});
      }
      updateOptimizationInPlace(root, false);
      setTimeout(function () {
        state.optSavedFlash = false;
        if (state.route === "optimization") updateOptimizationInPlace(root, false);
      }, 2200);
    });

    var resetPending = document.getElementById("optResetPending");
    if (resetPending) resetPending.addEventListener("click", function () {
      state.optCur = Object.assign({}, state.optApplied);
      state.optUnsavedDanger = false;
      updateOptimizationInPlace(root, true);
    });

    var subBtn = document.getElementById("optSubBtn");
    if (subBtn) subBtn.addEventListener("click", function () { state.discountOpen = true; renderOverlays(); });

    root.querySelectorAll("[data-opt-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var curSel = window.NG_OPT_ITEMS.find(function (i) { return i.key === state.optSel; }) || window.NG_OPT_ITEMS[0];
        state.optCur[curSel.key] = parseInt(btn.getAttribute("data-opt-idx"), 10);
        state.optSavedFlash = false;
        updateOptimizationInPlace(root, false);
      });
    });
  }

  function updateOptimizationInPlace(root, changedSelectedCard) {
    var tr = t();
    var items = window.NG_OPT_ITEMS;
    var selItem = items.find(function (i) { return i.key === state.optSel; }) || items[0];
    var totalFps = optTotalFps();
    var fpsClass = totalFps > 0 ? " tag--green" : (totalFps < 0 ? " tag--red" : " tag--zero");
    var fpsText = totalFps > 0 ? ("+" + totalFps + " FPS") : (totalFps < 0 ? (totalFps + " FPS") : "0 FPS");

    if (changedSelectedCard) {
      var bgEl = document.getElementById("optBgLayer");
      crossfadeBg(bgEl, "url('" + esc(selItem.preview) + "')");
    }

    var tagSlot = document.getElementById("optFpsTag");
    if (tagSlot) {
      tagSlot.className = "optimization-mod-info__tag" + fpsClass;
      tagSlot.innerHTML = window.NG_ICONS.boltSm + " <span>" + fpsText + "</span>";
    }
    var notifSlot = document.getElementById("optNotifSlot");
    if (notifSlot) notifSlot.innerHTML = buildOptNotifHtml(tr);

    var blockInfo = document.getElementById("optBlockInfo");
    if (blockInfo) {
      blockInfo.innerHTML =
        '<p class="block-option-info__description">' + esc(locText(selItem.desc)) + "</p>" +
        '<div class="options-row">' + buildOptOptionsHtml(selItem) + "</div>";
      if (changedSelectedCard) {
        blockInfo.classList.remove("anim-slide-up", "anim-info-refresh");
        void blockInfo.offsetWidth;
        blockInfo.classList.add("anim-info-refresh");
      }
    }

    items.forEach(function (it) {
      var card = root.querySelector('[data-opt-card="' + it.key + '"]');
      if (!card) return;
      var curIdx = state.optCur[it.key] || 0;
      var f = it.fps[curIdx] || 0;
      var isSel = it.key === selItem.key;
      var fCls = f > 0 ? " optimization-card__fps--green" : (f < 0 ? " optimization-card__fps--red" : "");
      var fStr = f > 0 ? ("+" + f + " FPS") : (f < 0 ? (f + " FPS") : "");

      card.classList.toggle("optimization-card--selected", isSel);
      card.classList.remove("optimization-card--not-available");
      var isOff = optIsOff(it, curIdx);
      card.classList.toggle("optimization-card--off", isOff);

      var fpsEl = card.querySelector(".optimization-card__fps");
      if (fpsEl) {
        fpsEl.className = "optimization-card__fps" + fCls;
        fpsEl.textContent = fStr;
        fpsEl.style.display = fStr ? "" : "none";
      } else if (fStr) {
        var hdr = card.querySelector(".optimization-card__header");
        if (hdr) hdr.insertAdjacentHTML("beforeend", '<span class="optimization-card__fps' + fCls + '">' + fStr + "</span>");
      }
      var optTxt = card.querySelector(".optimization-card__description-text");
      if (optTxt) optTxt.textContent = locOptText(it.opts[curIdx]);
    });

    bindOptBarEvents(root, selItem);
  }

  function renderOptimizationView(root) {
    var tr = t();
    var items = window.NG_OPT_ITEMS;
    var selItem = items.find(function (i) { return i.key === state.optSel; }) || items[0];
    var totalFps = optTotalFps();
    var animateEntrance = lastRenderedRoute !== "optimization";

    var fpsClass = totalFps > 0 ? " tag--green" : (totalFps < 0 ? " tag--red" : " tag--zero");
    var fpsText = totalFps > 0 ? ("+" + totalFps + " FPS") : (totalFps < 0 ? (totalFps + " FPS") : "0 FPS");

    var cardsHtml = items.map(function (it, idx) {
      var curIdx = state.optCur[it.key] || 0;
      var f = it.fps[curIdx] || 0;
      var isSel = it.key === selItem.key;
      var fCls = f > 0 ? " optimization-card__fps--green" : (f < 0 ? " optimization-card__fps--red" : "");
      var fStr = f > 0 ? ("+" + f + " FPS") : (f < 0 ? (f + " FPS") : "");
      /* eticheta reala a optiunii curente, fara flip On/Off */
      var optLabel = locOptText(it.opts[curIdx]);
      var isOff = optIsOff(it, curIdx);
      return (
        '<button type="button" class="optimization-card' +
          (isSel ? " optimization-card--selected" : "") +
          (isOff ? " optimization-card--off" : "") +
          (animateEntrance ? " anim-card-stagger" : "") +
        '" style="--stagger-i:' + idx + '" data-opt-card="' + it.key + '">' +
          '<div class="optimization-card__header">' +
            '<span class="optimization-card__icon">' + (window.NG_ICONS.opt[it.icon] || window.NG_ICONS.opt.eye) + "</span>" +
            (fStr ? '<span class="optimization-card__fps' + fCls + '">' + fStr + "</span>" : "") +
          "</div>" +
          '<div class="optimization-card__description">' +
            '<div class="optimization-card__description-title">' + esc(locText(it.title)) + "</div>" +
            '<div class="optimization-card__description-info">' +
              '<span class="optimization-card__description-text">' + esc(optLabel) + "</span>" +
            "</div>" +
          "</div>" +
        "</button>"
      );
    }).join("");

    root.className = "router-layout router-layout__optimization";
    root.innerHTML =
      '<div class="optimization-layout">' +
        '<div class="optimization-layout__background" id="optBgLayer" style="background-image:url(\'' + esc(selItem.preview) + '\')"></div>' +
        '<div class="optimization-layout__scrim"></div>' +
        '<div class="optimization-mod-info' + (animateEntrance ? " anim-slide-down" : "") + '">' +
          '<div class="optimization-mod-info__left">' +
            '<button type="button" class="button-icon" id="optDisableAll">' + window.NG_ICONS.circleOff + '</button>' +
            '<div class="optimization-mod-info__tag' + fpsClass + '" id="optFpsTag">' + window.NG_ICONS.boltSm + " <span>" + fpsText + "</span></div>" +
          "</div>" +
          '<div id="optNotifSlot">' + buildOptNotifHtml(tr) + "</div>" +
        "</div>" +
        '<div class="optimization-bottom">' +
          '<div class="block-option-info' + (animateEntrance ? " anim-slide-up" : "") + '" id="optBlockInfo">' +
            '<p class="block-option-info__description">' + esc(locText(selItem.desc)) + "</p>" +
            '<div class="options-row">' + buildOptOptionsHtml(selItem) + "</div>" +
          "</div>" +
          '<div class="opt-grid-wrap">' +
            '<div class="optimization-grid" id="optGrid">' + cardsHtml + "</div>" +
            '<div class="opt-pagination" id="optPagination">' +
              '<button type="button" class="opt-pagination__dot active" id="optDot0" title="1–5"></button>' +
              '<button type="button" class="opt-pagination__dot" id="optDot1" title="6–10"></button>' +
              '<button type="button" class="opt-pagination__dot" id="optDot2" title="11–15"></button>' +
              '<button type="button" class="opt-pagination__dot" id="optDot3" title="16"></button>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var optGrid = document.getElementById("optGrid");
    var optDots = [document.getElementById("optDot0"), document.getElementById("optDot1"), document.getElementById("optDot2"), document.getElementById("optDot3")];
    if (optGrid && optDots[0]) {
      var OPT_COLS = 5;
      var OPT_ROW_STEP = 160; /* 150px card + 10px gap */
      var OPT_MAX_ROW = Math.max(0, Math.ceil(items.length / OPT_COLS) - 1);
      var curOptRow = 0;
      var syncOptDots = function () {
        curOptRow = Math.max(0, Math.min(OPT_MAX_ROW, Math.round(optGrid.scrollTop / OPT_ROW_STEP)));
        optDots.forEach(function (d, i) { if (d) d.classList.toggle("active", i === curOptRow); });
      };
      var goOptRow = function (r) {
        curOptRow = Math.max(0, Math.min(OPT_MAX_ROW, r));
        if (optGrid.scrollTo) optGrid.scrollTo({ top: curOptRow * OPT_ROW_STEP, behavior: "smooth" });
        else optGrid.scrollTop = curOptRow * OPT_ROW_STEP;
        optDots.forEach(function (d, i) { if (d) d.classList.toggle("active", i === curOptRow); });
      };
      optGrid.addEventListener("scroll", syncOptDots);
      optGrid.addEventListener("wheel", function (ev) {
        if (Math.abs(ev.deltaY) < 4) return;
        ev.preventDefault();
        goOptRow(curOptRow + (ev.deltaY > 0 ? 1 : -1));
      }, { passive: false });
      optDots.forEach(function (d, i) {
        if (d) d.addEventListener("click", function () { goOptRow(i); });
      });
    }

    document.getElementById("optDisableAll").addEventListener("click", function () {
      window.NG_OPT_ITEMS.forEach(function (it) {
        var neutral = optNeutralIdx(it);
        state.optCur[it.key] = neutral;
        state.optApplied[it.key] = neutral;
      });
      state.optUnsavedDanger = false;
      saveState();
      showToast(tr.optimization.disableAll, "");
      updateOptimizationInPlace(root, false);
    });

    bindOptBarEvents(root, selItem);

    root.querySelectorAll("[data-opt-card]").forEach(function (card) {
      card.addEventListener("click", function () {
        var key = card.getAttribute("data-opt-card");
        var item = items.find(function (i) { return i.key === key; });
        if (!item) return;

        if (item.noBar) {
          /* Toggle direct On/Off, fara bara de optiuni */
          state.optCur[key] = ((state.optCur[key] || 0) + 1) % item.opts.length;
          state.optSel = key;
          state.optSavedFlash = false;
          updateOptimizationInPlace(root, true);
        } else {
          /* Selecteaza cardul - bara de jos se actualizeaza, optiunea se alege din bara */
          var switched = state.optSel !== key;
          state.optSel = key;
          state.optSavedFlash = false;
          updateOptimizationInPlace(root, switched);
        }
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* VIEW 3: MODS LIBRARY (ALL 1,129 MODS + 87 SUBCATEGORIES)           */
  /* ------------------------------------------------------------------ */
  function renderModsHeader(tr, totalCount, animate) {
    var isLib = state.route === "mods" && state.libTab === "library";
    var isInst = state.route === "mods" && state.libTab === "installed";
    return (
      '<div class="mods-header' + (animate ? " anim-slide-down" : "") + '">' +
        '<div class="mods-header-left">' +
          '<button type="button" class="button mods-header__title ' + (isLib ? "button--selected" : "button--default") + '" data-lib-tab="library">' + esc(tr.library.library) + "</button>" +
          '<button type="button" class="button mods-header__title ' + (isInst ? "button--selected" : "button--default") + '" data-lib-tab="installed">' + esc(tr.library.installed) + "</button>" +
        "</div>" +
        '<div class="mods-header__tags">' +
          '<div class="search search--show" id="modSearchWrap">' +
            '<input type="text" class="search__input" id="modSearchInput" placeholder="' + esc(tr.library.findMod) + '" value="' + esc(state.libSearch) + '" />' +
            '<button type="button" class="search__button" id="modSearchBtn">' + window.NG_ICONS.search + "</button>" +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function renderModCard(m, idx, staggerOffset) {
    var title = locText(m.title);
    var installed = !!state.installedMods[String(m.id)];
    var sf = window.NG_SAFETY[m.id];
    var dotColor = sf ? (sf.status === "green" ? "#009846" : (sf.status === "red" ? "#c51f37" : "#f39c12")) : (m.free ? "#009846" : "#fed47d");

    var actionsHtml = "";
    if (m.gunshot_sounds && m.gunshot_sounds.length) {
      actionsHtml += '<button type="button" class="mod-card__icon" data-mod-act="sound" title="">' + window.NG_ICONS.volume + "</button>";
    }
    if (installed) {
      actionsHtml +=
        '<span class="mod-card__icon" style="color:#2ecc71;cursor:default;">' + window.NG_ICONS.check + "</span>" +
        '<button type="button" class="mod-card__icon" data-mod-act="reload" title="">' + window.NG_ICONS.reload + "</button>" +
        '<button type="button" class="mod-card__icon" data-mod-act="uninstall" title="">' + window.NG_ICONS.deleteIcon + "</button>" +
        (isCustomMod(m.id) ? '<button type="button" class="mod-card__icon" data-mod-act="deletecustom" title="Șterge definitiv" style="color:#ff6b7f;">' + window.NG_ICONS.deleteIcon + "</button>" : "");
    } else {
      actionsHtml +=
        '<span class="mod-card__icon" data-mod-act="tier" style="color:' + (m.crown ? "#fed47d" : "#f4f7ff") + ';">' + (m.crown ? window.NG_ICONS.gold : window.NG_ICONS.free) + "</span>" +
        '<button type="button" class="mod-card__icon" data-mod-act="download" title="">' + window.NG_ICONS.downloadArrow + "</button>" +
        (isCustomMod(m.id) ? '<button type="button" class="mod-card__icon" data-mod-act="deletecustom" title="Șterge definitiv" style="color:#ff6b7f;">' + window.NG_ICONS.deleteIcon + "</button>" : "");
    }

    var imgUrl = m.img || fallbackForCat(m.category);
    var fbUrl = fallbackForCat(m.category);
    var subName = locText(m.subcatTitle);
    var doStagger = staggerOffset !== -1 && typeof idx === "number" && idx >= (staggerOffset || 0) && (idx - (staggerOffset || 0)) < 12;
    var animCls = doStagger ? " anim-card-stagger" : "";
    var animStyle = doStagger ? ' style="--stagger-i:' + (idx - (staggerOffset || 0)) + '"' : "";

    return (
      '<div class="mod-card' + animCls + '"' + animStyle + ' style="background-image:url(\'' + esc(fbUrl) + '\')" data-mod-id="' + esc(m.id) + '">' +
        '<img class="mod-card__img" decoding="async" src="' + esc(imgUrl) + '" onload="this.classList.add(\'loaded\')" onerror="this.onerror=null;this.src=\'' + esc(fbUrl) + '\';this.classList.add(\'loaded\')" alt="' + esc(title) + '" />' +
        (m.beta ? '<span class="mod-card__badge">Beta</span>' : (subName ? '<span class="mod-card__badge">' + esc(subName) + "</span>" : "")) +
        '<span class="mod-card__safety-dot" style="background:' + dotColor + '"></span>' +
        '<div class="mod-card__info">' +
          '<div class="mod-card__name">' + esc(title) + "</div>" +
          '<div class="mod-card__tags">' + actionsHtml + "</div>" +
        "</div>" +
      "</div>"
    );
  }

  var filterCacheKey = "";
  var filterCacheRes = null;
  function getFilteredMods() {
    var instKeys = state.libTab === "installed" ? Object.keys(state.installedMods).sort().join(",") : "";
    var key = state.libTab + "|" + state.libCat + "|" + (state.libSubCatId || "") + "|" + state.libSort + "|" + state.libSearch + "|" + instKeys;
    if (filterCacheRes && filterCacheKey === key) return filterCacheRes;

    var all = getAllMods();
    var q = state.libSearch ? state.libSearch.toLowerCase() : "";
    var filtered = all.filter(function (m) {
      if (state.libTab === "installed" && !state.installedMods[String(m.id)]) return false;
      if (state.libTab === "library") {
        if (state.libCat === "beta") {
          if (!m.beta) return false;
        } else if (state.libCat !== "all" && m.category !== state.libCat) {
          return false;
        }
        if (state.libSubCatId && Number(m.subcatId) !== Number(state.libSubCatId)) return false;
      }
      if (q && (m._search || "").indexOf(q) === -1) return false;
      return true;
    });

    if (state.libSort === "popular") {
      filtered.sort(function (a, b) { return (b.downloads || 0) - (a.downloads || 0); });
    } else {
      filtered.sort(function (a, b) { return (b._ts || 0) - (a._ts || 0); });
    }
    filterCacheKey = key;
    filterCacheRes = filtered;
    return filtered;
  }

  function buildModsGridHtml(tr, filtered, visible, hasMore, staggerOffset) {
    if (!visible.length) {
      return "";
    }
    prefetchMods(filtered.slice(visible.length, visible.length + 140));
    return (
      '<div class="layout-mods" id="modsGrid">' +
        visible.map(function (m, idx) { return renderModCard(m, idx, staggerOffset); }).join("") +
      "</div>" +
      (hasMore
        ? '<div class="mods-load-more"><button type="button" class="button button--white-text" id="modsLoadMore">' +
            esc(tr.library.seeAll) + " (" + visible.length + " / " + filtered.length + ")" +
          "</button></div>"
        : "")
    );
  }

  function appendMoreMods() {
    var filtered = getFilteredMods();
    if (state.libLimit >= filtered.length) return;
    var prevLim = state.libLimit;
    state.libLimit = Math.min(filtered.length, state.libLimit + PAGE_STEP);
    var grid = document.getElementById("modsGrid");
    if (!grid) {
      var gridSlot = document.getElementById("modsGridSlot");
      if (gridSlot) updateModsGridInPlace(document.getElementById("routerLayout"));
      return;
    }
    var added = filtered.slice(prevLim, state.libLimit);
    var html = added.map(function (m) { return renderModCard(m, -1, -1); }).join("");
    if (grid.insertAdjacentHTML) {
      grid.insertAdjacentHTML("beforeend", html);
    } else {
      grid.innerHTML += html;
    }
    bindModCardClicks(grid);
    prefetchMods(filtered.slice(state.libLimit, state.libLimit + 140));

    var tr = t();
    var lm = document.getElementById("modsLoadMore");
    if (lm) {
      if (state.libLimit >= filtered.length && lm.parentNode) {
        lm.parentNode.remove();
      } else {
        lm.textContent = tr.library.seeAll + " (" + state.libLimit + " / " + filtered.length + ")";
      }
    }
  }

  function updateModsGridInPlace(root) {
    var tr = t();
    var filtered = getFilteredMods();
    var visible = filtered.slice(0, state.libLimit);
    var hasMore = filtered.length > visible.length;

    var countEl = document.getElementById("modsCountPill");
    if (countEl) countEl.textContent = String(filtered.length);

    root.querySelectorAll("[data-cat]").forEach(function (chip) {
      var catKey = chip.getAttribute("data-cat");
      chip.classList.toggle("modification-menu-categories__item--active", state.libCat === catKey);
    });

    var gridSlot = document.getElementById("modsGridSlot");
    if (!gridSlot) { renderModsView(root); return; }
    gridSlot.innerHTML = buildModsGridHtml(tr, filtered, visible, hasMore, -1);

    var loadMoreBtn = document.getElementById("modsLoadMore");
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener("click", appendMoreMods);
    }
    bindModCardClicks(gridSlot);
  }

  /* ------------------------------------------------------------------ */
  /* ADD MOD MODAL                                                        */
  /* ------------------------------------------------------------------ */
  var CUSTOM_MODS_KEY = "ng_custom_mods_v1";

  function loadCustomMods() {
    try { return JSON.parse(localStorage.getItem(CUSTOM_MODS_KEY) || "[]"); } catch(e) { return []; }
  }
  function saveCustomMods(list) {
    localStorage.setItem(CUSTOM_MODS_KEY, JSON.stringify(list));
    cachedMergedMods = null; /* forțeazÄ re-build la getAllMods */
  }

  /* InjectÄm modurile custom în window.MODS la boot */
  (function injectSaved() {
    /* Prima datÄ (flag lipsÄ) → curăță modurile vechi salvate */
    if (!localStorage.getItem("ng_mods_cleared_v2")) {
      localStorage.removeItem(CUSTOM_MODS_KEY);
      localStorage.removeItem("ng_mods_cleared_v1");
      /* reseteazÄ și modurile instalate din state */
      try {
        var stRaw = localStorage.getItem(STORAGE_KEY);
        if (stRaw) {
          var stObj = JSON.parse(stRaw);
          stObj.installedMods = {};
          stObj.pastMods = [];
          localStorage.setItem(STORAGE_KEY, JSON.stringify(stObj));
        }
      } catch(e) {}
      localStorage.setItem("ng_mods_cleared_v2", "1");
    }
    /* ReîncarcÄ modurile salvate dupÄ resetare */
    var saved2 = loadCustomMods();
    if (!window.MODS) window.MODS = [];
    var existingIds = window.MODS.map(function(m){ return m.id; });
    saved2.forEach(function(m) {
      if (existingIds.indexOf(m.id) === -1) window.MODS.push(m);
    });
  })();

  function deleteCustomMod(modId) {
    var list = loadCustomMods().filter(function(m) { return String(m.id) !== String(modId); });
    saveCustomMods(list);
    window.MODS = (window.MODS || []).filter(function(m) { return String(m.id) !== String(modId); });
    delete state.installedMods[String(modId)];
    saveState();
    var tr = t();
    showToast(tr.notification.removedTitle, "");
    renderMainContent();
  }

  function isCustomMod(modId) {
    return String(modId).indexOf("custom_") === 0;
  }

  function showAddModModal() {
    var existing = document.getElementById("addModModal");
    if (existing) existing.remove();

    var tr = t().addMod;
    var pickedMainImg = "";
    var pickedGallery = [];
    var pickedVideo   = "";

    var catOpts = (window.NG_CATEGORIES || []).map(function(c) {
      return '<option value="' + esc(c.key) + '">' + esc(locText(c.title)) + '</option>';
    }).join("");

    function buildSubcatOpts(catKey) {
      var cat = (window.NG_CATEGORIES || []).find(function(c){ return c.key === catKey; });
      var subs = (cat && cat.subcategories) ? cat.subcategories : ((window.NG_SUBCATS && window.NG_SUBCATS[catKey]) || []);
      if (!subs.length) return '<option value="">' + esc(tr.nSubcat) + '</option>';
      return '<option value="">' + esc(tr.pickSubcat) + '</option>' +
        subs.map(function(s) {
          var label = s.title ? (s.title[state.lang] || s.title.ro || s.title.en || s.title.ru || "") : (s[state.lang] || s.ro || s.en || "");
          var key = s.key || String(s.id);
          return '<option value="' + esc(key) + '">' + esc(label) + '</option>';
        }).join("");
    }

    var firstCat = (window.NG_CATEGORIES && window.NG_CATEGORIES[0]) ? window.NG_CATEGORIES[0].key : "modpacks";
    var inp = "width:100%;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.10);border-radius:10px;padding:10px 14px;color:#fff;font-size:14px;outline:none;box-sizing:border-box;";
    var selSt = "width:100%;background:#1a1b22;border:1px solid rgba(255,255,255,.10);border-radius:10px;padding:10px 14px;color:#fff;font-size:14px;outline:none;";
    var lbl = "font-size:12px;color:rgba(255,255,255,.45);display:block;margin-bottom:5px;";
    var pickBtn = "display:flex;align-items:center;justify-content:center;gap:7px;height:34px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:rgba(255,255,255,.70);font-size:13px;cursor:pointer;width:100%;";

    var overlay = document.createElement("div");
    overlay.id = "addModModal";
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.75);backdrop-filter:blur(8px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;";

    overlay.innerHTML =
      '<div style="width:500px;max-width:96vw;max-height:90vh;overflow-y:auto;background:#0d0e13;border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 32px 80px rgba(0,0,0,.9);">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid rgba(255,255,255,.08);">' +
          '<span style="font-size:15px;font-weight:700;color:#fff;">' + esc(tr.title) + '</span>' +
          '<button id="amClose" style="width:28px;height:28px;border-radius:8px;border:none;background:rgba(255,255,255,.08);color:rgba(255,255,255,.55);font-size:16px;cursor:pointer;display:grid;place-items:center;">x</button>' +
        '</div>' +
        '<div style="padding:18px 20px;display:flex;flex-direction:column;gap:13px;">' +
          '<div><label style="' + lbl + '">' + esc(tr.fieldTitle) + '</label><input id="amTitle" type="text" placeholder="' + esc(tr.fieldTitlePh) + '" style="' + inp + '" /></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
            '<div><label style="' + lbl + '">' + esc(tr.fieldCat) + '</label><select id="amCat" style="' + selSt + '">' + catOpts + '</select></div>' +
            '<div><label style="' + lbl + '">' + esc(tr.fieldSubcat) + '</label><select id="amSubcat" style="' + selSt + '">' + buildSubcatOpts(firstCat) + '</select></div>' +
          '</div>' +
          '<div><label style="' + lbl + '">' + esc(tr.fieldDesc) + '</label><textarea id="amDesc" rows="3" style="' + inp + 'resize:vertical;font-family:inherit;" placeholder="' + esc(tr.fieldDescPh) + '"></textarea></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
            '<div style="border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px;">' +
              '<label style="' + lbl + 'margin-bottom:0;">' + esc(tr.fieldMainImg) + '</label>' +
              '<button id="amImgBtn" type="button" style="' + pickBtn + '">&#128247; ' + esc(tr.btnChoose) + '</button>' +
              '<input id="amImgFile" type="file" accept="image/*" style="display:none;" />' +
              '<div id="amImgPreview" style="display:none;border-radius:7px;overflow:hidden;aspect-ratio:16/9;background:#111;"><img id="amImgThumb" style="width:100%;height:100%;object-fit:cover;display:block;" /></div>' +
              '<span id="amImgName" style="font-size:11px;color:rgba(255,255,255,.30);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(tr.noFile) + '</span>' +
            '</div>' +
            '<div style="border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px;">' +
              '<label style="' + lbl + 'margin-bottom:0;">' + esc(tr.fieldGallery) + '</label>' +
              '<button id="amGalBtn" type="button" style="' + pickBtn + '">&#128193; ' + esc(tr.btnChoose) + '</button>' +
              '<input id="amGalFile" type="file" webkitdirectory directory multiple style="display:none;" />' +
              '<div id="amGalPreview" style="display:flex;flex-wrap:wrap;gap:4px;"></div>' +
              '<span id="amGalName" style="font-size:11px;color:rgba(255,255,255,.30);">' + esc(tr.noFiles) + '</span>' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:9px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.02);">' +
            '<span style="font-size:15px;">&#127909;</span>' +
            '<div style="flex:1;min-width:0;"><div style="font-size:12px;color:rgba(255,255,255,.45);margin-bottom:1px;">' + esc(tr.fieldVideo) + '</div><span id="amVideoFileName" style="font-size:12px;color:rgba(255,255,255,.60);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;">' + esc(tr.noVideoFile) + '</span></div>' +
            '<button id="amVideoBtn" type="button" style="display:flex;align-items:center;gap:6px;padding:7px 13px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:rgba(255,255,255,.70);font-size:12px;cursor:pointer;flex-shrink:0;">&#128193; ' + esc(tr.btnChoose) + '</button>' +
            '<input id="amVideoFile" type="file" accept="video/mp4,video/webm" style="display:none;" />' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:1fr auto;gap:10px;align-items:end;">' +
            '<div><label style="' + lbl + '">' + esc(tr.fieldSize) + '</label><input id="amSize" type="text" placeholder="24 MB" style="' + inp + '" /></div>' +
            '<div style="display:flex;align-items:center;gap:8px;padding-bottom:11px;"><label style="font-size:13px;color:rgba(255,255,255,.65);white-space:nowrap;">' + esc(tr.fieldGold) + '</label><input id="amCrown" type="checkbox" style="width:17px;height:17px;cursor:pointer;accent-color:#fed47d;" /></div>' +
          '</div>' +
          '<div id="amError" style="color:#ff6b7f;font-size:12px;display:none;padding:8px 12px;background:rgba(255,107,127,.08);border-radius:8px;"></div>' +
          '<div style="display:flex;gap:8px;justify-content:flex-end;">' +
            '<button id="amCancel" style="padding:9px 18px;border-radius:9px;border:1px solid rgba(255,255,255,.12);background:transparent;color:rgba(255,255,255,.60);font-size:13px;cursor:pointer;">' + esc(tr.btnCancel) + '</button>' +
            '<button id="amSave" style="padding:9px 22px;border-radius:9px;border:none;background:#3a8ef5;color:#fff;font-size:13px;font-weight:600;cursor:pointer;">' + esc(tr.btnSave) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    var catSel    = document.getElementById("amCat");
    var subcatSel = document.getElementById("amSubcat");
    catSel.addEventListener("change", function() { subcatSel.innerHTML = buildSubcatOpts(catSel.value); });

    var imgFile = document.getElementById("amImgFile");
    document.getElementById("amImgBtn").addEventListener("click", function() { imgFile.click(); });
    imgFile.addEventListener("change", function() {
      var f = imgFile.files[0]; if (!f) return;
      document.getElementById("amImgName").textContent = f.name;
      var r = new FileReader();
      r.onload = function(ev) {
        pickedMainImg = ev.target.result;
        document.getElementById("amImgThumb").src = pickedMainImg;
        document.getElementById("amImgPreview").style.display = "";
      };
      r.readAsDataURL(f);
    });

    var galFile = document.getElementById("amGalFile");
    document.getElementById("amGalBtn").addEventListener("click", function() { galFile.click(); });
    galFile.addEventListener("change", function() {
      var allFiles = Array.prototype.slice.call(galFile.files);
      var imgFiles = allFiles.filter(function(f){ return f.type.indexOf("image/") === 0; }).slice(0, 20);
      var vidFiles = allFiles.filter(function(f){ return f.type.indexOf("video/") === 0; });
      var total = imgFiles.length + vidFiles.length;

      document.getElementById("amGalName").textContent = total + " " + (t().notification.folderFiles);
      pickedGallery = [];
      var galPrev = document.getElementById("amGalPreview");
      galPrev.innerHTML = "";

      /* imagini → galerie */
      imgFiles.forEach(function(f) {
        var r = new FileReader();
        r.onload = function(ev) {
          pickedGallery.push(ev.target.result);
          var img = document.createElement("img");
          img.src = ev.target.result;
          img.style.cssText = "height:52px;border-radius:5px;border:1px solid rgba(255,255,255,.10);object-fit:cover;";
          galPrev.appendChild(img);
          /* prima imagine devine și poza principală dacă nu e deja setată */
          if (!pickedMainImg && pickedGallery.length === 1) {
            pickedMainImg = ev.target.result;
            document.getElementById("amImgThumb").src = pickedMainImg;
            document.getElementById("amImgPreview").style.display = "";
            document.getElementById("amImgName").textContent = imgFiles[0].name;
          }
        };
        r.readAsDataURL(f);
      });

      /* primul video din folder → video */
      if (vidFiles.length > 0) {
        var vr = new FileReader();
        vr.onload = function(ev) {
          pickedVideo = ev.target.result;
          document.getElementById("amVideoFileName").textContent = vidFiles[0].name;
        };
        vr.readAsDataURL(vidFiles[0]);
      }
    });

    var videoFile = document.getElementById("amVideoFile");
    document.getElementById("amVideoBtn").addEventListener("click", function() { videoFile.click(); });
    videoFile.addEventListener("change", function() {
      var f = videoFile.files[0]; if (!f) return;
      document.getElementById("amVideoFileName").textContent = f.name;
      var r = new FileReader();
      r.onload = function(ev) { pickedVideo = ev.target.result; };
      r.readAsDataURL(f);
    });

    document.getElementById("amClose").addEventListener("click", function() { overlay.remove(); });
    document.getElementById("amCancel").addEventListener("click", function() { overlay.remove(); });
    overlay.addEventListener("click", function(e) { if (e.target === overlay) overlay.remove(); });

    document.getElementById("amSave").addEventListener("click", function() {
      var title  = document.getElementById("amTitle").value.trim();
      var cat    = catSel.value;
      var subcat = subcatSel.value;
      var desc   = document.getElementById("amDesc").value.trim();
      var size   = document.getElementById("amSize").value.trim();
      var crown  = document.getElementById("amCrown").checked;
      var errEl  = document.getElementById("amError");

      if (!title) { errEl.textContent = tr.errTitle; errEl.style.display = "block"; return; }
      errEl.style.display = "none";

      var mainImg = pickedMainImg || (pickedGallery[0] || "");
      var images  = pickedGallery.slice();
      if (mainImg && images.indexOf(mainImg) === -1) images.unshift(mainImg);

      var subcatTitle = "";
      var catObj = (window.NG_CATEGORIES || []).find(function(c){ return c.key === cat; });
      if (catObj && subcat) {
        var subObj = (catObj.subcategories || []).find(function(s){ return String(s.id) === subcat || s.key === subcat; });
        if (subObj && subObj.title) subcatTitle = subObj.title[state.lang] || subObj.title.ro || subObj.title.en || "";
        else if (subObj) subcatTitle = subObj[state.lang] || subObj.ro || subObj.en || "";
      }

      var newMod = {
        id: "custom_" + Date.now(),
        title: title, sub: title, category: cat,
        subcatId: subcat || null,
        subcatTitle: subcatTitle ? { ro: subcatTitle, en: subcatTitle } : null,
        desc: desc, image: mainImg, img: mainImg,
        images: images, video: pickedVideo || null,
        crown: crown, free: !crown, installed: false,
        downloads: 0, size: size,
        tags: [cat.charAt(0).toUpperCase() + cat.slice(1), crown ? "Gold" : "Free"],
        created_at: new Date().toISOString().slice(0,10)
      };

      var list = loadCustomMods();
      list.unshift(newMod);
      saveCustomMods(list);
      if (!window.MODS) window.MODS = [];
      window.MODS.unshift(newMod);

      overlay.remove();
      showToast(tr.toastAdded, title);
      navigateTo("mods", { libCat: cat, libTab: "library", libLimit: 60 });
    });
  }

  function renderModsView(root) {
    var tr = t();
    var filtered = getFilteredMods();
    var visible = filtered.slice(0, state.libLimit);
    var hasMore = filtered.length > visible.length;
    var animateEntrance = lastRenderedRoute !== "mods";
    root.className = "router-layout router-layout--right";

    var ngCats = (window.NG_CATEGORIES || []).map(function (c) {
      return {
        key: c.key,
        label: locText(c.title),
        subcategories: c.subcategories || []
      };
    });

    var cats = [{ key: "all", label: tr.library.all, subcategories: [] }]
      .concat(ngCats)
      .concat([{ key: "beta", label: tr.library.beta, subcategories: [] }]);

    var subMenuHtml = "";
    if (state.libTab === "library") {
      subMenuHtml =
        '<div class="modification-menu' + (animateEntrance ? " anim-slide-down" : "") + '" style="' + (animateEntrance ? "animation-delay:40ms;" : "") + '">' +
          '<div class="modification-menu-categories" id="catChips">' +
            cats.map(function (c) {
              var hasSub = c.subcategories && c.subcategories.length > 0;
              return '<button type="button" class="modification-menu-categories__item' + (state.libCat === c.key ? " modification-menu-categories__item--active" : "") + '" data-cat="' + esc(c.key) + '" data-hassub="' + (hasSub ? "1" : "0") + '">' +
                esc(c.label) + (hasSub ? " " + window.NG_ICONS.dropdown : "") +
              "</button>";
            }).join("") +
            '<button type="button" class="modification-menu-categories__add-btn" id="addModBtn" title="AdaugÄ mod">+</button>' +
          "</div>" +
        "</div>";
    } else {
      subMenuHtml = filtered.length
        ? '<div class="installed-mods__subheader' + (animateEntrance ? " anim-slide-down" : "") + '">' +
            '<div class="installed-mods__actions">' +
              '<button type="button" class="button button--white-text" id="instReinstallAll">' + window.NG_ICONS.reload + " " + esc(tr.buttons.reinstallAll) + "</button>" +
              '<button type="button" class="button button--red" id="instDeleteAll">' + window.NG_ICONS.deleteIcon + " " + esc(tr.buttons.deleteAll) + "</button>" +
            "</div>" +
          "</div>"
        : "";
    }

    root.innerHTML =
      renderModsHeader(tr, filtered.length, animateEntrance) +
      subMenuHtml +
      '<div id="modsGridSlot">' + buildModsGridHtml(tr, filtered, visible, hasMore, 0) + "</div>";
    bindModsHeaderEvents(root);

    var addBtn = document.getElementById("addModBtn");
    if (addBtn) addBtn.addEventListener("click", function () { showAddModModal(); });

    var loadMoreBtn = document.getElementById("modsLoadMore");
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener("click", appendMoreMods);
    }

    var sortBtn = document.getElementById("sortDropBtn");
    if (sortBtn) {
      sortBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        state.sortDropOpen = !state.sortDropOpen;
        renderModsView(root);
      });
    }
    root.querySelectorAll("[data-sort]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.libSort = btn.getAttribute("data-sort");
        state.sortDropOpen = false;
        state.libLimit = PAGE_STEP;
        renderModsView(root);
      });
    });

    root.querySelectorAll("[data-cat]").forEach(function (chip) {
      var catKey = chip.getAttribute("data-cat");
      var hasSub = chip.getAttribute("data-hassub") === "1";
      chip.addEventListener("click", function (e) {
        e.stopPropagation();
        state.libCat = catKey;
        state.libSubCatId = null;
        state.libLimit = PAGE_STEP;
        closeSubcatDropdown();
        updateModsGridInPlace(root);
      });
      if (hasSub) {
        chip.addEventListener("mouseenter", function () {
          closeSubcatDropdown();
          var catObj = ngCats.find(function (c) { return c.key === catKey; });
          var list = (catObj && catObj.subcategories) || [];
          if (!list.length) return;
          var rect = chip.getBoundingClientRect();
          var drop = document.createElement("div");
          drop.className = "modification-menu-dropdown";
          drop.style.top = (rect.bottom + 8) + "px";
          drop.style.left = Math.max(96, Math.min(rect.left, window.innerWidth - 610)) + "px";
          drop.innerHTML = list.map(function (sc) {
            var active = Number(state.libSubCatId) === Number(sc.id);
            return '<button type="button" class="modification-menu-dropdown__item' + (active ? " active" : "") + '" data-subcat-id="' + sc.id + '">' +
              esc(locText(sc.title)) + "</button>";
          }).join("");
          document.body.appendChild(drop);
          activeSubDrop = drop;
          drop.querySelectorAll("[data-subcat-id]").forEach(function (sb) {
            sb.addEventListener("click", function (ev) {
              ev.stopPropagation();
              state.libCat = catKey;
              state.libSubCatId = Number(sb.getAttribute("data-subcat-id"));
              state.libLimit = PAGE_STEP;
              closeSubcatDropdown();
              updateModsGridInPlace(root);
            });
          });
          drop.addEventListener("mouseleave", closeSubcatDropdown);
        });
        chip.addEventListener("mouseleave", function () {
          setTimeout(function () {
            if (activeSubDrop && !activeSubDrop.matches(":hover")) closeSubcatDropdown();
          }, 120);
        });
      }
    });

    var reAll = document.getElementById("instReinstallAll");
    if (reAll) reAll.addEventListener("click", function () {
      filtered.forEach(function (m) {
        enqueueInstall({ kind: "mod", id: m.id, title: locText(m.title), img: m.img, category: m.category });
      });
      state.dlOpen = true;
      updateSidebar();
      renderOverlays();
    });
    var delAll = document.getElementById("instDeleteAll");
    if (delAll) delAll.addEventListener("click", function () {
      state.dialog = {
        title: tr.buttons.deleteAll,
        desc: tr.settings.deleteAllConfirm,
        confirmText: tr.buttons.deleteAll,
        variant: "red",
        onConfirm: function () {
          state.installedMods = {};
          saveState();
          showToast(tr.notification.removedTitle, "");
          renderModsView(root);
        }
      };
      renderOverlays();
    });

    bindModCardClicks(root);
  }

  function bindModCardClicks(scope) {
    if (!scope) return;
    scope.querySelectorAll("[data-mod-id]").forEach(function (card) {
      if (card.getAttribute("data-bound") === "1") return;
      card.setAttribute("data-bound", "1");
      var id = card.getAttribute("data-mod-id");
      card.addEventListener("mouseenter", function () {
        var mod = findMod(id);
        if (mod && mod.images) mod.images.slice(0, 2).forEach(prefetchUrl);
      });
      card.addEventListener("click", function (ev) {
        var actEl = ev.target.closest("[data-mod-act]");
        var mod = findMod(id);
        if (!mod) return;
        if (actEl) {
          ev.stopPropagation();
          var act = actEl.getAttribute("data-mod-act");
          if (act === "download" || act === "reload") requestInstallMod(mod);
          else if (act === "uninstall") uninstallMod(mod.id);
          else if (act === "deletecustom") {
            state.dialog = {
              title: "Șterge definitiv",
              desc: "Ștergi \"" + locText(mod.title) + "\" definitiv din librărie. Nu se poate recupera.",
              confirmText: "Șterge definitiv",
              variant: "red",
              onConfirm: function() { deleteCustomMod(mod.id); }
            };
            renderOverlays();
          }
          else if (act === "tier" && mod.crown) { state.discountOpen = true; renderOverlays(); }
          else if (act === "sound") { state.soundsModId = mod.id; state.soundSelectedIdx = 0; renderOverlays(); }
          return;
        }
        if (mod.images) mod.images.slice(0, 2).forEach(prefetchUrl);
        state.detailModId = id;
        state.detailShotIdx = 0;
        navigateTo("mod-detail");
      });
    });
  }

  function bindModsHeaderEvents(root) {
    root.querySelectorAll("[data-lib-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.libTab = btn.getAttribute("data-lib-tab");
        state.libLimit = PAGE_STEP;
        if (state.route !== "mods") navigateTo("mods");
        else renderMainContent();
      });
    });
    var subTag = document.getElementById("modsHeaderSub");
    if (subTag) subTag.addEventListener("click", function () { state.discountOpen = true; renderOverlays(); });

    var sInput = document.getElementById("modSearchInput");
    var sBtn = document.getElementById("modSearchBtn");
    var sWrap = document.getElementById("modSearchWrap");
    if (sBtn && sInput) {
      sBtn.addEventListener("click", function () {
        state.libSearch = "";
        state.libLimit = PAGE_STEP;
        if (sInput) sInput.value = "";
        renderMainContent();
      });
      var deb = null;
      sInput.addEventListener("input", function () {
        state.libSearch = sInput.value;
        state.libLimit = PAGE_STEP;
        if (deb) clearTimeout(deb);
        deb = setTimeout(function () {
          if (document.getElementById("modsGridSlot")) updateModsGridInPlace(root);
          else renderMainContent();
        }, 160);
      });
    }
  }

  function renderModDetailView(root) {
    var tr = t();
    var mod = findMod(state.detailModId);
    if (!mod) { navigateTo("mods"); return; }

    var title = locText(mod.title);
    var installed = !!state.installedMods[String(mod.id)];
    var fb = fallbackForCat(mod.category);

    var media = [];
    (mod.images && mod.images.length ? mod.images : [mod.img || fb]).forEach(function (src) {
      if (src) media.push({ type: "image", src: src });
    });
    if (!media.length) media.push({ type: "image", src: fb });
    if (media.length === 1) media.push({ type: "image", src: fb });

    var sf = window.NG_SAFETY[mod.id];
    var sfColor = sf ? (sf.status === "green" ? "#2ecc71" : (sf.status === "red" ? "#ff6b7f" : "#fed47d")) : (mod.free ? "#2ecc71" : "#fed47d");
    var sfLabel = sf ? (state.lang === "ro" ? sf.label_ro : sf.label_en) : (mod.free ? t().notification.fivemVerified : t().notification.goldPack);

    var moreMods = getAllMods().filter(function (m) { return String(m.id) !== String(mod.id) && m.category === mod.category; }).slice(0, 4);
    if (moreMods.length < 4) {
      moreMods = getAllMods().filter(function (m) { return String(m.id) !== String(mod.id); }).slice(0, 4);
    }

    var subName = locText(mod.subcatTitle);

    root.className = "router-layout";
    root.innerHTML =
      '<div class="modification-page">' +
        '<div class="modification-header">' +
          '<div class="modification-header__left">' +
            '<button type="button" class="button-icon" id="detBackBtn">' + window.NG_ICONS.caret + "</button>" +
            '<h1 class="modification-header__title">' + esc(title) + "</h1>" +
          "</div>" +
          '<div class="modification-header__actions">' +
            (mod.gunshot_sounds ? '<button type="button" class="button button--white-text" id="detSoundsBtn">' + window.NG_ICONS.volume + " " + esc(tr.sound.option) + "</button>" : "") +
            (installed
              ? '<span class="modification-tag" style="background:rgba(0,152,70,0.22);color:#2ecc71;">' + window.NG_ICONS.check + " " + esc(tr.tags.installed) + "</span>" +
                '<button type="button" class="button button--selected" id="detInstallBtn">' + window.NG_ICONS.reload + " " + esc(tr.buttons.update) + "</button>" +
                '<button type="button" class="button-icon" id="detDeleteBtn" title="' + esc(tr.buttons.delete) + '">' + window.NG_ICONS.deleteIcon + "</button>" +
                (isCustomMod(mod.id) ? '<button type="button" class="button button--red" id="detDeleteCustomBtn" title="Șterge definitiv" style="gap:6px;">' + window.NG_ICONS.deleteIcon + ' <span>Șterge definitiv</span></button>' : "")
              : '<button type="button" class="button button--selected" id="detInstallBtn">' + window.NG_ICONS.downloadArrow + " " + esc(tr.buttons.install) + "</button>" +
                (isCustomMod(mod.id) ? '<button type="button" class="button button--red" id="detDeleteCustomBtn" style="gap:6px;">' + window.NG_ICONS.deleteIcon + ' <span>Șterge definitiv</span></button>' : "")
            ) +
            '<button type="button" class="button-icon" id="detCopyBtn" title="' + esc(tr.buttons.copy) + '">' + window.NG_ICONS.copy + "</button>" +
          "</div>" +
        "</div>" +
        '<div class="modification-swiper">' +
          '<div class="modification-swiper__track" id="detGalTrack">' +
            renderSwiperPanesHtml(media.map(function (it) { return it.src; }), mod.img || fb) +
          "</div>" +
          '<button type="button" class="swiper-nav-btn left" id="detPrevShot">' + window.NG_ICONS.caret + "</button>" +
          '<button type="button" class="swiper-nav-btn right" id="detNextShot" style="transform:translateY(-50%) rotate(180deg)">' + window.NG_ICONS.caret + "</button>" +
        "</div>" +
        '<div class="modification-tags">' +
          '<button type="button" class="modification-tag modification-tag--click" id="detCatTag">' + esc(mod.category) + "</button>" +
          (subName ? '<button type="button" class="modification-tag modification-tag--click" id="detSubTag">' + esc(subName) + "</button>" : "") +
          (mod.crown
            ? '<button type="button" class="modification-tag modification-tag--click" id="detGoldTag">' + window.NG_ICONS.gold + '<span class="modification-tag__span--gold">Gold</span></button>'
            : '<span class="modification-tag">' + window.NG_ICONS.free + " " + esc(tr.tags.free) + "</span>") +
          '<span class="modification-tag">' + window.NG_ICONS.downloadArrow + " " + fmtDl(mod.downloads) + "</span>" +
          '<span class="modification-tag" style="color:' + sfColor + ';">● ' + esc(sfLabel) + "</span>" +
        "</div>" +
        '<p class="modification__text" style="white-space:pre-line;">' + esc(locText(mod.desc)) + "</p>" +
      "</div>";

    document.getElementById("detBackBtn").addEventListener("click", function () { navigateTo("mods"); });
    document.getElementById("detInstallBtn").addEventListener("click", function () { requestInstallMod(mod); });
    var delBtn = document.getElementById("detDeleteBtn");
    if (delBtn) delBtn.addEventListener("click", function () { uninstallMod(mod.id); });
    var delCustomBtn = document.getElementById("detDeleteCustomBtn");
    if (delCustomBtn) delCustomBtn.addEventListener("click", function () {
      state.dialog = {
        title: "Șterge definitiv",
        desc: "Ștergi \"" + title + "\" definitiv din librărie. Nu se poate recupera.",
        confirmText: "Șterge definitiv",
        variant: "red",
        onConfirm: function() { deleteCustomMod(mod.id); navigateTo("mods"); }
      };
      renderOverlays();
    });
    var sndBtn = document.getElementById("detSoundsBtn");
    if (sndBtn) sndBtn.addEventListener("click", function () { state.soundsModId = mod.id; state.soundSelectedIdx = 0; renderOverlays(); });

    document.getElementById("detCopyBtn").addEventListener("click", function () {
      var link = "https://ntw.graphics/mods/" + mod.id;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).catch(function () {});
      showToast(tr.notification.linkCopied, link);
    });
    document.getElementById("detCatTag").addEventListener("click", function () {
      navigateTo("mods", { libTab: "library", libCat: mod.category || "all", libSubCatId: null, libLimit: PAGE_STEP });
    });
    var subTagEl = document.getElementById("detSubTag");
    if (subTagEl) subTagEl.addEventListener("click", function () {
      navigateTo("mods", { libTab: "library", libCat: mod.category || "all", libSubCatId: mod.subcatId || null, libLimit: PAGE_STEP });
    });
    var goldTag = document.getElementById("detGoldTag");
    if (goldTag) goldTag.addEventListener("click", function () { state.discountOpen = true; renderOverlays(); });

    media.forEach(function (m) { prefetchUrl(m.src); });
    initPhotoCarousel("detGalTrack", "detPrevShot", "detNextShot", media.length,
      function () { return state.detailShotIdx; },
      function (v) { state.detailShotIdx = v; }
    );
    bindModCardClicks(root);
  }

  function renderModsOldView(root) {
    var tr = t();
    var oldList = state.pastMods.map(findMod).filter(Boolean);

    root.className = "router-layout router-layout--right";
    root.innerHTML =
      '<div class="modification-header" style="padding-right:24px;">' +
        '<div class="modification-header__left">' +
          '<button type="button" class="button-icon" id="oldBackBtn">' + window.NG_ICONS.caret + "</button>" +
          '<div>' +
            '<h1 class="modification-header__title">' + esc(tr.library.oldModsTitle) + "</h1>" +
            '<p style="font-size:14px;color:rgba(244,247,255,0.55);margin-top:4px;">' + esc(tr.library.oldModsDesc) + "</p>" +
          "</div>" +
        "</div>" +
        (oldList.length ? '<button type="button" class="button button--selected" id="oldInstallAll">' + window.NG_ICONS.downloadArrow + " " + esc(tr.library.installAll) + "</button>" : "") +
      "</div>" +
      (oldList.length
        ? '<div class="layout-mods">' + oldList.map(renderModCard).join("") + "</div>"
        : '<div class="installed-mods__empty">' + window.NG_ICONS.warningBig + "<span>" + esc(tr.library.oldModsEmpty) + "</span></div>");

    document.getElementById("oldBackBtn").addEventListener("click", function () { navigateTo("settings"); });
    var instAll = document.getElementById("oldInstallAll");
    if (instAll) instAll.addEventListener("click", function () {
      oldList.forEach(function (m) {
        if (!state.installedMods[String(m.id)]) {
          enqueueInstall({ kind: "mod", id: m.id, title: locText(m.title), img: m.img, category: m.category });
        }
      });
      state.dlOpen = true;
      renderOverlays();
    });
    bindModCardClicks(root);
  }

  /* ------------------------------------------------------------------ */
  /* AUTO-UPDATER: shared state + rendering                             */
  /* ------------------------------------------------------------------ */
  function formatUpdateBytes(value) {
    var n = Number(value) || 0;
    if (n >= 1048576) return (n / 1048576).toFixed(1) + " MB";
    if (n >= 1024) return (n / 1024).toFixed(0) + " KB";
    return n + " B";
  }

  function invokeUpdater(method) {
    if (!window.updater || typeof window.updater[method] !== "function") return;
    Promise.resolve(window.updater[method]()).catch(function () {});
  }

  function bindUpdaterBridge() {
    if (updaterBound || !window.updater) return;
    updaterBound = true;

    Promise.resolve(window.updater.getVersion()).then(function (version) {
      updateUi.installedVersion = version || null;
      renderUpdateSection();
    }).catch(function () {});

    Promise.resolve(window.updater.getState()).then(function (payload) {
      if (!payload) return;
      updateUi.installedVersion = payload.installedVersion || updateUi.installedVersion;
      if (payload.state) Object.assign(updateUi, payload.state);
      renderUpdateSection();
    }).catch(function () {});

    window.updater.onStatus(function (data) {
      if (!data) return;
      Object.assign(updateUi, data);
      renderUpdateSection();
    });

    window.updater.onProgress(function (data) {
      if (!data) return;
      updateUi.percent = Number(data.percent) || 0;
      updateUi.transferred = data.transferred || 0;
      updateUi.total = data.total || 0;
      updateUi.bytesPerSecond = data.bytesPerSecond || 0;
      if (updateUi.status !== "downloaded") updateUi.status = "downloading";
      renderUpdateSection();
    });
  }

  function renderUpdateSection() {
    var versionEl = document.getElementById("updateCurrentVer");
    if (!versionEl) return;

    var tr = t().settings;
    var status = updateUi.status || "idle";
    var version = updateUi.version ? "v" + updateUi.version : "";
    var message = "";
    var tone = "";

    versionEl.textContent = "v" + (updateUi.installedVersion || "—");

    if (status === "checking") {
      message = tr.updateChecking || "Se verifică actualizările...";
    } else if (status === "latest") {
      message = tr.updateLatest || "Folosești cea mai recentă versiune.";
      tone = "ok";
    } else if (status === "available") {
      message = (tr.updateAvailable || "Actualizare disponibilă:") + " " + version +
        " — " + (tr.updateDownloading || "Se descarcă actualizarea");
      tone = "info";
    } else if (status === "downloading") {
      message = (tr.updateDownloading || "Se descarcă actualizarea") + " " + version;
      tone = "info";
    } else if (status === "downloaded") {
      message = (tr.updateReady || "Actualizarea este gata.") + " " + version;
      tone = "ok";
    } else if (status === "error") {
      var errMsg = updateUi.message || "";
      /* GitHub "No published versions" = no release yet, show neutral message */
      if (errMsg.indexOf("No published") !== -1 || errMsg.indexOf("Cannot find") !== -1 || errMsg.indexOf("404") !== -1 || errMsg.indexOf("net::") !== -1) {
        message = state.lang === "ro" ? "Nicio versiune noua disponibila." : "No updates available.";
        tone = "";
      } else {
        message = (tr.updateError || "Eroare: ") + errMsg;
        tone = "error";
      }
    } else if (status === "dev") {
      message = tr.updateDev || "Update checks are available in the installed app.";
    }

    var statusRow = document.getElementById("updateStatusRow");
    var statusMsg = document.getElementById("updateStatusMsg");
    if (statusRow) statusRow.hidden = !message;
    if (statusMsg) {
      statusMsg.textContent = message;
      statusMsg.className = "settings-update__status-text" +
        (tone ? " settings-update__status-text--" + tone : "");
    }

    var progressRow = document.getElementById("updateProgressRow");
    var progressBar = document.getElementById("updateProgressBar");
    var progressText = document.getElementById("updateProgressText");
    var showProgress = status === "downloading" ||
      (status === "available" && Number(updateUi.percent) > 0);
    if (progressRow) progressRow.hidden = !showProgress;
    if (progressBar) {
      var pct = Math.max(0, Math.min(100, Number(updateUi.percent) || 0));
      progressBar.style.width = pct + "%";
    }
    if (progressText) {
      progressText.textContent = Math.round(Number(updateUi.percent) || 0) + "% — " +
        formatUpdateBytes(updateUi.transferred) + " / " + formatUpdateBytes(updateUi.total) +
        " (" + formatUpdateBytes(updateUi.bytesPerSecond) + "/s)";
    }

    var checkBtn = document.getElementById("sCheckUpdateBtn");
    if (checkBtn) checkBtn.disabled = status === "checking" || status === "downloading";
    var retryBtn = document.getElementById("sRetryUpdateBtn");
    if (retryBtn) retryBtn.hidden = !(status === "error" && !!updateUi.version);
    var installBtn = document.getElementById('sInstallUpdateBtn');
    if (installBtn) {
      installBtn.disabled = (status !== 'downloaded' && status !== 'available');
      installBtn.textContent = status === 'downloaded' ? (tr.installUpdate || 'Update Now') : (status === 'available' ? (tr.downloadUpdate || 'Download') : (tr.installUpdate || 'Update Now'));
      installBtn.style.background = status === 'downloaded' ? '#2ecc71' : '';

    }
  }

  /* ------------------------------------------------------------------ */
  /* VIEW 4: SETTINGS                                                   */
  /* ------------------------------------------------------------------ */
  function renderSettingsView(root) {
    var tr = t();
    var scalePct = Math.round(state.scale * 100);
    var cards = [
      { title: tr.settings.f1, img: "assets/topGraphics.webp" },
      { title: tr.settings.f2, img: "assets/mods.webp" },
      { title: tr.settings.f3, img: "assets/moreMods.webp" },
      { title: tr.settings.f4, img: "assets/optimization.webp" },
      { title: tr.settings.f5, img: "assets/fastinstall.webp" }
    ];

    var animateSettings = lastRenderedRoute !== "settings";
    var stCls = animateSettings ? " anim-settings-stagger" : "";

    root.className = "router-layout";
    root.innerHTML =
      '<div class="settings">' +
        '<div class="settings__body">' +
          '<div class="settings-language' + stCls + '" style="--stagger-i:0">' +
            '<h2 class="settings-title">' + esc(tr.settings.language) + "</h2>" +
            '<div class="settings-language__list">' +
              (state.isGold
                ? '<div class="settings-account-info">' +
                    '<div class="settings-account-avatar">' + window.NG_ICONS.logo + '</div>' +
                    '<div class="settings-account-text">' +
                      '<span class="settings-account-name">' + esc(USERNAME) + ' <span class="settings-account-gold">' + window.NG_ICONS.gold + ' Gold</span></span>' +
                    '</div>' +
                    '<button type="button" class="settings-header__tag settings-header__tag--logout" id="sLogoutBtn" title="">' + window.NG_ICONS.logout + '</button>' +
                  '</div>'
                : '<button type="button" class="button button--discord" id="sDiscordLoginBtn">' +
                    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/></svg>' +
                    ' ' + esc(t().settings.loginDiscord) +
                  '</button>'
              ) +
              window.NG_LANGS.map(function (lg) {
                var active = lg.code === state.lang;
                return '<button type="button" class="settings-language__item' + (active ? " settings-language__item--selected" : "") + '" data-lang="' + lg.code + '">' +
                  '<img class="settings-language__country" src="' + lg.flag + '" alt="' + esc(lg.name) + '" />' +
                  '<span>' + esc(lg.name) + "</span>" +
                "</button>";
              }).join("") +
            "</div>" +
          "</div>" +
          '<div class="settings-subscription' + stCls + '" style="--stagger-i:1">' +
            '<h2 class="settings-title">' + esc(tr.settings.subscription) + "</h2>" +
            '<div class="settings-subscription__body">' +
              '<div class="settings-section settings-section--column">' +
                '<div class="settings-subscription__advantages-header">' +
                  '<div>' +
                    '<h3 class="settings-subscription__advantages-header-title">' + esc(state.isGold ? tr.settings.subTitleActive : tr.settings.subTitle) + "</h3>" +
                    '<p class="settings-subscription__advantages-header-text">' + esc(state.isGold ? tr.settings.subDescActive : tr.settings.subDesc) + "</p>" +
                  "</div>" +
                  '<button type="button" class="button ' + (state.isGold ? "button--selected" : "button--gold") + '" id="sSubCta">' +
                    window.NG_ICONS.gold + " <span>" + esc(state.isGold ? t().notification.goldActive : tr.settings.subCta) + "</span>" +
                  "</button>" +
                "</div>" +
                '<div class="settings-subscription__preview">' +
                  cards.map(function (c) {
                    return '<div class="settings-subscription__preview-card" data-sub-card="1">' +
                      '<div class="settings-subscription__preview-card-header">' +
                        '<span class="settings-subscription__preview-card-title">' + esc(c.title) + "</span>" +
                        (state.isGold ? '<span style="color:#2ecc71;">' + window.NG_ICONS.check + "</span>" : window.NG_ICONS.gold) +
                      "</div>" +
                      '<img src="' + c.img + '" alt="' + esc(c.title) + '" />' +
                    "</div>";
                  }).join("") +
                "</div>" +
              "</div>" +
              '<div class="settings-section">' +
                '<div>' +
                  '<div class="settings-section__title">' + esc(tr.settings.promoTitle) + "</div>" +
                "</div>" +
                '<div class="input-promo">' +
                  '<input type="text" class="input-promo__input" id="promoInput" maxlength="19" placeholder="XXXX-XXXX-XXXX-XXXX" />' +
                  '<button type="button" class="button button--white-text" id="promoActivateBtn">' + esc(tr.buttons.activate) + "</button>" +
                "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +
          '<div class="settings-app' + stCls + '" style="--stagger-i:2">' +
            '<h2 class="settings-title">' + esc(tr.settings.application) + "</h2>" +
            '<div class="settings-app__container">' +
              '<div class="settings-section"><span class="settings-section__title">' + esc(tr.settings.removeAllMods) + '</span><button type="button" class="button button--red" id="sResetCore">' + esc(tr.buttons.resetNetworkCore) + "</button></div>" +
              '<div class="settings-section"><span class="settings-section__title">' + esc(tr.settings.backup) + '</span><button type="button" class="button button--red" id="sRestoreBtn">' + esc(tr.buttons.backupButton) + "</button></div>" +
              '<div class="settings-section"><span class="settings-section__title">' + esc(tr.settings.modsFromPast) + '</span><button type="button" class="button button--white-text" id="sPastModsBtn">' + esc(tr.buttons.openList) + "</button></div>" +
              '<div class="settings-section"><span class="settings-section__title">' + esc(tr.settings.gtaVDirectory) + '</span><div style="display:flex;gap:8px;align-items:center;"><input type="text" id="sGtaDirInput" value="' + esc(state.gtaDir) + '" style="background:rgba(244,247,255,0.05);border:1px solid rgba(244,247,255,0.1);border-radius:12px;padding:9px 14px;color:#f4f7ff;font-size:14px;min-width:320px;outline:none;" /><button type="button" class="button button--white-text" id="sGtaDirSave">' + esc(tr.buttons.apply) + "</button></div></div>" +
              '<div class="settings-section"><span class="settings-section__title">' + esc(tr.settings.scaling) + '</span><div class="range-slider"><span class="range-slider__bound">75%</span><input type="range" class="range-slider__input" id="sScaleSlider" min="0.75" max="1.25" step="0.01" value="' + state.scale + '" /><span class="range-slider__bound">125%</span><span class="range-slider__value" id="sScaleVal">' + scalePct + "%</span></div></div>" +
              '<div class="settings-section"><span class="settings-section__title">' + esc(tr.settings.shortcut) + '</span><button type="button" class="button button--white-text" id="sShortcutBtn">' + esc(tr.settings.shortcutBtn) + "</button></div>" +
            "</div>" +
          "</div>" +
          '<div class="settings-app' + stCls + '" style="--stagger-i:3;">' +
            '<h2 class="settings-title">❄️ Efecte Sezon</h2>' +
            '<div class="settings-app__container">' +
              '<div class="settings-section settings-section--column">' +
                '<span class="settings-section__title" style="margin-bottom:12px;">Alege ce cade în aplicație</span>' +
                '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
                  ['none','spring','summer','autumn','winter'].map(function(s) {
                    var labels = { none:'🚫 Oprit', spring:'🌸 Primăvară', summer:'🌿 Vară', autumn:'🍂 Toamnă', winter:'❄️ Iarnă' };
                    var active = state.seasonEffect === s;
                    return '<button type="button" class="button ' + (active ? 'button--selected' : 'button--white-text') + '" data-season="' + s + '" style="gap:6px;">' + labels[s] + '</button>';
                  }).join('') +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
            '<h2 class="settings-title">' + esc(tr.settings.updatesTitle || "Application Updates") + "</h2>" +
            '<div class="settings-app__container">' +
              '<div class="settings-section settings-update">' +
                '<div class="settings-update__head">' +
                  '<button type="button" class="button button--white-text" id="sCheckUpdateBtn">' +
                    esc(tr.settings.checkUpdates || "Check for Updates") +
                  "</button>" +
                  '<button type="button" class="button button--selected settings-update__install" id="sInstallUpdateBtn">' +
                    "Update" +
                  "</button>" +
                "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var sSubTag = document.getElementById("sSubTag");
    if (sSubTag) sSubTag.addEventListener("click", function () { state.discountOpen = true; renderOverlays(); });

    root.querySelectorAll("[data-season]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        state.seasonEffect = btn.getAttribute("data-season");
        state.snowEnabled = state.seasonEffect !== "none";
        saveState();
        syncSnowEffect();
        renderAll();
      });
    });

    var sLogoutBtn = document.getElementById("sLogoutBtn");
    if (sLogoutBtn) sLogoutBtn.addEventListener("click", function () {
      state.dialog = {
        title: tr.buttons.personalAccount,
        desc: tr.settings.logoutConfirm,
        confirmText: tr.buttons.continue,
        variant: "red",
        onConfirm: function () { state.isGold = false; saveState(); renderAll(); }
      };
      renderOverlays();
    });
    var sDiscordBtn = document.getElementById("sDiscordLoginBtn");
    if (sDiscordBtn) sDiscordBtn.addEventListener("click", function () { state.discountOpen = true; renderOverlays(); });    var sCta = document.getElementById("sSubCta");
    if (sCta) sCta.addEventListener("click", function () { state.discountOpen = true; renderOverlays(); });
    root.querySelectorAll("[data-sub-card]").forEach(function (c) { c.addEventListener("click", function () { state.discountOpen = true; renderOverlays(); }); });

    root.querySelectorAll("[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.lang = btn.getAttribute("data-lang");
        saveState();
        renderAll();
      });
    });

    var promoInput = document.getElementById("promoInput");
    promoInput.addEventListener("input", function () {
      var clean = promoInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
      promoInput.value = (clean.match(/.{1,4}/g) || []).join("-");
      promoInput.classList.remove("input-promo__input--error");
    });

    function submitPromo() {
      var val = promoInput.value.trim().toUpperCase();
      if (/^(NTWG|GOLD)-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(val)) {
        state.isGold = true;
        state.goldPlan = "lifetime";
        saveState();
        promoInput.value = "";
        showToast(tr.notification.keyActivated, t().notification.goldActive);
        renderMainContent();
      } else {
        promoInput.classList.add("input-promo__input--error");
        showToast(tr.notification.keyInvalid, "");
      }
    }
    document.getElementById("promoActivateBtn").addEventListener("click", submitPromo);
    promoInput.addEventListener("keydown", function (e) { if (e.key === "Enter") submitPromo(); });

    document.getElementById("sResetCore").addEventListener("click", function () {
      state.dialog = {
        title: tr.buttons.resetNetworkCore,
        desc: tr.settings.resetConfirm,
        confirmText: tr.buttons.resetNetworkCore,
        variant: "red",
        onConfirm: function () {
          window.NG_OPT_ITEMS.forEach(function (it) { state.optCur[it.key] = it.def; state.optApplied[it.key] = it.def; });
          state.installedMods = {};
          state.installedGraphics = null;
          saveState();
          showToast(tr.notification.resetDone, "");
          renderMainContent();
        }
      };
      renderOverlays();
    });

    document.getElementById("sRestoreBtn").addEventListener("click", function () {
      state.dialog = {
        title: tr.buttons.backupButton,
        desc: tr.settings.restoreConfirm,
        confirmText: tr.buttons.backupButton,
        variant: "red",
        onConfirm: function () {
          state.installedMods = {};
          state.installedGraphics = null;
          saveState();
          showToast(tr.notification.backupDone, state.gtaDir);
          renderMainContent();
        }
      };
      renderOverlays();
    });

    document.getElementById("sPastModsBtn").addEventListener("click", function () { navigateTo("mods-old"); });

    document.getElementById("sGtaDirSave").addEventListener("click", function () {
      var val = document.getElementById("sGtaDirInput").value.trim();
      if (val) { state.gtaDir = val; saveState(); showToast(tr.notification.dirUpdated, val); }
    });

    var slider = document.getElementById("sScaleSlider");
    if (slider) {
      updateRangeFill(slider);
      slider.addEventListener("input", function () {
        var previewVal = parseFloat(slider.value);
        updateRangeFill(slider);
        var valEl = document.getElementById("sScaleVal");
        if (valEl) valEl.textContent = Math.round(previewVal * 100) + "%";
      });
      var commitScale = function () {
        var next = parseFloat(slider.value);
        if (!isNaN(next) && next !== state.scale) {
          state.scale = next;
          applyScale();
          saveState();
        } else {
          updateRangeFill(slider);
        }
      };
      slider.addEventListener("change", commitScale);
    }

    document.getElementById("sShortcutBtn").addEventListener("click", function () {
      var bat = '@echo off\r\nstart "" "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --app="' + window.location.href + '" --start-fullscreen --new-window\r\n';
      var blob = new Blob([bat], { type: "application/bat" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "Swave Mods.bat";
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast(tr.notification.shortcutDone, "Swave Mods.bat");
    });

    /* ------------------------------------------------------------------ */
    /* Auto-updater UI wiring                                             */
    /* ------------------------------------------------------------------ */
    var checkUpdateBtn = document.getElementById("sCheckUpdateBtn");
    var retryUpdateBtn = document.getElementById("sRetryUpdateBtn");
    var installUpdateBtn = document.getElementById("sInstallUpdateBtn");

    if (checkUpdateBtn) checkUpdateBtn.addEventListener("click", function () {
      if (window.updater) {
        updateUi.status = "checking";
        updateUi.message = null;
        updateUi.version = null;
        updateUi.percent = 0;
        renderUpdateSection();
        invokeUpdater("checkForUpdates");
      } else {
        /* Hot-update: descarca fisierele noi si reporneste */
        checkUpdateBtn.disabled = true;
        checkUpdateBtn.textContent = "Se actualizeaza...";
        if (window.hotReload && typeof window.hotReload === "function") {
          window.hotReload();
        } else {
          window.location.reload(true);
        }
      }
    });

    if (retryUpdateBtn) retryUpdateBtn.addEventListener("click", function () {
      updateUi.status = "downloading";
      updateUi.percent = 0;
      renderUpdateSection();
      invokeUpdater("downloadUpdate");
    });

    if (installUpdateBtn) installUpdateBtn.addEventListener("click", function () {
      invokeUpdater("installUpdate");
    });

    renderUpdateSection();
  }

  /* ------------------------------------------------------------------ */
  /* OVERLAYS: DOWNLOADS DRAWER, MODALS, TOAST                          */
  /* ------------------------------------------------------------------ */
  function updateDlDrawerProgress() {
    var active = state.dlActive;
    if (!active) return;
    var s0 = document.getElementById("dlStage0");
    var s1 = document.getElementById("dlStage1");
    var s2 = document.getElementById("dlStage2");
    var txt = document.getElementById("dlActiveStatus");
    if (!s0 || !s1 || !s2 || !txt) return;
    var p = active.progress;
    s0.style.width = Math.min(100, (p / 65) * 100) + "%";
    s1.style.width = p > 65 ? Math.min(100, ((p - 65) / 20) * 100) + "%" : "0%";
    s2.style.width = p > 85 ? Math.min(100, ((p - 85) / 15) * 100) + "%" : "0%";
    var tr = t();
    var stageLabel = active.stage === 0 ? tr.downloadsManager.downloading : (active.stage === 1 ? tr.downloadsManager.verifying : tr.downloadsManager.installing);
    var downloadedMb = ((p / 100) * active.sizeMb).toFixed(1);
    txt.innerHTML =
      '<span class="process-info__speed">' + stageLabel + " ‘ " + active.speed.toFixed(1) + " " + tr.downloadsManager.mbps + "</span>" +
      '<span class="process-info__weight">' + downloadedMb + " / " + active.sizeMb + " MB</span>";
  }

  function renderOverlays() {
    var overlayRoot = document.getElementById("overlayRoot");
    var tr = t();
    var html = "";

    if (state.dlOpen) {
      var hasAny = !!state.dlActive || state.dlQueue.length > 0 || state.dlDone.length > 0;
      html += '<div class="downloads-manager-layout" id="dlBackdrop"><div class="downloads-manager-menu" id="dlDrawer"><div class="downloads-manager-menu__scroll">';
      if (!hasAny) {
        html += '<div class="without-process">' + window.NG_ICONS.doneBig + "<span>" + esc(tr.downloadsManager.nothing) + "</span></div>";
      } else {
        if (state.dlActive) {
          var job = state.dlActive;
          html +=
            '<div class="downloads-manager-menu__block">' +
              '<div class="title"><span>' + esc(tr.downloadsManager.inProgress) + '</span><span class="title__limit">' + (state.isGold ? t().notification.goldSpeed : t().notification.freeSpeed) + "</span></div>" +
              '<div class="items"><div class="item-layout"><div class="item">' +
                '<div class="item__img" style="background-image:url(\'' + esc(job.img) + '\')"></div>' +
                '<div class="item__block"><div class="item__name">' + esc(job.title) + '</div><div class="process-indicator"><div class="process-indicator-stage"><div class="stage-bg" id="dlStage0"></div></div><div class="process-indicator-stage"><div class="stage-bg" id="dlStage1"></div></div><div class="process-indicator-stage"><div class="stage-bg" id="dlStage2"></div></div></div><div class="process-info" id="dlActiveStatus"></div></div>' +
                '<button type="button" class="item__button" data-dl-cancel="' + esc(job.uid) + '">' + window.NG_ICONS.closeX + "</button>" +
              "</div></div></div>" +
              '<button type="button" class="manager-downloading-btn" id="dlSkipBtn">' + esc(tr.buttons.skip) + "</button>" +
            "</div>";
        }
        if (state.dlQueue.length) {
          html +=
            '<div class="downloads-manager-menu__block">' +
              '<div class="title"><span>' + esc(tr.downloadsManager.queue) + '</span><span class="title__limit">' + state.dlQueue.length + "</span></div>" +
              '<div class="items">' +
                state.dlQueue.map(function (q) {
                  return '<div class="item-layout"><div class="item">' +
                    '<div class="item__img" style="background-image:url(\'' + esc(q.img) + '\')"></div>' +
                    '<div class="item__block"><div class="item__name">' + esc(q.title) + '</div><div class="process-info"><span>' + q.sizeMb + " MB</span></div></div>" +
                    '<button type="button" class="item__button" data-dl-cancel="' + esc(q.uid) + '">' + window.NG_ICONS.closeX + "</button>" +
                  "</div></div>";
                }).join("") +
              "</div>" +
              (!state.isGold
                ? '<button type="button" class="manager-downloading-btn" id="dlGoldLimitBtn" style="color:#fed47d;">' + window.NG_ICONS.gold + " <span>" + esc(tr.downloadsManager.removeLimits) + "</span></button>"
                : "") +
            "</div>";
        }
        if (state.dlDone.length) {
          html +=
            '<div class="downloads-manager-menu__block">' +
              '<div class="title"><span>' + esc(tr.downloadsManager.installed) + '</span><span class="title__limit">' + state.dlDone.length + "</span></div>" +
              '<div class="items">' +
                state.dlDone.map(function (d) {
                  return '<div class="item-layout"><div class="item" data-dl-open="' + esc(d.kind) + ":" + esc(d.id) + '">' +
                    '<div class="item__img" style="background-image:url(\'' + esc(d.img) + '\')"></div>' +
                    '<div class="item__block"><div class="item__name">' + esc(d.title) + '</div><div class="process-info"><span>' + esc(d.date) + "</span></div></div>" +
                    '<span class="item__button" style="color:#2ecc71;">' + window.NG_ICONS.check + "</span>" +
                  "</div></div>";
                }).join("") +
              "</div>" +
            "</div>";
        }
      }
      html += "</div></div></div>";
    }

    if (state.discountOpen) {
      var plans = [
    { key: "month",    label: tr.salesModal.monthly,  price: "\u20AC5.99",  old: "\u20AC8.99",  sub: "/ " + tr.salesModal.month },
    { key: "year",     label: tr.salesModal.annually, price: "\u20AC34.99", old: "\u20AC54.99", sub: tr.salesModal.perYear },
    { key: "lifetime", label: tr.salesModal.lifetime, price: "\u20AC57.99", old: "\u20AC89.99", sub: tr.salesModal.forever }
      ];
      html +=
        '<div class="modal-layout" id="discountBackdrop"><div class="discount">' +
          '<img class="discount__background" src="assets/topo.svg" alt="" />' +
          '<button type="button" class="discount__x-mark" id="discountClose">' + window.NG_ICONS.closeX + "</button>" +
          '<div class="discount__icons">' + window.NG_ICONS.gold + "</div>" +
          '<div class="discount-container">' +
            '<h2 class="discount-container__title">' + esc(tr.salesModal.title) + "</h2>" +
            '<p class="discount-container__subtitle">' + esc(tr.salesModal.subtitle) + "</p>" +
            '<div class="discount-container__advantages">' +
              '<div class="discount-container__advantages-item"><span>' + esc(tr.settings.f1) + "</span>" + window.NG_ICONS.gold + "</div>" +
              '<div class="discount-container__advantages-item"><span>' + esc(tr.settings.f2) + "</span>" + window.NG_ICONS.gold + "</div>" +
              '<div class="discount-container__advantages-item"><span>' + esc(tr.settings.f4) + "</span>" + window.NG_ICONS.gold + "</div>" +
              '<div class="discount-container__advantages-item"><span>' + esc(tr.settings.f5) + "</span>" + window.NG_ICONS.gold + "</div>" +
            "</div>" +
            '<div class="discount-container__price">' +
              plans.map(function (pl) {
                var sel = state.goldPlan === pl.key;
                return '<button type="button" class="discount-container__plan' + (sel ? " discount-container__plan--selected" : "") + '" data-plan="' + pl.key + '">' +
                  '<div><div style="font-family:\'Inter SemiBold\';font-size:15px;">' + esc(pl.label) + '</div><div style="font-size:12px;color:rgba(244,247,255,0.5);">' + esc(pl.sub) + "</div></div>" +
                  '<div class="discount-container__values"><span class="discount-container__values-old">' + pl.old + '</span><span class="discount-container__values-discount">' + tr.salesModal.discountBadge + '</span><strong style="font-size:16px;">' + pl.price + "</strong></div>" +
                "</button>";
              }).join("") +
            "</div>" +
            '<button type="button" class="button button--selected button--big" style="width:100%;" id="discountActivateBtn">' + window.NG_ICONS.gold + " <span>" + esc(tr.buttons.subscription) + "</span></button>" +
          "</div>" +
        "</div></div>";
    }

    if (state.dialog) {
      var d = state.dialog;
      html +=
        '<div class="modal-layout" id="dialogBackdrop"><div class="dialog">' +
          '<img class="dialog__background" src="assets/topo-confirm.svg" alt="" />' +
          '<h2 class="dialog__title">' + esc(d.title) + "</h2>" +
          '<p class="dialog__description">' + esc(d.desc) + "</p>" +
          '<div class="dialog__buttons">' +
            '<button type="button" class="button button--white-text" id="dialogCancel">' + esc(tr.buttons.cancel) + "</button>" +
            '<button type="button" class="button button--' + (d.variant || "selected") + '" id="dialogConfirm">' + esc(d.confirmText || tr.buttons.continue) + "</button>" +
          "</div>" +
        "</div></div>";
    }

    if (state.safetyModal) {
      var mod = state.safetyModal.mod;
      var installed = !!state.installedMods[String(mod.id)];
      var sf = window.NG_SAFETY[mod.id] || {
        status: mod.free ? "green" : "yellow",
        label_ro: mod.free ? "Verificat Compatibil" : "Compatibilitate Standard",
        label_en: mod.free ? "Verified Compatible" : "Standard Compatibility",
        checks_ro: ["Fișiere replace/stream standard GTA 5 RP", "Nu injecteazÄ cod în GTA5.exe", "Compatibil FiveM & RAGE MP"],
        checks_en: ["Standard GTA 5 RP replace/stream files", "Does not inject code into GTA5.exe", "FiveM & RAGE MP compatible"]
      };
      var isRo = state.lang === "ro";
      var color = sf.status === "green" ? "#2ecc71" : (sf.status === "red" ? "#e74c3c" : "#f39c12");
      var checks = isRo ? (sf.checks_ro || []) : (sf.checks_en || []);
      html +=
        '<div class="modal-layout" id="safetyBackdrop"><div class="dialog" style="text-align:left;width:460px;">' +
          '<img class="dialog__background" src="assets/topo-confirm.svg" alt="" />' +
          '<div style="position:relative;display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">' +
            '<h2 class="dialog__title" style="margin:0;">' + esc(tr.safety.title) + "</h2>" +
            '<button type="button" class="discount__x-mark" style="position:static;" id="safetyClose">' + window.NG_ICONS.closeX + "</button>" +
          "</div>" +
          '<div style="position:relative;margin-bottom:14px;"><div style="font-family:\'Inter SemiBold\';font-size:16px;">' + esc(locText(mod.title)) + '</div><div style="font-size:13px;color:rgba(244,247,255,0.5);">' + esc(locText(mod.subcatTitle)) + "</div></div>" +
          '<div style="position:relative;padding:12px 14px;border-radius:12px;background:rgba(244,247,255,0.05);border:1px solid ' + color + '55;margin-bottom:14px;display:flex;align-items:center;gap:10px;"><span style="width:10px;height:10px;border-radius:50%;background:' + color + ';flex-shrink:0;"></span><div><div style="font-family:\'Inter SemiBold\';color:' + color + ';font-size:14px;">' + esc(isRo ? sf.label_ro : sf.label_en) + '</div><div style="font-size:12px;color:rgba(244,247,255,0.5);">' + esc(tr.safety.serverCompat) + "</div></div></div>" +
          '<div style="position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;text-align:center;">' +
            '<div style="padding:8px;border-radius:12px;background:rgba(0,152,70,0.14);"><div style="font-size:10px;color:rgba(244,247,255,0.55);">' + esc(tr.safety.allowedFiveM) + '</div><div style="font-family:\'Inter SemiBold\';color:#2ecc71;font-size:13px;margin-top:2px;">' + esc(tr.safety.ok) + "</div></div>" +
            '<div style="padding:8px;border-radius:12px;background:rgba(0,152,70,0.14);"><div style="font-size:10px;color:rgba(244,247,255,0.55);">' + esc(tr.safety.codeInjection) + '</div><div style="font-family:\'Inter SemiBold\';color:#2ecc71;font-size:13px;margin-top:2px;">' + esc(tr.safety.no) + "</div></div>" +
            '<div style="padding:8px;border-radius:12px;background:rgba(0,152,70,0.14);"><div style="font-size:10px;color:rgba(244,247,255,0.55);">' + esc(tr.safety.modifiesExe) + '</div><div style="font-family:\'Inter SemiBold\';color:#2ecc71;font-size:13px;margin-top:2px;">' + esc(tr.safety.no) + "</div></div>" +
          "</div>" +
          '<div style="position:relative;background:rgba(244,247,255,0.03);border-radius:12px;padding:10px 12px;margin-bottom:12px;">' +
            checks.map(function (c) { return '<div style="font-size:13px;color:rgba(244,247,255,0.75);padding:4px 0;">ⶓ ' + esc(c) + "</div>"; }).join("") +
          "</div>" +
          '<div style="position:relative;font-size:12px;color:rgba(244,247,255,0.5);line-height:1.45;margin-bottom:18px;">' + esc(tr.safety.note) + "</div>" +
          '<div class="dialog__buttons" style="margin-top:0;">' +
            '<button type="button" class="button button--white-text" id="safetyCancel">' + esc(tr.buttons.cancel) + "</button>" +
            '<button type="button" class="button button--selected" id="safetyConfirm">' + esc(installed ? tr.buttons.reinstall : tr.buttons.install) + "</button>" +
          "</div>" +
        "</div></div>";
    }

    if (state.soundsModId) {
      var smod = findMod(state.soundsModId);
      if (smod && smod.gunshot_sounds) {
        html +=
          '<div class="modal-layout" id="soundsBackdrop"><div class="ng-modal sounds">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><h2 style="font-size:18px;font-family:\'Inter SemiBold\';">' + esc(tr.sound.title) + '</h2><button type="button" class="discount__x-mark" style="position:static;" id="soundsClose">' + window.NG_ICONS.closeX + "</button></div>" +
            '<div class="sounds__list">' +
              smod.gunshot_sounds.map(function (snd, idx) {
                var sel = idx === state.soundSelectedIdx;
                return '<button type="button" class="sound-button' + (sel ? " sound-button--selected" : "") + '" data-sound-idx="' + idx + '"><span>' + esc(locText(snd.name)) + "</span>" + window.NG_ICONS.volume + "</button>";
              }).join("") +
            "</div>" +
            '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;"><span style="font-size:14px;color:rgba(244,247,255,0.65);">' + esc(tr.sound.volume) + '</span><div class="range-slider"><input type="range" class="range-slider__input" id="soundVolSlider" min="0.1" max="1" step="0.05" value="' + state.soundVolume + '" /><span class="range-slider__value" id="soundVolVal">' + Math.round(state.soundVolume * 100) + "%</span></div></div>" +
            '<button type="button" class="button button--selected" style="width:100%;" id="soundInstallBtn">' + window.NG_ICONS.downloadArrow + " <span>" + esc(tr.sound.action) + "</span></button>" +
          "</div></div>";
      }
    }

    if (state.toast) {
      html +=
        '<div class="notification"><span style="display:flex;transform:scale(0.8);">' + window.NG_ICONS.logo + '</span><div><div class="notification__title">' + esc(state.toast.title) + "</div>" + (state.toast.sub ? '<div class="notification__desc">' + esc(state.toast.sub) + "</div>" : "") + "</div></div>";
    }

    overlayRoot.innerHTML = html;

    if (state.dlOpen) {
      updateDlDrawerProgress();
      document.getElementById("dlBackdrop").addEventListener("click", function (e) {
        if (e.target.id === "dlBackdrop") { closeDownloadsDrawer(); }
      });
      var skipBtn = document.getElementById("dlSkipBtn");
      if (skipBtn) skipBtn.addEventListener("click", skipActiveDownload);
      var goldLimitBtn = document.getElementById("dlGoldLimitBtn");
      if (goldLimitBtn) goldLimitBtn.addEventListener("click", function () { state.discountOpen = true; renderOverlays(); });
      overlayRoot.querySelectorAll("[data-dl-cancel]").forEach(function (b) {
        b.addEventListener("click", function (e) { e.stopPropagation(); cancelQueuedJob(b.getAttribute("data-dl-cancel")); });
      });
      overlayRoot.querySelectorAll("[data-dl-open]").forEach(function (el) {
        el.addEventListener("click", function () {
          var parts = el.getAttribute("data-dl-open").split(":");
          state.dlOpen = false;
          if (parts[0] === "graphics") { state.gfxSelectedId = Number(parts[1]); navigateTo("graphics-detail"); }
          else { state.detailModId = parts[1]; navigateTo("mod-detail"); }
          renderOverlays();
        });
      });
    }

    if (state.discountOpen) {
      document.getElementById("discountClose").addEventListener("click", function () { state.discountOpen = false; renderOverlays(); });
      document.getElementById("discountBackdrop").addEventListener("click", function (e) { if (e.target.id === "discountBackdrop") { state.discountOpen = false; renderOverlays(); } });
      overlayRoot.querySelectorAll("[data-plan]").forEach(function (b) { b.addEventListener("click", function () { state.goldPlan = b.getAttribute("data-plan"); renderOverlays(); }); });
      document.getElementById("discountActivateBtn").addEventListener("click", function () {
        state.isGold = true;
        state.discountOpen = false;
        saveState();
        showToast(tr.notification.keyActivated, t().notification.goldActive + " (" + state.goldPlan + ")");
        renderMainContent();
        renderOverlays();
      });
    }

    if (state.dialog) {
      document.getElementById("dialogCancel").addEventListener("click", function () { state.dialog = null; renderOverlays(); });
      document.getElementById("dialogBackdrop").addEventListener("click", function (e) { if (e.target.id === "dialogBackdrop") { state.dialog = null; renderOverlays(); } });
      document.getElementById("dialogConfirm").addEventListener("click", function () {
        var cb = state.dialog.onConfirm;
        state.dialog = null;
        renderOverlays();
        if (cb) cb();
      });
    }

    if (state.safetyModal) {
      var closeSafety = function () { state.safetyModal = null; renderOverlays(); };
      document.getElementById("safetyClose").addEventListener("click", closeSafety);
      document.getElementById("safetyCancel").addEventListener("click", closeSafety);
      document.getElementById("safetyBackdrop").addEventListener("click", function (e) { if (e.target.id === "safetyBackdrop") closeSafety(); });
      document.getElementById("safetyConfirm").addEventListener("click", function () {
        var cb = state.safetyModal.onConfirm;
        state.safetyModal = null;
        renderOverlays();
        if (cb) cb();
      });
    }

    if (state.soundsModId) {
      var smod2 = findMod(state.soundsModId);
      var closeSounds = function () {
        if (currentAudioEl) { try { currentAudioEl.pause(); } catch (e) {} }
        state.soundsModId = null;
        renderOverlays();
      };
      document.getElementById("soundsClose").addEventListener("click", closeSounds);
      document.getElementById("soundsBackdrop").addEventListener("click", function (e) { if (e.target.id === "soundsBackdrop") closeSounds(); });
      overlayRoot.querySelectorAll("[data-sound-idx]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var idx = parseInt(btn.getAttribute("data-sound-idx"), 10);
          state.soundSelectedIdx = idx;
          var snd = smod2 && smod2.gunshot_sounds[idx];
          if (snd) playRealOrSynthSound(snd.url, state.soundVolume);
          renderOverlays();
        });
      });
      var volSlider = document.getElementById("soundVolSlider");
      if (volSlider) {
        updateRangeFill(volSlider);
        volSlider.addEventListener("input", function () {
          state.soundVolume = parseFloat(volSlider.value);
          updateRangeFill(volSlider);
          if (currentAudioEl) currentAudioEl.volume = state.soundVolume;
          var vEl = document.getElementById("soundVolVal");
          if (vEl) vEl.textContent = Math.round(state.soundVolume * 100) + "%";
          saveState();
        });
      }
      var instSnd = document.getElementById("soundInstallBtn");
      if (instSnd && smod2) instSnd.addEventListener("click", function () {
        if (currentAudioEl) { try { currentAudioEl.pause(); } catch (e) {} }
        state.soundsModId = null;
        requestInstallMod(smod2);
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Main Render Pipeline                                               */
  /* ------------------------------------------------------------------ */
  function renderMainContent() {
    var root = document.getElementById("routerLayout");
    if (!root) return;
    if (state.route === "graphics") renderGraphicsView(root);
    else if (state.route === "graphics-detail") renderGraphicsDetailView(root);
    else if (state.route === "graphics-install") renderGraphicsInstallView(root);
    else if (state.route === "custom-preset") renderCustomPresetView(root);
    else if (state.route === "custom-preset-install") renderCustomPresetInstallView(root);
    else if (state.route === "optimization") renderOptimizationView(root);
    else if (state.route === "mods") renderModsView(root);
    else if (state.route === "mod-detail") renderModDetailView(root);
    else if (state.route === "mods-old") renderModsOldView(root);
    else if (state.route === "settings") renderSettingsView(root);
    lastRenderedRoute = state.route;
  }

  function renderAll(animateBar) {
    applyScale();
    if (!sidebarMounted) initSidebar();
    else updateSidebar(animateBar !== false);
    renderMainContent();
    renderOverlays();
    syncSnowEffect();
  }

  document.addEventListener("click", function () {
    if (state.sortDropOpen) { state.sortDropOpen = false; renderMainContent(); }
    closeSubcatDropdown();
  });

  window.addEventListener("resize", function () {
    positionFloatingBar(false);
  });

  window.addEventListener("DOMContentLoaded", function () {
    var routerEl = document.getElementById("routerLayout");
    var topBg = document.getElementById("topScrollBg");
    if (routerEl && topBg) {
      var scrollTick = false;
      routerEl.addEventListener("scroll", function () {
        topBg.classList.toggle("scrolled", routerEl.scrollTop > 14);
        // Infinite scroll pagination in Mods library (instant append, pre-loaded ahead)
        if (state.route === "mods" && !scrollTick && (routerEl.scrollTop + routerEl.clientHeight >= routerEl.scrollHeight - 1200)) {
          scrollTick = true;
          appendMoreMods();
          setTimeout(function () { scrollTick = false; }, 60);
        }
      });
    }
    bindUpdaterBridge();
    renderAll(false);
    setTimeout(function () {
      (window.SM_GRAPHICS_MODS || []).forEach(function (g) {
        if (g.gallery && g.gallery[0]) prefetchUrl(g.gallery[0]);
      });
      prefetchMods(getAllMods().slice(0, 240));
    }, 30);
  });
})();
