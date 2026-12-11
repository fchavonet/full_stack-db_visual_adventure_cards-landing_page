import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const appStoreId = 6834506050;

const countries = `
ae af ag ai al am ao ar at au az ba bb be bf bg bh bj bm bn
bo br bs bt bw by bz ca cd cg ch ci cl cm cn co cr cv cy cz
de dk dm do dz ec ee eg es fi fj fm fr ga gb gd ge gh gm gr
gt gw gy hk hn hr hu id ie il in iq is it jm jo jp ke kg kh
kn kr kw ky kz la lb lc lk lr lt lu lv ly ma md me mg mk ml
mm mn mo mr ms mt mu mv mw mx my mz na ne ng ni nl no np nr
nz om pa pe pg ph pk pl pt pw py qa ro rs ru rw sa sb sc se
sg si sk sl sn sr st sv sz tc td th tj tm tn to tr tt tw tz
ua ug us uy uz vc ve vg vn vu xk ye za zm zw
`.trim().split(/\s+/);


/******************************
* APP STORE REQUEST BEHAVIOR *
******************************/

async function fetchApp(country) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await delay(4000);

    try {
      const response = await fetch(
        "https://itunes.apple.com/lookup?id=" + appStoreId + "&country=" + country,
        { signal: AbortSignal.timeout(20000) }
      );

      if (!response.ok) {
        throw new Error("Apple returned HTTP " + response.status);
      }

      const data = await response.json();

      if (!Array.isArray(data.results)) {
        throw new Error("Invalid App Store response.");
      }

      if (data.resultCount === 0 && data.results.length === 0) {
        return null;
      }

      const app = data.results.find(result => result.trackId === appStoreId);

      if (!app || new URL(app.trackViewUrl).pathname.split("/")[1] !== country) {
        throw new Error("The response does not match the requested storefront.");
      }

      return app;
    } catch (error) {
      if (attempt === 3) {
        throw new Error("Failed to collect ratings for " + country, {
          cause: error
        });
      }

      console.warn("Retrying " + country + ": " + error.message);

      await delay(10000 * attempt);
    }
  }
}


/*******************************
* WORLDWIDE RATINGS COLLECTION *
*******************************/

let totalCount = 0;
let weightedSum = 0;
let availableCountries = 0;

for (const country of countries) {
  const app = await fetchApp(country);

  if (!app) {
    console.log(country + ": app unavailable");
    continue;
  }

  const count = app.userRatingCount;
  const average = app.averageUserRating;

  if (!Number.isInteger(count) || count < 0
    || (count > 0 && (!Number.isFinite(average) || average < 1 || average > 5))) {
    throw new Error("Invalid rating data for " + country);
  }

  availableCountries++;
  totalCount += count;

  if (count > 0) {
    weightedSum += average * count;
  }

  console.log(country + ": " + count + " ratings");
}

if (availableCountries === 0) {
  throw new Error("DBVAC was not found in any storefront.");
}


/***************************
* RATINGS FILE GENERATION *
***************************/

let average = 0;

if (totalCount > 0) {
  average = weightedSum / totalCount;
}

const ratings = {
  trackId: appStoreId,
  averageUserRating: average,
  userRatingCount: totalCount,
  updatedAt: new Date().toISOString(),
  countriesChecked: countries.length,
  countriesAvailable: availableCountries
};

await mkdir("./assets", { recursive: true });

await writeFile(
  "./assets/ratings.json",
  JSON.stringify(ratings, null, 4) + "\n"
);

console.log("Worldwide ratings updated successfully.");
