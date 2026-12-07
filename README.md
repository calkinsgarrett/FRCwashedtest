# The FRC Alumni Washed Test

A responsive 25-question quiz with a shared leaderboard. Opening or reloading the page starts a new shuffled attempt. Answers and unposted results live only on the current page. The theme preference is saved in the browser. Players get their score immediately and can post it under a display name, copy it, or download a PNG.

## Deploy from GitHub to Cloudflare Workers

1. Put these files in your GitHub repository. Keep `wrangler.jsonc` at the project root.
2. Create a Cloudflare D1 database with `npx wrangler d1 create frc-washed-leaderboard`. Copy the returned database ID over the all-zero placeholder in `wrangler.jsonc`.
3. From the project root, create the table with `npx wrangler d1 migrations apply LEADERBOARD --remote`.
4. In **Workers & Pages**, connect the GitHub repository to your Worker. Set the deploy command to `npx wrangler deploy` and leave the build command blank. Match the Worker name to `name` in `wrangler.jsonc`. Future pushes can deploy automatically.
5. Attach your quiz hostname in the Worker's **Settings → Domains & Routes**. A dedicated subdomain lets the Worker serve the quiz without taking over your existing website.

## Run locally

From the project root:

```sh
npx wrangler d1 migrations apply LEADERBOARD --local
npx wrangler dev
```

Open the local URL printed by Wrangler. The local leaderboard uses a separate database. A static host can serve the quiz, but leaderboard reads and submissions require the Worker and D1.

## Scoring and ranking

A correct answer or E earns zero washed points. Each incorrect A–D answer adds 0.4. The top 100 entries are sorted by lowest washed score, then most correct answers, then earliest successful submission. The Worker calculates each entry from the submitted answers and accepts one entry per attempt. The leaderboard is for casual play. The quiz answers are available to the browser.

D1 stores only submitted display names, attempt identifiers, and score counts. Restarting the quiz begins a new attempt. A score that has already been posted stays on the leaderboard.
