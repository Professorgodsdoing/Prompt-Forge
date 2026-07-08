# PromptForge

A drafting-table tool for turning any task into a structured, professional AI prompt. Pure HTML/CSS/JS — no API keys, no backend, no cost to run or host.

## What it does

Fill in a task, pick a domain, tone, target AI, output format, and any constraints. PromptForge assembles a complete prompt (role, context, requirements, output format) that you paste into Claude, ChatGPT, Gemini, or any other AI.

**Built for three levels of prompt-engineering knowledge**, switchable at the top of the page:

- **Beginner** — every field has a plain-language hint underneath it explaining what it does and why it matters. Only the essentials are shown.
- **Intermediate** — hints disappear, and three more fields unlock: success criteria, a "things to avoid" list, and a step-by-step reasoning toggle.
- **Professional** — unlocks XML-tag structuring (Claude reads tag-structured prompts especially well) and a few-shot examples builder, for people who want full control.

The chosen level is remembered on the device between visits.

**Constraints and the avoid-list are unlimited.** Click a suggestion chip to add it instantly, or type your own and hit Enter — there's no cap on how many you stack on. Same for few-shot examples: add as many input/output pairs as the task needs.

The drafted prompt is directly editable before you copy it, and you can copy, download as a `.txt` file, or save it to an in-app history — whichever fits how you work.

Everything — including saved prompt history and your chosen level — lives in the browser's local storage on the device. Nothing is sent anywhere.

## Files

```
prompt-forge/
├── index.html      # structure
├── style.css       # visual design
├── script.js       # prompt-generation logic + history
├── manifest.json   # PWA config (Android "Add to Home Screen")
├── sw.js           # offline caching
├── icon-192.png
├── icon-512.png
└── README.md
```

## Running it in VS Code

1. Open the `prompt-forge` folder in VS Code.
2. Install the **Live Server** extension (by Ritwick Dey) if you don't have it — Extensions panel, search "Live Server".
3. Right-click `index.html` → **Open with Live Server**.
4. It opens in your browser at something like `http://127.0.0.1:5500`. That's it — no build step, no `npm install`.

If you'd rather not install an extension, you can also run:

```
npx serve .
```

from the folder in a terminal (needs Node.js installed), then open the URL it prints.

## Publishing it for free (so Android users can open it as a link)

The easiest option is **GitHub Pages** — free, no server to maintain:

1. Create a new GitHub repo and push this folder to it:
   ```
   git init
   git add .
   git commit -m "PromptForge v1"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/promptforge.git
   git push -u origin main
   ```
2. On GitHub: go to the repo → **Settings** → **Pages** → under "Build and deployment", set Source to **Deploy from a branch**, branch `main`, folder `/ (root)`. Save.
3. GitHub gives you a live URL after a minute or two, usually:
   `https://YOUR_USERNAME.github.io/promptforge/`
4. Share that link. Any Android user opens it in Chrome — no app install, no Play Store review, works immediately.

**Alternative (also free, often faster to set up):** drag the `prompt-forge` folder into [Netlify Drop](https://app.netlify.com/drop) — it gives you a live URL instantly, no git required.

## Getting it onto an Android home screen (feels like a real app)

Once it's published:

1. Open the link in Chrome on Android.
2. Tap the **⋮** menu → **Add to Home screen** → **Install**.
3. It installs with its own icon and opens full-screen, no browser bar. Works offline after the first load, because of the caching in `sw.js`.

No Play Store submission, no developer account, no cost.

## Customizing

- **Add a domain or role**: edit `DOMAIN_ROLES` in `script.js`.
- **Add a tone, format, or length option**: edit `TONE_LINES`, `FORMAT_LINES`, or `LENGTH_LINES` in `script.js`, then add the matching `<option>` in `index.html`.
- **Add a default constraint or avoid-list suggestion chip**: edit `CONSTRAINT_SUGGESTIONS` or `AVOID_SUGGESTIONS` in `script.js` — users can still type unlimited custom ones regardless.
- **Change what's gated behind which level**: any field in `index.html` with `data-min-level="intermediate"` or `data-min-level="professional"` is hidden until the user switches to that level or higher. Add the attribute to gate a new field, or remove it to make something always visible.
- **Rebrand**: colors are CSS variables at the top of `style.css` (`--blueprint`, `--brass`, etc.), so a full re-theme is a handful of line edits.
