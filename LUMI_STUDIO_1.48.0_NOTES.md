# Lumi Studio 1.48.0

## What changed for stories

**V5 groups now use separate Character boxes on Automatic.** Numeric counts stay in the shared prompt. Each character gets their own appearance, clothes, pose and action tags. The order follows the positions in the frame. Missing or overlapping positions leave placement to NovelAI. The simpler solo prompt keeps small face details from being emphasized twice.

Existing presets with Character boxes enabled keep that choice. Older versions saved the unchecked option by omitting it. Those presets now use Automatic. To keep inline prompts, select **One prompt with | separators** and save. The starter style no longer forces depth of field, high contrast or backlighting. Updating does not rewrite existing style text, history or sheets.

**Old images keep their old prompts.** Use **Re-run parser (prompt only)** to see the new structure before generating a replacement. On newly compiled NovelAI images, outfit edits use the saved character line even when the parser returned the people in a different order. If that line has been edited or two lines are identical, the editor asks for a fresh parse. A saved look with clothes built into it should be changed on the sheet.

## What the audit reproduced

In a synthetic test, Mira West wore a green shirt and black jeans on the right. Mira Lee wore a blue dress on the left. They were at a station after an earlier beach scene. Only West had a saved sheet. Release 1.47.2 assigned West's black hair to both women, replaced jeans with her default shorts and added a sunny beach to the station. All three mistakes were visible in the request before rendering.

| Area | Cause | Change |
| --- | --- | --- |
| Identity | Matching the first word of two full names could select a different person. Wardrobe lists could overwrite the first person with the same first name. | Match complete names and accept a shortened name only when unique. Preserve non-Latin names. Ignore repeated references to the same sheet in one frame. |
| Clothing | A default-shorts rule rewrote trousers. Older garment details could override a current card. Crops could replace a full outfit in memory. | Use current items, fill missing detail from the person's current card before older sources, and save clothing before cropping. Match the owner of a reused lead slot. |
| Chat memory | Saving one sheet could clear every chat's lead outfit. An old mistake could require clearing the entire chat. | Scope outfit invalidation to the edited sheet. Add selective resets for individual people, places, objects and the last setting. |
| Setting | Location memory took priority over a current card. Substring matching treated a house and its rooms as one place. Props became part of the next setting. | Prefer the current view, match exact place keys and retain the location separately from shot-specific props. Give the parser one camera instruction and a visible background field. |
| Prompt assembly | Numeric counts appeared inside inline descriptions. Boxes could disagree with their coordinates. Closing text could land on the last person. | Put counts and closing text in the shared scene. Keep both request representations in sync. Use one action sentence and one visible background. |
| Redraw | The effective undesired content preset could be prefixed again. The outfit editor looked for older prompt markers. | Keep an existing preset prefix once. Use saved line components to edit only the selected person. |

## Verification and limits

Run `npm test` with Node 24. The suite covers parser replies, per-chat memory, request bodies, mock streaming, two pictures from one passage, history, redraws and basic Anima and MOSS compatibility. A separate Chromium check exercised all three preset choices and a selective memory reset with a simulated host.

These checks establish what Lumi Studio sends. They cannot measure how often a real parser misreads prose or how NovelAI draws a particular seed. For a visual comparison, use the same passage and settings across several seeds. Check the hair, outfit, side, action and visible landmarks separately. If the prompt is already wrong, check the person's sheet and chat memory first. If the prompt is correct, compare Automatic and inline on the same seeds.
