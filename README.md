# Likha Hai? ("Is it written?")

**Before your parents sign, say what the seller promised. Likha Hai? finds the line that says otherwise and reads it to them in their language.**

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), Save More Money track.

**Try it: [likha-hai-delta.vercel.app](https://likha-hai-delta.vercel.app)**

**Watch it: [89-second demo video](https://likha-hai-delta.vercel.app/demo.mp4)** (sound on), or a [13-second recording of the live app](https://likha-hai-delta.vercel.app/live.mp4)

![The app shows the line in the policy that contradicts a spoken promise](docs/screenshot.png)

**What it does, live today**

- Checks **one promise or a whole sales pitch**, spoken or typed
- Reads **your own policy** from photos or a PDF, or uses one of two samples
- Answers out loud in **seven languages**: हिन्दी, English, বাংলা, मराठी, తెలుగు, தமிழ், ಕನ್ನಡ
- Writes a **message asking the seller** to show where the promise is written, ready for WhatsApp

**How well it works:** in the first runs of five sets of spoken promises (254 in all), it caught **96 of 107 false promises** and called **0 of the other 147** false. [All results and their limits](#results-so-far) are below.

## The problem

A seller says *"Bas ek baar paisa dena hai"*: you only pay once. The policy, in English and full of small print, says every year for ten years. The person signing trusted the voice, because they couldn't check the paper.

## The idea

1. **Pick a paper.** Use a sample policy or upload your own.
2. **Say one promise, or the whole pitch.** Hold the button and repeat what the seller said, or paste their message.
3. **Hear the answer.** The exact line lights up on the page, and the answer is spoken in your language.
4. **Ask the seller in writing.** The app writes a polite message with each doubtful promise and the policy's own words. You choose whether to send it.

![The same promise caught in Bengali, Marathi, Telugu, Tamil and Kannada](docs/languages.png)

| Answer | Meaning |
|---|---|
| 🟢 The paper agrees | The promise is written there |
| 🔴 The paper says otherwise | The paper contradicts it, and here is the line |
| 🟠 There's a catch | It leaves out a condition, or isn't guaranteed |
| ⚪ Not written here | Ask for it in writing |

The rule behind it: **no exact quote from the paper, no verdict.**

## How it works

| Step | Sarvam product | Job |
|---|---|---|
| Once per paper | Document AI | Reads every line and where it sits on the page |
| | Sarvam 105B | Finds the key facts and translates each line |
| Every promise | Saaras v4 | Turns speech into text, including Hindi mixed with English |
| | Sarvam 105B | Turns the promise into one clear claim |
| | Sarvam Prism | Says how the paper relates to the claim, and which line decides it |
| | Bulbul v4 Flash | Speaks the answer |

For your own policy, each page is read separately and nothing is checked until every page is read. For long papers, Prism first picks the lines that matter from each part, then gives the verdict on those.

Rules that protect people from a wrong answer:

- **Quotes come from the paper, never from a model.** The model only names a line.
- **Plain code compares the numbers.** A fact is dropped if its number isn't printed on its line.
- **Red needs Prism to be at least 90% sure.** If the code and Prism disagree, the answer is "I can't confirm this".
- **Descriptions of pictures are thrown away.** Document AI describes images in words, and those words aren't on the paper.
- **If a paper shows several values for one fact**, such as a brochure with sample premiums, the code doesn't pick one.
- **A pitch is split using only the seller's own words.** Language model output that adds a number or invents a promise is thrown out.
- **The message to the seller only asks.** Its wording is fixed, it quotes the policy's own line, and the app never sends it. The customer does.
- **Translations must keep every number**, or they aren't used.
- **The paper is always checked in its original English**, whatever language you speak. Translations are only used to show and speak the answer.

The code that decides the colour is in [`lib/verdict.ts`](lib/verdict.ts). It makes no AI calls of its own.

## Results so far

**100 new spoken promises**, run once on 26 December 2026. They cover four policies: the two samples in the app, plus a monthly savings plan and a health policy the app had never seen. Ten new voices, 52 promises in Hindi and 48 in English, and a third of the clips have room noise added. The promises and expected answers were [committed before the run](https://github.com/mohithhhh/Likha-hai/commit/f5961d2).

| Measure | First run |
|---|---|
| False promises caught | 36 of 40 |
| Red answers that should not have been red | 0 of 60 |
| Green answers that should not have been green | 0 |
| All answers correct | 89 of 100 |
| Correct with room noise added | 29 of 33 |
| Time until the answer starts playing | 1.8 s median, 11.5 s worst (next slowest 3.3 s) |

None of the four missed lies got a green answer: three got "there's a catch" and one got "I can't confirm this".

What the score didn't show: **four answers had the right colour but highlighted the wrong line** (B013, B054, B056 and B058). The app took words like "yearly" to be about how often the premium is paid. One promise (B097) hit the API's rate limit, was run again alone, and is counted in the 89. Every answer is in [`evals/results/test100-first-run.json`](evals/results/test100-first-run.json).

**The fix, checked on 40 more promises.** They were [committed before the fix](https://github.com/mohithhhh/Likha-hai/commit/487f73e), and each one also says which line should be highlighted:

| 40 promises | [Before](evals/results/test40-before-fix.json) | [First run after](evals/results/test40-first-run-after-fix.json) | [Now](evals/results/test40-latest.json) |
|---|---|---|---|
| Right line highlighted | 25 of 33 | 33 of 33 | 35 of 35 |
| All answers correct | 34 of 40 | 35 of 40 | 37 of 40 |
| False promises caught | 18 of 20 | 18 of 20 | 18 of 20 |
| Wrongly red | 0 of 20 | 0 of 20 | 0 of 20 |
| Wrongly green | 1 | 0 | 0 |

"Now" includes small fixes made after seeing the first run, so only the middle column is a test on unseen promises.

**The 100 promises again, after the fix:** still 89 correct and 0 wrongly red, with the four wrong lines corrected, but 33 of 40 lies caught instead of 36. We compared the old and new code on those 40 lies, twice each. The old code caught 63 of 72 and the new code 61 of 70 (the rest hit the rate limit), so this is mostly variation between runs: some lies sit right at the 90% bar for red. We left the bar where it is, because lowering it risks accusing honest sellers.

**A later fix:** "20 lakh guaranteed" was sometimes compared with the death benefit instead of the maturity amount, because the promise names neither. Plain code now treats money as life cover only if the promise mentions death, family or cover. After that and the charges fix below, the 100 promises give [93 correct, 35 of 40 lies caught and 0 wrongly red](evals/results/test100-latest.json).

**An earlier set of 30 promises**, written before the rules were built and run on 25 December: 9 of 10 false promises caught, 0 of 20 wrongly red, 27 of 30 correct ([every answer](evals/results/test-first-run.json)).

**Whole sales pitches.** The app splits a pitch into separate promises and checks each one. We tested it on 8 spoken pitches it had never heard, [set aside before the run](https://github.com/mohithhhh/Likha-hai/commit/e77f503):

| 8 new pitches, 27 promises | [First run](evals/results/pitches2-first-run.json) |
|---|---|
| Promises found | 27 of 27 |
| Correct answers | 23 of 27 |
| False promises caught | 10 of 13 |
| Wrongly red, or wrongly green | 0 |

We built the splitting using [16 earlier pitches](evals/results/pitches-latest.json), where it now finds 52 of 53 promises and answers 47 correctly. Of 190 single promises, it splits one, which does hold two claims.

**Five more languages.** 12 promises in each of Bengali, Marathi, Telugu, Tamil and Kannada, spoken by computer voices the app doesn't answer with, and [set aside before the run](https://github.com/mohithhhh/Likha-hai/commit/b69a6e8):

| 60 promises | [First run](evals/results/languages-first-run.json) | [Now](evals/results/languages-latest.json) |
|---|---|---|
| All answers correct | 56 of 60 | 60 of 60 |
| False promises caught | 21 of 25 | 25 of 25 |
| Wrongly red | 0 of 35 | 0 of 35 |
| Wrongly green | 0 | 0 |

All four misses were the same promise, "no charges are cut", in four languages. The policy lists three charges, so Prism's votes were split between three lines, and a loose translation ("cut *in this*") made it less sure. "Now" is after fixing that, so only the first column is a test on unseen promises.

**The fix, checked on 24 new promises about charges**, [set aside before it was written](https://github.com/mohithhhh/Likha-hai/commit/9d3914f). Half are false. The other half are there to trap it, such as "twelve fund switches a year are free", which is true. [First run](evals/results/charges-first-run.json): **12 of 12 false promises caught, 0 of 12 wrongly red, 23 of 24 correct.** Red still needs Prism to be 90% sure.

A spoken promise can also get a different answer in different languages, because each one is understood on its own. The ten ready-made promises do get the same answer, from the same line, in all seven languages.

**No native speaker has checked the wording in these five languages yet.** We had every phrase and every translated policy line turned back into English by a model to look for wrong meanings, and fixed what that found.

We also read three public documents from LIC and HDFC Life (32 pages) and tried 17 promises on them. None got a red answer that we judged wrong, but several got "I can't confirm this". Brochures are harder than a benefit illustration made for one customer.

**Limits of these tests:** the voices and the noise are computer-made, all four policies are fictional and were made for this project, and we wrote the promises and decided the right answers ourselves. Real voices, real rooms and real customers' illustrations still need testing. A borderline promise can get a different answer on another run.

## Try it

You need Node.js 22.18 or later and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```bash
git clone https://github.com/mohithhhh/Likha-hai.git
cd Likha-hai
npm install
cp .env.example .env    # then add your key to .env
npm run dev
```

Open http://localhost:3000, hold the button and say what an agent might promise. The ready-made promises use saved answers, so they work without a key. Anything you say or type is checked live.

On a phone, the microphone only works over HTTPS.

## Your policy and your privacy

- The app doesn't store recordings or policies. A policy stays in your browser tab, and its text is sent along with each check.
- Pages and recordings go to Sarvam AI to be processed. Its documentation says Document AI keeps files for 8 days.
- For answers about the two sample policies only, the server remembers a one-way fingerprint of the promise and the answer for a day. It never keeps the words themselves, or anything about your own policy.
- Visitors are counted by a scrambled version of their network address, kept for up to 36 hours, so that one person can't use up the credits.
- Up to 20 pages at a time. English papers work best for now.

## Keeping costs down

A spoken check costs about 30 paise at Sarvam's pay-as-you-go prices, and reading a page costs 50 paise. The live app has these limits:

- **₹100 a day**, by its own estimate. Change it with the `DAILY_RUPEES` environment variable; `0` turns live checking off. Reading new policies stops at 60% of the limit, so the samples keep working. One visitor can use at most 35%.
- **The same promise isn't paid for twice.** Answers and audio about the sample policies are reused for a day.
- **When Sarvam is busy**, the app waits and tries again by itself before showing an error.

The daily total is kept in Vercel's Runtime Cache. It is a close estimate, not exact accounting: Vercel can clear that cache, and requests at the same moment on different servers can be undercounted.

| Command | What it does |
|---|---|
| `npm run check -- ek-nivesh "You can take the money out after one year"` | Checks one promise in the terminal and saves `answer.mp3` |
| `npm test` | Tests the rules. No key needed |
| `npm run eval -- test` | Runs the 30 promises as audio |
| `npm run eval -- test100` | Runs the 100 promises as audio |
| `npm run eval -- test40` | Runs the 40 promises, and checks the highlighted line |
| `npm run eval -- languages` | Runs 60 promises in the five newer languages |
| `npm run eval -- charges` | Runs 24 promises about charges |
| `npm run eval-pitch -- pitches2` | Runs 8 whole sales pitches as audio |
| `npm run prepare-paper -- file.pdf` | Reads a new policy |
| `npm run add-languages -- samples/policies/ek-nivesh.json` | Adds missing translations to a policy that is already read |
| `npm run save-answers` | Refreshes the saved answers |
| `npm run hear -- clip.wav` | Only turns a clip into text |
| `npm run say -- "text" out.wav` | Makes a test clip |

The two sample policies are `suraksha-bachat` (paid every year for 10 years) and `ek-nivesh` (really paid only once). The companies, plans and customers are fictional.

## Where things are

| Folder | What's inside |
|---|---|
| `app/`, `components/` | The website (Next.js) and its API routes |
| `lib/` | The engine: reading papers, splitting pitches, checking promises, speaking answers |
| `lib/lang/` | All wording, one file per language |
| `samples/` | The fictional sample policies |
| `evals/` | Test promises and every saved result |
| `tests/` | Tests of the rules |

## Adding a language

1. Copy [`lib/lang/en.ts`](lib/lang/en.ts), translate it, and list it in [`lib/lang/index.ts`](lib/lang/index.ts) with a Bulbul voice. TypeScript points out anything missing.
2. Add the promises to [`lib/samples.ts`](lib/samples.ts), the script name to [`lib/translate.ts`](lib/translate.ts) and the font to [`app/layout.tsx`](app/layout.tsx).
3. Run `npm run add-languages` on both files in `samples/policies/`, then `npm run save-answers` and `npm test`.

## Good to know

Likha Hai? compares a promise with a document. It is not financial or legal advice, and it does not say that anyone acted dishonestly.

## License

[MIT](LICENSE)
