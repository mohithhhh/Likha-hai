# Likha Hai? ("Is it written?")

**Before your parents sign, say what the seller promised. Likha Hai? finds the line that says otherwise and reads it to them in their language.**

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), Save More Money track.

**Try it: [likha-hai-delta.vercel.app](https://likha-hai-delta.vercel.app)**

**Watch it: [68-second demo video](https://likha-hai-delta.vercel.app/demo.mp4)** (sound on)

![The app shows the line in the policy that contradicts a spoken promise](docs/screenshot.png)

> **Status: day 1.** The app checks your own policy (photos or a PDF) or two samples, by voice or typing, in Hindi and English.

## The problem

A seller says *"Bas ek baar paisa dena hai"*: you only pay once. The policy, in English and full of small print, says every year for ten years. The person signing trusted the voice, because they couldn't check the paper.

## The idea

1. **Pick a paper.** Use a sample policy or upload your own.
2. **Say one promise.** Hold the button and repeat what the seller said.
3. **Hear the answer.** The exact line lights up on the page, and the answer is spoken in your language.

| Answer | Meaning |
|---|---|
| 🟢 The paper agrees | The promise is written there |
| 🔴 The paper says otherwise | The paper contradicts it, and here is the line |
| 🟡 There's a catch | It leaves out a condition, or isn't guaranteed |
| ⚪ Not written here | Ask for it in writing |

The rule behind it: **no exact quote from the paper, no verdict.**

## How it works

| Step | Sarvam product | Job |
|---|---|---|
| Once per paper | Document AI | Reads every line and where it sits on the page |
| | Sarvam 105B | Finds the key facts and translates each line |
| Every promise | Saaras v4 | Turns speech into text, including mixed Hindi and English |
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
- **Translations must keep every number**, or they aren't used.

These rules are in [`lib/verdict.ts`](lib/verdict.ts), which makes no AI calls.

## Results so far

30 spoken promises that were written and set aside before the rules were built, checked on 25 December 2026:

| Measure | First run |
|---|---|
| False promises caught | 9 of 10 |
| Red answers that should not have been red | 0 of 20 |
| Green answers that should not have been green | 0 |
| All answers correct | 27 of 30 |
| Time until the answer starts playing | 1.9 s median, 3.4 s worst |

All three misses said "I can't confirm this". Every answer is in [`evals/results/test-first-run.json`](evals/results/test-first-run.json).

We also read three public documents from LIC and HDFC Life (32 pages) and tried 17 promises on them. None got a red answer that we judged wrong, but several got "I can't confirm this". Brochures are harder than a benefit illustration made for one customer.

**Limits of this test:** the voices are computer-generated and clean, both policies in the 30-promise test are fictional samples made for this project, and 30 promises is a small set. Real voices, noisy rooms and real customers' illustrations still need testing. A borderline promise can get a different answer on another run.

## Try it

You need Node.js 22.18 or later and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```bash
npm install
cp .env.example .env    # then add your key to .env
npm run dev
```

Open http://localhost:3000, hold the button and say what an agent might promise. The ready-made promises use saved answers, so they work without a key. Anything you say or type is checked live.

On a phone, the microphone only works over HTTPS.

## Your policy and your privacy

- The app doesn't store recordings or policies. A policy stays in your browser tab, and its text is sent along with each check.
- Pages and recordings go to Sarvam AI to be processed. Its documentation says Document AI keeps files for 8 days.
- Up to 20 pages at a time. English papers work best for now.

| Command | What it does |
|---|---|
| `npm run check -- ek-nivesh "You can take the money out after one year"` | Checks one promise in the terminal and saves `answer.mp3` |
| `npm test` | Tests the rules. No key needed |
| `npm run eval -- test` | Runs the 30 promises as audio |
| `npm run prepare-paper -- file.pdf` | Reads a new policy |
| `npm run save-answers` | Refreshes the saved answers |
| `npm run hear -- clip.wav` | Only turns a clip into text |
| `npm run say -- "text" out.wav` | Makes a test clip |

The two sample policies are `suraksha-bachat` (paid every year for 10 years) and `ek-nivesh` (really paid only once). The companies, plans and customers are fictional.

## Good to know

Likha Hai? compares a promise with a document. It is not financial or legal advice, and it does not say that anyone acted dishonestly.

## License

[MIT](LICENSE)
