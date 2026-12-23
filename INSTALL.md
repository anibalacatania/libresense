# Installing LibreSense at your institution

This guide sets up your own copy of LibreSense for a laboratory, a course or a company. With your own copy, the
data stay in an account you control. *(Castellano: [INSTALACION.md](INSTALACION.md).)*

- **Time:** about an hour the first time.
- **Cost:** none. It uses the free plans of GitHub and Firebase.
- **Skills:** no programming and nothing to install on your computer. Everything is done in the browser.

> To just try LibreSense, there is nothing to install: use the demo at
> [anibalacatania.github.io/libresense/demo](https://anibalacatania.github.io/libresense/demo/).

The Firebase console and the app follow your browser's language. This guide uses the English names; the
Spanish guide uses the Spanish ones. The app's own menus are given in English (switch the language in the app if needed).

## How it is built

LibreSense has three parts, and this guide sets up the first two:

1. **The app** (the screens) is a static website published for free on **GitHub Pages**. You get your own
   address, such as `https://YOUR-USER.github.io/libresense/`.
2. **The data** (studies and answers) are stored in **Firebase**, a Google service, inside a project of yours. The
   security rules there control who can see what.
3. **The R (Shiny) apps** for advanced analyses are optional. See [step 8](#8-optional-the-r-shiny-apps).

## Before you start: which accounts to use

- **Google account:** if possible, use an institutional one (for example, the lab's) rather than a personal one,
  so the project does not depend on a single person. Later, add a second person as owner (step 9).
- **GitHub account:** personal or, better, a free GitHub **organization** for the lab. The account name becomes
  part of the app's address.

## 1. Copy the repository to your GitHub account (fork)

1. Sign in to GitHub and open [github.com/anibalacatania/libresense](https://github.com/anibalacatania/libresense).
2. Click **Fork** (top right), then **Create fork**. To use an organization, choose it as *Owner*. Keep the name
   `libresense`.

You now have a full copy at `github.com/YOUR-USER/libresense`.

## 2. Create the Firebase project

1. Open [console.firebase.google.com](https://console.firebase.google.com/) with the chosen Google account.
2. Click **Create a project** and give it a name, for example `libresense-mylab`. Google Analytics is not needed:
   you can turn it off.
3. The project starts on the free **Spark** plan. You do not need to upgrade it or add a credit card.

### 2a. Turn on Google sign-in

Administrators sign in with their Google account. Panelists need no account.

1. In the left menu: **Build → Authentication → Get started**.
2. Under **Sign-in method**, choose **Google**, enable it, pick the support email and click **Save**.
3. Under **Settings → Authorized domains**, click **Add domain** and enter `YOUR-USER.github.io`, without
   `https://` and without `/libresense`. Without this, the "Sign in with Google" button fails.

### 2b. Create the database

1. **Build → Firestore Database → Create database**.
2. **Location:** choose one near you, for example `southamerica-east1` (São Paulo) for South America. **It cannot
   be changed later.**
3. Choose **production mode** (everything locked until you publish the rules in step 3) and click **Create**.

LibreSense does not use Cloud Storage: images for Sorting are also stored in Firestore. There is nothing else to
turn on.

### 2c. Register the web app and copy its configuration

1. Click the gear icon (top left) and open **Project settings**.
2. Under **Your apps**, click the **`</>`** (Web) icon. Enter a nickname (for example `libresense`), do **not**
   tick Firebase Hosting, and click **Register app**.
3. A code block appears with `const firebaseConfig = { apiKey: "...", authDomain: "...", ... }`. Keep that tab
   open: you need these six values in step 4.

This configuration is not secret: every Firebase web app shows it in its code. Security comes from the rules in
the next step.

## 3. Publish the security rules

The rules decide who can read and write what: panelists can only send answers to active studies, and each
administrator sees only their own studies.

1. Open [`firestore.rules`](firestore.rules) in your copy on GitHub and click the **copy** icon (*Copy raw file*).
2. In Firebase: **Firestore Database → Rules** tab. Delete everything there, paste, and click **Publish**.

The file also contains rules for another app that shares the original project (the `paneles` collection). They
do no harm in your project, so leave them in.

> **Do step 6 as soon as the app is published.** The first person who opens the administration can register as
> full administrator. Make sure it is you before you share the address with anyone.

## 4. Connect the app to your project: `config.json`

1. In your copy on GitHub, open **`config.json`** and click the pencil icon (**Edit this file**).
2. Replace the six `"firebase"` values with those of your project (step 2c). Keep the quotes and commas:

```json
{
  "firebase": {
    "apiKey": "AIza...",
    "authDomain": "libresense-mylab.firebaseapp.com",
    "projectId": "libresense-mylab",
    "storageBucket": "libresense-mylab.firebasestorage.app",
    "messagingSenderId": "1234567890",
    "appId": "1:1234567890:web:abcdef123456"
  },
  "shiny": "https://acatania.shinyapps.io/libresense/?t=perfilflash",
  "shinyNapping": "https://acatania.shinyapps.io/libresense/?t=napping",
  "shinyCata": "https://acatania.shinyapps.io/libresense/?t=cata",
  "shinySorting": "https://acatania.shinyapps.io/libresense/?t=sorting",
  "shinyRata": "https://acatania.shinyapps.io/libresense/?t=rata",
  "shinyTemporal": "https://acatania.shinyapps.io/libresense/?t=temporal"
}
```

3. Leave the `shiny...` addresses as they are for now (see step 8).
4. Click **Commit changes**.

## 5. Publish the app on GitHub Pages

1. In your copy on GitHub: **Settings → Pages**.
2. Under **Build and deployment**, choose **Source: Deploy from a branch**, branch **`main`**, folder
   **`/ (root)`**, and click **Save**.
3. Wait a minute or two. The address appears at the top of the same page:
   `https://YOUR-USER.github.io/libresense/`.

The app is already built in the repository (`index.html` and the `js/` folder), so there is nothing to compile.

## 6. Register as the first administrator

1. Open `https://YOUR-USER.github.io/libresense/#admin`.
2. Click **Sign in with Google**. If the browser blocks the pop-up, allow it for that site.
3. A **First sign-in** screen appears. Click **Register me as administrator**. You become the **full
   administrator**.
4. To add other people, open the **Administrators** tab and add their Google email. Choose the role:
   *administrator*, who sees only their own studies, or *full administrator*, who sees everything and manages the
   list.

## 7. Check that everything works

1. In the administration, create a short study. For example, a QDA with 2 products, 2 attributes and 2
   panelists. Activate it.
2. On a phone, open `https://YOUR-USER.github.io/libresense/` (or scan the QR code the app shows), choose the
   study and a panelist number, and answer.
3. Back in the administration, the answer should appear under **Progress**, and the results under **Live
   analysis**.

If that works, the installation is complete. The user manual is in [`manual/`](manual/) and linked from the app
(**Manual (PDF, Spanish)**; the manual is in Spanish only for now).

## 8. (Optional) The R (Shiny) apps

For some techniques (flash profile, napping, CATA, sorting, RATA, TDS and TCATA), the app offers a **full analysis in R**
button. That button opens a Shiny app hosted on shinyapps.io, which only accepts connections from the sites on its
list. There are two ways to use it:

- **Use the author's apps:** email anibalacatania@gmail.com with your site's address
  (`https://YOUR-USER.github.io`) so it can be added. Nothing changes in `config.json`.
- **Publish your own copy:** you need R, RStudio and a free [shinyapps.io](https://www.shinyapps.io/) account. All
  techniques with an R analysis are in a single app (`shiny/app.R`).
  1. In the `shiny/` folder, create a file **`origenes.txt`** with your site's address on one line:
     `https://YOUR-USER.github.io` (without `/libresense`).
  2. Deploy it from RStudio as described in [`shiny/LEEME.md`](shiny/LEEME.md), with your account:
     `rsconnect::deployApp("path/to/shiny", appPrimaryDoc = "app.R", appName = "libresense", account = "YOUR-ACCOUNT")`.
  3. In `config.json`, replace the `shiny...` addresses with those of your app. For example,
     `"shinyCata": "https://YOUR-ACCOUNT.shinyapps.io/libresense/?t=cata"`. The other values of `t` are
     `perfilflash`, `napping`, `sorting`, `rata` and `temporal` (TDS and TCATA, key `shinyTemporal`).

While the Shiny app is open, it receives a temporary permission from the administrator's session. It uses that
permission to read the study directly from your Firebase project. No data are stored on shinyapps.io.

## 9. Recommendations for an institution

- **More than one person with access:** in Firebase, add at least a second owner (**Project settings → Users and
  permissions**). On GitHub, if you use an organization, add another *owner*.
- **Backups:** in the administration, the **Usage → GitHub backup** tab connects a private repository of yours.
  The **Save to GitHub** option in each study's ⋮ menu copies there the design, answers and images. Also download
  the **Results** CSV when each study is closed.
- **Free-plan limits:** each day, Firestore allows 50,000 reads and 20,000 writes, with 1 GB stored in total. A
  panel of 12 people evaluating 6 samples writes fewer than 100 documents, so this is ample for a laboratory. If
  the limit were ever reached, writes stop until the next day: the Spark plan never charges. The **Usage** tab in
  the administration shows consumption.
- **Google tag:** `src/plantilla.html` (and therefore `index.html`) carries a `google-site-verification` tag of the
  original site. It has no effect on your copy: keep it or delete it.

## Updating to a new version

When the original repository has improvements, your GitHub copy shows *This branch is N commits behind*. Click
**Sync fork → Update branch**. Pages republishes on its own within a minute or two.

Your `config.json` is kept. If GitHub reports a conflict (only if the original changed that same file), keep your
version of `config.json`. If `firestore.rules` ever changes, the release notes will say so, and the rules must be
published again as in step 3.

## Troubleshooting

| Symptom | What to check |
|---|---|
| The page stays on "Cargando…" (loading), says it could not connect, or shows "There are no active studies" although one is active | `config.json`: the values must be those of your project, with no missing quotes or commas. |
| "Sign in with Google" fails with `auth/unauthorized-domain` | Step 2a: `YOUR-USER.github.io` is missing from **Authorized domains**. |
| Nothing happens when clicking "Sign in with Google" | The browser blocked the pop-up: allow it for the site. |
| Permission error (*Missing or insufficient permissions*) | The rules were not published, or were pasted incomplete (step 3). |
| After signing in, it says you are not an administrator | There is already a first administrator; ask them to add you under **Administrators**. If that was a mistake and nobody knows who it is: in Firestore, delete the `meta/setup` document and the `admins` collection, then repeat step 6. |
| The GitHub Pages address returns 404 | Wait a few minutes after step 5 and check that the folder is `/ (root)` of branch `main`. |
| The R analysis button opens the app but the study does not load | Step 8: your site is not on the Shiny app's list. |

## Other ways to host it

GitHub Pages is the simplest option, but any web server that serves static files works: the institution's server,
Firebase Hosting, Netlify, and so on. Upload `index.html`, `config.json` and the `js/` folder. The `manual/`,
`web/` and `demo/` folders are optional. Then add that domain under **Authorized domains** (step 2a) and, if you
host your own R apps, to `origenes.txt` (step 8).

To modify the code and rebuild the app you need Node.js; see *Building* in the [README](README.md#building).

## Contact

If you install LibreSense at a new institution, or run into a problem, I would like to hear about it:
anibalacatania@gmail.com. Knowing where it is used helps to keep improving it.
