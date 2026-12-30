# IELTS practice

Free IELTS Academic mock tests that work like the computer exam. It runs in the browser, with no account, no server and no build step.

**Live site: https://ielts-practice-umber.vercel.app/** (mirror: https://21428122.github.io/ielts-practice/)

## What it does

- **Listening and Reading:** 15 full tests (600 questions) and 21 extra sets, marked instantly with explanations and the exact line that gives the answer.
- **Writing:** 80 questions with charts, a timed editor, automatic checks and sample answers at several bands.
- **Speaking:** 55 Part 1 topics and 85 Part 2 cards with Part 3 questions. It asks aloud, records your answer and counts long pauses.
- **Full mock exam:** Listening, Reading and Writing in one sitting, with scores hidden until the end.
- **Difficulty:** Real exam, Hard or Extreme. Auto picks the level for each skill from your past scores.
- **Between tests:** a daily plan built from your test date, a mistakes list, drills by question type, dictation, and 1,246 words with spaced review.

| Level | Time | Listening | Also |
|---|---|---|---|
| Real exam | 100% | Normal speed, 2 minutes to check | Full mocks always use this |
| Hard | 85% | 10% faster, shorter pauses, 1 minute to check | Speaking questions are heard, not shown |
| Extreme | 70% | 20% faster, room noise, 30 seconds to check | Hidden word count, follow-up speaking questions |

## Run it on your computer

Download the repository and open `index.html`. Run the checks with `node check.js`.

| File | Purpose |
|---|---|
| `app.js`, `style.css`, `index.html` | The app |
| `mark.js` | Marking, bands, difficulty and essay checks, with no page code |
| `data.js`, `vocab.js` | Questions and vocabulary |
| `audio/` | One recording per Listening part, and `times.js` with the start and end of every line |
| `check.js` | Tests for the answer keys and `mark.js` |

Results, essays and recordings stay in your browser. Use **Sources and backup** to export them.

## Sources and limits

- Reading, Listening, Writing and vocabulary content: [BandReady question bank](https://github.com/Luxshan2000/ielts-prep), CC0 1.0.
- Speaking questions: Ashore, [IELTS Speaking questions, September–December 2026](https://tryashore.com/ielts/speaking/questions/2026-september-december), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Checked 28 November 2026 and reformatted.
- Listening voices: generated with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0.

These are not official IELTS papers, and their difficulty has not been checked against real tests. Bands use commonly published approximate conversion tables. IELTS is a trademark of its owners, who have no connection with this project.
