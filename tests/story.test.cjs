const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

// Load the actual Spindle entry point. Stubs cannot reach a network or a real chat.
const db = {}
const api = { Buffer, setTimeout, clearTimeout, spindle: {
  onFrontendMessage(handler) { this.receive = handler }, log: { info() {}, warn() {}, error() {} },
  storage: {
    async getJson(key, options) { return structuredClone(db[key] ?? options.fallback) },
    async setJson(key, value) { db[key] = structuredClone(value) },
  },
} }
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../backend.js'), 'utf8'), api)
const sheet = (anchor, ref, appearance, defaultOutfit) => ({
  anchor, ref, appearance, defaultOutfit, countTag: '1girl', subject: 'adult woman',
})
const west = sheet('Mira West', 'character', ['black hair', 'amber eyes'], ['green shirt', 'high-cut shorts'])
const lee = sheet('Mira Lee', 'lee', ['white hair', 'blue eyes'], ['blue dress'])
const profiles = { character: west, cast: [lee] }
const right = { name: west.anchor, position: 'right', outfit: ['green shirt', 'black jeans'] }
const left = { name: lee.anchor, position: 'left', count: '1girl', appearance: ['white hair'], outfit: ['blue dress'] }
const pair = {
  scene_summary: 'Mira West passes the book to Mira Lee.',
  relations: [{ actor: west.anchor, action: 'hands book to', target: lee.anchor }],
  subjects: [right, left], setting: ['train station', 'dusk'],
}
const config = { renderBackend: 'novelai', model: 'nai-diffusion-5-full' }
const empty = () => ({ setting: [], people: {}, places: {}, things: {} })
function draw(image = pair, options = {}) {
  const preset = { ...options.preset, config: { ...config, ...options.config } }
  const memory = options.memory || empty()
  const parsed = api.parseSimpleImages(JSON.stringify({ images: [image] }), 1, 6, true)
  assert.equal(parsed.images.length, 1, parsed.error)
  const compiled = api.compileStoryImage(parsed.images[0], { profiles, ...options, preset, memory })
  const payload = api.buildPayload({ ...compiled, seed: 12345, config: preset.config })
  return structuredClone({ ...compiled, payload, params: payload.parameters, memory: api.simpleRemember(memory, compiled, 'msg') })
}

test('same first name does not transfer the saved sheet to a new full name', () => {
  const { subjects } = draw(pair, { profiles: { character: west } })
  assert.equal(subjects[1].profile, null)
  assert.ok(subjects[1].identity.includes('white hair'))
  assert.notEqual(subjects[0].key, subjects[1].key)
  assert.equal(api.simpleProfileFor('Mira', profiles), null)
  assert.equal(api.simpleProfileFor('Mira', { character: west }), west)
})
test('explicit clothing changes beat a default and survive an omitted outfit', () => {
  const a = draw()
  assert.deepEqual(a.subjects[0].outfit, right.outfit)
  const b = draw({ subjects: [{ name: west.anchor }] }, { memory: a.memory })
  assert.deepEqual(b.subjects[0].outfit, right.outfit)
})
test('the right wardrobe replaces only its own scene card entry', () => {
  const card = api.simpleSceneCard('<scenecard><sc-char><name>Mira West</name><attire>green shirt</attire></sc-char>' +
    '<sc-char><name>Mira Lee</name><attire>old dress</attire></sc-char></scenecard>\nMira Lee · Wardrobe:\nLayers: blue dress / boots')
  const { subjects } = draw({ subjects: pair.subjects.map(({ name }) => ({ name })) }, { card })
  assert.deepEqual(subjects.map(s => s.outfit), [['green shirt'], ['blue dress', 'boots']])
})
test('fresh card details win over old details for an underspecified garment', () => {
  const card = api.simpleSceneCard('Mira West · Wardrobe:\nLayers: yellow shirt')
  const result = draw({ subjects: [{ name: west.anchor, outfit: ['shirt'] }] }, { card, memory: draw().memory })
  assert.deepEqual(result.subjects[0].outfit, ['yellow shirt'])
})
test('changing lead does not transfer hair and clothes through the character slot', () => {
  const memory = draw({ subjects: [{ ...right, hair: ['ponytail'] }] }).memory
  const changed = draw({ subjects: [{ name: lee.anchor }] }, { memory, profiles: { character: { ...lee, ref: 'character' } } })
  assert.deepEqual(changed.subjects[0].outfit, lee.defaultOutfit)
  assert.doesNotMatch(changed.prompt, /ponytail/)
})
test('a close-up crop does not change the next picture’s outfit', () => {
  const detail = draw({ subjects: [right], cutaway: 'detail', scene_summary: 'Mira West touches her shirt sleeve.' })
  assert.doesNotMatch(detail.prompt, /jeans/)
  assert.deepEqual(detail.memory.people['ref:character'].outfit, right.outfit)
})
test('V5 separates identities and actions, in coordinate order, with counts only in the base', () => {
  const { payload, params } = draw()
  const p = params.v4_prompt
  assert.match(payload.input, /^2girls\b/)
  assert.doesNotMatch(payload.input, /hair|eyes|dress|shirt|jeans|Mira|Character|\|/)
  assert.match(payload.input, /right.*passes.*left/i)
  assert.equal(p.caption.base_caption, payload.input)
  assert.equal(p.caption.char_captions.length, 2)
  assert.equal(p.use_coords, true)
  const [a, b] = p.caption.char_captions
  assert.match(a.char_caption, /^girl, .*white hair.*blue dress.*target#hand book/)
  assert.match(b.char_caption, /^girl, .*black hair.*black jeans.*source#hand book/)
  assert.doesNotMatch(a.char_caption, /black|shirt|1girl/)
  assert.doesNotMatch(b.char_caption, /white|dress|1girl/)
  assert.deepEqual(params.characterPrompts.map(c => c.center.x), [0.3, 0.7])
  assert.deepEqual(params.characterPrompts.map(c => c.prompt), [a.char_caption, b.char_caption])
  assert.deepEqual(params.v4_negative_prompt.caption.char_captions.map(c => c.centers), [a.centers, b.centers])
  assert.equal(params.seed, 12345)
})
test('partial or colliding positions do not force people onto one spot', () => {
  for (const position of ['', 'right']) {
    const result = draw({ ...pair, subjects: [right, { ...left, position }] }, { config: { novelaiBoxes: true } })
    assert.equal(result.params.use_coords, false)
    assert.doesNotMatch(result.prompt, /Character \(|from left to right/i)
  }
})
test('inline option keeps end text in the shared prompt and counts out of character tags', () => {
  const { payload } = draw(pair, { config: { novelaiBoxes: false }, preset: { promptEnd: 'watercolor' } })
  const [base, a, b] = payload.input.split('|')
  assert.match(base, /watercolor/)
  assert.match(a, /^ girl, .*blue dress/)
  assert.match(b, /^ girl, .*black jeans/)
  assert.equal(payload.parameters.characterPrompts.length, 0)
})
test('location and visible room override previous setting, including when parser omits setting', () => {
  const memory = { ...empty(), setting: ['sunny beach', 'palm tree'] }
  const card = { location: 'train station', cast: [] }
  const scene = draw({ subjects: [right], room: 'An iron arch spans the platform.' }, { card, memory })
  assert.match(scene.prompt, /train station/)
  assert.doesNotMatch(scene.prompt, /beach|palm/)
  assert.doesNotMatch(scene.memory.setting.join(), /beach|palm/)
})
test('a building is not every room in it, and props do not travel to the next shot', () => {
  const memory = { ...empty(), places: { manor: { name: 'Manor', looks: ['red facade'] } }, setting: ['sunny beach'] }
  const a = draw({ subjects: [right], place: { name: 'Manor kitchen', looks: ['tile walls'] },
    things: [{ name: 'key', looks: ['brass key'] }] }, { memory })
  assert.match(a.prompt, /tile walls/)
  assert.match(a.prompt, /brass key/)
  assert.doesNotMatch(a.prompt, /facade|beach/)
  const b = draw({ subjects: [left] }, { memory: a.memory })
  assert.doesNotMatch(b.prompt, /brass key|beach/)
  assert.match(b.prompt, /tile walls|kitchen/)
})
test('old place furniture stays outside a new camera view', () => {
  const memory = { ...empty(), places: { library: { name: 'Library', looks: ['large desk', 'oak walls', 'green couch'] } } }
  const a = draw({ subjects: [left], setting: ['library'], place: { name: 'Library' }, room: 'Bookshelves reach the ceiling.' }, { memory })
  assert.match(a.prompt, /Bookshelves/)
  assert.doesNotMatch(a.prompt, /desk|couch/)
})

test('separate boxes remain bound on a redraw, including after sorting, weights and repeated corrections', () => {
  const result = draw(pair, { profiles: { ...profiles, character: { ...west, appearance: ['(black hair:1.2)'] } } })
  const source = api.simpleSceneWardrobe(result)
  const first = api.applyImageOutfitCorrections(result.payload.prompt, source, profiles, { character: ['red coat'] })
  const second = api.applyImageOutfitCorrections(first.prompt, first.scene, profiles, { character: ['purple jacket'] })
  const payload = api.buildPayload({ prompt: second.prompt, config: { ...config, novelaiBoxes: false } })
  const [a, b] = payload.parameters.characterPrompts
  assert.match(a.prompt, /blue dress/)
  assert.doesNotMatch(a.prompt, /jacket/)
  assert.match(b.prompt, /1.2::black hair::.*purple jacket.*source#hand book/)
  assert.doesNotMatch(b.prompt, /jeans|red coat|dress/)
  assert.deepEqual(second.scene.wardrobeSnapshot.character, ['purple jacket'])
  assert.deepEqual(source.wardrobeSnapshot.character, right.outfit)
  assert.throws(() => api.applyImageOutfitCorrections(first.prompt.replace('red coat', 'silk gown'), first.scene, profiles,
    { character: ['red shoes'] }), /changed or is ambiguous/)
})
test('negative preset is stable across repeat redraws', () => {
  let { payload } = draw(pair, { preset: { negativePrompt: 'motion blur' } })
  const expected = payload.negative_prompt
  assert.match(expected, /motion blur/)
  for (let i = 0; i < 3; i++) {
    payload = api.buildPayload({ prompt: payload.prompt, negativePrompt: payload.negative_prompt, config })
    assert.equal(payload.negative_prompt, expected)
  }
})
test('four distinct positions stay distinct even when the parser returns them backwards', () => {
  const subjects = ['right', 'center-right', 'center-left', 'left'].map((position, i) => ({
    position, name: 'Guest ' + i, count: '1boy', outfit: ['coat ' + i],
  }))
  const { params, payload } = draw({ subjects })
  assert.match(payload.input, /^4boys/)
  assert.equal(params.use_coords, true)
  assert.equal(new Set(params.characterPrompts.map(c => c.center.x)).size, 4)
  params.characterPrompts.forEach((c, index) => assert.match(c.prompt, new RegExp('coat ' + (3 - index))))
})
test('saved character repeated under an alias cannot overwrite its own wardrobe', () => {
  const result = draw({ subjects: [right, { name: 'character', outfit: ['blue dress'] }] })
  assert.equal(result.subjects.length, 1)
  assert.deepEqual(result.memory.people['ref:character'].outfit, right.outfit)
})
test('same-name replacement sheets with different library IDs do not inherit outfits', () => {
  const memory = draw({ subjects: [right] }, { profiles: { character: { ...west, libraryId: 'old' } } }).memory
  const changed = draw({ subjects: [{ name: west.anchor }] }, { memory, profiles: { character: { ...west, libraryId: 'new' } } })
  assert.deepEqual(changed.subjects[0].outfit, west.defaultOutfit)
})
test('current clothing wins over a conflicting appearance tag without removing a separate layer', () => {
  const character = { ...west, appearance: ['black hair', 'red shirt', 'brown coat'] }
  const { prompt } = draw({ subjects: [right] }, { profiles: { character } })
  assert.doesNotMatch(prompt, /red shirt/)
  assert.match(prompt, /brown coat.*green shirt/)
})
test('non-Latin names stay distinct through memory and caption binding', () => {
  const { memory, payload } = draw({ subjects: [{ ...left, name: '明' }, { ...right, name: '美咲', count: '1girl' }],
    scene_summary: '明 waves to 美咲.' }, { profiles: {} })
  assert.deepEqual(Object.keys(memory.people), ['npc:明', 'npc:美咲'])
  assert.doesNotMatch(payload.input, /明|美咲/)
})
test('a first appearance in a detail shot keeps identity for the next scene', () => {
  const npc = { ...left, name: 'Tessa', appearance: ['silver hair', 'blue eyes', 'long hair'] }
  const detail = draw({ subjects: [npc], cutaway: 'detail', scene_summary: 'Tessa holds a book.' })
  assert.doesNotMatch(detail.prompt, /silver hair/)
  const normal = draw({ subjects: [{ name: npc.name }] }, { memory: detail.memory })
  assert.match(normal.prompt, /silver hair/)
  assert.match(normal.prompt, /blue dress/)
})
test('solo, scenery, explicit boxes and older V4.5 behavior', () => {
  const solo = draw({ subjects: [right] })
  assert.equal(solo.params.characterPrompts.length, 0)
  assert.doesNotMatch(solo.prompt, /\||Character/)
  assert.match(solo.prompt, /^1girl\b/)
  const boxed = draw({ subjects: [right] }, { config: { novelaiBoxes: true } })
  assert.equal(boxed.params.characterPrompts.length, 1)
  assert.equal(boxed.params.use_coords, false)
  const scenery = draw({ subjects: [], scene_summary: 'Rain falls on the empty platform.', setting: ['train station'] })
  assert.match(scenery.prompt, /no humans/)
  assert.equal(scenery.params.characterPrompts.length, 0)
  assert.match(draw(pair, { config: { model: 'nai-diffusion-4-5-full' } }).prompt, /\| girl/)
})
test('medium effort keeps its fixed sampler, steps and negative preset', () => {
  const { params } = draw(pair, { config: { model: 'nai-diffusion-5-full-medium', steps: 28, sampler: 'Euler' },
    preset: { negativePrompt: 'custom negative' } })
  assert.equal(params.steps, 14)
  assert.equal(params.sampler, 'k_euler_ancestral')
  assert.doesNotMatch(params.negative_prompt, /custom negative/)
})
test('default story parser requests a visible room only for NovelAI and respects a new scene card', () => {
  const memory = { ...empty(), setting: ['beach'] }
  const instruction = api.buildSimpleInstruction(profiles, memory, { location: 'railway', cast: [] }, { novelai: true })
  assert.match(instruction, /NovelAI/)
  assert.match(instruction, /"room":/)
  assert.doesNotMatch(instruction, /Anima|beach|outside scene_summary/)
  assert.doesNotMatch(api.buildSimpleInstruction(profiles, memory, null, {}), /"room":/)
})
test('selective reset and sheet edits do not clear unrelated people or chats', async () => {
  const a = draw().memory
  a.places.station = { name: 'Station', looks: ['steel roof'] }
  await api.writeSimpleCast('chatA', a)
  await api.writeSimpleCast('chatB', { ...empty(), people: { 'ref:character': { name: 'Other', ref: 'character', outfit: ['hat'] } } })
  await api.clearSimpleCast('chatA', 'ref:lee', 'people')
  let chat = await api.readSimpleCast('chatA')
  assert.equal(chat.people['ref:lee'], undefined)
  assert.ok(chat.setting.length && chat.places.station)
  await api.clearSimpleCast('chatA', 'station', 'places')
  chat = await api.readSimpleCast('chatA')
  assert.equal(chat.setting.length, 0)
  assert.equal(chat.places.station, undefined)
  assert.ok(chat.people['ref:character'].outfit.length)
  await api.syncSimpleCastOnSheetSave(west, 'west-id')
  assert.equal((await api.readSimpleCast('chatA')).people['ref:character'].outfit, undefined)
  assert.equal((await api.readSimpleCast('chatB')).people['ref:character'].outfit[0], 'hat')
  await assert.rejects(api.clearSimpleCast('chatB', '', 'people'), /Choose a memory/)
  assert.ok((await api.readSimpleCast('chatB')).people['ref:character'])
})
test('actual NovelAI transport sends only the intended request and accepts the final stream event', async () => {
  const { payload } = draw()
  let sent
  api.spindle.enclave = { get: () => 'stub', put() {}, delete() {} }
  api.spindle.cors = (url, options) => {
    assert.equal(url, 'https://image.novelai.net/ai/generate-image-stream')
    sent = JSON.parse(options.body)
    return { status: 200, body: 'data: {"event_type":"final","image":"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="}\n' }
  }
  const response = await api.generateNovelaiImages({}, payload, null, { userId: 'fixture' })
  assert.equal(response.mime, 'image/png')
  assert.deepEqual(Object.keys(sent).sort(), ['action', 'input', 'model', 'parameters'])
  assert.equal(sent.model, config.model)
  assert.equal(sent.parameters.v4_prompt.caption.char_captions.length, 2)
  assert.equal(sent.parameters.n_samples, 1)
  assert.equal(sent.parameters.seed, 12345)
})

test('two pictures from one scan carry the right wardrobe through generation, history and storage', async t => {
  const chatId = 'station-story'
  const target = { id: 'msg', content: 'Mira West passes the book to Mira Lee. Then Mira West walks to the train.' }
  const preset = api.storyPresetFor({ name: 'V5', config, storyQualityTags: 'painting (medium)' }, {})
  const settings = { mode: 'direct', maxImages: 2, maxSubjects: 2 }
  t.mock.method(api, 'getStoryProfiles', async () => profiles)
  t.mock.method(api, 'quietLLM', async (instruction, input) => {
    assert.match(instruction, /NovelAI/)
    assert.match(input, /Mira West passes the book/)
    return JSON.stringify({ images: [
      { ...pair, anchor: 'Mira West passes the book to Mira Lee' },
      { scene_summary: 'Mira West walks to the train.', anchor: 'Then Mira West walks to the train', subjects: [{ name: west.anchor }] },
    ] })
  })
  t.mock.method(api, 'placeGeneratedStoryImage', async () => {})
  api.spindle.images = { upload: async () => ({ id: 'mock', url: '/mock.png' }) }
  api.spindle.enclave = { get: () => 'stub', put() {}, delete() {} }
  const requests = []
  api.spindle.cors = (_, options) => {
    requests.push(JSON.parse(options.body))
    return { status: 200, body: 'data: {"event_type":"final","image":"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="}\n' }
  }
  const result = await api.runSimpleStoryScan({ userId: 'fixture', settings, preset, messages: [target], targetIndex: 0, target, chatId })
  assert.equal(result.processed, 2)
  assert.equal(requests.length, 2)
  assert.equal(requests[0].parameters.characterPrompts.length, 2)
  assert.match(requests[1].input, /train station.*black jeans/s)
  assert.doesNotMatch(requests[1].input, /blue dress|white hair/)
  const [solo, group] = await api.getHistory()
  assert.equal(group.scene.novelaiWardrobe[0].name, 'Mira Lee')
  assert.match(solo.prompt, /black jeans/)
  assert.deepEqual(structuredClone((await api.readSimpleCast(chatId)).people['ref:character'].outfit), right.outfit)
})
test('shared compiler still builds non-NovelAI story prompts', () => {
  const image = api.parseSimpleImages(JSON.stringify({ images: [pair] })).images[0]
  for (const promptStyle of ['anima', 'moss']) {
    const preset = { promptStyle, config: { renderBackend: 'drawthings' }, promptEnd: 'shared end' }
    const result = api.compileStoryImage(image, { preset, profiles, memory: empty() })
    assert.match(result.prompt, /black jeans/)
    assert.match(result.prompt, /blue dress/)
    assert.match(result.prompt, /shared end$/)
    assert.doesNotMatch(result.prompt, /Character \(|target#/)
  }
})
test('scene tags cannot repeat a person’s outfit, appearance or headcount', () => {
  const { payload, memory } = draw({ ...pair, setting: ['train station', 'green shirt', 'black hair', '1girl'] })
  assert.doesNotMatch(payload.input, /green shirt|black hair|1girl/)
  assert.deepEqual(memory.setting, ['train station'])
})
test('old inline text remains usable and an explicit inline preference round-trips', () => {
  const prompt = '2girls, train station\n| girl, blue dress\n| girl, green shirt'
  const payload = api.buildPayload({ prompt, config: { ...config, novelaiBoxes: true } })
  assert.equal(payload.input, '2girls, train station | girl, blue dress | girl, green shirt')
  assert.equal(payload.parameters.characterPrompts.length, 0)
  const saved = JSON.parse(JSON.stringify({ ...config, novelaiBoxes: false }))
  assert.match(draw(pair, { config: saved }).prompt, /\| girl/)
})
test('Spindle entry points, version and starter style match', () => {
  const manifest = require('../spindle.json')
  const frontend = fs.readFileSync(path.join(__dirname, '..', manifest.entry_frontend), 'utf8')
  assert.equal(manifest.version, require('../package.json').version)
  assert.equal(manifest.entry_backend, 'backend.js')
  assert.ok(frontend.includes("EXTENSION_VERSION = '" + manifest.version + "'"))
  const style = vm.runInNewContext('NOVELAI_DEFAULT_STYLE', api)
  assert.ok(frontend.includes("NOVELAI_DEFAULT_STYLE_UI = '" + style + "'"))
  assert.doesNotMatch(style, /backlighting|depth of field/)
})

test('a partial detail reply does not replace the complete wardrobe from the preceding shot', () => {
  const first = draw()
  const second = draw({ cutaway: 'detail', scene_summary: 'Mira West straightens a sleeve.',
    subjects: [{ name: west.anchor, outfit: ['green shirt'] }] }, { memory: first.memory })
  assert.deepEqual(second.memory.people['ref:character'].outfit, right.outfit)
  const next = draw({ subjects: [{ name: west.anchor }] }, { memory: second.memory })
  assert.match(next.prompt, /black jeans/)
})
test('a detailed gesture in the sentence does not generate three extra limb directions', () => {
  const actor = { ...right, pose: ["arm linked with another's arm", 'standing'] }
  const target = { ...left, name: 'Jules', count: '1boy', outfit: ['grey jacket'] }
  const result = draw({
    subjects: [actor, target], scene_summary: "Mira West links her arm through Jules's elbow.",
    relations: [{ actor: west.anchor, action: 'links arm through', target: 'Jules', target_part: 'elbow' }],
  })
  assert.match(result.payload.input, /links her arm through the man's elbow/i)
  assert.doesNotMatch(result.prompt, /#link|linked with/)
  assert.match(result.prompt, /standing/)
})
test('cropped prompts omit footwear but keep it available for the next full shot', () => {
  const character = { ...west, appearance: ['black hair', 'red toenail polish'] }
  const scene = { subjects: [{ ...right, outfit: ['green shirt', 'black jeans', 'yellow boots'] }] }
  const first = draw({ ...scene, framing: ['cowboy shot'] }, { profiles: { character } })
  assert.doesNotMatch(first.prompt, /boots|toenail/)
  const next = draw({ subjects: [{ name: west.anchor }], framing: ['full body'] }, { profiles: { character }, memory: first.memory })
  assert.match(next.prompt, /yellow boots/)
  assert.match(next.prompt, /toenail/)
})
test('the room describes visible landmarks once and guidance remains user-controlled', () => {
  const result = draw({ ...pair, setting: ['train station', 'iron arch', 'daylight'],
    room: 'An iron arch spans the platform.' }, { config: { guidance_scale: 14 } })
  assert.equal(result.params.scale, 14)
  assert.equal(result.payload.input.match(/iron arch/gi).length, 1)
  assert.match(result.payload.input, /train station, daylight/)
})
test('a repeated verb alone does not suppress a separate contact', () => {
  const result = draw({ ...pair, scene_summary: 'Mira West brushes dust off a shelf.',
    relations: [{ actor: west.anchor, action: 'brushes hand against', target: lee.anchor, target_part: 'arm' }] })
  assert.match(result.prompt, /source#brush hand/)
  assert.match(result.prompt, /target#brush hand/)
})

function comparisonFixture() {
  const recipe = { config: { ...config, guidance_scale: 12, width: 1216, height: 832, steps: 28, sampler: 'DPM++ 2M SDE' } }
  const { payload } = draw(pair, recipe)
  return { backend: 'novelai', recipe, images: [{ url: 'fixture-original' }], generationRequest: payload,
    prompt: payload.prompt, negativePrompt: payload.negative_prompt, seed: payload.seed }
}

test('guidance comparison changes only scale and saves a separate Studio image', async t => {
  const entry = comparisonFixture()
  const original = structuredClone(entry)
  const preview = api.historyPreview(entry)
  assert.equal(preview.compareFromCfg, 12)
  assert.equal(preview.generationRequest, undefined)
  const requests = [], replies = []
  const host = api.spindle
  const restore = { ...host }
  const oldHistory = db['history.json']
  db['history.json'] = [entry]
  t.after(() => {
    db['history.json'] = oldHistory
    for (const key of Object.keys(host)) if (!(key in restore)) delete host[key]
    Object.assign(host, restore)
  })
  host.sendToFrontend = msg => replies.push(structuredClone(msg))
  host.enclave = { get: () => 'stub', put() {}, delete() {} }
  host.images = { upload: async () => ({ id: 'copy', url: 'fixture-copy' }) }
  host.cors = (url, options) => {
    requests.push(JSON.parse(options.body))
    return { status: 200, body: 'data: {"event_type":"final","image":"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="}\n' }
  }
  await host.receive({ type: 'compare_novelai_guidance', imageUrl: entry.images[0].url,
    seed: 1, config: {}, prompt: 'unrelated draft', enhance: { image: 'ignored' } }, 'fixture')
  const reply = replies.at(-1)
  assert.ok(reply.ok, reply.error)
  const { input, model, action, parameters } = entry.generationRequest
  assert.deepEqual(requests, [{ input, model, action, parameters: { ...parameters, scale: 5 } }])
  assert.equal(reply.history.length, 2)
  assert.equal(reply.entry.guidanceOriginal, 'fixture-original')
  assert.equal(reply.entry.recipe.config.guidance_scale, 5)
  assert.equal(reply.entry.origin, undefined)
  assert.deepEqual(db['history.json'][1], original)
})

test('guidance comparison rejects altered requests, unknown sources and out-of-range renders', () => {
  const entry = comparisonFixture()
  const url = entry.images[0].url
  for (const fields of [{ scale: 5 }, { steps: 29 }, { n_samples: 2 }, { width: 2048 }, { seed: -1 }]) {
    const other = structuredClone(entry)
    Object.assign(other.generationRequest.parameters, fields)
    assert.throws(() => api.guidanceComparison([other], url), /eligible/)
    assert.equal(api.historyPreview(other).compareFromCfg, undefined)
  }
  assert.throws(() => api.guidanceComparison([], url), /eligible/)
  assert.throws(() => api.guidanceComparison([{ ...entry, enhancedFrom: 'other' }], url), /eligible/)
  assert.throws(() => api.guidanceComparison([{ ...entry, prompt: 'changed' }], url), /reproduced/)
  assert.throws(() => api.guidanceComparison([{ ...entry, negativePrompt: 'changed' }], url), /reproduced/)
  assert.throws(() => api.guidanceComparison([...Array(79).fill({}), entry], url), /space/)
})

test('a new place does not force a wide NovelAI shot and retries omit rejected captions', () => {
  const story = api.buildSimpleInstruction(profiles, empty(), null, { novelai: true })
  assert.doesNotMatch(story, /frame it wide enough/)
  assert.match(story, /first visit, frame people for the action/)
  assert.match(api.buildSimpleInstruction(profiles, empty(), null, {}), /frame it wide enough/)
  const retry = api.novelaiRetryInstruction('2girls, watercolor\nfull body, from above, train station\nCharacter (left): red hat, bent leg', 1)
  assert.match(retry, /full body, from above/)
  assert.doesNotMatch(retry, /watercolor|station|red hat|bent leg/)
})
test('a conversation crop keeps hidden clothing and markings off camera even after outfit edits', () => {
  const character = { ...west, appearance: ['black hair', 'scar on leg', 'tattoo on ankle', 'small cheek scar'] }
  const scene = { ...pair, framing: ['upper body', 'front view'],
    subjects: [{ ...right, pose: ['standing', 'weight on one leg'], outfit: [...right.outfit, 'red sneakers'] }, left],
    relations: [...pair.relations, { actor: lee.anchor, action: 'taps', target: west.anchor, target_part: 'foot' }] }
  const result = draw(scene, { profiles: { ...profiles, character } })
  assert.match(result.prompt, /upper body/)
  assert.match(result.prompt, /small cheek scar.*green shirt.*standing.*source#hand book/)
  assert.doesNotMatch(result.prompt, /leg|ankle|foot|#tap|jeans|sneakers|full body/)
  const corrected = api.applyImageOutfitCorrections(result.prompt, api.simpleSceneWardrobe(result), profiles,
    { character: ['gold jacket', 'red jeans', 'brown shoes'] })
  assert.match(corrected.prompt, /gold jacket/)
  assert.doesNotMatch(corrected.prompt, /jeans|shoes/)
  assert.deepEqual(corrected.scene.wardrobeSnapshot.character, ['gold jacket', 'red jeans', 'brown shoes'])
  const next = draw({ subjects: [{ name: west.anchor }], framing: ['full body'] },
    { memory: result.memory, profiles: { ...profiles, character } })
  assert.match(next.prompt, /scar on leg.*tattoo on ankle.*black jeans.*red sneakers/)
})
test('mid-thigh views keep trousers and an intentional leg action stays visible', () => {
  const subjects = [{ ...right, pose: ['standing', 'weight on one leg'] }, left]
  const medium = draw({ ...pair, subjects, framing: ['cowboy shot'] })
  assert.match(medium.prompt, /black jeans/)
  assert.doesNotMatch(medium.prompt, /weight on one leg/)
  const action = { subjects, framing: ['full body'], scene_summary: 'Mira Lee checks Mira West’s ankle.',
    relations: [{ actor: lee.anchor, action: 'checks', target: west.anchor, target_part: 'ankle' }] }
  const result = draw(action)
  assert.match(result.prompt, /ankle/)
  assert.match(result.prompt, /standing/)
  assert.doesNotMatch(result.prompt, /weight on one leg/)
  assert.match(draw({ ...action, anchor: 'she balances on one leg' }).prompt, /weight on one leg/)
  assert.match(draw({ ...action, cutaway: 'detail', framing: ['close-up'] }).prompt, /ankle/)
})

test('group gazes use screen positions, independent of input order and shared first names', () => {
  const scene = { scene_summary: 'Mira West speaks to Mira Lee while Jules listens.',
    room: 'Soft light falls on the tiled wall above the bench.', setting: ['train station', 'evening'],
    subjects: [{ ...right, expression: ['looking at Mira Lee'] },
      { name: 'Jules', count: '1boy', position: 'center', pose: ['glancing at Mira West'] },
      { ...left, expression: ['looking at Mira West'] }] }
  const preset = { qualityTags: 'artist:sample', promptEnd: 'Warm painted shadows.' }
  const result = draw(scene, { preset })
  const [a, b, c] = result.params.characterPrompts.map(row => row.prompt)
  assert.match(a, /looking right, eye contact/)
  assert.match(b, /looking right/)
  assert.doesNotMatch(b, /eye contact/)
  assert.match(c, /looking left, eye contact/)
  assert.doesNotMatch(result.prompt, /looking at another|Mira|Jules/)
  assert.match(result.payload.input, /artist:sample.*tiled wall.*Warm painted shadows\./)
  assert.equal(result.payload.input.split(preset.promptEnd).length, 2)
  const inline = draw(scene, { config: { novelaiBoxes: false } })
  assert.match(inline.prompt, /looking right.*looking right.*looking left/s)
})
test('no invented gaze direction for unclear positions, POV or a glance at an object', () => {
  const observer = { name: 'Jules', count: '1boy', position: 'center', expression: ['looking at Mira West'] }
  const a = { ...right, expression: ["looking at Jules's watch"] }
  const scene = { subjects: [a, left, observer] }
  const rows = draw(scene).params.characterPrompts
  assert.doesNotMatch(rows[2].prompt, /eye contact|looking left/)
  assert.doesNotMatch(rows[1].prompt, /eye contact/)
  for (const image of [{ ...scene, framing: ['pov'] }, { ...scene, framing: ['from behind'] },
    { subjects: [a, left, { ...observer, position: '' }] },
    { subjects: [a, left, { ...observer, position: 'background' }] }]) {
    assert.doesNotMatch(draw(image).prompt, /looking (left|right)/)
  }
})
test('NovelAI group instructions keep incidental room details separate from the action', () => {
  const instruction = api.buildSimpleInstruction(profiles, empty(), null, { novelai: true })
  assert.match(instruction, /two or three features/)
  assert.match(instruction, /looking at \[full name\]/)
  assert.match(instruction, /Keep objects that people use/)
  assert.doesNotMatch(instruction, /3-6 short place and lighting tags/)
  assert.doesNotMatch(api.buildSimpleInstruction(profiles, empty(), null, {}), /two or three features/)
})

// Exercise the actual panel message handlers with a fresh store for each story.
function castFixture() {
  const members = [
    { id: 'west', name: west.anchor, profile: { anchor: west.anchor, countTag: '1girl', appearanceTags: 'black hair' } },
    { id: 'lee', name: lee.anchor, profile: { anchor: lee.anchor, countTag: '1girl', appearanceTags: 'white hair',
      declaredByStory: true, declaredInChat: 'one' } },
  ]
  const store = {
    'characters.json': members,
    'casts.json': [{ id: 'shared', name: 'Train', characterLibraryId: 'west', characterProfile: members[0].profile,
      characterTags: 'old tags', personaProfile: { anchor: 'Sam', countTag: '1boy' }, castLibraryIds: ['lee'] }],
    'chat_cast.json': { one: 'shared', two: 'shared' },
    'settings.json': { activePreset: 'Art', chatLeads: false, autoCharTags: false },
    'presets.json': [{ name: 'Art' }],
    'scene_memory.json': { 'one::cast:shared': { outfits: { character: ['hat'], mira_lee: ['coat'] } } },
    'simple_cast.json': { one: { people: {
      'ref:mira_lee': { name: lee.anchor, libraryId: 'lee', ref: 'mira_lee' },
      'ref:character': { name: west.anchor, libraryId: 'west', ref: 'character' },
    } }, two: { people: { 'ref:mira_lee': { name: lee.anchor, libraryId: 'lee' } } } },
  }
  const replies = []
  const host = { ...api.spindle, storage: {
    async getJson(key, options) { return structuredClone(store[key] ?? options.fallback) },
    async setJson(key, value) { store[key] = structuredClone(value) },
  }, chats: { async get(id) { return { id, characterId: 'story-' + id } } },
  sendToFrontend(message) { replies.push(structuredClone(message)) } }
  const runtime = { spindle: host, setTimeout, clearTimeout, Buffer }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../backend.js'), 'utf8'), runtime)
  async function send(type, payload, expectError = false) {
    await host.receive({ type, ...payload }, 'fixture')
    const result = replies.pop()
    assert.equal(result.ok, !expectError, result.error)
    return result
  }
  const wardrobe = (args = {}) => send('wardrobe', { chatId: 'one', ...args })
  return { store, host, runtime, send, wardrobe }
}

test('remove and re-add a declared character in one shared chat, even after rescanning', async () => {
  const { store, runtime, wardrobe } = castFixture()
  const original = structuredClone(store['characters.json'])
  const result = await wardrobe({ remove: ['lee'] })
  assert.deepEqual(result.removed, ['lee'])
  assert.deepEqual(store['characters.json'], original)
  assert.deepEqual(result.rows.filter(row => !row.orphan).map(row => row.name), [west.anchor, 'Sam'])
  assert.equal(result.rows.find(row => row.id === 'west').tags, 'hat')
  assert.equal(store['chat_cast.json'].two, 'shared')
  assert.notEqual(store['chat_cast.json'].one, 'shared')
  assert.ok((await wardrobe({ chatId: 'two' })).rows.some(row => row.id === 'lee'))
  assert.deepEqual(Object.keys(store['simple_cast.json'].one.people), ['ref:character'])
  assert.ok(store['simple_cast.json'].two.people['ref:mira_lee'])
  const declaration = { content: '[LUMICAST]{"name":"Mira Lee","tags":"white hair"}[/LUMICAST]' }
  assert.equal(runtime.extractCastDeclarations(declaration.content).length, 1)
  await runtime.absorbCastDeclarations([declaration], null, {}, 'one')
  assert.ok(!(await wardrobe()).rows.some(row => row.id === 'lee'))
  assert.ok((await wardrobe({ add: 'lee' })).rows.some(row => row.id === 'lee'))
})

test('remove saved lead with no preset and never revive a deleted profile snapshot', async () => {
  const { store, wardrobe, send } = castFixture()
  store['presets.json'] = []
  const result = await wardrobe({ remove: ['west'] })
  assert.ok(!result.rows.some(row => row.name === west.anchor))
  assert.ok(result.rows.some(row => row.id === 'lee'))
  assert.equal(store['characters.json'].length, 2)
  store['characters.json'].shift() // deletion made with an older release
  assert.ok(!(await wardrobe({ chatId: 'two' })).rows.some(row => row.name === west.anchor))
  const casts = await send('casts', { chatId: 'two' })
  assert.equal(casts.casts.find(c => c.id === 'shared').character, '')
})

test('permanent deletion removes links and snapshots from every cast and preserves unrelated people', async () => {
  const { store, wardrobe, send } = castFixture()
  store['casts.json'].push({ id: 'unused', castLibraryIds: ['lee', 'west'] })
  await send('delete_character', { id: 'west' })
  const [saved, other] = store['casts.json']
  assert.equal(saved.characterLibraryId, '')
  assert.equal(saved.characterProfile, null)
  assert.equal(saved.characterTags, '')
  assert.deepEqual(other.castLibraryIds, ['lee'])
  assert.ok((await wardrobe()).rows.some(row => row.name === 'Sam'))
  assert.deepEqual(store['characters.json'].map(p => p.id), ['lee'])
})

test('Library story removal survives declared origin and preserves another story and its link', async () => {
  const { store, send, wardrobe } = castFixture()
  store['characters.json'][1].storyLink = { cardId: 'story-two' }
  for (const id of ['lee', 'west']) {
    const { stories } = await send('library_link', { id, kind: 'character', fromKey: 'story-one', storyKey: '' })
    assert.ok(!stories.find(s => s.key === 'story-one')?.characters.includes(id))
    assert.ok(stories.find(s => s.key === 'story-two').characters.includes(id))
  }
  assert.equal(store['characters.json'][1].storyLink.cardId, 'story-two')
  assert.ok(!(await wardrobe()).rows.some(row => row.id))
  assert.equal((await wardrobe({ chatId: 'two' })).rows.filter(row => row.id).length, 2)
})

test('a host lead can be hidden locally and restored without altering the host or persona', async () => {
  const { store, host, wardrobe } = castFixture()
  store['settings.json'].chatLeads = true
  host.characters = { async get(id) { return { id, name: lee.anchor, imageTags: 'white hair' } } }
  assert.equal((await wardrobe()).rows[0].id, 'lee')
  assert.ok(!(await wardrobe({ remove: ['lee'] })).rows.some(row => row.name === lee.anchor))
  assert.ok((await wardrobe({ add: 'lee' })).rows.some(row => row.name === lee.anchor))
  host.characters = { async get(id) { return { id, name: 'New Lead', imageTags: 'glasses' } } }
  const lead = (await wardrobe()).rows[0]
  assert.equal(lead.leadAnchor, 'New Lead')
  const hidden = await wardrobe({ hideLead: lead.leadAnchor })
  assert.ok(!hidden.rows.some(row => row.name === 'New Lead'))
  assert.ok(hidden.rows.some(row => row.name === 'Sam'))
  assert.equal((await wardrobe({ restoreLead: true })).rows[0].name, 'New Lead')
})

test('missing chat and stale cast changes fail without a write', async () => {
  const { store, send } = castFixture()
  const before = structuredClone(store['casts.json'])
  await send('wardrobe', { remove: ['west'] }, true)
  await send('wardrobe', { chatId: 'one', remove: ['unknown'] }, true)
  assert.deepEqual(store['casts.json'], before)
})

test('old deleted IDs do not use the twelve cast slots or appear as saved people', async () => {
  const { store, send, wardrobe } = castFixture()
  store['characters.json'].pop()
  store['casts.json'][0].castLibraryIds = Array.from({ length: 12 }, (_, i) => 'missing-' + i)
  store['characters.json'].push({ id: 'live', name: 'Lou', profile: { anchor: 'Lou', appearanceTags: 'glasses' } })
  assert.ok((await wardrobe({ add: 'live' })).rows.some(row => row.id === 'live'))
  const memory = await send('simple_memory_get', { chatId: 'one' })
  assert.deepEqual(memory.people.map(p => p.libraryId), ['west'])
  const { stories } = await send('library_stories', {})
  assert.deepEqual(stories.find(s => s.key === 'story-one').characters.sort(), ['live', 'west'])
})

test('story-wide removal keeps same-story chats together and spares a third chat', async () => {
  const { host, store, send, wardrobe } = castFixture()
  store['chat_cast.json'].three = 'shared'
  host.chats.get = async id => ({ id, characterId: id === 'three' ? 'other' : 'train' })
  await send('library_link', { id: 'lee', kind: 'character', fromKey: 'train', storyKey: '' })
  const { one, two, three } = store['chat_cast.json']
  assert.equal(one, two)
  assert.notEqual(one, three)
  assert.ok(!(await wardrobe({ chatId: 'two' })).rows.some(row => row.id === 'lee'))
  assert.ok((await wardrobe({ chatId: 'three' })).rows.some(row => row.id === 'lee'))
  assert.deepEqual(store['simple_cast.json'].two.people, {})
})

test('swapping a story-created sheet keeps both sheets and the original shared cast', async () => {
  const { store, wardrobe } = castFixture()
  store['characters.json'].push({ id: 'live', name: 'Lou', profile: { anchor: 'Lou', appearanceTags: 'glasses' } })
  const changed = await wardrobe({ replace: { from: 'lee', to: 'live' } })
  assert.ok(changed.rows.some(row => row.id === 'live'))
  assert.ok(!changed.rows.some(row => row.id === 'lee'))
  assert.equal(store['characters.json'].length, 3)
  assert.ok((await wardrobe({ chatId: 'two' })).rows.some(row => row.id === 'lee'))
})

test('NovelAI binds IDs from the offered cast before restoring withheld people and sorting boxes', () => {
  const extra = sheet('Nora', 'nora', ['purple hair'], [])
  const offered = { character: west, cast: [lee] }
  const full = { character: west, cast: [extra, lee] }
  const instruction = api.buildSimpleInstruction(offered, empty(), null, { novelai: true })
  assert.match(instruction, /\[C1\] Mira West/)
  assert.match(instruction, /\[C2\] Mira Lee/)
  assert.match(instruction, /"cast_id"/)
  const scene = { ...pair, subjects: [{ ...right, name: 'Mira', cast_id: 'C1' }, { ...left, name: 'Mira', cast_id: 'C2' }],
    relations: [{ actor: 'C2', action: 'hands book to', target: 'C1' }] }
  const parsed = api.parseSimpleImages(JSON.stringify({ images: [scene] }), 1, 5, true, offered)
  const result = api.compileStoryImage(parsed.images[0], { profiles: full, memory: empty(), preset: { config } })
  const payload = api.buildPayload({ ...result, config })
  const [a, b] = payload.parameters.characterPrompts
  assert.match(a.prompt, /white hair.*blue dress.*source#hand book/)
  assert.match(b.prompt, /black hair.*green shirt.*target#hand book/)
  assert.doesNotMatch(result.prompt, /\bC[12]\b|Mira|purple hair/)
  assert.deepEqual(Array.from(result.novelaiWardrobe, row => row.ref), ['lee', 'character'])
})

test('a duplicate ID never duplicates a saved person, and conflicting names do not exchange bodies', () => {
  const wrong = draw({ subjects: [{ ...right, cast_id: 'C2' }, { ...left, cast_id: 'C1' }] })
  assert.match(wrong.params.characterPrompts[0].prompt, /white hair.*blue dress/)
  assert.match(wrong.params.characterPrompts[1].prompt, /black hair.*green shirt/)
  const twice = draw({ subjects: [{ ...right, cast_id: 'C1' }, { ...right, cast_id: 'C1', position: 'left' }] })
  assert.equal(twice.subjects.length, 1)
  assert.doesNotMatch(twice.prompt, /\bC1\b/)
})

test('one raised knee or foot reveals clothes only for its owner, including on outfit correction', () => {
  const observer = { name: 'Jules', position: 'center', count: '1boy', appearance: ['scar on leg'], outfit: ['white shirt', 'tan shorts'] }
  const subjects = [{ ...right, outfit: ['green shirt', 'black jeans', 'yellow boots'] }, observer, left]
  const scene = { subjects, camera: { shot: 'upper body', view: 'eye level' }, scene_summary: 'Mira West raises her hand while Jules speaks.' }
  const baseline = draw(scene)
  const raised = draw({ ...scene, scene_summary: scene.scene_summary.replace('hand', 'knee') })
  assert.deepEqual(raised.params.characterPrompts.slice(0, 2), baseline.params.characterPrompts.slice(0, 2))
  assert.match(raised.params.characterPrompts[2].prompt, /black jeans/)
  assert.doesNotMatch(raised.prompt, /boots|scar|shorts|full body/)
  assert.match(raised.payload.input, /upper body, eye level/)
  const corrected = api.applyImageOutfitCorrections(raised.prompt, api.simpleSceneWardrobe(raised), profiles,
    { character: ['pink shirt', 'blue jeans', 'red shoes'] })
  assert.match(corrected.prompt, /blue jeans/)
  assert.doesNotMatch(corrected.prompt, /shoes/)
  assert.deepEqual(raised.memory.people['ref:character'].outfit, subjects[0].outfit)
  const foot = draw({ ...scene, subjects: [{ ...subjects[0], visible_lower: 'foot' }, ...subjects.slice(1)] })
  assert.match(foot.params.characterPrompts[2].prompt, /black jeans.*yellow boots/)
  assert.doesNotMatch(foot.prompt, /scar|shorts|full body/)
  assert.doesNotMatch(draw({ ...scene, scene_summary: 'Mira West stands three feet from Jules.' }).prompt, /jeans|boots|shorts|full body/)
  assert.doesNotMatch(draw({ ...scene, camera: { shot: 'portrait' }, subjects: [{ ...subjects[0], visible_lower: 'foot' }] }).prompt, /boots|jeans/)
})

test('camera, room and portable props have distinct destinations and do not leak into the next scene', () => {
  const scene = { ...pair, subjects: [{ ...right, cast_id: 'C1' }, { ...left, cast_id: 'C2' }],
    camera: { shot: 'upper body', view: 'front view' }, framing: ['wide shot', 'from behind'],
    room: 'Oak cabinets run above a long counter.', background: ['oak cabinets', 'tiled wall'],
    setting: ['kitchen', 'daylight', 'brass key'], things: [{ name: 'Key', owner: 'C2', looks: ['brass key', 'green ribbon'] }] }
  const out = draw(scene)
  assert.match(out.payload.input, /upper body, front view.*kitchen.*tiled wall.*Oak cabinets/i)
  assert.equal(out.payload.input.match(/oak cabinets/ig).length, 1)
  assert.doesNotMatch(out.payload.input, /wide shot|behind|brass key|ribbon/)
  assert.match(out.params.characterPrompts[0].prompt, /brass key, green ribbon/)
  assert.doesNotMatch(out.params.characterPrompts[1].prompt, /key|ribbon/)
  const next = draw({ subjects: [right], camera: { shot: 'portrait', view: 'two people at a desk' } }, { memory: out.memory })
  assert.doesNotMatch(next.prompt, /key|ribbon|tiled wall|desk/)
  assert.match(next.prompt, /portrait/)
})

test('compact captions protect locks, weights, sheet data, artist mix and shared ending', () => {
  const character = { ...west, identityTags: 'freckles', appearance: ['brown hair', 'streaked hair',
    'chestnut hair with caramel highlights', 'brown eyes', 'warm hazel eyes', '1.2::eyebrows::', 'brown hair ribbon',
    'curvy', 'hourglass figure with small waist', 'narrow waist'] }
  const saved = structuredClone(character)
  const preset = { qualityTags: '0.6::artist:one::, artist:two', promptEnd: 'Crisp lines and painted shadows.' }
  const result = draw(pair, { profiles: { ...profiles, character }, preset })
  const caption = result.params.characterPrompts[1].prompt
  assert.match(caption, /freckles.*chestnut hair with caramel highlights.*warm hazel eyes.*1\.2::eyebrows::.*brown hair ribbon/)
  assert.doesNotMatch(caption, /brown hair,|streaked hair|brown eyes|curvy|narrow waist/)
  assert.deepEqual(character, saved)
  for (const text of [preset.qualityTags, preset.promptEnd]) assert.equal(result.payload.input.split(text).length, 2)
  assert.ok(result.payload.input.endsWith(preset.promptEnd))
})

test('sheet exclusions follow sorted boxes in positive and negative coordinates, even on redraw', () => {
  const character = { ...west, novelaiNegative: 'glasses, (braid:1.2)' }
  const cast = [{ ...lee, novelaiNegative: 'green coat' }]
  const options = { profiles: { character, cast }, preset: { negativePrompt: 'blur' } }
  const result = draw(pair, options)
  const verify = request => {
    const p = request.parameters
    assert.doesNotMatch(request.input + p.negative_prompt, /green coat|glasses|Character negative/)
    assert.deepEqual(Array.from(p.characterPrompts, c => c.uc), ['green coat', 'glasses, 1.2::braid::'])
    for (const [index, row] of p.characterPrompts.entries()) {
      assert.equal(p.v4_negative_prompt.caption.char_captions[index].char_caption, row.uc)
      assert.equal(p.v4_negative_prompt.caption.char_captions[index].centers[0].x, row.center.x)
      assert.doesNotMatch(row.prompt, /green coat|glasses/)
    }
  }
  verify(result.payload)
  const edit = api.applyImageOutfitCorrections(result.payload.prompt, api.simpleSceneWardrobe(result), options.profiles,
    { character: ['yellow shirt'] })
  verify(api.buildPayload({ prompt: edit.prompt, config }))
  assert.equal(draw({ subjects: [right] }, options).params.characterPrompts[0].uc, 'glasses, 1.2::braid::')
  for (const cfg of [{ novelaiBoxes: false }, { model: 'nai-diffusion-5-full-medium' }]) {
    const limited = draw(pair, { ...options, config: cfg })
    assert.doesNotMatch(limited.prompt + limited.params.negative_prompt, /green coat|glasses|Character negative/)
    assert.ok(limited.params.characterPrompts.every(c => !c.uc))
  }
})

test('scenery preserves NovelAI artist weights and the shared prompt ending', () => {
  const preset = { qualityTags: '0.6::artist:one::, artist:two, defined nose', promptEnd: 'Fine lines.' }
  const result = draw({ subjects: [], scene_summary: 'A platform stands empty.', setting: ['train station'],
    camera: { shot: 'wide shot', view: 'from above' } }, { preset })
  assert.match(result.payload.input, /0\.6::artist:one::, artist:two.*wide shot, from above.*Fine lines\.$/s)
  assert.doesNotMatch(result.payload.input, /defined nose/)
  const instruction = api.buildSimpleInstruction(profiles, empty(), null, { novelai: true, scenery: true })
  assert.match(instruction, /"camera":/)
  assert.doesNotMatch(instruction, /"framing":/)
})

test('a new full name with a copied ID cannot inherit an existing sheet or its negatives', () => {
  const result = draw({ subjects: [{ name: 'Mira Park', cast_id: 'C1', count: '1girl', appearance: ['orange hair'] }] },
    { profiles: { character: { ...west, novelaiNegative: 'headband' } } })
  assert.match(result.prompt, /orange hair/)
  assert.doesNotMatch(result.prompt, /black hair|headband|amber eyes|C1/)
})

test('saved sheet exclusions survive normalization and are never sent as parser instructions', async () => {
  const { wardrobe, store, send, runtime } = castFixture()
  const sheet = store['characters.json'][0]
  await send('save_character', { ...sheet, profile: { ...sheet.profile, novelaiNegative: 'braids,\nblack glasses' } })
  const { rows } = await wardrobe()
  assert.ok(rows.some(row => row.id === 'west'))
  const profiles = await runtime.getStoryProfiles({}, store['settings.json'], 'fixture', 'one')
  assert.equal(profiles.character.novelaiNegative, 'braids, black glasses')
  assert.doesNotMatch(runtime.buildSimpleInstruction(profiles, empty(), null, { novelai: true }), /braids, black glasses/)
})
