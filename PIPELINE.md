# DailyShortFilms autopilot: one video per run

Every scheduled run makes ONE original 9:16 stick-figure short and publishes it. Follow every step, in order.
The owner (Marko) reads Slovak; messages to him are in Slovak. Videos are in English.

## Accounts (never use any other)
| Platform | How | Account |
|---|---|---|
| YouTube | Windsor.ai `youtube` → `upload_video` | account `131245` (channel **Dailyshortfilms**) |
| Instagram | Windsor.ai `instagram` → `create_video_post` | account `17841447147957023` (**dailyshortfilms9**). NEVER use `marko.nemcek` |
| TikTok | NOT via Windsor (TikTok refuses our URLs). Send the MP4 + cover + caption to Marko in chat; he posts it from his phone | **DailyShortFilms** |

Do NOT use Higgsfield. Voice = ElevenLabs connector. Public hosting = this repo (raw.githubusercontent.com).

## 0. Setup (fresh session)
1. Attach this repo with push access (`add_repo` nemcek239-ship-it/dailyshortfilms-media, access push), clone `--depth 1` to `/home/claude/dailyshortfilms-media`.
2. Load the skill `anthropic-skills:stick-figure-shorts` with the Skill tool and read its `references/visual-grammar.md` (characters, light, acting facts out). Its rules apply EXCEPT: format is 9:16 only, and captions are the pop-in word captions from `engine/src/kit.tsx` (owner's request).
3. `cd engine && npm install` ; `pip install --break-system-packages pocketsphinx pyloudnorm soundfile numpy`.
   Remotion must use system Chrome and local fonts (Google Fonts is blocked): always pass `--browser-executable=/usr/bin/google-chrome`.
4. Read `published.md` (what already ran) and `pending.md` (uploads that failed earlier).
5. Retry each line in `pending.md` once (same params as written there). Remove the lines that succeed.

## 1. Pick the story
- **First: the story queue.** If `stories/queue.md` has a story block, use the FIRST one (fiction from ChatGPT, added by Marko in Notion). Then:
  - Adapt it to our format without changing its idea or twist: 70–95 words, one narrator, hook in line 1, short sentences, "..." pauses, ends on a question to the viewer. Keep its names only if they are invented (no real people, no brands).
  - It is **fiction**: never call it a true story, never invent a source, no "true story" tags; YouTube description ends with "A short fictional story." Tags/hashtags: #story #animation #storytime #shortfilm + the genre. Real-world facts inside the story (places, science) must still be correct or clearly fantastical.
  - Type in `published.md` = `fiction · <genre>`; after publishing move the block from `queue.md` to `used.md` as `## <id> | <title> | <genre> | <date> | <slug>`.
- If the queue is empty, use the rules below.
- Read `insights.md` (rewritten every morning ~4:35 by the analytics task from real YouTube + Instagram stats) and follow its **Next pick** section: the morning run takes "Run 1", the evening run "Run 2". If the last entry in `published.md` already used that type today, take the other pick.
- Fallback when `insights.md` is missing or older than 3 days: rotate by the last entry in `published.md`: **dilemma** ("would you choose 1 or 2", ends with a choice card + "COMMENT 1 OR 2!", like `engine/src/projects/five-seconds`) → **psychology/money fact** acted out as a story (like `twenty-auction`) → **true story with a twist** → repeat.
- Say in the final Slovak message which type you picked and why (one line from `insights.md`).
- Never repeat a topic in `published.md`. Original characters only; no brands, no real people as characters (naming a researcher in narration is fine).
- Any fact: find the primary source with web search first and keep the numbers exact. Put the source in the YouTube description.

## 2. Script (cheap on credits)
- ONE narrator, English, 70–95 words (≈30–35 s, ≈450–600 characters). Hook in line 1, second person where it fits, short sentences, "..." for pauses, ends on a question to the viewer.
- Light audio tags only at the start of a beat: `[calm, a little suspense]`, `[quietly]`, `[softly]`.
- Check credits first: ElevenLabs `account_get_usage`. If fewer than 800 characters remain, STOP: send Marko a Slovak message that the ElevenLabs credits ran out (with the reset date) and publish nothing.

## 3. Voice → repo
1. `creative_generate_speech`: model `eleven_v4`, voice `EkK5I93UQWFDigLMpZcX` (James – Husky, Engaging and Bold), `generations_count: 1`. Never call it twice for one script.
2. Wait ~20 s, `creative_get_generations` → `full_res_url` (the workspace cannot download it directly: the host is blocked).
3. `mkdir -p jobs` (the folder disappears when empty), then write `jobs/<slug>-narration.url` = line 1 the URL, line 2 `mp3`; commit + push. The GitHub Action `fetch-media` downloads it to `media/<slug>-narration.mp3` within ~30 s. Poll `git fetch --depth=5 origin main` every 10 s (max 3 min), then `git merge --ff-only origin/main`. Use a NEW unique file name every time (an unchanged path does not trigger the action).

## 4. Word timings
1. Write the script as phrases (one per line, split at every pause) → `tools/phrases.py media/<slug>-narration.mp3 phrases.txt transcript.json` (fix lines until the region count matches).
2. `ffmpeg -i media/<slug>-narration.mp3 -ar 16000 -ac 1 -f s16le n16.pcm` → `python3 tools/align.py transcript.json n16.pcm aligned.json` (add unknown names to its `SUB` table as sound-alike words).
3. `python3 tools/cues.py aligned.json engine/src/projects/<slug>/words.ts --lead 15 --max 4`. Film frame = 15 + round(seconds × 30). Use the printed table for every key frame.

## 5. Build the film (Remotion, 1080×1920, 30 fps)
- `cp -r engine/src/projects/twenty-auction engine/src/projects/<slug>`, rename ids/components, keep its `kit.tsx` (pop captions) and write a NEW `Film.tsx`: new set, new cast (one saturated costume colour each; the hero "you" is teal `#1fb3a3`), one motivated light, props that act the fact out. Only in-scene text: on props (price tags, paddles, timers, calendars) + the pop captions (+ the end card for dilemmas).
- Narration: `ffmpeg -i media/<slug>-narration.mp3 -af loudnorm=I=-16:TP=-1.5:LRA=11 -ar 48000 engine/public/projects/<slug>/narration.wav`, pass it as `voice` to `<Soundtrack>`. Music: `music_tense` or `music_curious`; ambience `amb_city_night` / `amb_room_tone`; SFX from `engine/public/projects/stick-sound-library` (make new ones with `tools/make_sounds.py`-style numpy synthesis if needed).
- Shots: cut every 2.5–5 s, each with a slow push, handheld drift, a shake on impacts. Keep heads above y≈1300 (captions sit at 1380) and the bottom 300 px free of key info.
- QA before rendering: render ~16 stills (`npx remotion still … --scale=0.25`), tile them, LOOK at them and fix: mirrored text on props held by a figure with `facing={-1}` (wrap in `scale(-1 1)`), props covering faces, hands that could read as rude gestures, anything cut off, captions over faces.
- Render: `npx remotion render src/projects/<slug>/entry.tsx <slug>-FILM out.mp4 --concurrency=2 --browser-executable=/usr/bin/google-chrome`, then normalise to −16 LUFS (`volume` gain from ebur128 + `alimiter=limit=0.84`), AAC 192k, `-movflags +faststart`. Check: 1080×1920, 30 fps, duration, loudness.
- Cover: a 9:16 still composition (2–5 big words max + the scene), exported as JPEG.

## 6. Publish
1. Commit `videos/<YYYY-MM-DD>-<slug>/final.mp4` + `cover.jpg` (+ the project source under `engine/src/projects/<slug>`), push, and check both raw URLs return 200:
   `https://raw.githubusercontent.com/nemcek239-ship-it/dailyshortfilms-media/main/videos/<YYYY-MM-DD>-<slug>/final.mp4`
2. Instagram: `create_video_post` {video_url, cover_url, share_to_feed: true, caption (hook + question + 5–7 hashtags)}.
3. YouTube: `upload_video` {video_url, title ≤ 100 chars ending in `#shorts`, description (story line with 1 keyword from the SEO keyword bank in `insights.md`, question, source, hashtags), tags (3–5 matching keywords from that bank + topic tags), category_id "27", made_for_kids false, privacy_status "public"}. If YouTube answers "rate-limited", wait 60 s and try ONCE more; if it fails again, append the full params as one JSON line to `pending.md` (next run retries).
4. TikTok: `SendUserFile` (status proactive) with final.mp4 + cover.jpg, caption = the ready-to-paste TikTok description.
5. `SendUserMessage` in Slovak: title, what got published where (Instagram ✅ / YouTube ✅ or ⏳ pending / TikTok: posli z mobilu), remaining ElevenLabs characters.
6. Append to `published.md`: `| date time | slug | type | title | source | IG media id | YT id or pending |`, commit, push.

## Never
- Post anything twice (check `published.md` and the Windsor results first).
- Retry a speech generation, or loop on a failing upload.
- Fact cards, title cards, floating labels, copied characters/brands, real-person likenesses.
