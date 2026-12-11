/***************************
* LANGUAGE TOGGLE BEHAVIOR *
***************************/

let translations = {};

const languageToggle = document.getElementById("language-toggle");

languageToggle.disabled = true;

async function loadTranslations() {
  const response = await fetch("./assets/translations.json");

  if (!response.ok) {
    throw new Error("Failed to load translations.");
  }

  translations = await response.json();

  if (document.documentElement.lang === "fr") {
    setLanguage("fr");
  } else {
    setLanguage("en");
  }

  languageToggle.disabled = false;

  const modalName = window.location.hash.slice(1);

  if (modalName === "privacy" || modalName === "support") {
    await openMarkdownModal(modalName);
  }
}

function setLanguage(language) {
  const text = translations[language];

  if (!text) {
    return;
  }

  document.documentElement.lang = language;
  document.title = text.title;
  document.querySelector('meta[name="description"]').content = text.description;

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const translation = text[element.dataset.i18n];

    if (translation !== undefined) {
      element.innerHTML = DOMPurify.sanitize(translation, {
        ADD_ATTR: ["target"]
      });
    }
  });

  if (language === "fr") {
    languageToggle.checked = true;
    languageToggle.setAttribute("aria-label", "Changer de langue");
    themeToggle.setAttribute("aria-label", "Changer de thème");
  } else {
    languageToggle.checked = false;
    languageToggle.setAttribute("aria-label", "Switch language");
    themeToggle.setAttribute("aria-label", "Switch theme");
  }

  updateImages();
  updateAppStoreRating();
}

languageToggle.addEventListener("change", () => {
  if (languageToggle.checked) {
    setLanguage("fr");
  } else {
    setLanguage("en");
  }
});

loadTranslations().catch(console.error);


/*************************
* IMAGES TOGGLE BEHAVIOR *
*************************/

const themeToggle = document.getElementById("theme-toggle");

function updateImages() {
  const iphoneBezel = document.getElementById("iphone-bezel");
  const iphoneScreenshot = document.getElementById("iphone-screenshot");
  const appStoreLogo = document.getElementById("app-store-logo");
  const language = document.documentElement.lang;

  let theme = "light";
  let bezelColor = "black";

  if (themeToggle.checked) {
    theme = "dark";
    bezelColor = "silver";
  }

  iphoneBezel.src = "./assets/images/bezel-iphone_18_pro-" + bezelColor + ".webp";
  iphoneScreenshot.src = "./assets/images/screenshot-" + language + "-" + theme + ".webp";
  appStoreLogo.src = "./assets/images/logo-app_store-" + language + "-" + theme + ".svg";

  if (language === "fr") {
    iphoneScreenshot.alt = "Aperçu de l’application DBVAC";
    appStoreLogo.alt = "Télécharger dans l’App Store";
  } else {
    iphoneScreenshot.alt = "DBVAC app preview";
    appStoreLogo.alt = "Download on the App Store";
  }
}

themeToggle.addEventListener("change", updateImages);

updateImages();


/****************************
* APP STORE RATING BEHAVIOR *
****************************/

let appStoreRating = null;

async function loadAppStoreRating() {
  try {
    const response = await fetch("./assets/ratings.json", {
      cache: "no-cache"
    });

    if (!response.ok) {
      throw new Error("Failed to load App Store ratings.");
    }

    const rating = await response.json();

    if (!rating || rating.trackId !== 6834506050
      || !Number.isInteger(rating.userRatingCount) || rating.userRatingCount < 0
      || !Number.isFinite(rating.averageUserRating)
      || rating.averageUserRating < 0 || rating.averageUserRating > 5
      || (rating.userRatingCount > 0 && rating.averageUserRating < 1)) {
      throw new Error("Invalid App Store rating data.");
    }

    appStoreRating = rating;
    updateAppStoreRating();
  } catch (error) {
    console.error(error);
  }
}

function updateAppStoreRating() {
  const language = document.documentElement.lang;
  const text = translations[language];

  if (!text) {
    return;
  }

  const label = document.getElementById("app-store-rating-label");

  let starsRating = 0;

  label.textContent = text.ratingsEmpty;

  if (appStoreRating && appStoreRating.userRatingCount > 0) {
    const average = appStoreRating.averageUserRating;

    starsRating = Math.round(average * 2) / 2;

    label.textContent = average.toLocaleString(language, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1
    }) + "/5";
  }

  document.querySelectorAll("#app-store-rating i").forEach((star, index) => {
    star.className = "bi bi-star";

    if (starsRating >= index + 1) {
      star.className = "bi bi-star-fill";
    } else if (starsRating >= index + 0.5) {
      star.className = "bi bi-star-half";
    }
  });
}

loadAppStoreRating();


/**********************
* OPEN MODAL BEHAVIOR *
**********************/

async function openModalFromHash() {
  const match = window.location.hash.match(/^#(privacy|support)(?:-(fr|en))?$/);

  if (!match) {
    return;
  }

  const name = match[1];
  const language = match[2];

  if (language) {
    setLanguage(language);
  }

  const currentModal = document.querySelector("dialog[open]");

  if (currentModal && currentModal.id !== name + "-modal") {
    currentModal.close();
  }

  await openMarkdownModal(name);
}

async function openMarkdownModal(name) {
  const modal = document.getElementById(name + "-modal");
  const content = document.getElementById(name + "-content");
  const language = document.documentElement.lang;
  const errorMessage = "Failed to load " + name + " content.";

  content.textContent = "Loading...";

  if (!modal.open) {
    modal.showModal();
  }

  document.getElementById(name + "-title").focus({
    preventScroll: true
  });

  try {
    const response = await fetch("./docs/" + name + "-" + language + ".md");

    if (!response.ok) {
      throw new Error(errorMessage);
    }

    const markdown = await response.text();

    if (language !== document.documentElement.lang) {
      return;
    }

    content.innerHTML = DOMPurify.sanitize(marked.parse(markdown));

    content.querySelectorAll("a[href]").forEach(link => {
      if (link.protocol === "https:" || link.protocol === "http:") {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
    });
  } catch (error) {
    if (language === document.documentElement.lang) {
      content.textContent = errorMessage;
    }

    console.error(error);
  }
}

window.addEventListener("hashchange", () => {
  if (languageToggle.disabled) {
    return;
  }

  openModalFromHash().catch(console.error);
});


/**************************
* YEAR COPYRIGHT BEHAVIOR *
**************************/

const year = document.getElementById("year");
year.textContent = new Date().getFullYear();
