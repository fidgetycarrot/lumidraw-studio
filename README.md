# Lumi Studio

Lumi Studio illustrates story messages in Lumiverse. It works with NovelAI, Draw Things, SwarmUI and NanoGPT. Character sheets describe recurring people. Each chat keeps its own record of clothing, hairstyles, places and important objects.

## Try a story with NovelAI V5 Full

1. Update Lumi Studio in Lumiverse and reload the page. Version **1.49.0** builds on the [story continuity fixes](LUMI_STUDIO_1.48.0_NOTES.md).
2. In **Settings → Image apps**, connect NovelAI if needed. In **Presets**, pick **NovelAI**, **V5 Full (High effort)** and **Story characters → Automatic**. Save the preset and select it for the chat.
3. In **Story**, choose **Only when I press Scan** or **Automatic after replies**. Under **More drawing options**, keep **Use the simple pipeline** enabled. Set the people limit high enough for the scene.
4. Check **This chat** for the cast and the person you play. When two people share a first name, give each sheet a distinct full name. Put permanent traits under appearance and starting clothes in the default outfit.
5. Try **Scan latest** on a passage with two people doing something together. To check an existing picture before spending on another render, open it and choose **Re-run parser (prompt only)**. An ordinary redraw reuses the old prompt.

Automatic uses one shared scene and separate Character boxes for V5 groups. One person gets one prompt unless their sheet has individual exclusions. To compare layouts, choose **One prompt with | separators** in the same preset. V4.5 uses inline separators on Automatic.

### NovelAI story prompts in 1.49.0

On a new scan, Lumi gives each visible saved character a short ID for the parser. The ID links actions, outfits and props to the correct sheet even when the picture places people in a different order. Older replies that use names still work.

The parser chooses one camera view, describes the room’s layout, and separates background objects from items someone is using. Lumi filters clothing and markings for each person in that view. For example, a seated character lifting a knee can show their trousers while another person’s shoes stay out of frame. The complete wardrobe remains in chat memory.

Lumi shortens overlapping appearance tags in the outgoing caption. Saved sheets stay intact. NovelAI keeps your artist weights even in scenery shots and places **End of prompt** once in the shared prompt.

**Optional exclusions** are under **Library → Characters** or **Personas**. Open the sheet and choose **NovelAI & Anima Tags → NovelAI exclusions**. If one person keeps inheriting someone else’s glasses, enter `glasses` on the person who should never wear them. Leave it blank for people who sometimes wear glasses. Use **Automatic** with V5 Full High effort or select **Character boxes**. Inline prompts and Medium effort skip individual exclusions.

Existing pictures keep their original prompts. Use **Re-run parser (prompt only)** to inspect a new version of an older scene.

### Removing someone from a cast in 1.48.6

- For **one chat**, open **Story → This chat → In this chat** and choose **Remove** beside the name. The sheet stays in the Library. If other chats share the cast, Lumi gives this chat its own copy. Use **Add a saved character** to bring someone back. For a lead supplied by Lumiverse alone, use **Restore chat character**. Change your own persona under **Playing as**.
- For **all chats under one story card**, open **Library → Characters** and choose **Remove** on the portrait in that story’s row. Confirm the story name. A character can still belong to another story.
- **Archive** hides a Library sheet. **Delete** permanently removes the sheet and its links across casts. Neither action is needed to remove a character from one chat.

Removal clears that sheet’s illustration memory for the affected chat. Existing pictures and messages stay intact. Old clothing notes no longer count as cast members. Rescanning old LumiCast declarations skips removed names, but the picture parser can still depict someone explicitly present in a new passage.

### Group scenes in 1.48.5

For a conversation, Lumi asks the NovelAI story parser to describe the visible background with two or three features and keep props that matter to the action. When three or more people are clearly placed side by side, Lumi turns a gaze at a named person into a direction in the picture. If the layout is ambiguous, Lumi leaves the direction open. Your artist tags and shared prompt ending stay in place.

### Framing conversations in 1.48.4

The NovelAI story parser can introduce a new room with a background detail while keeping the group close. A wide image can still show people from the waist up. The prompt builder omits offscreen clothing and leg cues in closer views while keeping the full outfit in memory. Full-body actions and detail shots can still show those features.

To change a composition, use **Re-run parser (prompt only)** on the original story picture. Lumi gives the parser the previous camera angle and framing so it can try a different view without copying the rejected caption. A redraw or guidance comparison keeps the old prompt.

### Compare guidance in 1.48.3

In **Studio → History**, select a high-guidance V5 Full picture and choose **Compare at CFG 5…**. Confirm once to send a single request through Lumi Studio’s saved NovelAI connection. Lumi checks that only the guidance differs from the original request. It keeps the original prompt, including any older parser choices. Your Story preset, Studio draft and chat stay unchanged.

Use **Show original** and **Show CFG 5** to switch between the saved pictures without generating again. The usual 80-entry History limit applies. The button requires a recorded V5 Full text-to-image request with CFG above 6, one image, a known seed, at most 28 steps and at most 1,048,576 pixels. Lumi cannot verify your subscription or quote the Anlas cost.

### Changes in 1.48.1 and 1.48.2

The story parser now favors a closer view of conversations and describes where people are relative to shared furniture. When the scene sentence already describes a detailed gesture, the prompt builder checks for repeated directions in poses and action tags. A close-up of a sleeve or shoe preserves the previous outfit for the next shot.

Story shows the active NovelAI model and CFG. The prompt prefix and ending are shared across presets. Studio and Presets flag high NovelAI guidance. Your saved settings stay unchanged. For a comparison, try **CFG 5** with the same seed, prompt and dimensions. [NovelAI's guidance documentation](https://docs.novelai.net/en/image/stepsguidance) suggests starting around 5–6. Save the preset before scanning a new message.

## Fix a recurring mistake

| Symptom | First check |
| --- | --- |
| A person wears someone else's clothes | Check the Character lines in the prompt. Each should contain one person's outfit. Check the passage's wardrobe list and scene card for the same names. |
| A previous room or outfit keeps returning | Open **Story → This chat → Chat memory & cast options**. Select the affected memory, choose **Forget selected**, then scan again. Forgetting a place or object also clears the last setting. Messages, images and Library sheets stay intact. |
| The background is always blurry or backlit | Check the preset's quality tags, prefix and end text for forced lighting or depth of field. The starting NovelAI style leaves those decisions to the scene. Resetting the style also resets the negative prompt, so save custom text first. |
| The prompt looks right but the picture swaps two people | Try the same scene with a different seed. Compare the two character modes while keeping the model, seed and style fixed. Positioning and action tags guide the model, with no guarantee it will follow them. |

## Development

The Spindle entries are `backend.js` and `frontend.js` at the repository root. See [build verification](BUILD-VERIFICATION.txt) for the test command and flat ZIP layout. Tests use synthetic passages and simulated services. Keep real API tokens, story text and private troubleshooting reports out of public issues.

[NovelAI multi-character prompting](https://docs.novelai.net/en/image/multiplecharacters) · [V5 effort settings](https://docs.novelai.net/en/image/effort) · [Historical 1.3.36 notes](LUMIDRAW_1.3.36_NOTES.md)
