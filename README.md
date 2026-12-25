# Colibri Vidéo

Internal app: a domain and a title become a vertical explainer video of 1 to 2.5 minutes, in French or English.
Create, check the script, download. Nothing is made before a person has checked the script.

- `app`, `components`, `lib`: the website (Next.js)
- `public/engine`: draws every scene; the preview in the app and the final video use the same code
- `worker`: voice, music and video, run on Runpod
- `lib/ai/prompts.ts`: the writing rules
- `tests`: `npm test`

## Setup

Never put a key in GitHub or in a chat. AI keys are typed in the app itself (step 5); the others go only into the two settings pages named below.

**1. GitHub.** The code is in a public repository. The voices are recordings of real people, so they are **not** in it: they stay in the folder `voices-private` (`ref`: the recordings and their text, `sample`: what people hear when choosing), which Git ignores, in the app's private storage, and, copied by the app every day, in the database. The list of voices is the `voices` table. Never add them, a key, or a finished video to GitHub.

**2. Runpod, the voice and the video.** In Settings > Connections, connect GitHub. Then Serverless > New Endpoint > Import Git Repository, choose the repository.
Dockerfile path: `worker/Dockerfile` (build context, if asked: `/`). Endpoint type: Queue. Graphics card: 16 GB (the cheapest; the voice model needs about 5 GB). If you choose another one, set `RUNPOD_PRICE_PER_HOUR`. Active workers: 0. Max workers: 1 or 2. Execution timeout: 1800 seconds.
The image holds no voice: each job gets a temporary link to the one it needs. Runpod stops a build after 30 minutes; if that happens, build the image elsewhere and give Runpod the image. A later change to the worker needs a new release in GitHub.
Note the endpoint id. Then in Settings > API Keys, create a key limited to this endpoint.

**3. Vercel, the website.** Import the same repository. The functions run in Frankfurt (`vercel.json`), so choose Frankfurt for the storage too. In Storage, connect a Neon database and a Blob store with **private** access. Then fill in Settings > Environment Variables:

| Name | Value |
| --- | --- |
| `APP_URL` | the address of the app, for example `https://videos.example.org` |
| `BETTER_AUTH_SECRET` | a long random text. It also protects the stored AI keys: if it changes, everyone types their keys again |
| `CRON_SECRET` | another long random text |
| `SETUP_CODE` | a code of at least 12 characters, used once |
| `RUNPOD_API_KEY`, `RUNPOD_ENDPOINT_ID` | from step 2 |
| `RUNPOD_PRICE_PER_HOUR` | price of the chosen card, 0.58 (16 GB) when nothing is given |

Neon and Blob add their own values. Deploy again after changing a value. The tables are created during deployment.
Then send the voices to the private storage, from the computer that has them: in an empty folder, `vercel link`, then `vercel env run -e production -- node <path of this folder>/scripts/voices.mjs`.

**4. First login.** Open `/setup`, type the setup code, create the administrator. Then invite the others in Administration, People: the app gives a link to send, no email leaves the app.

**5. AI keys.** Each person opens Settings in the app and adds their own key: Gemini, DeepSeek, Mistral, Claude or OpenAI. An administrator can also add shared keys in Administration, Settings, and chooses who may use them when inviting a person or later in Members. Keys are stored encrypted and never shown again. Each person can also choose the model that writes their scripts; the list is in `lib/services.ts` and the prices in `lib/ai/types.ts`, change both together. Gemini and Mistral also need a web search key: Tavily (1,000 free searches a month) or DeepSeek.

**6. Spending limits.** With the team's keys, the app stops at $10 a month for each AI service and $5 for Runpod (Administration, Settings). Personal keys are outside these limits. The figures are the app's own count, so also set limits on each service's site, and turn off automatic top-up on Runpod.

**7. Claude subscription (optional).** In the app, Settings shows the steps to connect Claude, without any key. Scripts written there arrive as drafts to check.

## Good to know

- Finished videos are deleted after 14 days; the administrator can change this in Administration, Settings. Scripts, photos, sources and texts stay until the video is removed from the list.
- After a change in `lib/compile.ts`, `lib/speech.ts` or `lib/script.ts`, run `npm run worker:bundle`; a test checks it.

## On a computer

`npm install`, copy `.env.example` to `.env.local` and fill it in, then in separate windows `npm run db`, `npm run dev`, and `python worker/dev.py` (a stand-in for Runpod, without the real voice).
