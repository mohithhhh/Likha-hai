# Likha Hai? ("Is it written?")

**Before your parents sign, say what the seller promised. Likha Hai? finds the line that says otherwise and reads it to them in their language.**

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), Save More Money track.

> **Status: day 1.** Working today: turning a spoken promise into text with Saaras. The rest of the app described below is still being built.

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
| 🟡 True, but... | It comes with a condition |
| ⚪ Not written here | Ask for it in writing |

The rule behind it: **no exact quote from the paper, no verdict.**

## Planned use of Sarvam

| Product | Job |
|---|---|
| Document AI | Reads the policy and where each line sits on the page |
| Saaras | Understands the spoken promise, including mixed Hindi and English |
| Sarvam 105B | Turns the promise into one clear claim and finds the relevant lines |
| Sarvam Prism | Decides whether a line supports or contradicts the claim |
| Bulbul | Speaks the answer |

## Try what works today

You need Node.js 22.9 or later and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```bash
npm install
cp .env.example .env    # then add your key to .env
npm run hear -- samples/audio/pay-once-hi.wav
```

This sends the clip to Saaras and prints what it heard. Use your own recording of up to 30 seconds by changing the file name.

To make a new test clip with Bulbul:

```bash
npm run say -- "बस एक बार पैसा देना है।" my-clip.wav hi-IN
```

The clips in `samples/audio` are computer-generated voices, not real sellers.

## Good to know

Likha Hai? compares a promise with a document. It is not financial or legal advice, and it does not say that anyone acted dishonestly.

## License

[MIT](LICENSE)
