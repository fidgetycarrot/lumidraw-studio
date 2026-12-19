// Lumi Studio — frontend
// Injects a launcher button + studio panel styled with Lumiverse theme
// variables. All traffic goes through the backend module.

  const EXTENSION_VERSION = '1.49.0'

function lumidrawSimTrackerSummary(reference) {
  const d = reference && reference.diagnostic
  if (!d) return 'SimTracker: no connection diagnostic recorded by this run.'
  const current = (d.records || []).some(row => row.messageId === d.messageId)
  if (d.status === 'connected') return `SimTracker: connected · ${d.suppliedFields} fields offered for story validation · ${current ? 'current reply + available earlier record' : 'earlier record only; no current tracker output found (pending, rejected, or not run)'}. Saved identities protected.`
  if (d.status === 'connected-no-supported-fields') return 'SimTracker: record found, but its quotes could not be verified in the available story. Normal Lumi Studio processing continued.'
  if (d.status === 'source-changed') return 'SimTracker: story changed during the read; tracker reference discarded.'
  return 'SimTracker: no usable matching record · normal Lumi Studio processing continued. See the diagnostic report for details.'
}

console.log(`[Lumi Studio] frontend module imported v${EXTENSION_VERSION}`)


function lumidrawTroubleshootingHtml(report, imageData = '') {
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const image = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(imageData)
    ? '<img alt="Selected generated image" src="' + imageData + '">' : ''
  const highlights = report.diagnosticSummary && report.diagnosticSummary.highlights || []
  const summary = highlights.length ? '<h2>What happened</h2><ul>' + highlights.map(line => '<li>' + escape(line) + '</li>').join('') + '</ul>' : ''
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">' +
    '<title>Lumi Studio troubleshooting report</title><style>body{font:16px system-ui;margin:24px;max-width:1100px}img{max-width:100%;max-height:900px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}</style></head><body>' +
    '<h1>Lumi Studio troubleshooting report</h1><p>Private report. Contains prompts and may include story text. Nothing was uploaded automatically.</p>' +
    image + summary + '<h2>Diagnostic data</h2><pre>' + escape(JSON.stringify(report, null, 2)) + '</pre></body></html>'
}

function lumidrawClaritySummary(review) {
  if (!review) return []
  return [
    'Final wording review: ' + (review.status || 'not recorded') + ' · ' + (review.mode || 'unknown mode'),
    'Wording: ' + (review.changesApplied ? 'applied ' + (review.selectedVariant || 'a supported alternative') : 'outgoing prompt retained'),
    ...(review.protectedTagsUnchanged === true ? ['Protected: rendered tags, counts, per-character clothing and props, negative prompt unchanged.'] : []),
    ...(review.elapsedMs != null ? ['Review time: ' + review.elapsedMs + ' ms · ' + Number(review.requestCount || 0) +
      ' request(s)' + (review.sharedBatch ? ' shared across this image batch' : '') + (review.cacheHit ? ' · cached result' : '')] : []),
    ...(review.issues || []).map(issue => 'Wording note: ' + (typeof issue === 'string' ? issue : issue.reason || issue.detail || issue.kind || JSON.stringify(issue))),
  ]
}

function lumidrawContinuityStatus(continuity) {
  if (!continuity) return { tone: '', text: 'Story memory: waiting for this chat’s continuity status. Active Jev planning tracks outfits and locations automatically; no routine Sync is needed.' }
  const state = String(continuity.status || 'pending')
  if (state === 'manual-corrected') return { tone: 'good', text: 'Manual story correction saved — later story messages can update it normally.' }
  if (['ok', 'updated', 'complete'].includes(state)) return { tone: 'good', text: 'Story memory updated — outfits and location follow the whole message, independently of its images.' }
  const diagnostics = continuity.diagnostics || {}
  const detail = diagnostics.reason || (diagnostics.issues || [])[0] || ''
  if (state === 'partial') return { tone: 'err', text: 'Story memory partially updated — some facts remain uncertain. Confirmed details are kept; conflicting clothing may be marked unknown. Review wardrobe is available if you need to resolve it.' + (detail ? ' ' + detail : '') }
  return { tone: 'err', text: 'Story memory pending — established details are retained; it is not confirmed up to date yet.' + (detail ? ' ' + detail : '') }
}

// A random version-4 UUID without the crypto library (1.27.1): Lumiverse is
// blocking it for extensions, and it fails when Lumiverse is opened remotely
// over plain http.
function makeId() {
  const hex = '0123456789abcdef'
  let out = ''
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) { out += '-'; continue }
    if (i === 14) { out += '4'; continue }
    const r = (Math.random() * 16) | 0
    out += hex[i === 19 ? (r & 3) | 8 : r]
  }
  return out
}

// Lumiverse serves its own cached image tiers from the same canonical image
// URL. Keep the original URL in Lumi Studio's state and alter only display URLs.
function lumidrawImageVariantUrl(value, tier, enabled = true) {
  const raw = String(value || '').trim()
  if (!enabled || (tier !== 'sm' && tier !== 'lg') || !raw) return raw
  const match = raw.match(/^((?:https?:\/\/[^/?#]+)?\/api\/v1\/images\/[^/?#]+)(\?[^#]*)?(#.*)?$/i)
  if (!match) return raw
  const query = String(match[2] || '').replace(/^\?/, '')
  const kept = query.split('&').filter(Boolean).filter((part) => {
    try { return decodeURIComponent(part.split('=')[0] || '').toLowerCase() !== 'size' } catch { return true }
  })
  kept.push(`size=${tier}`)
  return `${match[1]}?${kept.join('&')}${match[3] || ''}`
}

function makeBootstrapLauncher() {
  const id = 'lumidraw-bootstrap-launcher'
  const stale = document.getElementById(id)
  if (stale) { try { stale.remove() } catch { /* ignore */ } }
  const button = document.createElement('button')
  button.id = id
  button.type = 'button'
  button.title = `Lumi Studio v${EXTENSION_VERSION} — starting…`
  button.setAttribute('aria-label', `Lumi Studio v${EXTENSION_VERSION}`)
  button.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"></rect><circle cx="9" cy="9" r="1.8"></circle><path d="M21 15.5l-4.2-4.2a1.6 1.6 0 0 0-2.3 0L6 20"></path></svg>'
  // This is intentionally raw DOM + inline CSS. It exists BEFORE any Spindle DOM
  // API call, so a permission/API/startup failure can never make Lumi Studio wholly
  // inaccessible again. Once normal setup succeeds it is removed.
  button.style.cssText = [
    'position:fixed','right:16px','bottom:88px','z-index:2147483000',
    'width:58px','height:58px','border-radius:16px','display:flex',
    'align-items:center','justify-content:center','background:#262833',
    'border:1px solid #515564','color:#eceef4','cursor:pointer',
    'box-shadow:0 2px 12px rgba(0,0,0,.38)','padding:0'
  ].join(';')
  let startupError = ''
  const click = () => {
    const panel = document.querySelector('.ld-panel')
    if (panel) {
      panel.classList.toggle('ld-open')
      panel.style.display = panel.classList.contains('ld-open') ? 'flex' : ''
      return
    }
    const detail = startupError || 'The frontend setup function started, but the full Lumi Studio panel has not mounted yet.'
    window.alert(`Lumi Studio v${EXTENSION_VERSION} startup diagnostic:

${detail}`)
  }
  button.addEventListener('click', click)
  const host = document.body || document.documentElement
  if (!host) throw new Error('document root is unavailable during Lumi Studio setup')
  host.appendChild(button)
  return {
    button,
    fail(error) {
      startupError = error && error.stack ? String(error.stack) : String(error && error.message ? error.message : error || 'Unknown startup error')
      button.style.background = '#6d2832'
      button.title = `Lumi Studio v${EXTENSION_VERSION} startup failed — click for details`
      button.setAttribute('aria-label', `Lumi Studio v${EXTENSION_VERSION} startup failed — click for details`)
    },
    remove() {
      button.removeEventListener('click', click)
      try { button.remove() } catch { /* ignore */ }
    },
  }
}

export function setup(ctx) {
  // First executable UI action. If this button never appears, Lumiverse did not
  // import/call this frontend at all; that distinguishes loader failures from
  // runtime failures without needing DevTools.
  const bootstrap = makeBootstrapLauncher()
  console.log('[Lumi Studio] setup called. ctx keys:', ctx ? Object.keys(ctx) : ctx)
  if (ctx && ctx.dom) console.log('[Lumi Studio] ctx.dom keys:', Object.keys(ctx.dom))
  try {
    const cleanup = realSetup(ctx)
    console.log('[Lumi Studio] setup finished — launcher should be visible bottom-right')
    bootstrap.remove()
    return () => {
      try { if (typeof cleanup === 'function') cleanup() } finally { bootstrap.remove() }
    }
  } catch (err) {
    console.error('[Lumi Studio] setup crashed:', err)
    bootstrap.fail(err)
    return () => bootstrap.remove()
  }
}

export default setup

function realSetup(ctx) {
  // Lumiverse can occasionally re-run an extension setup while the previous
  // DOM is still mounted. Two pixel-identical panels stacked together cause
  // unstable hover/click hit-testing, especially in Safari. Keep one live UI.
  const INSTANCE_KEY = '__lumidrawStudioLiveInstance'
  const priorInstance = window[INSTANCE_KEY]
  if (priorInstance) {
    const priorPanelLive = !!(priorInstance.panel && priorInstance.panel.isConnected)
    const priorLauncherLive = !!(priorInstance.launcher && priorInstance.launcher.isConnected)

    // Newer Lumi Studio instances keep their own teardown handle. When Lumiverse
    // hot-reloads a different version, use it instead of stacking two copies of
    // the app on top of each other. 1.3.7 and earlier did not expose this handle.
    if ((priorPanelLive || priorLauncherLive) && typeof priorInstance.cleanup === 'function' &&
        priorInstance.version && priorInstance.version !== EXTENSION_VERSION) {
      console.warn(`[Lumi Studio] replacing live v${priorInstance.version} with v${EXTENSION_VERSION}`)
      try { priorInstance.cleanup() } catch (error) {
        console.warn('[Lumi Studio] prior-instance cleanup failed:', error && error.message ? error.message : error)
      }
      if (window[INSTANCE_KEY] === priorInstance) delete window[INSTANCE_KEY]
    } else if (priorPanelLive && priorLauncherLive) {
      console.warn('[Lumi Studio] duplicate setup ignored; existing UI is still mounted')
      return () => {}
    } else if (priorPanelLive && !priorLauncherLive) {
      // Lumiverse can replace an extension injection during a hot reload while
      // leaving another injected node connected. 1.3.7's guard checked only the
      // panel, so a missing launcher made the entire app inaccessible. Recover an
      // entry point for that still-live panel instead of stranding it. A full page
      // refresh will then load the new version normally.
      console.warn('[Lumi Studio] live panel found without its launcher; restoring launcher')
      const recovery = document.createElement('button')
      recovery.className = 'ld-launcher ld-launcher-recovery'
      recovery.title = 'Lumi Studio'
      recovery.setAttribute('aria-label', 'Lumi Studio')
      recovery.setAttribute('type', 'button')
      recovery.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"></rect><circle cx="9" cy="9" r="1.8"></circle><path d="M21 15.5l-4.2-4.2a1.6 1.6 0 0 0-2.3 0L6 20"></path></svg>'
      // Inline essentials make the rescue button usable even if the old style
      // injection was the node Lumiverse happened to discard.
      recovery.style.cssText = 'position:fixed;right:16px;bottom:88px;z-index:9000;width:58px;height:58px;border-radius:16px;display:flex;align-items:center;justify-content:center;cursor:pointer;'
      const reopen = () => {
        priorInstance.panel.classList.toggle('ld-open')
        if (priorInstance.panel.classList.contains('ld-open')) {
          priorInstance.panel.style.display = 'flex'
        } else {
          priorInstance.panel.style.display = ''
        }
      }
      recovery.addEventListener('click', reopen)
      document.body.appendChild(recovery)
      priorInstance.launcher = recovery
      priorInstance.recoveredLauncher = true
      return () => {
        recovery.removeEventListener('click', reopen)
        try { recovery.remove() } catch { /* ignore */ }
      }
    } else if (!priorPanelLive && priorLauncherLive) {
      // The inverse half-instance is useless; remove the orphan and let this
      // setup create a complete fresh UI.
      try { priorInstance.launcher.remove() } catch { /* ignore */ }
      if (window[INSTANCE_KEY] === priorInstance) delete window[INSTANCE_KEY]
    } else if (!priorPanelLive && !priorLauncherLive && window[INSTANCE_KEY] === priorInstance) {
      delete window[INSTANCE_KEY]
    }
  }
  // --- resilient DOM layer: prefer host helpers, fall back to document ---
  const injected = []
  const dom = {
    addStyle(css) {
      if (ctx.dom && typeof ctx.dom.addStyle === 'function') {
        try { return ctx.dom.addStyle(css) } catch (e) {
          // Current Lumiverse gates DOM helpers behind app_manipulation. A stale
          // permission grant must not abort Lumi Studio before it can explain itself.
          console.warn('[Lumi Studio] ctx.dom.addStyle failed, using document fallback:', e && e.message ? e.message : e)
        }
      }
      const el = document.createElement('style')
      el.setAttribute('data-lumidraw', '1')
      el.textContent = css
      document.head.appendChild(el)
      injected.push(el)
      return () => el.remove()
    },
    inject(target, html, position = 'beforeend') {
      if (ctx.dom && typeof ctx.dom.inject === 'function') {
        try { return ctx.dom.inject(target, html, position) } catch (e) {
          console.warn('[Lumi Studio] ctx.dom.inject failed, using document fallback:', e.message)
        }
      }
      const root = document.createElement('div')
      root.setAttribute('data-lumidraw', '1')
      root.innerHTML = html
      const parent = typeof target === 'string' ? document.querySelector(target) : target
      if (parent && typeof parent.insertAdjacentElement === 'function') {
        try { parent.insertAdjacentElement(position, root) } catch { parent.appendChild(root) }
      } else if (parent && typeof parent.appendChild === 'function') parent.appendChild(root)
      else document.body.appendChild(root)
      injected.push(root)
      return root
    },
    uninject(node) {
      if (!node) return
      if (ctx.dom && typeof ctx.dom.uninject === 'function') {
        try { ctx.dom.uninject(node); return } catch { /* fallback below */ }
      }
      try { node.remove() } catch { /* ignore */ }
    },
    query(sel) {
      if (ctx.dom && typeof ctx.dom.query === 'function') {
        try { const r = ctx.dom.query(sel); if (r) return r } catch { /* fall through */ }
      }
      return document.querySelector(sel)
    },
    queryAll(sel) {
      if (ctx.dom && typeof ctx.dom.queryAll === 'function') {
        try { const r = ctx.dom.queryAll(sel); if (r && r.length) return Array.from(r) } catch { /* fall through */ }
      }
      return Array.from(document.querySelectorAll(sel))
    },
    cleanup() {
      if (ctx.dom && typeof ctx.dom.cleanup === 'function') {
        try { ctx.dom.cleanup() } catch { /* ignore */ }
      }
      for (const el of injected) el.remove()
    },
  }

  // ------------------------------------------------------------------ state
  let settings = { host: '127.0.0.1', port: 7862 }
  let presets = []
  let personas = []
  let characters = []
  let places = []
  // url -> how many times its passage has been re-parsed this session
  const reparseAttempts = new Map()
  let libEditorKind = 'persona' // which library the shared editor is writing to
  let editorCastIds = []        // additional cast member ids in the open preset editor
  let history = []
  let storyDebug = null
  const storyContinuityByChat = new Map()
  let autoStatus = null
  let liveScanStatus = null
  let liveScanStatusAt = 0
  let scanRequestSequence = 0
  const retiredScanIds = new Set()
  // Live renderer frames are session-only display state, never story memory.
  let liveRendererPreview = null
  let previewNoticeTimer = null
  let previewStartedAt = 0
  let pendingRendererStatus = null
  let previewViewportDirty = false
  let previewDisposed = false
  const retiredPreviewIds = new Set()
  const wardrobeDiagnosticsByChat = new Map()
  let clickedChatImageUrl = ''
  let clickedChatPlacementId = ''
  let imagePlacements = []
  let imagePlacementChatId = ''
  let imagePlacementRefreshSeq = 0
  const imagePlacementMounts = new Map()
  const imagePlacementRenderKeys = new Map()
  const imagePlacementMountMessages = new Map()
  const imageLifecycleUnsubs = []
  const pendingImageMessageIds = new Set()
  const imageAttachRetryTimers = new Map()
  let lastSeenChatId = ''
  let scanElapsedTimer = null
  let activePreset = null   // name of selected preset
  // 1.25: presets per chat. Where the preset in use came from ('chat' = picked
  // in this chat, 'default' = the preset for chats without their own).
  let defaultPresetName = ''
  let presetSource = ''
  let personaEditorId = null
  let syncedConfig = null   // last synced/loaded config powering the form
  let draftConfig = null    // temporary workspace config for manual generation
  let draftDirty = false
  let draftSourceLabel = ''
  let catalog = { models: [], samplers: [], loras: [], source: 'memory', bridge: null, currentRecipe: null }
  let swarmCatalogData = { models: [], samplers: [], loras: [], schedulers: [], presets: [] }
  const rendererDrafts = {}
  let nanoCatalogData = { models: [], samplers: [], loras: [], schedulers: [], loaded: false }
  function usesSwarm(config) { return config && config.renderBackend === 'swarmui' }
  function usesNano(config) { return config && config.renderBackend === 'nanogpt' }
  function usesDtCloud(config) { return config && config.renderBackend === 'dtcloud' }
  // The 19-term MOSS negatives used before 1.21.2; a preset still holding one gets the short default.
  const MOSS_OLD_NEGATIVES = new Set(['worst quality, low quality, bad anatomy, extra limbs, text, watermark, signature, border, jpeg artifacts, cel shading, flat colors, cartoon, chibi, 3d, realistic, photorealistic, CGI, doll, plastic skin', 'worst quality, low quality, bad anatomy, extra limbs, text, watermark, signature, border, jpeg artifacts, cel shading, flat colors, cartoon, chibi, realistic, photorealistic'])
  // Draw Things cloud through the LS Cloud Helper (1.20). Draw Things' own
  // sampler names; the helper matches them to the cloud's list.
  const DT_CLOUD_MODEL = 'moss_image_sft_q8p.ckpt'
  // Draw Things' own MOSS entries (ModelZoo, Nov 2026). On the cloud the full
  // 8-bit files are the ones to use; the "S" files are smaller copies for Macs
  // short of memory. Any other Draw Things model name can still be typed.
  const dtCloudCatalog = { models: [
    { file: 'moss_image_sft_q8p.ckpt', name: 'MOSS Image SFT' },
    { file: 'moss_image_base_q8p.ckpt', name: 'MOSS Image Base' },
    { file: 'moss_image_sft_i8x.ckpt', name: 'MOSS Image SFT (8-bit S)' },
    { file: 'moss_image_sft_i4x.ckpt', name: 'MOSS Image SFT (4-bit S)' },
    { file: 'moss_image_base_i8x.ckpt', name: 'MOSS Image Base (8-bit S)' },
    { file: 'moss_image_base_i4x.ckpt', name: 'MOSS Image Base (4-bit S)' },
  ], loras: [], schedulers: [],
    samplers: ['Euler A Trailing', 'Euler A', 'Euler', 'DPM++ 2M Karras', 'DPM++ 2M', 'DPM++ SDE Karras', 'DPM++ SDE',
      'DPM++ 2M SDE Karras', 'DPM++ 2M SDE', 'DPM++ 3M SDE Karras', 'DPM++ 3M SDE', 'DPM++ 2S A Karras', 'DPM++ 2S A',
      'DDIM', 'UniPC', 'UniPC Trailing', 'DDIM Trailing', 'LCM', 'TCD', 'DPM++ 2M AYS', 'Euler A AYS'] }
  // NovelAI (1.23). The same lists and starting style as backend.js.
  function usesNovelai(config) { return config && config.renderBackend === 'novelai' }
  const NOVELAI_MODEL = 'nai-diffusion-5-full'
  const novelaiCatalog = { models: [
    { file: 'nai-diffusion-5-full', name: 'V5 Full (High effort)' },
    { file: 'nai-diffusion-5-full-medium', name: 'V5 Full (Medium effort)' },
    { file: 'nai-diffusion-5-curated', name: 'V5 Curated' },
    { file: 'nai-diffusion-4-5-full', name: 'V4.5 Full' },
    { file: 'nai-diffusion-4-5-curated', name: 'V4.5 Curated' },
  ], loras: [], schedulers: [], samplers: ['Euler Ancestral', 'Euler', 'DPM++ 2M', 'DPM++ 2M SDE', 'DPM++ 2S Ancestral', 'DPM++ SDE'] }
  const NOVELAI_DEFAULT_STYLE_UI = 'painting (medium), anime coloring, anime, best quality, very aesthetic, natural skin shading'
  const NOVELAI_DEFAULT_NEGATIVE_UI = 'lowres, blurry, shiny skin, jpeg artifacts, bad anatomy, bad hands, sketch, rough, impressionism, flat color, vector trace, blush, text, watermark, signature'
  const NOVELAI_START = { renderBackend: 'novelai', model: NOVELAI_MODEL, width: 832, height: 1216, steps: 28, guidance_scale: 5, sampler: 'Euler Ancestral' }
  function rendererCatalog(config) { return usesSwarm(config) ? swarmCatalogData : usesNano(config) ? nanoCatalogData : usesDtCloud(config) ? dtCloudCatalog : usesNovelai(config) ? novelaiCatalog : catalog }
  function rendererName(config) { return usesSwarm(config) ? 'SwarmUI' : usesNano(config) ? 'NanoGPT' : usesDtCloud(config) ? 'Draw Things cloud' : usesNovelai(config) ? 'NovelAI' : 'Draw Things' }
  function rendererValue(config) { return usesSwarm(config) ? 'swarmui' : usesNano(config) ? 'nanogpt' : usesDtCloud(config) ? 'dtcloud' : usesNovelai(config) ? 'novelai' : 'drawthings' }
  let busy = false
  let defaults = { protocol: '', parserInstruction: '', legacyParserInstruction: '', animaParserInstruction: '' }
  const pending = new Map() // requestId → {resolve, reject}
  let rescanInputAction = null
  let rescanInputActionUnsub = null

  function previewUrl(original, tier) {
    return lumidrawImageVariantUrl(original, tier, settings.optimizedPreviews !== false)
  }

  const previewSourceStates = new WeakMap()
  function setPreviewImageSource(img, original, tier) {
    if (!img) return
    const canonical = String(original || '')
    const requested = previewUrl(canonical, tier)
    const previous = previewSourceStates.get(img)
    if (img.dataset.lumidrawOriginalUrl !== canonical) img.dataset.lumidrawOriginalUrl = canonical
    if (!img.dataset.lumidrawPreviewFallbackBound) {
      img.dataset.lumidrawPreviewFallbackBound = '1'
      img.addEventListener('error', () => {
        const fallback = String(img.dataset.lumidrawOriginalUrl || '')
        if (fallback && img.getAttribute('src') !== fallback) {
          const state = previewSourceStates.get(img)
          if (state) state.failed = true
          img.src = fallback
        }
      })
    }
    // Do not reload an unchanged image, or repeatedly retry a failed thumbnail
    // during remount/resize. A different display tier gets a fresh attempt.
    const state = previous && previous.requested === requested && previous.canonical === canonical
      ? previous : { requested, canonical, failed: false }
    previewSourceStates.set(img, state)
    const desired = state.failed ? canonical : requested
    if (img.getAttribute('src') !== desired) img.src = desired
  }

  // Small previews of brand-new pictures. Lumiverse writes a thumbnail in
  // place while it may already be serving it, and tells the browser to keep
  // that answer for a year, so a picture fetched in that split second can stay
  // broken. If one fails: ask again under a fresh address after a moment, then
  // fall back to the full picture.
  function setThumbSource(img, url, tier = 'sm') {
    if (!img) return
    const original = String(url || '')
    const first = previewUrl(original, tier)
    let tries = 0
    img.onerror = () => {
      tries++
      if (tries === 1 && first !== original) setTimeout(() => { img.src = first + (first.includes('?') ? '&' : '?') + 'retry=' + Date.now() }, 1200)
      else if (tries === 2 && img.getAttribute('src') !== original) img.src = original
      else img.onerror = null
    }
    img.src = first
  }

  function refreshNativePreviewSources() {
    for (const mount of imagePlacementMounts.values()) {
      if (!mount || !mount.querySelectorAll) continue
      for (const img of mount.querySelectorAll('img[data-lumidraw-original-url]')) {
        setPreviewImageSource(img, img.dataset.lumidrawOriginalUrl, 'lg')
      }
    }
  }

  function call(type, data = {}, timeoutMs = 630000) {
    return new Promise((resolve, reject) => {
      const requestId = makeId()
      pending.set(requestId, { resolve, reject })
      ctx.sendToBackend({ type, requestId, ...data })
      setTimeout(() => {
        if (pending.has(requestId)) {
          pending.delete(requestId)
          reject(new Error(`Backend did not respond to "${type}" (timed out after ${timeoutMs/1000}s). If this is at startup, the backend module may not be running — check the Lumiverse server log for "[lumidraw] backend loaded".`))
        }
      }, timeoutMs)
    })
  }

  const unsub = ctx.onBackendMessage((payload) => {
    if (!payload) return
    if (payload.type === 'paste_prompts') {
      receivePastePrompts(payload)
      return
    }
    if (payload.type === 'renderer_progress') {
      receiveRendererPreview(payload)
      return
    }
    if (payload.type === 'portrait_progress') {
      receivePortraitProgress(payload)
      return
    }
    if (payload.type === 'library_story_guess') {
      loadLibStories(true)
      setStatus(payload.kind === 'persona' ? '.ld-persona-status' : '.ld-charlib-status', `Filed under ${payload.story}: their name came up there.`, 'good')
      return
    }
    if (payload.type === 'image_placements_changed' || payload.type === 'image_placement_upserted') {
      // A generation may finish after its swipe is no longer selected. Only the
      // backend's current-visibility read may add images to the displayed cache.
      refreshImageVisibilityForEvent(payload.placement || payload)
      return
    }
    if (payload.type === 'image_placement_removed') {
      const activeChat = activeChatIdFromCtx()
      const eventChat = readImageEventContext(payload).chatId
      if (eventChat && activeChat && eventChat !== activeChat) return
      const removed = (Array.isArray(payload.placements) ? payload.placements : [])
        .filter((item) => item && (!activeChat || !item.chatId || String(item.chatId) === activeChat))
      if (!removed.length) return
      const ids = new Set(removed.map((item) => String(item && item.placementId || '')).filter(Boolean))
      const affected = new Set(removed.map((item) => String(item && item.messageId || '')).filter(Boolean))
      imagePlacementRefreshSeq++
      if (ids.size) imagePlacements = imagePlacements.filter((item) => !ids.has(String(item && item.placementId || '')))
      for (const messageId of affected) renderImagesIntoMessage(messageId)
      refreshImageVisibilityForEvent(payload)
      return
    }
    // LumiCast's Update in Lumi Studio saved new sheet fields into a library entry. Show them, and put them
    // into the editor if that entry is open, so a later Save there cannot write the old tags back.
    if (payload.type === 'active_preset_changed') {
      const current = String(activeChatIdFromCtx() || '')
      if (!payload.chatId || !current || String(payload.chatId) === current) applyChatPreset(payload)
      return
    }
    if (payload.type === 'lumicast_applied') {
      const entry = payload.entry
      if (!entry || !entry.id) return
      const kind = payload.kind === 'persona' ? 'persona' : 'character'
      if (kind === 'character') { characters = Array.isArray(payload.characters) ? payload.characters : characters; renderCharacterList() }
      else { personas = Array.isArray(payload.personas) ? payload.personas : personas; renderPersonaList() }
      const open = $('.ld-persona-editor') && $('.ld-persona-editor').style.display !== 'none' && personaEditorId === entry.id && libEditorKind === kind
      if (open) {
        const profile = entry.profile || {}
        const fields = [['.ld-persona-ed-count', profile.countTag], ['.ld-persona-ed-subject', profile.subject], ['.ld-persona-ed-identity', profile.identityTags],
          ['.ld-persona-ed-tags', profile.appearanceTags], ['.ld-persona-ed-outfit', profile.defaultOutfitTags], ['.ld-persona-ed-anatomy', profile.anatomyTags],
          ['.ld-persona-ed-nai-negative', profile.novelaiNegative], ['.ld-persona-ed-moss', profile.mossDescription], ['.ld-persona-ed-attitude', profile.attitude]]
        for (const [selector, value] of fields) { const node = $(selector); if (node) node.value = value || '' }
        setStatus('.ld-persona-ed-status', `Updated from LumiCast and saved: “${entry.name || 'this character'}”.`, 'good')
      }
      const linkSelect = kind === 'character' ? $('.ld-ed-char-link') : $('.ld-ed-persona-link')
      if (linkSelect && linkSelect.value === entry.id) (kind === 'character' ? applyCharacterLink : applyPersonaLink)(entry.id)
      refreshCastAddList()
      return
    }
    if (payload.type === 'history_updated') {
      history = Array.isArray(payload.history) ? payload.history : history
      const newest = payload.entry && payload.entry.images && payload.entry.images[0]
      if (payload.source === 'studio' && newest && newest.url) selectedOutputUrl = newest.url
      renderHistory()
      return
    }
    if (payload.type === 'bulk_regen_progress') {
      const gist = String(payload.statement || '').slice(0, 44)
      setStatus('.ld-lightbox-regen-status',
        `Rebuilding image ${payload.index} of ${payload.total}${gist ? ` — ${gist}…` : '…'}`)
      return
    }
    if (payload.type === 'story_debug_updated') {
      const incoming = payload.debug || null
      const incomingStart = Number(incoming && (incoming.runStartedAt || incoming.at) || 0)
      const currentStart = Number(storyDebug && (storyDebug.runStartedAt || storyDebug.at) || 0)
      if (incoming && incomingStart >= currentStart) {
        storyDebug = incoming
        renderStoryDebug()
      }
      return
    }
    if (payload.type === 'story_continuity_updated') {
      receiveStoryContinuity(payload.chatId, payload.continuity)
      const chatId = String(payload.chatId || '')
      if (chatId && chatId === String(activeChatIdFromCtx() || lastSeenChatId || '')) refreshTrackedWardrobe(chatId)
      return
    }
    if (payload.type === 'auto_status') {
      autoStatus = payload.status || autoStatus
      renderStoryStatus()
      const state = payload.status && typeof payload.status === 'object' ? payload.status : {}
      if (['generated', 'done'].includes(String(state.status || ''))) {
        const chatId = String(state.chatId || activeChatIdFromCtx() || '')
        if (chatId) refreshImagePlacements(chatId).catch((error) => console.log('[Lumi Studio] image refresh after completed scan failed:', error.message))
        if (chatId) refreshTrackedWardrobe(chatId)
      }
      return
    }
    if (payload.type === 'scan_status') {
      const incoming = payload.scan ? { ...payload.scan } : null
      if (incoming && incoming.id && retiredScanIds.has(String(incoming.id))) return
      const previous = liveScanStatus
      if (incoming && previous) {
        // A delayed update from an older scan cannot take over a newer one.
        // The same scan may resume normally after a local contact-loss notice.
        if (incoming.id && previous.id && Number(incoming.startedAt) < Number(previous.startedAt)) return
        const sameScan = incoming.id && previous.id && incoming.id === previous.id
        if (sameScan && Number.isFinite(Number(incoming.elapsedMs)) && Number.isFinite(Number(previous.elapsedMs)) &&
            Number(incoming.elapsedMs) < Number(previous.elapsedMs)) return
        if (sameScan && previous.backendTerminal && !['done', 'cancelled', 'error'].includes(incoming.stage)) return
        if (incoming.id && previous.id && incoming.id !== previous.id) {
          retireScanStatus(previous.id)
          scanRequestSequence++
        }
      }
      liveScanStatus = incoming
      liveScanStatusAt = Date.now()
      if (liveScanStatus && ['done', 'cancelled', 'error'].includes(liveScanStatus.stage)) {
        liveScanStatus.backendTerminal = true
        liveScanStatus.endedAt = Number.isFinite(Number(liveScanStatus.elapsedMs))
          ? Number(liveScanStatus.startedAt) + Number(liveScanStatus.elapsedMs) : liveScanStatusAt
      }
      renderLiveScanStatus()
      if (liveScanStatus && liveScanStatus.stage === 'done') {
        const chatId = activeChatIdFromCtx()
        if (chatId) refreshImagePlacements(chatId).catch((error) => console.log('[Lumi Studio] image refresh after manual scan failed:', error.message))
        if (chatId) refreshTrackedWardrobe(chatId)
      }
      return
    }
    if (!payload.requestId || !pending.has(payload.requestId)) return
    const { resolve, reject } = pending.get(payload.requestId)
    pending.delete(payload.requestId)
    if (payload.ok) resolve(payload)
    else reject(new Error(payload.error || 'Unknown backend error'))
  })

  // ------------------------------------------------------------------ styles
  const removeStyle = dom.addStyle(`
    /* The widget: one bar with Draw now, This chat's pictures and Open Studio. */
    .ld-dock {
      position: fixed; right: 16px; bottom: 88px; z-index: 2147482000;
      display: flex; align-items: center; gap: 2px; padding: 4px; border-radius: 18px;
      background: var(--lumiverse-fill, #262833); border: 1px solid var(--lumiverse-border, #3d4050);
      color: var(--lumiverse-text, #eceef4); cursor: grab; touch-action: none; user-select: none;
      box-shadow: 0 4px 16px rgba(0,0,0,.32);
    }
    .ld-dock-btn { width: 40px; height: 40px; padding: 0; border: 0; border-radius: 14px; background: transparent;
      color: inherit; display: flex; align-items: center; justify-content: center; cursor: pointer; }
    .ld-dock-btn:hover:not(:disabled) { background: var(--lumiverse-fill-subtle, #1a1b22); }
    .ld-dock-btn:focus-visible { outline: 2px solid #b8b6ff; outline-offset: 1px; }
    .ld-dock-btn svg { width: 21px; height: 21px; }
    .ld-dock-btn.ld-drawnow { background: #3f4458; color: #fff; }
    .ld-dock-btn.ld-drawnow:hover:not(:disabled) { background: #4b5169; }
    .ld-drawnow:disabled { cursor: default; opacity: .9; }
    .ld-drawnow svg path { transform-box:fill-box; transform-origin:center; }
    .ld-drawnow.ld-busy .ld-spark-big { animation:ld-twinkle-big 1.6s ease-in-out infinite; }
    .ld-drawnow.ld-busy .ld-spark-small { animation:ld-twinkle-small 1.6s ease-in-out infinite; }
    @keyframes ld-twinkle-big { 0%,100% { transform:scale(1); opacity:1; } 50% { transform:scale(.62); opacity:.75; } }
    @keyframes ld-twinkle-small { 0%,100% { transform:scale(.4); opacity:.15; } 50% { transform:scale(1.15); opacity:1; } }
    @media (prefers-reduced-motion: reduce) { .ld-drawnow.ld-busy .ld-spark-big, .ld-drawnow.ld-busy .ld-spark-small { animation:none; } }
    .ld-drawnow.ld-off { opacity:.55; }
    /* Live preview: a card that rises above the bar while a picture is drawn. */
    .ld-dock-preview { position: fixed; z-index: 2147482000; width: 128px; height: 128px; padding: 0; overflow: hidden;
      border-radius: 14px; background: #101116; border: 1px solid var(--lumiverse-border, #3d4050);
      box-shadow: 0 4px 16px rgba(0,0,0,.35); cursor: pointer; color: #fff; }
    .ld-dock-preview[hidden] { display: none; }
    .ld-dock-preview.ld-preview-error { border-color:#e69494; }
    .ld-dock-preview.ld-preview-error .ld-launcher-status { color:#ffd4d4; }
    .ld-launcher-preview { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; background:#101116; pointer-events:none; }
    .ld-launcher-preview[hidden], .ld-launcher-status[hidden], .ld-launcher-progress[hidden] { display:none; }
    .ld-launcher-status { position:absolute; bottom:10px; left:0; right:0; padding:4px 3px; background:rgba(12,14,20,.86); color:#fff; font:600 11px/1.25 system-ui,sans-serif; text-align:center; pointer-events:none; }
    .ld-launcher-progress { position:absolute; bottom:3px; left:6px; width:calc(100% - 12px); height:4px; accent-color:#b8b6ff; pointer-events:none; }
    /* This chat's pictures */
    .ld-pics { position: fixed; z-index: 2147482002; width: min(440px, calc(100vw - 16px)); max-height: min(70vh, 640px);
      display: flex; flex-direction: column; border-radius: 16px; overflow: hidden;
      background: var(--lumiverse-bg, #17181f); border: 1px solid var(--lumiverse-border, #3d4050);
      color: var(--lumiverse-text, #eceef4); box-shadow: 0 10px 34px rgba(0,0,0,.45); font: 13px/1.4 system-ui, sans-serif; }
    .ld-pics[hidden] { display: none; }
    .ld-pics-head { display:flex; align-items:center; gap:8px; padding:10px 12px; border-bottom:1px solid var(--lumiverse-border, #3d4050); }
    .ld-pics-head strong { font-size:14px; }
    .ld-pics-count { color: var(--lumiverse-text-muted, #a2a5b4); font-size:12px; flex:1; }
    .ld-pics-close { width:30px; height:30px; border:0; border-radius:9px; background:transparent; color:inherit; cursor:pointer; font-size:15px; }
    .ld-pics-close:hover { background: var(--lumiverse-fill-subtle, #1a1b22); }
    .ld-pics-body { overflow-y: auto; padding: 10px; }
    .ld-pics-grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap:10px; }
    .ld-pics-tile { display:flex; flex-direction:column; gap:5px; }
    .ld-pics-thumb { position:relative; padding:0; border:1px solid var(--lumiverse-border, #3d4050); border-radius:10px; overflow:hidden;
      background:#101116; cursor:zoom-in; aspect-ratio: 1 / 1; }
    .ld-pics-thumb img { width:100%; height:100%; object-fit:cover; display:block; }
    .ld-pics-go { padding:5px 6px; border:1px solid var(--lumiverse-border, #3d4050); border-radius:8px; background: var(--lumiverse-fill, #262833);
      color:inherit; font:500 12px system-ui, sans-serif; cursor:pointer; }
    .ld-pics-go:hover { background: var(--lumiverse-fill-subtle, #1a1b22); }
    .ld-pics-msg { color: var(--lumiverse-text-muted, #a2a5b4); font-size:11px; text-align:center; }
    .ld-pics-empty { padding: 26px 14px; text-align:center; color: var(--lumiverse-text-muted, #a2a5b4); }
    .ld-jump-flash { animation: ld-jump-flash 2.2s ease-out 1; border-radius: 10px; }
    @keyframes ld-jump-flash { 0%, 30% { box-shadow: 0 0 0 3px #b8b6ff; } 100% { box-shadow: 0 0 0 3px transparent; } }
    /* Prompt only: the clipboard button and its sheet */
    .ld-dock-btn.ld-paste-btn.ld-on { background:#5a4a2c; color:#ffd99a; }
    .ld-drawnow.ld-prompt-mode { background:#6a5530; }
    .ld-paste { position: fixed; z-index: 2147482002; width: min(460px, calc(100vw - 16px)); max-height: min(78vh, 720px);
      display: flex; flex-direction: column; border-radius: 16px; overflow: hidden;
      background: var(--lumiverse-bg, #17181f); border: 1px solid var(--lumiverse-border, #3d4050);
      color: var(--lumiverse-text, #eceef4); box-shadow: 0 10px 34px rgba(0,0,0,.45); font: 13px/1.4 system-ui, sans-serif; }
    .ld-paste[hidden] { display: none; }
    .ld-paste-head { display:flex; align-items:center; gap:8px; padding:10px 12px; border-bottom:1px solid var(--lumiverse-border, #3d4050); }
    .ld-paste-head strong { font-size:14px; }
    .ld-paste-count { color: var(--lumiverse-text-muted, #a2a5b4); font-size:12px; flex:1; }
    .ld-paste-close { width:30px; height:30px; border:0; border-radius:9px; background:transparent; color:inherit; cursor:pointer; font-size:15px; }
    .ld-paste-close:hover { background: var(--lumiverse-fill-subtle, #1a1b22); }
    .ld-paste-body { overflow-y: auto; padding: 10px; }
    .ld-paste-empty { padding: 22px 14px; text-align:center; color: var(--lumiverse-text-muted, #a2a5b4); }
    .ld-paste-hint { display:block; color: var(--lumiverse-text-muted, #a2a5b4); font-size:12px; }
    .ld-paste .ld-paste-switch { display:flex; gap:8px; align-items:flex-start; padding:10px 12px; border-bottom:1px solid var(--lumiverse-border, #3d4050); cursor:pointer; }
    .ld-paste .ld-paste-switch input { margin-top:3px; }
    .ld-paste-card { border:1px solid var(--lumiverse-border, #3d4050); border-radius:12px; padding:10px; margin-bottom:10px; background: var(--lumiverse-fill, #1f2029); }
    .ld-paste-card.ld-picked { border-color:#d9b46a; }
    .ld-paste-summary { font-weight:600; margin-bottom:4px; }
    .ld-paste-meta { color: var(--lumiverse-text-muted, #a2a5b4); font-size:12px; margin-bottom:8px; }
    .ld-paste-label { display:flex; align-items:center; justify-content:space-between; font-size:12px; color: var(--lumiverse-text-muted, #a2a5b4); margin:6px 0 3px; }
    .ld-paste-text { width:100%; box-sizing:border-box; min-height:84px; max-height:180px; resize:vertical; border-radius:8px; padding:6px 8px;
      border:1px solid var(--lumiverse-border, #3d4050); background:#101116; color:inherit; font:12px/1.4 ui-monospace, monospace; }
    .ld-paste-text.ld-short { min-height:44px; }
    .ld-paste-drop { margin-top:9px; padding:14px 10px; border:2px dashed #6b6e80; border-radius:10px; text-align:center; cursor:pointer; outline:none; }
    .ld-paste-drop:focus, .ld-paste-card.ld-picked .ld-paste-drop, .ld-paste-drop.ld-over { border-color:#d9b46a; background:rgba(217,180,106,.08); }
    .ld-paste-row { display:flex; gap:6px; margin-top:8px; flex-wrap:wrap; align-items:center; }
    .ld-paste-status { font-size:12px; margin-top:6px; min-height:1em; }
    .ld-paste-status.ld-err { color:#ffb4b4; } .ld-paste-status.ld-good { color:#a8e6a8; }
    .ld-drawnow-note { position:fixed; z-index:2147482000; max-width:250px; padding:7px 10px; border-radius:9px;
      background:rgba(12,14,20,.94); color:#fff; font:500 12px/1.4 system-ui,sans-serif; box-shadow:0 2px 10px rgba(0,0,0,.35); pointer-events:none; }
    .ld-drawnow-note[hidden] { display:none; }
    .ld-panel {
      position: fixed; right: 16px; bottom: 140px; z-index: 2147482001;
      width: min(1180px, calc(100vw - 24px)); max-width: calc(100vw - 24px);
      height: min(82vh, 820px); max-height: calc(100dvh - 24px);
      display: none; flex-direction: column; overflow: hidden;
      background: #17181e;
      border: 1px solid var(--lumiverse-border, #3d4050);
      border-radius: 12px;
      box-shadow: 0 14px 48px rgba(0,0,0,.48);
      color: var(--lumiverse-text, #eceef4); font-size: 14px;
    }
    .ld-panel.ld-open { display: flex; }
    /* Safari compatibility: keep the fixed workspace in one ordinary paint tree.
       Nested containment/isolation/transforms can make hit-testing oscillate. */
    .ld-panel, .ld-panel *, .ld-panel *::before, .ld-panel *::after {
      -webkit-backdrop-filter:none !important; backdrop-filter:none !important;
      filter:none; mix-blend-mode:normal; perspective:none;
    }
    .ld-panel { pointer-events:auto; transform:none; will-change:auto; }
    .ld-pane { contain:none !important; isolation:auto !important; transform:none; will-change:auto; }
    .ld-panel.ld-fullscreen {
      inset: 0 !important; width: 100vw !important; max-width: none !important;
      height: 100dvh !important; max-height: none !important;
      border-radius: 0; border: none;
    }
    body.ld-fullscreen-lock { overflow: hidden !important; }

    .ld-head {
      flex: 0 0 auto; display: flex; align-items: center; gap: 8px;
      min-height: 50px; padding: max(8px, env(safe-area-inset-top)) 12px 8px;
      border-bottom: 1px solid var(--lumiverse-border, #3d4050);
      background: rgb(18,19,24);
    }
    .ld-head-title { font-weight: 700; margin-right: 6px; white-space: nowrap; }
    .ld-main-nav { display:flex; align-items:center; gap:4px; flex:1; min-width:0; }
    .ld-main-tab {
      flex:0 0 auto; white-space:nowrap;
      background: none; border: none; color: var(--lumiverse-text-muted, #a2a5b4);
      cursor: pointer; padding: 7px 10px; border-radius: 8px; font-size: 12px;
    }
    .ld-main-tab:hover { color: var(--lumiverse-text, #eceef4); }
    .ld-main-tab.ld-active { color: var(--lumiverse-text, #eceef4); background: var(--lumiverse-fill, #262833); }
    .ld-settings-rail { display:flex; flex:0 0 auto; gap:4px; flex-wrap:wrap; min-height:34px; margin:0 0 10px; }
    .ld-settings-tab { flex:0 0 auto; padding:5px 11px; border-radius:7px; cursor:pointer;
      border:1px solid var(--lumiverse-border, #333744); background:transparent;
      color: var(--lumiverse-text-muted, #a2a5b4); font:inherit; font-size:12px; }
    .ld-settings-tab:hover { color: var(--lumiverse-text, #eceef4); }
    .ld-settings-tab.ld-active { color: var(--lumiverse-text, #eceef4); background: var(--lumiverse-fill, #262833); }
    .ld-x { background: none; border: none; color: var(--lumiverse-text-muted, #a2a5b4); cursor: pointer; font-size: 14px; padding: 2px 4px; }
    .ld-x:hover { color: #e5737f; }
    .ld-min { font-size: 20px; line-height: 1; padding: 2px 8px; }
    .ld-fullscreen-toggle { font-size: 18px; line-height: 1; padding: 3px 7px; }

    .ld-statebar {
      flex: 0 0 auto; display:grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap:8px;
      padding: 8px 12px; border-bottom:1px solid var(--lumiverse-border, #3d4050);
      background: #1f2028;
    }
    .ld-state-pill {
      display:flex; align-items:center; gap:7px; min-width:0; padding:7px 9px;
      border:1px solid var(--lumiverse-border, #3d4050); border-radius:9px;
      background:var(--lumiverse-fill, #262833); font-size:11px;
    }
    .ld-state-key { color:var(--lumiverse-text-muted, #a2a5b4); flex:0 0 auto; }
    .ld-state-value { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:600; }
    .ld-dot { width:7px; height:7px; border-radius:50%; background:#777; flex:0 0 auto; }
    .ld-dot.ld-online { background:#7fbf8e; box-shadow:0 0 0 3px rgba(127,191,142,.12); }
    .ld-dot.ld-offline { background:#e5737f; box-shadow:0 0 0 3px rgba(229,115,127,.10); }

    .ld-global-status {
      flex:0 0 auto; min-height:18px; padding:6px 12px;
      border-bottom:1px solid var(--lumiverse-border, #3d4050);
      background:#121318;
    }
    .ld-global-status { display:none; }
    .ld-view { flex:1 1 auto; min-height:0; overflow:hidden; display:none; }
    .ld-view.ld-active { display:flex; min-width:0; }

    .ld-mobile-tabs { display:none; flex:0 0 auto; gap:4px; overflow-x:auto; padding:7px 8px; border-bottom:1px solid var(--lumiverse-border, #3d4050); }
    .ld-mobile-tab {
      flex:0 0 auto; border:1px solid transparent; border-radius:8px; padding:7px 10px;
      background:none; color:var(--lumiverse-text-muted, #a2a5b4); font-size:12px; cursor:pointer;
    }
    .ld-mobile-tab.ld-active { background:var(--lumiverse-fill, #262833); border-color:var(--lumiverse-border, #3d4050); color:var(--lumiverse-text, #eceef4); }

    .ld-studio-shell { min-height:0; flex:1; display:flex; flex-direction:column; }
    /* 1.36.0: NovelAI layout for Studio. Flex rows, not grid (see above). */
    .ld-nai-studio { flex:1; min-height:0; display:flex; gap:0; background:#0e1019; }
    .ld-nai-left { flex:0 0 400px; min-width:0; min-height:0; display:flex; flex-direction:column; border-right:1px solid var(--lumiverse-border, #2c2f3d); background:#131622; }
    .ld-nai-scroll { flex:1; min-height:0; overflow-y:auto; overscroll-behavior:contain; padding:12px; display:flex; flex-direction:column; gap:10px; }
    .ld-nai-line { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    .ld-nai-key { font-size:12px; opacity:.75; min-width:44px; }
    .ld-nai-pill { display:flex; align-items:center; gap:6px; padding:4px 8px; border:1px solid var(--lumiverse-border, #2c2f3d); border-radius:8px; background:#191c2a; font-size:12px; }
    .ld-panel .ld-nai-pill select { background:transparent; border:0; color:inherit; font-weight:600; padding:2px 0; width:auto; min-width:0; font-size:13px !important; }
    .ld-nai-seg { display:inline-flex; border:1px solid var(--lumiverse-border, #2c2f3d); border-radius:8px; overflow:hidden; background:#191c2a; }
    .ld-nai-seg button { background:transparent; border:0; color:inherit; padding:5px 10px; font-size:12px; cursor:pointer; opacity:.7; }
    .ld-nai-seg button.ld-active { background:#2a2f45; opacity:1; font-weight:600; }
    .ld-nai-shape { display:inline-block; border:1.5px solid currentColor; border-radius:2px; vertical-align:middle; }
    .ld-nai-shape-portrait { width:9px; height:13px; } .ld-nai-shape-landscape { width:13px; height:9px; } .ld-nai-shape-square { width:11px; height:11px; }
    .ld-nai-wh { display:flex; align-items:center; gap:4px; font-size:12px; }
    .ld-panel .ld-nai-wh input { width:84px; padding:4px 6px; font-size:13px !important; min-height:0; height:32px; }
    .ld-nai-promptbox { flex:1 0 auto; min-height:320px; border:1px solid var(--lumiverse-border, #2c2f3d); border-radius:10px; background:#191c2a; padding:8px; display:flex; flex-direction:column; gap:6px; }
    .ld-nai-tabs { display:flex; gap:4px; }
    .ld-nai-tab { background:transparent; border:0; color:inherit; padding:4px 8px; border-radius:6px; font-size:13px; opacity:.6; cursor:pointer; }
    .ld-nai-tab.ld-active { opacity:1; font-weight:600; background:#2a2f45; }
    .ld-nai-expand { margin-left:auto; background:transparent; border:1px solid var(--lumiverse-border, #2c2f3d); border-radius:6px; color:inherit; cursor:pointer; padding:2px 8px; font-size:14px; opacity:.8; }
    .ld-nai-expand:hover { opacity:1; }
    .ld-panel .ld-nai-promptbox textarea { flex:1 1 auto; min-height:240px; resize:none; background:transparent; border:0; outline:none; color:inherit; font-family:inherit; font-size:14px !important; line-height:1.55; padding:4px; }
    .ld-nai-settings { border:1px solid var(--lumiverse-border, #2c2f3d); border-radius:10px; background:#191c2a; }
    .ld-nai-summary { cursor:pointer; padding:9px 12px; font-size:13px; list-style:none; }
    .ld-nai-summary::-webkit-details-marker { display:none; }
    .ld-nai-summary b { font-weight:600; margin-right:12px; }
    .ld-nai-settings-body { display:flex; flex-wrap:wrap; gap:8px; padding:0 12px 12px; }
    .ld-nai-settings-body label { flex:1 1 130px; display:flex; flex-direction:column; }
    .ld-panel .ld-nai-settings-body input, .ld-panel .ld-nai-settings-body select { padding:6px 8px; }
    .ld-nai-save-line { justify-content:space-between; }
    .ld-nai-genwrap { flex:0 0 auto; padding:10px 12px 12px; border-top:1px solid var(--lumiverse-border, #2c2f3d); }
    .ld-nai-generate { width:100%; min-height:44px; font-size:15px; font-weight:700; }
    .ld-nai-stage { flex:1; min-width:0; min-height:0; display:flex; flex-direction:column; }
    .ld-nai-toolbar { flex:0 0 auto; display:flex; justify-content:center; gap:6px; padding:10px; }
    .ld-nai-enhance { flex:0 0 auto; margin:0 auto 8px; padding:10px 12px; border:1px solid var(--lumiverse-border, #2c2f3d); border-radius:10px; background:#191c2a; display:flex; flex-direction:column; gap:8px; }
    .ld-nai-canvas { flex:1; min-height:0; display:flex; align-items:center; justify-content:center; padding:0 16px; overflow:hidden; }
    .ld-nai-img { max-width:100%; max-height:100%; object-fit:contain; border-radius:6px; cursor:zoom-in; box-shadow:0 10px 40px rgba(0,0,0,.45); }
    .ld-nai-empty { opacity:.5; font-size:14px; }
    .ld-nai-bar { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:10px 16px; font-size:12px; }
    .ld-nai-meta { opacity:.75; }
    .ld-nai-actions { display:flex; gap:6px; flex-wrap:wrap; }
    .ld-nai-history { flex:0 0 132px; min-height:0; display:flex; flex-direction:column; border-left:1px solid var(--lumiverse-border, #2c2f3d); background:#131622; }
    .ld-nai-history.ld-collapsed { flex-basis:36px; }
    .ld-nai-history.ld-collapsed .ld-nai-strip { display:none; }
    .ld-nai-history.ld-collapsed .ld-nai-history-toggle { writing-mode:vertical-rl; padding:10px 0; }
    .ld-nai-history-head { flex:0 0 auto; padding:8px; }
    .ld-nai-history-toggle { background:transparent; border:0; color:inherit; font-weight:600; cursor:pointer; width:100%; text-align:left; font-size:13px; }
    .ld-nai-strip { flex:1; min-height:0; overflow-y:auto; overscroll-behavior:contain; padding:0 8px 8px; display:flex; flex-direction:column; gap:8px; }
    .ld-nai-strip button { display:block; padding:0; border:2px solid transparent; border-radius:6px; background:#191c2a; cursor:pointer; overflow:hidden; flex:0 0 auto; }
    .ld-nai-strip button.ld-active { border-color:var(--lumiverse-primary, #8b7cf6); }
    .ld-nai-strip img { display:block; width:100%; height:auto; aspect-ratio:var(--ld-ar, 1); object-fit:cover; }
    @media (max-width: 840px) {
      .ld-nai-studio { flex-direction:column; overflow-y:auto; }
      .ld-nai-left, .ld-nai-stage, .ld-nai-history { flex:0 0 auto; border:0; }
      .ld-nai-stage { order:-1; }
      .ld-nai-canvas { height:60vh; flex:0 0 auto; }
      .ld-nai-scroll { overflow:visible; }
      .ld-nai-history { flex-basis:auto; }
      .ld-nai-strip { flex-direction:row; overflow-x:auto; overflow-y:hidden; }
      .ld-nai-strip button { width:84px; }
      .ld-nai-history.ld-collapsed .ld-nai-history-toggle { writing-mode:horizontal-tb; }
    }

    /* Desktop deliberately uses plain nested flex rows instead of CSS Grid.
       Safari 27 beta can oscillate hit-testing when independently scrolling
       grid children and replaced images share a fixed-position ancestor. */
    .ld-studio-workspace {
      flex:1; min-height:0; display:flex; flex-direction:column; gap:8px; padding:8px;
      background:#0f1015;
    }
    .ld-studio-top { flex:1 1 auto; min-height:0; display:flex; gap:8px; }
    .ld-studio-bottom { flex:0 0 min(30%, 230px); min-height:176px; display:flex; gap:8px; }
    .ld-studio-top > .ld-tune-pane { flex:.82 1 225px; }
    .ld-studio-top > .ld-create-pane { flex:1.65 1 360px; }
    .ld-studio-top > .ld-history-pane { flex:.95 1 245px; }
    .ld-studio-bottom > .ld-library-pane { flex:1.7 1 520px; }
    .ld-studio-bottom > .ld-stack-pane { flex:.8 1 280px; }
    .ld-pane {
      min-width:0; min-height:0; display:flex; flex-direction:column; overflow:hidden;
      border:1px solid var(--lumiverse-border, #3d4050); border-radius:10px;
      background:#1b1c23; contain:none; isolation:auto;
    }
    .ld-pane-head {
      flex:0 0 auto; display:flex; align-items:center; gap:8px; min-height:38px; padding:8px 10px;
      border-bottom:1px solid var(--lumiverse-border, #3d4050); font-weight:650; font-size:12px;
      background:#252731;
    }
    .ld-pane-title { flex:1; }
    .ld-pane-body { flex:1; min-height:0; overflow-y:scroll; scrollbar-gutter:stable; padding:10px; }
    .ld-pane-body.ld-stack-body { display:flex; flex-direction:column; gap:7px; }
    .ld-tune-pane { grid-area:tune; }
    .ld-create-pane { grid-area:create; }
    .ld-history-pane { grid-area:history; }
    .ld-library-pane { grid-area:library; }
    .ld-stack-pane { grid-area:stack; }

    .ld-card { border:1px solid var(--lumiverse-border, #3d4050); border-radius:9px; padding:9px; background:var(--lumiverse-fill, #262833); }
    .ld-card + .ld-card { margin-top:8px; }
    .ld-cap-pick { display:flex; gap:12px; align-items:flex-start; flex-wrap:wrap; }
    .ld-cap-preview { flex:0 0 auto; width:min(260px,100%); min-height:120px; display:flex; align-items:center; justify-content:center; border:1px dashed var(--lumiverse-border, #3d4050); border-radius:8px; overflow:hidden; background:rgba(0,0,0,.2); }
    .ld-cap-preview.ld-drop { border-color:var(--lumiverse-primary, #8b7cf6); }
    .ld-cap-img { display:block; max-width:100%; max-height:300px; object-fit:contain; }
    .ld-cap-pick-side { flex:1 1 200px; display:flex; flex-direction:column; gap:7px; align-items:flex-start; }
    .ld-cap-recent { display:grid; grid-template-columns:repeat(auto-fill,minmax(64px,1fr)); gap:6px; margin-top:10px; max-height:150px; overflow-y:auto; }
    .ld-cap-recent img { width:100%; aspect-ratio:1; object-fit:cover; border-radius:6px; cursor:pointer; border:2px solid transparent; }
    .ld-cap-recent img.ld-active { border-color:var(--lumiverse-primary, #8b7cf6); }
    .ld-subtitle { font-size:12px; font-weight:650; margin-bottom:7px; }
    .ld-help { font-size:11px; line-height:1.4; color:var(--lumiverse-text-muted, #a2a5b4); }
    .ld-label { font-size:11px; color:var(--lumiverse-text-muted, #a2a5b4); margin-bottom:3px; display:block; }
    .ld-row { display:flex; gap:8px; align-items:center; }
    .ld-row > * { flex:1; min-width:0; }
    .ld-panel input, .ld-panel select, .ld-panel textarea {
      width:100%; box-sizing:border-box; padding:8px 10px; font-size:14px !important;
      background:var(--lumiverse-fill, #262833); border:1px solid var(--lumiverse-border, #3d4050);
      border-radius:8px; color:var(--lumiverse-text, #eceef4);
    }
    .ld-panel textarea { resize:vertical; min-height:54px; }
    .ld-btn {
      padding:7px 10px; border-radius:8px; border:1px solid var(--lumiverse-border, #3d4050);
      background:var(--lumiverse-fill, #262833); color:var(--lumiverse-text, #eceef4); cursor:pointer; font-size:13px;
    }
    .ld-btn:hover:not(:disabled) { background:var(--lumiverse-fill-subtle, #1a1b22); }
    .ld-btn:active:not(:disabled), .ld-btn.ld-pressed:not(:disabled) { background:#111218; box-shadow:inset 0 2px 5px rgba(0,0,0,.55); transform:translateY(1px); }
    .ld-btn:disabled { opacity:.5; cursor:default; }
    .ld-btn.ld-primary { font-weight:700; background:#3f4458; }
    .ld-btn.ld-wide { width:100%; }
    .ld-compact { font-size:12px; padding:4px 8px; }
    .ld-wardrobe-row > div:first-child { flex-wrap:wrap; }
    .ld-wardrobe-row .ld-wardrobe-input { min-width:160px; }
    .ld-wardrobe-row [data-act="wardrobe-save-one"],
    .ld-wardrobe-row [data-act="wardrobe-clear-one"] { flex:0 0 auto; }
    .ld-section-actions { display:flex; gap:6px; flex-wrap:wrap; margin-top:8px; }
    .ld-status { font-size:12px; color:var(--lumiverse-text-muted, #a2a5b4); white-space:pre-wrap; word-break:break-word; }
    .ld-status.ld-err { color:#e5737f; }
    .ld-status.ld-good { color:#7fbf8e; }
    .ld-chip {
      display:inline-block; padding:2px 6px; margin:0 4px 4px 0;
      background:var(--lumiverse-fill, #262833); border:1px solid var(--lumiverse-border, #3d4050);
      border-radius:999px; font-size:11px; color:var(--lumiverse-text-muted, #a2a5b4);
      max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; vertical-align:bottom;
    }

    .ld-create-body { display:flex; flex-direction:column; gap:10px; }
    .ld-output-stage {
      flex:1 1 42%; min-height:180px; display:flex; align-items:center; justify-content:center;
      overflow:hidden; border:1px dashed var(--lumiverse-border, #3d4050); border-radius:10px;
      background:#0c0d11; position:relative;
    }
    .ld-image-hit {
      appearance:none; -webkit-appearance:none; border:0; margin:0; padding:0; min-width:0;
      background:transparent; color:inherit; display:block; cursor:pointer; overflow:hidden;
    }
    .ld-output-stage .ld-image-hit { width:100%; height:100%; }
    .ld-output-stage img { width:100%; height:100%; object-fit:contain; display:block; pointer-events:none; -webkit-user-drag:none; user-select:none; }
    .ld-output-empty { text-align:center; padding:24px; color:var(--lumiverse-text-muted, #a2a5b4); font-size:12px; }
    .ld-output-meta {
      position:absolute; left:8px; right:8px; bottom:8px; padding:6px 8px; border-radius:8px;
      background:#0a0b0f; pointer-events:none; font-size:11px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
    }
    .ld-prompt-zone { display:flex; flex-direction:column; gap:8px; }
    .ld-generate-bar { flex:0 0 auto; display:flex; gap:7px; padding-top:2px; background:#1b1c23; }
    .ld-generate-bar [data-act="generate"] { flex:1; min-height:42px; }

    .ld-history { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:9px; }
    .ld-history .ld-thumb { display:flex; flex-direction:column; gap:4px; min-width:0; }
    .ld-history .ld-image-hit { width:100%; border-radius:8px; }
    .ld-history img { width:100%; aspect-ratio:1; object-fit:cover; border-radius:8px; border:1px solid var(--lumiverse-border, #3d4050); display:block; pointer-events:none; -webkit-user-drag:none; user-select:none; }
    .ld-thumb .ld-append { width:100%; padding:5px 4px; font-size:11px; line-height:1.1; background:var(--lumiverse-fill, #262833); border:1px solid var(--lumiverse-border, #3d4050); border-radius:7px; color:var(--lumiverse-text, #eceef4); cursor:pointer; }
    .ld-thumb-row { display:flex; gap:4px; }
    .ld-thumb-row .ld-append { flex:1; padding:4px 2px; font-size:10px; }
    .ld-remove:hover { color:#e5737f; }

    .ld-lora-tools { display:flex; gap:7px; align-items:center; margin-bottom:8px; }
    .ld-lora-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(230px,1fr)); gap:7px; }
    .ld-lora-card {
      display:flex; align-items:center; gap:8px; min-width:0; padding:8px;
      border:1px solid var(--lumiverse-border, #3d4050); border-radius:9px; background:var(--lumiverse-fill, #262833);
    }
    .ld-lora-card-main { flex:1; min-width:0; }
    .ld-lora-card-name { font-size:12px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .ld-lora-card-path { font-size:10px; color:var(--lumiverse-text-muted, #a2a5b4); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .ld-lora-empty { padding:18px; text-align:center; color:var(--lumiverse-text-muted, #a2a5b4); font-size:12px; }

    .ld-preset-item { display:flex; align-items:center; gap:6px; padding:8px 9px; border:1px solid var(--lumiverse-border, #3d4050); border-radius:8px; background:var(--lumiverse-fill, #262833); }
    .ld-preset-item.ld-active { outline:1px solid var(--lumiverse-text-muted, #a2a5b4); }
    .ld-preset-name { flex:1; cursor:pointer; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .ld-preset-model { font-size:10px; color:var(--lumiverse-text-muted, #a2a5b4); display:block; overflow:hidden; text-overflow:ellipsis; }

    .ld-form-view { flex:1 1 auto; min-width:0; min-height:0; width:min(920px, 100%); margin:0 auto; padding:12px; box-sizing:border-box; overflow-y:auto; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; display:flex; flex-direction:column; gap:10px; }
    /* These forms are scroll containers. Letting their children use flex's
       default shrink behavior can compress a subsection rail to a colored
       8px line on short portrait screens. Content keeps its natural height
       and scrolls beneath the rail instead. */
    .ld-form-view > * { flex-shrink:0; }
    .ld-form-view > .ld-reset-rail, .ld-form-view > .ld-settings-rail {
      position:sticky; top:0; z-index:12; background:#121318;
    }
    .ld-story-hero { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:10px; align-items:end; }
    .ld-profile-block { margin-top:9px; border:1px solid var(--lumiverse-border, #3d4050); border-radius:9px; background:var(--lumiverse-fill-subtle, #1a1b22); overflow:hidden; }
    .ld-profile-block > summary { cursor:pointer; padding:9px 11px; font-size:12px; font-weight:650; user-select:none; }
    .ld-profile-fields { padding:0 11px 11px; display:flex; flex-direction:column; gap:7px; }
    .ld-profile-grid { display:grid; grid-template-columns:1fr 110px; gap:7px; }
    .ld-story-debug textarea { font-family:ui-monospace, SFMono-Regular, Menlo, monospace; font-size:11px; line-height:1.45; }
    .ld-story-final-prompt { min-height:220px !important; }
    .ld-story-parsed { min-height:380px !important; }
    .ld-story-debug-meta { margin:7px 0 10px; padding:8px 10px; border:1px solid var(--lumiverse-border, #3d4050); border-radius:8px; background:rgba(255,255,255,.025); color:var(--lumiverse-text-muted, #a2a5b4); font-size:12px; line-height:1.45; overflow-wrap:anywhere; }
    .ld-binding-note { margin-top:7px; padding:8px 9px; border-radius:8px; background:var(--lumiverse-fill-subtle, #1a1b22); font-size:11px; line-height:1.45; color:var(--lumiverse-text-muted, #a2a5b4); }
    .ld-mode-segment { display:grid; grid-template-columns:repeat(3,1fr); gap:5px; }
    .ld-mode-note { margin-top:5px; }
    .ld-subsection { border:1px solid var(--lumiverse-border, #3d4050); border-radius:9px; padding:10px; }

    .ld-textarea-wrap { position:relative; }
    .ld-textarea-wrap textarea { padding-right:42px !important; }
    .ld-textarea-expand { position:absolute; top:5px; right:5px; z-index:2; min-width:30px; height:28px; padding:0 6px; border:1px solid var(--lumiverse-border, #3d4050); border-radius:7px; background:#17181e; color:var(--lumiverse-text-muted, #a2a5b4); cursor:pointer; touch-action:manipulation; font-size:15px; line-height:1; }
    .ld-textarea-expand:hover { color:var(--lumiverse-text, #eceef4); }
    .ld-textarea-wrap.ld-readonly-textarea textarea { padding-right:82px !important; }
    .ld-textarea-wrap.ld-readonly-textarea .ld-textarea-expand { right:42px; }
    .ld-textarea-copy { position:absolute; top:5px; right:5px; z-index:2; min-width:32px; height:28px; padding:0 7px; border:1px solid var(--lumiverse-border, #3d4050); border-radius:7px; background:#17181e; color:var(--lumiverse-text-muted, #a2a5b4); cursor:pointer; touch-action:manipulation; font-size:12px; }

    /* Keep one cursor shape inside the desktop workspace. The controls remain
       fully clickable; this prevents WebKit from visibly alternating cursors
       while it recalculates a fixed extension surface. */
    @media (hover:hover) and (pointer:fine) {
      .ld-panel, .ld-panel * { cursor:default !important; }
    }

    .ld-lightbox {
      position:fixed; inset:0; z-index:2147482800; display:none; align-items:center; justify-content:center;
      padding:18px; background:rgba(0,0,0,.86); color:var(--lumiverse-text, #eceef4);
    }
    .ld-lightbox.ld-open { display:flex; }
    /* 1.32.0: picture only. The picture fills the screen; the tools are one tap away. */
    .ld-lightbox.ld-lightbox-full { padding:0; background:#000; }
    .ld-lightbox.ld-lightbox-full .ld-lightbox-dialog { width:100%; height:100%; max-height:none; border:0; border-radius:0; background:#000; box-shadow:none; }
    .ld-lightbox.ld-lightbox-full .ld-lightbox-head, .ld-lightbox.ld-lightbox-full .ld-lightbox-foot,
    .ld-lightbox.ld-lightbox-full .ld-lightbox-regen { display:none !important; }
    .ld-lightbox.ld-lightbox-full .ld-lightbox-stage { padding:0; background:#000; }
    .ld-lightbox-full-tools { display:none; position:absolute; z-index:6; top:calc(10px + env(safe-area-inset-top, 0px)); right:calc(10px + env(safe-area-inset-right, 0px)); gap:6px; }
    .ld-lightbox.ld-lightbox-full .ld-lightbox-full-tools { display:flex; }
    .ld-lightbox-full-tools .ld-btn { height:36px; padding:0 12px; background:rgba(17,18,23,.72); backdrop-filter:blur(6px); }
    .ld-lightbox.ld-lightbox-full .ld-lightbox-zoom-tools { opacity:.55; }
    .ld-lightbox.ld-lightbox-full .ld-lightbox-zoom-tools:hover { opacity:1; }
    .ld-lightbox-dialog {
      width:min(1180px,100%); height:min(92dvh,960px); min-height:0; display:flex; flex-direction:column;
      overflow:hidden; border:1px solid var(--lumiverse-border, #3d4050); border-radius:12px;
      background:#111217; box-shadow:0 22px 80px rgba(0,0,0,.65);
    }
    .ld-lightbox-head, .ld-lightbox-foot {
      flex:0 0 auto; display:flex; align-items:center; gap:9px; padding:10px 12px;
      background:#1b1c23;
    }
    .ld-lightbox-head { border-bottom:1px solid var(--lumiverse-border, #3d4050); }
    .ld-lightbox-foot { border-top:1px solid var(--lumiverse-border, #3d4050); }
    .ld-lightbox-title { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:650; }
    .ld-lightbox-stage { flex:1; min-height:0; position:relative; display:flex; align-items:center; padding:10px; background:#08090c; overflow:hidden; }
    .ld-lightbox-image-wrap { flex:1; min-width:0; min-height:0; width:100%; height:100%; display:flex; align-items:center; justify-content:center; overflow:hidden; position:relative; touch-action:none; overscroll-behavior:contain; }
    .ld-lightbox-image { max-width:100%; max-height:100%; object-fit:contain; display:block; -webkit-user-drag:none; user-select:none; transform-origin:center center; will-change:transform; }
    .ld-lightbox-nav { position:absolute; top:50%; z-index:4; width:42px; height:62px; border-radius:9px; font-size:30px; line-height:1; transform:translateY(-50%); }
    .ld-lightbox-prev { left:10px; }
    .ld-lightbox-next { right:10px; }
    .ld-lightbox-zoom-tools { position:absolute; z-index:5; left:50%; bottom:12px; transform:translateX(-50%); display:flex; align-items:center; gap:5px; padding:5px; border:1px solid var(--lumiverse-border, #3d4050); border-radius:10px; background:#1b1c23; box-shadow:0 5px 20px rgba(0,0,0,.45); }
    .ld-lightbox-zoom-tools .ld-btn { min-width:36px; height:34px; padding:0 9px; }
    .ld-lightbox-zoom-level { min-width:60px !important; font-variant-numeric:tabular-nums; }
    .ld-lightbox-meta { flex:1; min-width:0; font-size:11px; line-height:1.35; color:var(--lumiverse-text-muted, #a2a5b4); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .ld-lightbox-actions { display:flex; flex-wrap:wrap; gap:7px; flex:0 0 auto; }
    .ld-lightbox-delete { color:#ff9c9c; }
    .ld-lightbox-delete.ld-armed { background:#7a2430; border-color:#b8434f; color:#fff; }
    .ld-lightbox.ld-lightbox-orphan .ld-lightbox-report, .ld-lightbox.ld-lightbox-orphan .ld-lightbox-fix,
    .ld-lightbox.ld-lightbox-orphan .ld-lightbox-insert, .ld-lightbox.ld-lightbox-orphan .ld-lightbox-regen,
    .ld-lightbox.ld-lightbox-orphan .ld-lightbox-prev, .ld-lightbox.ld-lightbox-orphan .ld-lightbox-next { display:none !important; }
    .ld-lightbox-regen { flex:0 0 auto; max-height:46%; overflow-y:auto; padding:10px 12px; border-top:1px solid var(--lumiverse-border, #3d4050); background:#15161c; }
    .ld-lightbox-regen textarea { width:100%; box-sizing:border-box; font-family:ui-monospace, SFMono-Regular, Menlo, monospace; font-size:11.5px; line-height:1.4; }
    .ld-dt-field { display:flex; flex-direction:column; gap:3px; margin-top:7px; }
    .ld-dt-field:first-child { margin-top:0; }
    .ld-dt-settings .ld-profile-block { margin-top:7px; }

    .ld-story-picker { position:fixed; inset:0; z-index:2147482600; display:none; align-items:center; justify-content:center; padding:14px; background:var(--lumiverse-modal-backdrop, rgba(0,0,0,.62)); }
    .ld-story-picker.ld-open { display:flex; }
    .ld-story-dialog { width:min(680px,100%); max-height:min(84vh,820px); display:flex; flex-direction:column; overflow:hidden; background:#17181e; border:1px solid var(--lumiverse-border, #3d4050); border-radius:12px; box-shadow:0 18px 60px rgba(0,0,0,.55); color:var(--lumiverse-text, #eceef4); }
    .ld-story-head { display:flex; align-items:center; gap:10px; padding:12px 14px; border-bottom:1px solid var(--lumiverse-border, #3d4050); }
    .ld-story-title { flex:1; font-weight:650; }
    .ld-story-tools { padding:10px 12px; border-bottom:1px solid var(--lumiverse-border, #3d4050); }
    .ld-story-search { width:100%; box-sizing:border-box; padding:9px 11px; font-size:14px; background:var(--lumiverse-fill, #262833); border:1px solid var(--lumiverse-border, #3d4050); border-radius:8px; color:var(--lumiverse-text, #eceef4); }
    .ld-story-help { margin-top:7px; font-size:11px; color:var(--lumiverse-text-muted, #a2a5b4); }
    .ld-story-list { overflow-y:auto; padding:10px; display:flex; flex-direction:column; gap:8px; }
    .ld-story-item { width:100%; padding:10px 11px; text-align:left; cursor:pointer; background:var(--lumiverse-fill, #262833); color:var(--lumiverse-text, #eceef4); border:1px solid var(--lumiverse-border, #3d4050); border-radius:8px; }
    .ld-story-item:hover { background:var(--lumiverse-fill-subtle, #1a1b22); }
    .ld-story-item-top { display:flex; align-items:center; gap:6px; margin-bottom:5px; }
    .ld-story-number { font-size:12px; font-weight:650; }
    .ld-story-badge { padding:2px 6px; border-radius:999px; font-size:10px; color:var(--lumiverse-text-muted, #a2a5b4); border:1px solid var(--lumiverse-border, #3d4050); }
    .ld-story-preview { font-size:12px; line-height:1.4; color:var(--lumiverse-text-muted, #a2a5b4); display:-webkit-box; -webkit-line-clamp:4; -webkit-box-orient:vertical; overflow:hidden; }
    .ld-story-empty { padding:24px 12px; text-align:center; color:var(--lumiverse-text-muted, #a2a5b4); }

    .ld-text-editor { position:fixed; inset:0; z-index:2147482900; display:none; align-items:center; justify-content:center; padding:14px; background:var(--lumiverse-modal-backdrop, rgba(0,0,0,.68)); }
    .ld-text-editor.ld-open { display:flex; }
    .ld-text-editor-dialog { width:min(960px,100%); height:min(88dvh,920px); display:flex; flex-direction:column; overflow:hidden; background:#17181e; border:1px solid var(--lumiverse-border, #3d4050); border-radius:12px; box-shadow:0 18px 60px rgba(0,0,0,.58); }
    .ld-text-editor-head, .ld-text-editor-actions { display:flex; align-items:center; gap:8px; padding:11px 13px; border-bottom:1px solid var(--lumiverse-border, #3d4050); }
    .ld-text-editor-actions { border-top:1px solid var(--lumiverse-border, #3d4050); border-bottom:none; justify-content:flex-end; }
    .ld-text-editor-title { flex:1; font-weight:650; }
    .ld-text-editor-area { flex:1; min-height:0 !important; resize:none !important; margin:12px; width:calc(100% - 24px) !important; box-sizing:border-box; padding:14px; font-size:16px !important; line-height:1.45; background:var(--lumiverse-fill, #262833); border:1px solid var(--lumiverse-border, #3d4050); border-radius:8px; color:var(--lumiverse-text, #eceef4); }
    .ld-spin { animation:ld-rot 1s linear infinite; display:inline-block; }

    @media (max-width: 840px) {
      .ld-panel { width:calc(100vw - 12px); max-width:none; height:min(92dvh, 900px); max-height:calc(100dvh - 12px); }
      .ld-head { flex-wrap:wrap; }
      .ld-head-title { flex:1 1 calc(100% - 84px); }
      .ld-main-nav { order:3; flex:0 0 100%; width:100%; min-height:32px; overflow-x:auto; overflow-y:hidden; overscroll-behavior-x:contain; scrollbar-width:none; scroll-snap-type:x proximity; }
      .ld-main-nav::-webkit-scrollbar, .ld-mobile-tabs::-webkit-scrollbar, .ld-settings-rail::-webkit-scrollbar { display:none; }
      .ld-main-tab { flex:1 0 auto; text-align:center; scroll-snap-align:start; touch-action:manipulation; }
      .ld-statebar { grid-template-columns:1fr; gap:5px; padding:6px 8px; }
      .ld-state-pill { padding:5px 8px; }
      .ld-mobile-tabs { display:flex; }
      .ld-studio-workspace { display:block; padding:7px; overflow:hidden; }
      .ld-studio-top, .ld-studio-bottom { display:contents; }
      .ld-studio-workspace [data-mobile-panel] { display:none !important; height:100%; }
      .ld-studio-workspace [data-mobile-panel].ld-mobile-active { display:flex !important; }
      .ld-pane { border-radius:9px; }
      .ld-pane-body { padding:9px; }
      .ld-output-stage { min-height:220px; }
      .ld-history { grid-template-columns:repeat(2,minmax(0,1fr)); }
      .ld-lora-grid { grid-template-columns:1fr; }
      .ld-form-view { padding:8px; }
      .ld-form-view > .ld-reset-rail, .ld-form-view > .ld-settings-rail { top:0; }
      .ld-settings-rail { flex-wrap:nowrap; overflow-x:auto; overflow-y:hidden; overscroll-behavior-x:contain; scrollbar-width:none; }
      .ld-story-hero { grid-template-columns:1fr; }
      .ld-profile-grid { grid-template-columns:1fr; }
      /* iOS zooms focused controls smaller than 16px, shifting the fixed panel
         on every focus/caret correction. Keep typing at a no-zoom size. */
      .ld-panel input, .ld-panel select, .ld-panel textarea { font-size:16px !important; }
      .ld-story-picker input, .ld-lightbox input, .ld-lightbox select, .ld-lightbox textarea { font-size:16px !important; }
      .ld-textarea-wrap textarea { padding-right:52px !important; }
      .ld-textarea-expand { top:6px; right:6px; min-width:40px; height:38px; font-size:18px; }
      .ld-textarea-wrap.ld-readonly-textarea textarea { padding-right:100px !important; }
      .ld-textarea-wrap.ld-readonly-textarea .ld-textarea-expand { right:54px; }
      .ld-textarea-copy { top:6px; right:6px; min-width:42px; height:38px; font-size:14px; }
      /* visualViewport-backed dimensions keep the editor inside the portion
         of the screen that remains visible above the software keyboard. */
      .ld-text-editor { inset:auto 0 auto 0; top:var(--ld-editor-viewport-top, 0px); width:100vw; height:var(--ld-editor-viewport-height, 100dvh); min-height:0; align-items:stretch; justify-content:stretch; overflow:hidden; box-sizing:border-box; padding:env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px); }
      .ld-text-editor-dialog { width:100%; height:100%; max-height:none; min-height:0; border-radius:0; border:none; }
      .ld-text-editor-head, .ld-text-editor-actions { padding-left:max(13px, env(safe-area-inset-left)); padding-right:max(13px, env(safe-area-inset-right)); }
      .ld-text-editor-actions { padding-bottom:max(11px, env(safe-area-inset-bottom)); }
      .ld-text-editor-area { flex:1 1 auto; height:auto !important; min-height:0 !important; margin:10px; width:calc(100% - 20px) !important; overflow:auto; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; }
      .ld-lightbox { align-items:stretch; justify-content:stretch; box-sizing:border-box; overflow:hidden; padding:env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px); }
      .ld-lightbox-dialog { width:100%; height:100%; max-height:100%; min-height:0; border:0; border-radius:0; }
      .ld-lightbox-stage { padding:4px; }
      .ld-lightbox-nav { width:36px; height:54px; padding:0; }
      .ld-lightbox-prev { left:5px; }
      .ld-lightbox-next { right:5px; }
      .ld-lightbox-zoom-tools { bottom:8px; }
      .ld-lightbox-foot { align-items:flex-start; flex-direction:column; max-height:34%; overflow-y:auto; }
      .ld-lightbox-actions { width:100%; }
      .ld-lightbox-actions .ld-btn { flex:1; }
    }
    @media (max-width: 520px) {
      /* 1.26.1: clear of the iPhone's status bar, Dynamic Island and home bar,
         where taps go to the phone instead of the page. */
      .ld-panel { inset:max(6px, env(safe-area-inset-top)) max(6px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) max(6px, env(safe-area-inset-left)) !important; width:auto !important; height:auto !important; max-height:none !important; border-radius:12px; }
      .ld-panel.ld-fullscreen { inset:0 !important; }
      .ld-min, .ld-fullscreen-toggle { min-width:40px; min-height:40px; flex:0 0 auto; }
      .ld-head-title { flex:1 1 0; min-width:0; overflow:hidden; text-overflow:ellipsis; }
      .ld-head { padding-left:max(8px,env(safe-area-inset-left)); padding-right:max(8px,env(safe-area-inset-right)); }
      .ld-main-tab { padding:7px 8px; }
      .ld-statebar { display:flex; overflow-x:auto; }
      .ld-state-pill { flex:0 0 auto; max-width:82vw; }
      .ld-row.ld-mobile-stack { flex-direction:column; align-items:stretch; }
      .ld-wardrobe-row .ld-wardrobe-input { flex:1 1 100% !important; }
      .ld-story-picker { align-items:flex-end; padding:0; }
      .ld-story-dialog { width:100%; max-height:90vh; border-radius:14px 14px 0 0; }
      .ld-text-editor-area { margin:8px; width:calc(100% - 16px) !important; }
    }
    @keyframes ld-rot { to { transform:rotate(360deg); } }
  `)

  // ------------------------------------------------------------------ markup
  dom.inject('body', `
    <div class="ld-dock" role="toolbar" aria-label="Lumi Studio">
      <button class="ld-dock-btn ld-drawnow" type="button" title="Draw now" aria-label="Draw a picture of the latest story message now">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path class="ld-spark-big" d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"></path><path class="ld-spark-small" d="M19 16v4M17 18h4"></path>
        </svg>
      </button>
      <button class="ld-dock-btn ld-paste-btn" type="button" title="Prompt only (for Draw Things+)" aria-label="Prompt only: get a prompt to paste into Draw Things+">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="6" y="4" width="12" height="17" rx="2"></rect><path d="M9 4.5V3.5h6v1"></path><path d="M9 10h6M9 14h6M9 18h3"></path>
        </svg>
      </button>
      <button class="ld-dock-btn ld-pics-btn" type="button" title="This chat's pictures" aria-label="This chat's pictures">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="4" y="4" width="7" height="7" rx="1.5"></rect><rect x="13" y="4" width="7" height="7" rx="1.5"></rect><rect x="4" y="13" width="7" height="7" rx="1.5"></rect><rect x="13" y="13" width="7" height="7" rx="1.5"></rect>
        </svg>
      </button>
      <button class="ld-dock-btn ld-launcher" type="button" title="Lumi Studio" aria-label="Open Lumi Studio">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3"></rect><circle cx="9" cy="9" r="1.8"></circle><path d="M21 15.5l-4.2-4.2a1.6 1.6 0 0 0-2.3 0L6 20"></path>
        </svg>
      </button>
    </div>
    <button class="ld-dock-preview" type="button" title="Open Lumi Studio" hidden>
      <img class="ld-launcher-preview" alt="Picture being drawn" draggable="false" hidden />
      <span class="ld-launcher-status" hidden></span>
      <progress class="ld-launcher-progress" max="100" aria-label="Drawing progress" hidden></progress>
    </button>
    <div class="ld-paste" role="dialog" aria-label="Prompt only" hidden>
      <div class="ld-paste-head"><strong>Prompt only</strong><span class="ld-paste-count"></span><button class="ld-paste-close" type="button" title="Close" aria-label="Close">✕</button></div>
      <label class="ld-paste-switch"><input type="checkbox" class="ld-paste-toggle" /><span><b>Draw now gives me a prompt instead of a picture.</b><br><span class="ld-paste-hint">Copy it into Draw Things+, make the picture there, then paste it back here. LS puts it in the chat.</span></span></label>
      <div class="ld-paste-body"><div class="ld-paste-list"></div><div class="ld-paste-empty" hidden></div></div>
      <input type="file" class="ld-paste-file" accept="image/png,image/jpeg,image/webp" hidden />
    </div>
    <div class="ld-pics" role="dialog" aria-label="This chat's pictures" hidden>
      <div class="ld-pics-head"><strong>This chat's pictures</strong><span class="ld-pics-count"></span><button class="ld-pics-close" type="button" title="Close" aria-label="Close">✕</button></div>
      <div class="ld-pics-body"><div class="ld-pics-grid"></div><div class="ld-pics-empty" hidden></div></div>
    </div>
    <div class="ld-drawnow-note" role="status" aria-live="polite" hidden></div>
    <div class="ld-panel">
      <div class="ld-head">
        <span class="ld-head-title">Lumi Studio <small class="ld-version" style="font-weight:400;opacity:.65"></small></span>
        <nav class="ld-main-nav" aria-label="Lumi Studio sections">
          <button class="ld-main-tab ld-active" data-tab="studio">Studio</button>
          <button class="ld-main-tab" data-tab="story">Story</button>
          <button class="ld-main-tab" data-tab="presets">Cast &amp; presets</button>
          <button class="ld-main-tab" data-tab="caption">Caption</button>
          <button class="ld-main-tab" data-tab="settings">Settings</button>
        </nav>
        <button class="ld-x ld-fullscreen-toggle" title="Open fullscreen" aria-label="Open fullscreen" aria-pressed="false">⛶</button>
        <button class="ld-x ld-min" title="Minimize back to the icon">&#8211;</button>
      </div>

      <div class="ld-statebar">
        <div class="ld-state-pill"><span class="ld-state-key">Preset</span><span class="ld-state-value ld-header-preset">None</span></div>
        <div class="ld-state-pill"><span class="ld-state-key">Workspace</span><span class="ld-state-value ld-header-workspace">Not loaded</span></div>
        <div class="ld-state-pill"><span class="ld-dot ld-header-bridge-dot"></span><span class="ld-state-key ld-header-service">Bridge</span><span class="ld-state-value ld-header-bridge">Checking…</span></div>
      </div>
      <div class="ld-global-status"><div class="ld-status ld-gen-status"></div></div>
      <div class="ld-status ld-boot-status" role="status" style="padding:0 14px">Loading saved Lumi Studio data…</div>

      <section class="ld-view ld-active" data-view="studio">
        <div class="ld-nai-studio" style="display:none">
          <aside class="ld-nai-left">
            <div class="ld-nai-scroll">
              <div class="ld-nai-line">
                <label class="ld-nai-pill"><span>App</span><select class="ld-nai-app" title="Image app for Studio"><option value="novelai">NovelAI</option><option value="drawthings">Draw Things</option><option value="swarmui">SwarmUI</option><option value="nanogpt">NanoGPT</option><option value="dtcloud">Draw Things cloud</option></select></label>
                <label class="ld-nai-pill"><span>Model</span><select class="ld-nai-model"><option value="nai-diffusion-5-full">V5 Full</option><option value="nai-diffusion-5-curated">V5 Curated</option><option value="nai-diffusion-4-5-full">V4.5 Full</option><option value="nai-diffusion-4-5-curated">V4.5 Curated</option></select></label>
              </div>
              <div class="ld-nai-line ld-nai-effort-line">
                <span class="ld-nai-key">Effort</span>
                <div class="ld-nai-seg"><button class="ld-nai-effort" data-effort="medium">Medium</button><button class="ld-nai-effort" data-effort="high">High</button></div>
              </div>
              <div class="ld-nai-promptbox">
                <div class="ld-nai-tabs"><button class="ld-nai-tab ld-active" data-tab="prompt">Prompt</button><button class="ld-nai-tab" data-tab="undesired">Undesired Content</button><button class="ld-nai-expand" title="Open this text full screen" aria-label="Open this text full screen">⛶</button></div>
                <textarea class="ld-nai-prompt" data-ld-expandable="1" spellcheck="false" placeholder="Write the scene first. Start each person on a new line with “Character:” or “|”."></textarea>
                <textarea class="ld-nai-negative" data-ld-expandable="1" spellcheck="false" placeholder="What you do not want in the picture." style="display:none"></textarea>
              </div>
              <div class="ld-nai-line">
                <span class="ld-nai-key">Size</span>
                <div class="ld-nai-seg"><button class="ld-nai-size" data-w="832" data-h="1216" title="Portrait 832×1216"><span class="ld-nai-shape ld-nai-shape-portrait"></span></button><button class="ld-nai-size" data-w="1216" data-h="832" title="Landscape 1216×832"><span class="ld-nai-shape ld-nai-shape-landscape"></span></button><button class="ld-nai-size" data-w="1024" data-h="1024" title="Square 1024×1024"><span class="ld-nai-shape ld-nai-shape-square"></span></button></div>
                <div class="ld-nai-wh"><input class="ld-nai-w" type="number" step="64" min="64" aria-label="Width" /><span>×</span><input class="ld-nai-h" type="number" step="64" min="64" aria-label="Height" /></div>
              </div>
              <details class="ld-nai-settings">
                <summary class="ld-nai-summary"></summary>
                <div class="ld-nai-settings-body">
                  <label><span class="ld-label">Steps</span><input class="ld-nai-steps" type="number" min="1" max="50" /></label>
                  <label><span class="ld-label">Guidance</span><input class="ld-nai-cfg" type="number" step="0.5" min="0" /></label>
                  <label><span class="ld-label">Seed (empty = random)</span><span style="display:flex;gap:4px"><input class="ld-nai-seed" type="number" min="0" placeholder="random" style="flex:1" /><button class="ld-btn ld-compact ld-nai-seed-clear" title="Random seed">✕</button></span></label>
                  <label><span class="ld-label">Sampler</span><select class="ld-nai-sampler"></select></label>
                </div>
              </details>
              <div class="ld-help ld-nai-guidance-note" role="status" style="display:none"></div>
              <div class="ld-nai-line ld-nai-save-line">
                <span class="ld-help">These settings are for Studio only.</span>
                <button class="ld-btn ld-compact ld-nai-save-preset" title="Save these settings into the selected preset, so story pictures use them">Update preset</button>
              </div>
            </div>
            <div class="ld-nai-genwrap"><button class="ld-btn ld-primary ld-nai-generate">Generate</button><div class="ld-status ld-nai-status"></div></div>
          </aside>
          <main class="ld-nai-stage">
            <div class="ld-nai-toolbar">
              <button class="ld-btn ld-compact ld-nai-enhance-btn" title="Redraw this picture from itself, sharper and optionally larger">✦ Enhance</button>
              <button class="ld-btn ld-compact ld-nai-open" title="View full screen">⛶ Full screen</button>
            </div>
            <div class="ld-nai-enhance" style="display:none">
              <div class="ld-nai-line"><span class="ld-nai-key">Size</span><div class="ld-nai-seg"><button class="ld-nai-enh-size ld-active" data-scale="1">Same size</button><button class="ld-nai-enh-size" data-scale="1.5">1.5× larger</button></div></div>
              <div class="ld-nai-line"><span class="ld-nai-key">Change</span><div class="ld-nai-seg"><button class="ld-nai-enh-str" data-strength="0.35">Light</button><button class="ld-nai-enh-str ld-active" data-strength="0.5">Medium</button><button class="ld-nai-enh-str" data-strength="0.65">Strong</button></div></div>
              <div class="ld-help ld-nai-enh-note">Same size is free on Opus. 1.5× larger uses Anlas.</div>
              <div class="ld-nai-line"><button class="ld-btn ld-primary ld-compact ld-nai-enh-run">Enhance</button><button class="ld-btn ld-compact ld-nai-enh-cancel">Cancel</button></div>
            </div>
            <div class="ld-nai-canvas"><img class="ld-nai-img" alt="Generated image" draggable="false" style="display:none" /><div class="ld-nai-empty">Your pictures appear here.</div></div>
            <div class="ld-nai-bar">
              <span class="ld-nai-meta"></span>
              <span class="ld-nai-actions">
                <button class="ld-btn ld-compact ld-nai-compare" style="display:none">Compare at CFG 5…</button>
                <button class="ld-btn ld-compact ld-nai-use-seed" title="Use this picture's seed for the next one">Reuse seed</button>
                <button class="ld-btn ld-compact ld-nai-use-prompt" title="Put this picture's prompt in the prompt box">Use prompt</button>
                <button class="ld-btn ld-compact ld-nai-to-chat" title="Add a copy of this picture to the latest story message">Add to chat</button>
                <button class="ld-btn ld-compact ld-nai-delete" title="Delete this picture everywhere">Delete</button>
              </span>
            </div>
          </main>
          <aside class="ld-nai-history">
            <div class="ld-nai-history-head"><button class="ld-nai-history-toggle" title="Show or hide history">History <span class="ld-nai-caret">▸</span></button></div>
            <div class="ld-nai-strip"></div>
          </aside>
        </div>
        <div class="ld-studio-shell">
          <div class="ld-mobile-tabs" aria-label="Studio panels">
            <button class="ld-mobile-tab ld-active" data-mobile-tab="create">Create</button>
            <button class="ld-mobile-tab" data-mobile-tab="tune">Tune</button>
            <button class="ld-mobile-tab" data-mobile-tab="library">LoRAs</button>
            <button class="ld-mobile-tab" data-mobile-tab="stack">Stack</button>
            <button class="ld-mobile-tab" data-mobile-tab="history">History</button>
          </div>
          <div class="ld-studio-workspace">
            <div class="ld-studio-top">
            <section class="ld-pane ld-tune-pane" data-mobile-panel="tune">
              <div class="ld-pane-head"><span class="ld-pane-title">Tune</span><button class="ld-btn ld-compact" data-act="sync" title="Capture the recipe currently shown in Draw Things">Sync ⟳</button></div>
              <div class="ld-pane-body">
                <div class="ld-card">
                  <span class="ld-label">Committed chat preset</span>
                  <select class="ld-preset-select"><option value="">— none (synced state) —</option></select>
                  <div class="ld-help" style="margin-top:6px">Story images use this preset. Studio is fully separate and sends only the temporary workspace and text you enter below.</div>
                </div>
                <div class="ld-card">
                  <div class="ld-subtitle">Core generation</div>
                  <span class="ld-label">Image renderer</span>
                  <select class="ld-draft-backend"><option value="drawthings">Draw Things</option><option value="swarmui">SwarmUI</option><option value="nanogpt">NanoGPT (online)</option><option value="dtcloud">Draw Things cloud</option><option value="novelai">NovelAI (online)</option></select>
                  <div class="ld-swarm-tools" style="display:none;margin-top:8px">
                    <button class="ld-btn" data-act="swarm-reload">Connect / refresh SwarmUI</button>
                    <span class="ld-label">Load settings from a SwarmUI preset</span>
                    <select class="ld-swarm-preset"><option value="">— choose a saved SwarmUI preset —</option></select>
                    <button class="ld-btn" data-act="swarm-import">Load into workspace</button>
                    <div class="ld-help">Imports render settings only—not prompts or characters. Save this workspace as a new preset and select it for Story images. Nothing is changed in SwarmUI.</div>
                    <div class="ld-status ld-swarm-workspace-status"></div>
                  </div>
                  <span class="ld-label">Model</span>
                  <input class="ld-draft-model" list="ld-model-catalog" placeholder="— choose or type a model —" /><datalist id="ld-model-catalog"></datalist><input class="ld-draft-nano-search" type="search" placeholder="Search models…" style="display:none" aria-label="Search NanoGPT models" /><select class="ld-draft-nano-pick" style="display:none" aria-label="NanoGPT model"></select>
                  <div class="ld-row" style="margin-top:7px">
                    <div><span class="ld-label">Sampler</span><select class="ld-draft-sampler"><option value="">— choose sampler —</option></select></div>
                    <div class="ld-draft-scheduler-field" style="display:none"><span class="ld-label">Scheduler</span><select class="ld-draft-scheduler" title="Blank uses SwarmUI's default. Save to your preset to use this for Story images."></select></div>
                  </div>
                  <div class="ld-row" style="margin-top:7px">
                    <div><span class="ld-label">Steps</span><input class="ld-draft-steps" type="number" min="1" max="150" /></div>
                    <div><span class="ld-label">CFG</span><input class="ld-draft-cfg" type="number" step="0.5" min="0" /></div>
                  </div>
                  <div class="ld-row" style="margin-top:7px">
                    <div><span class="ld-label">Width</span><input class="ld-draft-w" type="number" step="64" min="256" /></div>
                    <div><span class="ld-label">Height</span><input class="ld-draft-h" type="number" step="64" min="256" /></div>
                  </div>
                </div>
                <div class="ld-card">
                  <div class="ld-subtitle ld-renderer-settings-title">Draw Things settings</div>
                  <div class="ld-help ld-renderer-settings-help">Everything Draw Things reported on the last Sync, editable here. Generate uses these directly — no round-trip through Draw Things. Save them to a preset with the buttons below.</div>
                  <div class="ld-dt-settings" style="margin-top:8px"></div>
                  <div class="ld-swarm-settings" style="display:none">
                    <details><summary>Additional SwarmUI parameters (advanced)</summary>
                    <textarea class="ld-draft-swarm-params" style="min-height:100px" placeholder="{}"></textarea>
                    <div class="ld-help">Native SwarmUI parameter names. Loading a SwarmUI preset fills these automatically. Prompt, seed, batch, model, LoRAs and the visible settings are controlled separately. Custom workflows, image-to-image and video are not supported in this release.</div></details>
                  </div>
                </div>
                <div class="ld-card">
                  <div class="ld-subtitle">Workspace</div>
                  <div class="ld-config-chips"></div>
                  <div class="ld-status ld-draft-status" style="margin-top:5px"></div>
                  <div class="ld-section-actions">
                    <button class="ld-btn ld-compact" data-act="draft-reset">Reset to preset</button>
                    <button class="ld-btn ld-compact" data-act="draft-save-new">Save new</button>
                    <button class="ld-btn ld-compact" data-act="draft-save-active">Update preset</button>
                  </div>
                </div>
                <div class="ld-card">
                  <div class="ld-row" style="align-items:center">
                    <div class="ld-status ld-catalog-status">Checking Lumi Studio Bridge…</div>
                    <button class="ld-btn ld-compact" style="flex:0 0 auto" data-act="refresh-catalog">Rescan ⟳</button>
                  </div>
                </div>
              </div>
            </section>

            <section class="ld-pane ld-create-pane ld-mobile-active" data-mobile-panel="create">
              <div class="ld-pane-head"><span class="ld-pane-title">Create</span><span class="ld-help">Standalone workspace generation</span></div>
              <div class="ld-pane-body ld-create-body">
                <div class="ld-output-stage ld-current-output"><div class="ld-output-empty">Your newest image will appear here.</div></div>
                <div class="ld-prompt-zone">
                  <div><span class="ld-label">Prompt</span><textarea class="ld-prompt" placeholder="portrait of..."></textarea></div>
                  <div><span class="ld-label">Negative prompt</span><textarea class="ld-negative" style="min-height:42px"></textarea></div>
                  <div class="ld-row">
                    <div><span class="ld-label">Seed (blank = random)</span><input class="ld-seed" type="number" min="0" placeholder="random" /></div>
                    <div style="flex:0 0 auto;align-self:flex-end"><button class="ld-btn" data-act="reuse-seed" title="Copy the seed from the last generation">↩ Last seed</button></div>
                  </div>
                </div>
                <div class="ld-generate-bar">
                  <button class="ld-btn ld-primary" data-act="generate">Generate with workspace</button>
                  <button class="ld-btn" data-act="append-last" style="display:none">Add to chat 💬</button>
                </div>
              </div>
            </section>

            <section class="ld-pane ld-history-pane" data-mobile-panel="history">
              <div class="ld-pane-head"><span class="ld-pane-title">History</span><div style="display:flex;align-items:center;gap:6px"><button class="ld-btn ld-compact" data-act="refresh-history" title="Reload recent images">Refresh ⟳</button><button class="ld-x ld-clearall" title="Delete ALL recent images from the library and this list">Clear all</button></div></div>
              <div class="ld-pane-body"><div class="ld-history"></div></div>
            </section>
            </div>

            <div class="ld-studio-bottom">
            <section class="ld-pane ld-library-pane" data-mobile-panel="library">
              <div class="ld-pane-head"><span class="ld-pane-title">LoRA Library</span><span class="ld-help ld-lora-count"></span></div>
              <div class="ld-pane-body">
                <div class="ld-lora-tools">
                  <input class="ld-lora-search" type="search" placeholder="Search installed LoRAs…" />
                  <button class="ld-btn ld-compact" data-act="refresh-catalog">Rescan ⟳</button>
                </div>
                <div class="ld-lora-grid"></div>
              </div>
            </section>

            <section class="ld-pane ld-stack-pane" data-mobile-panel="stack">
              <div class="ld-pane-head"><span class="ld-pane-title">Active Stack</span><button class="ld-btn ld-compact" data-act="draft-addlora">＋ LoRA</button></div>
              <div class="ld-pane-body ld-stack-body">
                <div class="ld-draft-loras" style="display:flex;flex-direction:column;gap:6px"></div>
                <div class="ld-help">LoRAs here are temporary Studio settings until you update or save a preset.</div>
              </div>
            </section>
            </div>
          </div>
        </div>
      </section>

      <section class="ld-view" data-view="story">
        <div class="ld-form-view">
          <div class="ld-card ld-story-hero">
            <div>
              <div class="ld-subtitle">Story illustration control</div>
              <div class="ld-help">Committed preset: <strong class="ld-story-preset-name">None</strong>. Studio is isolated: no story preset tags, profiles, quality tags, or hidden extras are sent unless you type them here yourself.</div>
            </div>
            <div class="ld-row" style="min-width:250px">
              <button class="ld-btn" data-act="scan">Scan latest 📖</button>
              <button class="ld-btn ld-primary" data-act="scan-old">Choose old message 📚</button>
              <button class="ld-btn ld-cancel-scan" data-act="cancel-scan" style="display:none">Cancel parser</button>
            </div>
          </div>
          <div class="ld-card">
            <div class="ld-subtitle">Illustration mode</div>
            <select class="ld-mode">
              <option value="off">Off — no story pictures</option>
              <option value="inline">Inline — the story model asks for pictures</option>
              <option value="direct-manual">Only when I press Scan</option>
              <option value="direct-auto">Automatic after replies</option>
            </select>
            <div class="ld-mode-note ld-help">Manual uses the Scan buttons; automatic counts new replies while enabled, with no catch-up for replies written while off. Scan latest bypasses the wait.</div>
            <input type="checkbox" class="ld-autoscan" hidden aria-hidden="true" tabindex="-1" />
            <select class="ld-auto-interval" aria-label="Automatic image frequency"><option value="1">Every story reply</option><option value="2">Every 2 story replies</option><option value="3">Every 3 story replies</option><option value="4">Every 4 story replies</option><option value="5">Every 5 story replies</option><option value="6">Every 6 story replies</option><option value="7">Every 7 story replies</option><option value="8">Every 8 story replies</option><option value="10">Every 10 story replies</option><option value="12">Every 12 story replies</option><option value="15">Every 15 story replies</option><option value="20">Every 20 story replies</option></select>
            <label style="display:flex;align-items:center;gap:7px;margin-top:7px;font-size:12px"><input type="checkbox" class="ld-chartags" style="width:auto" /> Use active character image tags when the preset profile is blank</label>
            <label style="display:flex;align-items:center;gap:7px;margin-top:7px;font-size:12px"><input type="checkbox" class="ld-strip-directives" style="width:auto" /> Hide generated images and image-request directives from the story model</label>
            <div class="ld-help">Some presets teach the model to request pictures by writing markdown such as <code>![tags](/api/v1/images/gen)</code>. Those never render, and each one left in the history teaches the model to write another. This removes them from what the model sees for each generation — your stored messages are never modified. Real images, including Lumi Studio's own, are always left alone.</div>
            <label style="display:flex;align-items:center;gap:7px;margin-top:11px;font-size:12px"><input type="checkbox" class="ld-size-images" style="width:auto" /> Set the display width of images in chat</label>
            <div class="ld-size-images-row" style="display:none;align-items:center;gap:8px;margin-top:6px"><input type="range" class="ld-image-width" min="200" max="1200" step="10" style="flex:1" /><input type="number" class="ld-image-width-num" min="200" max="1200" step="10" style="width:76px" /><span style="font-size:12px;opacity:0.7">px</span></div>
            <div class="ld-help">Applies immediately, to every image in the conversation. This is presentation only — nothing is regenerated and no message is modified. Leave it off if you already size images with your own custom CSS, or the two will fight.</div>
            <label style="display:flex;align-items:center;gap:7px;margin-top:11px;font-size:12px"><input type="checkbox" class="ld-optimized-previews" style="width:auto" /> Use optimized image previews</label>
            <label style="display:flex;align-items:center;gap:7px;margin-top:7px;font-size:12px"><input type="checkbox" class="ld-delete-chat-images" style="width:auto" /> Delete unshared Lumi Studio images when their chat is deleted</label>
            <div class="ld-parser-binding-controls" style="margin-top:9px">
              <span class="ld-label">Parser engine</span>
              <select class="ld-parser-engine">
                <option value="legacy">Legacy instruction-only — version 0.13 behavior</option>
                <option value="anima">Anima hybrid experimental — structured anchors + legacy-style tags</option>
              </select>
              <div class="ld-binding-note ld-parser-engine-note">Legacy sends the story passage to the selected parser using only the instruction below, then sends its returned tag prompt directly to Draw Things.</div>
              <div class="ld-anima-context-controls" style="margin-top:9px;display:none">
                <div class="ld-row ld-mobile-stack">
                  <div>
                    <span class="ld-label">Reference context</span>
                    <select class="ld-parser-context">
                      <option value="0">Current message only</option>
                      <option value="1">1 previous story message</option>
                      <option value="2">2 previous story messages</option>
                      <option value="3">3 previous story messages</option>
                      <option value="4">4 previous story messages</option>
                    </select>
                  </div>
                  <div style="display:flex;align-items:end;padding-bottom:5px">
                    <label style="display:flex;align-items:center;gap:7px;font-size:12px"><input type="checkbox" class="ld-use-loom-ledger" style="width:auto" /> Use latest &lt;loomledger&gt; as continuity reference</label>
                  </div>
                </div>
                <div class="ld-help">Prior messages and the latest Loom ledger may resolve clothing, accessories, props, location, and pronouns. Only the current message may supply the illustrated moment or anchor. This counts <strong>story</strong> messages: your own turns are included as well but do not use up the count, since a reply like &ldquo;I take her hand&rdquo; carries little scene.</div>
              </div>
              <div class="ld-help ld-story-last-status">Auto illustrations idle.</div>
              <div style="margin-top:11px;padding-top:9px;border-top:1px solid var(--ld-border, rgba(255,255,255,.08))">
                <div style="display:flex;align-items:center;gap:8px">
                  <span class="ld-label" style="margin:0">Cast — this chat</span>
                  <select class="ld-cast-pick" style="flex:1"></select>
                  <button class="ld-btn ld-compact" data-act="cast-duplicate" title="Copy this cast and use the copy here, so the original story keeps its own">Copy</button>
                </div>
                <div style="display:flex;gap:6px;align-items:center;margin-top:6px">
                  <span class="ld-label" style="margin:0;flex:0 0 auto">Playing as</span>
                  <select class="ld-chat-persona" style="flex:1"></select>
                </div>
                <div class="ld-help" style="margin-top:3px">Who <em>you</em> are in this chat. Lumiverse does not record a persona per chat, so Lumi Studio cannot read it — pick once and it is remembered for this chat only. This beats the cast's persona, so a new story is not stuck with whoever the last one was played as.</div>
                <label style="display:flex;align-items:center;gap:6px;margin-top:5px;font-size:12px">
                  <input type="checkbox" class="ld-cast-fantasy" />
                  <span>Fantasy setting — don't treat elves as a mistake</span>
                </label>
                <label style="display:flex;align-items:center;gap:6px;margin-top:4px;font-size:12px">
                  <input type="checkbox" class="ld-chat-leads" />
                  <span>Take the character and persona from the chat</span>
                </label>
                <div class="ld-help">On, this chat's own character card and persona are used for the two lead roles, so a new chat with a different persona just works. The cast still supplies the supporting characters and everyone's outfits. Off, the cast's own two leads are used — which pins them to every chat that shares the cast.</div>
                <div class="ld-cast-members" style="margin-top:4px"></div>
                <div class="ld-help ld-cast-summary" style="margin-top:4px"></div>
                <div class="ld-help">A cast is <strong>who</strong> is in this story. Your preset is <strong>what the picture looks like</strong> — model, LoRAs, steps, quality. Changing presets no longer changes who is in the scene, and a character the story introduces here stays here.</div>
                <div class="ld-status ld-cast-status" style="font-size:11px"></div>
              </div>
              <div style="margin-top:11px;padding-top:9px;border-top:1px solid var(--ld-border, rgba(255,255,255,.08))">
                <div style="display:flex;align-items:center;gap:8px">
                  <span class="ld-label" style="margin:0">Wardrobe of record — this chat</span>
                  <button class="ld-btn ld-compact" data-act="wardrobe-refresh" title="Reload saved clothing only; does not run the parser">Refresh ↻</button>
                  <button class="ld-btn ld-compact" data-act="wardrobe-sync" title="Optional: run the parser once to check the latest passage for clothing changes; no image is generated">Sync latest passage</button>
                  <button class="ld-btn ld-compact" data-act="wardrobe-review" title="Optional recovery: review recent clothing evidence and choose the current outfit">Review wardrobe</button>
                </div>
                <div class="ld-wardrobe-rows" style="margin-top:6px"></div>
                <div style="display:flex;gap:6px;align-items:center;margin-top:6px">
                  <select class="ld-wardrobe-add" style="flex:1"></select>
                  <button class="ld-btn ld-compact" data-act="wardrobe-add" title="Put this saved character into the cast this chat actually uses">Add to cast</button>
                </div>
                <div class="ld-help" style="margin-top:3px">Somebody in the story who is not on the character card — from a lorebook, say — goes here. This writes to whatever this chat reads from, which the preset editor's cast list does not.</div>
                <div class="ld-help">Keep the complete outfit here, with one garment per comma, including layers and shoes. The image prompt uses visible clothing; a covered shirt can remain saved beneath a hoodie. Save corrects one character, not a permanent lock: normal story scans update clothing from the passage and scene card while retaining unchanged garments. Clear returns that character to the saved default. Refresh only reloads this display. Sync latest passage is an optional extra parser check without generating an image.</div>
                <div class="ld-status ld-wardrobe-status" style="font-size:11px"></div>
              </div>
            </div>
            <div style="margin-top:11px;padding:8px 9px;border-radius:6px;background:var(--ld-soft, rgba(255,255,255,.04))">
              <label style="display:flex;align-items:center;gap:6px">
                <input type="checkbox" class="ld-direct-mode" />
                <span><strong>Direct mode</strong> — let the parser write the prompt</span>
              </label>
              <div class="ld-help" style="margin-top:4px">The parser reads your character sheets, wardrobe, and place. Single-character images use a tag run. With two to four people, Lumi Studio groups each person's saved appearance and current scene details under one heading, then uses short positional references for their interactions.</div>
            </div>
            <div class="ld-row" style="margin-top:9px">
              <div><span class="ld-label">Minimum images (0 = model decides)</span><input class="ld-minimg" type="number" min="0" max="4" step="1" /></div>
              <div><span class="ld-label">Maximum images</span><input class="ld-maximg" type="number" min="1" max="4" step="1" /></div>
            </div>
            <div style="margin-top:9px">
              <span class="ld-label">Maximum characters per image (Direct mode)</span>
              <select class="ld-maxsubjects">
                <option value="2">2 people (recommended)</option>
                <option value="3">3 people</option>
                <option value="4">4 people (less reliable)</option>
              </select>
              <div class="ld-help" style="margin-top:3px">Two to four people use the spatial format: one introduction per character and short positional references. Your saved adult age descriptions are preserved. This controls the maximum number of people, not the number of images.</div>
            </div>
          </div>
          <div class="ld-card">
            <span class="ld-label ld-parser-instruction-label">Legacy parser instruction</span>
            <textarea class="ld-parser-instr" style="min-height:110px"></textarea>
            <button class="ld-btn ld-compact" data-act="reset-parser" style="margin-top:6px">Reset to default</button>
          </div>
          <div class="ld-card">
            <span class="ld-label">Inline scene-selection guidance</span>
            <textarea class="ld-protocol" style="min-height:110px"></textarea>
            <button class="ld-btn ld-compact" data-act="reset-protocol" style="margin-top:6px">Reset to default</button>
          </div>
          <div class="ld-card ld-story-debug">
            <div class="ld-subtitle ld-parser-debug-title">What the last scan produced</div>
            <div class="ld-help">Always follows the newest parser run, including automatic scans and image reparses. The source line below identifies the exact message and selected swipe.</div>
            <div class="ld-story-debug-meta">No parser run has been recorded yet.</div>
            <span class="ld-label" style="margin-top:8px">Final Draw Things prompt</span>
            <textarea class="ld-story-final-prompt" readonly placeholder="No parser prompt has been generated yet."></textarea>
            <details class="ld-profile-block" open>
              <summary>Parsed scene / parser reply</summary>
              <div class="ld-profile-fields"><textarea class="ld-story-parsed" readonly></textarea></div>
            </details>
          </div>
        </div>
      </section>

      <section class="ld-view" data-view="presets">
        <div class="ld-form-view">
          <div class="ld-card">
            <div class="ld-subtitle">Reusable character library</div>
            <div class="ld-help">Save a character once, then link it into any Story preset — as the main character or as an additional cast member. Changes to a linked character apply everywhere it is used.</div>
            <button class="ld-btn" data-act="new-character" style="margin-top:8px">＋ New reusable character</button>
            <div class="ld-status ld-charlib-status" style="margin-top:6px"></div>
            <div class="ld-charlib-list" style="display:flex;flex-direction:column;gap:6px;margin-top:8px"></div>
          </div>
          <div class="ld-card">
            <div class="ld-subtitle">Reusable persona library</div>
            <div class="ld-help">Save a persona once, then link it into any Story preset. Changes to a linked persona apply everywhere it is used.</div>
            <button class="ld-btn" data-act="new-persona" style="margin-top:8px">＋ New reusable persona</button>
            <div class="ld-status ld-persona-status" style="margin-top:6px"></div>
            <div class="ld-persona-list" style="display:flex;flex-direction:column;gap:6px;margin-top:8px"></div>
          </div>
          <div class="ld-card">
            <div class="ld-subtitle">Places — what a location looks like</div>
            <div class="ld-help">Give a recurring location its own tags once. When the story mentions it by name or by one of its cues, those tags become the setting — instead of the model re-inventing the room every image. One per line:<br /><code>name = setting tags | aliases: cues | no: negative tags</code></div>
            <textarea class="ld-places" style="min-height:96px;margin-top:7px" placeholder="Jason's truck = truck interior, worn bench seat, dashboard, windshield | aliases: the truck, the cab, the pickup | no: car seat, bucket seat
the diner = diner, booth seating, formica table, neon sign | aliases: the diner, Ruby's"></textarea>
            <div class="ld-section-actions"><button class="ld-btn" data-act="save-places">Save places</button></div>
            <div class="ld-status ld-places-status" style="margin-top:6px"></div>
          </div>
          <div class="ld-persona-editor ld-card" style="display:none">
            <div class="ld-subtitle ld-lib-ed-title">Persona library editor</div>
            <div class="ld-row" style="margin-top:6px;align-items:center;gap:8px"><button class="ld-btn ld-compact" data-act="fill-lumicast">Fill from LumiCast</button><button class="ld-btn ld-compact" data-act="send-lumicast">Tweak in LumiCast</button><span class="ld-hint">Fill copies LumiCast’s latest character sheet into the fields below; nothing is saved until you save. Tweak sends this character to LumiCast to fix with Refine.</span></div>
            <span class="ld-label">Library name</span><input class="ld-persona-ed-name" placeholder="Eric" />
            <div class="ld-profile-grid" style="margin-top:7px">
              <div><span class="ld-label">Anchor / name</span><input class="ld-persona-ed-anchor" placeholder="Eric" /></div>
              <div><span class="ld-label">Count tag</span><input class="ld-persona-ed-count" placeholder="1boy" /></div>
            </div>
              <div style="margin-top:7px"><span class="ld-label">Name in prompts (optional)</span><input class="ld-persona-ed-promptname" placeholder="Price" /><div class="ld-hint">Only needed when the name means something to the image model — "Fanny" is booru slang, "Rose" draws roses. A surname does not help; use a name without the word at all.</div></div>
            <div><span class="ld-label">Stable subject phrase</span><input class="ld-persona-ed-subject" placeholder="adult man" /></div>
            <div><span class="ld-label">Always include (Direct mode)</span><input class="ld-persona-ed-identity" placeholder="futanari" /><div class="ld-hint">Non-negotiable identity tags. Direct mode restores these if the parser drops them. Stable futanari in Permanent appearance is also locked automatically.</div></div>
            <div><span class="ld-label">NovelAI exclusions (optional)</span><input class="ld-persona-ed-nai-negative" maxlength="500" placeholder="e.g. glasses, beard" /></div>
            <div><span class="ld-label">Permanent appearance tags</span><textarea class="ld-persona-ed-tags" style="min-height:58px"></textarea></div>
            <div><span class="ld-label">Description for MOSS (plain English)</span><textarea class="ld-persona-ed-moss" style="min-height:74px" placeholder="a slender, petite young man with a delicately feminine face: porcelain-pale skin, jet-black hair in an asymmetrical bob, amber eyes with long dark lashes…"></textarea><div class="ld-hint">Face and body only, each trait once. Clothes, pose and expression still come from the story. MOSS presets use this word for word instead of the tags above; Anima ignores it. Leave empty to build it from the tags.</div></div>
            <div><span class="ld-label">Attitude (how they come across)</span><input class="ld-persona-ed-attitude" placeholder="teasing, confident, sultry, likes being looked at" /><div class="ld-hint">A few plain words. A light guide for how they stand and what their face does when the story leaves it open. Never pasted into the prompt.</div></div>
            <div><span class="ld-label">Default outfit tags</span><textarea class="ld-persona-ed-outfit" style="min-height:48px"></textarea></div>
            <div class="ld-persona-ed-alternates"></div>
            <div><span class="ld-label">Default appearance state</span><input class="ld-persona-ed-default-state" placeholder="Default" /></div>
            <div><span class="ld-label">Appearance states / forms</span><textarea class="ld-persona-ed-states" style="min-height:92px" placeholder="Casual | casual clothes => t-shirt, jeans
Armored [outfit=omit; subject=armored man] | armor, battle gear => heavy plate armor"></textarea></div>
            <div class="ld-help">One per line: <code>Name [count=1boy; outfit=inherit|omit; subject=optional phrase] | recognition phrases =&gt; appearance tags</code>. Only the selected state is injected.</div>
            <div><span class="ld-label">Named looks (clothing)</span><textarea class="ld-persona-ed-looks" style="min-height:74px" placeholder="formal = black suit, tie | aliases: the suit
gym = tank top, shorts | aliases: the gym"></textarea></div>
            <div><span class="ld-label">Default look</span><input class="ld-persona-ed-default-look" placeholder="(none)" /></div>
            <div class="ld-help">A <b>look</b> is clothing, not a body — use appearance states for transformations. One per line: <code>name = outfit tags | aliases: cues | no: negative tags</code>. A look is applied when the passage names it or an alias appears, then ordinary outfit tracking takes over.</div>
            <div><span class="ld-label">Partial features</span><textarea class="ld-persona-ed-features" style="min-height:48px" placeholder="wolf eyes = yellow eyes, slit pupils"></textarea></div>
            <div class="ld-help">Optional, one per line: <code>name = tags</code>. A feature is one piece of a transformation that can show on its own — <code>wolf eyes = yellow eyes, slit pupils</code>. The parser turns these on for a partial change ("only his eyes shifted") instead of switching the whole appearance state, which would transform the entire character.</div>
            <div><span class="ld-label">Named props / visual aliases</span><textarea class="ld-persona-ed-aliases" style="min-height:48px" placeholder="Mercy = oversized two-handed warhammer, long dark haft, short rear spike"></textarea><div class="ld-help">One Name = description per line. Up to 8 props; each description allows 32 words / 256 characters. Used in Direct mode when the prop is visible, not automatically equipped.</div></div>
            <div><span class="ld-label">Conditional visible anatomy</span><textarea class="ld-persona-ed-anatomy" style="min-height:48px"></textarea></div>
            <div><span class="ld-label">Conditional anatomy rule</span><select class="ld-persona-ed-anatomy-mode"><option value="relevant">Only when explicitly named and visible in story</option><option value="always">Include in every NSFW/explicit scene</option><option value="manual">Never include automatically</option></select></div>
            <div class="ld-row" style="margin-top:10px"><button class="ld-btn ld-primary ld-lib-ed-save" data-act="persona-save">Save persona</button><button class="ld-btn" data-act="persona-cancel">Cancel</button></div>
            <div class="ld-status ld-persona-ed-status" style="margin-top:6px"></div>
          </div>
          <div class="ld-card">
            <div class="ld-subtitle">Preset manager</div>
            <div class="ld-help">Presets pin the complete story recipe. Studio experiments remain separate until you explicitly save them.</div>
            <button class="ld-btn" data-act="new-preset" style="margin-top:8px">＋ New preset from synced state</button>
            <div class="ld-status ld-preset-status" style="margin-top:6px"></div>
          </div>
          <div class="ld-preset-list" style="display:flex;flex-direction:column;gap:6px"></div>
          <div class="ld-editor ld-card" style="display:none">
            <div class="ld-subtitle">Preset editor</div>
            <span class="ld-label">Name</span><input class="ld-ed-name" />
            <span class="ld-label">Image renderer</span><select class="ld-ed-backend"><option value="drawthings">Draw Things</option><option value="swarmui">SwarmUI</option><option value="nanogpt">NanoGPT (online)</option><option value="dtcloud">Draw Things cloud</option><option value="novelai">NovelAI (online)</option></select>
            <div class="ld-hint">Renderer is saved with this preset. Switching starts a fresh render configuration; your character library is unchanged.</div>
            <span class="ld-label" style="margin-top:7px">Model</span><input class="ld-ed-model" list="ld-model-catalog-ed" placeholder="— choose or type a model —" /><datalist id="ld-model-catalog-ed"></datalist><input class="ld-ed-nano-search" type="search" placeholder="Search models…" style="display:none" aria-label="Search NanoGPT models" /><select class="ld-ed-nano-pick" style="display:none" aria-label="NanoGPT model"></select><div class="ld-hint ld-ed-model-hint">Installed models autocomplete for the selected renderer. SwarmUI accepts its own model filenames, not Draw Things checkpoints.</div><div class="ld-hint ld-ed-nano-hint" style="display:none">Type or pick a NanoGPT model, for example <code>fal-ai/moss-image</code> for MOSS Image. Steps and CFG are sent only when the model takes them; leave them empty to use NanoGPT’s defaults. LoRAs and samplers are not available online.</div><div class="ld-hint ld-ed-dtcloud-hint" style="display:none">Made on Draw Things’ cloud by the LS Cloud Helper on your Mac. The model is a Draw Things model file: <code>moss_image_sft_q8p.ckpt</code> is MOSS Image SFT, <code>moss_image_base_q8p.ckpt</code> is MOSS Image Base. Empty steps, CFG and shift use MOSS’s 50, 3 and 5. LoRAs must first be added to your Draw Things cloud storage with <code>ls-cloud-helper add-lora</code>; they then appear in the LoRA list.</div><select class="ld-ed-nai-model" style="display:none" aria-label="NovelAI model"></select><div class="ld-hint ld-ed-novelai-hint" style="display:none">Made on NovelAI’s servers with your NovelAI API token (Settings → Image apps). Up to 28 steps at normal size is free on Opus; more costs Anlas. Medium effort is faster and uses NovelAI’s fixed settings (14 steps, no negative prompt). LoRAs do not apply. <button class="ld-btn ld-compact ld-ed-nai-reset" type="button" style="margin-top:5px">Go back to the starting NovelAI style</button><span class="ld-label" style="margin-top:7px">Undesired Content preset</span><select class="ld-ed-nai-uc"><option value="heavy">Heavy (NovelAI’s default)</option><option value="light">Light</option><option value="human">Human focus</option><option value="none">None</option></select><div class="ld-hint">Same as the preset menu under NovelAI’s Undesired Content box: its words are added before the negative prompt below, as the website does.</div><label class="ld-label" style="margin-top:7px" for="ld-nai-people">Story characters</label>
            <select id="ld-nai-people" class="ld-ed-nai-boxes">
              <option value="auto">Automatic (recommended)</option>
              <option value="boxes">Always use Character boxes</option>
              <option value="inline">One prompt with | separators</option>
            </select>
            <div class="ld-hint">On V5, Automatic gives each person in a group a separate box for their appearance and clothes. Solo scenes use one prompt unless the character has individual exclusions. V4.5 keeps inline separators.</div></div><div class="ld-status ld-ed-nano-status"></div>
            <div class="ld-row" style="margin-top:7px">
              <div><span class="ld-label">Sampler</span><select class="ld-ed-sampler"><option value="">— choose sampler —</option></select></div>
              <div class="ld-ed-scheduler-field" style="display:none"><span class="ld-label">Scheduler</span><select class="ld-ed-scheduler" title="Blank uses SwarmUI's default."></select></div>
            </div>
            <div class="ld-ed-swarm-settings" style="display:none"><details><summary>Additional SwarmUI parameters (advanced)</summary><textarea class="ld-ed-swarm-params" placeholder="{}"></textarea><div class="ld-help">Native SwarmUI parameters as JSON. Sampler and scheduler are controlled above.</div></details></div>
            <div class="ld-row" style="margin-top:7px">
              <div><span class="ld-label">Steps</span><input class="ld-ed-steps" type="number" min="1" max="150" /></div>
              <div><span class="ld-label">CFG</span><input class="ld-ed-cfg" type="number" step="0.5" min="0" /></div>
              <div class="ld-ed-shift-field" style="display:none"><span class="ld-label">Shift</span><input class="ld-ed-shift" type="number" step="0.5" min="0" /></div>
            </div>
            <div class="ld-help ld-ed-guidance-note" role="status" style="display:none"></div>
            <div class="ld-ed-dtsettings-box" style="display:none;margin-top:7px">
              <span class="ld-label">Draw Things settings (optional)</span>
              <textarea class="ld-ed-dtsettings" rows="3" spellcheck="false" placeholder="Paste from Draw Things: settings panel, the … menu, Copy Configuration"></textarea>
              <div class="ld-hint">Makes cloud pictures match the Draw Things app: its steps, CFG, shift, sampler, seed mode, sharpness and other settings are used as they are. Size, seed and prompt still come from Lumi Studio, and LoRAs picked below replace the app's. Leave empty to use the boxes above.</div>
              <div class="ld-status ld-ed-dtsettings-status"></div>
            </div>
            <div class="ld-row" style="margin-top:7px">
              <div><span class="ld-label">Width</span><input class="ld-ed-w" type="number" step="64" min="256" /></div>
              <div><span class="ld-label">Height</span><input class="ld-ed-h" type="number" step="64" min="256" /></div>
            </div>
            <label class="ld-check" style="margin-top:7px"><input type="checkbox" class="ld-ed-smart-size" /> Pick the size for each picture</label>
            <div class="ld-hint">Width × height becomes the most it will use. A close-up of one person gets about half the pixels and draws faster; three or more people or a wide shot get the full size. New pipeline only. NovelAI presets always use the full size.</div>
            <span class="ld-label" style="margin-top:7px">Adult pictures (NSFW and explicit)</span><select class="ld-ed-adult-preset"><option value="">Draw with this preset</option><option value="__prompt__">Prompt only (copy into Draw Things+)</option></select>
            <div class="ld-hint">Choose another preset to draw them with, such as a Draw Things cloud MOSS preset. Everything else is drawn with this preset. Prompt only puts their prompt in the clipboard sheet to make in Draw Things+ and paste back.</div>
            <span class="ld-label" style="margin-top:9px">Setting</span><textarea class="ld-ed-setting" rows="2" placeholder="e.g. Warhammer 40K — or leave empty for your own worlds"></textarea>
            <div class="ld-hint">The world this preset’s chats take place in. The parser draws things the way this setting does and lists their names; LS checks each name on Danbooru and sends the name when the image model knows it, or a plain description when it does not. You can add short notes, e.g. “Tyranids: living chitin, no armour.”</div><label class="ld-check" style="margin-top:7px"><input type="checkbox" class="ld-ed-place-pictures" /> Pictures of places and things on their own</label><div class="ld-hint">When the story arrives somewhere new or shows something for the first time, the picture can be of that alone, with no people in it.</div>
            <span class="ld-label" style="margin-top:9px">LoRAs</span>
            <div class="ld-ed-loras" style="display:flex;flex-direction:column;gap:5px"></div>
            <button class="ld-btn ld-compact" data-act="ed-addlora" style="margin-top:5px">＋ LoRA</button>
            <span class="ld-label" style="margin-top:9px">Quality tags (always first)</span><input class="ld-ed-quality" />
            <div class="ld-help" style="margin-top:11px;padding:7px 9px;border-radius:6px;background:var(--ld-soft, rgba(255,255,255,.04))">
              <strong>Characters have moved.</strong> Who is in a story is now a <strong>cast</strong>, set per chat in the Story tab — so changing this preset no longer changes who is in the scene or what they are wearing. The two profiles below still work and are still the fallback for a chat with no cast bound. Nothing here has been deleted or altered.
            </div>
            <details class="ld-profile-block">
              <summary>Main character identity profile <span style="opacity:.55">(fallback — casts take precedence)</span></summary>
              <div class="ld-profile-fields">
                <div><span class="ld-label">Character source</span><select class="ld-ed-char-link"><option value="">Local profile stored in this preset</option></select></div>
                <div class="ld-help">Link a reusable character from the library, or keep a local one-off character in this preset. Linked library profiles are edited from the Character Library above.</div>
                <div class="ld-profile-grid">
                  <div><span class="ld-label">Anchor / name</span><input class="ld-ed-char-anchor" placeholder="Mara" /></div>
                  <div><span class="ld-label">Count tag</span><input class="ld-ed-char-count" placeholder="1girl" /></div>
                </div>
                  <div style="margin-top:7px"><span class="ld-label">Name in prompts (optional)</span><input class="ld-ed-char-promptname" placeholder="Price" /><div class="ld-hint">Only needed when the name means something to the image model — "Fanny" is booru slang, "Rose" draws roses. A surname does not help; use a name without the word at all.</div></div>
                <div><span class="ld-label">Stable subject phrase</span><input class="ld-ed-char-subject" placeholder="adult woman" /></div>
                <div><span class="ld-label">Always include (direct mode)</span><input class="ld-ed-char-identity" placeholder="futanari" /></div>
                <div><span class="ld-label">Permanent appearance tags</span><textarea class="ld-ed-chartags" style="min-height:58px" placeholder="feminine appearance, tall, curvy, long black hair, green eyes"></textarea></div>
                <div><span class="ld-label">Default outfit tags</span><textarea class="ld-ed-char-outfit" style="min-height:48px" placeholder="black fitted jacket, dark trousers"></textarea></div>
                <div class="ld-ed-char-alternates"></div>
                <div><span class="ld-label">Default appearance state</span><input class="ld-ed-char-default-state" placeholder="Human" /></div>
                <div><span class="ld-label">Appearance states / forms</span><textarea class="ld-ed-char-states" style="min-height:92px" placeholder="Human [count=1boy; outfit=inherit; subject=adult human man] | human form, unshifted => broad shoulders, messy dark brown hair
Hybrid [count=1boy; outfit=inherit; subject=humanoid werewolf] | hybrid form, half-shifted => wolf ears, partial muzzle, furred arms, claws, tail
Wolf [count=1other; outfit=omit; appearance=replace; subject=massive wolf] | wolf form, fully shifted, on four paws => dark brown fur, amber eyes, quadruped"></textarea></div>
                <div class="ld-row ld-mobile-stack"><div><span class="ld-label">Named looks (clothing)</span><textarea class="ld-ed-char-looks" style="min-height:74px" placeholder="formal = black evening gown, heels | aliases: gala, the gown | no: jeans
swim = blue bikini | aliases: the pool"></textarea><div class="ld-hint">A <b>look</b> is a set of clothes, not a body — appearance states are for transformations. A look is applied when the passage names it or one of its <b>aliases</b> appears; from then on ordinary outfit tracking takes over, so an incidental change still sticks. Leave blank if you do not use them.</div></div>
                <div style="flex:0 0 170px"><span class="ld-label">Default look</span><input class="ld-ed-char-default-look" placeholder="(none)" /><div class="ld-hint">Used when nothing names or implies one.</div></div></div>
                <div class="ld-help">Optional, one per line: <code>Name [count=...; outfit=inherit|omit; appearance=inherit|replace; subject=...] | recognition phrases =&gt; appearance tags</code>. Shared traits stay under Permanent appearance; only one saved state is injected at a time. Use <code>appearance=replace</code> for a transformation that should drop the permanent traits entirely — a fully shifted werewolf otherwise keeps its human hair and eye colour alongside its fur.</div>
                <div><span class="ld-label">Partial features</span><textarea class="ld-ed-char-features" style="min-height:48px" placeholder="wolf eyes = yellow eyes, slit pupils
claws = claws, elongated nails
fangs = fangs, sharp teeth"></textarea></div>
                <div class="ld-help">Optional, one per line: <code>name = tags</code>. A feature is one piece of a transformation that can show on its own — <code>wolf eyes = yellow eyes, slit pupils</code>. The parser turns these on for a partial change ("only his eyes shifted") instead of switching the whole appearance state, which would transform the entire character.</div>
                <div><span class="ld-label">Named props / visual aliases</span><textarea class="ld-ed-char-aliases" style="min-height:48px" placeholder="Mercy = oversized two-handed warhammer, long dark haft, short rear spike"></textarea><div class="ld-help">One Name = description per line. Up to 8 props; each description allows 32 words / 256 characters. Used in Direct mode when the prop is visible, not automatically equipped.</div></div>
                <div class="ld-help">Optional, one per line: <code>proper name = visual description</code>. The description is injected only when that prop appears in this character's parsed scene.</div>
                <div><span class="ld-label">Conditional visible anatomy</span><textarea class="ld-ed-char-anatomy" style="min-height:48px" placeholder="penis"></textarea></div>
                <div><span class="ld-label">Conditional anatomy rule</span><select class="ld-ed-char-anatomy-mode"><option value="relevant">Only when explicitly named and visible in story</option><option value="always">Include in every NSFW/explicit scene</option><option value="manual">Never include automatically</option></select></div>
                <div class="ld-help">Enter only concrete anatomy that may be hidden by clothing or framing, such as penis. Put identity and presentation tags—femboy, feminine male, trans woman, androgynous—and stable body traits under Permanent appearance. Unsupported phrases are ignored by the Anima compiler.</div>
              </div>
            </details>
            <details class="ld-profile-block">
              <summary>User / persona identity profile</summary>
              <div class="ld-profile-fields">
                <div><span class="ld-label">Persona source</span><select class="ld-ed-persona-link"><option value="">Local profile stored in this preset</option></select></div>
                <div class="ld-help">Link a reusable persona from the library, or keep a local one-off persona in this preset. Linked library profiles are edited from the Persona Library above.</div>
                <div class="ld-profile-grid">
                  <div><span class="ld-label">Anchor / name</span><input class="ld-ed-persona-anchor" placeholder="User" /></div>
                  <div><span class="ld-label">Count tag</span><input class="ld-ed-persona-count" placeholder="1boy" /></div>
                </div>
                  <div style="margin-top:7px"><span class="ld-label">Name in prompts (optional)</span><input class="ld-ed-persona-promptname" placeholder="Price" /><div class="ld-hint">Only needed when the name means something to the image model — "Fanny" is booru slang, "Rose" draws roses. A surname does not help; use a name without the word at all.</div></div>
                <div><span class="ld-label">Stable subject phrase</span><input class="ld-ed-persona-subject" placeholder="adult man" /></div>
                <div><span class="ld-label">Permanent appearance tags</span><textarea class="ld-ed-personatags" style="min-height:58px"></textarea></div>
                <div><span class="ld-label">Default outfit tags</span><textarea class="ld-ed-persona-outfit" style="min-height:48px"></textarea></div>
                <div class="ld-ed-persona-alternates"></div>
                <div><span class="ld-label">Default appearance state</span><input class="ld-ed-persona-default-state" placeholder="Default" /></div>
                <div><span class="ld-label">Appearance states / forms</span><textarea class="ld-ed-persona-states" style="min-height:92px"></textarea></div>
                <div class="ld-row ld-mobile-stack"><div><span class="ld-label">Named looks (clothing)</span><textarea class="ld-ed-persona-looks" style="min-height:74px" placeholder="formal = black evening gown, heels | aliases: gala, the gown | no: jeans
swim = blue bikini | aliases: the pool"></textarea><div class="ld-hint">A <b>look</b> is a set of clothes, not a body — appearance states are for transformations. A look is applied when the passage names it or one of its <b>aliases</b> appears; from then on ordinary outfit tracking takes over, so an incidental change still sticks. Leave blank if you do not use them.</div></div>
                <div style="flex:0 0 170px"><span class="ld-label">Default look</span><input class="ld-ed-persona-default-look" placeholder="(none)" /><div class="ld-hint">Used when nothing names or implies one.</div></div></div>
                <div class="ld-help">Optional, one per line: <code>Name [count=...; outfit=inherit|omit; subject=...] | recognition phrases =&gt; appearance tags</code>.</div>
                <div><span class="ld-label">Partial features</span><textarea class="ld-ed-persona-features" style="min-height:48px" placeholder="wolf eyes = yellow eyes, slit pupils"></textarea></div>
                <div class="ld-help">Optional, one per line: <code>name = tags</code>. A feature is one piece of a transformation that can show on its own — <code>wolf eyes = yellow eyes, slit pupils</code>. The parser turns these on for a partial change ("only his eyes shifted") instead of switching the whole appearance state, which would transform the entire character.</div>
                <div><span class="ld-label">Named props / visual aliases</span><textarea class="ld-ed-persona-aliases" style="min-height:48px" placeholder="Mercy = oversized two-handed warhammer, long dark haft, short rear spike"></textarea><div class="ld-help">One Name = description per line. Up to 8 props; each description allows 32 words / 256 characters. Used in Direct mode when the prop is visible, not automatically equipped.</div></div>
                <div class="ld-help">Optional, one per line: <code>proper name = visual description</code>. The description is injected only when that prop appears in this persona's parsed scene.</div>
                <div><span class="ld-label">Conditional visible anatomy</span><textarea class="ld-ed-persona-anatomy" style="min-height:48px"></textarea></div>
                <div><span class="ld-label">Conditional anatomy rule</span><select class="ld-ed-persona-anatomy-mode"><option value="relevant">Only when explicitly named and visible in story</option><option value="always">Include in every NSFW/explicit scene</option><option value="manual">Never include automatically</option></select></div>
                <div class="ld-help">Enter only concrete anatomy that may be hidden by clothing or framing, such as penis. Put identity and presentation tags—femboy, feminine male, trans woman, androgynous—and stable body traits under Permanent appearance. Unsupported phrases are ignored by the Anima compiler.</div>
              </div>
            </details>
            <details class="ld-profile-block">
              <summary>Additional cast (saved characters)</summary>
              <div class="ld-profile-fields">
                <div class="ld-help">Add up to 4 saved characters from the Character Library beyond the main character and persona. Each gets its own named ref, locked appearance, states, and anatomy rules in the parser and compiler. The parser illustrates whoever is present in the scene — cast members who do not appear in a passage are simply not drawn.</div>
                <div class="ld-row">
                  <div style="flex:1"><select class="ld-ed-cast-select"><option value="">— choose a saved character —</option></select></div>
                  <button class="ld-btn ld-compact" data-act="ed-cast-add" style="flex:0 0 auto">＋ Add to cast</button>
                </div>
                <div class="ld-ed-cast-list" style="display:flex;flex-direction:column;gap:5px;margin-top:6px"></div>
              </div>
            </details>
            <span class="ld-label" style="margin-top:7px">Scene anchor (default location)</span><input class="ld-ed-scene-anchor" placeholder="mycetheric grove, pink bioluminescent mushrooms, glowing moss" />
            <label class="ld-check" style="display:flex;align-items:center;gap:7px;margin-top:9px;font-size:12px"><input type="checkbox" class="ld-ed-break" style="width:auto" /> Separate each character with BREAK</label>
            <div class="ld-hint">Inserts BREAK between the characters in a multi-subject prompt. BREAK resets the attention chunk, which is what keeps one character's hair, build or clothes from reaching another. Only add BREAK to your quality tags — never to a character's own tags, or it lands mid-description.</div>
            <div class="ld-help">Where this story takes place, as tags. The parser is a separate, stateless call that only sees the current passage and a short recency window — during a long scene the prose stops naming the location, so it can go blind to it and invent one. This is handed over on every request as the established location. Lumi Studio updates its own record when a passage clearly moves the characters; this is the starting point and the fallback.</div>
            <span class="ld-label" style="margin-top:7px">Banned tags</span><input class="ld-ed-banned" />
            <span class="ld-label" style="margin-top:9px">Anima artist index</span>
            <div class="ld-help" style="margin-top:2px">An artist tag Anima was never trained on is <strong>ignored in silence</strong> — no error, just a blander image and no way to tell the style did nothing. Paste an artist index here once and Lumi Studio will check your <code>@tags</code> and suggest the near miss. Not bundled: 59,000 names is a megabyte of dead weight for everyone who never loads it.</div>
            <textarea class="ld-artist-index" rows="3" placeholder="One artist name per line. A leading @ and a trailing work count are both fine."></textarea>
            <div style="display:flex;gap:6px;align-items:center;margin-top:4px">
              <button class="ld-btn ld-compact" data-act="artist-load">Load index</button>
              <button class="ld-btn ld-compact" data-act="artist-check">Check my tags</button>
              <button class="ld-btn ld-compact" data-act="artist-clear">Clear</button>
            </div>
            <div class="ld-status ld-artist-status" style="font-size:11px"></div>
            <span class="ld-label" style="margin-top:7px">Prompt prefix</span><textarea class="ld-ed-prefix" style="min-height:58px"></textarea>
            <span class="ld-label" style="margin-top:7px">Negative prompt</span><textarea class="ld-ed-negative" style="min-height:58px"></textarea>
            <div class="ld-row" style="margin-top:10px"><button class="ld-btn ld-primary" data-act="ed-save">Save preset</button><button class="ld-btn" data-act="ed-cancel">Cancel</button></div>
            <div class="ld-status ld-ed-status" style="margin-top:6px"></div>
          </div>
        </div>
      </section>

      <section class="ld-view" data-view="caption">
        <div class="ld-form-view">
          <div class="ld-card">
            <div class="ld-subtitle">Picture</div>
            <div class="ld-cap-pick">
              <div class="ld-cap-preview"><img class="ld-cap-img" alt="Picture to caption" hidden /><div class="ld-cap-empty ld-help">No picture yet.</div></div>
              <div class="ld-cap-pick-side">
                <button class="ld-btn ld-cap-file-btn">Choose a file…</button>
                <input type="file" class="ld-cap-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden />
                <div class="ld-help">Or drop a picture here, or pick one of your pictures below. In the picture viewer, Details → “Caption this” sends a picture here too.</div>
              </div>
            </div>
            <div class="ld-cap-recent"></div>
            <span class="ld-label" style="margin-top:10px">What you already know about it (optional)</span>
            <textarea class="ld-cap-facts" spellcheck="true" style="min-height:52px" placeholder="e.g. The person is a femboy, not a woman. The setting is Warhammer 40K."></textarea>
            <div class="ld-help">Treated as fact, even where the picture is unclear. Cleared when you pick another picture.</div>
          </div>
          <div class="ld-card">
            <div class="ld-subtitle">Prompt</div>
            <div class="ld-row ld-mobile-stack" style="align-items:flex-end">
              <div style="flex:1 1 220px"><span class="ld-label">Saved prompts</span><select class="ld-cap-prompt-select"></select></div>
              <div style="display:flex;gap:6px;flex:0 0 auto">
                <button class="ld-btn ld-cap-save" title="Save the text below into this prompt">Save</button>
                <button class="ld-btn ld-cap-save-new" title="Save the text below as a new prompt with its own name">Save as new</button>
                <button class="ld-btn ld-cap-delete" title="Delete this saved prompt">Delete</button>
              </div>
            </div>
            <div class="ld-cap-name-row" style="display:none;gap:6px;margin-top:7px">
              <input class="ld-cap-name" placeholder="Name for the new prompt" style="flex:1" />
              <button class="ld-btn ld-primary ld-cap-name-ok">Save</button>
              <button class="ld-btn ld-cap-name-cancel">Cancel</button>
            </div>
            <textarea class="ld-cap-prompt" spellcheck="false" style="min-height:120px;margin-top:7px" placeholder="What should the model write about the picture?"></textarea>
            <div class="ld-status ld-cap-prompt-status"></div>
          </div>
          <div class="ld-card">
            <div class="ld-subtitle">Model</div>
            <div class="ld-row ld-mobile-stack">
              <div><span class="ld-label">Connection</span><select class="ld-cap-conn"><option value="">Same as the parser</option></select></div>
              <div><span class="ld-label">Model (leave empty)</span><input class="ld-cap-model" placeholder="leave empty to use the connection's own model" /></div>
            </div>
            <div class="ld-help">The model has to be able to see pictures. Your parser model may not.</div>
          </div>
          <div class="ld-card">
            <button class="ld-btn ld-primary ld-cap-run" style="width:100%">Caption</button>
            <div class="ld-status ld-cap-status" style="margin-top:6px"></div>
            <textarea class="ld-cap-result" spellcheck="false" style="min-height:140px;margin-top:7px" placeholder="The caption appears here."></textarea>
            <div class="ld-row" style="margin-top:7px">
              <button class="ld-btn ld-cap-copy">Copy</button>
              <button class="ld-btn ld-cap-use" title="Put this into Studio's prompt box">Use in Studio</button>
            </div>
          </div>
        </div>
      </section>

      <section class="ld-view" data-view="settings">
          <nav class="ld-settings-rail" role="tablist">
            <button class="ld-settings-tab ld-active" data-settings-tab="connection">Connection</button>
            <button class="ld-settings-tab" data-settings-tab="parser">Parser</button>
            <button class="ld-settings-tab" data-settings-tab="advanced">Advanced</button>
          </nav>
        <div class="ld-form-view">
          <div data-settings-section="parser" class="ld-card">
            <div class="ld-subtitle">Parser connection</div>
            <div class="ld-row ld-mobile-stack">
              <div><span class="ld-label">Connection</span><div style="display:flex;gap:6px;align-items:center"><select class="ld-parser-conn" style="flex:1"><option value="">— default connection —</option></select><button class="ld-btn ld-compact" data-act="refresh-parser-sources" title="Reload available parser connections">↻</button></div></div>
              <div><span class="ld-label">Model override (leave empty)</span><div style="display:flex;gap:6px;align-items:center"><input class="ld-parser-model" style="flex:1" placeholder="leave empty to use the connection's own model" /><button class="ld-btn ld-compact ld-clear-override" data-act="clear-model-override" title="Go back to the connection's own model" style="display:none">Clear</button></div><div class="ld-model-override-note" style="font-size:11px;margin-top:4px"></div></div>
              <div><span class="ld-label">Temperature</span><input class="ld-parser-temperature" type="number" min="0" max="2" step="0.05" value="0.2" /><div class="ld-hint">Parser sampling temperature. Some models want a specific value; 0.2 is Lumi Studio's default.</div></div>
              <div>
                <span class="ld-label">Settings Draw Things refused</span>
                <div style="display:flex;gap:6px;align-items:center">
                  <span class="ld-rejected-keys" style="flex:1;font-size:12px;opacity:.8">none</span>
                  <button class="ld-btn ld-compact" data-act="clear-rejected-keys">Clear</button>
                </div>
                <div class="ld-hint">Draw Things refuses an entire generation if one setting is not in its API, so refused settings are remembered and omitted. Clear this after updating Draw Things to try them again.</div>
              </div>
              <div><span class="ld-label">Parser output budget (tokens)</span><input class="ld-parser-maxtokens" type="number" min="1200" max="32000" step="500" placeholder="12000" /><div class="ld-hint">First-attempt <code>max_tokens</code>. The JSON needs ~700; the rest is headroom for a provider that will not turn reasoning off. Lower it to ~4000 only once the log shows reasoning is genuinely off.</div></div>
              <div><span class="ld-label">Parser request overrides (JSON, advanced)</span><textarea class="ld-parser-overrides" style="min-height:64px;font-family:ui-monospace,monospace;font-size:12px" placeholder='{"reasoning":{"enabled":false}}'></textarea><div class="ld-hint">Merged into the parser request. Use this to force a provider-specific setting — most often turning reasoning off. Check the Spindle log for <code>reasoning_tokens=</code> after a scan to see whether it worked.</div></div>
            </div>
          </div>
          <div data-settings-section="connection" class="ld-card">
            <div class="ld-subtitle">SwarmUI</div>
            <span class="ld-label">Server address</span><input class="ld-swarm-url" value="http://localhost:7801" />
            <div class="ld-help">For SwarmUI on this Mac, keep http://localhost:7801. The Lumiverse server makes the connection, including when you use your phone. Keep SwarmUI running. This preview supports local access without an account login.</div>
            <button class="ld-btn" data-act="swarm-test">Save address and test SwarmUI</button>
            <div class="ld-status ld-swarm-status"></div>
          </div>
          <div data-settings-section="connection" class="ld-card">
            <div class="ld-subtitle">NanoGPT (online)</div>
            <span class="ld-label">API key</span><input class="ld-nano-key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your NanoGPT API key" />
            <div class="ld-help">Pictures are made on NanoGPT’s servers and paid from your NanoGPT balance. The key is kept in Lumiverse’s secure storage and is not shown again. The same key can also be used by Lumiverse’s own image connection. To use it here, make a preset with NanoGPT as its image app.</div>
            <div class="ld-row" style="margin-top:6px"><button class="ld-btn" data-act="nano-save">Save key</button><button class="ld-btn" data-act="nano-clear">Remove key</button></div>
            <div class="ld-status ld-nano-status"></div>
          </div>
          <div data-settings-section="connection" class="ld-card">
            <div class="ld-subtitle">NovelAI (online)</div>
            <span class="ld-label">API token</span><input class="ld-novelai-key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your NovelAI API token" />
            <div class="ld-help">Get it on novelai.net: Account Settings → Get Persistent API Token. It is kept in Lumiverse’s secure storage and is not shown again. To use it, make a preset with NovelAI as its image app.</div>
            <div class="ld-row" style="margin-top:6px"><button class="ld-btn" data-act="novelai-save">Save token</button><button class="ld-btn" data-act="novelai-clear">Remove token</button></div>
            <div class="ld-status ld-novelai-status"></div>
          </div>
          <div data-settings-section="connection" class="ld-card">
            <div class="ld-subtitle">Gelbooru (optional)</div>
            <div class="ld-help">LS checks names from a preset’s Setting on Danbooru, which needs no key. When Danbooru is down it asks Gelbooru instead, which works better with your key. Paste the line from Gelbooru → My Account → Options → API Access Credentials (it has both values).</div>
            <span class="ld-label">API key (or the whole “&api_key=…&user_id=…” line)</span><input class="ld-gel-key" type="password" autocomplete="off" spellcheck="false" />
            <span class="ld-label">User ID (the number)</span><input class="ld-gel-user" type="text" autocomplete="off" spellcheck="false" />
            <div class="ld-row" style="margin-top:6px"><button class="ld-btn" data-act="gel-save">Save</button><button class="ld-btn" data-act="gel-test">Test connection</button><button class="ld-btn" data-act="gel-clear">Remove</button></div>
            <div class="ld-status ld-gel-status"></div>
          </div>
          <div data-settings-section="connection" class="ld-card">
            <div class="ld-subtitle">Draw Things cloud helper</div>
            <div class="ld-help">A small program on this Mac sends pictures to Draw Things’ cloud with your Draw Things+ key, which stays in the Mac’s Keychain. To use it, make a preset with Draw Things cloud as its image app. Draw Things+ covers 200 cloud pictures a month.</div>
            <div class="ld-row" style="margin-top:6px"><button class="ld-btn" data-act="dtcloud-check">Check the helper</button></div>
            <div class="ld-status ld-dtcloud-status"></div>
          </div>
          <div data-settings-section="connection" class="ld-card">
            <div class="ld-subtitle">Draw Things API</div>
            <div class="ld-row ld-mobile-stack">
              <div><span class="ld-label">Host</span><input class="ld-host" /></div>
              <div style="flex:0 0 120px"><span class="ld-label">Port</span><input class="ld-port" type="number" /></div>
            </div>
            <div class="ld-section-actions"><button class="ld-btn" data-act="save-settings">Save connections</button><button class="ld-btn" data-act="test">Test Draw Things</button></div>
          </div>
          <div data-settings-section="connection" class="ld-card">
            <div class="ld-subtitle">Lumi Studio Bridge catalog</div>
            <div class="ld-row ld-mobile-stack">
              <div><span class="ld-label">Host</span><input class="ld-bridge-host" value="127.0.0.1" /></div>
              <div style="flex:0 0 120px"><span class="ld-label">Port</span><input class="ld-bridge-port" type="number" value="7863" /></div>
            </div>
            <button class="ld-btn" data-act="test-bridge" style="margin-top:7px">Test Bridge and reload catalog</button>
            <div class="ld-status ld-bridge-status" style="margin-top:6px"></div>
            <div class="ld-help" style="margin-top:5px">The extension backend connects locally on your Mac, so catalog dropdowns still work while Lumiverse is open on your phone.</div>
          </div>
          <div data-settings-section="advanced" class="ld-card">
            <div class="ld-subtitle">Draw Things Cloud Compute</div>
            <label class="ld-check"><input type="checkbox" class="ld-cloud-enabled" /> <span>Generate on Draw Things cloud instead of this Mac</span></label>
            <div class="ld-row ld-mobile-stack" style="margin-top:7px">
              <div><span class="ld-label">Relay host</span><input class="ld-cloud-host" value="127.0.0.1" /></div>
              <div style="flex:0 0 120px"><span class="ld-label">Port</span><input class="ld-cloud-port" type="number" value="7864" /></div>
            </div>
            <div style="margin-top:7px"><span class="ld-label">Cloud model</span><input class="ld-cloud-model" placeholder="e.g. flux_2_klein_4b_q8p.ckpt or hf://…" /><div class="ld-hint">A <b>catalog</b> id or Hugging Face link — <b>not</b> a local filename. Cloud Compute only runs models from the Official or Community channels, which is why your local Anima file is refused.</div></div>
            <label class="ld-check" style="margin-top:7px"><input type="checkbox" class="ld-cloud-fallback" checked /> <span>If cloud fails, generate locally instead of not at all</span></label>
            <button class="ld-btn" data-act="test-cloud" style="margin-top:7px">Test cloud relay</button>
            <div class="ld-status ld-cloud-status" style="margin-top:6px"></div>
            <div class="ld-help" style="margin-top:5px">Needs <code>lumidraw-cloud-relay.mjs</code> running on this Mac. Your API key lives in that process and is never sent here. Free tier is 20 generations a month, Draw Things+ is 200.</div>
          </div>
          <div data-settings-section="advanced" class="ld-card">
            <div class="ld-subtitle">Jev scene planner — experimental 1.5</div>
            <div class="ld-help">The coordinated planner resolves clothing and one setting, then chooses expressions and framing for that scene. It can select a clearer supported moment from parser alternatives. Saved identities/count tags, full wardrobe memory and image-only corrections stay authoritative. The image prompt includes selected visible detail; omissions are explained in Debug.</div>
            <label class="ld-check"><input type="checkbox" class="ld-jev-enabled" /> <span>Enable Jev reviews (TypeSafe paid API)</span></label>
            <label class="ld-label">Decision mode<select class="ld-jev-mode" disabled><option value="comparison">Comparison only — show decisions, change nothing</option><option value="active">Active — apply scene-planning decisions</option></select></label>
            <div class="ld-hint">Requires Direct mode and Scene Core. Enable Coordinated Jev planner in Story → Parser. Story memory now runs automatically when messages change, even in Direct manual-image mode: one additional story-reading parser call and one Jev verification call per processed revision. Initial setup or catch-up can process up to three recent messages, so each may incur those calls. New image parses and reparses separately use up to three staged Jev requests with a shared 12-second deadline; plain rerolls make no planner call. Sync is recovery, not a routine step. Optional image checks are skipped first when the budget is tight. Unresolved locations are shown as unknown instead of mixing old and new scenery.</div>
            <div class="ld-hint">Relevant story text, bounded earlier context, candidate scenes, character names, clothing and location facts are sent to TypeSafe. No images or API keys are exported in reports. Each request is limited to 64 questions and 64,000 serialized characters; usage and skipped checks are reported.</div>
            <label class="ld-label" style="display:block;margin:12px 0;padding:12px;border:1px solid #8588aa;border-radius:8px">TypeSafe API key — paste here (blank keeps saved key)<input class="ld-jev-key" type="password" autocomplete="new-password" spellcheck="false" /></label>
            <label class="ld-label">Model<input class="ld-jev-model" value="jev-latest" autocomplete="off" spellcheck="false" /></label>
            <div class="ld-section-actions">
              <button class="ld-btn" data-act="jev-load">Load settings / latest report</button>
              <button class="ld-btn" data-act="jev-save" disabled>Save Jev settings</button>
              <button class="ld-btn" data-act="jev-test" disabled>Test saved connection</button>
              <button class="ld-btn" data-act="jev-clear" disabled>Remove key and disable</button>
            </div>
            <div class="ld-status ld-jev-status">Load settings before editing. The key is kept in Spindle's encrypted enclave, never exported in debug.</div>
            <label class="ld-label">Latest review (all chats; check message and candidate below)</label>
            <textarea class="ld-jev-report" readonly style="min-height:300px;resize:vertical;font-family:monospace"></textarea>
          </div>
          <div class="ld-card ld-marks-card">
            <div class="ld-subtitle">Marked pictures</div>
            <div class="ld-help">Tap 👍 or 👎 in the corner of a picture in the chat. 👎 shows a few reasons you can tap, or ignore. Everything Claude needs is saved right then, so you can keep playing. When you have time, save them all as one file and send it.</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
              <button class="ld-btn" data-act="marks-save">Save all as one file</button>
              <button class="ld-btn" data-act="marks-clear">Clear all</button>
            </div>
            <div class="ld-status ld-marks-status"></div>
            <div class="ld-marks-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;margin-top:8px"></div>
          </div>
          <div data-settings-section="advanced" class="ld-card">
            <div class="ld-subtitle">Diagnostics</div>
            <button class="ld-btn" data-act="restore-chat-images">Restore chat images</button>
            <div class="ld-help">Reattach existing Lumi Studio images to this chat. No generation, parser or Jev call.</div>
            <div class="ld-status ld-image-restore-status"></div>
            <button class="ld-btn" data-act="diagnose">Run diagnostics 🔍</button>
            <button class="ld-btn" data-act="troubleshooting" style="margin-top:7px">Troubleshooting report…</button>
            <button class="ld-btn" data-act="safe-report" style="margin-top:7px">Copy compact report (no story text)</button>
            <div class="ld-help">Structure only — subject counts, anatomy family, which rules fired, the negative prompt, and the trace. No passage, no scene statement, no caption, no prompt. Safe to paste when the scene is not.</div>
            <textarea class="ld-safe-report" readonly style="min-height:150px;display:none;margin-top:7px;font-family:monospace;font-size:11px"></textarea>
            <textarea class="ld-diag" readonly style="min-height:150px;display:none;margin-top:7px;font-family:monospace;font-size:11px"></textarea>
          </div>
          <div class="ld-status ld-settings-status"></div>
        </div>
      </section>
    </div>

    <div class="ld-lightbox" aria-hidden="true">
      <div class="ld-lightbox-dialog" role="dialog" aria-modal="true" aria-label="Generated image viewer">
        <div class="ld-lightbox-head">
          <span class="ld-lightbox-title">Generated image</span>
          <button class="ld-btn ld-compact ld-lightbox-picture-only" style="flex:0 0 auto" title="Hide the tools and fill the screen with the picture">Picture only</button>
          <button class="ld-x ld-lightbox-close" title="Close image viewer" aria-label="Close image viewer">✕</button>
        </div>
        <div class="ld-lightbox-stage">
          <button class="ld-btn ld-lightbox-nav ld-lightbox-prev" title="Previous image" aria-label="Previous image">‹</button>
          <div class="ld-lightbox-image-wrap"><img class="ld-lightbox-image" alt="Generated image" draggable="false" /></div>
          <button class="ld-btn ld-lightbox-nav ld-lightbox-next" title="Next image" aria-label="Next image">›</button>
          <div class="ld-lightbox-full-tools">
            <button class="ld-btn ld-lightbox-show-tools" title="Show the prompt, fixes and other tools for this picture">Details</button>
            <button class="ld-btn ld-lightbox-full-close" title="Close" aria-label="Close">✕</button>
          </div>
          <div class="ld-lightbox-zoom-tools" aria-label="Image zoom controls">
            <button class="ld-btn ld-lightbox-zoom-out" title="Zoom out" aria-label="Zoom out">−</button>
            <button class="ld-btn ld-lightbox-zoom-level" title="Reset zoom" aria-label="Reset zoom">100%</button>
            <button class="ld-btn ld-lightbox-zoom-in" title="Zoom in" aria-label="Zoom in">+</button>
          </div>
        </div>
        <div class="ld-lightbox-regen" style="display:none">
          <div class="ld-row" style="margin-bottom:7px;align-items:center">
            <button class="ld-btn ld-compact ld-lightbox-reparse" title="Run the parser again over the passage this image came from and load the new prompt below. Nothing is generated and no image is replaced.">Re-run parser <span style="opacity:.6">(prompt only)</span></button>
            <button class="ld-btn ld-compact ld-lightbox-rebuild" title="Re-parse this message once and rebuild EVERY image it produced, each replaced in place. Use after changing a character's tags.">Replace all images in this message</button>
            <span class="ld-lightbox-reparse-info" style="font-size:11px;opacity:.7"></span>
          </div>
          <div class="ld-lightbox-reparse-picker" style="display:none;margin-bottom:7px"></div>
          <div class="ld-lightbox-outfits" style="margin:8px 0;padding:10px;border:1px solid var(--ld-border);border-radius:8px">
            <span class="ld-label">Outfits for this image</span>
            <div class="ld-help">Edit an outfit to correct this image only. Corrections apply when you re-run the parser or regenerate, and stay with this image—not future story messages. Include hidden layers and shoes.</div>
            <div class="ld-lightbox-outfit-rows"></div>
            <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" class="ld-lightbox-outfit-story" /><span>Also correct current story wardrobe</span></label>
            <div class="ld-help">Optional. Updates only the checked characters after successful generation, even if this is an older image. Reparsing only previews. Later story clothing changes can still update the record.</div>
          </div>
          <span class="ld-label">Prompt</span>
          <textarea class="ld-lightbox-regen-prompt" spellcheck="false" style="min-height:104px"></textarea>
          <span class="ld-label" style="margin-top:6px">Negative prompt</span>
          <textarea class="ld-lightbox-regen-negative" spellcheck="false" style="min-height:44px"></textarea>
          <label class="ld-lightbox-regen-seedrow" style="display:flex;align-items:center;gap:7px;margin-top:7px;font-size:12px">
            <input type="checkbox" class="ld-lightbox-regen-seed" />
            <span>Reuse the original seed <span class="ld-lightbox-regen-seedval"></span></span>
          </label>
          <div class="ld-help">Keeping the seed holds the composition steady so prompt edits show their own effect. Uncheck to roll a completely new image.</div>
          <div class="ld-row" style="margin-top:8px">
            <button class="ld-btn ld-primary ld-lightbox-regen-run">Regenerate &amp; replace now</button>
            <button class="ld-btn ld-lightbox-regen-cancel" style="flex:0 0 auto">Cancel</button>
          </div>
          <div class="ld-status ld-lightbox-regen-status" style="margin-top:6px"></div>
        </div>
        <div class="ld-lightbox-foot">
          <div class="ld-lightbox-meta"></div>
          <div class="ld-lightbox-actions">
            <button class="ld-btn ld-lightbox-remove" title="Take this picture out of the chat. It stays in your history and library.">Remove from chat</button>
            <button class="ld-btn ld-lightbox-delete" title="Delete this picture everywhere: the chat, your history and the image library.">Delete</button>
            <button class="ld-btn ld-lightbox-report">Troubleshooting…</button>
            <button class="ld-btn ld-lightbox-fix">Fix this image…</button>
            <button class="ld-btn ld-lightbox-caption" title="Open this picture in Caption">Caption this</button>
            <button class="ld-btn ld-lightbox-avatar" title="Use this picture as a card’s or persona’s avatar in Lumiverse">Use as avatar…</button>
            <button class="ld-btn ld-lightbox-insert" title="Adds a SECOND copy of this image at the top of the latest story message. Not needed after a regeneration — that already replaced the image in place.">Add copy to chat</button>
            <button class="ld-btn ld-primary ld-lightbox-done">Done</button>
          </div>
        </div>
      </div>
    </div>

    <div class="ld-story-picker" aria-hidden="true">
      <div class="ld-story-dialog" role="dialog" aria-modal="true" aria-label="Choose a story message">
        <div class="ld-story-head"><span class="ld-story-title">Choose a story message</span><button class="ld-x ld-story-close" title="Close">✕</button></div>
        <div class="ld-story-tools"><input class="ld-story-search" type="search" placeholder="Search message text…" /><div class="ld-story-help">Newest first. Selecting a message runs Parser mode again and adds the new image without deleting existing images.</div></div>
        <div class="ld-story-list"><div class="ld-story-empty">Loading messages…</div></div>
      </div>
    </div>
    <div class="ld-text-editor" aria-hidden="true">
      <div class="ld-text-editor-dialog" id="ld-text-editor-dialog" role="dialog" aria-modal="true" aria-label="Expanded text editor">
        <div class="ld-text-editor-head"><span class="ld-text-editor-title">Edit text</span><button class="ld-x ld-text-editor-close" title="Cancel and close">✕</button></div>
        <textarea class="ld-text-editor-area" spellcheck="true"></textarea>
        <div class="ld-text-editor-actions"><span class="ld-help" style="margin-right:auto">Escape cancels · ⌘/Ctrl+Enter applies</span><button class="ld-btn ld-text-editor-cancel">Cancel</button><button class="ld-btn ld-primary ld-text-editor-apply">Apply</button></div>
      </div>
    </div>
  `)

  const $ = (sel) => dom.query(sel)

  // The backend deliberately keeps `mode` and `autoScan` as separate saved
  // fields for compatibility. The UI presents one honest behavior choice so
  // nobody has to discover that "Direct + unchecked" secretly means manual.
  function storyModeFromBehavior(value) {
    const behavior = String(value || '')
    if (behavior.startsWith('direct')) return 'direct'
    if (behavior.startsWith('parser')) return 'parser'
    if (behavior === 'inline') return 'inline'
    return 'off'
  }

  function storyAutoScanFromBehavior(value) {
    return /-(?:auto)$/.test(String(value || ''))
  }

  // 1.21.1: "Parser" and "Direct" ran the same simple pipeline, so the menu
  // offers one of them. A saved "parser" mode shows (and saves) as Direct.
  function storyBehaviorFromSettings(mode, autoScan) {
    const normalized = storyModeFromBehavior(mode)
    if (normalized === 'direct' || normalized === 'parser') {
      return `direct-${autoScan === false ? 'manual' : 'auto'}`
    }
    return normalized
  }

  function selectedStoryMode() {
    const select = $('.ld-mode')
    return storyModeFromBehavior(select ? select.value : settings.mode)
  }

  function selectedStoryAutoScan() {
    const select = $('.ld-mode')
    return storyAutoScanFromBehavior(select ? select.value : storyBehaviorFromSettings(settings.mode, settings.autoScan))
  }

  function syncLegacyAutoScanField() {
    const legacy = $('.ld-autoscan')
    if (legacy) legacy.checked = selectedStoryAutoScan()
  }

  // Keep a restored/selected tab visible without using scrollIntoView(), which
  // also moves the vertical form and is especially disruptive above a phone
  // keyboard. This adjusts only the tab rail's horizontal position.
  function revealHorizontalItem(item, scrollHost = item && item.parentElement) {
    if (!item || !scrollHost) return
    requestAnimationFrame(() => {
      if (!item.isConnected || !scrollHost.isConnected) return
      const itemRect = item.getBoundingClientRect()
      const hostRect = scrollHost.getBoundingClientRect()
      if (itemRect.left < hostRect.left) scrollHost.scrollLeft -= hostRect.left - itemRect.left + 4
      else if (itemRect.right > hostRect.right) scrollHost.scrollLeft += itemRect.right - hostRect.right + 4
    })
  }

  // LUMIDRAW_UI_RESET_V1_1
  // UI reset: present features by user intent instead of by implementation layer.
  function applyUiResetV11() {
    const storyView = $('.ld-view[data-view="story"]')
    const libraryView = $('.ld-view[data-view="presets"]')
    if (!storyView || !libraryView || storyView.dataset.uiResetV11 === '1') return
    storyView.dataset.uiResetV11 = '1'

    const make = (tag, cls, text) => {
      const el = document.createElement(tag)
      if (cls) el.className = cls
      if (text !== undefined && text !== null) el.textContent = text
      return el
    }
    const addHelp = (parent, text) => {
      if (!text) return null
      const el = make('div', 'ld-help ld-reset-help', text)
      parent.appendChild(el)
      return el
    }
    const field = (label, node, help) => {
      const wrap = make('div', 'ld-reset-field')
      if (label) wrap.appendChild(make('span', 'ld-label', label))
      if (node) wrap.appendChild(node)
      if (help) addHelp(wrap, help)
      return wrap
    }
    const inline = (...nodes) => {
      const row = make('div', 'ld-reset-inline')
      for (const node of nodes) if (node) row.appendChild(node)
      return row
    }
    const checkbox = (node, label, help) => {
      const wrap = make('div', 'ld-reset-check-wrap')
      const lab = make('label', 'ld-reset-check')
      if (node) {
        node.style.width = 'auto'
        lab.appendChild(node)
      }
      lab.appendChild(make('span', '', label))
      wrap.appendChild(lab)
      if (help) addHelp(wrap, help)
      return wrap
    }
    const card = (title, help) => {
      const el = make('section', 'ld-card ld-reset-card')
      if (title) el.appendChild(make('div', 'ld-subtitle', title))
      if (help) addHelp(el, help)
      return el
    }
    const details = (title, help) => {
      const el = make('details', 'ld-reset-details')
      const summary = make('summary', '', title)
      el.appendChild(summary)
      const body = make('div', 'ld-reset-details-body')
      if (help) addHelp(body, help)
      el.appendChild(body)
      return { el, body }
    }
    const section = (name) => {
      const el = make('div', 'ld-reset-section')
      el.dataset.resetSection = name
      return el
    }
    const rail = (items, key, defaultName) => {
      const nav = make('nav', 'ld-reset-rail')
      nav.setAttribute('role', 'tablist')
      const buttons = {}
      for (const [name, label] of items) {
        const btn = make('button', 'ld-reset-tab', label)
        btn.type = 'button'
        btn.setAttribute('role', 'tab')
        btn.dataset.resetTab = name
        nav.appendChild(btn)
        buttons[name] = btn
      }
      const set = (name) => {
        if (!buttons[name]) name = defaultName
        for (const [id, btn] of Object.entries(buttons)) {
          const active = id === name
          btn.classList.toggle('ld-active', active)
          btn.setAttribute('aria-selected', String(active))
        }
        const root = nav.parentElement
        if (root) {
          for (const pane of root.querySelectorAll(':scope > .ld-reset-section')) {
            pane.classList.toggle('ld-active', pane.dataset.resetSection === name)
          }
        }
        revealHorizontalItem(buttons[name], nav)
        try { localStorage.setItem(key, name) } catch { /* best effort */ }
      }
      for (const [name, btn] of Object.entries(buttons)) btn.addEventListener('click', () => set(name))
      nav._setResetTab = set
      nav._defaultResetTab = defaultName
      return nav
    }

    const resetStyle = document.createElement('style')
    resetStyle.setAttribute('data-lumidraw-ui-reset-v11', '1')
    resetStyle.textContent = `
      /* --- 1.18.1 High-Contrast Visual Hierarchy & Color Coding --- */
      .ld-panel{background:#0f1117!important;color:#f1f4f9!important;font-size:14.5px!important}
      .ld-head{background:#141720!important;border-bottom:1px solid #2b3145!important;padding:10px 14px!important}
      /* Fullscreen fills the whole screen, so its header steps below the
         iPhone's status bar (1.26.1); the line above used to undo that. */
      .ld-panel.ld-fullscreen .ld-head{padding-top:max(10px, env(safe-area-inset-top))!important;padding-left:max(14px, env(safe-area-inset-left))!important;padding-right:max(14px, env(safe-area-inset-right))!important}
      .ld-head-title{font-size:16px!important;font-weight:750!important;color:#ffffff!important;letter-spacing:.01em}
      .ld-main-nav{gap:6px!important}
      .ld-main-tab{font-size:13.5px!important;font-weight:600!important;padding:8px 14px!important;border-radius:9px!important;color:#9aa6be!important;transition:background .15s,color .15s}
      .ld-main-tab:hover{color:#ffffff!important;background:#1e2332!important}
      .ld-main-tab.ld-active{background:linear-gradient(180deg,#5548e8,#4135be)!important;color:#ffffff!important;font-weight:700!important;box-shadow:0 2px 10px rgba(85,72,232,.35)!important}

      .ld-statebar{background:#131620!important;border-bottom:1px solid #262c3f!important;padding:9px 14px!important;gap:10px!important}
      .ld-state-pill{background:#1b202e!important;border:1px solid #31384f!important;padding:8px 11px!important;font-size:12.5px!important;border-radius:10px!important}
      .ld-state-key{color:#8fa0be!important;font-weight:600!important;text-transform:uppercase;font-size:11px!important;letter-spacing:.04em}
      .ld-state-value{color:#f8fafc!important;font-weight:700!important;font-size:13px!important}

      .ld-form-view{padding:16px!important;gap:14px!important;background:#0f1117!important}
      .ld-card{background:#1a1e2b!important;border:1px solid #2f374d!important;border-radius:12px!important;padding:16px 18px!important;box-shadow:0 6px 18px rgba(0,0,0,.32)!important}
      .ld-card+.ld-card{margin-top:12px!important}

      /* Color-coded left accent bars & header tints so sections are easy to track */
      .ld-card-hero{border-left:4px solid #f59e0b!important;background:linear-gradient(180deg,#20222f 0%,#1a1e2b 100%)!important}
      .ld-card-hero>.ld-reset-hero .ld-subtitle,.ld-card-hero>.ld-subtitle{color:#fbbf24!important}
      .ld-card-prompt{border-left:4px solid #8b5cf6!important}
      .ld-card-prompt>.ld-subtitle{color:#c4b5fd!important}
      .ld-card-cast{border-left:4px solid #38bdf8!important}
      .ld-cast-members{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
      .ld-cast-member{display:inline-flex;gap:6px;align-items:center;padding:3px 9px;border-radius:14px;border:1px solid var(--ld-border,#424860);font-size:12px;overflow-wrap:anywhere;max-width:100%}
      .ld-cast-member button{background:transparent;color:inherit;cursor:pointer;font:inherit;border:none;padding:4px 0}
      .ld-cast-member-open{text-decoration:underline;text-underline-offset:2px}
      .ld-cast-member button.ld-cast-remove{color:#fda4af;border-left:1px solid var(--ld-border,#424860);padding-left:7px}
      .ld-cast-member button:hover{text-decoration:underline}
      .ld-card-cast>.ld-subtitle{color:#7dd3fc!important}
      .ld-card-debug{border-left:4px solid #10b981!important}
      .ld-card-debug>.ld-subtitle{color:#6ee7b7!important}
      .ld-persona-editor,.ld-editor{border-left:4px solid #8b5cf6!important}

      /* Distinct typography sizes & colors: Section Title > Field Label > Input Text > Help Note */
      .ld-subtitle{font-size:17px!important;font-weight:750!important;color:#ffffff!important;margin-bottom:10px!important;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,.08);letter-spacing:.01em}
      .ld-card-hero .ld-subtitle{border-bottom:none;padding-bottom:0;margin-bottom:4px!important}
      .ld-label{font-size:13.5px!important;font-weight:650!important;color:#dce5f7!important;margin-bottom:6px!important;letter-spacing:.01em}
      .ld-help,.ld-hint{font-size:12.5px!important;line-height:1.48!important;color:#8e9bb4!important}

      /* Deep recessed input wells so text boxes never blend into the card background */
      .ld-panel input:not([type="checkbox"]):not([type="radio"]),.ld-panel select,.ld-panel textarea{
        background:#0b0d14!important;border:1px solid #3d4663!important;border-radius:9px!important;
        padding:10px 12px!important;font-size:14.5px!important;line-height:1.48!important;color:#f8fafc!important;
        box-shadow:inset 0 1px 3px rgba(0,0,0,.45)!important;transition:border-color .15s,box-shadow .15s
      }
      .ld-panel input:not([type="checkbox"]):not([type="radio"]):focus,.ld-panel select:focus,.ld-panel textarea:focus{
        border-color:#8b5cf6!important;box-shadow:0 0 0 3px rgba(139,92,246,.24),inset 0 1px 3px rgba(0,0,0,.45)!important;outline:none!important
      }
      .ld-panel input::placeholder,.ld-panel textarea::placeholder{color:#5c667d!important}

      /* Buttons */
      .ld-btn{font-size:13.5px!important;font-weight:600!important;padding:8px 14px!important;border-radius:9px!important;background:#262c3f!important;border:1px solid #414b68!important;color:#f1f5f9!important}
      .ld-btn:hover:not(:disabled){background:#313952!important;border-color:#566387!important}
      .ld-btn.ld-primary{background:linear-gradient(180deg,#5b4ee4,#4436c2)!important;border-color:#7c6ff2!important;color:#ffffff!important;font-weight:700!important;box-shadow:0 2px 10px rgba(91,78,228,.32)!important}
      .ld-btn.ld-primary:hover:not(:disabled){background:linear-gradient(180deg,#685bf0,#4e40cf)!important}
      .ld-compact{font-size:12.5px!important;padding:6px 11px!important}

      /* Sub-tab rails & collapsible drawers */
      .ld-reset-rail{display:flex;flex:0 0 auto;gap:6px;flex-wrap:wrap;min-height:42px;margin:0 0 4px;padding:4px;border:1px solid #2e364d;border-radius:11px;background:#11141d}
      .ld-reset-tab{appearance:none;flex:0 0 auto;white-space:nowrap;border:1px solid transparent;border-radius:8px;padding:8px 14px;background:transparent;color:#9aa6be;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;touch-action:manipulation}
      .ld-reset-tab:hover{color:#ffffff;background:#1c2130}
      .ld-reset-tab.ld-active{background:#2d2a54;border-color:#6d5dfc;color:#ffffff;font-weight:700;box-shadow:0 2px 8px rgba(109,93,252,.25)}
      .ld-reset-section{display:none;flex:0 0 auto;flex-direction:column;gap:12px}
      .ld-reset-section.ld-active{display:flex}
      .ld-reset-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .ld-reset-field{min-width:0}
      .ld-reset-field+.ld-reset-field{margin-top:11px}
      .ld-reset-help{margin-top:5px}
      .ld-reset-inline{display:flex;align-items:center;gap:8px;min-width:0}
      .ld-reset-inline>*{min-width:0}
      .ld-reset-inline>input,.ld-reset-inline>select,.ld-reset-inline>textarea{flex:1}
      .ld-reset-check-wrap+.ld-reset-check-wrap{margin-top:9px}
      .ld-reset-check{display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:500;color:#e2e8f0;cursor:pointer}
      .ld-reset-check input{flex:0 0 auto!important;width:16px!important;height:16px!important;accent-color:#8b5cf6}
      .ld-reset-details{border:1px solid #2f374f;border-radius:10px;background:#131621;overflow:hidden}
      .ld-reset-details>summary{cursor:pointer;padding:11px 14px;font-size:13.5px;font-weight:650;color:#c3d0ea;user-select:none;background:#161a27}
      .ld-reset-details>summary:hover{color:#ffffff;background:#1c2132}
      .ld-reset-details[open]>summary{border-bottom:1px solid #262d42;margin-bottom:10px}
      .ld-reset-details-body{padding:0 14px 14px}
      .ld-reset-hero{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.08)}
      .ld-reset-preset-line{font-size:13px;color:#b8c4dc;margin-top:3px}
      .ld-reset-preset-line strong{color:#fde68a;font-weight:700}
      .ld-reset-status{padding:9px 12px;border-radius:9px;background:#12151f;border:1px solid #283044;font-size:13px}
      .ld-reset-library-note{margin-bottom:1px}
      .ld-reset-hidden-legacy{display:none!important}
      .ld-reset-save-note{font-size:12px;color:#8e9bb4;margin-top:7px}

      /* Library Cards & Badges */
      .ld-lib-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px}
      .ld-lib-toolbar .ld-lib-search{flex:1 1 220px;min-width:0}
      .ld-lib-toolbar .ld-lib-sort{flex:0 0 auto;width:auto}
      .ld-lib-toggle{display:flex;align-items:center;gap:6px;font-size:13px;color:#cbd5e1;cursor:pointer;white-space:nowrap}
      .ld-lib-toggle input{width:16px!important;height:16px!important;accent-color:#8b5cf6}
      .ld-lib-count{margin-left:auto;font-size:12.5px;font-weight:600;color:#9aa6be;white-space:nowrap}
      .ld-lib-grid{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;margin-top:11px!important}
      .ld-lib-grid>.ld-status{grid-column:1/-1}
      .ld-lib-item{flex-direction:column;align-items:stretch;gap:9px;min-width:0;padding:12px 14px!important;background:#141824!important;border:1px solid #2e364e!important;border-radius:10px!important}
      .ld-lib-item:hover{border-color:#5548e8!important}
      .ld-lib-item.ld-active{border-color:#f59e0b!important;box-shadow:0 0 0 1px #f59e0b!important}
      .ld-lib-main{cursor:pointer;min-width:0;display:flex;flex-direction:column;gap:5px;outline:none}
      .ld-lib-main:focus-visible{box-shadow:0 0 0 2px #8b5cf6;border-radius:6px}
      .ld-lib-name{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-weight:700;font-size:15px;color:#ffffff;min-width:0}
      .ld-lib-name-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
      .ld-lib-badge{font-size:11px;font-weight:650;padding:2px 8px;border-radius:999px;border:1px solid #434c69;background:#1f2537;color:#d8e1f5;white-space:nowrap}
      .ld-lib-badge.ld-lib-badge-warn{border-color:#e0a24e;background:rgba(224,162,78,.15);color:#f0b866;font-weight:700}
      .ld-lib-clash{border-left:3px solid #e0a24e;padding:8px 12px;margin:0 0 10px;font-size:13px;color:#f1f5f9;background:rgba(224,162,78,.1);border-radius:6px}
      .ld-lib-sub{font-size:12.5px;font-weight:500;color:#93c5fd;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .ld-lib-tags{font-size:12.5px;line-height:1.45;color:#9aa6be;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      .ld-lib-actions{display:flex;gap:7px;justify-content:flex-end;margin-top:auto;padding-top:4px}
      .ld-lib-stories{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
      .ld-lib-story{border:1px solid #2e364e;background:#141824;color:#cdd6f0;border-radius:999px;padding:5px 12px;font:600 12px/1.2 system-ui,sans-serif;cursor:pointer;width:auto}
      .ld-lib-story:hover{border-color:#5548e8}
      .ld-lib-story.ld-on{background:#2a2350;border-color:#8b5cf6;color:#fff}
      .ld-lib-story .ld-lib-story-n{opacity:.65;font-weight:500;margin-left:5px}
      .ld-lib-group{grid-column:1/-1;display:flex;align-items:center;gap:8px;cursor:pointer;padding:6px 2px 2px;color:#cdd6f0;font:650 13px/1.2 system-ui,sans-serif;user-select:none}
      .ld-lib-group .ld-lib-group-n{opacity:.6;font-weight:500}
      .ld-lib-tidy{grid-column:1/-1;border:1px solid #6b5317;background:#1d1a10;border-radius:10px;padding:10px 12px;margin-top:10px}
      .ld-lib-tidy h4{margin:8px 0 4px;font-size:13px}
      .ld-lib-tidy-row{display:flex;align-items:center;gap:8px;padding:4px 0;border-top:1px solid #2e2a1a;font-size:13px}
      .ld-lib-tidy-row span{flex:1;min-width:0}
      .ld-lib-tidy-row .ld-btn,.ld-lib-tidy .ld-btn{width:auto}
      .ld-wall-bar{display:flex;align-items:center;gap:8px;margin-top:12px}
      .ld-wall-search{flex:0 1 280px;padding:7px 11px;border-radius:8px;border:1px solid #2e364e;background:#0b0d13;color:#d8e1f5}
      .ld-wall-count{margin-left:auto;color:#7d86a3;font-size:12px}
      .ld-wall-more{position:relative}
      .ld-wall-more>.ld-btn{width:auto;padding:5px 12px}
      .ld-wall-menu{display:none;position:absolute;top:calc(100% + 4px);left:0;z-index:20;background:#161b28;border:1px solid #2e364e;border-radius:10px;padding:5px;min-width:210px;box-shadow:0 8px 24px rgba(0,0,0,.4)}
      .ld-wall-menu.ld-open{display:flex;flex-direction:column}
      .ld-wall-menu button{background:none;border:0;color:#d8e1f5;text-align:left;padding:8px 10px;border-radius:7px;cursor:pointer;font:13px system-ui,sans-serif}
      .ld-wall-menu button:hover{background:#232a3d}
      .ld-wall{display:block!important;margin-top:6px}
      .ld-wall-story{margin-top:18px;border-radius:12px;padding:2px 4px 4px;border:1px dashed transparent}
      .ld-wall-story.ld-drop,.ld-wall-fold.ld-drop{border-color:#8b5cf6;background:rgba(139,92,246,.07)}
      .ld-wall-story-head{display:flex;align-items:baseline;gap:10px;margin-bottom:8px}
      .ld-wall-story-head b{font-size:15px;color:#fff}
      .ld-wall-story-head span{color:#7d86a3;font-size:12.5px}
      .ld-wall-pin{margin-left:auto;background:none;border:0;cursor:pointer;opacity:.25;font-size:13px;width:auto;padding:2px 4px}
      .ld-wall-story:hover .ld-wall-pin{opacity:.6}
      .ld-wall-pin.ld-on{opacity:1!important}
      .ld-wall-row{display:flex;flex-wrap:wrap;gap:14px}
      .ld-wall-tile{width:118px}
      .ld-wall-face{position:relative;width:118px;height:158px;border-radius:10px;overflow:hidden;border:1px solid #2e364e;background:#1d2233;cursor:pointer;display:flex;align-items:center;justify-content:center}
      .ld-wall-face:hover{border-color:#8b5cf6}
      .ld-wall-face img{width:100%;height:100%;object-fit:cover;object-position:top}
      .ld-wall-face-small{width:84px;height:112px}
      .ld-wall-initial{font:600 34px/1 system-ui,sans-serif;color:#59617c}
      .ld-wall-wait{font-size:12px;color:#a5b4fc}
      .ld-wall-dot{position:absolute;top:6px;right:6px;background:#f59e0b;color:#1b1300;font:700 11px/18px system-ui;min-width:18px;height:18px;border-radius:9px;text-align:center;cursor:help}
      .ld-wall-guess{position:absolute;top:6px;left:6px;background:#334155;color:#e2e8f0;font:700 11px/18px system-ui;width:18px;height:18px;border-radius:50%;text-align:center;cursor:help}
      .ld-wall-hover{position:absolute;left:5px;right:5px;bottom:5px;display:none;flex-wrap:wrap;gap:4px}
      .ld-wall-face:hover .ld-wall-hover{display:flex}
      .ld-wall-hover button{flex:1 1 45%;background:rgba(15,15,20,.85);color:#fff;border:0;border-radius:6px;font:11px/1.2 system-ui,sans-serif;padding:5px 2px;cursor:pointer}
      .ld-wall-hover button:hover{background:#4f46e5}
      .ld-wall-name{margin-top:6px;font-size:13px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#d8e1f5}
      .ld-wall-clash{color:#fcd34d}
      .ld-wall-add{width:118px;height:158px;border-radius:10px;border:1px dashed #3a4360;background:transparent;color:#7d86a3;font-size:28px;cursor:pointer}
      .ld-wall-add:hover{border-color:#8b5cf6;color:#c4b5fd}
      .ld-wall-fold{margin-top:20px;border:1px solid #222838;border-radius:10px;padding:10px 14px}
      .ld-wall-fold-head{display:flex;align-items:center;gap:10px;cursor:pointer;color:#9aa4c0}
      .ld-wall-fold-head b{color:#cdd6f0}
      .ld-wall-fold-head .ld-btn{margin-left:auto}
      .ld-wall-fold-body{margin-top:10px}
      .ld-avatar-h{margin:6px 0 0;color:#cdd6f0;font-size:13px}
      .ld-avatar-face{width:84px;height:84px;border-radius:50%}
      .ld-avatar-pick{width:92px}
      .ld-avatar-tag{font-size:11px;color:#a5b4fc;text-align:center}
      .ld-avatar-preview img{width:180px;height:180px;border-radius:50%;object-fit:cover;border:1px solid #2e364e;display:block}
      .ld-avatar-confirm .ld-row .ld-btn{width:auto}
      .ld-avatar-shade{z-index:2147483000!important}
      .ld-wall-picker-shade{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:center;justify-content:center}
      .ld-wall-picker{background:#141824;border:1px solid #2e364e;border-radius:14px;padding:16px;width:min(760px,92vw);max-height:80vh;overflow:auto;display:flex;flex-direction:column;gap:12px}
      .ld-wall-pick{background:none;border:0;padding:0;cursor:pointer;width:84px;color:inherit}
      .ld-lib-top{display:flex;gap:11px;align-items:flex-start;min-width:0}
      .ld-lib-top>.ld-lib-main{flex:1;min-width:0}
      .ld-lib-face{flex:0 0 64px;height:86px;border-radius:8px;overflow:hidden;background:#1d2233;border:1px solid #2e364e;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;position:relative;cursor:pointer}
      .ld-lib-face img{width:100%;height:100%;object-fit:cover;object-position:top}
      .ld-lib-face-initial{font:600 22px/1 system-ui,sans-serif;color:#8a93ad}
      .ld-lib-face .ld-btn{width:auto;padding:2px 7px;font-size:11px}
      .ld-lib-face-wait{font-size:11px;color:#a5b4fc;text-align:center;padding:0 4px}
      .ld-lib-face-new{position:absolute;bottom:3px;left:3px;right:3px;opacity:0;transition:opacity .15s;font-size:10px!important;padding:2px 0!important;background:rgba(15,15,20,.75)!important}
      .ld-lib-face:hover .ld-lib-face-new{opacity:1}
      .ld-lib-badge-tips{background:#3b2f12!important;color:#fcd34d!important;border-color:#6b5317!important;cursor:help}
      .ld-checkup{border:1px solid #2e364e;border-radius:10px;padding:10px 12px;margin:8px 0;background:#141824}
      .ld-checkup-head{display:flex;gap:12px;align-items:flex-start}
      .ld-checkup-face{flex:0 0 96px;height:128px;border-radius:8px;overflow:hidden;background:#1d2233;display:flex;align-items:center;justify-content:center;font-size:12px;color:#8a93ad;text-align:center}
      .ld-checkup-face img{width:100%;height:100%;object-fit:cover;object-position:top}
      .ld-checkup ul{margin:6px 0 0;padding-left:18px}
      .ld-checkup li{margin:3px 0}
      .ld-lib-actions .ld-btn{width:auto}
      .ld-lib-editing .ld-lib-list-card{display:none!important}
      .ld-lib-back{margin-bottom:10px;width:auto}
      .ld-check{display:flex;align-items:center;gap:8px;font-size:13.5px;color:#e2e8f0;cursor:pointer;margin-top:8px}
      .ld-check input{width:16px!important;height:16px!important;flex:0 0 auto;accent-color:#8b5cf6}
      label.ld-label{display:block;margin-top:9px}
      label.ld-label>input,label.ld-label>select,label.ld-label>textarea{margin-top:5px}
      .ld-simple-memory-box{border-top:1px solid #2d354b;padding-top:12px}
      @media(max-width:700px){
        .ld-reset-grid{grid-template-columns:1fr}
        .ld-reset-hero{grid-template-columns:1fr}
        .ld-reset-inline{flex-wrap:wrap}
        .ld-reset-rail{flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:none;scroll-snap-type:x proximity}
        .ld-reset-rail::-webkit-scrollbar{display:none}
        .ld-reset-tab{scroll-snap-align:start}
      }
    `
    storyView.appendChild(resetStyle)

    const libraryMainTab = $('.ld-main-tab[data-tab="presets"]')
    if (libraryMainTab) libraryMainTab.textContent = 'Library'

    // ---------- Capture the existing controls before rebuilding Story.
    const controls = {
      presetSelect: $('.ld-preset-select'),
      scan: $('[data-act="scan"]'),
      scanOld: $('[data-act="scan-old"]'),
      cancelScan: $('[data-act="cancel-scan"]'),
      mode: $('.ld-mode'),
      autoScan: $('.ld-autoscan'),
      autoInterval: $('.ld-auto-interval'),
      charTags: $('.ld-chartags'),
      strip: $('.ld-strip-directives'),
      sizeImages: $('.ld-size-images'),
      sizeRow: $('.ld-size-images-row'),
      optimizedPreviews: $('.ld-optimized-previews'),
      deleteChatImages: $('.ld-delete-chat-images'),
      minImages: $('.ld-minimg'),
      maxImages: $('.ld-maximg'),
      maxSubjects: $('.ld-maxsubjects'),
      parserEngine: $('.ld-parser-engine'),
      parserEngineNote: $('.ld-parser-engine-note'),
      parserContext: $('.ld-parser-context'),
      loom: $('.ld-use-loom-ledger'),
      direct: $('.ld-direct-mode'),
      parserInstruction: $('.ld-parser-instr'),
      resetParser: $('[data-act="reset-parser"]'),
      protocol: $('.ld-protocol'),
      resetProtocol: $('[data-act="reset-protocol"]'),
      lastStatus: $('.ld-story-last-status'),
      castPick: $('.ld-cast-pick'),
      castCopy: $('[data-act="cast-duplicate"]'),
      chatPersona: $('.ld-chat-persona'),
      fantasy: $('.ld-cast-fantasy'),
      chatLeads: $('.ld-chat-leads'),
      castMembers: $('.ld-cast-members'),
      castSummary: $('.ld-cast-summary'),
      castStatus: $('.ld-cast-status'),
      wardrobeRefresh: $('[data-act="wardrobe-refresh"]'),
      wardrobeSync: $('[data-act="wardrobe-sync"]'),
      wardrobeReview: $('[data-act="wardrobe-review"]'),
      wardrobeRows: $('.ld-wardrobe-rows'),
      wardrobeAdd: $('.ld-wardrobe-add'),
      wardrobeAddButton: $('[data-act="wardrobe-add"]'),
      wardrobeStatus: $('.ld-wardrobe-status'),
      parserConnection: $('.ld-parser-conn'),
      refreshParserSources: $('[data-act="refresh-parser-sources"]'),
      parserModel: $('.ld-parser-model'),
      parserTemperature: $('.ld-parser-temperature'),
      clearModelOverride: $('[data-act="clear-model-override"]'),
      modelOverrideNote: $('.ld-model-override-note'),
      rejectedKeys: $('.ld-rejected-keys'),
      clearRejectedKeys: $('[data-act="clear-rejected-keys"]'),
      parserMaxTokens: $('.ld-parser-maxtokens'),
      parserOverrides: $('.ld-parser-overrides'),
      debugTitle: $('.ld-parser-debug-title'),
      finalPrompt: $('.ld-story-final-prompt'),
      parsedScene: $('.ld-story-parsed'),
    }
    const oldStudioPresetCard = controls.presetSelect ? controls.presetSelect.closest('.ld-card') : null

    const MOSS_STYLES_UI = [
      ['3d film', 'Stylised 3D Animated Film (Lee’s Preset)', 'stylised 3D animated film still, CGI characters with smooth rounded stylised features, soft global illumination, clean modelled materials, animated feature film look, not a photograph.'],
      ['dark', 'Dark Atmospheric Illustration (Sci-Fi & Dark Fantasy)', 'A dark, atmospheric high-detail anime illustration with soft blended shading, rich dramatic lighting, and detailed textures.'],
      ['smooth', 'Smooth Warm Illustration (Slice of Life & Everyday)', 'A warm, high-detail anime illustration with soft blended shading, natural lighting, and detailed textures.'],
      ['manhwa', 'Mature Manhwa / Webtoon Illustration', 'A high-detail mature webtoon and anime illustration with fine linework, soft blended shading, and atmospheric lighting.'],
      ['comic', 'Graphic Novel / Comic Style', 'A clean graphic-novel illustration with bold shapes, smooth modeled shading, strong dramatic shadows, and no flat cartoon cel-shading.'],
      ['storybook', 'Soft Storybook Illustration', 'A soft storybook illustration with gentle blended colors, warm diffused light, muted palette, and a clean hand-illustrated feel rather than a photograph.'],
      ['cover', 'Painted Book-Cover Style (with brush texture)', 'A painterly dark sci-fi fantasy book-cover illustration rendered in rich oil and acrylic brushwork, expressive visible brushstrokes, strong three-dimensional form modeling, dramatic chiaroscuro rim lighting, deep warm shadows, weathered metallic and fabric textures, sharp defined facial bone structure, hand-painted concept art finish, neither photorealistic nor flat cel-shaded.'],
      ['oil', 'Classic Painted Style (with brush texture)', 'A classic oil painting with visible brushwork and canvas texture, dramatic chiaroscuro lighting, rich muted earthy palette, modeled form, and an intentionally painterly rather than photographic finish.'],
      ['90s cel', '90s Retro Anime', 'A 1990s retro anime screencap illustration with hand-drawn linework, cel-shaded flat colors, muted VHS color palette, painted background, and subtle film grain.'],
      ['anime', 'Standard Modern Anime (Cel-Shaded)', 'An anime-style illustration with clean lineart, cel shading and dramatic cinematic lighting.'],
      ['anime poster', 'Anime Poster (Cel-Shaded)', 'An anime key-visual poster illustration with clean bold lineart, vivid cel shading, dramatic cinematic lighting and a dynamic composition.'],
    ]
    const MOSS_DEFAULT_STYLE_UI = MOSS_STYLES_UI[1][2]
    // 1.21.2: the official short MOSS negative (without "nsfw") plus two hand terms.
    const MOSS_DEFAULT_NEGATIVE_UI = 'worst quality, bad anatomy, watermark, jpeg artifact, extra fingers, fused fingers'
    const MOSS_3D_FILM_NEGATIVE_UI = 'worst quality, bad anatomy, watermark, jpeg artifact, extra fingers, fused fingers'

    // ---------- STORY · 1.18 layout
    // Clean, engine-aware layout:
    // 1. Story pictures (Scan + Active Preset + Drawing Mode in one top card)
    // 2. Style & negative prompt (live MOSS or Anima fields for the active preset — what you see is what gets sent)
    // 3. This chat (Cast, Playing as, and a tidy drawer for chat memory)
    // 4. Last picture (Final prompt + Troubleshooting report)
    const storyForm = storyView.querySelector('.ld-form-view')

    // 1. Story pictures (top control card)
    const hero = card()
    hero.classList.add('ld-card-hero')
    if (controls.scan) controls.scan.classList.add('ld-primary')
    if (controls.scanOld) controls.scanOld.classList.remove('ld-primary')
    const heroTop = make('div', 'ld-reset-hero')
    const heroText = make('div')
    heroText.appendChild(make('div', 'ld-subtitle', 'Story pictures'))
    const currentLine = make('div', 'ld-reset-preset-line')
    currentLine.appendChild(document.createTextNode('Active preset: '))
    currentLine.appendChild(make('strong', 'ld-story-preset-name', 'None'))
    heroText.appendChild(currentLine)
    const heroActions = inline(controls.scan, controls.scanOld, controls.cancelScan)
    heroTop.append(heroText, heroActions)
    hero.appendChild(heroTop)

    const heroGrid = make('div', 'ld-reset-grid')
    heroGrid.style.marginTop = '10px'
    if (controls.presetSelect) {
      heroGrid.appendChild(field('Image preset', controls.presetSelect, 'Remembered for this chat: opening the chat switches back to it. Which image app, model and prompt style to use.'))
      const fallback = make('select', 'ld-default-preset-select')
      fallback.addEventListener('change', async () => {
        defaultPresetName = fallback.value
        try {
          await call('set_default_preset', { name: fallback.value })
          syncChatPreset()
        } catch { /* kept locally until the next load */ }
      })
      heroGrid.appendChild(field('Chats without their own preset', fallback, 'Used in any chat where you have not picked a preset, including new chats.'))
    }
    heroGrid.appendChild(field('Drawing mode', controls.mode,
      'Manual: only when you press Scan. Automatic: after story replies. Off: no story pictures.'))
    hero.appendChild(heroGrid)
    if (controls.autoScan) hero.appendChild(controls.autoScan)
    const autoIntervalField = field('How often (automatic mode)', controls.autoInterval,
      'Rerolls do not count. Scan latest makes a picture right away.')
    autoIntervalField.className += ' ld-story-auto-interval-field'
    autoIntervalField.style.marginTop = '8px'
    hero.appendChild(autoIntervalField)
    if (controls.mode) {
      controls.mode.addEventListener('change', () => {
        autoIntervalField.style.display = storyAutoScanFromBehavior(controls.mode.value) ? '' : 'none'
      })
    }

    const simpleToggle = document.createElement('input')
    simpleToggle.type = 'checkbox'
    simpleToggle.className = 'ld-simple-pipeline'
    const behaviorMore = details('More drawing options', 'Picture limits per reply and pipeline toggles.')
    behaviorMore.el.style.marginTop = '10px'
    const imageCount = make('div', 'ld-reset-grid')
    imageCount.appendChild(field('Most pictures per reply', controls.maxImages))
    imageCount.appendChild(field('Fewest pictures per reply', controls.minImages, '0 lets the parser decide.'))
    behaviorMore.body.appendChild(imageCount)
    behaviorMore.body.appendChild(field('Most people in one picture', controls.maxSubjects))
    behaviorMore.body.appendChild(checkbox(simpleToggle, 'Use the simple pipeline',
      'Recommended for NovelAI story pictures. Uses your sheets, the current passage and chat memory.'))
    behaviorMore.body.appendChild(checkbox(controls.charTags, 'Use the chat character’s image tags if there is no saved sheet'))
    behaviorMore.body.appendChild(checkbox(controls.strip, 'Hide old image requests from the story model',
      'Stops the story model from copying them. Your saved messages are not changed.'))
    hero.appendChild(behaviorMore.el)

    if (controls.lastStatus) {
      controls.lastStatus.classList.add('ld-reset-status')
      controls.lastStatus.style.marginTop = '10px'
      hero.appendChild(controls.lastStatus)
    }

    // 2. This chat: who is in it, and what Lumi Studio remembers about them
    const castCard = card('This chat', 'Who is in this story. Edit character and persona sheets in Library.')
    castCard.classList.add('ld-card-cast')
    const castTop = make('div', 'ld-reset-grid')
    castTop.appendChild(field('Cast', inline(controls.castPick, controls.castCopy)))
    castTop.appendChild(field('Playing as', controls.chatPersona, 'Remembered for this chat.'))
    castCard.appendChild(castTop)
    // Who is actually in this chat. The 1.9.1 layout moved the people list into
    // Clothing tracking and left this card with only "No saved cast bound", so
    // the card that says "who is in this story" stopped saying who.
    if (controls.castMembers) castCard.appendChild(field('In this chat', controls.castMembers))
    castCard.appendChild(field('Add a saved character', inline(controls.wardrobeAdd, controls.wardrobeAddButton)))
    if (controls.castSummary) castCard.appendChild(controls.castSummary)
    if (controls.castStatus) castCard.appendChild(controls.castStatus)

    const memoryDrawer = details('Chat memory & cast options', 'What Lumi Studio currently remembers for this chat, plus species and lead-character options.')
    memoryDrawer.el.style.marginTop = '10px'
    memoryDrawer.body.appendChild(checkbox(controls.chatLeads, 'Use this chat’s character and persona as the main two',
      'Other characters still come from the cast.'))
    memoryDrawer.body.appendChild(checkbox(controls.fantasy, 'Fantasy story — elves, orcs and other species are expected'))

    const memoryBox = make('div', 'ld-simple-memory-box')
    memoryBox.style.marginTop = '10px'
    memoryBox.appendChild(make('div', 'ld-label', 'What Lumi Studio remembers in this chat'))
    addHelp(memoryBox, 'Looks of people without a sheet, everyone’s current clothes, and how each place and important thing looks. Updated after each picture.')
    const simpleList = make('div', 'ld-help ld-simple-memory')
    simpleList.style.whiteSpace = 'pre-wrap'
    simpleList.style.marginTop = '6px'
    const simpleStatus = make('div', 'ld-help ld-simple-memory-status')
    const simpleRefresh = make('button', 'ld-btn ld-compact', 'Refresh')
    const memoryPick = make('select', 'ld-memory-pick')
    memoryPick.setAttribute('aria-label', 'Memory to forget')
    const simpleForget = make('button', 'ld-btn ld-compact', 'Forget selected')
    let loadedChat = ''
    let choices = []
    const resetChoices = () => {
      loadedChat = ''
      choices = []
      memoryPick.replaceChildren(new Option('Choose a memory…', ''))
      simpleForget.disabled = true
    }
    resetChoices()
    memoryPick.addEventListener('change', () => { simpleForget.disabled = !memoryPick.value })
    simpleRefresh.classList.add('ld-simple-refresh')
    simpleRefresh.type = 'button'; simpleForget.type = 'button'
    const renderSimpleMemory = async () => {
      resetChoices()
      const chatId = String(activeChatIdFromCtx() || '')
      if (!chatId) { simpleStatus.textContent = 'Open a chat to see what is remembered.'; simpleList.textContent = ''; return }
      simpleStatus.textContent = 'Loading…'
      try {
        const got = await call('simple_memory_get', { chatId }, 15000)
        if (chatId !== activeChatIdFromCtx()) return
        resetChoices()
        loadedChat = chatId
        const addChoice = (section, label, key = '') => {
          memoryPick.appendChild(new Option(label, String(choices.length)))
          choices.push({ section, key, label })
        }
        if (got.setting?.length) addChoice('setting', 'Last setting')
        for (const [section, kind] of [['people', 'Person'], ['places', 'Place'], ['things', 'Object']]) {
          for (const item of got[section] || []) addChoice(section, kind + ' · ' + item.name, item.key)
        }
        addChoice('chat', 'All illustration memory for this chat')
        const lines = []
        if ((got.setting || []).length) lines.push('Last place: ' + got.setting.join(', '))
        for (const place of got.places || []) {
          lines.push('')
          lines.push(place.name + ' (place)')
          lines.push('  Looks: ' + (place.looks || []).join(', '))
        }
        for (const thing of got.things || []) {
          lines.push('')
          lines.push(thing.name + ' (thing)')
          lines.push('  Looks: ' + (thing.looks || []).join(', '))
        }
        for (const person of got.people || []) {
          lines.push('')
          lines.push(person.name + (person.ref ? ' (saved sheet)' : ' (no sheet)'))
          if (!person.ref && person.count) lines.push('  ' + person.count + (person.subject ? ', ' + person.subject : ''))
          if ((person.appearance || []).length) lines.push('  Looks: ' + person.appearance.join(', '))
          if ((person.anatomy || []).length) lines.push('  Body: ' + person.anatomy.join(', '))
          if (person.look) lines.push('  Saved look: ' + person.look)
          if ((person.outfit || []).length) lines.push('  Wearing: ' + person.outfit.join(', '))
        }
        simpleList.textContent = lines.length ? lines.join('\n') : 'Nothing yet. It fills in after the first picture in this chat.'
        simpleStatus.textContent = ''
      } catch (error) {
        simpleStatus.textContent = error.message
      }
    }
    simpleRefresh.addEventListener('click', renderSimpleMemory)
    simpleForget.addEventListener('click', async () => {
      const chatId = activeChatIdFromCtx()
      const choice = choices[memoryPick.value]
      if (!chatId || chatId !== loadedChat || !choice) return renderSimpleMemory()
      const { section, key, label } = choice
      const extra = ['places', 'things'].includes(section) ? ' This also clears the last setting.' : ''
      if (!window.confirm('Forget “' + label + '”?' + extra + ' Your messages, images and saved sheets stay intact.')) return
      simpleForget.disabled = true
      try {
        await call('simple_memory_clear', { chatId, section, key }, 15000)
        await renderSimpleMemory()
      } catch (error) {
        simpleStatus.textContent = error.message
        simpleForget.disabled = false
      }
    })
    memoryBox.appendChild(inline(simpleRefresh, memoryPick, simpleForget))
    memoryBox.appendChild(simpleStatus)
    memoryBox.appendChild(simpleList)
    addHelp(memoryBox, 'To fix a recurring mistake, forget the affected person or place and scan the passage again. Saved sheets stay in your Library.')
    memoryDrawer.body.appendChild(memoryBox)
    memoryDrawer.el.addEventListener('toggle', () => { if (memoryDrawer.el.open) renderSimpleMemory() })
    castCard.appendChild(memoryDrawer.el)
    const storyMainTab = $('.ld-main-tab[data-tab="story"]')
    if (storyMainTab) storyMainTab.addEventListener('click', () => { renderSimpleMemory() })

    // 3. Style & negative prompt (Engine-aware: shows MOSS fields for MOSS presets, Anima fields for Anima presets)
    const storyQuality = document.createElement('textarea')
    storyQuality.className = 'ld-story-quality'
    storyQuality.rows = 2
    storyQuality.placeholder = 'masterpiece, best quality, very aesthetic'
    const storyPrefix = document.createElement('textarea')
    storyPrefix.className = 'ld-story-prefix'
    storyPrefix.rows = 2
    storyPrefix.placeholder = 'Optional text/tags added before the scene'
    const storyEnd = document.createElement('textarea')
    storyEnd.className = 'ld-story-end'
    storyEnd.rows = 2
    storyEnd.placeholder = 'Optional closing text. NovelAI puts it at the end of the shared scene.'
    const storyNegative = document.createElement('textarea')
    storyNegative.className = 'ld-story-negative'
    storyNegative.rows = 2
    storyNegative.placeholder = 'Story-wide negative prompt'
    const storyBanned = document.createElement('textarea')
    storyBanned.className = 'ld-story-banned'
    storyBanned.rows = 2
    storyBanned.placeholder = 'Tags or words that must never be used'
    const storyAnchor = document.createElement('textarea')
    storyAnchor.className = 'ld-story-scene-anchor'
    storyAnchor.rows = 2
    storyAnchor.placeholder = 'Optional starting place, e.g. tavern, night'
    const storyBreak = document.createElement('input')
    storyBreak.type = 'checkbox'
    storyBreak.className = 'ld-story-break'

    const promptCard = card('Style & negative prompt', 'What you see below is what gets sent with every story picture.')
    promptCard.classList.add('ld-card-prompt')
    const promptSubtitle = promptCard.querySelector('.ld-help')
    if (promptSubtitle) promptSubtitle.classList.add('ld-story-prompt-subtitle')

    // MOSS live controls on the Story tab (synced directly with the active preset)
    const storyMossBox = make('div', 'ld-story-moss-box')
    const storyMossPick = document.createElement('select')
    storyMossPick.className = 'ld-story-moss-style-pick'
    for (const [value, label] of [['', 'No style sentence (a LoRA sets the look)'], ...MOSS_STYLES_UI.map(([value, label]) => [value, label]), ['custom', 'Custom (edit sentence below)']]) {
      const option = document.createElement('option'); option.value = value; option.textContent = label; storyMossPick.appendChild(option)
    }
    storyMossBox.appendChild(field('Picture style', storyMossPick, 'Fills the style sentence below. Whatever is in the box below is sent word-for-word.'))
    const storyMossStyle = document.createElement('textarea')
    storyMossStyle.className = 'ld-story-moss-style'
    storyMossStyle.rows = 3
    storyMossStyle.placeholder = 'Empty: no style sentence is sent, for a style LoRA to set the look.'
    storyMossBox.appendChild(field('Style sentence sent to MOSS', storyMossStyle, 'Opens every MOSS prompt. Sent word-for-word. Leave it empty when a style LoRA should decide the look.'))
    const storyMossNegative = document.createElement('textarea')
    storyMossNegative.className = 'ld-story-moss-negative'
    storyMossNegative.rows = 3
    storyMossNegative.placeholder = MOSS_DEFAULT_NEGATIVE_UI
    storyMossBox.appendChild(field('Negative prompt sent to MOSS', storyMossNegative, 'Sent word-for-word as the negative prompt. Nothing is hidden or swapped in the background.'))
    const storyMossStatus = make('div', 'ld-status ld-story-moss-status')
    storyMossStatus.style.marginTop = '6px'
    storyMossBox.appendChild(storyMossStatus)

    const syncStoryMossPick = () => {
      const text = storyMossStyle.value.trim()
      const lower = text.toLowerCase()
      const found = MOSS_STYLES_UI.find(([key, , sentence]) => key === lower || sentence === text)
      storyMossPick.value = found ? found[0] : text ? 'custom' : ''
    }
    let storyMossSaveTimer = null
    const saveStoryMossToActivePreset = async (immediate = false) => {
      if (storyMossSaveTimer) { clearTimeout(storyMossSaveTimer); storyMossSaveTimer = null }
      const run = async () => {
        const p = typeof activePresetObj === 'function' ? activePresetObj() : null
        if (!p || p.promptStyle !== 'moss') return
        // 1.22.2: empty means no style sentence (a style LoRA sets the look).
        const nextStyle = storyMossStyle.value.trim()
        const nextNeg = storyMossNegative.value.trim() || MOSS_DEFAULT_NEGATIVE_UI
        p.mossStyle = nextStyle
        p.mossNegative = nextNeg
        if (editorOriginalName === p.name) {
          if ($('.ld-ed-moss-style')) { $('.ld-ed-moss-style').value = nextStyle; $('.ld-ed-moss-style').dispatchEvent(new Event('ld-sync')) }
          if ($('.ld-ed-moss-negative')) $('.ld-ed-moss-negative').value = nextNeg
        }
        try {
          setStatus('.ld-story-moss-status', `Saving to preset “${p.name}”…`)
          const res = await call('save_preset', {
            ...p,
            name: p.name,
            config: p.config || {},
            promptStyle: 'moss',
            mossStyle: nextStyle,
            mossNegative: nextNeg,
            mossLayout: !!p.mossLayout,
          })
          if (res && Array.isArray(res.presets)) presets = res.presets
          setStatus('.ld-story-moss-status', `Saved to preset “${p.name}”.`, 'good')
        } catch (err) {
          setStatus('.ld-story-moss-status', err.message, 'err')
        }
      }
      if (immediate) await run()
      else storyMossSaveTimer = setTimeout(run, 500)
    }
    storyMossPick.addEventListener('change', () => {
      const found = MOSS_STYLES_UI.find(([value]) => value === storyMossPick.value)
      if (found) {
        storyMossStyle.value = found[2]
        if (found[0] === '3d film') {
          storyMossNegative.value = storyMossNegative.value
            .split(',')
            .map(s => s.trim())
            .filter(s => s && !/^(?:3d|3d render|cgi|doll|plastic skin)$/i.test(s))
            .join(', ') || MOSS_3D_FILM_NEGATIVE_UI
        } else if (storyMossNegative.value.trim() === MOSS_3D_FILM_NEGATIVE_UI) {
          storyMossNegative.value = MOSS_DEFAULT_NEGATIVE_UI
        }
        saveStoryMossToActivePreset(true)
      } else if (storyMossPick.value === 'custom') {
        storyMossStyle.focus()
      }
    })
    storyMossStyle.addEventListener('input', () => {
      syncStoryMossPick()
      saveStoryMossToActivePreset(false)
    })
    storyMossStyle.addEventListener('ld-sync', syncStoryMossPick)
    storyMossNegative.addEventListener('input', () => {
      saveStoryMossToActivePreset(false)
    })
    promptCard.appendChild(storyMossBox)

    // Anima tag controls on the Story tab (shown only when an Anima preset is active)
    const storyAnimaBox = make('div', 'ld-story-anima-box')
    const promptGrid = make('div', 'ld-reset-grid')
    promptGrid.appendChild(field('Quality tags (always included)', storyQuality))
    promptGrid.appendChild(field('Negative prompt', storyNegative))
    promptGrid.appendChild(field('Prompt prefix (shared across presets)', storyPrefix))
    promptGrid.appendChild(field('End of prompt (shared across presets)', storyEnd))
    storyAnimaBox.appendChild(promptGrid)
    const artistInput = $('.ld-artist-index')
    if (artistInput) {
      const artistStatus = $('.ld-artist-status')
      const artistButtons = [
        $('[data-act="artist-load"]'),
        $('[data-act="artist-check"]'),
        $('[data-act="artist-clear"]'),
      ].filter(Boolean)
      const artist = details('Anima artist list', 'Optional. Checks that your @artist tags are names Anima knows.')
      artist.el.classList.add('ld-story-anima-artists')
      artist.el.style.marginTop = '8px'
      artist.body.appendChild(artistInput)
      artist.body.appendChild(inline(...artistButtons))
      if (artistStatus) artist.body.appendChild(artistStatus)
      storyAnimaBox.appendChild(artist.el)
    }
    promptCard.appendChild(storyAnimaBox)

    const sharedPromptMore = details('Starting place & banned words', 'Optional fallback location and words/tags to strip from prompts.')
    sharedPromptMore.el.style.marginTop = '10px'
    const sharedPromptGrid = make('div', 'ld-reset-grid')
    sharedPromptGrid.appendChild(field('Starting place', storyAnchor, 'Used until the story says where everyone is.'))
    sharedPromptGrid.appendChild(field('Banned words / tags', storyBanned, 'Never sent to the image model.'))
    sharedPromptMore.body.appendChild(sharedPromptGrid)
    promptCard.appendChild(sharedPromptMore.el)

    // 4. Last picture
    const debugCard = card()
    debugCard.classList.add('ld-card-debug')
    if (controls.debugTitle) debugCard.appendChild(controls.debugTitle)
    else debugCard.appendChild(make('div', 'ld-subtitle ld-parser-debug-title', 'Last picture'))
    debugCard.appendChild(field('Prompt sent to the image app', controls.finalPrompt))
    const parsedDetails = details('What the parser returned')
    if (controls.parsedScene) parsedDetails.body.appendChild(controls.parsedScene)
    debugCard.appendChild(parsedDetails.el)
    const reportButton = make('button', 'ld-btn', 'Troubleshooting report…')
    reportButton.type = 'button'
    reportButton.addEventListener('click', () => {
      const real = $('[data-act="troubleshooting"]')
      if (real) real.click()
    })
    debugCard.appendChild(inline(reportButton))
    addHelp(debugCard, 'The report shows the exact prompt, negative prompt, and where each person’s look and clothes came from.')

    storyForm.replaceChildren(hero, promptCard, castCard, debugCard)

    // ---------- Parts of the old Story tab that now live in Settings.
    const display = card('Pictures in the chat')
    display.appendChild(checkbox(controls.sizeImages, 'Set my own picture width',
      'Only for pictures made with Lumi Studio 1.3.3 or newer.'))
    if (controls.sizeRow) display.appendChild(controls.sizeRow)
    display.appendChild(checkbox(controls.optimizedPreviews, 'Use smaller previews (recommended)',
      'Faster to load. The full-size original is still used for viewing, redoing and downloading.'))
    display.appendChild(checkbox(controls.deleteChatImages, 'Delete Lumi Studio pictures when their chat is deleted',
      'Only pictures no other chat uses. Draw Things keeps its own copy.'))

    const parserBinding = card('Parser', 'The language model that reads the story and describes the scene for the prompt.')
    parserBinding.classList.add('ld-parser-binding-controls')
    const parserEngineField = field('Engine', controls.parserEngine)
    parserEngineField.classList.add('ld-parser-engine-field')
    parserBinding.appendChild(parserEngineField)
    if (controls.parserEngineNote) parserBinding.appendChild(controls.parserEngineNote)
    const parserSourceGrid = make('div', 'ld-reset-grid')
    parserSourceGrid.appendChild(field('Connection', inline(controls.parserConnection, controls.refreshParserSources)))
    parserSourceGrid.appendChild(field('Model', inline(controls.parserModel, controls.clearModelOverride), 'Leave empty to use the connection’s own model.'))
    parserSourceGrid.appendChild(field('Temperature', controls.parserTemperature, 'Lower is steadier. Some models need a set value.'))
    parserBinding.appendChild(parserSourceGrid)
    if (controls.modelOverrideNote) parserBinding.appendChild(controls.modelOverrideNote)
    const animaContext = make('div', 'ld-anima-context-controls')
    animaContext.style.marginTop = '9px'
    const contextGrid = make('div', 'ld-reset-grid')
    contextGrid.appendChild(field('Earlier messages to read', controls.parserContext))
    contextGrid.appendChild(checkbox(controls.loom, 'Also read the latest <loomledger>'))
    animaContext.appendChild(contextGrid)
    addHelp(animaContext, 'Earlier messages help with names, clothes and place. Only the current message decides what is drawn.')
    parserBinding.appendChild(animaContext)
    const parserAdvanced = details('Advanced', 'You should not normally need these.')
    const parserInstructionLabel = make('span', 'ld-label ld-parser-instruction-label', 'Parser instruction')
    parserAdvanced.body.appendChild(parserInstructionLabel)
    if (controls.parserInstruction) parserAdvanced.body.appendChild(controls.parserInstruction)
    if (controls.resetParser) parserAdvanced.body.appendChild(controls.resetParser)
    const advancedGrid = make('div', 'ld-reset-grid')
    advancedGrid.style.marginTop = '9px'
    advancedGrid.appendChild(field('Most output tokens', controls.parserMaxTokens))
    parserAdvanced.body.appendChild(advancedGrid)
    parserAdvanced.body.appendChild(field('Extra request settings (JSON)', controls.parserOverrides,
      'For provider-specific options. Leave empty unless you know you need it.'))
    parserBinding.appendChild(parserAdvanced.el)

    // Old pipeline (1.8): everything that only matters with the simple pipeline off.
    const oldIntro = card('Old pipeline (1.8)',
      'Only used when “Use the simple pipeline” is off (Story → More drawing options).')
    const continuityStatus = make('div', 'ld-status ld-reset-status ld-story-continuity')
    continuityStatus.setAttribute('role', 'status')
    continuityStatus.setAttribute('aria-live', 'polite')
    continuityStatus.textContent = lumidrawContinuityStatus(null).text
    oldIntro.appendChild(continuityStatus)

    const coreCard = card('Scene core and Jev planner')
    const coreToggle = document.createElement('input')
    coreToggle.type = 'checkbox'
    coreToggle.className = 'ld-experimental-scene-core'
    coreCard.appendChild(checkbox(coreToggle, 'Use the scene core (based on 1.3.35)',
      'Direct mode only. Opens with the action and names, then each character, clothes and place.'))
    const plannerToggle = document.createElement('input')
    plannerToggle.type = 'checkbox'
    plannerToggle.className = 'ld-experimental-jev-planner'
    coreCard.appendChild(checkbox(plannerToggle, 'Use the Jev planner (1.5)',
      'Only works with Jev turned on below in Active mode and the scene core on.'))
    const knownCastToggle = document.createElement('input')
    knownCastToggle.type = 'checkbox'
    knownCastToggle.className = 'ld-prefer-known-cast-moments'
    coreCard.appendChild(checkbox(knownCastToggle, 'Prefer moments without unsaved people of unknown gender'))
    coreCard.appendChild(checkbox(storyBreak, 'Use BREAK separators in prompts that support them'))
    addHelp(coreCard, 'Story memory (old pipeline only) reads each new message with one extra parser call and one Jev check, and remembers clothes and place.')

    const jevCard = $('.ld-jev-enabled') ? $('.ld-jev-enabled').closest('.ld-card') : null
    if (jevCard) {
      jevCard.removeAttribute('data-settings-section')
      const title = jevCard.querySelector('.ld-subtitle')
      if (title) title.textContent = 'Jev (TypeSafe paid API)'
    }

    const wardrobeCard = card('', 'Story memory updates clothes after each message. Sync and Review are only for fixing mistakes; Review uses one extra parser call and lets you choose before anything changes.')
    wardrobeCard.appendChild(inline(make('span', 'ld-label', 'Current outfits'), controls.wardrobeRefresh, controls.wardrobeSync, controls.wardrobeReview))
    if (controls.wardrobeRows) wardrobeCard.appendChild(controls.wardrobeRows)
    if (controls.wardrobeStatus) wardrobeCard.appendChild(controls.wardrobeStatus)
    wardrobeCard.appendChild(make('div', 'ld-help ld-wardrobe-disputes'))
    const wardrobeReviewPanel = make('div', 'ld-wardrobe-review-panel')
    wardrobeReviewPanel.hidden = true
    wardrobeReviewPanel.setAttribute('aria-live', 'polite')
    wardrobeCard.appendChild(wardrobeReviewPanel)
    const wardrobeDiagnostics = make('div', 'ld-wardrobe-diagnostics')
    wardrobeDiagnostics.hidden = true
    wardrobeCard.appendChild(wardrobeDiagnostics)
    // Kept as a <details> with this class: other code opens it to show diagnostics.
    const trackedClothing = make('details', 'ld-tracked-clothing ld-reset-details')
    trackedClothing.open = true
    trackedClothing.appendChild(make('summary', '', 'Clothing tracking'))
    trackedClothing.appendChild(wardrobeCard)

    const oldDebug = card('Old pipeline details')
    const coreSummaryCard = make('div', 'ld-core-summary-card')
    coreSummaryCard.style.display = 'none'
    coreSummaryCard.appendChild(make('span', 'ld-label', 'Resolved scene snapshot'))
    const coreSummary = document.createElement('textarea')
    coreSummary.className = 'ld-core-summary'
    coreSummary.rows = 12
    coreSummary.readOnly = true
    coreSummaryCard.appendChild(coreSummary)
    oldDebug.appendChild(coreSummaryCard)
    const continuityDetails = details('Story memory report')
    const continuityReport = document.createElement('textarea')
    continuityReport.className = 'ld-story-continuity-report'
    continuityReport.readOnly = true
    continuityReport.rows = 12
    continuityReport.setAttribute('aria-label', 'Story memory report')
    continuityDetails.body.appendChild(continuityReport)
    oldDebug.appendChild(continuityDetails.el)
    const inlineGuide = details('Inline mode instructions', 'What the story model is told when the mode is Inline.')
    if (controls.protocol) inlineGuide.body.appendChild(controls.protocol)
    if (controls.resetProtocol) inlineGuide.body.appendChild(controls.resetProtocol)
    oldDebug.appendChild(inlineGuide.el)

    // The preset selector used to live in Studio. Remove the card it came from.
    if (oldStudioPresetCard) oldStudioPresetCard.remove()
    const draftReset = $('[data-act="draft-reset"]')
    if (draftReset) {
      draftReset.textContent = 'Reset generation settings'
      draftReset.title = 'Reload model/settings from the selected generation preset without replacing your Studio prompt text'
    }
    const draftSaveNew = $('[data-act="draft-save-new"]')
    if (draftSaveNew) draftSaveNew.textContent = 'Save as generation preset'

    // ---------- LIBRARY
    const libraryForm = libraryView.querySelector('.ld-form-view')
    const charList = $('.ld-charlib-list')
    const personaList = $('.ld-persona-list')
    const placesInput = $('.ld-places')
    const charCard = charList ? charList.closest('.ld-card') : null
    const personaCard = personaList ? personaList.closest('.ld-card') : null
    const placesCard = placesInput ? placesInput.closest('.ld-card') : null
    const sharedEditor = $('.ld-persona-editor')
    const presetEditor = $('.ld-editor')
    const presetList = $('.ld-preset-list')
    const newPreset = $('[data-act="new-preset"]')
    const presetManager = newPreset ? newPreset.closest('.ld-card') : null

    // Reorganize Character & Persona Sheet Editor (.ld-persona-editor) into 3 clean tabs
    if (sharedEditor && !sharedEditor.dataset.tabbedV18) {
      sharedEditor.dataset.tabbedV18 = '1'
      const edTitle = sharedEditor.querySelector('.ld-lib-ed-title')
      const lumicastBtn = sharedEditor.querySelector('[data-act="fill-lumicast"]')
      const lumicastRow = lumicastBtn ? lumicastBtn.closest('.ld-row') : null
      const nameInput = sharedEditor.querySelector('.ld-persona-ed-name')
      const anchorInput = sharedEditor.querySelector('.ld-persona-ed-anchor')
      const countInput = sharedEditor.querySelector('.ld-persona-ed-count')
      const subjectInput = sharedEditor.querySelector('.ld-persona-ed-subject')
      const promptNameInput = sharedEditor.querySelector('.ld-persona-ed-promptname')
      const identityInput = sharedEditor.querySelector('.ld-persona-ed-identity')
      const tagsInput = sharedEditor.querySelector('.ld-persona-ed-tags')
      const mossInput = sharedEditor.querySelector('.ld-persona-ed-moss')
      const attitudeInput = sharedEditor.querySelector('.ld-persona-ed-attitude')
      const outfitInput = sharedEditor.querySelector('.ld-persona-ed-outfit')
      const alternatesBox = sharedEditor.querySelector('.ld-persona-ed-alternates')
      const defaultStateInput = sharedEditor.querySelector('.ld-persona-ed-default-state')
      const statesInput = sharedEditor.querySelector('.ld-persona-ed-states')
      const looksInput = sharedEditor.querySelector('.ld-persona-ed-looks')
      const defaultLookInput = sharedEditor.querySelector('.ld-persona-ed-default-look')
      const featuresInput = sharedEditor.querySelector('.ld-persona-ed-features')
      const aliasesInput = sharedEditor.querySelector('.ld-persona-ed-aliases')
      const anatomyInput = sharedEditor.querySelector('.ld-persona-ed-anatomy')
      const anatomyModeSelect = sharedEditor.querySelector('.ld-persona-ed-anatomy-mode')
      const saveBtn = sharedEditor.querySelector('[data-act="persona-save"]')
      const saveRow = saveBtn ? saveBtn.closest('.ld-row') : null
      const statusEl = sharedEditor.querySelector('.ld-persona-ed-status')

      if (mossInput) mossInput.style.minHeight = '115px'
      if (outfitInput) outfitInput.style.minHeight = '58px'

      const topBasics = make('div', 'ld-reset-grid')
      topBasics.style.marginTop = '8px'
      topBasics.appendChild(field('Library name', nameInput, 'Name shown in your Library list.'))
      topBasics.appendChild(field('Story name (Anchor)', anchorInput, 'Name used in the story chat (e.g. Vesper, Kaelen).'))
      topBasics.appendChild(field('Count tag', countInput, '1girl or 1boy (used for gender & framing).'))
      topBasics.appendChild(field('Short role / build phrase', subjectInput, 'e.g. adult woman, towering space marine.'))

      const sheetRail = rail([
        ['moss', 'MOSS & Outfit'],
        ['anima', 'NovelAI & Anima Tags'],
        ['advanced', 'Forms, Props & LumiCast'],
      ], 'lumidraw.sheetSection.v1', 'moss')
      sheetRail.style.marginTop = '12px'

      const tabMoss = section('moss')
      tabMoss.appendChild(field('Description for MOSS (plain English)', mossInput,
        'Face, hair, eyes, skin, and body in plain English. MOSS presets use this word-for-word. Leave empty to fall back to your Anima tags.'))
      tabMoss.appendChild(field('Default outfit', outfitInput,
        'What this character wears when the story has not specified another outfit (comma-separated items).'))
      if (attitudeInput) tabMoss.appendChild(field('Attitude (how they come across)', attitudeInput,
        'A few plain words, like “teasing, confident, sultry”. A light guide for posture and face when the story leaves them open. Never pasted into the prompt.'))
      const looksDrawer = details('Named outfits / looks & conditional anatomy', 'Optional recurring outfits triggered by story cues and NSFW/conditional anatomy.')
      looksDrawer.el.style.marginTop = '6px'
      looksDrawer.body.appendChild(field('Named looks (clothing)', looksInput,
        'One per line: name = outfit tags | aliases: cues | no: negative tags'))
      looksDrawer.body.appendChild(field('Default look', defaultLookInput))
      looksDrawer.body.appendChild(field('Conditional visible anatomy', anatomyInput))
      looksDrawer.body.appendChild(field('Conditional anatomy rule', anatomyModeSelect))
      tabMoss.appendChild(looksDrawer.el)

      const tabAnima = section('anima')
      addHelp(tabAnima, 'These tags describe this person in NovelAI and Anima. MOSS uses them when its description is empty.')
      tabAnima.appendChild(field('Permanent appearance tags', tagsInput,
        'Booru/Anima tags for hair, eyes, body, and permanent features.'))
      tabAnima.appendChild(field('Always include (identity tags)', identityInput,
        'Non-negotiable tags restored if the parser drops them.'))
      tabAnima.appendChild(field('NovelAI exclusions (optional)', sharedEditor.querySelector('.ld-persona-ed-nai-negative'),
        'List unwanted features for just this person, separated by commas. Works with Character boxes or V5 Automatic. Inline prompts and Medium effort skip these tags.'))
      tabAnima.appendChild(field('Name in prompts (optional)', promptNameInput,
        'Only needed if the character’s name is also a common object or booru tag (like "Rose").'))

      const tabAdvanced = section('advanced')
      if (lumicastRow) tabAdvanced.appendChild(lumicastRow)
      tabAdvanced.appendChild(field('Named props / weapons / visual aliases', aliasesInput,
        'One Name = description per line (up to 8 props, e.g. Mercy = oversized two-handed chainsword).'))
      if (alternatesBox) tabAdvanced.appendChild(alternatesBox)
      const formsDrawer = details('Transformations & partial features', 'Optional multi-form states and partial transformation tags.')
      formsDrawer.el.style.marginTop = '6px'
      formsDrawer.body.appendChild(field('Default appearance state', defaultStateInput))
      formsDrawer.body.appendChild(field('Appearance states / forms', statesInput,
        'One per line: Name [count=1boy; outfit=inherit|omit; subject=phrase] | recognition phrases => appearance tags'))
      formsDrawer.body.appendChild(field('Partial features', featuresInput,
        'One per line: name = tags (e.g. wolf eyes = yellow eyes, slit pupils).'))
      tabAdvanced.appendChild(formsDrawer.el)

      sharedEditor.replaceChildren(
        ...(edTitle ? [edTitle] : []),
        topBasics,
        sheetRail,
        tabMoss,
        tabAnima,
        tabAdvanced,
        ...(saveRow ? [saveRow] : []),
        ...(statusEl ? [statusEl] : []),
      )
      let savedSheetTab = 'moss'
      try { savedSheetTab = localStorage.getItem('lumidraw.sheetSection.v1') || 'moss' } catch { /* best effort */ }
      sheetRail._setResetTab(savedSheetTab)
    }

    if (charCard) {
      const title = charCard.querySelector('.ld-subtitle')
      const help = charCard.querySelector('.ld-help')
      if (title) title.textContent = 'Characters'
      if (help) help.textContent = 'Reusable character sheets used by your casts.'
    }
    if (personaCard) {
      const title = personaCard.querySelector('.ld-subtitle')
      const help = personaCard.querySelector('.ld-help')
      if (title) title.textContent = 'Personas'
      if (help) help.textContent = 'Reusable sheets for who you are playing.'
    }
    if (placesCard) {
      const title = placesCard.querySelector('.ld-subtitle')
      if (title) title.textContent = 'Places'
    }
    if (presetManager) {
      const title = presetManager.querySelector('.ld-subtitle')
      const help = presetManager.querySelector('.ld-help')
      if (title) title.textContent = 'Generation presets'
      if (help) help.textContent = 'Each preset stores your image app, model, dimensions, and prompt engine (MOSS plain English or Anima tags).'
      if (newPreset) newPreset.textContent = '＋ New generation preset'
    }
    if (presetEditor) {
      const title = presetEditor.querySelector('.ld-subtitle')
      if (title) title.textContent = 'Generation preset'
      const quality = presetEditor.querySelector('.ld-ed-quality')
      const saveButton = presetEditor.querySelector('[data-act="ed-save"]')
      const saveRow = saveButton ? saveButton.closest('.ld-row') : null
      if (quality && saveRow) {
        const qualityLabel = quality.previousElementSibling
        if (qualityLabel && qualityLabel.classList.contains('ld-label')) qualityLabel.classList.add('ld-reset-hidden-legacy')
        let node = quality
        while (node && node !== saveRow) {
          const next = node.nextElementSibling
          node.classList.add('ld-reset-hidden-legacy')
          node = next
        }
        if (!presetEditor.querySelector('.ld-reset-generation-note')) {
          const note = make('div', 'ld-help ld-reset-generation-note',
            'The active preset’s style and negative prompt can also be changed on the Story tab.')
          presetEditor.insertBefore(note, saveRow)
        }
        if (!presetEditor.querySelector('.ld-ed-prompt-style')) {
          const box = make('div', 'ld-ed-prompt-style-box')
          box.style.marginTop = '10px'
          const styleSelect = document.createElement('select')
          styleSelect.className = 'ld-ed-prompt-style'
          for (const [value, label] of [['anima', 'Anima (tags) — default'], ['moss', 'MOSS Image (plain English)']]) {
            const option = document.createElement('option'); option.value = value; option.textContent = label; styleSelect.appendChild(option)
          }
          box.appendChild(field('Prompt style for story pictures', styleSelect,
            'Pick the one that matches this preset’s model.'))
          const mossBox = make('div', 'ld-ed-moss-box')
          const stylePick = document.createElement('select')
          stylePick.className = 'ld-ed-moss-style-pick'
          for (const [value, label] of [['', 'No style sentence (a LoRA sets the look)'], ...MOSS_STYLES_UI.map(([value, label]) => [value, label]), ['custom', 'My own (type below)']]) {
            const option = document.createElement('option'); option.value = value; option.textContent = label; stylePick.appendChild(option)
          }
          mossBox.appendChild(field('Picture style', stylePick, 'Fills the style sentence below. Whatever is in the box is sent word-for-word.'))
          const mossStyle = document.createElement('textarea')
          mossStyle.className = 'ld-ed-moss-style'; mossStyle.rows = 3
          mossStyle.placeholder = 'Empty: no style sentence is sent, for a style LoRA to set the look.'
          mossBox.appendChild(field('Style sentence sent to MOSS', mossStyle, 'Opens every MOSS prompt. Sent word-for-word. Leave it empty when a style LoRA should decide the look.'))
          stylePick.addEventListener('change', () => {
            const found = MOSS_STYLES_UI.find(([value]) => value === stylePick.value)
            if (found) {
              mossStyle.value = found[2]
              if (found[0] === '3d film' && mossNegative) {
                mossNegative.value = mossNegative.value
                  .split(',')
                  .map(s => s.trim())
                  .filter(s => s && !/^(?:3d|3d render|cgi|doll|plastic skin)$/i.test(s))
                  .join(', ') || MOSS_3D_FILM_NEGATIVE_UI
              } else if (mossNegative && mossNegative.value.trim() === MOSS_3D_FILM_NEGATIVE_UI) {
                mossNegative.value = MOSS_DEFAULT_NEGATIVE_UI
              }
            }
            else if (stylePick.value === 'custom') mossStyle.focus()
          })
          const syncPick = () => {
            const text = mossStyle.value.trim()
            const lower = text.toLowerCase()
            const found = MOSS_STYLES_UI.find(([key, , sentence]) => key === lower || sentence === text)
            stylePick.value = found ? found[0] : text ? 'custom' : ''
          }
          mossStyle.addEventListener('input', syncPick)
          mossStyle.addEventListener('ld-sync', syncPick)
          const mossNegative = document.createElement('textarea')
          mossNegative.className = 'ld-ed-moss-negative'; mossNegative.rows = 3
          mossNegative.placeholder = MOSS_DEFAULT_NEGATIVE_UI
          mossBox.appendChild(field('Negative prompt for MOSS', mossNegative, 'Sent word-for-word.'))
          const mossLayout = document.createElement('input')
          mossLayout.type = 'checkbox'; mossLayout.className = 'ld-ed-moss-layout'
          mossBox.appendChild(checkbox(mossLayout, 'Give each person their own box in the picture (MOSS layout, experimental)',
            'Turn off for NanoGPT, and if SwarmUI shows the prompt as text or the picture looks wrong.'))
          box.appendChild(mossBox)
          // Anima (tags) fields, per preset. Hidden by the 1.18 layout and left
          // only on the Story tab for the active preset, so a second preset (a
          // cloud preset that draws adult pictures, say) had no way to set them.
          const animaBox = make('div', 'ld-ed-anima-box')
          const negative = presetEditor.querySelector('.ld-ed-negative')
          const breakBox = presetEditor.querySelector('.ld-ed-break')
          quality.classList.remove('ld-reset-hidden-legacy')
          animaBox.appendChild(field('Quality and style tags (always first)', quality, 'Comma-separated tags at the start of every prompt, e.g. masterpiece, best quality.'))
          if (negative) {
            negative.classList.remove('ld-reset-hidden-legacy')
            animaBox.appendChild(field('Negative prompt', negative, 'Tags to keep out of the picture.'))
          }
          if (breakBox) animaBox.appendChild(checkbox(breakBox, 'Separate each person with BREAK',
            'Anima and SwarmUI understand BREAK. Leave it off for MOSS, which reads it as a word.'))
          box.appendChild(animaBox)
          const syncMoss = () => {
            const isMoss = styleSelect.value === 'moss'
            mossBox.style.display = isMoss ? '' : 'none'
            animaBox.style.display = isMoss ? 'none' : ''
            if (isMoss) {
              if (!mossStyle.value.trim() && mossStyle.dataset.unset === '1') { mossStyle.value = MOSS_DEFAULT_STYLE_UI; syncPick() }
              mossStyle.dataset.unset = ''
              if (!mossNegative.value.trim()) mossNegative.value = MOSS_DEFAULT_NEGATIVE_UI
            }
          }
          styleSelect.addEventListener('change', syncMoss)
          syncMoss()
          presetEditor.insertBefore(box, saveRow)
        }
      }
    }

    const libRail = rail([
      ['presets', 'Presets'],
      ['characters', 'Characters'],
      ['personas', 'Personas'],
      ['places', 'Places'],
    ], 'lumidraw.librarySection.v2', 'presets')
    const libPresets = section('presets')
    const libCharacters = section('characters')
    const libPersonas = section('personas')
    const libPlaces = section('places')
    if (presetManager) libPresets.appendChild(presetManager)
    if (presetList) libPresets.appendChild(presetList)
    if (presetEditor) libPresets.appendChild(presetEditor)
    if (charCard) libCharacters.appendChild(charCard)
    if (personaCard) libPersonas.appendChild(personaCard)
    if (placesCard) libPlaces.appendChild(placesCard)
    libraryForm.replaceChildren(libRail, libPresets, libCharacters, libPersonas, libPlaces)
    if (sharedEditor) {
      libraryForm.appendChild(sharedEditor)
      sharedEditor.style.display = 'none'
    }
    const originalLibSet = libRail._setResetTab
    libRail._setResetTab = (name) => {
      if (sharedEditor) sharedEditor.style.display = 'none'
      originalLibSet(name)
    }
    for (const button of libRail.querySelectorAll('.ld-reset-tab')) {
      button.addEventListener('click', () => { if (sharedEditor) sharedEditor.style.display = 'none' })
    }
    const watchLibraryEditor = (editor, host, cancelSelector) => {
      if (!editor || !host) return
      if (!editor.querySelector('.ld-lib-back')) {
        const back = make('button', 'ld-btn ld-compact ld-lib-back', '← Back to the list')
        back.type = 'button'
        back.addEventListener('click', () => { const cancel = $(cancelSelector); if (cancel) cancel.click() })
        editor.insertBefore(back, editor.firstChild)
      }
      let wasOpen = false
      const sync = () => {
        const open = editor.style.display !== 'none'
        host.classList.toggle('ld-lib-editing', open)
        if (open && !wasOpen && editor.scrollIntoView) requestAnimationFrame(() => editor.scrollIntoView({ block: 'start' }))
        wasOpen = open
      }
      new MutationObserver(sync).observe(editor, { attributes: true, attributeFilter: ['style'] })
      sync()
    }
    if (presetManager) presetManager.classList.add('ld-lib-list-card')
    watchLibraryEditor(sharedEditor, libraryForm, '[data-act="persona-cancel"]')
    watchLibraryEditor(presetEditor, libPresets, '[data-act="ed-cancel"]')
    let savedLibraryTab = 'presets'
    try { savedLibraryTab = localStorage.getItem('lumidraw.librarySection.v2') || 'presets' } catch { /* best effort */ }
    libRail._setResetTab(savedLibraryTab)

    // ---------- SETTINGS · 1.18 layout
    const settingsView = $('.ld-view[data-view="settings"]')
    const settingsForm = settingsView ? settingsView.querySelector('.ld-form-view') : null
    if (settingsForm) {
      const oldSettingsRail = settingsView.querySelector('.ld-settings-rail')
      if (oldSettingsRail) oldSettingsRail.remove()
      const cardOf = (selector) => { const node = $(selector); return node ? node.closest('.ld-card') : null }
      const swarmCard = cardOf('.ld-swarm-url')
      const nanoCard = cardOf('.ld-nano-key')
      const dtCloudCard = cardOf('.ld-dtcloud-status')
      const novelaiCard = cardOf('.ld-novelai-key')
      const gelCard = cardOf('.ld-gel-key')
      const drawThingsCard = cardOf('.ld-host')
      const bridgeCard = cardOf('.ld-bridge-host')
      const cloudCard = cardOf('.ld-cloud-enabled')
      const helpCard = cardOf('[data-act="diagnose"]')
      const marksCard = $('.ld-marks-card')
      const settingsStatus = $('.ld-settings-status')
      if (drawThingsCard) {
        const dtCompat = details('Settings Draw Things refused', 'If Draw Things rejects a setting, Lumi Studio leaves it out of later requests. Clear this after updating Draw Things.')
        dtCompat.body.appendChild(inline(controls.rejectedKeys, controls.clearRejectedKeys))
        dtCompat.el.style.marginTop = '9px'
        drawThingsCard.appendChild(dtCompat.el)
      }
      if (cloudCard) {
        const title = cloudCard.querySelector('.ld-subtitle')
        if (title) title.textContent = 'Draw Things cloud (old relay)'
      }
      if (helpCard) {
        const title = helpCard.querySelector('.ld-subtitle')
        if (title) title.textContent = 'Help & reports'
      }
      const parserSettingsCard = $('.ld-card[data-settings-section="parser"]')
      if (parserSettingsCard) parserSettingsCard.remove()
      for (const node of settingsForm.querySelectorAll('[data-settings-section]')) node.removeAttribute('data-settings-section')

      const settingsRail = rail([
        ['apps', 'Image apps'],
        ['parser', 'Parser'],
        ['chat', 'Chat pictures'],
        ['marked', 'Marked'],
        ['help', 'Help & legacy'],
      ], 'lumidraw.settingsSection.v3', 'apps')
      const markedTab = settingsRail.querySelector('[data-reset-tab="marked"]')
      if (markedTab) markedTab.addEventListener('click', () => { if (typeof loadMarks === 'function') loadMarks() })
      const apps = section('apps')
      const parserSection = section('parser')
      const chat = section('chat')
      const help = section('help')
      const marked = section('marked')
      if (marksCard) marked.appendChild(marksCard)
      for (const node of [swarmCard, nanoCard, novelaiCard, gelCard, dtCloudCard, drawThingsCard, bridgeCard, cloudCard]) if (node) apps.appendChild(node)
      // 1.44.0: Library portraits.
      const portraitCard = card('Library portraits', 'The pictures on Library cards, drawn from each sheet with the preset in use. On NovelAI they’re a size your plan makes for free.')
      const portraitStyle = make('textarea', 'ld-portrait-style')
      portraitStyle.rows = 3
      portraitStyle.placeholder = 'Leave empty to use your story style'
      portraitCard.appendChild(field('Portrait style', portraitStyle, 'Style tags for portraits only, in place of your story style.'))
      const portraitAuto = make('input', 'ld-portrait-auto')
      portraitAuto.type = 'checkbox'
      portraitAuto.checked = true
      portraitCard.appendChild(checkbox(portraitAuto, 'Make a portrait when a new character or persona is saved', 'Turn this off to make them only when you press Make.'))
      apps.appendChild(portraitCard)
      parserSection.appendChild(parserBinding)
      chat.appendChild(display)
      if (helpCard) help.appendChild(helpCard)
      const legacyDrawer = details('Old pipeline (1.8) settings', 'Only used if you turn off “Use the simple pipeline” in Story → More drawing options.')
      legacyDrawer.el.style.marginTop = '8px'
      for (const node of [oldIntro, coreCard, jevCard, trackedClothing, oldDebug]) if (node) legacyDrawer.body.appendChild(node)
      help.appendChild(legacyDrawer.el)
      settingsForm.replaceChildren(settingsRail, apps, parserSection, chat, marked, help, ...(settingsStatus ? [settingsStatus] : []))
      let savedSettingsTab = 'apps'
      try { savedSettingsTab = localStorage.getItem('lumidraw.settingsSection.v3') || 'apps' } catch { /* best effort */ }
      if (savedSettingsTab === 'old') savedSettingsTab = 'help'
      settingsRail._setResetTab(savedSettingsTab)
    }
    const saveConnections = $('[data-act="save-settings"]')
    if (saveConnections) {
      saveConnections.style.display = 'none'
      const row = saveConnections.closest('.ld-section-actions')
      if (row && !row.querySelector('.ld-reset-save-note')) {
        row.appendChild(make('span', 'ld-reset-save-note', 'Changes save automatically.'))
      }
    }
  }
  applyUiResetV11()

  // The whole bar moves together; ".ld-launcher" is its Open Studio button.
  const launcher = $('.ld-dock')
  const studioButton = $('.ld-launcher')
  const previewCard = $('.ld-dock-preview')
  $('.ld-launcher-preview').addEventListener('error', () => {
    if (liveRendererPreview) liveRendererPreview.preview = ''
    renderLauncherPreview()
  })
  const panel = $('.ld-panel')
  const fullscreenToggle = $('.ld-fullscreen-toggle')
  const textEditor = $('.ld-text-editor')
  const textEditorArea = $('.ld-text-editor-area')
  const textEditorTitle = $('.ld-text-editor-title')
  const textEditorHelp = $('.ld-text-editor-actions .ld-help')
  const textEditorCancel = $('.ld-text-editor-cancel')
  const textEditorApply = $('.ld-text-editor-apply')
  const lightbox = $('.ld-lightbox')
  const lightboxImage = $('.ld-lightbox-image')
  const lightboxImageWrap = $('.ld-lightbox-image-wrap')
  const lightboxTitle = $('.ld-lightbox-title')
  const lightboxMeta = $('.ld-lightbox-meta')
  const lightboxZoomLevel = $('.ld-lightbox-zoom-level')
  const liveInstance = { panel, launcher, version: EXTENSION_VERSION, cleanup: null }
  window[INSTANCE_KEY] = liveInstance
  const FULLSCREEN_KEY = 'lumidraw_panel_fullscreen_v1'
  let expandedTextarea = null
  let expandedTextareaState = null
  let lightboxIndex = 0
  let lightboxItems = []
  // The prompt an image was actually made with, kept so a re-parse can be undone.
  let reparseOriginalPrompt = ''
  let imageOutfitRows = []
  let originalImageOutfitRows = []
  let imageOutfitDrafts = {}
  let imageOutfitEpoch = 0
  let imageOutfitsLoading = false
  let selectedImageSceneDebug = null
  let originalImageSceneDebug = null
  let imageFixBusy = false
  let selectedOutputUrl = null
  let lightboxScale = 1
  let lightboxPanX = 0
  let lightboxPanY = 0
  let lightboxGestureMoved = false
  let lightboxLastTapAt = 0
  let lightboxLastPointerType = ''
  const lightboxPointers = new Map()
  let lightboxPanStart = null
  let lightboxPinchStart = null

  // ------------------------------------------------------------------ helpers
  function retireRendererPreview(id) {
    if (!id) return
    retiredPreviewIds.add(String(id))
    if (retiredPreviewIds.size > 64) retiredPreviewIds.delete(retiredPreviewIds.values().next().value)
  }

  function clearPreviewNoticeTimer() {
    if (previewNoticeTimer !== null) clearTimeout(previewNoticeTimer)
    previewNoticeTimer = null
  }

  function validRendererPreview(value) {
    // Never fetch a URL supplied by a progress event; only bounded raster data.
    return typeof value === 'string' && value.length <= 2 * 1024 * 1024 &&
      /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  }

  function rendererPreviewVisible(value) {
    const chatId = String(activeChatIdFromCtx() || '')
    return !value.chatId || (!!chatId && String(value.chatId) === chatId)
  }

  function schedulePreviewDismissal(value) {
    clearPreviewNoticeTimer()
    previewNoticeTimer = setTimeout(() => {
      previewNoticeTimer = null
      if (liveRendererPreview !== value) return
      value.dismissed = true
      renderLauncherPreview()
    }, value.stage === 'error' ? 8000 : 4000)
  }

  function receiveRendererPreview(payload) {
    if (!['SwarmUI', 'Draw Things cloud'].includes(payload.renderer) || !rendererPreviewVisible(payload)) return
    const rendererLabel = payload.renderer
    const id = typeof payload.generationId === 'string' ? payload.generationId : ''
    const startedAt = payload.startedAt, sequence = payload.sequence
    if (!id || id.length > 200 || !Number.isFinite(startedAt) || !Number.isSafeInteger(sequence) || sequence < 0 ||
        !['started', 'rendering', 'complete', 'error'].includes(payload.stage) || retiredPreviewIds.has(id)) return
    if (payload.scanId && retiredScanIds.has(String(payload.scanId))) return
    const scan = liveScanStatus
    if (payload.scanId && scan && payload.scanId === scan.id && scan.backendTerminal) return
    const previous = liveRendererPreview
    const same = previous && previous.generationId === id
    if (same && (sequence <= previous.sequence || previous.terminal || startedAt !== previous.startedAt)) return
    if (!same && startedAt < previewStartedAt) return
    if (!same) {
      if (previous) retireRendererPreview(previous.generationId)
      clearPreviewNoticeTimer()
      previewStartedAt = startedAt
    }
    const terminal = payload.stage === 'complete' || payload.stage === 'error'
    const percent = typeof payload.percent === 'number' && Number.isFinite(payload.percent)
      ? Math.max(0, Math.min(100, Math.round(payload.percent))) : null
    const value = {
      generationId: id, startedAt, sequence, stage: payload.stage, terminal, receivedAt: Date.now(),
      chatId: String(payload.chatId || ''), scanId: String(payload.scanId || ''), percent,
      imageIndex: Number.isSafeInteger(payload.imageIndex) && payload.imageIndex > 0 ? payload.imageIndex : null,
      imageTotal: Number.isSafeInteger(payload.imageTotal) && payload.imageTotal > 0 ? payload.imageTotal : null,
      preview: terminal ? '' : validRendererPreview(payload.preview) ? payload.preview : same ? previous.preview : '',
    }
    liveRendererPreview = value
    if (scan && value.scanId && value.scanId === scan.id && !scan.backendTerminal) liveScanStatusAt = Date.now()
    if (terminal) {
      retireRendererPreview(id)
      schedulePreviewDismissal(value)
    }
    renderLauncherPreview()
    const label = terminal ? (value.stage === 'error' ? `${rendererLabel} could not make the picture. See the error for details.` : `${rendererLabel} made the picture; saving it…`)
      : `${rendererLabel} drawing` + (percent == null ? '…' : ' · ' + percent + '%')
    pendingRendererStatus = { value, stage: value.stage, label, kind: value.stage === 'error' ? 'err' : undefined }
    paintRendererStatus()
  }

  function paintRendererStatus() {
    if (previewDisposed || document.hidden || !pendingRendererStatus) return
    const pending = pendingRendererStatus
    pendingRendererStatus = null
    // A scan may finish or change chats while this document is hidden. Do not
    // replace that newer status with a deferred renderer notification.
    if (pending.value !== liveRendererPreview || pending.stage !== pending.value.stage ||
        pending.value.scanEnded || !rendererPreviewVisible(pending.value)) return
    const el = $('.ld-gen-status')
    if (el && (el.textContent !== pending.label || el.classList.contains('ld-err') !== (pending.kind === 'err') || el.classList.contains('ld-good'))) {
      setStatus('.ld-gen-status', pending.label, pending.kind)
    }
  }

  function renderLauncherPreview() {
    if (previewDisposed) return
    const button = $('.ld-dock-preview'), img = $('.ld-launcher-preview')
    const status = $('.ld-launcher-status'), progress = $('.ld-launcher-progress')
    if (!button || !img || !status || !progress) return
    const scan = liveScanStatus
    let value = liveRendererPreview
    if (value && value.scanId && retiredScanIds.has(value.scanId)) {
      value.preview = ''
      retireRendererPreview(value.generationId)
      liveRendererPreview = null
      clearPreviewNoticeTimer()
      value = null
    }
    if (value && !rendererPreviewVisible(value)) value = null
    // A newer scan takes over from a finished/retired image, not vice versa.
    if (value && scan && scan.id && rendererPreviewVisible(scan) && Number(scan.startedAt) > value.startedAt &&
        (value.terminal || (value.scanId && scan.id !== value.scanId))) value = null
    const ended = scan && ['done', 'error', 'cancelled'].includes(scan.stage)
    const contactLost = scan && scan.stage === 'connection_lost'
    if (value && value.scanId && scan && value.scanId === scan.id && ended && !value.scanEnded) {
      value.preview = ''
      value.terminal = true
      value.scanEnded = true
      value.dismissed = false
      value.stage = scan.stage === 'done' ? 'complete' : 'error'
      value.scanNote = scan.stage === 'cancelled' ? 'Cancelled' : scan.stage === 'error' ? 'Failed' : 'Done'
      retireRendererPreview(value.generationId)
      schedulePreviewDismissal(value)
    }
    let text = '', title = '', preview = '', pct = null, active = false, failed = false
    if (value) {
      active = !value.dismissed
      failed = value.stage === 'error'
      preview = !value.terminal ? value.preview : ''
      pct = !value.terminal ? value.percent : null
      const batch = value.imageIndex && value.imageTotal ? value.imageIndex + '/' + value.imageTotal : ''
      text = value.terminal ? (value.scanNote || (failed ? 'Failed' : 'Rendered')) :
        [batch, pct === null ? 'Rendering…' : pct + '%'].filter(Boolean).join(' · ')
      title = 'SwarmUI · ' + (batch ? 'Image ' + value.imageIndex + ' of ' + value.imageTotal + ' · ' : '') + text
    } else if (scan && !ended && rendererPreviewVisible(scan) && scan.renderer === 'SwarmUI') {
      active = true
      text = scan.stage === 'generating' ? 'Rendering…' : 'Preparing scene'
      title = 'Lumi Studio · ' + text
    }
    // Silence means unknown, not cancelled. A later frame may resume this job.
    if (contactLost && rendererPreviewVisible(scan) && (!value || (value.scanId === scan.id && value.receivedAt <= Number(scan.endedAt || 0)))) {
      active = scan.renderer === 'SwarmUI' || !!value
      failed = true; text = 'Check status'; title = 'Lumi Studio · Connection status unknown'; preview = ''; pct = null
    }
    if (document.hidden) {
      // Keep accepting the latest state, but do not paint hidden-tab progress.
      // Privacy/lifecycle clearing still happens immediately on chat switch,
      // cancellation, error, completion, or replacement by a new generation.
      if (!active || !preview) {
        if (img.hasAttribute('src')) img.removeAttribute('src')
        if (!img.hidden) img.hidden = true
      }
      return
    }
    const shown = button.hidden !== !active
    if (button.hidden !== !active) button.hidden = !active
    for (const [name, enabled] of [['ld-preview-active', active], ['ld-has-preview', active && !!preview], ['ld-preview-error', active && failed]]) {
      if (button.classList.contains(name) !== enabled) button.classList.toggle(name, enabled)
    }
    const busyText = String(active && !(value && value.terminal))
    if (button.getAttribute('aria-busy') !== busyText) button.setAttribute('aria-busy', busyText)
    const buttonTitle = active ? title : 'Lumi Studio v' + EXTENSION_VERSION
    if (button.title !== buttonTitle) button.title = buttonTitle
    const ariaLabel = buttonTitle + ' — open Studio'
    if (button.getAttribute('aria-label') !== ariaLabel) button.setAttribute('aria-label', ariaLabel)
    if (status.hidden !== !active) status.hidden = !active
    const statusText = active ? text : ''
    if (status.textContent !== statusText) status.textContent = statusText
    const imageHidden = !active || !preview
    if (img.hidden !== imageHidden) img.hidden = imageHidden
    if (active && preview) {
      if (img.getAttribute('src') !== preview) img.setAttribute('src', preview)
    } else if (img.hasAttribute('src')) img.removeAttribute('src')
    const progressHidden = !active || !!(value && value.terminal)
    if (progress.hidden !== progressHidden) progress.hidden = progressHidden
    if (pct === null) {
      if (progress.hasAttribute('value')) progress.removeAttribute('value')
    } else if (progress.getAttribute('value') !== String(pct)) progress.value = pct
    // The card only needs placing when it appears; frames never touch layout.
    if (shown && active) placeDockExtras()
  }

  function onPreviewViewportChange() {
    if (previewDisposed) return
    if (document.hidden) { previewViewportDirty = true; return }
    previewViewportDirty = false
    if (!launcher.style.left) return
    const rect = launcher.getBoundingClientRect()
    applyPos(rect.left, rect.top)
  }

  function onPreviewVisibilityChange() {
    if (previewDisposed || document.hidden) return
    renderLauncherPreview()
    paintRendererStatus()
    if (previewViewportDirty) onPreviewViewportChange()
  }

  document.addEventListener('visibilitychange', onPreviewVisibilityChange)
  window.addEventListener('resize', onPreviewViewportChange)

  function resetRendererPreviewForChat() {
    pendingRendererStatus = null
    if (liveRendererPreview && liveRendererPreview.chatId) {
      retireRendererPreview(liveRendererPreview.generationId)
      liveRendererPreview = null
      clearPreviewNoticeTimer()
    }
    renderLauncherPreview()
  }

  function setStatus(sel, msg, kind) {
    const el = $(sel)
    if (!el) return
    el.textContent = msg || ''
    el.classList.remove('ld-err', 'ld-good')
    if (kind) el.classList.add(kind === 'err' ? 'ld-err' : 'ld-good')
    if (sel === '.ld-wardrobe-status' && kind === 'err' && msg) {
      rememberWardrobeDiagnostic({ error: String(msg) })
    }
    if (el.classList.contains('ld-gen-status')) {
      const bar = el.closest('.ld-global-status')
      if (bar) bar.style.display = msg ? 'block' : 'none'
    }
  }

  function flattenHistoryImages() {
    const out = []
    for (const entry of history || []) {
      for (const image of entry.images || []) out.push({ image, entry })
    }
    return out
  }

  function findHistoryImage(imageUrl) {
    if (!imageUrl) return null
    return flattenHistoryImages().find(({ image }) => image.url === imageUrl) || null
  }

  function normalizeAltText(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  }

  // Alt text is descriptive, not an ID. Old presets produced identical quality
  // prefixes. Only a unique, source-scoped match is safe when URLs are rewritten.
  function uniqueHistoryImageMatch(matches, scope = {}) {
    const scoped = matches.filter(({ entry }) => {
      const origin = entry.origin || {}
      return (!scope.chatId || String(origin.chatId || '') === String(scope.chatId)) &&
        (!scope.messageId || String(origin.messageId || '') === String(scope.messageId))
    })
    const urls = new Set(scoped.map(({ image }) => image && image.url).filter(Boolean))
    return urls.size === 1 ? scoped.find(({ image }) => image && image.url) : null
  }

  function findHistoryImageByAlt(altText, scope = {}) {
    const alt = normalizeAltText(altText)
    if (alt.length < 20) return null
    const matches = flattenHistoryImages().filter(({ entry }) => {
      const recorded = normalizeAltText(entry.origin && entry.origin.alt)
      if (recorded) return recorded.startsWith(alt)
      return normalizeAltText(entry.prompt).includes(alt)
    })
    return uniqueHistoryImageMatch(matches, scope)
  }

  // --- the fixable index ------------------------------------------------------
  // Chat rows are virtualized by current Lumiverse. Do not poll the document for
  // images: rows are mounted/unmounted while scrolling, and a document-wide scan
  // plus class mutation creates work exactly when the virtualizer is busiest.
  // The history index stays cached, but matching now happens only when an image is
  // actually clicked.
  let fixableSource = null
  let fixableByUrl = new Map()
  let fixableByAlt = new Map()
  let fixablePrompts = []

  // Detected by reference rather than hooked into all nine places history is
  // assigned — every one of them replaces the array, and a missed hook would be
  // a silently stale index.
  function ensureFixableIndex() {
    if (fixableSource === history) return
    fixableSource = history
    fixableByUrl = new Map()
    fixableByAlt = new Map()
    fixablePrompts = []
    for (const item of flattenHistoryImages()) {
      if (item.image && item.image.url && !fixableByUrl.has(item.image.url)) {
        fixableByUrl.set(item.image.url, item)
      }
      const recorded = normalizeAltText(item.entry && item.entry.origin && item.entry.origin.alt)
      if (recorded) {
        if (!fixableByAlt.has(recorded)) fixableByAlt.set(recorded, [])
        fixableByAlt.get(recorded).push(item)
      } else {
        const prompt = normalizeAltText(item.entry && item.entry.prompt)
        if (prompt) fixablePrompts.push({ prompt, item })
      }
    }
  }

  function findHistoryImageForChatImage(img) {
    ensureFixableIndex()
    const placementId = img.getAttribute('data-lumidraw-placement-id') || ''
    if (placementId) {
      const placement = imagePlacements.find(item => item && String(item.placementId || '') === placementId)
      if (placement && fixableByUrl.has(placement.url)) return fixableByUrl.get(placement.url)
    }
    const original = img.getAttribute('data-lumidraw-original-url') || (img.dataset && img.dataset.lumidrawOriginalUrl) || ''
    if (original && fixableByUrl.has(original)) return fixableByUrl.get(original)
    const src = img.getAttribute('src') || img.src || ''
    if (src && fixableByUrl.has(src)) return fixableByUrl.get(src)
    const alt = normalizeAltText(img.getAttribute('alt') || '')
    // The old length guard, kept: a short alt matches far too much.
    if (alt.length < 20) return null
    const messageNode = img.closest('[data-message-id], [data-lumidraw-message-id]')
    const scope = {
      chatId: img.getAttribute('data-lumidraw-chat-id') || activeChatIdFromCtx() || '',
      messageId: img.getAttribute('data-lumidraw-message-id') || (messageNode &&
        (messageNode.getAttribute('data-message-id') || messageNode.getAttribute('data-lumidraw-message-id'))) || '',
    }
    // Some older markup capped descriptions at 120 characters while History
    // retained 220. Consider every exact/prefix candidate together: an exact
    // match must not hide a second image with the same truncated description.
    const matches = []
    for (const [recorded, items] of fixableByAlt) if (recorded.startsWith(alt)) matches.push(...items)
    matches.push(...fixablePrompts.filter(entry => entry.prompt.includes(alt)).map(entry => entry.item))
    return uniqueHistoryImageMatch(matches, scope)
  }

  function currentOutputItem() {
    const selected = findHistoryImage(selectedOutputUrl)
    if (selected) return selected
    const first = flattenHistoryImages()[0] || null
    selectedOutputUrl = first ? first.image.url : null
    return first
  }

  function clampNumber(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value))
  }

  function clampLightboxPan() {
    if (lightboxScale <= 1 || !lightboxImageWrap || !lightboxImage) {
      lightboxPanX = 0
      lightboxPanY = 0
      return
    }
    const maxX = Math.max(0, ((lightboxImage.clientWidth || 0) * lightboxScale - lightboxImageWrap.clientWidth) / 2)
    const maxY = Math.max(0, ((lightboxImage.clientHeight || 0) * lightboxScale - lightboxImageWrap.clientHeight) / 2)
    lightboxPanX = clampNumber(lightboxPanX, -maxX, maxX)
    lightboxPanY = clampNumber(lightboxPanY, -maxY, maxY)
  }

  function applyLightboxTransform() {
    clampLightboxPan()
    lightboxImage.style.transform = `translate3d(${lightboxPanX}px, ${lightboxPanY}px, 0) scale(${lightboxScale})`
    if (lightboxZoomLevel) lightboxZoomLevel.textContent = `${Math.round(lightboxScale * 100)}%`
  }

  function resetLightboxZoom() {
    lightboxScale = 1
    lightboxPanX = 0
    lightboxPanY = 0
    lightboxPointers.clear()
    lightboxPanStart = null
    lightboxPinchStart = null
    applyLightboxTransform()
  }

  function setLightboxZoom(nextScale, focalClientX = null, focalClientY = null) {
    const previousScale = lightboxScale
    const clamped = clampNumber(Number(nextScale) || 1, 1, 6)
    if (clamped === previousScale) return
    if (focalClientX !== null && focalClientY !== null && previousScale > 0) {
      const rect = lightboxImageWrap.getBoundingClientRect()
      const focalX = focalClientX - (rect.left + rect.width / 2)
      const focalY = focalClientY - (rect.top + rect.height / 2)
      lightboxPanX = focalX - ((focalX - lightboxPanX) / previousScale) * clamped
      lightboxPanY = focalY - ((focalY - lightboxPanY) / previousScale) * clamped
    }
    lightboxScale = clamped
    if (lightboxScale === 1) {
      lightboxPanX = 0
      lightboxPanY = 0
    }
    applyLightboxTransform()
  }

  function toggleLightboxZoom(clientX, clientY) {
    if (lightboxScale > 1.05) resetLightboxZoom()
    else setLightboxZoom(2, clientX, clientY)
  }

  function renderLightbox() {
    const item = lightboxItems[lightboxIndex]
    if (!item) { closeLightbox(); return }
    const { image, entry } = item
    resetLightboxZoom()
    resetLightboxDelete()
    lightbox.classList.toggle('ld-lightbox-orphan', !!entry.orphan)
    lightboxImage.src = image.url
    lightboxImage.alt = (entry.prompt || 'Generated image').slice(0, 180)
    lightboxTitle.textContent = `Image ${lightboxIndex + 1} of ${lightboxItems.length}`
    const details = [entry.model, entry.seed !== undefined ? `seed ${entry.seed}` : '', entry.durationMs ? `${(entry.durationMs / 1000).toFixed(1)}s` : '', entry.prompt || ''].filter(Boolean)
    lightboxMeta.textContent = entry.orphan
      ? 'This picture is no longer in your history (it keeps the newest 80), so it can only be removed or deleted here.'
      : details.join(' · ')
    lightboxMeta.title = lightboxMeta.textContent
    const removeButton = $('.ld-lightbox-remove')
    if (removeButton) { removeButton.disabled = false; removeButton.textContent = 'Remove from chat' }
    $('.ld-lightbox-prev').disabled = lightboxItems.length < 2
    $('.ld-lightbox-next').disabled = lightboxItems.length < 2
    // Moving to another image abandons an open edit rather than silently
    // applying it to the wrong picture.
    closeRegenPanel()
  }

  function closeRegenPanel() {
    imageOutfitEpoch++
    selectedImageSceneDebug = null
    originalImageSceneDebug = null
    const box = $('.ld-lightbox-regen')
    if (box) box.style.display = 'none'
    setStatus('.ld-lightbox-regen-status', '')
  }

  function renderImageOutfitRows(rows) {
    imageOutfitRows = Array.isArray(rows) ? rows : []
    const box = $('.ld-lightbox-outfit-rows')
    box.innerHTML = ''
    if (!imageOutfitRows.length) {
      box.textContent = 'No character outfit snapshot was recorded. Re-run parser to identify the characters and load their outfits.'
      return
    }
    for (const row of imageOutfitRows) {
      const existing = imageOutfitDrafts[row.ref]
      const draft = existing && existing.enabled ? existing : { tags: row.tags || '', enabled: !!row.corrected }
      imageOutfitDrafts[row.ref] = draft
      const label = document.createElement('label')
      label.style.cssText = 'display:block;margin-top:8px'
      const check = document.createElement('input')
      check.type = 'checkbox'
      check.checked = draft.enabled
      check.setAttribute('aria-label', `Apply outfit correction for ${row.name} to this image`)
      const name = document.createElement('span')
      name.textContent = ' ' + row.name + ' — correct this image'
      const input = document.createElement('textarea')
      input.value = draft.tags
      input.rows = 2
      input.style.cssText = 'display:block;width:100%;min-height:58px;resize:vertical;margin-top:4px'
      input.placeholder = row.recorded ? 'Complete outfit, separated by commas' : 'No saved outfit for this image; enter a correction'
      input.setAttribute('aria-label', `${row.name}'s outfit for this image`)
      input.addEventListener('input', () => { draft.tags = input.value; draft.enabled = true; check.checked = true })
      check.addEventListener('change', () => { draft.enabled = check.checked })
      label.appendChild(check)
      label.appendChild(name)
      box.appendChild(label)
      box.appendChild(input)
    }
    decorateTextareas()
  }

  function imageOutfitPayload() {
    if (imageOutfitsLoading) throw new Error('The image’s recorded outfits are still loading. Please try again in a moment.')
    return Object.fromEntries(imageOutfitRows.map((row) => {
      const draft = imageOutfitDrafts[row.ref] || {}
      if (draft.enabled && !String(draft.tags || '').trim()) throw new Error(`Enter ${row.name}'s outfit or uncheck the correction.`)
      return [row.ref, draft.enabled ? String(draft.tags).trim() : null]
    }))
  }

  async function loadImageOutfits(imageUrl) {
    const epoch = ++imageOutfitEpoch
    imageOutfitsLoading = true
    $('.ld-lightbox-outfit-rows').textContent = 'Loading this image’s recorded outfits…'
    try {
      const result = await call('image_wardrobe', { imageUrl }, 30000)
      if (epoch !== imageOutfitEpoch) return
      originalImageSceneDebug = result.sceneDebug || null
      selectedImageSceneDebug = originalImageSceneDebug
      originalImageOutfitRows = result.rows || []
      renderImageOutfitRows(originalImageOutfitRows)
      $('.ld-lightbox-outfit-story').disabled = !result.canUpdateStory
    } catch (error) {
      if (epoch === imageOutfitEpoch) $('.ld-lightbox-outfit-rows').textContent = error.message
    } finally { if (epoch === imageOutfitEpoch) imageOutfitsLoading = false }
  }

  function openRegenPanel() {
    const item = lightboxItems[lightboxIndex]
    if (!item || item.entry.orphan) return
    const { entry } = item
    const box = $('.ld-lightbox-regen')
    if (!box) return
    $('.ld-lightbox-regen-prompt').value = entry.prompt || ''
    reparseOriginalPrompt = ''
    imageOutfitDrafts = {}
    imageOutfitRows = []
    originalImageOutfitRows = []
    originalImageSceneDebug = entry.scene ? { scene: entry.scene, trace: entry.trace || [], troubleshooting: entry.troubleshooting || null } : null
    selectedImageSceneDebug = originalImageSceneDebug
    $('.ld-lightbox-outfit-story').checked = false
    $('.ld-lightbox-outfit-story').disabled = true
    loadImageOutfits(item.image.url)
    if ($('.ld-lightbox-reparse-info')) {
      $('.ld-lightbox-reparse-info').textContent = ''
      $('.ld-lightbox-reparse-info').style.color = ''
    }
    if ($('.ld-lightbox-reparse-picker')) {
      $('.ld-lightbox-reparse-picker').style.display = 'none'
      $('.ld-lightbox-reparse-picker').innerHTML = ''
    }
    $('.ld-lightbox-regen-negative').value = entry.negativePrompt || ''
    const seedKnown = entry.seed !== undefined && entry.seed !== 'random'
    const seedBox = $('.ld-lightbox-regen-seed')
    // 1.33.0: starts unticked. A new seed is what most remakes want.
    seedBox.checked = false
    seedBox.disabled = !seedKnown
    $('.ld-lightbox-regen-seedval').textContent = seedKnown ? `(${entry.seed})` : '(the original seed was random and was not recorded)'
    box.style.display = 'block'
    setStatus('.ld-lightbox-regen-status', 'Edit the prompt, then press “Regenerate & replace now”. That one button does everything: it generates the new image AND swaps it into the story message in place. There is no separate accept step.')
    // Say which of the message's moments this image was. Opened later, one
    // image out of three is otherwise unidentifiable.
    const info = $('.ld-lightbox-reparse-info')
    const origin = entry.origin || {}
    const rebuild = $('.ld-lightbox-rebuild')
    if (rebuild) {
      rebuild.style.display = origin.sceneCount > 1 ? '' : 'none'
      rebuild.textContent = `Replace all ${origin.sceneCount} images in this message`
    }
    if (info && origin.sceneCount > 1 && origin.sceneIndex) {
      info.textContent = `moment ${origin.sceneIndex} of ${origin.sceneCount}`
      info.title = origin.sceneStatement || ''
    }

    // The panel scrolls, and scrolling the prompt box into view pushed
    // everything above it — including "Re-run parser" — off the top, where on a
    // phone it is invisible until you think to scroll up. Open at the top and
    // let the panel show its own controls first.
    box.scrollTop = 0
    const prompt = $('.ld-lightbox-regen-prompt')
    // Focusing pops the on-screen keyboard, which on a narrow screen covers
    // most of the panel before the user has read any of it.
    const narrow = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(max-width: 840px)').matches
      : false
    if (!narrow) {
      try { prompt.focus({ preventScroll: true }) } catch { prompt.focus() }
    }
  }

  function openLightbox(imageUrl) {
    lightboxItems = flattenHistoryImages()
    const found = lightboxItems.findIndex(({ image }) => image.url === imageUrl)
    if (found < 0 && imageUrl) return false
    lightboxIndex = found >= 0 ? found : 0
    if (!lightboxItems.length) return false
    renderLightbox()
    setLightboxPictureOnly(lightboxPictureOnlyWanted())
    lightbox.classList.add('ld-open')
    lightbox.setAttribute('aria-hidden', 'false')
    document.body.classList.add('ld-fullscreen-lock')
    return true
  }

  // 1.32.0: the viewer opens on the picture alone, filling the screen. It used
  // to open inside the tools, which made the picture smaller than it was in
  // the chat. "Details" brings the tools back, and the choice is remembered.
  const LIGHTBOX_MODE_KEY = 'lumidraw.viewerMode.v1'
  function lightboxPictureOnlyWanted() {
    try { return localStorage.getItem(LIGHTBOX_MODE_KEY) !== 'details' } catch { return true }
  }
  function setLightboxPictureOnly(on, remember = false) {
    lightbox.classList.toggle('ld-lightbox-full', !!on)
    if (remember) { try { localStorage.setItem(LIGHTBOX_MODE_KEY, on ? 'picture' : 'details') } catch { /* best effort */ } }
  }

  // A Lumi Studio picture in the chat that has dropped out of history. The
  // viewer opens with only Remove and Delete, so it can still be cleaned up.
  function openLightboxForChatOnly(imageUrl) {
    if (!imageUrl) return false
    lightboxItems = [{ image: { url: imageUrl, id: '' }, entry: { orphan: true, prompt: '' } }]
    lightboxIndex = 0
    renderLightbox()
    setLightboxPictureOnly(false)
    lightbox.classList.add('ld-open')
    lightbox.setAttribute('aria-hidden', 'false')
    document.body.classList.add('ld-fullscreen-lock')
    return true
  }

  let lightboxDeleteTimer = 0
  function resetLightboxDelete() {
    clearTimeout(lightboxDeleteTimer)
    const button = $('.ld-lightbox-delete')
    if (!button) return
    button.classList.remove('ld-armed')
    button.disabled = false
    button.textContent = 'Delete'
  }

  function closeLightbox() {
    lightbox.classList.remove('ld-lightbox-orphan')
    clickedChatImageUrl = ''
    clickedChatPlacementId = ''
    lightbox.classList.remove('ld-open')
    lightbox.setAttribute('aria-hidden', 'true')
    lightboxImage.removeAttribute('src')
    resetLightboxZoom()
    closeRegenPanel()
    if (!panel.classList.contains('ld-fullscreen')) document.body.classList.remove('ld-fullscreen-lock')
  }

  function moveLightbox(delta) {
    if (!lightboxItems.length) return
    clickedChatImageUrl = ''   // the handle belonged to the previous image
    clickedChatPlacementId = ''
    lightboxIndex = (lightboxIndex + delta + lightboxItems.length) % lightboxItems.length
    renderLightbox()
  }

  const MAIN_VIEW_KEY = 'lumidraw_main_view_v2'
  const MOBILE_TAB_KEY = 'lumidraw_mobile_studio_tab_v2'

  function setMainView(name, persist = true) {
    const allowed = new Set(['studio', 'story', 'presets', 'caption', 'settings'])
    const next = allowed.has(name) ? name : 'studio'
    let activeTab = null
    for (const tab of dom.queryAll('.ld-main-tab')) {
      const active = tab.getAttribute('data-tab') === next
      tab.classList.toggle('ld-active', active)
      tab.setAttribute('aria-current', active ? 'page' : 'false')
      if (active) activeTab = tab
    }
    for (const view of dom.queryAll('.ld-view')) {
      view.classList.toggle('ld-active', view.getAttribute('data-view') === next)
    }
    revealHorizontalItem(activeTab)
    if (persist) {
      try { localStorage.setItem(MAIN_VIEW_KEY, next) } catch { /* best effort */ }
    }
    // A character saved elsewhere (or in another window) shows up in the cast list.
    if (next === 'story' && typeof refreshCastAddList === 'function') refreshCastAddList()
    if (next === 'caption' && typeof openCaptionView === 'function') openCaptionView()
    flushHistoryViews()
  }

  function setMobileTab(name, persist = true) {
    const allowed = new Set(['create', 'tune', 'library', 'stack', 'history'])
    const next = allowed.has(name) ? name : 'create'
    for (const tab of dom.queryAll('.ld-mobile-tab')) {
      tab.classList.toggle('ld-active', tab.getAttribute('data-mobile-tab') === next)
    }
    for (const pane of dom.queryAll('[data-mobile-panel]')) {
      pane.classList.toggle('ld-mobile-active', pane.getAttribute('data-mobile-panel') === next)
    }
    if (persist) {
      try { localStorage.setItem(MOBILE_TAB_KEY, next) } catch { /* best effort */ }
    }
    flushHistoryViews()
  }

  let lastSyncedStoryPresetName = null
  // A preset's own quality tags / negative / BREAK, or the shared Story ones.
  function presetPromptValues(p) {
    const own = key => p && p[key] !== undefined && p[key] !== null
    return {
      quality: own('storyQualityTags') ? p.storyQualityTags : (settings.storyQualityTags || ''),
      negative: own('storyNegativePrompt') ? p.storyNegativePrompt : (settings.storyNegativePrompt || ''),
      brk: own('storyUseBreakSeparators') ? p.storyUseBreakSeparators === true : settings.storyUseBreakSeparators === true,
    }
  }

  function syncStoryPromptCard(force = false) {
    const p = typeof activePresetObj === 'function' ? activePresetObj() : null
    // Anima fields follow the preset in use, like the MOSS ones below.
    if (p && (force || lastSyncedStoryPresetName !== p.name)) {
      const values = presetPromptValues(p)
      const q = $('.ld-story-quality'), n = $('.ld-story-negative'), b = $('.ld-story-break')
      if (q && document.activeElement !== q) q.value = values.quality
      if (n && document.activeElement !== n) n.value = values.negative
      if (b) b.checked = values.brk
    }
    const isMoss = !!(p && p.promptStyle === 'moss')
    const mossBox = $('.ld-story-moss-box')
    const animaBox = $('.ld-story-anima-box')
    const subtitle = $('.ld-story-prompt-subtitle')
    const intervalField = $('.ld-story-auto-interval-field')
    if (intervalField && $('.ld-mode')) {
      intervalField.style.display = storyAutoScanFromBehavior($('.ld-mode').value) ? '' : 'none'
    }
    if (mossBox) mossBox.style.display = isMoss ? '' : 'none'
    if (animaBox) animaBox.style.display = isMoss ? 'none' : ''
    const nai = p && usesNovelai(p.config)
    const artists = $('.ld-story-anima-artists')
    if (artists) artists.hidden = !!nai
    if (subtitle && nai && !isMoss) {
      const id = p.config.model || NOVELAI_MODEL
      const model = novelaiCatalog.models.find(item => item.file === id)
      const raw = p.config.guidance_scale
      const cfg = raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : NOVELAI_START.guidance_scale
      subtitle.textContent = `NovelAI · ${model ? model.name : id} · “${p.name}” · CFG ${cfg}` +
        (cfg > 6 ? ' · For a comparison, try CFG 5 in Presets.' : '')
    } else if (subtitle) {
      subtitle.textContent = isMoss
        ? `MOSS preset “${p.name}” — what you see in the boxes below is sent word-for-word.`
        : p
          ? `Anima tag preset “${p.name}” — added to every story picture.`
          : 'Added to every story picture.'
    }
    if (isMoss) {
      const defaultStyle = 'A dark, atmospheric high-detail anime illustration with soft blended shading, rich dramatic lighting, and detailed textures.'
      const defaultNeg = 'worst quality, bad anatomy, watermark, jpeg artifact, extra fingers, fused fingers'
      const styleEl = $('.ld-story-moss-style')
      const negEl = $('.ld-story-moss-negative')
      const presetChanged = lastSyncedStoryPresetName !== p.name
      if (styleEl && (force || presetChanged || document.activeElement !== styleEl)) {
        // A preset that never had a MOSS style gets the default; one saved empty stays empty.
        styleEl.value = p.mossStyle === undefined || p.mossStyle === null ? defaultStyle : String(p.mossStyle)
        styleEl.dispatchEvent(new Event('ld-sync'))
      }
      if (negEl && (force || presetChanged || document.activeElement !== negEl)) {
        // The old 19-term default shows as the new short one (and is sent that way).
        const ownNeg = p.mossNegative && p.mossNegative.trim()
        negEl.value = ownNeg && !MOSS_OLD_NEGATIVES.has(ownNeg) ? ownNeg : defaultNeg
      }
      if (presetChanged) setStatus('.ld-story-moss-status', '')
      lastSyncedStoryPresetName = p.name
    } else {
      lastSyncedStoryPresetName = p ? p.name : null
    }
  }

  function renderHeaderState() {
    const presetEl = $('.ld-header-preset')
    const workspaceEl = $('.ld-header-workspace')
    const bridgeEl = $('.ld-header-bridge')
    const bridgeDot = $('.ld-header-bridge-dot')
    const storyPreset = $('.ld-story-preset-name')
    const presetName = activePreset || 'None'
    const whence = !activePreset ? '' : presetSource === 'chat' ? ' (this chat)' : presetSource === 'default' ? ' (default)' : ''
    if (presetEl) presetEl.textContent = presetName + whence
    if (storyPreset) storyPreset.textContent = presetName + whence
    syncStoryPromptCard()

    if (workspaceEl) {
      if (!draftConfig) workspaceEl.textContent = 'Not loaded'
      else {
        const model = String(draftConfig.model || '').replace(/\.ckpt$/i, '')
        workspaceEl.textContent = `${rendererName(draftConfig)} · ${draftDirty ? 'Modified' : 'Ready'}${model ? ' · ' + model : ''}`
      }
    }

    const bridge = catalog.bridge || {}
    if ($('.ld-header-service')) $('.ld-header-service').textContent = usesSwarm(draftConfig) ? 'SwarmUI' : 'Bridge'
    if (usesSwarm(draftConfig)) {
      if (bridgeEl) bridgeEl.textContent = swarmCatalogData.version ? `${swarmCatalogData.version} · ${swarmCatalogData.models.length} models` : 'Not connected'
      if (bridgeDot) { bridgeDot.classList.toggle('ld-online', !!swarmCatalogData.version); bridgeDot.classList.toggle('ld-offline', !swarmCatalogData.version) }
      return
    }
    if (bridgeEl) {
      bridgeEl.textContent = bridge.connected
        ? `${bridge.version || 'Connected'} · ${catalog.models.length} models · ${catalog.loras.length} LoRAs`
        : 'Offline · remembered catalog'
    }
    if (bridgeDot) {
      bridgeDot.classList.toggle('ld-online', !!bridge.connected)
      bridgeDot.classList.toggle('ld-offline', !bridge.connected)
    }
  }

  const DRAFT_KEY = 'lumidraw_generate_draft_v1'

  function cloneJson(value) {
    return value ? JSON.parse(JSON.stringify(value)) : value
  }

  function activeSourceForDraft() {
    const preset = activePresetObj()
    if (preset) {
      return {
        config: preset.config || {},
        negativePrompt: $('.ld-negative') ? $('.ld-negative').value : '',
        label: `generation preset “${preset.name}”`,
      }
    }
    if (syncedConfig) {
      return {
        config: syncedConfig,
        negativePrompt: $('.ld-negative') ? $('.ld-negative').value : '',
        label: 'synced Draw Things state',
      }
    }
    return null
  }

  function saveDraftLocal() {
    try {
      if (!draftConfig) return
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        config: draftConfig,
        negativePrompt: $('.ld-negative') ? $('.ld-negative').value : '',
        // Stamped so a restored draft can say which preset it came from. Without
        // this the workspace silently shows one preset's negative prompt while
        // another is active, which is indistinguishable from a bug.
        presetName: activePreset || '',
      }))
    } catch { /* best effort */ }
  }

  function loadDraftLocal() {
    try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') }
    catch { return null }
  }

  function populateSelect(select, values, currentValue = '', placeholder = '') {
    if (!select) return
    const current = String(currentValue || '')
    select.innerHTML = ''
    if (placeholder) {
      const blank = document.createElement('option')
      blank.value = ''
      blank.textContent = placeholder
      select.appendChild(blank)
    }
    const seen = new Set()
    for (const raw of values || []) {
      const value = String(raw || '').trim()
      if (!value || seen.has(value.toLowerCase())) continue
      seen.add(value.toLowerCase())
      const option = document.createElement('option')
      option.value = value
      option.textContent = value
      select.appendChild(option)
    }
    if (current && !seen.has(current.toLowerCase())) {
      const option = document.createElement('option')
      option.value = current
      option.textContent = current + ' (saved)'
      select.insertBefore(option, placeholder ? select.children[1] || null : select.firstChild)
    }
    select.value = current
  }

  function renderCatalogStatus() {
    const bridge = catalog.bridge || {}
    let message
    let kind
    if (bridge.connected) {
      const version = bridge.version ? ` ${bridge.version}` : ''
      message = `Bridge${version} connected · ${catalog.models.length} image models · ${catalog.loras.length} LoRAs · ${catalog.samplers.length} samplers`
      kind = 'good'
    } else {
      message = `Bridge offline — using remembered catalog${bridge.error ? ': ' + bridge.error : ''}`
      kind = 'err'
    }
    setStatus('.ld-catalog-status', message, kind)
    setStatus('.ld-bridge-status', message, kind)
    renderHeaderState()
    renderLoraLibrary()
    refreshDtSettingsOptions()
  }

  // A free-text field needs no option injected; a value simply IS the value.
  function ensureDraftModelOption(value) {
    const field = $('.ld-draft-model')
    if (field && value && !field.value) field.value = value
  }

  function populateDatalist(id, values) {
    const list = document.getElementById(id)
    if (!list) return
    list.innerHTML = ''
    const seen = new Set()
    for (const raw of values || []) {
      const value = String(raw || '').trim()
      if (!value || seen.has(value.toLowerCase())) continue
      seen.add(value.toLowerCase())
      const option = document.createElement('option')
      option.value = value
      list.appendChild(option)
    }
  }

  function draftLoraRow(file, weight) {
    const row = document.createElement('div')
    row.className = 'ld-row'
    const fileInput = document.createElement('select')
    fileInput.className = 'ld-lora-file'
    populateSelect(fileInput, rendererCatalog(draftConfig).loras, file || '', '— choose LoRA —')
    const weightInput = document.createElement('input')
    weightInput.type = 'number'
    weightInput.step = '0.05'
    weightInput.style.flex = '0 0 70px'
    weightInput.value = weight !== undefined ? weight : 1
    weightInput.className = 'ld-lora-weight'
    const remove = document.createElement('button')
    remove.className = 'ld-x'
    remove.textContent = '✕'
    remove.style.flex = '0 0 auto'
    remove.addEventListener('click', () => { row.remove(); onDraftControlChange() })
    fileInput.addEventListener('input', onDraftControlChange)
    weightInput.addEventListener('input', onDraftControlChange)
    row.appendChild(fileInput)
    row.appendChild(weightInput)
    row.appendChild(remove)
    return row
  }

  function addLoraToDraft(file) {
    const value = String(file || '').trim()
    if (!value) return
    const box = $('.ld-draft-loras')
    if (!box) return
    const selects = [...box.querySelectorAll('.ld-lora-file')]
    const existing = selects.find((select) => select.value === value)
    if (existing) {
      existing.focus()
      setMobileTab('stack')
      setStatus('.ld-draft-status', `“${value}” is already in the active stack.`)
      return
    }
    const blank = selects.find((select) => !select.value)
    if (blank) {
      blank.value = value
      blank.dispatchEvent(new Event('input', { bubbles: true }))
    } else {
      box.appendChild(draftLoraRow(value, 1))
    }
    onDraftControlChange()
    setMobileTab('stack')
    setStatus('.ld-draft-status', `Added “${value}” to the temporary Studio stack.`, 'good')
  }

  function refreshDtSettingsOptions() {
    // Catalog arrives after first paint, so any select fed by it is rebuilt
    // once the model/LoRA lists are known.
    if ($('.ld-dt-settings')) renderDtSettings()
  }

  function renderLoraLibrary() {
    const grid = $('.ld-lora-grid')
    const count = $('.ld-lora-count')
    if (!grid) return
    const query = String(($('.ld-lora-search') && $('.ld-lora-search').value) || '').trim().toLowerCase()
    const items = (rendererCatalog(draftConfig).loras || []).filter((file) => !query || String(file).toLowerCase().includes(query))
    if (count) count.textContent = `${items.length}${query ? ' matching' : ' installed'}`
    grid.innerHTML = ''
    if (!items.length) {
      const empty = document.createElement('div')
      empty.className = 'ld-lora-empty'
      empty.textContent = query ? 'No installed LoRAs match that search.' : 'No LoRAs are available from the Bridge catalog.'
      grid.appendChild(empty)
      return
    }
    for (const file of items) {
      const card = document.createElement('div')
      card.className = 'ld-lora-card'
      const main = document.createElement('div')
      main.className = 'ld-lora-card-main'
      const name = document.createElement('div')
      name.className = 'ld-lora-card-name'
      name.textContent = String(file).split('/').pop().replace(/_lora_f16\.ckpt$/i, '').replace(/\.ckpt$/i, '').replace(/_/g, ' ')
      name.title = file
      const path = document.createElement('div')
      path.className = 'ld-lora-card-path'
      path.textContent = file
      main.appendChild(name)
      main.appendChild(path)
      const add = document.createElement('button')
      add.className = 'ld-btn ld-compact'
      add.textContent = 'Add'
      add.title = `Add ${file} to the active Studio stack`
      add.addEventListener('click', () => addLoraToDraft(file))
      card.appendChild(main)
      card.appendChild(add)
      grid.appendChild(card)
    }
  }

  // --- full Draw Things settings editor --------------------------------------
  //
  // Controls are generated from the synced config rather than a hard-coded
  // list, so the key names are always Draw Things' own and a DT update adds
  // its new settings here automatically. The table below only supplies nicer
  // labels, grouping, and dropdown sources for the settings worth curating.

  const DT_CORE_KEYS = new Set(['model', 'sampler', 'steps', 'guidance_scale', 'width', 'height', 'loras'])

  const DT_FIELD_META = {
    shift: { group: 'Sampling', label: 'Shift', step: 0.1 },
    clip_skip: { group: 'Sampling', label: 'CLIP skip', step: 1, min: 1 },
    strength: { group: 'Sampling', label: 'Denoising strength', step: 0.05, min: 0, max: 1 },
    seed_mode: { group: 'Sampling', label: 'Seed mode', options: ['Legacy', 'TorchCPU Compatible', 'Scale Alike', 'NVIDIA GPU Compatible'] },
    resolution_dependent_shift: { group: 'Sampling', label: 'Resolution-dependent shift' },
    sampler_timesteps: { group: 'Sampling', label: 'Sampler timesteps' },
    stochastic_sampling_gamma: { group: 'Sampling', label: 'Stochastic sampling gamma', step: 0.05 },

    refiner_model: { group: 'Refiner', label: 'Refiner model', source: 'models', allowEmpty: true },
    refiner_start: { group: 'Refiner', label: 'Refiner start', step: 0.05, min: 0, max: 1 },

    hires_fix: { group: 'High-res fix', label: 'High-res fix' },
    hires_fix_width: { group: 'High-res fix', label: 'First-pass width', step: 64, min: 128 },
    hires_fix_height: { group: 'High-res fix', label: 'First-pass height', step: 64, min: 128 },
    hires_fix_strength: { group: 'High-res fix', label: 'High-res strength', step: 0.05, min: 0, max: 1 },

    upscaler: { group: 'Upscaling', label: 'Upscaler', source: 'models', allowEmpty: true },
    upscaler_scale: { group: 'Upscaling', label: 'Upscaler scale', step: 1, min: 0 },

    tiled_decoding: { group: 'Tiling', label: 'Tiled decoding' },
    tiled_diffusion: { group: 'Tiling', label: 'Tiled diffusion' },

    image_guidance: { group: 'Guidance', label: 'Image guidance', step: 0.1 },
    guidance_embed: { group: 'Guidance', label: 'Guidance embed', step: 0.1 },
    speed_up_with_guidance_embed: { group: 'Guidance', label: 'Speed up with guidance embed' },
    negative_guidance_scale: { group: 'Guidance', label: 'Negative guidance scale', step: 0.5 },
    clip_weight: { group: 'Guidance', label: 'CLIP weight', step: 0.05 },

    mask_blur: { group: 'Masking', label: 'Mask blur', step: 0.5, min: 0 },
    mask_blur_outset: { group: 'Masking', label: 'Mask blur outset', step: 1 },
    preserve_original_after_inpaint: { group: 'Masking', label: 'Preserve original after inpaint' },
  }

  const DT_GROUP_ORDER = ['Sampling', 'Refiner', 'High-res fix', 'Upscaling', 'Guidance', 'Tiling', 'Masking', 'Other Draw Things settings']

  function dtFieldMeta(key) {
    const meta = DT_FIELD_META[key] || {}
    return {
      group: meta.group || 'Other Draw Things settings',
      label: meta.label || key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
      // Any *_model key is a checkpoint reference; offer the catalog.
      source: meta.source || (/(^|_)model$/.test(key) ? 'models' : ''),
      ...meta,
    }
  }

  function dtControlKind(key, value) {
    const meta = dtFieldMeta(key)
    if (meta.options) return 'select'
    if (meta.source) return 'select'
    if (typeof value === 'boolean') return 'bool'
    if (typeof value === 'number') return 'number'
    if (value && typeof value === 'object') return 'json'
    return 'text'
  }

  function dtSelectValues(meta) {
    if (meta.options) return meta.options
    if (meta.source === 'models') return catalog.models || []
    if (meta.source === 'samplers') return catalog.samplers || []
    if (meta.source === 'loras') return (catalog.loras || []).map((l) => l.file || l.name || l)
    return []
  }

  function buildDtField(key, value) {
    const meta = dtFieldMeta(key)
    const kind = dtControlKind(key, value)
    const wrap = document.createElement('div')
    wrap.className = 'ld-dt-field'

    if (kind === 'bool') {
      const label = document.createElement('label')
      label.style.cssText = 'display:flex;align-items:center;gap:7px;font-size:12px'
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.style.width = 'auto'
      input.checked = !!value
      input.setAttribute('data-dt-key', key)
      input.setAttribute('data-dt-kind', 'bool')
      input.addEventListener('change', onDraftControlChange)
      label.appendChild(input)
      label.appendChild(document.createTextNode(' ' + meta.label))
      wrap.appendChild(label)
      return wrap
    }

    const caption = document.createElement('span')
    caption.className = 'ld-label'
    caption.textContent = meta.label
    caption.title = key
    wrap.appendChild(caption)

    let input
    if (kind === 'select') {
      input = document.createElement('select')
      const values = dtSelectValues(meta)
      const current = value === undefined || value === null ? '' : String(value)
      const all = [...values]
      if (current && !all.some((v) => String(v) === current)) all.unshift(current)
      input.innerHTML = (meta.allowEmpty !== false ? '<option value="">— none —</option>' : '') +
        all.map((v) => {
          const option = document.createElement('option')
          option.value = String(v)
          option.textContent = String(v)
          return option.outerHTML
        }).join('')
      input.value = current
    } else if (kind === 'json') {
      input = document.createElement('textarea')
      input.style.minHeight = '52px'
      input.value = JSON.stringify(value, null, 0)
    } else if (kind === 'number') {
      input = document.createElement('input')
      input.type = 'number'
      if (meta.step !== undefined) input.step = String(meta.step)
      if (meta.min !== undefined) input.min = String(meta.min)
      if (meta.max !== undefined) input.max = String(meta.max)
      input.value = value === undefined || value === null ? '' : String(value)
    } else {
      input = document.createElement('input')
      input.type = 'text'
      input.value = value === undefined || value === null ? '' : String(value)
    }
    input.setAttribute('data-dt-key', key)
    input.setAttribute('data-dt-kind', kind)
    // Keep the workspace snapshot current while a number/text field is being
    // edited. Mobile browsers can defer "change" until well after a nearby
    // button tap; listening to input prevents Update preset from racing a
    // visibly edited high-res width or height.
    if (kind !== 'select') input.addEventListener('input', onDraftControlChange)
    input.addEventListener('change', onDraftControlChange)
    wrap.appendChild(input)
    return wrap
  }

  function renderDtSettings() {
    const box = $('.ld-dt-settings')
    if (!box) return
    box.innerHTML = ''
    const config = draftConfig || {}
    if (usesSwarm(config)) return
    const keys = Object.keys(config)
      .filter((key) => !DT_CORE_KEYS.has(key) && key !== 'renderBackend' && key !== 'swarmParams')
      .sort((a, b) => a.localeCompare(b))
    if (!keys.length) {
      box.innerHTML = '<div class="ld-status">Press <strong>Sync ⟳</strong> to read every setting Draw Things currently has. They all become editable here.</div>'
      return
    }
    const grouped = new Map()
    for (const key of keys) {
      const group = dtFieldMeta(key).group
      if (!grouped.has(group)) grouped.set(group, [])
      grouped.get(group).push(key)
    }
    const order = [...DT_GROUP_ORDER.filter((g) => grouped.has(g)), ...[...grouped.keys()].filter((g) => !DT_GROUP_ORDER.includes(g))]
    for (const group of order) {
      const details = document.createElement('details')
      details.className = 'ld-profile-block'
      details.open = group !== 'Other Draw Things settings'
      const summary = document.createElement('summary')
      summary.textContent = `${group} (${grouped.get(group).length})`
      details.appendChild(summary)
      const body = document.createElement('div')
      body.className = 'ld-profile-fields'
      for (const key of grouped.get(group)) body.appendChild(buildDtField(key, config[key]))
      details.appendChild(body)
      box.appendChild(details)
    }
  }

  function readDtSettingsFromControls(config) {
    for (const el of dom.queryAll('.ld-dt-settings [data-dt-key]')) {
      const key = el.getAttribute('data-dt-key')
      const kind = el.getAttribute('data-dt-kind')
      if (!key) continue
      if (kind === 'bool') { config[key] = el.checked; continue }
      const raw = el.value
      if (raw === '') { delete config[key]; continue }
      if (kind === 'number') {
        const num = Number(raw)
        if (Number.isFinite(num)) config[key] = num
        else delete config[key]
        continue
      }
      if (kind === 'json') {
        try { config[key] = JSON.parse(raw) }
        catch { /* keep the previous value rather than writing malformed JSON */ }
        continue
      }
      config[key] = raw
    }
    return config
  }

  function readDraftConfigFromControls() {
    const config = cloneJson(draftConfig) || {}
    const model = $('.ld-draft-model').value || ''
    const sampler = $('.ld-draft-sampler').value.trim()
    const steps = $('.ld-draft-steps').value
    const cfg = $('.ld-draft-cfg').value
    const width = $('.ld-draft-w').value
    const height = $('.ld-draft-h').value
    if (model) config.model = model
    else delete config.model
    if (sampler) config.sampler = sampler
    else delete config.sampler
    if (steps !== '') config.steps = parseInt(steps, 10)
    else delete config.steps
    if (cfg !== '') config.guidance_scale = parseFloat(cfg)
    else delete config.guidance_scale
    if (width !== '') config.width = parseInt(width, 10)
    else delete config.width
    if (height !== '') config.height = parseInt(height, 10)
    else delete config.height
    config.loras = [...dom.queryAll('.ld-draft-loras .ld-row')].map((row) => ({
      file: row.querySelector('.ld-lora-file').value.trim(),
      weight: row.querySelector('.ld-lora-weight').value === '' ? 1 : Number(row.querySelector('.ld-lora-weight').value),
    })).filter((lora) => lora.file)
    if (usesSwarm(config)) config.swarmParams = readSwarmParams('draft')
    else if (usesNano(config)) { delete config.sampler; config.loras = [] }
    else if (usesDtCloud(config)) { /* LoRAs come from the cloud list; no Draw Things app settings */ }
    else if (usesNovelai(config)) { config.loras = [] }
    else readDtSettingsFromControls(config)
    return config
  }

  function renderDraftControls() {
    const config = draftConfig || {}
    const activeCatalog = rendererCatalog(config)
    const nano = usesNano(config)
    const cloud = usesDtCloud(config)
    const nai = usesNovelai(config)
    $('[data-act="sync"]').title = nano ? 'Refresh the NanoGPT model list' : usesSwarm(config) ? 'Refresh SwarmUI models and saved presets' : cloud ? 'Check the LS Cloud Helper' : nai ? 'Check the NovelAI token' : 'Capture the recipe currently shown in Draw Things'
    $('.ld-draft-backend').value = rendererValue(config)
    if (typeof setNaiLayout === 'function') setNaiLayout(nai)
    $('.ld-swarm-tools').style.display = usesSwarm(config) ? '' : 'none'
    $('.ld-swarm-settings').style.display = usesSwarm(config) ? '' : 'none'
    $('.ld-dt-settings').style.display = usesSwarm(config) || nano || cloud || nai ? 'none' : ''
    $('.ld-renderer-settings-title').textContent = nano ? 'NanoGPT' : usesSwarm(config) ? 'SwarmUI settings' : cloud ? 'Draw Things cloud' : nai ? 'NovelAI' : 'Draw Things settings'
    $('.ld-renderer-settings-help').textContent = nai
      ? 'Made online with your NovelAI token. Models: ' + novelaiCatalog.models.map(m => m.file + ' (' + m.name + ')').join(', ') + '. Put counts in the scene, then start a new line for each person, e.g. “Character (left): girl, adult woman, red coat”.'
      : nano
      ? 'Made online and paid from your NanoGPT balance. Steps and CFG are sent only when the model takes them; leave them empty for its defaults. For MOSS, write the prompt in plain English. Samplers and LoRAs do not apply.'
      : cloud ? 'Made on Draw Things’ cloud by the LS Cloud Helper on your Mac, from your Draw Things+ monthly pictures. MOSS uses shift ' + (config.shift ?? 5) + '; change shift in a saved preset. LoRAs come from your Draw Things cloud storage (ls-cloud-helper add-lora).'
      : usesSwarm(config) ? 'Only SwarmUI-native settings are sent. Draw Things settings and its cloud option do not apply.' : 'Settings captured from Draw Things on the last Sync. Save the workspace to a preset to use them in Story.'
    const samplerRow = $('.ld-draft-sampler') ? $('.ld-draft-sampler').closest('.ld-row') : null
    if (samplerRow) samplerRow.style.display = nano ? 'none' : ''
    populateDatalist('ld-model-catalog', activeCatalog.models.map(m => m.file))
    if (nano) fillDraftNanoModels()
    writeSwarmParams('draft', config)
    ensureDraftModelOption(config.model || '')
    $('.ld-draft-model').value = config.model || ''
    fillNanoPicker($('.ld-draft-nano-pick'), $('.ld-draft-model'), nano)
    populateSelect($('.ld-draft-sampler'), activeCatalog.samplers, config.sampler || '', '— choose sampler —')
    $('.ld-draft-steps').value = config.steps !== undefined ? config.steps : ''
    $('.ld-draft-cfg').value = config.guidance_scale !== undefined ? config.guidance_scale : ''
    $('.ld-draft-w').value = config.width || ''
    $('.ld-draft-h').value = config.height || ''
    const loraBox = $('.ld-draft-loras')
    loraBox.innerHTML = ''
    for (const lora of config.loras || []) {
      loraBox.appendChild(draftLoraRow(lora.file || lora.name || '', lora.weight))
    }
    if (!(config.loras || []).length) loraBox.appendChild(draftLoraRow('', 1))
    renderDtSettings()
    renderLoraLibrary()
  }

  function hydrateDraftFromSource(source, { force = false } = {}) {
    if (!source || !source.config) return false
    if (draftDirty && !force && draftConfig) return false
    draftConfig = cloneJson(source.config || {}) || {}
    draftSourceLabel = source.label || ''
    draftDirty = false
    renderDraftControls()
    $('.ld-negative').value = source.negativePrompt || ''
    renderChips()
    saveDraftLocal()
    setStatus('.ld-draft-status', draftSourceLabel
      ? `Workspace loaded from ${draftSourceLabel}.`
      : 'Workspace loaded.', 'good')
    return true
  }

  function onDraftControlChange() {
    try { draftConfig = readDraftConfigFromControls() }
    catch (error) { setStatus('.ld-draft-status', error.message, 'err'); return }
    draftDirty = true
    renderChips()
    saveDraftLocal()
    const source = draftSourceLabel ? ` Based on ${draftSourceLabel}.` : ''
    setStatus('.ld-draft-status', 'Workspace modified. Manual Generate uses these temporary settings.' + source)
  }

  function partialFeaturesToText(value) {
    if (Array.isArray(value)) {
      return value.map((item) => item && typeof item === 'object'
        ? `${item.name || ''} = ${(Array.isArray(item.tags) ? item.tags.join(', ') : item.tags || '')}`.trim()
        : String(item || '').trim()).filter((line) => line && line !== '=').join('\n')
    }
    return String(value || '')
  }

  function visualAliasesToText(value) {
    if (Array.isArray(value)) {
      return value.map((item) => item && typeof item === 'object'
        ? `${item.name || ''} = ${item.description || ''}`.trim()
        : String(item || '').trim()).filter((line) => line && line !== '=').join('\n')
    }
    return String(value || '')
  }

  function appearanceStatesToText(value) {
    if (!Array.isArray(value)) return String(value || '')
    return value.map((state) => {
      if (!state || typeof state !== 'object') return String(state || '').trim()
      const directives = []
      if (state.countTag) directives.push(`count=${state.countTag}`)
      if (state.outfitPolicy && state.outfitPolicy !== 'inherit') directives.push(`outfit=${state.outfitPolicy}`)
      if (state.subject) directives.push(`subject=${state.subject}`)
      const directiveText = directives.length ? ` [${directives.join('; ')}]` : ''
      const recognition = Array.isArray(state.recognition) ? state.recognition.join(', ') : String(state.recognition || '')
      const left = `${state.name || ''}${directiveText}${recognition ? ` | ${recognition}` : ''}`.trim()
      const appearance = Array.isArray(state.appearance) ? state.appearance.join(', ') : String(state.appearance || state.appearanceTags || '')
      return left && appearance ? `${left} => ${appearance}` : ''
    }).filter(Boolean).join('\n')
  }

  // Looks are the CLOTHING analogue of appearance states, and edit the same way:
  //   formal = black gown, heels | aliases: gala, the gown | no: jeans
  function looksToText(value) {
    if (!Array.isArray(value)) return String(value || '')
    return value.map((look) => {
      if (!look || typeof look !== 'object') return String(look || '').trim()
      const outfit = Array.isArray(look.outfit) ? look.outfit.join(', ') : String(look.outfit || '')
      if (!look.name || !outfit) return ''
      const parts = [`${look.name} = ${outfit}`]
      const aliases = Array.isArray(look.aliases) ? look.aliases.join(', ') : String(look.aliases || '')
      if (aliases) parts.push(`aliases: ${aliases}`)
      const negative = Array.isArray(look.negative) ? look.negative.join(', ') : String(look.negative || '')
      if (negative) parts.push(`no: ${negative}`)
      return parts.join(' | ')
    }).filter(Boolean).join('\n')
  }

  // Places use the same line form as Looks, for the same reason: it is typeable,
  // diffable, and pasteable between installs without a bespoke editor.
  function placesToText(list) {
    if (!Array.isArray(list)) return String(list || '')
    return list.map((place) => {
      if (!place || typeof place !== 'object') return String(place || '').trim()
      const tags = Array.isArray(place.tags) ? place.tags.join(', ') : String(place.tags || '')
      if (!place.name || !tags) return ''
      const parts = [`${place.name} = ${tags}`]
      const aliases = Array.isArray(place.aliases) ? place.aliases.join(', ') : String(place.aliases || '')
      if (aliases) parts.push(`aliases: ${aliases}`)
      const negative = Array.isArray(place.negative) ? place.negative.join(', ') : String(place.negative || '')
      if (negative) parts.push(`no: ${negative}`)
      return parts.join(' | ')
    }).filter(Boolean).join('\n')
  }

  function placesFromText(text) {
    return String(text || '').split(/\r?\n/).map((line) => {
      const trimmed = line.trim()
      if (!trimmed) return null
      const [head, ...rest] = trimmed.split('|')
      const eq = head.indexOf('=')
      if (eq < 0) return null
      const place = { name: head.slice(0, eq).trim(), tags: head.slice(eq + 1).trim(), aliases: '', negative: '' }
      for (const part of rest) {
        const value = part.trim()
        const alias = /^(?:aliases?|cues?)\s*:/i.exec(value)
        if (alias) { place.aliases = value.slice(alias[0].length).trim(); continue }
        const negative = /^(?:no|negative|not)\s*:/i.exec(value)
        if (negative) place.negative = value.slice(negative[0].length).trim()
      }
      return place.name && place.tags ? place : null
    }).filter(Boolean)
  }

  function renderPlaces() {
    const field = $('.ld-places')
    if (field) field.value = placesToText(places)
  }

  // Alternate appearances are complete authored descriptions, not parser text.
  // Keep their IDs stable across edits, library linking, and disabled saves.
  const alternateAppearanceEditors = new WeakMap()
  let alternateAppearanceSequence = 0

  function alternateAppearanceId(used = []) {
    let id
    do { id = `appearance_${Date.now().toString(36)}_${(++alternateAppearanceSequence).toString(36)}` } while (used.includes(id))
    return id
  }

  function alternateAppearanceTags(value) {
    if (Array.isArray(value)) return value.map(String).map(tag => tag.trim()).filter(Boolean)
    const tags = []; let tag = '', depth = 0
    for (const ch of String(value || '')) {
      if (ch === '(' || ch === '[' || ch === '{') depth++
      if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
      if ((ch === ',' || ch === '\n' || ch === '\r') && !depth) {
        if (tag.trim()) tags.push(tag.trim())
        tag = ''
      } else tag += ch
    }
    if (tag.trim()) tags.push(tag.trim())
    return tags
  }

  function alternateAppearanceValue(raw) {
    const value = raw && typeof raw === 'object' ? raw : {}
    const ids = []
    const variants = (Array.isArray(value.variants) ? value.variants : []).map(item => {
      const row = item && typeof item === 'object' ? item : {}
      const id = row.id && !ids.includes(String(row.id)) ? String(row.id) : alternateAppearanceId(ids)
      ids.push(id)
      return { id, label: String(row.label || ''), subject: String(row.subject || ''), tags: alternateAppearanceTags(row.tags), when: String(row.when || ''), clothingMode: row.clothingMode === 'included' ? 'included' : 'tracked' }
    })
    return { enabled: value.enabled === true, startingId: ids.includes(value.startingId) ? value.startingId : (ids[0] || ''), variants }
  }

  function readAlternateAppearances(selector) {
    const host = $(selector), editor = host && alternateAppearanceEditors.get(host)
    if (!editor) return { enabled: false, startingId: '', variants: [] }
    editor.capture()
    return alternateAppearanceValue(editor.value)
  }

  function validateAlternateAppearanceDraft(value) {
    if (!value.enabled) return
    if (!value.variants.length) throw new Error('Add at least one appearance, or turn off alternate appearances.')
    if (value.variants.length > 8) throw new Error('Keep at most 8 alternate appearances before saving.')
    const labels = new Set()
    for (const [i, variant] of value.variants.entries()) {
      if (!variant.label.trim()) throw new Error(`Appearance ${i + 1} needs a name.`)
      if (!variant.tags.length) throw new Error(`“${variant.label}” needs complete appearance tags.`)
      if (!variant.when.trim()) throw new Error(`“${variant.label}” needs a plain-language description of when to use it.`)
      if (variant.label.length > 80 || labels.has(variant.label.toLowerCase())) throw new Error('Give each alternate appearance a different name of at most 80 characters.')
      if (variant.when.length > 600) throw new Error(`Keep the condition for “${variant.label}” to 600 characters or fewer.`)
      if (variant.subject.length > 120) throw new Error(`Keep the subject phrase for “${variant.label}” to 120 characters or fewer.`)
      if (variant.tags.length > 80 || variant.tags.some(tag => tag.length > 240) || variant.tags.join(', ').length > 6000) throw new Error(`“${variant.label}” needs at most 80 tags, 240 characters per tag, and 6,000 characters total. Nothing was truncated.`)
      labels.add(variant.label.toLowerCase())
    }
  }

  function setAlternateAppearancesLinked(selector, linked) {
    const host = $(selector), editor = host && alternateAppearanceEditors.get(host)
    if (!editor) return
    editor.capture()
    editor.readonly = !!linked
    editor.render()
  }

  function writeAlternateAppearances(selector, raw, baseProfile) {
    const host = $(selector)
    if (!host) return
    const editor = { value: alternateAppearanceValue(raw), readonly: false, capture() {}, render }
    alternateAppearanceEditors.set(host, editor)

    function node(tag, className, text) {
      const el = document.createElement(tag)
      if (className) el.className = className
      if (text != null) el.textContent = text
      return el
    }
    function button(text, action) {
      const el = node('button', 'ld-btn ld-compact', text)
      el.type = 'button'; el.disabled = editor.readonly
      el.addEventListener('click', () => { if (!editor.readonly) action() })
      return el
    }
    function field(card, label, name, value, multiline = false) {
      const wrap = node('label'), title = node('span', 'ld-label', label)
      const input = node(multiline ? 'textarea' : 'input', `ld-alt-${name}`)
      input.value = value; input.disabled = editor.readonly
      if (multiline) input.style.minHeight = name === 'tags' ? '90px' : '54px'
      wrap.append(title, input); card.appendChild(wrap)
      return input
    }
    function render() {
      host.replaceChildren()
      host.classList.add('ld-alternate-appearances')
      host.style.margin = '12px 0'
      // Keep legacy values intact, but do not present two competing switching
      // editors while the new opt-in feature is enabled.
      for (const suffix of ['default-state', 'states']) {
        const legacy = $(selector.replace('alternates', suffix))
        if (legacy?.parentElement) legacy.parentElement.hidden = editor.value.enabled
      }
      const legacyStates = $(selector.replace('alternates', 'states'))
      const legacyHelp = legacyStates?.parentElement?.nextElementSibling
      if (legacyHelp?.classList.contains('ld-help') && legacyHelp.textContent.includes('recognition phrases')) legacyHelp.hidden = editor.value.enabled
      const toggleLabel = node('label', 'ld-label')
      const toggle = node('input', 'ld-alt-enabled'); toggle.type = 'checkbox'; toggle.checked = editor.value.enabled; toggle.disabled = editor.readonly
      toggle.style.width = 'auto'; toggle.style.marginRight = '8px'
      toggleLabel.append(toggle, document.createTextNode('Use alternate appearances'))
      host.appendChild(toggleLabel)
      const intro = node('div', 'ld-help', 'Optional: one character, several complete visual descriptions. Off keeps the existing single-description behavior; saved appearance cards are retained.')
      host.appendChild(intro)
      const body = node('div', 'ld-alt-body'); body.hidden = !editor.value.enabled
      body.appendChild(node('div', 'ld-help', 'Each card is a complete saved visual design. Name, count, tags and weights remain yours. Story evidence selects the design; when two versions share a confirmed design but one detail is unresolved, only their identical shared tags are used. Your saved cards are never rewritten.'))
      const startLabel = node('label'), startTitle = node('span', 'ld-label', 'Starting appearance')
      const start = node('select', 'ld-alt-start'); start.disabled = editor.readonly
      for (const [i, variant] of editor.value.variants.entries()) {
        const option = node('option', '', variant.label || `Appearance ${i + 1}`); option.value = variant.id; start.appendChild(option)
      }
      start.value = editor.value.startingId
      startLabel.append(startTitle, start); body.appendChild(startLabel)
      body.appendChild(node('div', 'ld-help', 'Used only when no story-confirmed appearance is known. The story can switch appearances automatically; you do not need to return to this editor for each change.'))
      const cards = node('div', 'ld-alt-cards'); cards.style.display = 'grid'; cards.style.gap = '10px'; cards.style.marginTop = '10px'
      const controls = []
      for (const [index, variant] of editor.value.variants.entries()) {
        const card = node('div', 'ld-card ld-alt-card'); card.dataset.appearanceId = variant.id
        card.style.margin = '0'; card.appendChild(node('div', 'ld-subtitle', `Appearance ${index + 1}`))
        const label = field(card, 'Appearance name', 'label', variant.label)
        label.placeholder = 'e.g. Armored — helmet off'
        const subject = field(card, 'Subject phrase (optional)', 'subject', variant.subject); subject.placeholder = 'e.g. adult man in power armor'
        const tags = field(card, 'Complete appearance tags', 'tags', variant.tags.join(', '), true)
        tags.placeholder = 'All visible traits for this version; comma or newline separated'
        const when = field(card, 'When to use this appearance', 'when', variant.when, true)
        when.placeholder = 'e.g. Wearing his power armor with his head uncovered. Taking off only the helmet selects this version.'
        card.appendChild(node('div', 'ld-help', 'The story parser identifies changes; active Jev selects the supported saved design. Uncertainty about one distinguishing detail can retain the shared design without guessing that detail. If no change is established, the previous appearance remains.'))
        const clothingLabel = node('label'), clothingTitle = node('span', 'ld-label', 'Clothing and armor')
        const clothing = node('select', 'ld-alt-clothing'); clothing.disabled = editor.readonly
        for (const [value, text] of [['tracked', 'Add story clothing to this body description'], ['included', 'This card includes the complete clothing / suit']]) {
          const option = node('option', '', text); option.value = value; clothing.appendChild(option)
        }
        clothing.value = variant.clothingMode; clothingLabel.append(clothingTitle, clothing); card.appendChild(clothingLabel)
        card.appendChild(node('div', 'ld-help', 'Choose the first option for a body description that needs separate clothes. Choose the second when these tags already describe a complete dressed or enclosed appearance. Old default outfits are not added to alternate appearances. The story still remembers underlayers and removed equipment.'))
        const actions = node('div', 'ld-row'); actions.style.marginTop = '8px'
        const duplicate = button('Duplicate appearance', () => {
          editor.capture()
          if (editor.value.variants.length >= 8) return
          const original = editor.value.variants[index]
          let number = 1, copyLabel
          const labels = editor.value.variants.map(item => item.label.toLowerCase())
          do { copyLabel = `${(original.label || 'Appearance').slice(0, 65)} copy${number === 1 ? '' : ' ' + number}`; number++ } while (labels.includes(copyLabel.toLowerCase()))
          editor.value.variants.splice(index + 1, 0, { ...original, id: alternateAppearanceId(editor.value.variants.map(item => item.id)), label: copyLabel, tags: [...original.tags] })
          render()
        }); duplicate.classList.add('ld-alt-duplicate'); duplicate.disabled = editor.readonly || editor.value.variants.length >= 8
        const remove = button('Delete appearance', () => {
          editor.capture()
          if (editor.value.variants.length <= 1 || !confirm(`Delete appearance “${editor.value.variants[index].label || 'Unnamed appearance'}”? This takes effect when you save the character.`)) return
          editor.value.variants.splice(index, 1)
          if (editor.value.startingId === variant.id) editor.value.startingId = editor.value.variants[0].id
          render()
        }); remove.classList.add('ld-alt-delete'); remove.disabled = editor.readonly || editor.value.variants.length <= 1
        actions.append(duplicate, remove); card.appendChild(actions); cards.appendChild(card)
        controls.push({ variant, label, subject, tags, when, clothing })
        label.addEventListener('input', () => { const option = [...start.options].find(item => item.value === variant.id); if (option) option.textContent = label.value || `Appearance ${index + 1}` })
      }
      body.appendChild(cards)
      const add = button('＋ Add appearance', () => {
        editor.capture()
        if (editor.value.variants.length >= 8) return
        const id = alternateAppearanceId(editor.value.variants.map(item => item.id))
        editor.value.variants.push({ id, label: '', subject: '', tags: [], when: '', clothingMode: 'tracked' })
        if (!editor.value.startingId) editor.value.startingId = id
        render()
      }); add.classList.add('ld-alt-add'); add.disabled = editor.readonly || editor.value.variants.length >= 8; add.style.marginTop = '8px'
      body.append(add, node('div', 'ld-help', 'Up to 8 appearances. Duplicate a card to make a helmet-on / helmet-off pair. Save the character or persona below when finished. Legacy Appearance states are preserved, but are not used or converted by this feature.'))
      host.appendChild(body)
      editor.capture = () => {
        editor.value.enabled = toggle.checked
        editor.value.startingId = start.value
        for (const row of controls) Object.assign(row.variant, { label: row.label.value.trim(), subject: row.subject.value.trim(), tags: alternateAppearanceTags(row.tags.value), when: row.when.value.trim(), clothingMode: row.clothing.value })
      }
      toggle.addEventListener('change', () => {
        editor.capture()
        if (editor.value.enabled && !editor.value.variants.length) {
          const base = typeof baseProfile === 'function' ? baseProfile() : {}
          const id = alternateAppearanceId()
          editor.value.variants.push({ id, label: 'Original appearance', subject: base.subject || '', tags: [...new Set([...alternateAppearanceTags(base.identityTags), ...alternateAppearanceTags(base.appearanceTags)])], when: '', clothingMode: 'tracked' })
          editor.value.startingId = id
        }
        render()
      })
    }
    render()
  }

  function profileFromPreset(preset, kind) {
    const p = preset || {}
    const profile = (kind === 'character' ? p.characterProfile : p.personaProfile) || {}
    const legacyTags = kind === 'character' ? (p.characterTags || '') : (p.personaTags || '')
    return {
      anchor: profile.anchor || '',
      countTag: profile.countTag || '',
      subject: profile.subject || '',
      identityTags: profile.identityTags || '',
      appearanceTags: profile.appearanceTags || legacyTags || '',
      defaultOutfitTags: profile.defaultOutfitTags || '',
      visualAliases: visualAliasesToText(profile.visualAliases),
      anatomyTags: profile.anatomyTags || '',
      anatomyMode: profile.anatomyMode || 'relevant',
      appearanceStates: appearanceStatesToText(profile.appearanceStates || profile.forms),
      looks: looksToText(profile.looks),
      defaultLook: profile.defaultLook || '',
      defaultAppearanceState: profile.defaultAppearanceState || profile.defaultForm || '',
      alternateAppearances: alternateAppearanceValue(profile.alternateAppearances),
    }
  }

  function editorProfile(kind) {
    const prefix = kind === 'character' ? 'char' : 'persona'
    const appearanceSelector = kind === 'character' ? '.ld-ed-chartags' : '.ld-ed-personatags'
    return {
      anchor: $(`.ld-ed-${prefix}-anchor`).value.trim(),
      promptName: $(`.ld-ed-${prefix}-promptname`) ? $(`.ld-ed-${prefix}-promptname`).value.trim() : '',
      countTag: $(`.ld-ed-${prefix}-count`).value.trim(),
      subject: $(`.ld-ed-${prefix}-subject`).value.trim(),
      // The one fact that must never drift. Checked after the parser writes, and
      // only ever put back — never used to rewrite anything it chose.
      identityTags: $(`.ld-ed-${prefix}-identity`) ? $(`.ld-ed-${prefix}-identity`).value.trim() : '',
      appearanceTags: $(appearanceSelector).value.trim(),
      defaultOutfitTags: $(`.ld-ed-${prefix}-outfit`).value.trim(),
      visualAliases: $(`.ld-ed-${prefix}-aliases`).value.trim(),
      partialFeatures: $(`.ld-ed-${prefix}-features`).value.trim(),
      anatomyTags: $(`.ld-ed-${prefix}-anatomy`).value.trim(),
      anatomyMode: $(`.ld-ed-${prefix}-anatomy-mode`).value || 'relevant',
      appearanceStates: $(`.ld-ed-${prefix}-states`).value.trim(),
      looks: $(`.ld-ed-${prefix}-looks`).value.trim(),
      defaultLook: $(`.ld-ed-${prefix}-default-look`).value.trim(),
      defaultAppearanceState: $(`.ld-ed-${prefix}-default-state`).value.trim(),
      alternateAppearances: readAlternateAppearances(`.ld-ed-${prefix}-alternates`),
    }
  }

  function writeEditorProfile(kind, profile) {
    const value = profile || {}
    const prefix = kind === 'character' ? 'char' : 'persona'
    const appearanceSelector = kind === 'character' ? '.ld-ed-chartags' : '.ld-ed-personatags'
    $(`.ld-ed-${prefix}-anchor`).value = value.anchor || ''
    if ($(`.ld-ed-${prefix}-promptname`)) $(`.ld-ed-${prefix}-promptname`).value = value.promptName || ''
    $(`.ld-ed-${prefix}-count`).value = value.countTag || ''
    $(`.ld-ed-${prefix}-subject`).value = value.subject || ''
    $(appearanceSelector).value = value.appearanceTags || ''
    $(`.ld-ed-${prefix}-outfit`).value = value.defaultOutfitTags || ''
    $(`.ld-ed-${prefix}-aliases`).value = visualAliasesToText(value.visualAliases)
    $(`.ld-ed-${prefix}-features`).value = partialFeaturesToText(value.partialFeatures)
    $(`.ld-ed-${prefix}-anatomy`).value = value.anatomyTags || ''
    $(`.ld-ed-${prefix}-anatomy-mode`).value = value.anatomyMode || 'relevant'
    $(`.ld-ed-${prefix}-states`).value = appearanceStatesToText(value.appearanceStates || value.forms)
    $(`.ld-ed-${prefix}-looks`).value = looksToText(value.looks)
    $(`.ld-ed-${prefix}-default-look`).value = value.defaultLook || ''
    $(`.ld-ed-${prefix}-default-state`).value = value.defaultAppearanceState || value.defaultForm || ''
    writeAlternateAppearances(`.ld-ed-${prefix}-alternates`, value.alternateAppearances, () => ({
      subject: $(`.ld-ed-${prefix}-subject`).value,
      identityTags: $(`.ld-ed-${prefix}-identity`)?.value || '',
      appearanceTags: $(appearanceSelector).value,
    }))
  }

  function linkedPersonaProfile(id) {
    const entry = personas.find((item) => item && item.id === id)
    return entry && entry.profile ? profileFromPreset({ personaProfile: entry.profile }, 'persona') : null
  }

  function linkedCharacterProfile(id) {
    const entry = characters.find((item) => item && item.id === id)
    return entry && entry.profile ? profileFromPreset({ characterProfile: entry.profile }, 'character') : null
  }

  function renderCharacterLinkSelect(selectedId = '') {
    const select = $('.ld-ed-char-link')
    if (!select) return
    select.innerHTML = '<option value="">Local profile stored in this preset</option>' + characters.map((item) => {
      const option = document.createElement('option')
      option.value = item.id
      option.textContent = item.name
      return option.outerHTML
    }).join('')
    select.value = selectedId || ''
  }

  function setCharacterFieldsLinked(linked) {
    setAlternateAppearancesLinked('.ld-ed-char-alternates', linked)
    const selectors = [
      '.ld-ed-char-anchor', '.ld-ed-char-count', '.ld-ed-char-subject', '.ld-ed-char-identity', '.ld-ed-chartags',
      '.ld-ed-char-outfit', '.ld-ed-char-default-state', '.ld-ed-char-states',
      '.ld-ed-char-aliases', '.ld-ed-char-features', '.ld-ed-char-anatomy', '.ld-ed-char-anatomy-mode',
    ]
    for (const selector of selectors) {
      const control = $(selector)
      if (control) control.disabled = !!linked
    }
  }

  function applyCharacterLink(id, fallbackProfile = null) {
    const linked = id ? linkedCharacterProfile(id) : null
    if (linked) writeEditorProfile('character', linked)
    else if (fallbackProfile) writeEditorProfile('character', fallbackProfile)
    setCharacterFieldsLinked(!!linked)
  }

  function renderCastEditor() {
    const list = $('.ld-ed-cast-list')
    const select = $('.ld-ed-cast-select')
    if (!list || !select) return
    // Selectable = library characters not already in the cast and not the main character link.
    const mainId = $('.ld-ed-char-link') ? $('.ld-ed-char-link').value : ''
    select.innerHTML = '<option value="">— choose a saved character —</option>' + characters
      .filter((item) => item && !editorCastIds.includes(item.id) && item.id !== mainId)
      .map((item) => {
        const option = document.createElement('option')
        option.value = item.id
        option.textContent = item.name
        return option.outerHTML
      }).join('')
    list.innerHTML = ''
    if (!editorCastIds.length) {
      list.innerHTML = '<div class="ld-status">No additional cast members. Up to 4 saved characters can join the main character and persona.</div>'
      return
    }
    for (const id of editorCastIds) {
      const entry = characters.find((item) => item && item.id === id)
      const chip = document.createElement('div')
      chip.className = 'ld-preset-item'
      const name = document.createElement('span')
      name.className = 'ld-preset-name'
      name.textContent = entry ? entry.name : `(missing character ${id.slice(0, 12)}…)`
      const remove = document.createElement('button')
      remove.className = 'ld-x'
      remove.textContent = '✕'
      remove.title = 'Remove from cast'
      remove.addEventListener('click', () => {
        editorCastIds = editorCastIds.filter((castId) => castId !== id)
        renderCastEditor()
      })
      chip.appendChild(name)
      chip.appendChild(remove)
      list.appendChild(chip)
    }
  }

  function renderPersonaLinkSelect(selectedId = '') {
    const select = $('.ld-ed-persona-link')
    if (!select) return
    select.innerHTML = '<option value="">Local profile stored in this preset</option>' + personas.map((item) => {
      const option = document.createElement('option')
      option.value = item.id
      option.textContent = item.name
      return option.outerHTML
    }).join('')
    select.value = selectedId || ''
  }

  function setPersonaFieldsLinked(linked) {
    setAlternateAppearancesLinked('.ld-ed-persona-alternates', linked)
    const selectors = [
      '.ld-ed-persona-anchor', '.ld-ed-persona-count', '.ld-ed-persona-subject', '.ld-ed-personatags',
      '.ld-ed-persona-outfit', '.ld-ed-persona-default-state', '.ld-ed-persona-states',
      '.ld-ed-persona-aliases', '.ld-ed-persona-features', '.ld-ed-persona-anatomy', '.ld-ed-persona-anatomy-mode',
    ]
    for (const selector of selectors) {
      const control = $(selector)
      if (control) control.disabled = !!linked
    }
  }

  function applyPersonaLink(id, fallbackProfile = null) {
    const linked = id ? linkedPersonaProfile(id) : null
    if (linked) writeEditorProfile('persona', linked)
    else if (fallbackProfile) writeEditorProfile('persona', fallbackProfile)
    setPersonaFieldsLinked(!!linked)
  }

  function libraryPersonaProfile() {
    return {
      anchor: $('.ld-persona-ed-anchor').value.trim(),
      promptName: $('.ld-persona-ed-promptname') ? $('.ld-persona-ed-promptname').value.trim() : '',
      countTag: $('.ld-persona-ed-count').value.trim(),
      subject: $('.ld-persona-ed-subject').value.trim(),
      identityTags: $('.ld-persona-ed-identity') ? $('.ld-persona-ed-identity').value.trim() : '',
      appearanceTags: $('.ld-persona-ed-tags').value.trim(),
      novelaiNegative: $('.ld-persona-ed-nai-negative').value.trim(),
      defaultOutfitTags: $('.ld-persona-ed-outfit').value.trim(),
      defaultAppearanceState: $('.ld-persona-ed-default-state').value.trim(),
      appearanceStates: $('.ld-persona-ed-states').value.trim(),
      looks: $('.ld-persona-ed-looks').value.trim(),
      defaultLook: $('.ld-persona-ed-default-look').value.trim(),
      visualAliases: $('.ld-persona-ed-aliases').value.trim(),
      partialFeatures: $('.ld-persona-ed-features').value.trim(),
      anatomyTags: $('.ld-persona-ed-anatomy').value.trim(),
      anatomyMode: $('.ld-persona-ed-anatomy-mode').value || 'relevant',
      mossDescription: $('.ld-persona-ed-moss') ? $('.ld-persona-ed-moss').value.trim() : '',
      attitude: $('.ld-persona-ed-attitude') ? $('.ld-persona-ed-attitude').value.trim() : '',
      alternateAppearances: readAlternateAppearances('.ld-persona-ed-alternates'),
    }
  }

  function writeLibraryPersona(profile) {
    const value = profile || {}
    $('.ld-persona-ed-anchor').value = value.anchor || ''
    if ($('.ld-persona-ed-promptname')) $('.ld-persona-ed-promptname').value = value.promptName || ''
    $('.ld-persona-ed-count').value = value.countTag || ''
    $('.ld-persona-ed-subject').value = value.subject || ''
    if ($('.ld-persona-ed-identity')) $('.ld-persona-ed-identity').value = value.identityTags || ''
    $('.ld-persona-ed-tags').value = value.appearanceTags || ''
    $('.ld-persona-ed-nai-negative').value = value.novelaiNegative || ''
    $('.ld-persona-ed-outfit').value = value.defaultOutfitTags || ''
    $('.ld-persona-ed-default-state').value = value.defaultAppearanceState || value.defaultForm || ''
    $('.ld-persona-ed-states').value = appearanceStatesToText(value.appearanceStates || value.forms)
    $('.ld-persona-ed-looks').value = looksToText(value.looks)
    $('.ld-persona-ed-default-look').value = value.defaultLook || ''
    $('.ld-persona-ed-aliases').value = visualAliasesToText(value.visualAliases)
    $('.ld-persona-ed-features').value = partialFeaturesToText(value.partialFeatures)
    $('.ld-persona-ed-anatomy').value = value.anatomyTags || ''
    $('.ld-persona-ed-anatomy-mode').value = value.anatomyMode || 'relevant'
    if ($('.ld-persona-ed-moss')) $('.ld-persona-ed-moss').value = value.mossDescription || ''
    if ($('.ld-persona-ed-attitude')) $('.ld-persona-ed-attitude').value = value.attitude || ''
    writeAlternateAppearances('.ld-persona-ed-alternates', value.alternateAppearances, () => ({
      subject: $('.ld-persona-ed-subject').value,
      identityTags: $('.ld-persona-ed-identity').value,
      appearanceTags: $('.ld-persona-ed-tags').value,
    }))
  }



  function stopScanElapsedTimer() {
    if (scanElapsedTimer) clearInterval(scanElapsedTimer)
    scanElapsedTimer = null
  }

  function retireScanStatus(id) {
    if (!id) return
    retiredScanIds.add(String(id))
    if (retiredScanIds.size > 16) retiredScanIds.delete(retiredScanIds.values().next().value)
  }

  function syncDrawNow() {
    const button = document.querySelector('.ld-drawnow')
    if (!button) return
    const scan = liveScanStatus
    const active = !!(scan && !['done', 'cancelled', 'error', 'connection_lost'].includes(scan.stage))
    const mode = selectedStoryMode()
    button.disabled = active
    button.classList.toggle('ld-busy', active)
    button.classList.toggle('ld-off', !(mode === 'parser' || mode === 'direct'))
    button.title = active ? 'Drawing… (open Lumi Studio to follow or cancel)' : 'Draw now — uses your current Story mode and pipeline'
    if (!active && button.dataset.started === '1' && scan && scan.endedAt) {
      button.dataset.started = ''
      const ok = scan.stage === 'done'
      showDrawNowNote((ok ? '' : 'Could not draw: ') + (scan.note || (ok ? 'Done.' : 'Something went wrong.')), ok ? 6000 : 12000)
    }
  }

  function renderLiveScanStatus() {
    renderLauncherPreview()
    syncDrawNow()
    const cancelButton = $('[data-act="cancel-scan"]')
    const scanButton = $('[data-act="scan"]')
    const oldButton = $('[data-act="scan-old"]')
    const scan = liveScanStatus
    const stoppedStages = ['done', 'cancelled', 'error', 'connection_lost']
    const active = !!(scan && !stoppedStages.includes(scan.stage))
    const modeNow = selectedStoryMode()
    const parserDriven = modeNow === 'parser' || modeNow === 'direct'
    if (cancelButton) {
      cancelButton.style.display = active ? '' : 'none'
      cancelButton.disabled = !active || scan.cancellable === false
      cancelButton.textContent = scan && scan.stage === 'cancelling' ? 'Cancelling…' : 'Cancel parser'
    }
    if (scanButton) scanButton.disabled = active || !parserDriven
    // Direct is a rescanning mode too. openStoryPicker already accepts both —
    // this gate was left behind when Direct was promoted from a checkbox to a
    // mode, so the button it guards sat greyed out while the thing behind it
    // worked perfectly.
    if (oldButton) {
      oldButton.disabled = active || !parserDriven
    }
    if (!scan || !scan.startedAt) {
      stopScanElapsedTimer()
      return
    }
    const now = Date.now()
    const silence = liveScanStatusAt ? now - liveScanStatusAt : 0
    if (active && silence > 45000) {
      liveScanStatus = {
        ...scan, stage: 'connection_lost', endedAt: now, cancellable: false,
        note: `No backend update for ${Math.round(silence / 1000)}s. The scan's outcome is unknown; it may still be running or may have been interrupted. No retry was started. A later update will restore its status.`,
      }
      stopScanElapsedTimer()
      renderLiveScanStatus()
      return
    }
    if (!active && !scan.endedAt) scan.endedAt = now
    const elapsed = Math.max(0, Math.round(((active ? now : scan.endedAt) - Number(scan.startedAt)) / 1000))
    const message = scan.messageId ? `message ${scan.messageId.slice(0, 8)}…` : 'story message'
    const stageLabel = String(scan.stage || 'working').replace(/_/g, ' ')
    setStatus('.ld-gen-status', `${stageLabel[0].toUpperCase() + stageLabel.slice(1)} ${message} · ${elapsed}s${scan.note ? ' — ' + scan.note : ''}`, ['error', 'connection_lost'].includes(scan.stage) ? 'err' : (scan.stage === 'done' ? 'good' : undefined))
    // Re-read the current status on every tick. Capturing a prior scan here
    // would overwrite newer stages and hide a later connection-loss warning.
    if (active && !scanElapsedTimer) scanElapsedTimer = setInterval(renderLiveScanStatus, 1000)
    if (!active) stopScanElapsedTimer()
  }

  function renderStoryStatus() {
    renderStoryContinuity()
    const el = $('.ld-story-last-status')
    if (!el) return
    if (!autoStatus || !autoStatus.at) {
      el.textContent = 'Auto illustrations idle.'
      return
    }
    const mode = autoStatus.mode ? String(autoStatus.mode) : 'auto'
    const status = autoStatus.status ? String(autoStatus.status) : 'idle'
    const note = autoStatus.note ? String(autoStatus.note) : ''
    const when = new Date(autoStatus.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    el.textContent = `Last auto illustration • ${mode} • ${status} • ${when}${note ? ' — ' + note : ''}`
  }

  function receiveStoryContinuity(chatId, continuity) {
    const key = String(chatId || '')
    if (!key || !continuity) return
    if (continuity.previewOnly || (continuity.diagnostics || {}).previewOnly ||
        ['historical', 'historical-unavailable'].includes(String(continuity.status || ''))) return
    storyContinuityByChat.set(key, continuity)
    if (storyContinuityByChat.size > 32) storyContinuityByChat.delete(storyContinuityByChat.keys().next().value)
    renderStoryContinuity()
  }

  function renderStoryContinuity(explicitChatId = '') {
    const key = String(explicitChatId || activeChatIdFromCtx() || lastSeenChatId || '')
    const continuity = storyContinuityByChat.get(key) || null
    const view = lumidrawContinuityStatus(continuity)
    const status = $('.ld-story-continuity')
    if (status) {
      status.textContent = view.text
      status.classList.toggle('ld-good', view.tone === 'good')
      status.classList.toggle('ld-err', view.tone === 'err')
      status.style.color = view.tone === 'err' ? 'var(--ld-warn, #d9a441)' : ''
    }
    const report = $('.ld-story-continuity-report')
    if (report) report.value = continuity ? JSON.stringify({ chatId: key, ...continuity }, null, 2) : 'No continuity status received for this chat yet.'
  }

  function renderStoryDebug() {
    const prompt = $('.ld-story-final-prompt')
    const parsed = $('.ld-story-parsed')
    const meta = $('.ld-story-debug-meta')
    if (!prompt || !parsed) return
    const debug = storyDebug || null
    const selected = debug && (debug.entries || [])[(Number(debug.selectedEntryIndex) || 1) - 1]
    // An old-image reparse can be the newest debug run without being current
    // story state. Never repaint the live memory banner from parser history.
    if (selected && selected.jevReview) renderJevReport(selected.jevReview)
    const core = selected && selected.sceneCore
    const coreSummary = $('.ld-core-summary')
    const coreCard = $('.ld-core-summary-card')
    if (coreCard) coreCard.style.display = core ? '' : 'none'
    if (coreSummary) coreSummary.value = core ? [
      lumidrawSimTrackerSummary(debug && debug.simTracker),
      'Opening scene: ' + ((core.sceneAction || {}).rendered || 'not recorded by this version'),
      'Opening source: ' + ((core.sceneAction || {}).source || 'not recorded'),
      'Location: ' + ((core.location || {}).setting || []).join(', ') + ' [' + ((core.location || {}).source || 'unknown') + ']',
      'Background details: ' + (((core.location || {}).details || []).join(', ') || 'none recorded'),
      ...(core.promptDocument ? [
        'Rendered setting: ' + ((core.renderedNatural || {}).setting || core.promptDocument.natural.setting || 'none'),
        'Prompt sections: model tags and character-owned blocks are protected; Jev reviews visual wording only.',
      ] : []),
      ...((((selected || {}).storyContinuity || {}).snapshot || {}).notes || []).map(note => 'Clothing timeline: ' + note),
      ...(core.compilation ? ['Compiled by: ' + core.compilation.source + ' · ' + core.compilation.wordCount + ' words',
        'Framing: ' + (core.compilation.framing || []).join(', '),
        'Preflight: ' + ((core.preflight || {}).status || 'not recorded')] : []),
      ...lumidrawClaritySummary((selected && selected.finalClarityReview) || core.finalClarityReview),
      ...(core.subjects || []).flatMap((subject) => [
        '', subject.name + ' — ' + subject.introduction,
        'Count: ' + (subject.count ? subject.count.saved + ' → ' + subject.count.resolved + ' [' + subject.count.source + ']' : 'not recorded by this version'),
        ...(subject.alternateAppearance ? ['Active appearance: ' + subject.alternateAppearance.label + ' [' + (subject.alternateAppearance.source || 'not recorded') + ']' +
          (subject.alternateAppearance.reason ? ' — ' + subject.alternateAppearance.reason : '')] : []),
        ...(subject.alternateAppearance && subject.alternateAppearance.partial ? ['Appearance detail unresolved: only identical tags shared by the two saved designs were sent. No tags were rewritten or merged.'] : []),
        ...(subject.resolvedSubject ? [
          'Equipment relationships: ' + ((subject.resolvedSubject.equipment || []).map(item => item.item + ' [' + item.relation + ']').join('; ') || 'none separately established'),
          'Known hidden regions: ' + (Object.entries(subject.resolvedSubject.visibility || {}).filter(([, value]) => value.status === 'hidden').map(([region, value]) => region + (value.coveredBy && value.coveredBy.length ? ' — ' + value.coveredBy.join(', ') : '')).join('; ') || 'none established; unknown does not mean uncovered'),
          ...(subject.resolvedSubject.conflicts || []).map(item => 'State conflict: ' + (typeof item === 'string' ? item : item.reason || item.item || JSON.stringify(item))),
        ] : []),
        'Saved identity: ' + (subject.identity || []).join(', '),
        ...(subject.renderedIdentity ? ['Identity sent to image model: ' + subject.renderedIdentity.join(', '),
          'Optional identity detail omitted: ' + ((subject.omittedIdentity || []).map(item => (item.tag || item.detail || item.item || '') + ' (' + item.reason + ')').join('; ') || 'none')] : []),
        'Complete outfit: ' + (((subject.clothing || {}).worn || []).join(', ') || 'unknown'),
        'Visible clothing: ' + (((subject.clothing || {}).visible || []).join(', ') || 'none recorded in this crop'),
        'Kept but hidden: ' + (((subject.clothing || {}).hidden || []).map((item) => item.item + ' (' + item.coveredBy + ')').join('; ') || 'none'),
      ]),
      ...(core.compilation ? ['', ...(core.compilation.omissions || []).map(item => 'Omitted: ' + item.detail + ' — ' + item.reason)] : []),
      ...((selected && selected.relationDecisions) || core.relationDecisions || []).filter(item => item.status !== 'accepted' || item.reason)
        .map(item => 'Action ' + (item.status || 'reviewed') + ': ' + (item.reason || 'see full diagnostic data')),
      '', ...(core.warnings || []).map((warning) => 'Note: ' + warning),
    ].join('\n') : ''
    if (coreCard) {
      let appearanceEvidence = coreCard.querySelector('.ld-alt-evidence')
      if (!appearanceEvidence) {
        appearanceEvidence = document.createElement('details')
        appearanceEvidence.className = 'ld-alt-evidence'
        coreCard.appendChild(appearanceEvidence)
      }
      appearanceEvidence.replaceChildren()
      const selections = (core && core.subjects || []).filter(subject => subject.alternateAppearance)
      appearanceEvidence.hidden = !selections.length
      appearanceEvidence.open = false
      if (selections.length) {
        const summary = document.createElement('summary'); summary.textContent = 'Appearance selection evidence'
        appearanceEvidence.appendChild(summary)
        for (const subject of selections) {
          const selectedAppearance = subject.alternateAppearance
          const row = document.createElement('p')
          const rawQuote = String(selectedAppearance.evidence || '')
          const quote = rawQuote.length > 500 ? rawQuote.slice(0, 500) + '… (full quote in diagnostic report)' : rawQuote
          row.textContent = `${subject.name}: ${selectedAppearance.label} — ${selectedAppearance.source || 'source not recorded'}. ` +
            (quote ? `Story evidence: “${quote}”` : (selectedAppearance.reason || 'No confirmed story change; using the starting appearance.'))
          if (selectedAppearance.partial) row.textContent += ' Shared design only; the difference between these saved versions remains unresolved.'
          appearanceEvidence.appendChild(row)
        }
      }
    }
    prompt.value = debug && debug.lastCompiledPrompt ? debug.lastCompiledPrompt : ''
    if (meta) {
      if (!debug) {
        meta.textContent = 'No parser run has been recorded yet.'
        meta.title = ''
      } else {
        const when = debug.at ? new Date(debug.at).toLocaleString() : 'time unavailable'
        const source = String(debug.debugSource || debug.mode || 'parser run')
        const messageId = String(debug.sourceMessageId || '')
        const message = messageId ? `message ${messageId.slice(0, 10)}${messageId.length > 10 ? '…' : ''}` : 'message unavailable'
        const swipe = Number.isInteger(debug.sourceSwipeId)
          ? `swipe ${debug.sourceSwipeId + 1}${debug.sourceSwipeCount ? ` of ${debug.sourceSwipeCount}` : ''}`
          : String(debug.sourceContentSource || 'active content')
        const model = debug.model ? ` · ${debug.model}` : ''
        const selection = debug.selectedEntryIndex ? ` · candidate ${debug.selectedEntryIndex}` : ''
        meta.textContent = `${when} · ${source} · ${message} · ${swipe}${selection}${model}`
        meta.title = [
          debug.sourceChatId ? `Chat: ${debug.sourceChatId}` : '',
          messageId ? `Message: ${messageId}` : '',
          debug.runId ? `Debug run: ${debug.runId}` : '',
        ].filter(Boolean).join('\n')
      }
    }
    parsed.value = debug ? JSON.stringify({
      runId: debug.runId || null,
      runStartedAt: debug.runStartedAt || null,
      mode: debug.mode,
      parserEngine: debug.parserEngine || null,
      debugSource: debug.debugSource || null,
      selectedEntryIndex: debug.selectedEntryIndex || null,
      sourceMessageId: debug.sourceMessageId || null,
      sourceChatId: debug.sourceChatId || null,
      sourceSwipeId: Number.isInteger(debug.sourceSwipeId) ? debug.sourceSwipeId : null,
      sourceSwipeCount: Number(debug.sourceSwipeCount) || 0,
      sourceContentSource: debug.sourceContentSource || null,
      subjectBinding: debug.subjectBinding,
      error: debug.error || null,
      model: debug.model || null,
      provider: debug.provider || null,
      parserMs: debug.parserMs || null,
      rawReply: debug.rawReply || null,
      profileAudit: debug.profileAudit || [],
      storyContinuity: debug.storyContinuity || null,
      simTracker: debug.simTracker || null,
      parserImages: debug.parserImages || [],
      contextMessageCount: debug.contextMessageCount || 0,
      ledgerFound: !!debug.ledgerFound,
      contextPreview: debug.contextPreview || '',
      ledgerPreview: debug.ledgerPreview || '',
      entries: debug.entries || [],
      at: debug.at || null,
    }, null, 2) : ''
  }

  function currentDraftBundle() {
    return {
      config: readDraftConfigFromControls(),
      extra: null,
      promptPrefix: '',
      negativePrompt: $('.ld-negative').value || '',
      qualityTags: '',
      characterTags: '',
      personaTags: '',
      characterProfile: null,
      personaProfile: null,
      bannedTags: '',
    }
  }

  let storyMessages = []

  function closeStoryPicker() {
    const picker = $('.ld-story-picker')
    if (!picker) return
    picker.classList.remove('ld-open')
    picker.setAttribute('aria-hidden', 'true')
  }

  function renderStoryPicker() {
    const list = $('.ld-story-list')
    const search = $('.ld-story-search')
    if (!list) return
    const query = String(search && search.value || '').trim().toLowerCase()
    const filtered = storyMessages.filter((item) => {
      if (!query) return true
      return String(item.preview || '').toLowerCase().includes(query) || String(item.turn || '').includes(query) || String(item.chatTurn || '').includes(query)
    })

    list.innerHTML = ''
    if (!filtered.length) {
      const empty = document.createElement('div')
      empty.className = 'ld-story-empty'
      empty.textContent = storyMessages.length ? 'No messages match that search.' : 'No assistant story messages were found in this chat.'
      list.appendChild(empty)
      return
    }

    for (const item of filtered) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'ld-story-item'
      button.title = 'Run Parser mode on this message'

      const top = document.createElement('div')
      top.className = 'ld-story-item-top'
      const number = document.createElement('span')
      number.className = 'ld-story-number'
      number.textContent = `Chat message ${item.chatTurn || '?'} · story ${item.turn}`
      top.appendChild(number)

      if (item.isLatest) {
        const badge = document.createElement('span')
        badge.className = 'ld-story-badge'
        badge.textContent = 'Latest'
        top.appendChild(badge)
      }
      if (item.hasImage) {
        const badge = document.createElement('span')
        badge.className = 'ld-story-badge'
        badge.textContent = 'Has image'
        top.appendChild(badge)
      } else if (item.processed) {
        const badge = document.createElement('span')
        badge.className = 'ld-story-badge'
        badge.textContent = 'Scanned'
        top.appendChild(badge)
      }

      const preview = document.createElement('div')
      preview.className = 'ld-story-preview'
      preview.textContent = item.preview || '(No visible prose)'
      button.appendChild(top)
      button.appendChild(preview)
      button.addEventListener('click', () => runStoryScan(item.id, `chat message ${item.chatTurn || item.turn}`, true))
      list.appendChild(button)
    }
  }

  async function openStoryPicker() {
    const mode = selectedStoryMode()
    if (mode !== 'parser' && mode !== 'direct') {
      setStatus('.ld-gen-status', 'Choose Parser or Direct mode in the Story tab before rescanning an old message.', 'err')
      return
    }
    const picker = $('.ld-story-picker')
    const list = $('.ld-story-list')
    const search = $('.ld-story-search')
    if (!picker || !list) return
    storyMessages = []
    if (search) search.value = ''
    list.innerHTML = '<div class="ld-story-empty">Loading messages…</div>'
    picker.classList.add('ld-open')
    picker.setAttribute('aria-hidden', 'false')
    try {
      const res = await call('list_story_messages', { limit: 500 }, 30000)
      storyMessages = Array.isArray(res.messages) ? res.messages : []
      renderStoryPicker()
      if (search) search.focus()
    } catch (e) {
      list.innerHTML = ''
      const empty = document.createElement('div')
      empty.className = 'ld-story-empty'
      empty.textContent = e.message
      list.appendChild(empty)
    }
  }

  async function runStoryScan(messageId, label = 'latest story message', force = false) {
    closeStoryPicker()
    const requestSequence = ++scanRequestSequence
    retireScanStatus(liveScanStatus && liveScanStatus.id)
    liveScanStatus = {
      stage: 'starting', note: `Scanning ${label}.`, messageId: messageId || '',
      chatId: activeChatIdFromCtx() || '',
      startedAt: Date.now(), cancellable: true,
    }
    liveScanStatusAt = Date.now()
    renderLiveScanStatus()
    try {
      const payload = { force: !!force }
      if (messageId !== undefined && messageId !== null && messageId !== '') payload.messageId = messageId
      const res = await call('scan_story', payload)
      if (requestSequence !== scanRequestSequence) return
      const refreshed = await call('init', {}, 15000)
      if (requestSequence !== scanRequestSequence) return
      const mountChatId = activeChatIdFromCtx()
      if (mountChatId) await refreshImagePlacements(mountChatId).catch((error) => console.log('[Lumi Studio] image refresh after Scan failed:', error.message))
      if (requestSequence !== scanRequestSequence) return
      history = refreshed.history
      storyDebug = res.storyDebug || refreshed.storyDebug || storyDebug
      autoStatus = refreshed.lastAutoStatus || autoStatus
      renderHistory()
      renderStoryDebug(); renderStoryStatus()
      liveScanStatus = {
        ...(liveScanStatus || {}),
        stage: res.cancelled ? 'cancelled' : (res.mode === 'busy' ? 'error' : 'done'),
        note: res.note || `Done (${res.mode}).`,
        endedAt: Date.now(),
        cancellable: false,
      }
      renderLiveScanStatus()
    } catch (e) {
      if (requestSequence !== scanRequestSequence) return
      liveScanStatus = { ...(liveScanStatus || {}), stage: 'error', note: e.message, endedAt: Date.now(), cancellable: false }
      renderLiveScanStatus()
    }
  }

  function setFullscreen(enabled, persist = true) {
    const on = !!enabled
    panel.classList.toggle('ld-fullscreen', on)
    document.body.classList.toggle('ld-fullscreen-lock', on && panel.classList.contains('ld-open'))
    fullscreenToggle.textContent = on ? '↙' : '⛶'
    fullscreenToggle.title = on ? 'Return to floating panel' : 'Open fullscreen'
    fullscreenToggle.setAttribute('aria-label', fullscreenToggle.title)
    fullscreenToggle.setAttribute('aria-pressed', String(on))
    if (persist) {
      try { localStorage.setItem(FULLSCREEN_KEY, on ? '1' : '0') } catch { /* ignore */ }
    }
    if (!on && panel.classList.contains('ld-open')) placePanel()
  }

  function textareaTitle(textarea) {
    const titles = [
      ['ld-prompt', 'Generation prompt'],
      ['ld-nai-prompt', 'Prompt'],
      ['ld-nai-negative', 'Undesired Content'],
      ['ld-negative', 'Workspace negative prompt'],
      ['ld-ed-chartags', 'Character tags'],
      ['ld-ed-personatags', 'Persona tags'],
      ['ld-ed-prefix', 'Prompt prefix'],
      ['ld-ed-negative', 'Preset negative prompt'],
      ['ld-parser-instr', 'Parser instruction'],
      ['ld-protocol', 'Inline instruction'],
      ['ld-story-final-prompt', 'Final image prompt'],
      ['ld-story-parsed', 'Parsed scene and parser reply'],
    ]
    for (const [className, title] of titles) if (textarea.classList.contains(className)) return title
    const parentLabel = textarea.parentElement && textarea.parentElement.querySelector('.ld-label')
    return parentLabel ? parentLabel.textContent.trim() : 'Expanded text editor'
  }

  // Safari lays fixed overlays out against the full page viewport even after
  // the on-screen keyboard has reduced the visible area. Track visualViewport
  // so the editor follows the screen the user can actually see.
  function syncTextEditorViewport() {
    if (!textEditor.classList.contains('ld-open')) return
    const viewport = window.visualViewport
    const height = Math.max(1, Math.round(viewport ? viewport.height : window.innerHeight))
    const top = Math.max(0, Math.round(viewport ? viewport.offsetTop : 0))
    textEditor.style.setProperty('--ld-editor-viewport-height', `${height}px`)
    textEditor.style.setProperty('--ld-editor-viewport-top', `${top}px`)
  }

  function rememberTextareaState(textarea) {
    let start = 0
    let end = 0
    let direction = 'none'
    try {
      start = Number.isFinite(textarea.selectionStart) ? textarea.selectionStart : 0
      end = Number.isFinite(textarea.selectionEnd) ? textarea.selectionEnd : start
      direction = textarea.selectionDirection || 'none'
    } catch { /* selection may be unavailable on an unfocused mobile field */ }
    const scrollHost = textarea.closest('.ld-form-view, .ld-pane-body, .ld-lightbox-regen, .ld-story-list')
    return {
      start,
      end,
      direction,
      textareaScrollTop: textarea.scrollTop || 0,
      scrollHost,
      hostScrollTop: scrollHost ? scrollHost.scrollTop : 0,
      hostScrollLeft: scrollHost ? scrollHost.scrollLeft : 0,
    }
  }

  function openTextEditor(textarea) {
    if (!textarea) return
    expandedTextarea = textarea
    expandedTextareaState = rememberTextareaState(textarea)
    textEditorTitle.textContent = textareaTitle(textarea)
    textEditorArea.value = textarea.value || ''
    const viewOnly = !!textarea.readOnly
    textEditorArea.readOnly = viewOnly
    textEditorArea.spellcheck = !viewOnly
    if (textEditorHelp) textEditorHelp.textContent = viewOnly
      ? 'Read-only · use Copy on the Debug field to copy everything'
      : 'Escape cancels · ⌘/Ctrl+Enter applies'
    if (textEditorCancel) textEditorCancel.style.display = viewOnly ? 'none' : ''
    if (textEditorApply) textEditorApply.textContent = viewOnly ? 'Done' : 'Apply'
    textEditor.classList.add('ld-open')
    textEditor.setAttribute('aria-hidden', 'false')
    document.body.classList.add('ld-fullscreen-lock')
    syncTextEditorViewport()
    requestAnimationFrame(() => {
      try { textEditorArea.focus({ preventScroll: true }) } catch { textEditorArea.focus() }
      const state = expandedTextareaState
      if (state) {
        try { textEditorArea.setSelectionRange(state.start, state.end, state.direction) } catch { /* best effort */ }
        textEditorArea.scrollTop = state.textareaScrollTop
      }
      syncTextEditorViewport()
    })
  }

  function closeTextEditor(apply) {
    const origin = expandedTextarea
    const state = expandedTextareaState
    if (origin && origin.readOnly) apply = false
    if (apply && origin) {
      origin.value = textEditorArea.value
      origin.dispatchEvent(new Event('input', { bubbles: true }))
      origin.dispatchEvent(new Event('change', { bubbles: true }))
    }
    expandedTextarea = null
    expandedTextareaState = null
    textEditor.classList.remove('ld-open')
    textEditor.setAttribute('aria-hidden', 'true')
    document.body.classList.toggle('ld-fullscreen-lock', lightbox.classList.contains('ld-open') ||
      (panel.classList.contains('ld-fullscreen') && panel.classList.contains('ld-open')))
    requestAnimationFrame(() => {
      // Do not refocus the small source field: that would reopen the keyboard
      // and ask Safari to scroll the panel a second time. Just restore its
      // container and internal scroll positions.
      if (origin && origin.isConnected && state) origin.scrollTop = state.textareaScrollTop
      if (state && state.scrollHost && state.scrollHost.isConnected) {
        state.scrollHost.scrollTop = state.hostScrollTop
        state.scrollHost.scrollLeft = state.hostScrollLeft
      }
    })
  }

  function decorateTextareas() {
    for (const textarea of dom.queryAll('.ld-panel textarea, .ld-lightbox textarea')) {
      if (textarea.dataset.ldExpandable === '1') continue
      textarea.dataset.ldExpandable = '1'
      const wrapper = document.createElement('div')
      wrapper.className = 'ld-textarea-wrap'
      if (textarea.readOnly) wrapper.classList.add('ld-readonly-textarea')
      textarea.parentNode.insertBefore(wrapper, textarea)
      wrapper.appendChild(textarea)
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'ld-textarea-expand'
      button.textContent = '⛶'
      button.title = `${textarea.readOnly ? 'View full screen' : 'Expand'} ${textareaTitle(textarea)}`
      button.setAttribute('aria-label', button.title)
      button.setAttribute('aria-haspopup', 'dialog')
      button.setAttribute('aria-controls', 'ld-text-editor-dialog')
      button.addEventListener('click', () => openTextEditor(textarea))
      wrapper.appendChild(button)
      if (textarea.readOnly) {
        const copy = document.createElement('button')
        copy.type = 'button'
        copy.className = 'ld-textarea-copy'
        copy.textContent = 'Copy'
        copy.title = `Copy ${textareaTitle(textarea)}`
        copy.setAttribute('aria-label', copy.title)
        copy.addEventListener('click', async () => {
          const value = textarea.value || ''
          try {
            await navigator.clipboard.writeText(value)
          } catch {
            try {
              textarea.focus({ preventScroll: true })
              textarea.select()
              document.execCommand('copy')
            } catch { /* clipboard unavailable */ }
          }
          copy.textContent = 'Copied'
          setTimeout(() => { if (copy.isConnected) copy.textContent = 'Copy' }, 1200)
        })
        wrapper.appendChild(copy)
      }
    }
  }

  function renderChips() {
    const el = $('.ld-config-chips')
    if (!el) return
    if (!draftConfig) {
      el.innerHTML = '<span class="ld-status">No workspace loaded yet — choose a preset or press Sync.</span>'
      renderHeaderState()
      return
    }
    const c = draftConfig
    const bits = [rendererName(c)]
    if (c.model) bits.push(`model: ${c.model}`)
    if (c.sampler) bits.push(`sampler: ${c.sampler}`)
    if (usesSwarm(c)) bits.push(`scheduler: ${c.swarmParams?.scheduler || 'SwarmUI default'}`)
    if (c.steps !== undefined) bits.push(`${c.steps} steps`)
    if (c.guidance_scale !== undefined) bits.push(`cfg ${c.guidance_scale}`)
    if (c.width && c.height) bits.push(`${c.width}×${c.height}`)
    if (Array.isArray(c.loras) && c.loras.length) bits.push(`${c.loras.length} LoRA(s)`)
    el.innerHTML = bits.map((b) => {
      const span = document.createElement('span')
      span.className = 'ld-chip'
      span.textContent = b
      span.title = b
      return span.outerHTML
    }).join('')
    renderHeaderState()
  }

  function renderPresetSelect() {
    const sel = $('.ld-preset-select')
    if (!sel) return
    const current = activePreset || ''
    sel.innerHTML = '<option value="">— none (synced state) —</option>' +
      presets.map((p) => {
        const o = document.createElement('option')
        o.value = p.name
        o.textContent = p.name
        return o.outerHTML
      }).join('')
    sel.value = current
    // Chats that never picked a preset use this one.
    const fallback = $('.ld-default-preset-select')
    if (fallback) {
      fallback.innerHTML = '<option value="">— the preset in use —</option>' +
        presets.map((p) => { const o = document.createElement('option'); o.value = p.name; o.textContent = p.name; return o.outerHTML }).join('')
      fallback.value = presets.some((p) => p.name === defaultPresetName) ? defaultPresetName : ''
    }
    renderHeaderState()
  }

  // One shared editor serves both libraries; libEditorKind decides which one
  // the Save button writes to.
  function openPersonaEditor(id = null, kind = 'persona') {
    libEditorKind = kind === 'character' ? 'character' : 'persona'
    personaEditorId = id || null
    const source = libEditorKind === 'character' ? characters : personas
    const entry = id ? source.find((item) => item && item.id === id) : null
    $('.ld-persona-editor').style.display = 'block'
    const title = $('.ld-lib-ed-title')
    if (title) title.textContent = libEditorKind === 'character' ? 'Character library editor' : 'Persona library editor'
    const saveButton = $('.ld-lib-ed-save')
    if (saveButton) saveButton.textContent = libEditorKind === 'character' ? 'Save character' : 'Save persona'
    $('.ld-persona-ed-name').value = entry ? (entry.name || '') : ''
    writeLibraryPersona(entry && entry.profile ? entry.profile : {})
    setStatus('.ld-persona-ed-status', entry
      ? `Editing reusable ${libEditorKind}.`
      : `Create a reusable ${libEditorKind} that can be linked into multiple presets.`)
    if ($('.ld-persona-editor').scrollIntoView) $('.ld-persona-editor').scrollIntoView({ block: 'start' })
    refreshCheckup()
  }

  // ---------- Library lists · 1.9.2
  // Search, sort and a compact card grid. Only the drawing changed: every item
  // still opens, selects and deletes through the same calls as before.
  const LIB_FILTER_KEY = 'lumidraw.libraryFilters.v1'
  const libFilters = (() => {
    try { return JSON.parse(localStorage.getItem(LIB_FILTER_KEY) || '{}') || {} } catch { return {} }
  })()
  function libFilterFor(kind) {
    const saved = libFilters[kind] || {}
    libFilters[kind] = { q: saved.q || '', sort: saved.sort || 'az', hideStory: !!saved.hideStory, story: saved.story || '' }
    return libFilters[kind]
  }
  function saveLibFilters() {
    try {
      const keep = {}
      for (const [kind, value] of Object.entries(libFilters)) keep[kind] = { sort: value.sort, hideStory: value.hideStory, story: value.story }
      localStorage.setItem(LIB_FILTER_KEY, JSON.stringify(keep))
    } catch { /* best effort */ }
  }
  function libTagText(value) {
    if (Array.isArray(value)) return value.join(', ')
    return String(value || '')
  }
  function libProfileText(profile) {
    const p = profile || {}
    const looks = (p.alternateAppearances && p.alternateAppearances.variants || []).map(v => [v.label, libTagText(v.tags)].join(' '))
    return [p.anchor, p.promptName, p.subject, p.countTag, p.mossDescription, libTagText(p.identityTags), libTagText(p.appearanceTags),
      libTagText(p.appearance), libTagText(p.defaultOutfitTags), ...looks].join(' ')
  }
  function libVisible(kind, items, { nameOf, textOf, isStory = () => false }) {
    const filter = libFilterFor(kind)
    const words = filter.q.toLowerCase().split(/\s+/).filter(Boolean)
    let rows = items.map((item, index) => ({ item, index }))
    // 1.45.0: archived entries only show under "Archived"; a story chip shows
    // only that story's people.
    if (filter.story === '__archived') rows = rows.filter(row => row.item && row.item.archived)
    else {
      rows = rows.filter(row => !(row.item && row.item.archived))
      if (filter.story && (kind === 'character' || kind === 'persona')) {
        const field = kind === 'character' ? 'characters' : 'personas'
        if (filter.story === '__none') {
          const anywhere = new Set(libStories.flatMap(story => story[field]))
          rows = rows.filter(row => !anywhere.has(row.item.id))
        } else {
          const story = libStories.find(item => item.key === filter.story)
          const members = new Set(story ? story[field] : [])
          rows = story ? rows.filter(row => members.has(row.item.id)) : rows
        }
      }
    }
    if (filter.hideStory) rows = rows.filter(row => !isStory(row.item))
    if (words.length) rows = rows.filter(row => {
      const text = (nameOf(row.item) + ' ' + textOf(row.item)).toLowerCase()
      return words.every(word => text.includes(word))
    })
    if (filter.sort === 'az') rows.sort((a, b) => nameOf(a.item).localeCompare(nameOf(b.item), undefined, { sensitivity: 'base' }))
    else if (filter.sort === 'newest') rows.sort((a, b) => b.index - a.index)
    return rows.map(row => row.item)
  }
  function libToolbar(kind, list, rerender, { noun, storyToggle = false } = {}) {
    const card = list.closest('.ld-card')
    if (card) card.classList.add('ld-lib-list-card')
    else list.classList.add('ld-lib-list-card')
    list.classList.add('ld-lib-grid')
    let bar = list.parentNode ? list.parentNode.querySelector(`.ld-lib-toolbar[data-kind="${kind}"]`) : null
    if (bar) return bar
    const filter = libFilterFor(kind)
    bar = document.createElement('div')
    bar.className = 'ld-lib-toolbar' + (card ? '' : ' ld-lib-list-card')
    bar.dataset.kind = kind
    const search = document.createElement('input')
    search.type = 'search'
    search.className = 'ld-lib-search'
    search.placeholder = `Search ${noun}s by name or tag`
    search.setAttribute('aria-label', `Search ${noun}s`)
    search.value = filter.q
    search.addEventListener('input', () => { libFilterFor(kind).q = search.value; rerender() })
    const sort = document.createElement('select')
    sort.className = 'ld-lib-sort'
    sort.setAttribute('aria-label', 'Sort')
    for (const [value, label] of [['az', 'A to Z'], ['newest', 'Newest first'], ['oldest', 'Oldest first']]) {
      const option = document.createElement('option')
      option.value = value; option.textContent = label
      sort.appendChild(option)
    }
    sort.value = filter.sort
    sort.addEventListener('change', () => { libFilterFor(kind).sort = sort.value; saveLibFilters(); rerender() })
    bar.append(search, sort)
    if (storyToggle) {
      const label = document.createElement('label')
      label.className = 'ld-lib-toggle'
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = filter.hideStory
      box.addEventListener('change', () => { libFilterFor(kind).hideStory = box.checked; saveLibFilters(); rerender() })
      label.append(box, document.createTextNode(' Hide ones a story made'))
      bar.appendChild(label)
    }
    const count = document.createElement('span')
    count.className = 'ld-lib-count'
    bar.appendChild(count)
    list.parentNode.insertBefore(bar, list)
    return bar
  }
  function libCount(bar, shown, total, noun) {
    const count = bar && bar.querySelector('.ld-lib-count')
    if (!count) return
    count.textContent = shown === total ? `${total} ${noun}${total === 1 ? '' : 's'}` : `${shown} of ${total} ${noun}s`
  }
  function libEmptyMatch(list, noun) {
    const empty = document.createElement('div')
    empty.className = 'ld-status ld-lib-empty'
    empty.textContent = `No ${noun}s match. Try fewer words, or clear the search.`
    list.appendChild(empty)
  }
  // Characters from Paige whose name was already taken are saved as "Name 2" and marked until renamed.
  const NEEDS_NEW_NAME = 'needs a new name'
  function libItem({ name, badges = [], sub = '', tags = '', active = false, faded = false, onOpen, onEdit, onDelete, editLabel = 'Edit', deleteTitle = 'Delete', face = null, tips = [], archived = false, onArchive = null }) {
    const item = document.createElement('div')
    item.className = 'ld-preset-item ld-lib-item' + (active ? ' ld-active' : '')
    const main = document.createElement('div')
    main.className = 'ld-lib-main'
    main.tabIndex = 0
    const title = document.createElement('div')
    title.className = 'ld-lib-name'
    const text = document.createElement('span')
    text.className = 'ld-lib-name-text'
    text.textContent = name
    if (faded) text.style.opacity = '.72'
    title.appendChild(text)
    for (const badge of badges.filter(Boolean)) {
      const chip = document.createElement('span')
      chip.className = 'ld-lib-badge' + (badge === NEEDS_NEW_NAME ? ' ld-lib-badge-warn' : '')
      chip.textContent = badge
      if (badge === NEEDS_NEW_NAME) chip.title = 'Another saved entry already had this name. Open it and give it a new name.'
      title.appendChild(chip)
    }
    main.appendChild(title)
    // 1.44.0: the check-up's tips, as one badge; the list shows on hover.
    if (tips.length) {
      const chip = document.createElement('span')
      chip.className = 'ld-lib-badge ld-lib-badge-tips'
      chip.textContent = `${tips.length} tip${tips.length === 1 ? '' : 's'}`
      chip.title = tips.join('\n')
      title.appendChild(chip)
    }
    if (sub) {
      const line = document.createElement('div')
      line.className = 'ld-lib-sub'
      line.textContent = sub
      main.appendChild(line)
    }
    if (tags) {
      const line = document.createElement('div')
      line.className = 'ld-lib-tags'
      line.textContent = tags
      line.title = tags
      main.appendChild(line)
    }
    main.addEventListener('click', onOpen)
    main.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen() } })
    const actions = document.createElement('div')
    actions.className = 'ld-lib-actions'
    const edit = document.createElement('button')
    edit.className = 'ld-btn ld-compact'
    edit.type = 'button'
    edit.textContent = editLabel
    edit.addEventListener('click', (event) => { event.stopPropagation(); onEdit() })
    const del = document.createElement('button')
    del.className = 'ld-btn ld-compact ld-lib-delete'
    del.type = 'button'
    del.textContent = 'Delete'
    del.title = deleteTitle
    del.addEventListener('click', (event) => { event.stopPropagation(); onDelete() })
    if (onArchive) {
      const arch = document.createElement('button')
      arch.className = 'ld-btn ld-compact'
      arch.type = 'button'
      arch.textContent = archived ? 'Bring back' : 'Archive'
      arch.title = archived ? 'Show it in the list again' : 'Hide it from the list. Nothing is deleted, and it still works where it is linked.'
      arch.addEventListener('click', (event) => { event.stopPropagation(); onArchive() })
      actions.append(edit, arch, del)
    } else actions.append(edit, del)
    if (face) {
      const top = document.createElement('div')
      top.className = 'ld-lib-top'
      top.append(libFace(face, name), main)
      item.append(top, actions)
    } else item.append(main, actions)
    return item
  }
  // ---- Library portraits (1.44.0)
  var portraitDrawing = new Set()
  function libFace({ url = '', drawing = false, onMake, onView }, name) {
    const box = document.createElement('div')
    box.className = 'ld-lib-face'
    const button = (label, cls, title) => {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'ld-btn ld-compact ' + cls; b.textContent = label; if (title) b.title = title
      b.addEventListener('click', event => { event.stopPropagation(); onMake() })
      return b
    }
    if (drawing) {
      box.appendChild(Object.assign(document.createElement('div'), { className: 'ld-lib-face-wait', textContent: 'Drawing…' }))
    } else if (url) {
      const img = document.createElement('img')
      setThumbSource(img, url); img.alt = name + ' portrait'; img.loading = 'lazy'
      img.onerror = () => { img.remove(); box.prepend(Object.assign(document.createElement('div'), { className: 'ld-lib-face-initial', textContent: (name || '?').trim().charAt(0).toUpperCase() })) }
      box.appendChild(img)
      box.appendChild(button('New', 'ld-lib-face-new', 'Draw a new portrait from the sheet as it is now'))
      box.title = 'Click to see it bigger'
      box.addEventListener('click', event => { event.stopPropagation(); onView() })
    } else {
      box.appendChild(Object.assign(document.createElement('div'), { className: 'ld-lib-face-initial', textContent: (name || '?').trim().charAt(0).toUpperCase() }))
      box.appendChild(button('Make', '', 'Draw a portrait from this sheet'))
      box.addEventListener('click', event => { event.stopPropagation(); onMake() })
    }
    return box
  }
  function faceFor(kind, entry) {
    const id = entry.id
    return {
      url: entry.portrait && entry.portrait.url || '',
      drawing: portraitDrawing.has(kind + ':' + id),
      onView: () => { if (entry.portrait && entry.portrait.url) openLightboxForChatOnly(entry.portrait.url) },
      onMake: () => makePortraits(kind, [id]),
    }
  }
  async function makePortraits(kind, ids) {
    for (const id of ids) portraitDrawing.add(kind + ':' + id)
    rerenderLibraryKind(kind)
    try { await call('portrait_make', { kind, ids }, 30000) }
    catch (error) {
      for (const id of ids) portraitDrawing.delete(kind + ':' + id)
      rerenderLibraryKind(kind)
      setStatus(kind === 'character' ? '.ld-charlib-status' : '.ld-persona-status', 'Could not start the portrait: ' + error.message, 'err')
    }
  }
  function rerenderLibraryKind(kind) {
    if (kind === 'character') renderCharacterList(); else renderPersonaList()
    refreshCheckup()
  }
  function receivePortraitProgress(payload) {
    const kind = payload.kind === 'persona' ? 'persona' : 'character'
    const key = kind + ':' + payload.id
    if (payload.state === 'drawing') portraitDrawing.add(key)
    else portraitDrawing.delete(key)
    if (payload.state === 'done') {
      if (kind === 'character' && Array.isArray(payload.characters)) characters = payload.characters
      if (kind === 'persona' && Array.isArray(payload.personas)) personas = payload.personas
    }
    rerenderLibraryKind(kind)
    const waiting = Number(payload.waiting) || 0
    const status = kind === 'character' ? '.ld-charlib-status' : '.ld-persona-status'
    if (payload.state === 'failed') setStatus(status, 'A portrait failed: ' + (payload.error || 'unknown error'), 'err')
    else if (payload.state === 'drawing') setStatus(status, `Drawing a portrait${waiting ? `, ${waiting} more waiting` : ''}…`)
    else if (payload.state === 'done' && !waiting) setStatus(status, 'Portraits are done.', 'good')
  }
  var checkupTimer = null
  document.addEventListener('input', event => {
    const target = event.target
    if (!target || !target.closest || !target.closest('.ld-persona-editor')) return
    clearTimeout(checkupTimer)
    checkupTimer = setTimeout(refreshCheckup, 400)
  }, true)
  // ---- Stories, archive and tidy-up (1.45.0)
  var libStories = []
  var libStoriesLoaded = false
  async function loadLibStories(fresh = false) {
    try {
      const res = await call('library_stories', { fresh }, 60000)
      libStories = Array.isArray(res.stories) ? res.stories : []
      libStoriesLoaded = true
      renderCharacterList(); renderPersonaList()
    } catch { libStoriesLoaded = true }
  }
  function storyChips(kind, list, rerender, entries) {
    const host = list.parentNode
    if (!host) return
    let row = host.querySelector(`.ld-lib-stories[data-kind="${kind}"]`)
    if (!row) {
      row = document.createElement('div')
      row.className = 'ld-lib-stories'
      row.dataset.kind = kind
      const bar = host.querySelector(`.ld-lib-toolbar[data-kind="${kind}"]`)
      host.insertBefore(row, bar || list)
    }
    if (!libStoriesLoaded) { loadLibStories(); }
    const field = kind === 'character' ? 'characters' : 'personas'
    const live = entries.filter(item => item && !item.archived)
    const ids = new Set(live.map(item => item.id))
    const filter = libFilterFor(kind)
    const chips = [['', 'All', live.length]]
    for (const story of libStories) {
      const n = story[field].filter(id => ids.has(id)).length
      if (n) chips.push([story.key, story.title, n])
    }
    const anywhere = new Set(libStories.flatMap(story => story[field]))
    const loose = live.filter(item => !anywhere.has(item.id)).length
    if (libStoriesLoaded && loose && libStories.length) chips.push(['__none', 'Not in a story', loose])
    const archivedCount = entries.filter(item => item && item.archived).length
    if (archivedCount) chips.push(['__archived', 'Archived', archivedCount])
    if (filter.story && !chips.some(chip => chip[0] === filter.story)) filter.story = ''
    row.replaceChildren(...chips.map(([key, label, n]) => {
      const chip = document.createElement('button')
      chip.type = 'button'
      chip.className = 'ld-lib-story' + (filter.story === key ? ' ld-on' : '')
      chip.append(document.createTextNode(label), Object.assign(document.createElement('span'), { className: 'ld-lib-story-n', textContent: String(n) }))
      chip.addEventListener('click', () => { libFilterFor(kind).story = key; saveLibFilters(); rerender() })
      return chip
    }))
  }
  async function archiveEntries(kind, ids, archived = true) {
    const status = kind === 'character' ? '.ld-charlib-status' : kind === 'persona' ? '.ld-persona-status' : '.ld-preset-status'
    try {
      const res = await call('library_archive', { kind, ids, archived }, 30000)
      if (Array.isArray(res.characters)) characters = res.characters
      if (Array.isArray(res.personas)) personas = res.personas
      if (Array.isArray(res.presets)) presets = res.presets
      if (kind === 'character') renderCharacterList(); else if (kind === 'persona') renderPersonaList(); else renderPresetList()
      setStatus(status, archived ? `Archived ${ids.length}. Find ${ids.length === 1 ? 'it' : 'them'} under “Archived” to bring ${ids.length === 1 ? 'it' : 'them'} back.` : 'Back in the list.', 'good')
    } catch (error) { setStatus(status, error.message, 'err') }
  }
  // Suggestions only; nothing is archived until a button is pressed.
  function tidySuggestions(kind) {
    const MONTH = 30 * 24 * 3600 * 1000
    const old = item => !item.updatedAt || Date.now() - item.updatedAt > MONTH
    if (kind === 'preset') {
      const active = presets.find(item => item && item.name === activePreset)
      const app = active ? rendererName(active.config || {}) : ''
      const rows = presets.filter(item => item && !item.archived && item.name !== activePreset && old(item) && rendererName(item.config || {}) !== app)
        .map(item => ({ id: item.name, name: item.name, why: `${rendererName(item.config || {})}, not used in a month` }))
      return rows.length ? [{ title: `Presets for apps you’re not using${app ? ` (you’re on ${app})` : ''}`, rows }] : []
    }
    const list = (kind === 'character' ? characters : personas).filter(item => item && !item.archived)
    const field = kind === 'character' ? 'characters' : 'personas'
    const key = item => String((item.profile && item.profile.anchor) || item.name || '').trim().toLowerCase()
    const groups = []
    const dupRows = [], seen = new Set()
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]
      const an = String(a.name || '').trim().toLowerCase(), bn = String(b.name || '').trim().toLowerCase()
      const same = key(a) && key(a) === key(b) || an === bn || (an.length > 3 && bn.startsWith(an + ' ')) || (bn.length > 3 && an.startsWith(bn + ' '))
      if (!same) continue
      // Never suggest one a story uses. If both are in stories they're two
      // different people who share a name; if neither is, suggest the one
      // edited longer ago.
      const inStory = new Set(libStories.flatMap(story => story[field]))
      const aIn = inStory.has(a.id), bIn = inStory.has(b.id)
      if (aIn && bIn) continue
      const spare = aIn ? b : bIn ? a : (a.updatedAt || 0) <= (b.updatedAt || 0) ? a : b
      const keep = spare === a ? b : a
      if (seen.has(spare.id)) continue
      seen.add(spare.id)
      dupRows.push({ id: spare.id, name: spare.name, why: aIn || bIn ? `looks like “${keep.name}”, which a story uses` : `looks like “${keep.name}”, which was edited more recently` })
    }
    if (dupRows.length) groups.push({ title: 'Likely duplicates', rows: dupRows })
    if (libStoriesLoaded && libStories.length) {
      const anywhere = new Set(libStories.flatMap(story => story[field]))
      const loose = list.filter(item => !anywhere.has(item.id) && old(item) && !seen.has(item.id))
        .map(item => ({ id: item.id, name: item.name, why: 'not in any story, not edited in a month' }))
      if (loose.length) groups.push({ title: 'Not in any story', rows: loose })
    }
    return groups
  }
  function tidyButton(bar, kind, list) {
    if (!bar || bar.querySelector('.ld-lib-tidy-btn')) return
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'ld-btn ld-compact ld-lib-tidy-btn'; b.textContent = 'Tidy up'
    b.title = 'Suggest things to archive. Nothing changes until you press Archive.'
    b.addEventListener('click', () => {
      const host = list.parentNode
      const open = host.querySelector(`.ld-lib-tidy[data-kind="${kind}"]`)
      if (open) { open.remove(); return }
      const panel = document.createElement('div')
      panel.className = 'ld-lib-tidy'
      panel.dataset.kind = kind
      const groups = tidySuggestions(kind)
      const head = document.createElement('div')
      head.innerHTML = '<b>Tidy up</b>'
      head.appendChild(Object.assign(document.createElement('div'), { className: 'ld-help',
        textContent: groups.length ? 'Archive hides an entry from these lists. Nothing is deleted, it still works where it’s linked, and “Archived” brings it back.' : 'Nothing to tidy. Everything here looks in use.' }))
      panel.appendChild(head)
      for (const group of groups) {
        panel.appendChild(Object.assign(document.createElement('h4'), { textContent: `${group.title} (${group.rows.length})` }))
        for (const row of group.rows) {
          const line = document.createElement('div'); line.className = 'ld-lib-tidy-row'
          const text = document.createElement('span'); text.innerHTML = ''; text.append(Object.assign(document.createElement('b'), { textContent: row.name }), document.createTextNode(' — ' + row.why))
          const arch = document.createElement('button'); arch.type = 'button'; arch.className = 'ld-btn ld-compact'; arch.textContent = 'Archive'
          arch.addEventListener('click', () => { archiveEntries(kind, [row.id]); line.remove() })
          line.append(text, arch)
          panel.appendChild(line)
        }
        if (group.rows.length > 1) {
          const all = document.createElement('button'); all.type = 'button'; all.className = 'ld-btn ld-compact'; all.style.marginTop = '6px'
          all.textContent = `Archive all ${group.rows.length}`
          all.addEventListener('click', () => { archiveEntries(kind, group.rows.map(row => row.id)); panel.remove() })
          panel.appendChild(all)
        }
      }
      const close = document.createElement('button'); close.type = 'button'; close.className = 'ld-btn ld-compact'; close.style.marginTop = '8px'; close.style.marginLeft = '6px'
      close.textContent = 'Close'; close.addEventListener('click', () => panel.remove())
      panel.appendChild(close)
      host.insertBefore(panel, list)
    })
    bar.insertBefore(b, bar.querySelector('.ld-lib-count'))
  }
  function facesButton(bar, kind) {
    if (!bar || bar.querySelector('.ld-lib-faces')) return
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'ld-btn ld-compact ld-lib-faces'; b.textContent = 'Make missing portraits'
    b.title = 'Draw a portrait for every character and persona that has none, one at a time in the background'
    b.addEventListener('click', async () => {
      const status = kind === 'character' ? '.ld-charlib-status' : '.ld-persona-status'
      try {
        const res = await call('portrait_missing', {}, 30000)
        setStatus(status, res.queued ? `Drawing ${res.queued} portrait${res.queued === 1 ? '' : 's'} in the background. You can keep using Lumi Studio.` : 'Everyone already has a portrait.', 'good')
      } catch (error) { setStatus(status, error.message, 'err') }
    })
    bar.insertBefore(b, bar.querySelector('.ld-lib-count'))
  }

  // ---- Sheet check-up (1.44.0): gentle tips, never changes anything.
  var CHECKUP_BODY = /\b(?:breasts?|chest|hips?|waist|thighs?|ass|butt|buttocks|rear|curvy|curves|slim|slender|petite|muscular|muscles?|toned|broad shoulders|abs|plump|chubby|hourglass|voluptuous|busty|skinny|athletic|build|figure|frame|long legs|tall|stocky|bulky)\b/i
  var CHECKUP_SMALL = /\b(?:slim|slender|skinny|thin|narrow waist|slim waist|small waist|tiny waist)\b/i
  var CHECKUP_BIG = /\b(?:curvy|voluptuous|wide hips|thick thighs|(?:large|huge|gigantic|big) (?:natural )?breasts|heavy curves|plump|busty|hourglass|(?:large|huge|big) (?:ass|butt)|heavy rear)\b/i
  var CHECKUP_FACE = /\b(?:hair|bangs|sidelocks?|ponytail|braids?|twintails|bun|eyes|eyelashes|eyebrows|mole|freckles|lips|lipstick|makeup|eyeliner|glasses|eyewear|earrings?|scar|ears|horns?|beard|stubble|tattoo|piercing|choker)\b/i
  function checkupTags(profile) {
    const text = [libTagText(profile.identityTags), libTagText(profile.appearanceTags)].join(',')
    return text.split(',').map(tag => tag.replace(/^\s*-?\d*\.?\d+::|::\s*$/g, '').replace(/^\(|:\s*-?\d*\.?\d+\)$|\)$/g, '').trim()).filter(Boolean)
  }
  function sheetCheckup(profile) {
    const p = profile || {}
    const raw = [libTagText(p.identityTags), libTagText(p.appearanceTags)].join(',')
    const tags = checkupTags(p)
    const tips = []
    const body = tags.filter(tag => CHECKUP_BODY.test(tag))
    if (body.length > 5) tips.push(`${body.length} body tags. Three or four strong ones work best; more push the figure and twist the pose to show it off.`)
    const small = tags.find(tag => CHECKUP_SMALL.test(tag)), big = tags.find(tag => CHECKUP_BIG.test(tag))
    if (small && big) tips.push(`“${small}” pulls against “${big}”. NovelAI pushes the gap to an extreme.`)
    const back = tags.find(tag => /\b(?:ass|butt|buttocks|rear)\b/i.test(tag))
    if (back) tips.push(`“${back}” makes NovelAI turn them around to show it.`)
    if (/(^|,)\s*large (?:natural )?breasts\s*(,|$)/i.test(raw)) tips.push('Plain “large breasts” comes out big on NovelAI. Try “1.3::medium breasts::”.')
    // Said twice: the same tag again, or one tag inside another ("glasses" and
    // "thin metal-framed reading glasses"). "grey hair" and "long hair" are
    // two different things, so sharing a last word is not enough.
    const repeats = []
    const all = [...tags, ...String(libTagText(p.defaultOutfitTags)).split(',').map(t => t.trim()).filter(Boolean)]
    const words = all.map(tag => tag.toLowerCase().split(/[\s-]+/).filter(Boolean))
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const [a, b] = words[i].length <= words[j].length ? [words[i], words[j]] : [words[j], words[i]]
      if (a[a.length - 1] !== b[b.length - 1] || a.join(' ').length < 4) continue
      if (a.every(word => b.includes(word))) repeats.push(`${all[i]} / ${all[j]}`)
    }
    if (repeats.length) tips.push(`Said twice: ${repeats.slice(0, 3).join('; ')}.`)
    const long = tags.filter(tag => tag.split(/\s+/).length >= 5)
    if (long.length) tips.push(`Long phrases NovelAI may not know as tags: ${long.slice(0, 2).map(t => `“${t}”`).join(', ')}.`)
    const face = tags.filter(tag => CHECKUP_FACE.test(tag))
    if (face.length < 4) tips.push(`Only ${face.length} face and hair detail${face.length === 1 ? '' : 's'}. A distinctive haircut, marks or makeup are what make someone recognisable.`)
    const soft = []
    if (!String(p.attitude || '').trim()) soft.push('No Attitude line. A few words for how they come across help their face and pose.')
    return { tips, soft }
  }
  function refreshCheckup() {
    const editor = $('.ld-persona-editor')
    if (!editor || editor.style.display === 'none') return
    let box = editor.querySelector('.ld-checkup')
    if (!box) {
      box = document.createElement('div')
      box.className = 'ld-checkup'
      const back = editor.querySelector('.ld-lib-back')
      editor.insertBefore(box, back ? back.nextSibling : editor.firstChild)
    }
    const kind = libEditorKind === 'character' ? 'character' : 'persona'
    const entry = personaEditorId ? (kind === 'character' ? characters : personas).find(item => item && item.id === personaEditorId) : null
    let profile = {}
    try { profile = libraryPersonaProfile() } catch { profile = entry && entry.profile || {} }
    const { tips, soft } = sheetCheckup(profile)
    box.replaceChildren()
    const head = document.createElement('div'); head.className = 'ld-checkup-head'
    const faceBox = document.createElement('div'); faceBox.className = 'ld-checkup-face'
    const drawing = entry && portraitDrawing.has(kind + ':' + entry.id)
    if (drawing) faceBox.textContent = 'Drawing…'
    else if (entry && entry.portrait && entry.portrait.url) {
      const img = document.createElement('img'); setThumbSource(img, entry.portrait.url); img.alt = 'Portrait'
      faceBox.appendChild(img)
    } else faceBox.textContent = entry ? 'No portrait yet' : 'Save first, then make a portrait'
    const side = document.createElement('div'); side.style.flex = '1'
    side.appendChild(Object.assign(document.createElement('div'), { className: 'ld-subtitle', textContent: 'Sheet check-up' }))
    const all = [...tips, ...soft]
    if (!all.length) side.appendChild(Object.assign(document.createElement('div'), { className: 'ld-help', textContent: 'Looks lean and distinctive. Nothing to suggest.' }))
    else {
      const ul = document.createElement('ul')
      for (const tip of all) ul.appendChild(Object.assign(document.createElement('li'), { textContent: tip }))
      side.appendChild(ul)
    }
    if (entry && !drawing) {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'ld-btn ld-compact'; b.style.marginTop = '8px'; b.style.width = 'auto'
      b.textContent = entry.portrait ? 'New portrait from the saved sheet' : 'Make a portrait'
      b.title = 'Same seed every time, so you can compare before and after. Save your changes first.'
      b.addEventListener('click', () => makePortraits(kind, [entry.id]))
      side.appendChild(b)
    }
    head.append(faceBox, side)
    box.appendChild(head)
  }
  function libLooksBadge(profile) {
    const formCount = Array.isArray(profile.appearanceStates) ? profile.appearanceStates.length
      : (String(profile.appearanceStates || '').trim() ? String(profile.appearanceStates).split(/\r?\n/).filter(Boolean).length : 0)
    const alternateCount = profile.alternateAppearances?.variants?.length || 0
    if (alternateCount) return `${alternateCount} look${alternateCount === 1 ? '' : 's'}${profile.alternateAppearances.enabled ? '' : ' (off)'}`
    return formCount ? `${formCount} state${formCount === 1 ? '' : 's'}` : ''
  }
  function libFirstTags(profile, limit = 8) {
    if (profile && profile.mossDescription && String(profile.mossDescription).trim()) {
      return String(profile.mossDescription).trim()
    }
    const raw = [libTagText(profile.identityTags), libTagText(profile.appearanceTags), libTagText(profile.appearance)].join(',')
    const seen = new Set()
    return raw.split(',').map(t => t.trim()).filter(t => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).slice(0, limit).join(', ')
  }

  function clashNotice(list, entries, noun) {
    const clashes = entries.filter((e) => e && e.nameClash)
    if (!clashes.length) return
    const note = document.createElement('div')
    note.className = 'ld-lib-clash'
    note.textContent = `${clashes.length === 1 ? `One ${noun}` : `${clashes.length} ${noun}s`} from Paige had a name you already used: ${clashes.map((e) => `“${e.name}” (same name as “${e.nameClash}”)`).join(', ')}. Open ${clashes.length === 1 ? 'it' : 'each one'} and give ${clashes.length === 1 ? 'it' : 'them'} a new name so you can tell them apart.`
    list.appendChild(note)
  }
  // ---------- Avatars (1.47.0) ----------
  // Any Lumi Studio picture can become a Lumiverse card's or persona's
  // avatar. The upload is the same one Lumiverse's own editors make: a square
  // crop for the avatar slot plus the full picture. Before replacing, a copy of
  // the old avatar is kept (Lumiverse deletes it) so "Put back" works.
  async function avatarBlob(url) {
    const res = await fetch(url, { credentials: 'same-origin' })
    if (!res.ok) return null
    const blob = await res.blob()
    return blob && blob.size ? blob : null
  }
  function blobBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || '').replace(/^data:[^,]*,/, ''))
      reader.onerror = () => reject(new Error('Could not read the picture.'))
      reader.readAsDataURL(blob)
    })
  }
  // Square crop for the avatar slot: tall pictures keep the top (where the
  // head is), wide ones keep the middle.
  async function avatarSquare(blob) {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      const src = URL.createObjectURL(blob)
      el.onload = () => { URL.revokeObjectURL(src); resolve(el) }
      el.onerror = () => { URL.revokeObjectURL(src); reject(new Error('Could not open the picture.')) }
      el.src = src
    })
    const w = img.naturalWidth, h = img.naturalHeight
    const side = Math.min(w, h)
    const x = w > h ? Math.round((w - side) / 2) : 0
    const y = h > w ? Math.round(Math.min(h - side, h * 0.04)) : 0
    const out = Math.min(side, 768)
    const canvas = document.createElement('canvas')
    canvas.width = out; canvas.height = out
    canvas.getContext('2d').drawImage(img, x, y, side, side, 0, 0, out, out)
    return await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not crop the picture.')), 'image/png'))
  }
  async function uploadAvatar(target, id, crop, full) {
    const form = new FormData()
    form.append('avatar', new File([crop], 'avatar.png', { type: crop.type || 'image/png' }))
    if (full) form.append('original_avatar', new File([full], 'original.' + ((full.type || '').split('/')[1] || 'png'), { type: full.type || 'image/png' }))
    let res = null
    try { res = await fetch(`/api/v1/${target === 'card' ? 'characters' : 'personas'}/${encodeURIComponent(id)}/avatar`, { method: 'POST', credentials: 'include', body: form }) } catch { res = null }
    if (res && res.ok) return
    // Cards also have the official extension call; it takes one picture, so
    // it gets the square.
    if (target === 'card') { await call('avatar_set_card', { id, data: await blobBase64(crop), mime: crop.type || 'image/png' }, 60000); return }
    let why = ''
    try { const body = await res.json(); why = body && body.error || '' } catch { /* no body */ }
    throw new Error(why || `Lumiverse refused the upload${res ? ` (${res.status})` : ''}.`)
  }
  async function keepOldAvatar(target, id, name, backups) {
    if (backups && backups[target + ':' + id]) return
    const now = await call('avatar_current', { target, id }, 30000)
    let original = now.originalUrl ? await avatarBlob(now.originalUrl).catch(() => null) : null
    const crop = now.cropUrl ? await avatarBlob(now.cropUrl).catch(() => null) : null
    // Older avatars live outside the image library; Lumiverse's own avatar
    // address still finds them.
    if (!original && !crop) original = await avatarBlob(`/api/v1/${target === 'card' ? 'characters' : 'personas'}/${encodeURIComponent(id)}/avatar${target === 'card' ? '' : '?variant=original'}`).catch(() => null)
    if (!original && !crop) return
    await call('avatar_backup', { target, id, name,
      original: original ? await blobBase64(original) : '', originalMime: original ? original.type : '',
      crop: crop ? await blobBase64(crop) : '', cropMime: crop ? crop.type : '' }, 120000)
  }
  async function putBackAvatar(target, id) {
    const res = await call('avatar_backup_get', { target, id }, 30000)
    const backup = res.backup
    if (!backup) throw new Error('There’s no old avatar saved for this one.')
    const original = backup.original ? await avatarBlob(backup.original.url) : null
    const crop = backup.crop ? await avatarBlob(backup.crop.url) : null
    if (!original && !crop) throw new Error('The saved copy of the old avatar is gone.')
    await uploadAvatar(target, id, crop || original, crop ? original : null)
    await call('avatar_backup_clear', { target, id }, 30000)
  }
  function avatarThumbUrl(target, id) { return `/api/v1/${target === 'card' ? 'characters' : 'personas'}/${encodeURIComponent(id)}/avatar?size=sm` }
  // The picker. `url` is the picture; `who` names the face it came from, if
  // any, so their story cards and same-named personas come first.
  async function openAvatarPicker(url, who = {}) {
    const shade = document.createElement('div'); shade.className = 'ld-wall-picker-shade ld-avatar-shade'
    const box = document.createElement('div'); box.className = 'ld-wall-picker ld-avatar-picker'
    box.appendChild(Object.assign(document.createElement('div'), { className: 'ld-subtitle', textContent: 'Use as avatar' }))
    const status = Object.assign(document.createElement('div'), { className: 'ld-status', textContent: 'Loading your cards and personas…' })
    box.appendChild(status)
    const close = document.createElement('button'); close.type = 'button'; close.className = 'ld-btn ld-compact'; close.style.width = 'auto'; close.style.alignSelf = 'flex-start'; close.textContent = 'Close'
    close.addEventListener('click', () => shade.remove())
    shade.addEventListener('click', event => { if (event.target === shade) shade.remove() })
    shade.appendChild(box)
    ;(document.querySelector('.ld-lightbox.ld-open') || $('.ld-panel') || document.body).appendChild(shade)
    let data
    try { data = await call('avatar_targets', { chatId: who.chatId || activeChatIdFromCtx() || '' }, 60000) }
    catch (error) { status.textContent = error.message; status.className = 'ld-status ld-err'; box.appendChild(close); return }
    status.textContent = ''
    const storyCards = new Set(who.storyKeys || [])
    const name = String(who.name || '').trim().toLowerCase()
    const first = name.split(/\s+/)[0] || ''
    const nameHit = item => name && (item.name.toLowerCase() === name || (first.length > 2 && item.name.toLowerCase().split(/\s+/).includes(first)))
    const rank = (item, target) => {
      if (target === 'card' ? item.id === data.chatCardId : item.id === data.chatPersonaId) return 0
      if (target === 'card' && storyCards.has(item.id)) return 1
      if (nameHit(item)) return 2
      return 3
    }
    const tag = (item, target) => {
      const r = rank(item, target)
      return r === 0 ? 'this chat' : r === 1 ? 'their story' : r === 2 ? 'same name' : ''
    }
    const search = document.createElement('input'); search.type = 'search'; search.className = 'ld-wall-search'; search.placeholder = 'Find a card or persona…'
    const sections = document.createElement('div')
    box.append(search, sections, close)
    const draw = () => {
      sections.replaceChildren()
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean)
      for (const [target, label, list] of [['card', 'Character cards', data.cards], ['persona', 'Personas', data.personas]]) {
        const hits = list.filter(item => words.every(word => item.name.toLowerCase().includes(word)))
          .sort((a, b) => rank(a, target) - rank(b, target) || a.name.localeCompare(b.name))
        const shown = words.length ? hits.slice(0, 60) : hits.slice(0, 18)
        sections.appendChild(Object.assign(document.createElement('h4'), { className: 'ld-avatar-h', textContent: label }))
        const row = document.createElement('div'); row.className = 'ld-wall-row'
        for (const item of shown) {
          const tile = document.createElement('button'); tile.type = 'button'; tile.className = 'ld-wall-pick ld-avatar-pick'
          const face = document.createElement('div'); face.className = 'ld-wall-face ld-avatar-face'
          const initial = () => face.replaceChildren(Object.assign(document.createElement('div'), { className: 'ld-wall-initial', textContent: item.name.charAt(0).toUpperCase() }))
          if (item.hasAvatar) { const img = document.createElement('img'); img.src = avatarThumbUrl(target, item.id); img.alt = ''; img.loading = 'lazy'; img.onerror = initial; face.appendChild(img) } else initial()
          const t = tag(item, target)
          tile.append(face, Object.assign(document.createElement('div'), { className: 'ld-wall-name', textContent: item.name }))
          if (t) tile.appendChild(Object.assign(document.createElement('div'), { className: 'ld-avatar-tag', textContent: t }))
          tile.addEventListener('click', () => confirmAvatar(target, item))
          row.appendChild(tile)
        }
        if (!shown.length) row.appendChild(Object.assign(document.createElement('div'), { className: 'ld-status', textContent: words.length ? 'No matches.' : 'None yet.' }))
        sections.appendChild(row)
        if (hits.length > shown.length) sections.appendChild(Object.assign(document.createElement('div'), { className: 'ld-help', textContent: `${hits.length - shown.length} more. Search to find them.` }))
      }
    }
    search.addEventListener('input', draw)
    draw()
    setTimeout(() => { try { search.focus() } catch {} }, 0)
    let picture = null
    async function confirmAvatar(target, item) {
      sections.replaceChildren(); search.style.display = 'none'
      const step = document.createElement('div'); step.className = 'ld-avatar-confirm'
      const preview = document.createElement('div'); preview.className = 'ld-avatar-preview'
      const say = Object.assign(document.createElement('div'), { className: 'ld-status', textContent: 'Making the square…' })
      step.append(preview, say)
      sections.appendChild(step)
      try {
        if (!picture) {
          const full = await avatarBlob(url)
          if (!full) throw new Error('Could not load the picture.')
          picture = { full, crop: await avatarSquare(full) }
        }
        const img = document.createElement('img'); img.src = URL.createObjectURL(picture.crop); img.alt = ''
        preview.appendChild(img)
      } catch (error) { say.textContent = error.message; say.className = 'ld-status ld-err'; return }
      const had = data.backups && data.backups[target + ':' + item.id]
      say.textContent = target === 'card'
        ? `This becomes the avatar of the card “${item.name}”, beside every message in its chats.${had ? '' : ' The current one is kept so you can put it back.'}`
        : `This becomes the avatar of the persona “${item.name}”.${had ? '' : ' The current one is kept so you can put it back.'}`
      const buttons = document.createElement('div'); buttons.className = 'ld-row'; buttons.style.marginTop = '10px'
      const go = document.createElement('button'); go.type = 'button'; go.className = 'ld-btn ld-primary'; go.textContent = `Use for ${item.name}`
      const back = document.createElement('button'); back.type = 'button'; back.className = 'ld-btn'; back.textContent = 'Pick another'
      back.addEventListener('click', () => { search.style.display = ''; draw() })
      buttons.append(go, back)
      step.appendChild(buttons)
      go.addEventListener('click', async () => {
        go.disabled = true; back.disabled = true
        say.className = 'ld-status'; say.textContent = 'Saving…'
        try {
          await keepOldAvatar(target, item.id, item.name, data.backups)
          await uploadAvatar(target, item.id, picture.crop, picture.full)
          item.hasAvatar = true
          data.backups = (await call('avatar_targets', { chatId: '' }, 60000).catch(() => data)).backups || data.backups
          say.className = 'ld-status ld-good'
          say.textContent = `Done. ${item.name} has the new avatar.`
          buttons.replaceChildren()
          if (data.backups && data.backups[target + ':' + item.id]) {
            const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'ld-btn'; undo.textContent = 'Put back the old one'
            undo.addEventListener('click', async () => {
              undo.disabled = true; say.className = 'ld-status'; say.textContent = 'Putting it back…'
              try { await putBackAvatar(target, item.id); delete data.backups[target + ':' + item.id]; say.className = 'ld-status ld-good'; say.textContent = `${item.name} has the old avatar again.`; undo.remove() }
              catch (error) { undo.disabled = false; say.className = 'ld-status ld-err'; say.textContent = error.message }
            })
            buttons.appendChild(undo)
          }
          const done = document.createElement('button'); done.type = 'button'; done.className = 'ld-btn ld-primary'; done.textContent = 'Done'
          done.addEventListener('click', () => shade.remove())
          buttons.appendChild(done)
        } catch (error) {
          go.disabled = false; back.disabled = false
          say.className = 'ld-status ld-err'; say.textContent = 'Could not set the avatar: ' + error.message
        }
      })
    }
  }

  // ---------- Library wall (1.46.0) ----------
  // Characters and personas as faces, grouped by story. A story is a card in
  // Lumiverse; the most recently played comes first, stories not played in a
  // month fold into "Older stories", pinned ones stay up top. Drag a face onto
  // a story, or use the ＋ at the end of a row, to add them to it.
  var wallOpen = (() => { try { return JSON.parse(localStorage.getItem('lumidraw.wallFolds.v1') || '{}') || {} } catch { return {} } })()
  function saveWallFolds() { try { localStorage.setItem('lumidraw.wallFolds.v1', JSON.stringify(wallOpen)) } catch { /* best effort */ } }
  var wallQuery = { character: '', persona: '' }
  function whenText(at) {
    if (!at) return ''
    const days = Math.floor((Date.now() - at) / 86400000)
    if (days <= 0) return 'today'
    if (days === 1) return 'yesterday'
    if (days < 14) return `${days} days ago`
    if (days < 60) return `${Math.round(days / 7)} weeks ago`
    return `${Math.round(days / 30)} months ago`
  }
  function wallEntries(kind) { return kind === 'character' ? characters : personas }
  function renderWall(kind) {
    const list = kind === 'character' ? $('.ld-charlib-list') : $('.ld-persona-list')
    if (!list) return
    const host = list.parentNode
    for (const old of host.querySelectorAll(`.ld-lib-toolbar[data-kind="${kind}"], .ld-lib-stories[data-kind="${kind}"]`)) old.remove()
    list.classList.remove('ld-lib-grid')
    list.classList.add('ld-wall')
    const card = list.closest('.ld-card')
    if (card) card.classList.add('ld-lib-list-card')
    if (!libStoriesLoaded) loadLibStories()
    const entries = wallEntries(kind)
    const field = kind === 'character' ? 'characters' : 'personas'
    const noun = kind === 'character' ? 'character' : 'persona'
    // Bar: search, ⋯ menu.
    let bar = host.querySelector(`.ld-wall-bar[data-kind="${kind}"]`)
    if (!bar) {
      bar = document.createElement('div')
      bar.className = 'ld-wall-bar'; bar.dataset.kind = kind
      const search = document.createElement('input')
      search.type = 'search'; search.className = 'ld-wall-search'; search.placeholder = `Find a ${noun}…`
      search.addEventListener('input', () => { wallQuery[kind] = search.value; renderWall(kind) })
      const more = document.createElement('div'); more.className = 'ld-wall-more'
      const moreBtn = document.createElement('button'); moreBtn.type = 'button'; moreBtn.className = 'ld-btn ld-compact'; moreBtn.textContent = '⋯'; moreBtn.title = 'More'
      const menu = document.createElement('div'); menu.className = 'ld-wall-menu'
      const item = (label, title, run) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title; b.addEventListener('click', () => { menu.classList.remove('ld-open'); run() }); menu.appendChild(b) }
      item('Make missing portraits', 'Draw a portrait for everyone who has none, one at a time in the background', async () => {
        try { const res = await call('portrait_missing', {}, 30000); setStatus(kind === 'character' ? '.ld-charlib-status' : '.ld-persona-status', res.queued ? `Drawing ${res.queued} portrait${res.queued === 1 ? '' : 's'} in the background.` : 'Everyone already has a portrait.', 'good') }
        catch (error) { setStatus(kind === 'character' ? '.ld-charlib-status' : '.ld-persona-status', error.message, 'err') }
      })
      item('Tidy up', 'Suggest things to archive', () => openTidy(kind, list))
      item('Look for stories again', 'Check the chats again for who belongs where', () => loadLibStories(true))
      moreBtn.addEventListener('click', event => { event.stopPropagation(); menu.classList.toggle('ld-open') })
      document.addEventListener('click', () => menu.classList.remove('ld-open'))
      more.append(moreBtn, menu)
      const status = document.createElement('span'); status.className = 'ld-wall-count'
      bar.append(search, more, status)
      host.insertBefore(bar, list)
    }
    list.replaceChildren()
    const live = entries.filter(item => item && !item.archived)
    bar.querySelector('.ld-wall-count').textContent = `${live.length} ${noun}${live.length === 1 ? '' : 's'}`
    if (!entries.length) {
      list.appendChild(Object.assign(document.createElement('div'), { className: 'ld-status', textContent: kind === 'character' ? 'No saved characters yet. Use “＋ New” above, or make them in Paige.' : 'No saved personas yet.' }))
      return
    }
    clashNotice(list, entries, noun)
    const byId = new Map(entries.filter(Boolean).map(item => [item.id, item]))
    const query = wallQuery[kind].trim().toLowerCase()
    if (query) {
      const words = query.split(/\s+/)
      const hits = entries.filter(item => item && words.every(word => (String(item.name || '') + ' ' + libProfileText(item.profile)).toLowerCase().includes(word)))
      const row = wallRow(kind, hits.map(item => ({ item, storyKey: '' })), null)
      list.appendChild(hits.length ? row : Object.assign(document.createElement('div'), { className: 'ld-status', textContent: `No ${noun}s match “${wallQuery[kind]}”.` }))
      return
    }
    const MONTH = 30 * 86400000
    const stories = libStories.filter(story => story[field].some(id => byId.has(id) && !byId.get(id).archived))
    const recent = stories.filter(story => story.pinned || story.notPlayed || Date.now() - story.lastAt < MONTH)
    const older = stories.filter(story => !recent.includes(story))
    for (const story of recent) list.appendChild(wallStory(kind, story, byId))
    const anywhere = new Set(libStories.flatMap(story => story[field]))
    const loose = live.filter(item => !anywhere.has(item.id))
    if (older.length) {
      const fold = wallFold(kind, 'older', `Older stories`, `${older.length} not played in a month`)
      for (const story of older) fold.body.appendChild(wallStory(kind, story, byId))
      list.appendChild(fold.el)
    }
    if (loose.length) {
      const fold = wallFold(kind, 'loose', 'Not in a story', `${loose.length} ${loose.length === 1 ? noun : noun + 's'}`, '__none')
      const find = document.createElement('button'); find.type = 'button'; find.className = 'ld-btn ld-compact'; find.style.width = 'auto'
      find.textContent = 'Find their stories'; find.title = 'Look through your chats for their names and file each one where it fits'
      find.addEventListener('click', async event => {
        event.stopPropagation()
        find.disabled = true; find.textContent = 'Looking…'
        try {
          const res = await call('library_guess', { kind, ids: loose.map(item => item.id) }, 300000)
          if (Array.isArray(res.stories)) libStories = res.stories
          if (Array.isArray(res.characters)) characters = res.characters
          if (Array.isArray(res.personas)) personas = res.personas
          renderWall(kind)
          setStatus(kind === 'character' ? '.ld-charlib-status' : '.ld-persona-status', res.found.length ? `Filed ${res.found.length}: ${res.found.map(hit => `${(byId.get(hit.id) || {}).name} → ${hit.story}`).join(', ')}.` : 'No clear matches. Drag them onto a story to file them.', res.found.length ? 'good' : '')
        } catch (error) { find.disabled = false; find.textContent = 'Find their stories'; setStatus(kind === 'character' ? '.ld-charlib-status' : '.ld-persona-status', error.message, 'err') }
      })
      fold.head.appendChild(find)
      fold.body.appendChild(wallRow(kind, loose.map(item => ({ item, storyKey: '' })), null))
      list.appendChild(fold.el)
    }
    const archived = entries.filter(item => item && item.archived)
    if (archived.length) {
      const fold = wallFold(kind, 'archived', 'Archived', String(archived.length))
      fold.body.appendChild(wallRow(kind, archived.map(item => ({ item, storyKey: '' })), null))
      list.appendChild(fold.el)
    }
  }
  function wallFold(kind, name, title, meta, dropKey = null) {
    const el = document.createElement('div'); el.className = 'ld-wall-fold'
    const key = kind + ':' + name
    const head = document.createElement('div'); head.className = 'ld-wall-fold-head'
    const open = !!wallOpen[key]
    head.append(Object.assign(document.createElement('b'), { textContent: (open ? '▾ ' : '▸ ') + title }), Object.assign(document.createElement('span'), { textContent: meta }))
    head.addEventListener('click', () => { wallOpen[key] = !open; saveWallFolds(); renderWall(kind) })
    const body = document.createElement('div'); body.className = 'ld-wall-fold-body'
    if (!open) body.style.display = 'none'
    el.append(head, body)
    if (dropKey !== null) wallDropTarget(el, kind, dropKey)
    return { el, head, body }
  }
  function wallStory(kind, story, byId) {
    const field = kind === 'character' ? 'characters' : 'personas'
    const section = document.createElement('section'); section.className = 'ld-wall-story'
    const head = document.createElement('div'); head.className = 'ld-wall-story-head'
    const played = kind === 'character' && story.personas.length ? (personas.find(item => item && item.id === story.personas[0]) || {}).name : ''
    const meta = [played ? `played as ${played}` : '', story.notPlayed ? 'not played yet' : whenText(story.lastAt)].filter(Boolean).join(' · ')
    const pin = document.createElement('button'); pin.type = 'button'; pin.className = 'ld-wall-pin' + (story.pinned ? ' ld-on' : '')
    pin.textContent = story.pinned ? '📌' : '📌'; pin.title = story.pinned ? 'Unpin: let this story move with the others' : 'Pin: keep this story at the top'
    pin.addEventListener('click', async () => {
      try { const res = await call('library_pin', { key: story.key, pinned: !story.pinned }, 30000); libStories = res.stories || libStories; renderCharacterList(); renderPersonaList() } catch { /* nothing changed */ }
    })
    head.append(Object.assign(document.createElement('b'), { textContent: story.title }), Object.assign(document.createElement('span'), { textContent: meta }), pin)
    section.appendChild(head)
    const members = story[field].map(id => byId.get(id)).filter(item => item && !item.archived)
    section.appendChild(wallRow(kind, members.map(item => ({ item, storyKey: story.key })), story))
    wallDropTarget(section, kind, story.key)
    return section
  }
  function wallDropTarget(el, kind, storyKey) {
    el.addEventListener('dragover', event => { if (wallDragging && wallDragging.kind === kind) { event.preventDefault(); el.classList.add('ld-drop') } })
    el.addEventListener('dragleave', () => el.classList.remove('ld-drop'))
    el.addEventListener('drop', event => {
      el.classList.remove('ld-drop')
      if (!wallDragging || wallDragging.kind !== kind) return
      event.preventDefault()
      const { id, fromKey } = wallDragging
      wallDragging = null
      if (storyKey === fromKey) return
      wallLink(kind, id, storyKey === '__none' ? '' : storyKey, fromKey)
    })
  }
  var wallDragging = null
  async function wallLink(kind, id, storyKey, fromKey = '') {
    const status = kind === 'character' ? '.ld-charlib-status' : '.ld-persona-status'
    try {
      const res = await call('library_link', { kind, id, storyKey, fromKey }, 60000)
      if (Array.isArray(res.stories)) libStories = res.stories
      if (Array.isArray(res.characters)) characters = res.characters
      if (Array.isArray(res.personas)) personas = res.personas
      renderCharacterList(); renderPersonaList()
      refreshCastAddList()
      const name = (wallEntries(kind).find(item => item && item.id === id) || {}).name || 'They'
      const story = libStories.find(item => item.key === storyKey)
      setStatus(status, storyKey ? `${name} is now in ${story ? story.title : 'that story'}.` : `${name} is no longer in that story.`, 'good')
    } catch (error) { setStatus(status, error.message, 'err') }
  }
  function wallRow(kind, rows, story) {
    const row = document.createElement('div'); row.className = 'ld-wall-row'
    for (const { item, storyKey } of rows) row.appendChild(wallTile(kind, item, storyKey, story))
    if (story) {
      const add = document.createElement('button'); add.type = 'button'; add.className = 'ld-wall-add'; add.textContent = '＋'
      add.title = `Add someone to ${story.title}`
      add.addEventListener('click', () => openWallPicker(kind, story))
      row.appendChild(add)
    }
    return row
  }
  function wallTile(kind, item, storyKey, story) {
    const tile = document.createElement('div'); tile.className = 'ld-wall-tile'
    tile.draggable = !item.archived
    tile.addEventListener('dragstart', event => { wallDragging = { kind, id: item.id, fromKey: storyKey }; try { event.dataTransfer.setData('text/plain', item.id) } catch {} })
    tile.addEventListener('dragend', () => { wallDragging = null })
    const face = document.createElement('div'); face.className = 'ld-wall-face'
    const drawing = portraitDrawing.has(kind + ':' + item.id)
    const url = item.portrait && item.portrait.url
    if (drawing) face.appendChild(Object.assign(document.createElement('div'), { className: 'ld-wall-wait', textContent: 'Drawing…' }))
    else if (url) {
      const img = document.createElement('img'); setThumbSource(img, url); img.alt = item.name || ''; img.loading = 'lazy'; img.draggable = false
      face.appendChild(img)
    } else face.appendChild(Object.assign(document.createElement('div'), { className: 'ld-wall-initial', textContent: String(item.name || '?').trim().charAt(0).toUpperCase() }))
    const tips = sheetCheckup(item.profile || {}).tips
    if (tips.length) face.appendChild(Object.assign(document.createElement('span'), { className: 'ld-wall-dot', textContent: String(tips.length), title: tips.join('\n') }))
    if (story && (story.guessed || []).includes(item.id)) face.appendChild(Object.assign(document.createElement('span'), { className: 'ld-wall-guess', textContent: '?', title: `Added because their name came up in ${story.title}. Use the menu to remove a wrong match.` }))
    // Hover menu.
    const menu = document.createElement('div'); menu.className = 'ld-wall-hover'
    const act = (label, title, run) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title; b.addEventListener('click', event => { event.stopPropagation(); run() }); menu.appendChild(b) }
    act('Open', 'Open the sheet', () => openPersonaEditor(item.id, kind))
    if (!item.archived) act(url ? 'New face' : 'Make face', 'Draw a portrait from the sheet as it is now', () => makePortraits(kind, [item.id]))
    if (url && !item.archived) act('Avatar…', 'Use this portrait as a card’s or persona’s avatar in Lumiverse', () => openAvatarPicker(url, { name: item.name, storyKeys: libStories.filter(s => s[kind === 'character' ? 'characters' : 'personas'].includes(item.id) && !String(s.key).startsWith('name:')).map(s => s.key) }))
    if (storyKey) act(kind === 'character' ? 'Remove' : 'Not here', 'Take them out of this story', () => {
      if (kind === 'character' && !window.confirm(`Remove “${item.name}” from all chats in “${story?.title || 'this story'}”? Their Library sheet stays saved.`)) return
      wallLink(kind, item.id, '', storyKey)
    })
    act(item.archived ? 'Bring back' : 'Archive', item.archived ? 'Show them in the Library again' : 'Hide them. Nothing is deleted.', () => archiveEntries(kind, [item.id], !item.archived))
    if (item.archived) act('Delete', 'Delete for good', () => wallDelete(kind, item))
    face.appendChild(menu)
    face.addEventListener('click', () => openPersonaEditor(item.id, kind))
    const name = document.createElement('div'); name.className = 'ld-wall-name'; name.textContent = item.name || 'Unnamed'
    if (item.nameClash) { name.classList.add('ld-wall-clash'); name.title = 'Another saved entry already had this name. Open it and give it a new name.' }
    const role = story && story.roles && story.roles[item.id]
    if (role === 'lead') name.title = (name.title ? name.title + '\n' : '') + 'Lead'
    tile.append(face, name)
    return tile
  }
  async function wallDelete(kind, item) {
    const scope = kind === 'character' ? ' from the Library and every cast' : ''
    if (!confirm(`Delete “${item.name}”${scope} for good? This can’t be undone.`)) return
    const status = kind === 'character' ? '.ld-charlib-status' : '.ld-persona-status'
    try {
      const result = await call(kind === 'character' ? 'delete_character' : 'delete_persona', { id: item.id })
      refreshCastAddList()
      loadLibStories(true)
      if (kind === 'character') characters = result.characters || []; else personas = result.personas || []
      renderCharacterList(); renderPersonaList()
      setStatus(status, `Deleted “${item.name}”.`, 'good')
    } catch (error) { setStatus(status, error.message, 'err') }
  }
  function openWallPicker(kind, story) {
    const field = kind === 'character' ? 'characters' : 'personas'
    const inStory = new Set(story[field])
    const choices = wallEntries(kind).filter(item => item && !item.archived && !inStory.has(item.id))
    const shade = document.createElement('div'); shade.className = 'ld-wall-picker-shade'
    const box = document.createElement('div'); box.className = 'ld-wall-picker'
    const title = Object.assign(document.createElement('div'), { className: 'ld-subtitle', textContent: `Add to ${story.title}` })
    const search = document.createElement('input'); search.type = 'search'; search.className = 'ld-wall-search'; search.placeholder = 'Find someone…'
    const grid = document.createElement('div'); grid.className = 'ld-wall-row'
    const draw = () => {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean)
      grid.replaceChildren(...choices.filter(item => words.every(word => (String(item.name || '') + ' ' + libProfileText(item.profile)).toLowerCase().includes(word))).map(item => {
        const tile = document.createElement('button'); tile.type = 'button'; tile.className = 'ld-wall-pick'
        const face = document.createElement('div'); face.className = 'ld-wall-face ld-wall-face-small'
        if (item.portrait && item.portrait.url) { const img = document.createElement('img'); setThumbSource(img, item.portrait.url); img.alt = ''; face.appendChild(img) }
        else face.appendChild(Object.assign(document.createElement('div'), { className: 'ld-wall-initial', textContent: String(item.name || '?').charAt(0).toUpperCase() }))
        tile.append(face, Object.assign(document.createElement('div'), { className: 'ld-wall-name', textContent: item.name || '' }))
        tile.addEventListener('click', () => { shade.remove(); wallLink(kind, item.id, story.key) })
        return tile
      }))
      if (!grid.children.length) grid.appendChild(Object.assign(document.createElement('div'), { className: 'ld-status', textContent: 'Nobody else to add.' }))
    }
    search.addEventListener('input', draw)
    const close = document.createElement('button'); close.type = 'button'; close.className = 'ld-btn ld-compact'; close.style.width = 'auto'; close.textContent = 'Close'
    close.addEventListener('click', () => shade.remove())
    shade.addEventListener('click', event => { if (event.target === shade) shade.remove() })
    box.append(title, search, grid, close)
    shade.appendChild(box)
    ;($('.ld-panel') || document.body).appendChild(shade)
    draw()
    setTimeout(() => { try { search.focus() } catch {} }, 0)
  }
  function openTidy(kind, list) {
    const host = list.parentNode
    const open = host.querySelector(`.ld-lib-tidy[data-kind="${kind}"]`)
    if (open) { open.remove(); return }
    const fake = document.createElement('div')
    tidyButton(fake, kind, list)
    const button = fake.querySelector('.ld-lib-tidy-btn')
    if (button) button.click()
  }
  function renderCharacterList() {
    renderWall('character')
    renderCharacterLinkSelect($('.ld-ed-char-link') ? $('.ld-ed-char-link').value : '')
    renderCastEditor()
  }
  function renderPersonaList() {
    renderWall('persona')
    renderPersonaLinkSelect($('.ld-ed-persona-link') ? $('.ld-ed-persona-link').value : '')
  }

  function renderPresetList() {
    const list = $('.ld-preset-list')
    if (!list) return
    const bar = libToolbar('preset', list, renderPresetList, { noun: 'preset' })
    tidyButton(bar, 'preset', list)
    // Archived presets get their own chip, like characters (1.45.0).
    {
      const host = list.parentNode
      let row = host && host.querySelector('.ld-lib-stories[data-kind="preset"]')
      const archivedCount = presets.filter(item => item && item.archived).length
      const filter = libFilterFor('preset')
      if (!archivedCount && filter.story === '__archived') filter.story = ''
      if (host && !row) { row = document.createElement('div'); row.className = 'ld-lib-stories'; row.dataset.kind = 'preset'; host.insertBefore(row, bar || list) }
      if (row) row.replaceChildren(...(archivedCount ? [['', 'In use and ready', presets.length - archivedCount], ['__archived', 'Archived', archivedCount]] : []).map(([key, label, n]) => {
        const chip = document.createElement('button'); chip.type = 'button'
        chip.className = 'ld-lib-story' + (filter.story === key ? ' ld-on' : '')
        chip.append(document.createTextNode(label), Object.assign(document.createElement('span'), { className: 'ld-lib-story-n', textContent: String(n) }))
        chip.addEventListener('click', () => { libFilterFor('preset').story = key; saveLibFilters(); renderPresetList() })
        return chip
      }))
    }
    list.innerHTML = ''
    if (!presets.length) {
      list.innerHTML = '<div class="ld-status">No presets yet.</div>'
      libCount(bar, 0, 0, 'preset')
      return
    }
    const shown = libVisible('preset', presets, {
      nameOf: (p) => p.name || '',
      textOf: (p) => { const c = p.config || {}; return [c.model, c.sampler, rendererName(c).toLowerCase(), (c.loras || []).map(l => l.file || l.name || '').join(' ')].join(' ') },
    })
    libCount(bar, shown.length, presets.length, 'preset')
    if (!shown.length) libEmptyMatch(list, 'preset')
    // 1.45.0: grouped by app. The app of the preset in use opens; the others
    // stay folded unless you're searching. Your choice is remembered.
    const groupOf = p => rendererName(p.config || {})
    const activeApp = (() => { const a = presets.find(item => item && item.name === activePreset); return a ? groupOf(a) : '' })()
    let folds = {}
    try { folds = JSON.parse(localStorage.getItem('lumidraw.presetGroups.v1') || '{}') || {} } catch { folds = {} }
    const searching = !!libFilterFor('preset').q.trim()
    const apps = [...new Set(shown.map(groupOf))].sort((a, b) => (b === activeApp) - (a === activeApp) || a.localeCompare(b))
    for (const app of apps) {
      const members = shown.filter(p => groupOf(p) === app)
      const open = searching || apps.length === 1 || (app in folds ? folds[app] : app === activeApp)
      const head = document.createElement('div')
      head.className = 'ld-lib-group'
      head.append(document.createTextNode((open ? '▾ ' : '▸ ') + app), Object.assign(document.createElement('span'), { className: 'ld-lib-group-n', textContent: `${members.length}` }))
      if (apps.length > 1) {
        head.addEventListener('click', () => {
          folds[app] = !open
          try { localStorage.setItem('lumidraw.presetGroups.v1', JSON.stringify(folds)) } catch { /* best effort */ }
          renderPresetList()
        })
        list.appendChild(head)
      }
      if (open) for (const p of members) list.appendChild(presetCard(p))
    }
    function presetCard(p) {
      const c = p.config || {}
      const size = c.width && c.height ? `${c.width}×${c.height}` : ''
      const loras = (c.loras || []).length
      return libItem({
        name: p.name,
        badges: [p.name === activePreset ? 'in use' : '', rendererName(c), p.promptStyle === 'moss' ? 'MOSS prompts' : ''],
        sub: c.model || '',
        tags: [c.sampler, c.steps ? `${c.steps} steps` : '', size, loras ? `${loras} LoRA${loras === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · '),
        active: p.name === activePreset,
        onOpen: () => selectPreset(p.name),
        onEdit: () => openEditor(p.name),
        deleteTitle: `Delete "${p.name}"`,
        onDelete: async () => {
          if (!confirm(`Delete preset “${p.name}”?`)) return
          try {
            const res = await call('delete_preset', { name: p.name })
            presets = res.presets
            if (activePreset === p.name) { activePreset = null }
            renderPresetList(); renderPresetSelect()
          } catch (e) { setStatus('.ld-preset-status', e.message, 'err') }
        },
        archived: !!p.archived,
        onArchive: p.name === activePreset && !p.archived ? null : () => archiveEntries('preset', [p.name], !p.archived),
      })
    }
  }

  async function appendToChat(img, entry) {
    // This adds a NEW copy at the top of the latest message. When the image is
    // already placed in a story message — every parser/inline image is — that
    // is almost never what was wanted, so make the consequence explicit before
    // duplicating it.
    const alreadyPlaced = !!(entry && entry.origin && entry.origin.messageId)
    if (alreadyPlaced && !confirm(
      'This image is already placed in a story message.\n\n' +
      '"Add copy to chat" does NOT replace it — it adds a SECOND copy at the top of the latest message.\n\n' +
      'To replace an image, use "Fix this image…" instead (that replaces it in place).\n\n' +
      'Add a duplicate copy anyway?'
    )) {
      setStatus('.ld-gen-status', 'Cancelled — nothing was added.')
      return
    }
    setStatus('.ld-gen-status', 'Adding to chat…')
    try {
      const recipeConfig = entry && entry.recipe && entry.recipe.config ? entry.recipe.config : null
      const res = await call('append_to_chat', {
        imageUrl: img.url,
        imageId: img.id || '',
        alt: (entry && entry.prompt) ? entry.prompt.slice(0, 120) : 'Generated image',
        width: recipeConfig && recipeConfig.width,
        height: recipeConfig && recipeConfig.height,
      })
      setStatus('.ld-gen-status', res.mode === 'mounted'
        ? 'Added a native Lumi Studio image to the latest story message.'
        : (res.mode === 'inserted' ? 'Added a copy at the top of the latest story message.' : 'Added image to chat.'), 'good')
    } catch (e) {
      setStatus('.ld-gen-status', e.message, 'err')
    }
  }

  function loadHistoryImage(entry, image) {
    if (!entry || !image) return
    selectedOutputUrl = image.url
    $('.ld-prompt').value = entry.prompt || ''
    const hasSavedNegative = Object.prototype.hasOwnProperty.call(entry, 'negativePrompt')
    if (hasSavedNegative) {
      $('.ld-negative').value = entry.negativePrompt || ''
      onDraftControlChange()
    }
    $('.ld-seed').value = (entry.seed !== undefined && entry.seed !== null && entry.seed !== 'random') ? entry.seed : ''
    renderCurrentOutput()
    if (window.matchMedia && window.matchMedia('(max-width: 840px)').matches) setMobileTab('create')
    setStatus('.ld-gen-status', hasSavedNegative
      ? 'Loaded this history image, prompt, negative prompt, and seed into Create.'
      : 'Loaded this history image, prompt, and seed into Create. This older history item did not save its negative prompt.', 'good')
  }

  let currentOutputDirty = true
  let historyGalleryDirty = true
  let currentOutputSignature = null

  function historyViewVisible(element) {
    if (!element || document.hidden || !panel.classList.contains('ld-open')) return false
    const view = element.closest('.ld-view')
    if (view && !view.classList.contains('ld-active')) return false
    if (window.matchMedia && window.matchMedia('(max-width: 840px)').matches) {
      const pane = element.closest('[data-mobile-panel]')
      if (pane && !pane.classList.contains('ld-mobile-active')) return false
    }
    return true
  }

  function renderCurrentOutput() {
    currentOutputDirty = true
    flushCurrentOutput()
  }

  function flushCurrentOutput() {
    const stage = $('.ld-current-output')
    if (!currentOutputDirty || !historyViewVisible(stage)) return
    const item = currentOutputItem()
    const entry = item && item.entry
    const image = item && item.image
    const signature = entry && image
      ? JSON.stringify([image.url, previewUrl(image.url, 'lg'), entry.prompt, entry.model, entry.seed, entry.durationMs])
      : 'empty'
    currentOutputDirty = false
    if (currentOutputSignature === signature) return
    currentOutputSignature = signature
    if (!entry || !image) {
      const empty = document.createElement('div')
      empty.className = 'ld-output-empty'
      empty.textContent = 'Your newest image will appear here.'
      stage.replaceChildren(empty)
      return
    }
    const hit = document.createElement('button')
    hit.type = 'button'
    hit.className = 'ld-image-hit'
    hit.title = 'Open image viewer'
    hit.setAttribute('aria-label', 'Open generated image viewer')
    const img = document.createElement('img')
    img.decoding = 'async'
    setPreviewImageSource(img, image.url, 'lg')
    img.alt = (entry.prompt || 'Generated image').slice(0, 160)
    img.draggable = false
    hit.addEventListener('click', () => openLightbox(image.url))
    hit.appendChild(img)
    const meta = document.createElement('div')
    meta.className = 'ld-output-meta'
    const parts = [entry.model, entry.seed !== undefined ? `seed ${entry.seed}` : '', entry.durationMs ? `${(entry.durationMs / 1000).toFixed(1)}s` : ''].filter(Boolean)
    meta.textContent = parts.join(' · ')
    meta.title = `${parts.join(' · ')}
${entry.prompt || ''}`.trim()
    stage.replaceChildren(hit, meta)
  }

  const historyThumbs = new Map()
  function renderHistory() {
    historyGalleryDirty = true
    renderCurrentOutput()
    flushHistoryGallery()
    if (typeof renderNaiStudio === 'function') renderNaiStudio()
  }

  function flushHistoryGallery() {
    const el = $('.ld-history')
    if (!historyGalleryDirty || !historyViewVisible(el)) return
    historyGalleryDirty = false
    const ordered = []
    const retained = new Set()
    if (!history.length) {
      if (el.childNodes.length !== 1 || !el.firstElementChild || !el.firstElementChild.classList.contains('ld-lora-empty')) {
        const empty = document.createElement('div')
        empty.className = 'ld-lora-empty'
        empty.textContent = 'No recent images yet.'
        el.replaceChildren(empty)
      }
      historyThumbs.clear()
      return
    }
    for (const entry of history) {
      for (const img of entry.images || []) {
        const key = img.url
        if (retained.has(key)) continue
        // The effective URL changes when optimized previews are toggled, even
        // though the saved image and its history record have not changed.
        const signature = JSON.stringify([entry, img, previewUrl(img.url, 'sm')])
        const cached = historyThumbs.get(key)
        retained.add(key)
        if (cached && cached.signature === signature) {
          ordered.push(cached.wrap)
          continue
        }
        const wrap = document.createElement('div')
        wrap.className = 'ld-thumb'
        const hit = document.createElement('button')
        hit.type = 'button'
        hit.className = 'ld-image-hit'
        hit.title = `${entry.model}
seed ${entry.seed}
${entry.prompt || ''}`.trim()
        hit.setAttribute('aria-label', 'Load generated image into Create')
        const im = document.createElement('img')
        setPreviewImageSource(im, img.url, 'sm')
        im.alt = (entry.prompt || 'Generated image').slice(0, 160)
        im.draggable = false
        im.loading = 'lazy'
        im.decoding = 'async'
        hit.addEventListener('click', () => loadHistoryImage(entry, img))
        hit.appendChild(im)
        const row = document.createElement('div')
        row.className = 'ld-thumb-row'
        const btn = document.createElement('button')
        btn.className = 'ld-append'
        btn.textContent = 'Insert'
        btn.title = 'Place this image into the latest story message'
        btn.addEventListener('click', (ev) => { ev.stopPropagation(); appendToChat(img, entry) })
        const rm = document.createElement('button')
        rm.className = 'ld-append ld-remove'
        rm.textContent = 'Remove'
        rm.title = 'Take this image out of the chat (keeps the image)'
        rm.addEventListener('click', async (ev) => {
          ev.stopPropagation()
          const orig = rm.textContent
          rm.textContent = '…'
          try {
            await call('remove_from_chat', { imageUrl: img.url })
            rm.textContent = 'Not in chat ✓'
            setTimeout(() => { rm.textContent = orig }, 2500)
          } catch (e) {
            rm.textContent = orig
            setStatus('.ld-gen-status', e.message, 'err')
          }
        })
        const del = document.createElement('button')
        del.className = 'ld-append ld-remove'
        del.textContent = 'Delete'
        del.title = 'Delete this image everywhere: chat, image library, and this list'
        del.addEventListener('click', async (ev) => {
          ev.stopPropagation()
          wrap.style.opacity = '0.35'
          wrap.style.pointerEvents = 'none'
          del.textContent = 'Deleting…'
          try {
            const res = await call('delete_image', { imageUrl: img.url, imageId: img.id })
            history = res.history
            renderHistory()
          } catch (e) {
            wrap.style.opacity = ''
            wrap.style.pointerEvents = ''
            del.textContent = 'Delete'
            setStatus('.ld-gen-status', e.message, 'err')
          }
        })
        row.appendChild(btn)
        row.appendChild(rm)
        row.appendChild(del)
        wrap.appendChild(hit)
        wrap.appendChild(row)
        historyThumbs.set(key, { signature, wrap })
        ordered.push(wrap)
      }
    }
    for (const key of historyThumbs.keys()) if (!retained.has(key)) historyThumbs.delete(key)
    // Keep unchanged image elements mounted: moving every thumbnail through a
    // fragment forces decode/layout work and wakes unrelated DOM observers.
    const desired = new Set(ordered)
    for (const child of [...el.childNodes]) if (!desired.has(child)) child.remove()
    let cursor = el.firstChild
    for (const wrap of ordered) {
      if (wrap !== cursor) el.insertBefore(wrap, cursor)
      cursor = wrap.nextSibling
    }
  }

  function flushHistoryViews() {
    flushCurrentOutput()
    flushHistoryGallery()
  }

  // Only observe our own panel's visibility, not the page or chat. This also
  // covers Lumiverse's drawer and the recovered launcher opening the panel.
  const historyPanelObserver = typeof MutationObserver !== 'undefined'
    ? new MutationObserver(flushHistoryViews) : null
  if (historyPanelObserver) historyPanelObserver.observe(panel, { attributes: true, attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', flushHistoryViews)
  window.addEventListener('resize', flushHistoryViews)

  function selectPreset(name, options = {}) {
    const preset = presets.find((item) => item.name === name)
    activePreset = preset ? preset.name : null
    if (!options.fromBackend) {
      // Picked here: remembered for the open chat, or the default with no chat open.
      const chatId = String(activeChatIdFromCtx() || '')
      call('set_active_preset', { name: activePreset || '', chatId }).catch(() => {})
      if (chatId) presetSource = activePreset ? 'chat' : 'default'
      else { defaultPresetName = activePreset || ''; presetSource = 'default' }
    }
    // The Story tab's tags and negative follow the preset now in use.
    try { syncStoryPromptCard() } catch { /* the Story tab may not be built yet */ }
    if (preset) {
      syncedConfig = { ...preset.config }
      if (!draftConfig || !draftDirty) {
        hydrateDraftFromSource({
          config: preset.config || {},
          negativePrompt: $('.ld-negative') ? $('.ld-negative').value : '',
          label: `generation preset “${preset.name}”`,
        }, { force: true })
      } else {
        setStatus('.ld-draft-status', `Chat preset changed to “${preset.name}”. Your temporary workspace was kept; use Reset workspace to load the preset.`)
      }
    }
    renderChips(); renderPresetSelect(); renderPresetList()
  }

  // The backend switched presets because a chat was opened or a reply arrived.
  function applyChatPreset(res) {
    if (!res) return
    if (typeof res.defaultPreset === 'string') defaultPresetName = res.defaultPreset
    if (res.source) presetSource = res.source === 'current' ? presetSource : res.source
    const want = String(res.activePreset || '')
    if (want && want !== activePreset && presets.some((item) => item.name === want)) selectPreset(want, { fromBackend: true })
    else renderPresetSelect()
  }

  function syncChatPreset(chatId) {
    const id = String(chatId || activeChatIdFromCtx() || '')
    if (!id) return
    call('chat_opened', { chatId: id }).then(applyChatPreset).catch(() => {})
  }

  function activePresetObj() {
    return presets.find((x) => x.name === activePreset) || null
  }

  // ------------------------------------------------------------------ actions
  async function doSync(statusSel) {
    if (usesNovelai(draftConfig)) { await refreshNovelaiStatus(statusSel); return }
    if (usesNano(draftConfig)) {
      await loadNanoCatalog(true)
      fillDraftNanoModels()
      setStatus(statusSel, `${nanoCatalogData.models.length} NanoGPT models loaded.`, 'good')
      return
    }
    if (usesDtCloud(draftConfig)) {
      await refreshDtCloudStatus(statusSel)
      return
    }
    if (usesSwarm(draftConfig)) {
      await loadSwarmCatalog()
      setStatus(statusSel, 'SwarmUI connected. Choose a saved SwarmUI preset above and load it; browser workspace settings are not exposed by its API.', 'good')
      return
    }
    setStatus(statusSel, 'Syncing from Draw Things…')
    const res = await call('sync_state')
    syncedConfig = res.captured
    activePreset = null
    renderPresetSelect()
    if (!draftConfig || !draftDirty) {
      hydrateDraftFromSource({
        config: syncedConfig,
        negativePrompt: $('.ld-negative').value || '',
        label: 'synced Draw Things state',
      }, { force: true })
    } else {
      setStatus('.ld-draft-status', 'Draw Things state captured. Your temporary workspace was kept; use Reset workspace to load the new sync.')
      renderChips()
    }
    const settingCount = Object.keys(res.captured || {}).length
    setStatus(statusSel, `Captured ${res.captured.model || '(no model)'} · ${settingCount} setting${settingCount === 1 ? '' : 's'}`, 'good')
  }


  // ---------- NovelAI layout (1.36.0) ---------------------------------------
  // When Studio's image app is NovelAI, Studio looks like NovelAI's own page:
  // settings and prompt on the left, the picture large in the middle, a
  // thin history strip on the right. It is a second face on the same
  // controls: every field here writes into the regular Studio field and
  // Generate runs the regular Studio generation.
  // var, not const: renderDraftControls can run before this block does.
  var naiRoot = $('.ld-nai-studio')
  var naiOn = false
  var naiWanted // no initializer: setNaiLayout may have set it already
  var naiSelected = null
  var naiThumbs = new Map()
  var NAI_HISTORY_KEY = 'lumidraw.naiHistoryCollapsed.v1'
  const naiSet = (sel, value, events = ['input', 'change']) => {
    const el = $(sel)
    if (!el) return
    el.value = value
    for (const type of events) el.dispatchEvent(new Event(type, { bubbles: true }))
  }
  function naiModelParts(model) {
    const id = String(model || 'nai-diffusion-5-full')
    return id === 'nai-diffusion-5-full-medium' ? { base: 'nai-diffusion-5-full', effort: 'medium' } : { base: id, effort: 'high' }
  }
  // Guidance is user-controlled. Surface NovelAI's recommendation without
  // changing imported settings or the seed and recipe used for a redraw.
  function showNovelaiGuidance(editor) {
    const input = $(editor ? '.ld-ed-cfg' : '.ld-nai-cfg')
    const note = $(editor ? '.ld-ed-guidance-note' : '.ld-nai-guidance-note')
    const high = (!editor || $('.ld-ed-backend').value === 'novelai') && Number(input.value) > 6
    note.style.display = high ? '' : 'none'
    note.textContent = high ? 'Guidance (CFG) is ' + input.value + '. NovelAI suggests starting around 5–6. Try 5 if shapes or colours look distorted.' : ''
  }
  $('.ld-nai-cfg').addEventListener('input', () => showNovelaiGuidance(false))
  $('.ld-ed-cfg').addEventListener('input', () => showNovelaiGuidance(true))

  function naiSummary() {
    showNovelaiGuidance(false)
    const steps = $('.ld-nai-steps').value || '28', cfg = $('.ld-nai-cfg').value || '5'
    const seed = $('.ld-nai-seed').value || 'random', sampler = $('.ld-nai-sampler').value || 'Euler Ancestral'
    const box = $('.ld-nai-summary')
    box.innerHTML = ''
    for (const [k, v] of [['Steps', steps], ['Guidance', cfg], ['Seed', seed], ['Sampler', sampler]]) {
      const b = document.createElement('b'); b.textContent = v
      const span = document.createElement('span'); span.style.opacity = '.7'; span.textContent = k + ' '
      box.append(span, b)
    }
  }
  function naiFillFromStudio() {
    const parts = naiModelParts($('.ld-draft-model').value)
    $('.ld-nai-app').value = 'novelai'
    $('.ld-nai-model').value = [...$('.ld-nai-model').options].some(o => o.value === parts.base) ? parts.base : 'nai-diffusion-5-full'
    $('.ld-nai-effort-line').style.display = parts.base === 'nai-diffusion-5-full' ? '' : 'none'
    for (const b of dom.queryAll('.ld-nai-effort')) b.classList.toggle('ld-active', b.dataset.effort === parts.effort)
    if (document.activeElement !== $('.ld-nai-prompt')) $('.ld-nai-prompt').value = $('.ld-prompt').value
    if (document.activeElement !== $('.ld-nai-negative')) $('.ld-nai-negative').value = $('.ld-negative').value
    $('.ld-nai-w').value = $('.ld-draft-w').value; $('.ld-nai-h').value = $('.ld-draft-h').value
    for (const b of dom.queryAll('.ld-nai-size')) b.classList.toggle('ld-active', b.dataset.w === $('.ld-nai-w').value && b.dataset.h === $('.ld-nai-h').value)
    $('.ld-nai-steps').value = $('.ld-draft-steps').value; $('.ld-nai-cfg').value = $('.ld-draft-cfg').value
    $('.ld-nai-seed').value = $('.ld-seed').value
    const sampler = $('.ld-nai-sampler')
    if (!sampler.options.length) for (const name of novelaiCatalog.samplers) sampler.add(new Option(name, name))
    const current = $('.ld-draft-sampler').value || 'Euler Ancestral'
    if (![...sampler.options].some(o => o.value === current)) sampler.add(new Option(current, current))
    sampler.value = current
    naiSummary()
  }
  function naiItems() {
    const out = [], seen = new Set()
    for (const item of flattenHistoryImages()) {
      if (!item.image || !item.image.url || seen.has(item.image.url)) continue
      seen.add(item.image.url); out.push(item)
    }
    return out
  }
  function naiCurrent() {
    const items = naiItems()
    return items.find(item => item.image.url === naiSelected) || items[0] || null
  }
  function naiComparisonPartner(item) {
    const url = item.entry.guidanceOriginal
    return naiItems().find(other => url ? other.image.url === url : other.entry.guidanceOriginal === item.image.url)
  }
  function renderNaiStage() {
    if (!naiOn) return
    const item = naiCurrent()
    const img = $('.ld-nai-img')
    $('.ld-nai-empty').style.display = item ? 'none' : ''
    img.style.display = item ? '' : 'none'
    for (const b of dom.queryAll('.ld-nai-actions button, .ld-nai-toolbar button')) b.disabled = !item
    const compare = $('.ld-nai-compare')
    const partner = item && naiComparisonPartner(item)
    compare.style.display = partner || item?.entry.compareFromCfg ? '' : 'none'
    compare.textContent = !partner ? 'Compare at CFG 5…' : item.entry.guidanceOriginal ? 'Show original' : 'Show CFG 5'
    if (!item) { $('.ld-nai-meta').textContent = ''; return }
    naiSelected = item.image.url
    if (img.dataset.lumidrawOriginalUrl !== item.image.url) setPreviewImageSource(img, item.image.url, 'lg')
    const e = item.entry || {}
    const cfg = e.recipe && e.recipe.config || {}
    const size = cfg.width && cfg.height ? cfg.width + ' × ' + cfg.height : ''
    const guidance = e.backend === 'novelai' ? (e.compareFromCfg ?? cfg.guidance_scale) : null
    $('.ld-nai-meta').textContent = [size, guidance != null ? 'CFG ' + guidance : '', e.seed !== undefined && e.seed !== 'random' ? 'seed ' + e.seed : '', e.enhancedFrom ? 'enhanced' : '',
      e.durationMs ? (e.durationMs / 1000).toFixed(1) + 's' : ''].filter(Boolean).join(' · ')
    for (const [url, button] of naiThumbs) button.classList.toggle('ld-active', url === naiSelected)
  }
  function renderNaiStrip() {
    if (!naiOn) return
    const strip = $('.ld-nai-strip')
    const items = naiItems().slice(0, 300)
    const keep = new Set()
    let cursor = strip.firstChild
    for (const item of items) {
      const url = item.image.url
      keep.add(url)
      let button = naiThumbs.get(url)
      if (!button) {
        button = document.createElement('button')
        button.type = 'button'
        button.title = (item.entry && item.entry.prompt || '').slice(0, 300)
        const cfg = item.entry && item.entry.recipe && item.entry.recipe.config || {}
        if (cfg.width && cfg.height) button.style.setProperty('--ld-ar', cfg.width + ' / ' + cfg.height)
        const im = document.createElement('img')
        im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false; im.alt = ''
        setPreviewImageSource(im, url, 'sm')
        button.appendChild(im)
        button.addEventListener('click', () => { naiSelected = url; renderNaiStage() })
        naiThumbs.set(url, button)
      }
      if (button !== cursor) strip.insertBefore(button, cursor)
      else cursor = cursor.nextSibling
    }
    for (const [url, button] of naiThumbs) if (!keep.has(url)) { button.remove(); naiThumbs.delete(url) }
  }
  function renderNaiStudio() {
    if (!naiOn || !naiThumbs) return
    renderNaiStrip()
    renderNaiStage()
  }
  function setNaiLayout(on) {
    on = !!on
    naiWanted = on
    if (!naiRoot || !naiThumbs) return
    if (on === naiOn && naiRoot.style.display === (on ? 'flex' : 'none')) { if (on) naiFillFromStudio(); return }
    naiOn = on
    naiRoot.style.display = on ? 'flex' : 'none'
    $('.ld-studio-shell').style.display = on ? 'none' : ''
    if (on) {
      try { $('.ld-nai-history').classList.toggle('ld-collapsed', localStorage.getItem(NAI_HISTORY_KEY) === '1') } catch { /* default open */ }
      naiFillFromStudio()
      renderNaiStudio()
    }
  }
  // Fields → the regular Studio fields.
  $('.ld-nai-app').addEventListener('change', () => naiSet('.ld-draft-backend', $('.ld-nai-app').value, ['change']))
  const naiApplyModel = () => {
    const base = $('.ld-nai-model').value
    const medium = base === 'nai-diffusion-5-full' && $('.ld-nai-effort.ld-active') && $('.ld-nai-effort.ld-active').dataset.effort === 'medium'
    $('.ld-nai-effort-line').style.display = base === 'nai-diffusion-5-full' ? '' : 'none'
    naiSet('.ld-draft-model', medium ? 'nai-diffusion-5-full-medium' : base)
  }
  $('.ld-nai-model').addEventListener('change', naiApplyModel)
  for (const b of dom.queryAll('.ld-nai-effort')) b.addEventListener('click', () => {
    for (const other of dom.queryAll('.ld-nai-effort')) other.classList.toggle('ld-active', other === b)
    naiApplyModel()
  })
  for (const b of dom.queryAll('.ld-nai-tab')) b.addEventListener('click', () => {
    for (const other of dom.queryAll('.ld-nai-tab')) other.classList.toggle('ld-active', other === b)
    const prompt = b.dataset.tab === 'prompt'
    $('.ld-nai-prompt').style.display = prompt ? '' : 'none'
    $('.ld-nai-negative').style.display = prompt ? 'none' : ''
  })
  $('.ld-nai-expand').addEventListener('click', () => {
    const prompt = $('.ld-nai-prompt').style.display !== 'none'
    openTextEditor($(prompt ? '.ld-nai-prompt' : '.ld-nai-negative'))
  })
  $('.ld-nai-prompt').addEventListener('input', () => naiSet('.ld-prompt', $('.ld-nai-prompt').value, ['input']))
  $('.ld-nai-negative').addEventListener('input', () => naiSet('.ld-negative', $('.ld-nai-negative').value))
  for (const b of dom.queryAll('.ld-nai-size')) b.addEventListener('click', () => {
    $('.ld-nai-w').value = b.dataset.w; $('.ld-nai-h').value = b.dataset.h
    naiSet('.ld-draft-w', b.dataset.w); naiSet('.ld-draft-h', b.dataset.h)
    for (const other of dom.queryAll('.ld-nai-size')) other.classList.toggle('ld-active', other === b)
  })
  for (const [mine, theirs] of [['.ld-nai-w', '.ld-draft-w'], ['.ld-nai-h', '.ld-draft-h'], ['.ld-nai-steps', '.ld-draft-steps'], ['.ld-nai-cfg', '.ld-draft-cfg'], ['.ld-nai-seed', '.ld-seed'], ['.ld-nai-sampler', '.ld-draft-sampler']]) {
    $(mine).addEventListener('change', () => {
      naiSet(theirs, $(mine).value); naiSummary()
      for (const b of dom.queryAll('.ld-nai-size')) b.classList.toggle('ld-active', b.dataset.w === $('.ld-nai-w').value && b.dataset.h === $('.ld-nai-h').value)
    })
  }
  $('.ld-nai-seed-clear').addEventListener('click', event => { event.preventDefault(); $('.ld-nai-seed').value = ''; naiSet('.ld-seed', ''); naiSummary() })
  $('.ld-nai-save-preset').addEventListener('click', () => { const b = $('[data-act="draft-save-active"]'); if (b) b.click() })
  $('.ld-nai-history-toggle').addEventListener('click', () => {
    const box = $('.ld-nai-history')
    box.classList.toggle('ld-collapsed')
    $('.ld-nai-caret').textContent = box.classList.contains('ld-collapsed') ? '◂' : '▸'
    try { localStorage.setItem(NAI_HISTORY_KEY, box.classList.contains('ld-collapsed') ? '1' : '0') } catch { /* best effort */ }
  })
  // Generate: the regular Studio generation, with this layout's button busy.
  async function naiGenerate(extra = null) {
    if (busy) return
    const button = $('.ld-nai-generate')
    button.disabled = true
    const label = button.textContent
    button.textContent = extra ? 'Enhancing…' : 'Generating…'
    setStatus('.ld-nai-status', '')
    try { await doGenerate(extra) }
    finally {
      button.disabled = false; button.textContent = label
      naiSelected = selectedOutputUrl || naiSelected
      $('.ld-nai-seed').value = $('.ld-seed').value
      renderNaiStudio()
    }
  }
  $('.ld-nai-generate').addEventListener('click', () => naiGenerate())
  $('.ld-nai-prompt').addEventListener('keydown', event => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); naiGenerate() } })
  // Picture actions.
  $('.ld-nai-compare').addEventListener('click', async () => {
    const item = naiCurrent()
    if (!item || busy) return
    const partner = naiComparisonPartner(item)
    if (partner) {
      naiSelected = partner.image.url
      renderNaiStage()
      return
    }
    if (!item.entry.compareFromCfg || !window.confirm(
      `Generate one V5 Full picture with CFG 5 instead of ${item.entry.compareFromCfg}?\n\n` +
      'The original prompt, seed and other settings stay the same. The copy goes to History. Your chat and presets stay unchanged.\n\n' +
      (history.length >= 80 ? 'History is full. The oldest entry will drop out and its image may be deleted if unused.\n\n' : '') +
      'This fits normal Opus limits. Lumi cannot verify your plan or the Anlas price.')) return
    busy = true
    const button = $('.ld-nai-generate')
    button.disabled = true
    setStatus('.ld-nai-status', 'Generating the CFG 5 comparison…')
    try {
      const res = await call('compare_novelai_guidance', { imageUrl: item.image.url }, 630000)
      history = res.history
      naiSelected = selectedOutputUrl = res.entry.images[0].url
      renderHistory()
      setStatus('.ld-nai-status', 'Comparison saved. Switch between the two pictures below the image.', 'good')
    } catch (error) {
      setStatus('.ld-nai-status', error.message, 'err')
    } finally {
      busy = false
      button.disabled = false
    }
  })
  $('.ld-nai-img').addEventListener('click', () => { if (naiSelected) openLightbox(naiSelected) })
  $('.ld-nai-open').addEventListener('click', () => { if (naiSelected) openLightbox(naiSelected) })
  $('.ld-nai-use-seed').addEventListener('click', () => {
    const item = naiCurrent(); const seed = item && item.entry && item.entry.seed
    if (seed === undefined || seed === 'random') return
    $('.ld-nai-seed').value = seed; naiSet('.ld-seed', String(seed)); naiSummary()
    setStatus('.ld-nai-status', 'Seed ' + seed + ' will be used for the next picture.', 'good')
  })
  $('.ld-nai-use-prompt').addEventListener('click', () => {
    const item = naiCurrent(); if (!item || !item.entry) return
    $('.ld-nai-prompt').value = item.entry.prompt || ''
    naiSet('.ld-prompt', $('.ld-nai-prompt').value, ['input'])
    // 1.41.2: the undesired prompt comes along too, when the picture saved one.
    const hasNegative = typeof item.entry.negativePrompt === 'string'
    if (hasNegative) {
      $('.ld-nai-negative').value = item.entry.negativePrompt
      naiSet('.ld-negative', item.entry.negativePrompt, ['input'])
    }
    setStatus('.ld-nai-status', hasNegative ? 'Loaded this picture’s prompt and undesired content.' : 'Loaded this picture’s prompt. It has no saved undesired content.', 'good')
  })
  $('.ld-nai-to-chat').addEventListener('click', () => { const item = naiCurrent(); if (item) appendToChat(item.image, item.entry) })
  {
    let armed = 0
    $('.ld-nai-delete').addEventListener('click', async () => {
      const item = naiCurrent(); if (!item) return
      const button = $('.ld-nai-delete')
      if (!armed) { button.textContent = 'Really delete?'; armed = setTimeout(() => { armed = 0; button.textContent = 'Delete' }, 3000); return }
      clearTimeout(armed); armed = 0; button.textContent = 'Delete'
      const items = naiItems(); const at = items.findIndex(x => x.image.url === item.image.url)
      try {
        const res = await call('delete_image', { imageUrl: item.image.url, imageId: item.image.id })
        history = res.history
        const next = items[at + 1] || items[at - 1]
        naiSelected = next ? next.image.url : null
        renderHistory()
      } catch (error) { setStatus('.ld-nai-status', error.message, 'err') }
    })
  }
  // Enhance: redraw the picture from itself, as on NovelAI's page.
  const naiEnh = { scale: 1, strength: 0.5 }
  $('.ld-nai-enhance-btn').addEventListener('click', () => { const box = $('.ld-nai-enhance'); box.style.display = box.style.display === 'none' ? 'flex' : 'none' })
  $('.ld-nai-enh-cancel').addEventListener('click', () => { $('.ld-nai-enhance').style.display = 'none' })
  for (const b of dom.queryAll('.ld-nai-enh-size')) b.addEventListener('click', () => { naiEnh.scale = Number(b.dataset.scale); for (const o of dom.queryAll('.ld-nai-enh-size')) o.classList.toggle('ld-active', o === b) })
  for (const b of dom.queryAll('.ld-nai-enh-str')) b.addEventListener('click', () => { naiEnh.strength = Number(b.dataset.strength); for (const o of dom.queryAll('.ld-nai-enh-str')) o.classList.toggle('ld-active', o === b) })
  function naiPictureData(url, width, height) {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
          canvas.getContext('2d').drawImage(img, 0, 0, width, height)
          resolve(canvas.toDataURL('image/png').replace(/^data:[^,]*,/, ''))
        } catch (error) { reject(error) }
      }
      img.onerror = () => reject(new Error('The picture could not be loaded for enhancing.'))
      img.src = url
    })
  }
  $('.ld-nai-enh-run').addEventListener('click', async () => {
    const item = naiCurrent(); if (!item) return
    const cfg = item.entry && item.entry.recipe && item.entry.recipe.config || {}
    const img = $('.ld-nai-img')
    let w = Number(cfg.width) || img.naturalWidth || 1024, h = Number(cfg.height) || img.naturalHeight || 1024
    w = Math.round(w * naiEnh.scale / 64) * 64; h = Math.round(h * naiEnh.scale / 64) * 64
    $('.ld-nai-enhance').style.display = 'none'
    setStatus('.ld-nai-status', 'Preparing the picture…')
    let data
    try { data = await naiPictureData(item.image.url, w, h) } catch (error) { setStatus('.ld-nai-status', error.message, 'err'); return }
    const prompt = item.entry && item.entry.prompt || $('.ld-nai-prompt').value
    setStatus('.ld-nai-status', '')
    await naiGenerate({ enhance: { image: data, strength: naiEnh.strength, noise: 0.1, sourceUrl: item.image.url }, prompt, width: w, height: h })
  })
  if (naiWanted) { naiOn = false; setNaiLayout(true) }

  async function doGenerate(enhanceRequest = null) {
    if (busy) return
    try { draftConfig = readDraftConfigFromControls() }
    catch (error) { setStatus('.ld-gen-status', error.message, 'err'); return }
    if (!draftConfig) {
      setStatus('.ld-gen-status', 'No workspace settings yet — choose a preset or press Sync.', 'err')
      return
    }
    if (!draftConfig.model && usesNano(draftConfig)) {
      setStatus('.ld-gen-status', 'Choose a NanoGPT model first, for example fal-ai/moss-image.', 'err')
      return
    }
    if (!draftConfig.model && usesSwarm(draftConfig)) {
      setStatus('.ld-gen-status', 'Choose a SwarmUI model or load a SwarmUI preset first.', 'err')
      return
    }
    if (!draftConfig.model) {
      setStatus('.ld-gen-status', 'No model set — Draw Things will use whatever is selected in its own UI.')
    }
    busy = true
    const btn = $('[data-act="generate"]')
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="ld-spin">◌</span> Generating…' }
    setStatus('.ld-gen-status', 'Sent to ' + rendererName(draftConfig) + ' — hold tight…')
    try {
      const bundle = currentDraftBundle()
      const seedRaw = enhanceRequest ? '' : $('.ld-seed').value
      if (enhanceRequest) Object.assign(bundle.config, { width: enhanceRequest.width, height: enhanceRequest.height, novelaiEnhance: true })
      const res = await call('generate', {
        chatId: activeChatIdFromCtx() || '',
        prompt: enhanceRequest ? enhanceRequest.prompt : $('.ld-prompt').value,
        ...(enhanceRequest ? { enhance: enhanceRequest.enhance } : {}),
        // Studio is fully isolated. Add any quality tags, subjects, or other
        // prompt text manually in the prompt field when you want them.
        negativePrompt: bundle.negativePrompt,
        seed: seedRaw === '' ? undefined : Number(seedRaw),
        config: bundle.config,
        extra: null,
      }, usesSwarm(bundle.config) ? 900000 : 630000)
      history = res.history
      selectedOutputUrl = res.entry && res.entry.images && res.entry.images[0] ? res.entry.images[0].url : null
      renderHistory()
      const secs = (res.entry.durationMs / 1000).toFixed(1)
      setStatus('.ld-gen-status', `Done in ${secs}s · ${res.entry.model} · seed ${res.entry.seed}. Saved to your image library.`, 'good')
      const ab = $('[data-act="append-last"]')
      if (ab) ab.style.display = ''
    } catch (e) {
      setStatus('.ld-gen-status', e.message, 'err')
    } finally {
      busy = false
      if (btn) { btn.disabled = false; btn.textContent = 'Generate with workspace' }
    }
  }

  // ------------------------------------------------------------------ wiring
  // Draggable launcher: drag to move (position persists), tap to toggle.
  const POS_KEY = 'lumidraw_launcher_pos'
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)) }
  function applyPos(x, y) {
    x = clamp(x, 4, window.innerWidth - launcher.offsetWidth - 4)
    y = clamp(y, 4, window.innerHeight - launcher.offsetHeight - 4)
    launcher.style.left = x + 'px'
    launcher.style.top = y + 'px'
    launcher.style.right = 'auto'
    launcher.style.bottom = 'auto'
    return { x, y }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(POS_KEY) || 'null')
    if (saved && Number.isFinite(saved.x)) applyPos(saved.x, saved.y)
  } catch { /* default CSS position */ }

  function placePanel() {
    if (panel.classList.contains('ld-fullscreen')) return
    const r = launcher.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const spaceAbove = r.top - 16
    const spaceBelow = vh - r.bottom - 16
    // Open on whichever side has more room, and never let the panel exceed it.
    const openAbove = spaceAbove >= spaceBelow
    const maxH = Math.min(820, Math.max(320, (openAbove ? spaceAbove : spaceBelow) - 4))
    panel.style.maxHeight = maxH + 'px'
    const pw = panel.offsetWidth || 1180
    const ph = Math.min(panel.offsetHeight || 500, maxH)
    const left = clamp(r.right - pw, 8, vw - pw - 8)
    const top = openAbove
      ? clamp(r.top - ph - 10, 8, vh - ph - 8)
      : clamp(r.bottom + 10, 8, vh - ph - 8)
    panel.style.left = left + 'px'
    panel.style.top = top + 'px'
    panel.style.right = 'auto'
    panel.style.bottom = 'auto'
  }

  // Phones: the on-screen keyboard covers the bottom of the screen without
  // shrinking it, so a box being typed into ended up under the keyboard. While
  // typing, the panel is fitted to the part of the screen still visible.
  function fitPanelToKeyboard() {
    const vv = window.visualViewport
    if (!vv) return
    const active = document.activeElement
    const typing = panel.classList.contains('ld-open') && active && panel.contains(active) &&
      (active.tagName === 'TEXTAREA' || (active.tagName === 'INPUT' && !/^(?:checkbox|radio|button|range|file|submit)$/i.test(active.type || '')))
    const keyboardUp = window.innerHeight - vv.height > 120
    if (typing && keyboardUp) {
      const top = Math.round(vv.offsetTop + 4), height = Math.round(vv.height - 8)
      panel.classList.add('ld-keyboard-fit')
      panel.style.setProperty('top', top + 'px', 'important')
      panel.style.setProperty('bottom', 'auto', 'important')
      panel.style.setProperty('height', height + 'px', 'important')
      panel.style.setProperty('max-height', height + 'px', 'important')
      requestAnimationFrame(() => { try { active.scrollIntoView({ block: 'center' }) } catch { /* ok */ } })
    } else if (panel.classList.contains('ld-keyboard-fit')) {
      panel.classList.remove('ld-keyboard-fit')
      for (const key of ['top', 'bottom', 'height', 'max-height']) panel.style.removeProperty(key)
      if (panel.classList.contains('ld-open') && !panel.classList.contains('ld-fullscreen')) placePanel()
    }
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fitPanelToKeyboard)
    window.visualViewport.addEventListener('scroll', fitPanelToKeyboard)
  }
  panel.addEventListener('focusin', () => setTimeout(fitPanelToKeyboard, 350))
  panel.addEventListener('focusout', () => setTimeout(fitPanelToKeyboard, 350))

  function toggleStudioPanel() {
    panel.classList.toggle('ld-open')
    if (panel.classList.contains('ld-open')) {
      closePicturesSheet()
      placePanel()
      document.body.classList.toggle('ld-fullscreen-lock', panel.classList.contains('ld-fullscreen'))
      if (!initialized) tryInit()
    } else {
      document.body.classList.remove('ld-fullscreen-lock')
    }
  }

  let drag = null
  launcher.addEventListener('pointerdown', (e) => {
    const r = launcher.getBoundingClientRect()
    const hit = e.target && e.target.closest ? e.target.closest('.ld-dock-btn') : null
    drag = { sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, moved: false, hit }
    if (launcher.setPointerCapture) { try { launcher.setPointerCapture(e.pointerId) } catch { /* ok */ } }
  })
  launcher.addEventListener('pointermove', (e) => {
    if (!drag) return
    const dx = e.clientX - drag.sx
    const dy = e.clientY - drag.sy
    if (!drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true
    if (drag.moved) {
      const p = applyPos(drag.ox + dx, drag.oy + dy)
      drag.last = p
      if (panel.classList.contains('ld-open')) placePanel()
      placeDockExtras()
    }
  })
  // A tap is decided by the button the finger went down on: pointer capture
  // sends the click to the bar itself, so buttons never see pointer clicks.
  launcher.addEventListener('pointerup', () => {
    if (!drag) return
    const { moved, hit, last } = drag
    drag = null
    if (moved) {
      try { localStorage.setItem(POS_KEY, JSON.stringify(last)) } catch { /* ok */ }
      return
    }
    if (!hit || hit.disabled) return
    if (hit.classList.contains('ld-launcher')) toggleStudioPanel()
    else if (hit.classList.contains('ld-pics-btn')) togglePicturesSheet()
    else if (hit.classList.contains('ld-paste-btn')) togglePasteSheet()
    else if (hit.classList.contains('ld-drawnow')) startDrawNow()
  })
  launcher.addEventListener('pointercancel', () => { drag = null })
  // ---------- Draw now (the small button on the widget)
  // It calls runStoryScan — the exact function behind Story → Scan latest — so it
  // always uses the selected mode and pipeline (simple or 1.8, Direct or Parser).
  // There is deliberately no second generate path to fall out of step.
  // The preview card and the note sit above the bar (below it when the bar is
  // near the top), right-aligned with it, the note beyond the card.
  function placeDockExtras() {
    const r = launcher.getBoundingClientRect()
    if (!r.width) return
    const above = r.top > window.innerHeight / 2
    let edge = above ? r.top - 8 : r.bottom + 8
    const card = previewCard
    if (card && !card.hidden) {
      const w = card.offsetWidth || 128, h = card.offsetHeight || 128
      card.style.left = clamp(r.right - w, 4, window.innerWidth - w - 4) + 'px'
      const top = clamp(above ? edge - h : edge, 4, window.innerHeight - h - 4)
      card.style.top = top + 'px'
      edge = above ? top - 8 : top + h + 8
    }
    const note = $('.ld-drawnow-note')
    if (note && !note.hidden) {
      const w = note.offsetWidth || 220, h = note.offsetHeight || 32
      note.style.left = clamp(r.right - w, 4, window.innerWidth - w - 4) + 'px'
      note.style.top = clamp(above ? edge - h : edge, 4, window.innerHeight - h - 4) + 'px'
    }
    if (typeof placePicturesSheet === 'function') placePicturesSheet()
    if (typeof placePasteSheet === 'function') placePasteSheet()
  }
  const placeDrawNow = placeDockExtras
  function placeDrawNowNote() { placeDockExtras() }
  let drawNowNoteTimer = null
  function showDrawNowNote(text, ms = 6000) {
    const note = $('.ld-drawnow-note')
    if (!note) return
    note.textContent = String(text || '').slice(0, 220)
    note.hidden = false
    placeDrawNowNote()
    if (drawNowNoteTimer) clearTimeout(drawNowNoteTimer)
    drawNowNoteTimer = setTimeout(() => { note.hidden = true; drawNowNoteTimer = null }, ms)
  }
  function drawNowModeProblem() {
    const mode = selectedStoryMode()
    if (mode === 'parser' || mode === 'direct') return ''
    if (mode === 'inline') return 'Inline mode: the story model asks for pictures itself. Switch the mode to Direct or Parser (Story → When to draw) to draw on demand.'
    return 'Story pictures are off. Pick a mode in Story → When to draw.'
  }
  const drawNowButton = $('.ld-drawnow')
  async function startDrawNow() {
      if (drawNowButton.disabled) return
      if (!initialized) {
        showDrawNowNote('Loading Lumi Studio…', 3000)
        if (!(await tryInit())) { showDrawNowNote('Lumi Studio is still loading. Try again in a moment.'); return }
      }
      const problem = drawNowModeProblem()
      if (problem) { showDrawNowNote(problem, 7000); return }
      drawNowButton.dataset.started = '1'
      showDrawNowNote(promptOnlyOn ? 'Writing a prompt for the latest story message…' : 'Drawing the latest story message…', 4000)
      // force: a button press always makes a new picture, even for a message
      // that already has one.
      runStoryScan(null, 'the latest story message', true)
  }
  if (drawNowButton) {
    drawNowButton.addEventListener('click', (event) => { if (event.detail === 0) startDrawNow() })
    window.addEventListener('resize', placeDrawNow)
    if (typeof ResizeObserver === 'function') new ResizeObserver(placeDrawNow).observe(launcher)
    new MutationObserver(placeDrawNow).observe(launcher, { attributes: true, attributeFilter: ['style', 'class'] })
    requestAnimationFrame(placeDrawNow)
  }

  // ---------- Prompt only (the clipboard button on the widget)
  // For pictures LS cannot make itself: Draw now writes the prompt, you make the
  // picture in Draw Things+, then paste it here and LS places it in the chat.
  let promptOnlyOn = false
  let pastePending = []
  let pastePicked = ''
  const pasteDone = new Map()
  function showPromptOnly(on) {
    promptOnlyOn = !!on
    const button = $('.ld-paste-btn'), toggle = $('.ld-paste-toggle')
    if (button) { button.classList.toggle('ld-on', promptOnlyOn); button.setAttribute('aria-pressed', String(promptOnlyOn)) }
    if (toggle) toggle.checked = promptOnlyOn
    if (drawNowButton) {
      drawNowButton.classList.toggle('ld-prompt-mode', promptOnlyOn)
      drawNowButton.title = promptOnlyOn ? 'Get a prompt for Draw Things+' : 'Draw now'
    }
  }
  function placePasteSheet() {
    const sheet = $('.ld-paste')
    if (!sheet || sheet.hidden) return
    const r = launcher.getBoundingClientRect()
    const w = sheet.offsetWidth || 440, h = sheet.offsetHeight || 400
    const above = r.top > window.innerHeight / 2
    sheet.style.left = clamp(r.right - w, 8, window.innerWidth - w - 8) + 'px'
    sheet.style.top = clamp(above ? r.top - h - 10 : r.bottom + 10, 8, window.innerHeight - h - 8) + 'px'
  }
  function closePasteSheet() { const sheet = $('.ld-paste'); if (sheet) sheet.hidden = true }
  async function togglePasteSheet(forceOpen = false) {
    const sheet = $('.ld-paste')
    if (!sheet) return
    if (!sheet.hidden && !forceOpen) { closePasteSheet(); return }
    closePicturesSheet()
    if (panel.classList.contains('ld-open')) toggleStudioPanel()
    sheet.hidden = false
    renderPastePrompts()
    placePasteSheet()
    if (!initialized && !(await tryInit())) return
    try {
      const res = await call('paste_list', {}, 15000)
      pastePending = Array.isArray(res.pending) ? res.pending : []
      showPromptOnly(res.promptOnly === true)
    } catch (error) { /* the list stays as it was */ }
    renderPastePrompts()
    placePasteSheet()
  }
  function receivePastePrompts(payload) {
    pastePending = Array.isArray(payload.pending) ? payload.pending : pastePending
    const fresh = Array.isArray(payload.fresh) ? payload.fresh : []
    if (fresh.length) pastePicked = fresh[0]
    if (fresh.length || !$('.ld-paste').hidden) togglePasteSheet(true)
  }
  function pasteCopy(text, button) {
    const done = () => { const old = button.textContent; button.textContent = 'Copied ✓'; setTimeout(() => { button.textContent = old }, 1400) }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => fallback())
    else fallback()
    function fallback() {
      const area = document.createElement('textarea'); area.value = text; area.style.position = 'fixed'; area.style.opacity = '0'
      document.body.appendChild(area); area.select()
      try { document.execCommand('copy'); done() } catch { button.textContent = 'Select and copy by hand' }
      area.remove()
    }
  }
  function renderPastePrompts() {
    const list = $('.ld-paste-list'), empty = $('.ld-paste-empty'), count = $('.ld-paste-count')
    if (!list) return
    list.replaceChildren()
    const chatId = activeChatIdFromCtx() || ''
    const shown = pastePending.filter(item => !chatId || !item.chatId || item.chatId === chatId)
    if (count) count.textContent = shown.length ? `${shown.length} waiting for a picture` : ''
    empty.hidden = !!shown.length
    empty.textContent = promptOnlyOn ? 'Press Draw now and the prompt will show up here.' : 'Turn this on, then press Draw now.'
    if (shown.length && !shown.some(item => item.id === pastePicked)) pastePicked = shown[0].id
    for (const item of shown) {
      const card = document.createElement('div')
      card.className = 'ld-paste-card' + (item.id === pastePicked ? ' ld-picked' : '')
      card.dataset.id = item.id
      const summary = document.createElement('div'); summary.className = 'ld-paste-summary'; summary.textContent = item.summary || 'Story picture'
      const meta = document.createElement('div'); meta.className = 'ld-paste-meta'
      meta.textContent = [`${item.width} × ${item.height}`, item.steps ? `${item.steps} steps` : '', item.cfg ? `CFG ${item.cfg}` : '', item.shift ? `shift ${item.shift}` : '', item.rating || ''].filter(Boolean).join(' · ')
      card.append(summary, meta)
      for (const [label, text, short] of [['Prompt', item.prompt, false], ['Negative prompt', item.negativePrompt, true]]) {
        if (!text) continue
        const row = document.createElement('div'); row.className = 'ld-paste-label'
        const name = document.createElement('span'); name.textContent = label
        const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'ld-pics-go'; copy.textContent = 'Copy'
        copy.addEventListener('click', () => pasteCopy(text, copy))
        row.append(name, copy)
        const area = document.createElement('textarea'); area.readOnly = true; area.className = 'ld-paste-text' + (short ? ' ld-short' : ''); area.value = text
        card.append(row, area)
      }
      const drop = document.createElement('div'); drop.className = 'ld-paste-drop'; drop.tabIndex = 0
      drop.textContent = 'Click here, then paste the picture (⌘V) — or drop the file here'
      drop.addEventListener('click', () => pickPasteCard(item.id, drop))
      drop.addEventListener('focus', () => pickPasteCard(item.id))
      drop.addEventListener('dragover', (event) => { event.preventDefault(); drop.classList.add('ld-over') })
      drop.addEventListener('dragleave', () => drop.classList.remove('ld-over'))
      drop.addEventListener('drop', (event) => {
        event.preventDefault(); drop.classList.remove('ld-over')
        const file = pictureFileFrom(event.dataTransfer && event.dataTransfer.files)
        if (file) addPastePicture(item.id, file)
        else {
          const types = clipboardTypesText(event.dataTransfer && [...event.dataTransfer.types])
          const status = drop.parentElement && drop.parentElement.querySelector('.ld-paste-status')
          if (status) { status.className = 'ld-paste-status ld-err'; status.textContent = `That drop had no picture file in it (it had: ${types}). Save the picture from Draw Things first, then drop the saved file here.` }
        }
      })
      const actions = document.createElement('div'); actions.className = 'ld-paste-row'
      // Reads the clipboard directly. Waits for a picture copied on another
      // Apple device (Universal Clipboard), which ⌘V often misses.
      const pasteBtn = document.createElement('button'); pasteBtn.type = 'button'; pasteBtn.className = 'ld-pics-go'; pasteBtn.textContent = 'Paste picture'
      pasteBtn.addEventListener('click', () => { pickPasteCard(item.id); pasteFromClipboard(item.id) })
      const choose = document.createElement('button'); choose.type = 'button'; choose.className = 'ld-pics-go'; choose.textContent = 'Choose file'
      choose.addEventListener('click', () => { pickPasteCard(item.id); const input = $('.ld-paste-file'); input.value = ''; input.click() })
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'ld-pics-go'; remove.textContent = 'Remove'
      remove.addEventListener('click', async () => {
        try { const res = await call('paste_dismiss', { id: item.id }, 15000); pastePending = res.pending || [] } catch { /* ignore */ }
        renderPastePrompts()
      })
      actions.append(pasteBtn, choose, remove)
      const status = document.createElement('div'); status.className = 'ld-paste-status'
      const done = pasteDone.get(item.id)
      if (done) { status.textContent = done.text; status.classList.add(done.ok ? 'ld-good' : 'ld-err') }
      card.append(drop, actions, status)
      list.appendChild(card)
    }
  }
  // A picture can arrive as a file with a proper image type, or (dragged or
  // pasted from some Mac apps) with no type at all but a picture's name.
  const PICTURE_NAME_RE = /\.(?:png|jpe?g|webp|gif|bmp|tiff?|heic|heif)$/i
  function pictureFileFrom(files) {
    return [...(files || [])].find(f => f && (/^image\//.test(f.type || '') || (!f.type && PICTURE_NAME_RE.test(f.name || '')))) || null
  }
  // What the clipboard actually held, in a few words, for the error message.
  function clipboardTypesText(types) {
    const list = [...new Set((types || []).map(t => String(t || '').trim()).filter(Boolean))]
    return list.length ? list.slice(0, 6).join(', ') : 'nothing'
  }
  function pickPasteCard(id, focusNode) {
    pastePicked = id
    for (const card of document.querySelectorAll('.ld-paste-card')) card.classList.toggle('ld-picked', card.dataset.id === id)
    if (focusNode && document.activeElement !== focusNode) focusNode.focus()
  }
  async function pasteFromClipboard(id) {
    const card = document.querySelector(`.ld-paste-card[data-id="${CSS.escape(id)}"]`)
    const status = card && card.querySelector('.ld-paste-status')
    const say = (text, kind = '') => { if (status) { status.className = 'ld-paste-status' + (kind ? ' ld-' + kind : ''); status.textContent = text } }
    if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
      say('This browser can’t read pictures from the clipboard. Click the dashed box and press ⌘V, or use Choose file.', 'err'); return
    }
    say('Reading the clipboard… (a picture from your iPhone can take a few seconds)')
    try {
      const items = await navigator.clipboard.read()
      const seen = []
      for (const entry of items) {
        seen.push(...entry.types)
        const type = entry.types.find(t => /^(?:web )?image\//.test(t))
        if (!type) continue
        const blob = await entry.getType(type)
        const plain = type.replace(/^web /, '')
        await addPastePicture(id, new File([blob], 'pasted.' + (plain.split('/')[1] || 'png'), { type: blob.type || plain }))
        return
      }
      console.log('[Lumi Studio] Paste picture: clipboard held', seen)
      say(`No picture on the clipboard (it had: ${clipboardTypesText(seen)}). Copy the picture again, wait a moment, then press Paste picture. If it keeps failing, save it from Draw Things and use Choose file.`, 'err')
    } catch (error) {
      const why = `${error && error.name ? error.name + ': ' : ''}${error && error.message || error}`
      console.log('[Lumi Studio] Paste picture failed:', why)
      say(/denied|permission|not allowed|NotAllowed/i.test(why)
        ? `The browser blocked reading the clipboard (${why}). Allow clipboard access for this site in the browser's site settings, or click the dashed box and press ⌘V.`
        : 'Could not read the clipboard: ' + why, 'err')
    }
  }
  function readPictureFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onerror = () => reject(new Error('Could not read that picture.'))
      reader.onload = () => {
        const url = String(reader.result || '')
        const img = new Image()
        img.onload = () => {
          // Very large files are re-saved as JPEG so they travel to the server quickly.
          // HEIC or TIFF from an iPhone or the Mac clipboard: re-save as PNG.
          if (!/^image\/(?:png|jpeg|webp)$/.test(file.type || '') && file.size <= 6 * 1024 * 1024) {
            const canvas = document.createElement('canvas'); canvas.width = img.naturalWidth; canvas.height = img.naturalHeight
            canvas.getContext('2d').drawImage(img, 0, 0)
            resolve({ data: canvas.toDataURL('image/png'), width: img.naturalWidth, height: img.naturalHeight })
          } else if (file.size > 6 * 1024 * 1024) {
            const canvas = document.createElement('canvas'); canvas.width = img.naturalWidth; canvas.height = img.naturalHeight
            canvas.getContext('2d').drawImage(img, 0, 0)
            resolve({ data: canvas.toDataURL('image/jpeg', 0.92), width: img.naturalWidth, height: img.naturalHeight })
          } else resolve({ data: url, width: img.naturalWidth, height: img.naturalHeight })
        }
        img.onerror = () => reject(new Error('That file is not a picture this browser can open.'))
        img.src = url
      }
      reader.readAsDataURL(file)
    })
  }
  async function addPastePicture(id, file) {
    const card = document.querySelector(`.ld-paste-card[data-id="${CSS.escape(id)}"]`)
    const status = card && card.querySelector('.ld-paste-status')
    if (status) { status.className = 'ld-paste-status'; status.textContent = 'Adding the picture to the chat…' }
    try {
      const picture = await readPictureFile(file)
      const res = await call('paste_add', { id, data: picture.data, width: picture.width, height: picture.height, app: 'Draw Things+' }, 120000)
      pastePending = res.pending || pastePending.filter(item => item.id !== id)
      pasteDone.set(id, { ok: true, text: 'Added to the chat ✓' })
      const chatId = activeChatIdFromCtx()
      if (chatId) await refreshImagePlacements(chatId).catch(() => {})
      showDrawNowNote('Picture added to the chat ✓', 3500)
      if (res.entry) { history = [res.entry, ...(history || []).filter(h => h !== res.entry)]; renderHistory() }
    } catch (error) {
      pasteDone.set(id, { ok: false, text: error.message })
      if (status) { status.className = 'ld-paste-status ld-err'; status.textContent = error.message }
      return
    }
    renderPastePrompts()
  }
  $('.ld-paste-close').addEventListener('click', closePasteSheet)
  $('.ld-paste-toggle').addEventListener('change', async (event) => {
    const on = event.target.checked
    showPromptOnly(on)
    renderPastePrompts()
    try { const res = await call('save_settings', { promptOnly: on }); if (res && res.settings) settings = res.settings }
    catch (error) { showPromptOnly(!on); showDrawNowNote(error.message) }
  })
  $('.ld-paste-file').addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0]
    if (file && pastePicked) addPastePicture(pastePicked, file)
  })
  document.addEventListener('paste', (event) => {
    const sheet = $('.ld-paste')
    if (!sheet || sheet.hidden || !pastePicked) return
    const items = [...(event.clipboardData && event.clipboardData.items || [])]
    const imageItem = items.find(item => item.kind === 'file' && /^image\//.test(item.type))
    const file = (imageItem && imageItem.getAsFile()) || pictureFileFrom(event.clipboardData && event.clipboardData.files)
    if (!file) {
      // Typing in a text box: leave ordinary text pastes alone.
      const typing = event.target && event.target.closest && event.target.closest('input, textarea, [contenteditable="true"]')
      if (typing) return
      const types = clipboardTypesText(items.map(item => item.type))
      console.log('[Lumi Studio] ⌘V paste held no picture:', types)
      const card = document.querySelector(`.ld-paste-card[data-id="${CSS.escape(pastePicked)}"] .ld-paste-status`)
      if (card) {
        card.className = 'ld-paste-status ld-err'
        card.textContent = `No picture arrived (the clipboard had: ${types}). Press Paste picture instead, or save the picture from Draw Things and use Choose file.`
      }
      return
    }
    event.preventDefault()
    addPastePicture(pastePicked, file)
  })

  // ---------- This chat's pictures (the middle button on the widget)
  // Every picture LS placed in the open chat that is still there, newest message
  // first. "Go to message" closes LS and scrolls the chat to that message.
  let picturesSeq = 0
  function closePicturesSheet() {
    const sheet = $('.ld-pics')
    if (sheet && !sheet.hidden) { sheet.hidden = true; picturesSeq++ }
  }
  function placePicturesSheet() {
    const sheet = $('.ld-pics')
    if (!sheet || sheet.hidden) return
    const r = launcher.getBoundingClientRect()
    const w = sheet.offsetWidth || 440, h = sheet.offsetHeight || 400
    const above = r.top > window.innerHeight / 2
    sheet.style.left = clamp(r.right - w, 8, window.innerWidth - w - 8) + 'px'
    sheet.style.top = clamp(above ? r.top - h - 10 : r.bottom + 10, 8, window.innerHeight - h - 8) + 'px'
  }
  async function togglePicturesSheet() {
    const sheet = $('.ld-pics')
    if (!sheet) return
    if (!sheet.hidden) { closePicturesSheet(); return }
    if (panel.classList.contains('ld-open')) toggleStudioPanel()
    sheet.hidden = false
    renderPictures(null, 'Loading this chat’s pictures…')
    placePicturesSheet()
    const seq = ++picturesSeq
    if (!initialized && !(await tryInit())) {
      if (seq === picturesSeq) renderPictures([], 'Lumi Studio is still loading. Try again in a moment.')
      return
    }
    try {
      const res = await call('chat_pictures', { chatId: activeChatIdFromCtx() || '' }, 30000)
      if (seq !== picturesSeq || sheet.hidden) return
      renderPictures(Array.isArray(res.pictures) ? res.pictures : [], res.chatId ? 'No pictures in this chat yet.' : 'Open a chat first.')
    } catch (error) {
      if (seq === picturesSeq) renderPictures([], error.message)
    }
    placePicturesSheet()
  }
  function renderPictures(items, emptyText) {
    const grid = $('.ld-pics-grid'), empty = $('.ld-pics-empty'), count = $('.ld-pics-count')
    if (!grid || !empty || !count) return
    grid.replaceChildren()
    const list = items || []
    count.textContent = items ? (list.length === 1 ? '1 picture' : `${list.length} pictures`) : ''
    empty.hidden = list.length > 0
    empty.textContent = emptyText || ''
    for (const item of list) {
      const tile = document.createElement('div')
      tile.className = 'ld-pics-tile'
      const thumb = document.createElement('button')
      thumb.type = 'button'
      thumb.className = 'ld-pics-thumb'
      thumb.title = 'Open this picture'
      const img = document.createElement('img')
      img.alt = item.alt || 'Picture'
      img.loading = 'lazy'
      img.decoding = 'async'
      setThumbSource(img, item.url)
      thumb.appendChild(img)
      thumb.addEventListener('click', () => openPictureFromSheet(item))
      const go = document.createElement('button')
      go.type = 'button'
      go.className = 'ld-pics-go'
      go.textContent = 'Go to message'
      go.addEventListener('click', () => { goToPictureMessage(item) })
      tile.append(thumb, go)
      if (Number(item.index) >= 0) {
        const label = document.createElement('div')
        label.className = 'ld-pics-msg'
        label.textContent = `Message ${Number(item.index) + 1}`
        tile.appendChild(label)
      }
      grid.appendChild(tile)
    }
  }
  function openPictureFromSheet(item) {
    const opened = findHistoryImage(item.url) ? openLightbox(item.url) : openLightboxForChatOnly(item.url)
    if (opened) {
      clickedChatImageUrl = item.url
      clickedChatPlacementId = String(item.placementId || '')
    }
  }
  // Lumiverse keeps only part of a long chat loaded, and extensions cannot load
  // more or scroll its list. Its own Find in chat can: searching a few words that
  // only that message contains loads the older history and glides there. So LS
  // opens Find, searches those words, waits for the message, and closes Find.
  const pause = (ms) => new Promise(resolve => setTimeout(resolve, ms))
  async function waitFor(check, ms) {
    const until = Date.now() + ms
    for (;;) {
      const value = check()
      if (value || Date.now() > until) return value || null
      await pause(80)
    }
  }
  function findBarInput() {
    return document.querySelector('[data-component="ChatFindBar"] input')
  }
  async function jumpWithLumiverseFind(messageId, words) {
    if (!words) return null
    let input = findBarInput()
    if (!input) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code: 'KeyF', ctrlKey: true, bubbles: true, cancelable: true }))
      input = await waitFor(findBarInput, 1500)
    }
    if (!input) return null
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setValue.call(input, words)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    let element = await waitFor(() => findMountedMessageElement(messageId), 8000)
    // The same words can turn up in an earlier message; Enter moves to the next match.
    for (let step = 0; !element && step < 4 && findBarInput(); step++) {
      findBarInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      element = await waitFor(() => findMountedMessageElement(messageId), 3000)
    }
    // Let Lumiverse finish its glide before Find closes.
    await pause(900)
    const bar = findBarInput()
    if (bar) {
      bar.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      bar.blur()
    }
    return findMountedMessageElement(messageId) || element
  }
  async function goToPictureMessage(item) {
    closePicturesSheet()
    if (lightbox.classList.contains('ld-open')) closeLightbox()
    if (panel.classList.contains('ld-open')) toggleStudioPanel()
    const id = String(item.messageId || '')
    const label = Number(item.index) >= 0 ? `message ${Number(item.index) + 1}` : 'that message'
    let element = findMountedMessageElement(id)
    if (!element) {
      showDrawNowNote(`Going to ${label}…`, 4000)
      element = await jumpWithLumiverseFind(id, item.snippet)
    }
    if (!element) {
      showDrawNowNote(`Couldn’t jump to ${label}. Lumiverse’s message list (in the chat’s top bar) can take you there.`, 9000)
      return
    }
    const picture = item.placementId ? element.querySelector(`[data-lumidraw-placement-id="${CSS.escape(String(item.placementId))}"]`) : null
    const target = picture || element
    try { target.scrollIntoView({ block: 'center', behavior: 'smooth' }) } catch { target.scrollIntoView() }
    target.classList.remove('ld-jump-flash')
    void target.offsetWidth
    target.classList.add('ld-jump-flash')
    setTimeout(() => target.classList.remove('ld-jump-flash'), 2400)
  }
  $('.ld-pics-close').addEventListener('click', closePicturesSheet)
  // A tap anywhere else closes the sheet, like a menu.
  function onPicturesOutsidePointer(event) {
    const sheet = $('.ld-pics')
    if (!sheet || sheet.hidden) return
    if (event.target && event.target.closest && event.target.closest('.ld-pics, .ld-dock, .ld-lightbox')) return
    closePicturesSheet()
  }
  document.addEventListener('pointerdown', onPicturesOutsidePointer, true)


  // Pointer taps are handled above; keyboard activation has no pointerdown.
  studioButton.addEventListener('click', (event) => { if (event.detail === 0) toggleStudioPanel() })
  $('.ld-pics-btn').addEventListener('click', (event) => { if (event.detail === 0) togglePicturesSheet() })
  $('.ld-paste-btn').addEventListener('click', (event) => { if (event.detail === 0) togglePasteSheet() })
  previewCard.addEventListener('click', () => { if (!panel.classList.contains('ld-open')) toggleStudioPanel() })

  // Settings was a flat scroll of five unrelated cards, where a cloud panel for a
  // feature Eric does not use sat as prominently as the Draw Things connection he
  // cannot work without.
  //
  // Sections are assigned by ATTRIBUTE, never by relocating markup. An earlier
  // attempt did move blocks and silently carried a help paragraph away from its
  // own checkbox — the kind of damage no syntax check catches and no test I could
  // write would have seen. Tagging cannot lose a control, because it never
  // touches one.
  const SETTINGS_SECTION_KEY = 'lumidraw.settingsSection'

  function setSettingsSection(name, persist = true) {
    const next = ['connection', 'advanced'].includes(name) ? name : 'connection'
    let activeTab = null
    for (const tab of dom.queryAll('.ld-settings-tab')) {
      const active = tab.getAttribute('data-settings-tab') === next
      tab.classList.toggle('ld-active', active)
      tab.setAttribute('aria-selected', String(active))
      if (active) activeTab = tab
    }
    for (const card of dom.queryAll('[data-settings-section]')) {
      card.style.display = card.getAttribute('data-settings-section') === next ? '' : 'none'
    }
    revealHorizontalItem(activeTab)
    if (persist) {
      try { localStorage.setItem(SETTINGS_SECTION_KEY, next) } catch { /* best effort */ }
    }
  }

  for (const tab of dom.queryAll('.ld-settings-tab')) {
    tab.addEventListener('click', () => setSettingsSection(tab.getAttribute('data-settings-tab')))
  }
  try { setSettingsSection(localStorage.getItem(SETTINGS_SECTION_KEY) || 'connection', false) }
  catch { setSettingsSection('connection', false) }

  for (const tab of dom.queryAll('.ld-main-tab')) {
    tab.addEventListener('click', () => setMainView(tab.getAttribute('data-tab')))
  }
  for (const tab of dom.queryAll('.ld-mobile-tab')) {
    tab.addEventListener('click', () => setMobileTab(tab.getAttribute('data-mobile-tab')))
  }
  try { setMainView(localStorage.getItem(MAIN_VIEW_KEY) || 'studio', false) } catch { setMainView('studio', false) }
  try { setMobileTab(localStorage.getItem(MOBILE_TAB_KEY) || 'create', false) } catch { setMobileTab('create', false) }

  fullscreenToggle.addEventListener('click', () => setFullscreen(!panel.classList.contains('ld-fullscreen')))
  $('.ld-min').addEventListener('click', () => {
    panel.classList.remove('ld-open')
    document.body.classList.remove('ld-fullscreen-lock')
  })
  $('.ld-lightbox-close').addEventListener('click', closeLightbox)
  $('.ld-lightbox-full-close').addEventListener('click', closeLightbox)
  $('.ld-lightbox-show-tools').addEventListener('click', () => setLightboxPictureOnly(false, true))
  $('.ld-lightbox-picture-only').addEventListener('click', () => setLightboxPictureOnly(true, true))
  $('.ld-lightbox-done').addEventListener('click', closeLightbox)
  $('.ld-lightbox-prev').addEventListener('click', () => moveLightbox(-1))
  $('.ld-lightbox-next').addEventListener('click', () => moveLightbox(1))
  $('.ld-lightbox-zoom-out').addEventListener('click', () => setLightboxZoom(lightboxScale / 1.25))
  $('.ld-lightbox-zoom-in').addEventListener('click', () => setLightboxZoom(lightboxScale * 1.25))
  $('.ld-lightbox-zoom-level').addEventListener('click', resetLightboxZoom)
  lightboxImage.addEventListener('load', resetLightboxZoom)
  lightboxImageWrap.addEventListener('wheel', (event) => {
    event.preventDefault()
    setLightboxZoom(lightboxScale * (event.deltaY < 0 ? 1.15 : (1 / 1.15)), event.clientX, event.clientY)
  }, { passive: false })
  lightboxImageWrap.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    lightboxLastPointerType = event.pointerType || ''
    lightboxGestureMoved = false
    try { lightboxImageWrap.setPointerCapture(event.pointerId) } catch { /* best effort */ }
    lightboxPointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (lightboxPointers.size === 1) {
      lightboxPanStart = { x: event.clientX, y: event.clientY, panX: lightboxPanX, panY: lightboxPanY }
      lightboxPinchStart = null
    } else if (lightboxPointers.size === 2) {
      const points = [...lightboxPointers.values()]
      lightboxPinchStart = {
        distance: Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y) || 1,
        scale: lightboxScale,
      }
      lightboxPanStart = null
    }
  })
  lightboxImageWrap.addEventListener('pointermove', (event) => {
    if (!lightboxPointers.has(event.pointerId)) return
    const previous = lightboxPointers.get(event.pointerId)
    lightboxPointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (Math.hypot(event.clientX - previous.x, event.clientY - previous.y) > 2) lightboxGestureMoved = true
    if (lightboxPointers.size >= 2 && lightboxPinchStart) {
      const points = [...lightboxPointers.values()].slice(0, 2)
      const distance = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y) || 1
      const midpointX = (points[0].x + points[1].x) / 2
      const midpointY = (points[0].y + points[1].y) / 2
      setLightboxZoom(lightboxPinchStart.scale * (distance / lightboxPinchStart.distance), midpointX, midpointY)
      return
    }
    if (lightboxPointers.size === 1 && lightboxPanStart && lightboxScale > 1) {
      lightboxPanX = lightboxPanStart.panX + (event.clientX - lightboxPanStart.x)
      lightboxPanY = lightboxPanStart.panY + (event.clientY - lightboxPanStart.y)
      applyLightboxTransform()
    }
  })
  const endLightboxPointer = (event) => {
    const wasTouch = event.pointerType === 'touch'
    const wasSingle = lightboxPointers.size === 1
    lightboxPointers.delete(event.pointerId)
    try { lightboxImageWrap.releasePointerCapture(event.pointerId) } catch { /* best effort */ }
    if (wasTouch && wasSingle && !lightboxGestureMoved) {
      const now = Date.now()
      if (now - lightboxLastTapAt < 320) {
        toggleLightboxZoom(event.clientX, event.clientY)
        lightboxLastTapAt = 0
      } else {
        lightboxLastTapAt = now
      }
    }
    if (lightboxPointers.size === 1) {
      const remaining = [...lightboxPointers.values()][0]
      lightboxPanStart = { x: remaining.x, y: remaining.y, panX: lightboxPanX, panY: lightboxPanY }
      lightboxPinchStart = null
    } else if (!lightboxPointers.size) {
      lightboxPanStart = null
      lightboxPinchStart = null
    }
  }
  lightboxImageWrap.addEventListener('pointerup', endLightboxPointer)
  lightboxImageWrap.addEventListener('pointercancel', endLightboxPointer)
  lightboxImageWrap.addEventListener('dblclick', (event) => {
    if (lightboxLastPointerType === 'touch') return
    event.preventDefault()
    toggleLightboxZoom(event.clientX, event.clientY)
  })
  $('.ld-lightbox-remove').addEventListener('click', async () => {
    const item = lightboxItems[lightboxIndex]
    if (!item) return
    const button = $('.ld-lightbox-remove')
    button.disabled = true
    button.textContent = 'Removing…'
    try {
      await call('remove_from_chat', { imageUrl: clickedChatImageUrl || item.image.url, placementId: clickedChatPlacementId || '' })
      refreshImageVisibilityForEvent({})
      closeLightbox()
    } catch (error) {
      button.disabled = false
      button.textContent = 'Remove from chat'
      lightboxMeta.textContent = /not found/i.test(error.message)
        ? 'This picture isn’t in the open chat. Open the chat it belongs to and try again.'
        : error.message
    }
  })
  $('.ld-lightbox-delete').addEventListener('click', async () => {
    const item = lightboxItems[lightboxIndex]
    if (!item) return
    const button = $('.ld-lightbox-delete')
    // Two taps: the first one asks, so a stray tap can't destroy a picture.
    if (!button.classList.contains('ld-armed')) {
      button.classList.add('ld-armed')
      button.textContent = 'Tap again to delete'
      clearTimeout(lightboxDeleteTimer)
      lightboxDeleteTimer = setTimeout(resetLightboxDelete, 4000)
      return
    }
    clearTimeout(lightboxDeleteTimer)
    button.disabled = true
    button.textContent = 'Deleting…'
    try {
      const res = await call('delete_image', { imageUrl: item.image.url, imageId: item.image.id || '' })
      if (clickedChatImageUrl && clickedChatImageUrl !== item.image.url) {
        try { await call('remove_from_chat', { imageUrl: clickedChatImageUrl, placementId: clickedChatPlacementId || '' }) } catch { /* already gone */ }
      }
      if (Array.isArray(res && res.history)) { history = res.history; renderHistory() }
      refreshImageVisibilityForEvent({})
      closeLightbox()
    } catch (error) {
      resetLightboxDelete()
      lightboxMeta.textContent = error.message
    }
  })
  $('.ld-lightbox-insert').addEventListener('click', () => {
    const item = lightboxItems[lightboxIndex]
    if (item) appendToChat(item.image, item.entry)
  })
  // ---------- Caption (1.35.0) ----------------------------------------------
  // A picture, a saved prompt and a vision model. The picture is shrunk to at
  // most 1536 px and sent as JPEG; models shrink it further anyway.
  const caption = { prompts: [], connection: '', model: '', last: '', loaded: false, data: '', mime: '', source: '' }
  function captionShrink(src) {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => {
        try {
          const scale = Math.min(1, 1536 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
          const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.drawImage(img, 0, 0, canvas.width, canvas.height)
          resolve(canvas.toDataURL('image/jpeg', 0.92))
        } catch (error) { reject(error) }
      }
      img.onerror = () => reject(new Error('That picture could not be opened.'))
      img.src = src
    })
  }
  async function setCaptionPicture(src, label = '') {
    setStatus('.ld-cap-status', 'Loading the picture…')
    try {
      const dataUrl = await captionShrink(src)
      if (caption.source && caption.source !== src) $('.ld-cap-facts').value = ''
      caption.data = dataUrl; caption.mime = 'image/jpeg'; caption.source = src
      const img = $('.ld-cap-img'); img.src = dataUrl; img.hidden = false
      $('.ld-cap-empty').hidden = true
      for (const thumb of dom.queryAll('.ld-cap-recent img')) thumb.classList.toggle('ld-active', thumb.dataset.src === src)
      setStatus('.ld-cap-status', label ? 'Picture: ' + label : '')
    } catch (error) { setStatus('.ld-cap-status', error.message || String(error), 'err') }
  }
  function renderCaptionRecent() {
    const box = $('.ld-cap-recent')
    if (!box) return
    const seen = new Set(), items = []
    for (const { image } of flattenHistoryImages()) {
      if (!image || !image.url || seen.has(image.url)) continue
      seen.add(image.url); items.push(image.url)
      if (items.length >= 36) break
    }
    box.innerHTML = ''
    for (const url of items) {
      const img = document.createElement('img')
      img.src = url; img.dataset.src = url; img.loading = 'lazy'; img.alt = 'Your picture'
      if (url === caption.source) img.classList.add('ld-active')
      img.addEventListener('click', () => setCaptionPicture(url, 'one of your pictures'))
      box.appendChild(img)
    }
  }
  function renderCaptionPrompts(select = caption.last) {
    const sel = $('.ld-cap-prompt-select')
    sel.innerHTML = ''
    for (const item of caption.prompts) sel.add(new Option(item.name, item.name))
    sel.add(new Option('(new, unsaved)', ''))
    const found = caption.prompts.find(item => item.name === select)
    sel.value = found ? found.name : (caption.prompts[0] ? caption.prompts[0].name : '')
    $('.ld-cap-prompt').value = (caption.prompts.find(item => item.name === sel.value) || { text: '' }).text
    $('.ld-cap-delete').disabled = !sel.value
    $('.ld-cap-save').disabled = !sel.value
  }
  async function saveCaption(note) {
    const got = await call('caption_save', { prompts: caption.prompts, connection: caption.connection, model: caption.model, last: caption.last }, 15000)
    caption.prompts = got.prompts
    if (note) setStatus('.ld-cap-prompt-status', note, 'good')
  }
  async function openCaptionView() {
    renderCaptionRecent()
    if (caption.loaded) return
    try {
      const got = await call('caption_get', {}, 15000)
      Object.assign(caption, { prompts: got.prompts || [], connection: got.connection || '', model: got.model || '', last: got.last || '' })
      caption.loaded = true
      renderCaptionPrompts()
      $('.ld-cap-model').value = caption.model
      try {
        const cres = await call('list_connections', {}, 10000)
        const sel = $('.ld-cap-conn')
        sel.innerHTML = '<option value="">Same as the parser</option>'
        for (const c of Array.isArray(cres.connections) ? cres.connections : []) sel.add(new Option(c.name + (c.model ? ' — ' + c.model : ''), c.id))
        sel.value = caption.connection
        if (sel.value !== caption.connection) sel.value = ''
      } catch { /* the default still works */ }
    } catch (error) { setStatus('.ld-cap-prompt-status', 'Could not load saved prompts: ' + (error.message || error), 'err') }
  }
  $('.ld-cap-file-btn').addEventListener('click', () => $('.ld-cap-file').click())
  $('.ld-cap-file').addEventListener('change', () => {
    const file = $('.ld-cap-file').files && $('.ld-cap-file').files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setCaptionPicture(String(reader.result), file.name)
    reader.readAsDataURL(file)
    $('.ld-cap-file').value = ''
  })
  {
    const drop = $('.ld-cap-preview')
    drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('ld-drop') })
    drop.addEventListener('dragleave', () => drop.classList.remove('ld-drop'))
    drop.addEventListener('drop', event => {
      event.preventDefault(); drop.classList.remove('ld-drop')
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
      if (!file || !/^image\//.test(file.type)) return
      const reader = new FileReader()
      reader.onload = () => setCaptionPicture(String(reader.result), file.name)
      reader.readAsDataURL(file)
    })
  }
  $('.ld-cap-prompt-select').addEventListener('change', () => {
    const name = $('.ld-cap-prompt-select').value
    caption.last = name
    $('.ld-cap-prompt').value = (caption.prompts.find(item => item.name === name) || { text: '' }).text
    $('.ld-cap-delete').disabled = !name; $('.ld-cap-save').disabled = !name
    setStatus('.ld-cap-prompt-status', '')
    saveCaption().catch(() => {})
  })
  $('.ld-cap-save').addEventListener('click', async () => {
    const name = $('.ld-cap-prompt-select').value
    const item = caption.prompts.find(entry => entry.name === name)
    if (!item) return
    item.text = $('.ld-cap-prompt').value
    try { await saveCaption('Saved “' + name + '”.') } catch (error) { setStatus('.ld-cap-prompt-status', error.message || String(error), 'err') }
  })
  $('.ld-cap-save-new').addEventListener('click', () => {
    $('.ld-cap-name-row').style.display = 'flex'
    $('.ld-cap-name').value = ''; $('.ld-cap-name').focus()
  })
  const hideCaptionName = () => { $('.ld-cap-name-row').style.display = 'none' }
  $('.ld-cap-name-cancel').addEventListener('click', hideCaptionName)
  const saveCaptionNew = async () => {
    const name = $('.ld-cap-name').value.replace(/\s+/g, ' ').trim()
    if (!name) { setStatus('.ld-cap-prompt-status', 'Give the prompt a name.', 'err'); return }
    if (caption.prompts.some(item => item.name.toLowerCase() === name.toLowerCase())) { setStatus('.ld-cap-prompt-status', 'There is already a prompt called “' + name + '”. Pick another name, or choose it and press Save.', 'err'); return }
    caption.prompts.push({ name, text: $('.ld-cap-prompt').value })
    caption.last = name
    try { await saveCaption('Saved “' + name + '”.'); hideCaptionName(); renderCaptionPrompts(name) } catch (error) { setStatus('.ld-cap-prompt-status', error.message || String(error), 'err') }
  }
  $('.ld-cap-name-ok').addEventListener('click', saveCaptionNew)
  $('.ld-cap-name').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); saveCaptionNew() } if (event.key === 'Escape') { event.stopPropagation(); hideCaptionName() } })
  {
    let armed = 0
    $('.ld-cap-delete').addEventListener('click', async () => {
      const name = $('.ld-cap-prompt-select').value
      if (!name) return
      const button = $('.ld-cap-delete')
      if (!armed) { button.textContent = 'Really delete?'; armed = setTimeout(() => { armed = 0; button.textContent = 'Delete' }, 3000); return }
      clearTimeout(armed); armed = 0; button.textContent = 'Delete'
      caption.prompts = caption.prompts.filter(item => item.name !== name)
      caption.last = caption.prompts[0] ? caption.prompts[0].name : ''
      try { await saveCaption('Deleted “' + name + '”.'); renderCaptionPrompts() } catch (error) { setStatus('.ld-cap-prompt-status', error.message || String(error), 'err') }
    })
  }
  $('.ld-cap-conn').addEventListener('change', () => { caption.connection = $('.ld-cap-conn').value; saveCaption().catch(() => {}) })
  $('.ld-cap-model').addEventListener('change', () => { caption.model = $('.ld-cap-model').value.trim(); saveCaption().catch(() => {}) })
  $('.ld-cap-run').addEventListener('click', async () => {
    const button = $('.ld-cap-run')
    if (!caption.data) { setStatus('.ld-cap-status', 'Choose a picture first.', 'err'); return }
    const prompt = $('.ld-cap-prompt').value.trim()
    if (!prompt) { setStatus('.ld-cap-status', 'Write or choose a prompt first.', 'err'); return }
    button.disabled = true
    setStatus('.ld-cap-status', 'Asking the model…')
    try {
      const got = await call('caption_run', { data: caption.data, mime: caption.mime, prompt, facts: $('.ld-cap-facts').value.trim(), connection: $('.ld-cap-conn').value, model: $('.ld-cap-model').value.trim() }, 180000)
      $('.ld-cap-result').value = got.text
      setStatus('.ld-cap-status', 'Done in ' + Math.max(1, Math.round((got.ms || 0) / 1000)) + ' s.', 'good')
    } catch (error) { setStatus('.ld-cap-status', error.message || String(error), 'err') } finally { button.disabled = false }
  })
  $('.ld-cap-copy').addEventListener('click', async () => {
    const text = $('.ld-cap-result').value
    if (!text) return
    try { await navigator.clipboard.writeText(text); setStatus('.ld-cap-status', 'Copied.', 'good') }
    catch { $('.ld-cap-result').select(); setStatus('.ld-cap-status', 'Selected — press Cmd+C to copy.') }
  })
  $('.ld-cap-use').addEventListener('click', () => {
    const text = $('.ld-cap-result').value.trim()
    if (!text) return
    $('.ld-prompt').value = text
    $('.ld-prompt').dispatchEvent(new Event('input', { bubbles: true }))
    setMainView('studio')
  })
  $('.ld-lightbox-caption').addEventListener('click', () => {
    const item = lightboxItems[lightboxIndex]
    const url = item && item.image && item.image.url
    if (!url) return
    closeLightbox()
    setMainView('caption')
    setCaptionPicture(url, 'from the picture viewer')
  })

  $('.ld-lightbox-avatar').addEventListener('click', () => {
    const item = lightboxItems[lightboxIndex]
    const url = item && item.image && item.image.url
    if (url) openAvatarPicker(url, {})
  })

  $('.ld-lightbox-fix').addEventListener('click', () => {
    const box = $('.ld-lightbox-regen')
    if (box && box.style.display === 'block') closeRegenPanel()
    else openRegenPanel()
  })
  // Re-parse: run the parser again over the source passage and load the result
  // into the prompt box. Deliberately does NOT generate — the whole point is to
  // read the new prompt before spending Draw Things time on it.
  $('.ld-lightbox-reparse').addEventListener('click', async () => {
    const item = lightboxItems[lightboxIndex]
    if (!item) return
    if (imageFixBusy) return
    imageFixBusy = true
    $('.ld-lightbox-regen-run').disabled = true
    const button = $('.ld-lightbox-reparse')
    const promptBox = $('.ld-lightbox-regen-prompt')
    const picker = $('.ld-lightbox-reparse-picker')
    const info = $('.ld-lightbox-reparse-info')
    const epoch = imageOutfitEpoch
    if (!reparseOriginalPrompt) reparseOriginalPrompt = promptBox.value
    button.disabled = true
    const label = button.textContent
    button.textContent = 'Parsing…'
    info.textContent = ''
    picker.style.display = 'none'
    picker.innerHTML = ''
    // Attempts are counted per SOURCE image. Re-parse used to send an identical
    // request every time; the backend now shows the parser what it produced last
    // and asks for something different, and the count decides how hard it pushes.
    const attempt = (reparseAttempts.get(item.image.url) || 0) + 1
    reparseAttempts.set(item.image.url, attempt)
    setStatus('.ld-lightbox-regen-status', attempt > 1
      ? `Re-reading the passage — attempt ${attempt}. The previous ${attempt - 1} reading${attempt > 2 ? 's were' : ' was'} sent back as rejected, so it will look for a different moment.`
      : 'Re-reading the original passage with the current parser model — nothing is being generated.')
    try {
      const res = await call('reparse_image', {
        imageUrl: item.image.url,
        // Whatever is typed in Settings right now, saved or not — trying a
        // model should not require committing to it first.
        parserModel: $('.ld-parser-model') ? $('.ld-parser-model').value.trim() : undefined,
        parserConnection: $('.ld-parser-conn') ? $('.ld-parser-conn').value : undefined,
        mode: selectedStoryMode(),
        attempt,
        outfitCorrections: imageOutfitPayload(),
      }, 300000)
      if (epoch !== imageOutfitEpoch) return
      const results = Array.isArray(res.results) ? res.results : []
      const usable = results.filter((entry) => entry && entry.ok)
      if (res.storyDebug) {
        storyDebug = res.storyDebug
        renderStoryDebug()
      }
      const tokenNote = res.reasoningTokens != null && res.reasoningTokens > 0 ? ` · ${res.reasoningTokens} reasoning tokens` : ''
      const org = item.entry.origin || {}
      const moment = org.sceneCount > 1 && org.sceneIndex ? `moment ${org.sceneIndex} of ${org.sceneCount} · ` : ''
      info.textContent = `${moment}${res.model || 'parser'} · ${((res.parserMs || 0) / 1000).toFixed(1)}s${tokenNote}`
      info.title = res.requestedModel && res.requestedModel !== res.model
        ? `Requested "${res.requestedModel}" but the request resolved to "${res.model}".`
        : ''
      if (res.overrideNote) {
        info.style.color = 'var(--ld-warn, #e0a458)'
        setStatus('.ld-lightbox-regen-status', res.overrideNote, 'err')
      } else {
        info.style.color = ''
      }
      if (!usable.length) {
        setStatus('.ld-lightbox-regen-status', res.note || 'The parser produced no usable scene. The prompt below is unchanged.', 'err')
        return
      }
      const syncReparseDebug = (entry, index, source = 'image reparse candidate') => {
        const mode = res.mode || selectedStoryMode()
        const base = res.storyDebug || storyDebug || {}
        storyDebug = {
          ...base,
          mode,
          parserEngine: res.parserEngine || (mode === 'direct' ? 'direct' : null),
          debugSource: source,
          selectedEntryIndex: Number.isInteger(index) ? index + 1 : null,
          subjectBinding: mode === 'direct' ? true : !!(storyDebug && storyDebug.subjectBinding),
          rawReply: res.rawReply || null,
          lastCompiledPrompt: entry && entry.prompt ? entry.prompt : '',
          entries: usable.map((candidate, candidateIndex) => ({
            index: candidateIndex + 1,
            selected: candidateIndex === index,
            anchor: candidate.anchor || '',
            momentEvidence: candidate.momentEvidence || '',
            sceneStatement: candidate.sceneStatement || '',
            prompt: candidate.prompt || '',
            rating: candidate.rating || '',
            aspect: candidate.aspect || '',
            sceneMood: candidate.sceneMood || '',
            groupSource: candidate.groupSource || '',
            groupSubjects: candidate.groupSubjects || [],
            groupInteractions: candidate.groupInteractions || [],
            groupRelations: candidate.groupRelations || [],
            wardrobeSnapshot: ((candidate.debug || {}).scene || {}).wardrobeSnapshot || {},
            wardrobeDecisions: ((candidate.debug || {}).scene || {}).wardrobeDecisions || [],
            sceneCore: ((candidate.debug || {}).scene || {}).sceneCore || null,
            jevReview: ((candidate.debug || {}).scene || {}).jevReview || null,
          })),
          at: Date.now(),
        }
        renderStoryDebug()
        if (storyDebug.runId) {
          call('select_story_debug_entry', {
            runId: storyDebug.runId,
            selectedEntryIndex: Number.isInteger(index) ? index + 1 : null,
            debugSource: source,
            prompt: entry && entry.prompt ? entry.prompt : '',
          }, 15000).then((saved) => {
            if (saved && saved.storyDebug) {
              storyDebug = saved.storyDebug
              renderStoryDebug()
            }
          }).catch((error) => console.log('[Lumi Studio] could not persist Debug selection:', error.message))
        }
      }
      const applyResult = (entry, index) => {
        promptBox.value = entry.prompt || ''
        $('.ld-lightbox-regen-negative').value = entry.negativePrompt || ''
        selectedImageSceneDebug = entry.debug || null
        renderImageOutfitRows(entry.outfitRows || [])
        syncReparseDebug(entry, index)
      }
      applyResult(usable[0], 0)
      // Several scenes usually come back; let the user flip between them and
      // back to what was there before, since comparison is the point.
      if (usable.length >= 1) {
        picker.style.display = 'block'
        const row = document.createElement('div')
        row.className = 'ld-row'
        row.style.flexWrap = 'wrap'
        const originIndex = Number((item.entry.origin || {}).sceneIndex || 0)
        usable.forEach((entry, index) => {
          const chip = document.createElement('button')
          chip.className = 'ld-btn ld-compact'
          // "Scene 2" says nothing. A few words of what is happening lets you
          // choose by meaning instead of by counting.
          const gist = String(entry.sceneStatement || '').replace(/\s+/g, ' ').trim()
          const short = gist.length > 34 ? gist.slice(0, 33).replace(/[\s,]+\S*$/, '') + '…' : gist
          const marker = originIndex && originIndex === index + 1 ? '● ' : ''
          chip.textContent = short ? `${marker}${index + 1}. ${short}` : `${marker}Scene ${index + 1}`
          chip.title = [
            gist,
            entry.anchor ? `Anchored at: "${entry.anchor}"` : '',
            originIndex && originIndex === index + 1 ? 'Same position in the reply as the image you are fixing.' : '',
          ].filter(Boolean).join('\n')
          chip.style.textAlign = 'left'
          chip.addEventListener('click', () => applyResult(entry, index))
          row.appendChild(chip)
        })
        if (reparseOriginalPrompt) {
          const revert = document.createElement('button')
          revert.className = 'ld-btn ld-compact'
          revert.textContent = 'Original'
          revert.title = 'Put the prompt this image was actually made with back in the box'
          revert.addEventListener('click', () => {
            promptBox.value = reparseOriginalPrompt
            selectedImageSceneDebug = originalImageSceneDebug
            renderImageOutfitRows(originalImageOutfitRows)
            syncReparseDebug({ prompt: reparseOriginalPrompt }, null, 'original image prompt')
          })
          row.appendChild(revert)
        }
        picker.appendChild(row)
        const box = $('.ld-lightbox-regen')
        if (box) box.scrollTop = 0
      }
      const rejected = results.length - usable.length
      if (!res.overrideNote) setStatus('.ld-lightbox-regen-status',
        `${res.note || 'Parsed.'}${rejected ? ` ${rejected} scene(s) were rejected by the compiler.` : ''} Read the prompt, then press Regenerate & replace when you are happy with it.`,
        'good')
    } catch (error) {
      setStatus('.ld-lightbox-regen-status', error.message, 'err')
    } finally {
      imageFixBusy = false
      $('.ld-lightbox-regen-run').disabled = false
      button.disabled = false
      button.textContent = label
    }
  })
  async function refreshRejectedKeys(clear = false) {
    const label = $('.ld-rejected-keys')
    if (!label) return
    try {
      const res = await call('dt_rejected_keys', clear ? { clear: true } : {})
      const keys = Array.isArray(res.keys) ? res.keys : []
      label.textContent = keys.length ? keys.join(', ') : 'none'
      label.style.opacity = keys.length ? '1' : '.6'
    } catch (error) {
      label.textContent = error.message
    }
  }
  // The connection refresh button had no click handler at all. It rendered, it
  // looked pressable, and switching models meant reloading the panel.
  const refreshConn = $('[data-act="refresh-parser-sources"]')
  if (refreshConn) {
    refreshConn.addEventListener('click', async () => {
      refreshConn.disabled = true
      const label = refreshConn.textContent
      refreshConn.textContent = '…'
      try {
        await reloadParserSources(true)
        setStatus('.ld-settings-status', 'Connections reloaded.', 'good')
      } catch (error) {
        setStatus('.ld-settings-status', 'Could not reload connections: ' + error.message, 'err')
      } finally {
        refreshConn.disabled = false
        refreshConn.textContent = label
      }
    })
  }

  // There is deliberately no "Use connection model" button. Copying the connection's
  // model into the override is what the connection dropdown already means, and a
  // redundant override is the exact state that used to make switching connections
  // do nothing. The dropdown on the left is the model; this field is the exception.

  // The override silently beats the connection dropdown, so switching
  // connections can change nothing at all while looking like it changed
  // everything. Say so where the field is.
  // ------------------------------------------------------------------ native story images
  // 1.3.5 keeps SimTracker-style extension-owned mounts, but restores Lumi Studio's
  // original scene placement: every image owns its own mount and that mount is
  // inserted immediately after the rendered paragraph containing the parser's
  // saved anchor. The assistant message itself is never rewritten with <img>.
  const removeImageMountStyle = dom.addStyle(`
    .ld-message-image-host {
      display:block; width:100%; max-width:100%; margin:12px 0; box-sizing:border-box;
    }
    .ld-chat-image-item {
      display:block; max-width:100%; margin:0 auto; box-sizing:border-box; position:relative;
    }
    /* 1.39.0: quiet 👍 / 👎 in the picture's corner, shown on hover. */
    .ld-rate { position:absolute; right:8px; bottom:8px; display:flex; gap:4px; opacity:0; transition:opacity .15s; z-index:2; }
    .ld-chat-image-item:hover .ld-rate, .ld-rate.ld-open { opacity:1; }
    .ld-rate.ld-has { opacity:.7; }
    .ld-rate.ld-has:not(.ld-open) button:not(.ld-on) { display:none; }
    .ld-chat-image-item:hover .ld-rate.ld-has button { display:inline-block; }
    @media (hover:none) { .ld-rate { opacity:.5; } }
    .ld-rate button, .ld-reasons button { border:0; border-radius:999px; background:rgba(15,15,20,.55); color:#fff; cursor:pointer;
      font:13px/1 system-ui, sans-serif; padding:6px 8px; margin:0; backdrop-filter:blur(4px); }
    .ld-rate button { filter:grayscale(1); }
    .ld-rate button.ld-on { filter:none; background:rgba(15,15,20,.8); }
    .ld-reasons { position:absolute; left:8px; right:8px; bottom:42px; display:flex; flex-wrap:wrap; gap:5px; justify-content:flex-end; z-index:2; }
    .ld-reasons button { font-size:12px; padding:5px 10px; border:1px solid rgba(255,255,255,.25); }
    .ld-reasons button.ld-on { background:#8b5cf6; border-color:#8b5cf6; }
    .ld-reasons .ld-mark-note { flex:1 1 100%; box-sizing:border-box; border-radius:8px; border:1px solid rgba(255,255,255,.3);
      background:rgba(15,15,20,.8); color:#fff; font:13px/1.3 system-ui, sans-serif; padding:7px 10px; outline:none; }
    .ld-reasons .ld-mark-note:focus { border-color:#8b5cf6; }
    .ld-chat-image {
      display:block; width:100%; max-width:100%; height:auto; max-height:none;
      object-fit:contain; box-sizing:border-box; border-radius:8px; cursor:pointer;
    }
  `)

  const escapeAttr = (value) => String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  // CHARACTER_MESSAGE_RENDERED is useful even when the payload does not carry
  // chatId; messageId is enough to satisfy an already-known render intent.
  function readImageEventContext(payload) {
    if (typeof payload === 'string' || typeof payload === 'number') {
      return { messageId: String(payload), chatId: '', isUser: null }
    }
    if (!payload || typeof payload !== 'object') return { messageId: '', chatId: '', isUser: null }
    const nested = payload.message && typeof payload.message === 'object' ? payload.message : {}
    const messageId = String(payload.messageId || payload.message_id || payload.id || nested.id || nested.messageId || nested.message_id || '')
    const chatId = String(payload.chatId || payload.chat_id || (payload.chat && payload.chat.id) || nested.chatId || nested.chat_id || '')
    const role = String(payload.role || nested.role || nested.sender || '').toLowerCase()
    const isUser = typeof payload.is_user === 'boolean' ? payload.is_user
      : (typeof nested.is_user === 'boolean' ? nested.is_user : (role === 'user' ? true : null))
    return { messageId, chatId, isUser }
  }

  function activeChatIdFromCtx() {
    try {
      if (ctx && typeof ctx.getActiveChat === 'function') {
        const active = ctx.getActiveChat()
        const id = active && (active.chatId || active.chat_id || active.id)
        if (id) return String(id)
      }
    } catch { /* best effort */ }
    return String(lastSeenChatId || imagePlacementChatId || '')
  }

  function findMountedMessageElement(messageId) {
    const id = String(messageId || '')
    if (!id) return null
    if (ctx.dom && typeof ctx.dom.findMessageElement === 'function') {
      try {
        const node = ctx.dom.findMessageElement(id)
        if (node) return node
      } catch { /* fallback below */ }
    }
    return document.querySelector(`[data-message-id="${CSS.escape(id)}"]`) ||
      document.querySelector(`[data-messageid="${CSS.escape(id)}"]`)
  }

  function cancelImageAttachRetry(messageId) {
    const id = String(messageId || '')
    const timer = imageAttachRetryTimers.get(id)
    if (timer) clearTimeout(timer)
    imageAttachRetryTimers.delete(id)
  }

  const retiredImageMounts = new WeakSet()
  function clearImagePlacementMount(placementId) {
    const id = String(placementId || '')
    const mount = imagePlacementMounts.get(id)
    if (mount) {
      // A host cooperative replay may already hold this wrapper in a queued
      // callback. If it arrives after a swipe/removal, it is no longer ours.
      retiredImageMounts.add(mount)
      // Also make late replays inert after teardown, when our observer is gone.
      if (typeof mount.replaceChildren === 'function') mount.replaceChildren()
      dom.uninject(mount)
    }
    imagePlacementMounts.delete(id)
    imagePlacementRenderKeys.delete(id)
    imagePlacementMountMessages.delete(id)
  }

  function clearImageMessageMount(messageId) {
    const id = String(messageId || '')
    for (const [placementId, mountedMessageId] of [...imagePlacementMountMessages.entries()]) {
      if (mountedMessageId === id) clearImagePlacementMount(placementId)
    }
    pendingImageMessageIds.delete(id)
    cancelImageAttachRetry(id)
  }

  // Placement snapshots are replaced, never mutated in place. Index once per
  // snapshot instead of scanning all historical images for each mounted row.
  let indexedImagePlacements = null
  let indexedImageChatId = ''
  let imagePlacementsByMessage = new Map()
  function placementMessageIndex() {
    if (indexedImagePlacements === imagePlacements && indexedImageChatId === imagePlacementChatId) return imagePlacementsByMessage
    indexedImagePlacements = imagePlacements
    indexedImageChatId = imagePlacementChatId
    imagePlacementsByMessage = new Map()
    for (const item of imagePlacements) {
      if (!item || (imagePlacementChatId && String(item.chatId || '') !== imagePlacementChatId)) continue
      const id = String(item.messageId || '')
      if (!id) continue
      if (!imagePlacementsByMessage.has(id)) imagePlacementsByMessage.set(id, [])
      imagePlacementsByMessage.get(id).push(item)
    }
    for (const items of imagePlacementsByMessage.values()) {
      items.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0) || (Number(a.at) || 0) - (Number(b.at) || 0))
    }
    return imagePlacementsByMessage
  }

  function placementsForMessage(messageId) {
    const id = String(messageId || '')
    const activeChat = activeChatIdFromCtx()
    if (activeChat && imagePlacementChatId && activeChat !== imagePlacementChatId) return []
    return placementMessageIndex().get(id) || []
  }

  function placementRenderKey(item) {
    return [item.placementId, item.url, item.width, item.height, item.alt, item.anchor, item.source].join('|')
  }

  function placementMarkup(item) {
    const width = Math.max(1, Number(item.width) || 768)
    const height = Math.max(1, Number(item.height) || 1024)
    const id = escapeAttr(item.placementId)
    const originalUrl = String(item.url || '')
    const displayUrl = previewUrl(originalUrl, 'lg')
    return `<div class="ld-message-image-host" data-lumidraw-placement-host="${id}">
      <div class="ld-chat-image-item" data-lumidraw-placement-id="${id}" data-intrinsic-width="${width}">
        <img class="ld-chat-image" data-lumidraw-image="1" data-lumidraw-placement-id="${id}"
          data-lumidraw-chat-id="${escapeAttr(item.chatId || '')}" data-lumidraw-message-id="${escapeAttr(item.messageId || '')}"
          data-lumidraw-original-url="${escapeAttr(originalUrl)}" src="${escapeAttr(displayUrl)}" alt="${escapeAttr(item.alt || 'Generated image')}"
          width="${width}" height="${height}" loading="lazy" decoding="async" />
        ${rateMarkup(originalUrl)}
      </div>
    </div>`
  }

  // ------------------------------------------------------------------ marked pictures (1.39.0)
  // 👍 / 👎 on each chat picture. One tap marks it; for 👎 a row of reasons
  // shows for a few seconds and goes away on its own. The backend saves the
  // full report at that moment. "var": placementMarkup can run before this
  // part of the file has (1.36.0's dead-zone lesson).
  var markedByUrl = new Map()
  var MARK_REASONS = ['Clothes', 'Pose', 'Face', 'Background', 'Wrong people', 'Other']
  function rateMarkup(url) {
    const mark = markedByUrl.get(String(url || ''))
    const on = rating => mark && mark.rating === rating ? ' ld-on' : ''
    return `<div class="ld-rate${mark ? ' ld-has' : ''}" data-ld-rate-url="${escapeAttr(url)}">` +
      `<button type="button" class="ld-rate-btn${on('up')}" data-ld-rate="up" title="I like this picture" aria-label="I like this picture">👍</button>` +
      `<button type="button" class="ld-rate-btn${on('down')}" data-ld-rate="down" title="Something is off in this picture" aria-label="Something is off in this picture">👎</button></div>`
  }
  function paintMarks(root = document) {
    for (const bar of root.querySelectorAll('.ld-rate[data-ld-rate-url]')) {
      const mark = markedByUrl.get(bar.getAttribute('data-ld-rate-url') || '')
      bar.classList.toggle('ld-has', !!mark)
      for (const button of bar.querySelectorAll('[data-ld-rate]')) button.classList.toggle('ld-on', !!mark && mark.rating === button.getAttribute('data-ld-rate'))
      const row = bar.parentElement && bar.parentElement.querySelector('.ld-reasons')
      if (row) for (const button of row.querySelectorAll('[data-ld-reason]')) button.classList.toggle('ld-on', !!mark && (mark.reasons || []).includes(button.getAttribute('data-ld-reason')))
    }
  }
  function takeMarks(list) {
    markedByUrl = new Map((Array.isArray(list) ? list : []).map(mark => [mark.url, mark]))
    paintMarks()
    if (typeof renderMarksPanel === 'function') renderMarksPanel()
  }
  async function loadMarks() {
    try { const res = await call('marks_list', {}, 20000); takeMarks(res.marks) } catch { /* the panel can load them later */ }
  }
  function markThumb(img) {
    try {
      const width = Math.min(768, img.naturalWidth || 0)
      if (!width) return ''
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = Math.round((img.naturalHeight || width) * width / img.naturalWidth)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/jpeg', 0.82)
    } catch { return '' }
  }
  const reasonTimers = new WeakMap()
  function hideReasons(item) {
    const row = item.querySelector('.ld-reasons')
    if (row) row.remove()
    const bar = item.querySelector('.ld-rate')
    if (bar) bar.classList.remove('ld-open')
  }
  function keepReasons(item) {
    clearTimeout(reasonTimers.get(item))
    // Never hide while a note is being typed (1.42.3).
    const note = item.querySelector('.ld-mark-note')
    if (note && document.activeElement === note) return
    reasonTimers.set(item, setTimeout(() => hideReasons(item), 6000))
  }
  // 1.42.3: "Other" opens a small box for a few words about what is off.
  // Saved on Enter or when the box loses focus; Escape closes it.
  async function saveMarkNote(url, text) {
    const before = markedByUrl.get(url)
    if (!before || String(before.note || '') === text) return
    markedByUrl.set(url, { ...before, note: text })
    try { takeMarks((await call('mark_note', { imageUrl: url, note: text }, 120000)).marks) } catch (error) { console.warn('[Lumi Studio] note not saved:', error && error.message) }
  }
  function showNoteBox(item, url) {
    const row = item.querySelector('.ld-reasons')
    if (!row || row.querySelector('.ld-mark-note')) return
    const input = document.createElement('input')
    input.type = 'text'
    input.className = 'ld-mark-note'
    input.placeholder = 'What’s off? (Enter to save)'
    input.maxLength = 300
    input.value = (markedByUrl.get(url) || {}).note || ''
    for (const type of ['click', 'mousedown', 'pointerdown', 'keyup', 'keypress', 'input']) input.addEventListener(type, event => event.stopPropagation())
    input.addEventListener('keydown', event => {
      event.stopPropagation()
      if (event.key === 'Enter') { event.preventDefault(); saveMarkNote(url, input.value.trim()); hideReasons(item) }
      else if (event.key === 'Escape') { event.preventDefault(); hideReasons(item) }
    })
    input.addEventListener('focus', () => clearTimeout(reasonTimers.get(item)))
    input.addEventListener('blur', () => { saveMarkNote(url, input.value.trim()); keepReasons(item) })
    row.appendChild(input)
    setTimeout(() => { try { input.focus() } catch {} }, 0)
  }
  function showReasons(item, url) {
    hideReasons(item)
    const row = document.createElement('div')
    row.className = 'ld-reasons'
    const mark = markedByUrl.get(url)
    for (const reason of MARK_REASONS) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = reason
      button.setAttribute('data-ld-reason', reason)
      if (mark && (mark.reasons || []).includes(reason)) button.classList.add('ld-on')
      row.appendChild(button)
    }
    item.appendChild(row)
    const bar = item.querySelector('.ld-rate')
    if (bar) bar.classList.add('ld-open')
    if (mark && (mark.reasons || []).includes('Other')) showNoteBox(item, url)
    keepReasons(item)
  }
  async function onRateClick(event) {
    const target = event.target && event.target.closest ? event.target.closest('[data-ld-rate], [data-ld-reason]') : null
    if (!target) return
    const item = target.closest('.ld-chat-image-item')
    if (!item) return
    event.preventDefault()
    event.stopPropagation()
    const img = item.querySelector('img.ld-chat-image')
    const url = (img && img.getAttribute('data-lumidraw-original-url')) || (item.querySelector('.ld-rate') || { getAttribute: () => '' }).getAttribute('data-ld-rate-url') || ''
    if (!url) return
    const before = markedByUrl.get(url)
    if (target.hasAttribute('data-ld-reason')) {
      if (!before) return
      const reason = target.getAttribute('data-ld-reason')
      const reasons = new Set(before.reasons || [])
      if (reasons.has(reason)) reasons.delete(reason); else reasons.add(reason)
      markedByUrl.set(url, { ...before, reasons: MARK_REASONS.filter(name => reasons.has(name)) })
      paintMarks()
      if (reason === 'Other' && reasons.has('Other')) showNoteBox(item, url)
      else if (reason === 'Other') { const note = item.querySelector('.ld-mark-note'); if (note) note.remove() }
      keepReasons(item)
      try { takeMarks((await call('mark_reason', { imageUrl: url, reason }, 120000)).marks) } catch (error) { console.warn('[Lumi Studio] reason not saved:', error && error.message) }
      return
    }
    const rating = target.getAttribute('data-ld-rate')
    const next = before && before.rating === rating ? '' : rating
    if (next) markedByUrl.set(url, { ...(before || {}), url, rating: next, reasons: before && before.rating === next ? before.reasons || [] : [] })
    else markedByUrl.delete(url)
    paintMarks()
    if (next === 'down') showReasons(item, url); else hideReasons(item)
    try {
      const res = await call('mark_set', { imageUrl: url, rating: next, thumb: !before && next && img ? markThumb(img) : '',
        chatId: (img && img.getAttribute('data-lumidraw-chat-id')) || '', messageId: (img && img.getAttribute('data-lumidraw-message-id')) || '' }, 120000)
      takeMarks(res.marks)
    } catch (error) {
      console.warn('[Lumi Studio] mark not saved:', error && error.message)
      if (before) markedByUrl.set(url, before); else markedByUrl.delete(url)
      paintMarks()
    }
  }
  document.addEventListener('click', onRateClick, true)

  function configuredChatImageWidth(intrinsic = 0) {
    const enabled = !!($('.ld-size-images') && $('.ld-size-images').checked)
    if (enabled) {
      const raw = Number($('.ld-image-width') ? $('.ld-image-width').value : 0)
      return Math.min(1200, Math.max(200, raw || 500))
    }
    const own = Number(intrinsic) || 0
    return own > 0 ? Math.min(1200, Math.max(200, own)) : 720
  }

  function applyNativeImageSizingToMount(mount) {
    if (!mount || !mount.querySelectorAll) return
    paintMarks(mount)
    const size = (node, name, value) => {
      if (node.style.getPropertyValue(name) !== value || node.style.getPropertyPriority(name) !== 'important') {
        node.style.setProperty(name, value, 'important')
      }
    }
    for (const item of mount.querySelectorAll('.ld-chat-image-item')) {
      const px = configuredChatImageWidth(item.getAttribute('data-intrinsic-width'))
      size(item, 'width', `${px}px`)
      size(item, 'max-width', '100%')
      const img = item.querySelector('.ld-chat-image')
      if (img) {
        setPreviewImageSource(img, img.dataset.lumidrawOriginalUrl || img.getAttribute('src') || '', 'lg')
        size(img, 'width', '100%')
        size(img, 'max-width', '100%')
        size(img, 'height', 'auto')
        size(img, 'max-height', 'none')
      }
    }
  }

  function normalizeAnchorText(value) {
    // Curly vs straight quotes, dash styles and leftover markdown marks must not
    // stop an anchor from matching the rendered paragraph.
    return String(value || '')
      .replace(/[\u2018\u2019\u201a\u201b\u2032]/g, "'")
      .replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"')
      .replace(/[\u2010-\u2015\u2212]/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/[*_~`]+/g, '')
      .replace(/[\u00a0\u2007\u202f\u2800]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
  }

  function messageContentRoot(messageNode) {
    if (!messageNode || !messageNode.querySelector) return messageNode
    return messageNode.querySelector('[data-component="MessageContent"]') ||
      messageNode.querySelector('[data-component="BubbleMessage"] [class*="prose"]') ||
      messageNode.querySelector('[class*="prose"]') ||
      messageNode.querySelector('[class*="messageContent"]') ||
      messageNode
  }

  // The parser anchor is copied verbatim from the story passage. Markdown may
  // split that sentence across <em>/<strong>/links, so compare each rendered
  // block's textContent rather than looking for one literal DOM text node.
  // 1.37.5: placement went to the top or the bottom in replies from a narrator
  // preset whose story is not laid out as one <p> per paragraph. If the
  // block that holds the sentence is most of the message (paragraphs split
  // only by <br>), the picture goes after the line break that follows the
  // sentence, not after the whole block (the bottom). If no paragraph-like
  // block holds it, the smallest element that does is used, not the top.
  const anchorTextLength = el => normalizeAnchorText(el && el.textContent).length
  function anchorTooBig(el, root) {
    const own = anchorTextLength(el), all = anchorTextLength(root)
    return own > 1200 && own > all * 0.6
  }
  function anchorLineBreak(el, wanted) {
    if (!el || !el.childNodes) return null
    const kids = [...el.childNodes]
    let acc = ''
    for (let i = 0; i < kids.length; i++) {
      acc += kids[i].textContent || ''
      if (!normalizeAnchorText(acc).includes(wanted)) continue
      for (let j = i; j < kids.length; j++) {
        const kid = kids[j]
        if (kid.nodeName === 'BR') { lastAnchorHow = 'line break'; return kid }
        if (j > i && kid.nodeType === 1 && /^(?:P|DIV|BLOCKQUOTE|LI|UL|OL|H[1-6]|PRE|HR)$/.test(kid.nodeName)) { lastAnchorHow = 'before next block'; return kids[j - 1].nodeType === 1 ? kids[j - 1] : null }
      }
      return null
    }
    return null
  }
  var lastAnchorHow = ''
  function smallestHolder(start, wanted) {
    let el = start
    for (;;) {
      const next = [...(el.children || [])].find(child => !(child.matches && child.matches('.ld-message-image-host')) && normalizeAnchorText(child.textContent).includes(wanted))
      if (!next) return el
      el = next
    }
  }
  function findAnchorBlock(contentRoot, anchor) {
    const wanted = normalizeAnchorText(anchor)
    lastAnchorHow = ''
    if (!contentRoot || !wanted || wanted.length < 5) return null
    const settle = block => {
      if (!anchorTooBig(block, contentRoot)) { lastAnchorHow = lastAnchorHow || ('paragraph <' + block.nodeName.toLowerCase() + '>'); return block }
      const br = anchorLineBreak(block, wanted)
      if (br) return br
      const inner = smallestHolder(block, wanted)
      if (inner !== block && !anchorTooBig(inner, contentRoot)) { lastAnchorHow = 'smallest holder <' + inner.nodeName.toLowerCase() + '>'; return inner }
      lastAnchorHow = 'whole block <' + block.nodeName.toLowerCase() + '>'
      return block
    }
    const selector = 'p,li,blockquote,pre,h1,h2,h3,h4,h5,h6'
    const candidates = contentRoot.querySelectorAll ? [...contentRoot.querySelectorAll(selector)] : []
    for (const block of candidates) {
      if (normalizeAnchorText(block.textContent).includes(wanted)) return settle(block)
    }
    // Some themes/renderers use plain immediate divs instead of <p>. Limit this
    // fallback to direct children so we don't choose the entire message wrapper.
    for (const block of [...(contentRoot.children || [])]) {
      if (block.matches && block.matches('.ld-message-image-host')) continue
      if (normalizeAnchorText(block.textContent).includes(wanted)) { lastAnchorHow = 'child <' + block.nodeName.toLowerCase() + '>'; return settle(block) }
    }
    // The smallest element that holds the whole sentence.
    if (!normalizeAnchorText(contentRoot.textContent).includes(wanted)) { lastAnchorHow = 'sentence not in the shown message'; return null }
    const el = smallestHolder(contentRoot, wanted)
    if (el !== contentRoot && !anchorTooBig(el, contentRoot)) { lastAnchorHow = 'smallest holder <' + el.nodeName.toLowerCase() + '>'; return el }
    const br = anchorLineBreak(el, wanted)
    if (br) return br
    lastAnchorHow = 'sentence found but no paragraph break near it'
    return null
  }
  // For troubleshooting reports: how each picture in a message was placed.
  function placementDiagnostics(imageUrl) {
    const out = []
    for (const [messageId, items] of placementMessageIndex()) {
      for (const item of items) {
        if (imageUrl && item.url !== imageUrl) continue
        const node = findMountedMessageElement(messageId)
        const root = node ? messageContentRoot(node) : null
        const where = node ? placementInjectionTarget(node, item) : null
        out.push({ messageId, anchor: item.anchor || '', mounted: !!node, anchored: !!(where && where.anchored), how: lastAnchorHow || (where && where.pending ? 'text still loading' : ''),
          shownText: root ? anchorTextLength(root) : 0, paragraphs: root && root.querySelectorAll ? root.querySelectorAll('p').length : 0,
          lineBreaks: root && root.querySelectorAll ? root.querySelectorAll('br').length : 0, rootChildren: root && root.children ? root.children.length : 0 })
      }
    }
    return out.slice(0, 8)
  }

  // Lumiverse (staging, 31 Oct 2026) mounts a scrolled-to row EMPTY first —
  // MessageContent carries data-display-pending and renders '' — and fills the
  // text a moment later. An image placed then found no anchor, went to the top,
  // and stayed there once the text arrived. Wait for the text instead.
  function messageTextPending(contentRoot) {
    if (!contentRoot) return true
    if (contentRoot.hasAttribute && contentRoot.hasAttribute('data-display-pending')) return true
    if (contentRoot.closest && contentRoot.closest('[data-display-pending]')) return true
    return !normalizeAnchorText(contentRoot.textContent)
  }

  function placementInjectionTarget(messageNode, item) {
    const contentRoot = messageContentRoot(messageNode)
    const anchorBlock = findAnchorBlock(contentRoot, item.anchor)
    if (anchorBlock) return { target: anchorBlock, position: 'afterend', anchored: true }
    if (String(item.anchor || '').trim() && messageTextPending(contentRoot)) {
      return { target: null, position: '', anchored: false, pending: true }
    }

    // Match the pre-1.3.3 behavior: if a story anchor cannot be placed, put the
    // image at the TOP rather than silently moving it to the end of the scene.
    // A manual Studio insertion has no story anchor, so keeping it at the end is
    // less surprising there.
    if (String(item.source || '') === 'manual') {
      return { target: contentRoot || messageNode, position: 'beforeend', anchored: false }
    }
    return { target: contentRoot || messageNode, position: 'afterbegin', anchored: false }
  }

  // Is this mount where its anchor says (directly after the paragraph, give or
  // take other images that share the paragraph)? Unanchored or still-pending
  // placements count as fine: there is nothing better to move them to.
  function mountFollowsAnchor(mount, where) {
    if (!where || !where.anchored || !where.target) return true
    let prev = mount.previousElementSibling
    while (prev && prev !== where.target && (prev.matches('.ld-message-image-host') || prev.querySelector('.ld-message-image-host'))) {
      prev = prev.previousElementSibling
    }
    return prev === where.target
  }

  // Returns true when every placement for this message has a live mount. A
  // missing virtualized row is not an error; keep the message pending and let
  // CHARACTER_MESSAGE_RENDERED satisfy it when Lumiverse mounts the row.
  function renderImagesIntoMessage(messageId, mountedNode = null) {
    const id = String(messageId || '')
    if (!id) return false
    const items = placementsForMessage(id)
    if (!items.length) { clearImageMessageMount(id); return true }

    const messageNode = mountedNode || findMountedMessageElement(id)
    if (!messageNode) {
      pendingImageMessageIds.add(id)
      return false
    }

    const wantedIds = new Set(items.map((item) => String(item.placementId || '')).filter(Boolean))
    let rebuild = false
    for (const [placementId, mountedMessageId] of imagePlacementMountMessages.entries()) {
      if (mountedMessageId === id && !wantedIds.has(placementId)) { rebuild = true; break }
    }
    if (!rebuild) {
      for (const item of [...items].reverse()) {
        const placementId = String(item.placementId || '')
        const mount = imagePlacementMounts.get(placementId)
        if (mount && imagePlacementRenderKeys.get(placementId) === placementRenderKey(item) &&
          (!mount.isConnected || !messageNode.contains(mount))) {
          // Keep the exact registered wrapper. Lumiverse's deferred replay can
          // still be queued when our fallback runs; replacing it would let that
          // old replay add a duplicate after we attach the new image.
          const where = placementInjectionTarget(messageNode, item)
          if (where.target && typeof where.target.insertAdjacentElement === 'function') {
            try { where.target.insertAdjacentElement(where.position, mount) } catch { /* rebuild below */ }
          }
        }
        if (!mount || !mount.isConnected || !messageNode.contains(mount) || imagePlacementRenderKeys.get(placementId) !== placementRenderKey(item)) {
          rebuild = true
          break
        }
        // Placed before its text existed (top of the message) or moved by the
        // host's re-render: once the anchor paragraph is there, put it back.
        if (!mountFollowsAnchor(mount, placementInjectionTarget(messageNode, item))) {
          rebuild = true
          break
        }
      }
    }

    if (!rebuild) {
      for (const item of items) applyNativeImageSizingToMount(imagePlacementMounts.get(String(item.placementId || '')))
      pendingImageMessageIds.delete(id)
      cancelImageAttachRetry(id)
      return true
    }

    // Rebuild this message as one mount per image. Work backwards so two images
    // sharing one paragraph anchor preserve their saved order when each uses
    // insertAdjacentHTML('afterend').
    clearImageMessageMount(id)
    let complete = true
    for (const item of [...items].reverse()) {
      const placementId = String(item.placementId || '')
      if (!placementId) continue
      const where = placementInjectionTarget(messageNode, item)
      if (!where.target) { complete = false; continue }
      let mount = null
      try {
        mount = ctx.dom && typeof ctx.dom.inject === 'function'
          ? ctx.dom.inject(where.target, placementMarkup(item), where.position)
          : dom.inject(where.target, placementMarkup(item), where.position)
      } catch (error) {
        console.warn('[Lumi Studio] anchored native image inject failed:', error && error.message ? error.message : error)
      }
      if (!mount) { complete = false; continue }
      imagePlacementMounts.set(placementId, mount)
      imagePlacementRenderKeys.set(placementId, placementRenderKey(item))
      imagePlacementMountMessages.set(placementId, id)
      applyNativeImageSizingToMount(mount)
    }

    if (complete) {
      pendingImageMessageIds.delete(id)
      cancelImageAttachRetry(id)
      return true
    }
    pendingImageMessageIds.add(id)
    return false
  }

  // One event-scoped retry burst handles the common race where the backend
  // finishes just before React mounts the final message. This is not polling:
  // after two frames + one short settle retry we wait for Lumiverse's own
  // CHARACTER_MESSAGE_RENDERED event, like SimTracker's render intent.
  function scheduleImageAttach(messageId) {
    const id = String(messageId || '')
    if (!id || !placementsForMessage(id).length) return false
    pendingImageMessageIds.add(id)
    if (renderImagesIntoMessage(id)) return true
    requestAnimationFrame(() => {
      if (!pendingImageMessageIds.has(id)) return
      if (renderImagesIntoMessage(id)) return
      requestAnimationFrame(() => {
        if (pendingImageMessageIds.has(id)) renderImagesIntoMessage(id)
      })
    })
    cancelImageAttachRetry(id)
    const timer = setTimeout(() => {
      imageAttachRetryTimers.delete(id)
      if (pendingImageMessageIds.has(id)) renderImagesIntoMessage(id)
    }, 180)
    imageAttachRetryTimers.set(id, timer)
    return false
  }

  function refreshImageVisibilityForEvent(payload, changeKind = '') {
    const context = readImageEventContext(payload)
    const activeChat = activeChatIdFromCtx()
    if (context.chatId && activeChat && context.chatId !== activeChat) return
    if (changeKind) {
      // Invalidate reads already in flight before clearing the visible swipe.
      // Pending render callbacks then see an empty cache for this message.
      imagePlacementRefreshSeq++
      clearImageMessageMount(context.messageId)
      imagePlacements = imagePlacements.filter((item) => String(item && item.messageId || '') !== context.messageId)
    }
    const chatId = activeChat || context.chatId
    const change = changeKind ? { changedMessageId: context.messageId, changeKind } : {}
    if (chatId) return refreshImagePlacements(chatId, change).catch((error) => {
      console.log('[Lumi Studio] image visibility refresh failed:', error.message)
    })
  }

  async function refreshImagePlacements(chatId = '', options = {}) {
    const wantedChat = String(chatId || activeChatIdFromCtx() || '')
    const activeChat = activeChatIdFromCtx()
    if (imageRestoreDisposed || (wantedChat && activeChat && wantedChat !== activeChat)) return
    const seq = ++imagePlacementRefreshSeq
    // The frontend can receive a change before the backend lifecycle listener.
    // Carry that fact with the read so old unbound attachments cannot migrate
    // onto the newly selected text in that interval.
    const change = options.changedMessageId ? {
      changedMessageId: String(options.changedMessageId), changeKind: String(options.changeKind || ''),
    } : {}
    const res = await call('get_image_mounts', { chatId: wantedChat, ...change }, 15000)
    if (imageRestoreDisposed || seq !== imagePlacementRefreshSeq) return
    const currentChat = activeChatIdFromCtx()
    if (wantedChat && currentChat && wantedChat !== currentChat) return
    const nextChatId = String(res.chatId || wantedChat || '')
    if (nextChatId && currentChat && nextChatId !== currentChat) return
    if (imagePlacementChatId && nextChatId && imagePlacementChatId !== nextChatId) {
      for (const placementId of [...imagePlacementMounts.keys()]) clearImagePlacementMount(placementId)
    }
    imagePlacementChatId = nextChatId
    if (nextChatId) lastSeenChatId = nextChatId
    imagePlacements = (Array.isArray(res.placements) ? res.placements : [])
      .filter((item) => item && (!nextChatId || String(item.chatId || '') === nextChatId))
    const activePlacementIds = new Set(imagePlacements.map((item) => String(item && item.placementId || '')).filter(Boolean))
    for (const placementId of [...imagePlacementMounts.keys()]) {
      if (!activePlacementIds.has(placementId)) clearImagePlacementMount(placementId)
    }
    const index = placementMessageIndex()
    for (const id of pendingImageMessageIds) {
      if (!index.has(id)) { pendingImageMessageIds.delete(id); cancelImageAttachRetry(id) }
    }
    // Historical offscreen rows are restored when mounted. Do not create a
    // two-frame/timer retry burst for every saved image in a long conversation.
    reconcileVisibleImages()
    return { count: imagePlacements.length, chatId: nextChatId }
  }

  // Chat rows can mount long after the initial placement fetch, without the
  // legacy CHARACTER_MESSAGE_RENDERED event. Observe DOM changes, coalesce
  // work, and touch only saved placements whose message rows are mounted.
  let imageRestoreDisposed = false
  let imageRestoreTimer = null
  let imageRestoreRequest = null
  let imageRestoreLastFetch = 0
  const imageRestoreMessageIds = new Set()
  let imageRestoreAllVisible = false
  function messageIdForImageRestore(node) {
    const element = node && (node.nodeType === 1 ? node : node.parentElement)
    if (!element) return ''
    try {
      if (ctx.dom && typeof ctx.dom.getMessageId === 'function') return String(ctx.dom.getMessageId(element) || '')
    } catch { /* older host fallback */ }
    const row = element.closest && element.closest('[data-message-id], [data-messageid]')
    return row ? String(row.getAttribute('data-message-id') || row.getAttribute('data-messageid') || '') : ''
  }
  function outerImageMessageNode(element, id) {
    let node = element
    while (node && node.parentElement && messageIdForImageRestore(node.parentElement) === id) node = node.parentElement
    return node
  }
  function reconcileVisibleImages(messageIds = null) {
    if (imageRestoreDisposed || document.hidden) return
    const active = activeChatIdFromCtx()
    if (!active || active !== imagePlacementChatId) return
    const index = placementMessageIndex()
    if (messageIds) {
      for (const id of messageIds) {
        if (!index.has(id)) continue
        const node = findMountedMessageElement(id)
        if (node) renderImagesIntoMessage(id, outerImageMessageNode(node, id))
      }
      return
    }
    const mounted = ctx.dom && typeof ctx.dom.listMessageElements === 'function'
      ? ctx.dom.listMessageElements()
      : [...document.querySelectorAll('[data-message-id], [data-messageid]')].map(element => ({ messageId: messageIdForImageRestore(element), element }))
    const seen = new Set()
    for (const row of mounted) {
      const id = String(row.messageId || '')
      if (!index.has(id) || seen.has(id)) continue
      seen.add(id)
      const node = row.element || findMountedMessageElement(id)
      if (node) renderImagesIntoMessage(id, outerImageMessageNode(node, id))
    }
  }
  function queueVisibleImageRestore(messageIds = null) {
    if (imageRestoreDisposed || document.hidden || !imagePlacements.length) return
    if (messageIds) for (const id of messageIds) imageRestoreMessageIds.add(id)
    else imageRestoreAllVisible = true
    if (imageRestoreTimer !== null) return
    imageRestoreTimer = setTimeout(() => {
      imageRestoreTimer = null
      const ids = imageRestoreAllVisible ? null : new Set(imageRestoreMessageIds)
      imageRestoreAllVisible = false
      imageRestoreMessageIds.clear()
      reconcileVisibleImages(ids)
    }, 100)
  }
  async function restoreChatImages(manual = false) {
    if (imageRestoreDisposed) return
    if (imageRestoreRequest) return imageRestoreRequest
    if (!manual && Date.now() - imageRestoreLastFetch < 1500) { queueVisibleImageRestore(); return }
    const chatId = activeChatIdFromCtx()
    if (!chatId) {
      if (manual) setStatus('.ld-image-restore-status', 'Open a chat first.', 'err')
      return
    }
    imageRestoreLastFetch = Date.now()
    const request = (async () => {
      try {
        if (manual) setStatus('.ld-image-restore-status', 'Restoring saved images…')
        const result = await refreshImagePlacements(chatId)
        if (imageRestoreDisposed || chatId !== activeChatIdFromCtx() || !result) return
        reconcileVisibleImages()
        if (manual) setStatus('.ld-image-restore-status', result.count
          ? `${result.count} saved image placement(s) loaded. Older images will reappear as you scroll to their messages.`
          : 'No saved image placements for this chat. Studio-only images are not automatically added.', 'ok')
      } catch (error) {
        if (!imageRestoreDisposed && manual) setStatus('.ld-image-restore-status', 'Could not restore images: ' + error.message, 'err')
      }
    })()
    imageRestoreRequest = request
    try { await request } finally { if (imageRestoreRequest === request) imageRestoreRequest = null }
  }
  const imageRestoreObserver = typeof MutationObserver === 'function' ? new MutationObserver(records => {
    if (imageRestoreDisposed) return
    const index = !document.hidden && imagePlacements.length ? placementMessageIndex() : null
    const affected = new Set()
    const extensionUI = '.ld-panel, .ld-dock, .ld-dock-preview, .ld-pics, .ld-paste, .ld-lightbox, [data-spindle-ext], [data-lumidraw="1"]'
    for (const record of records) {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement
      // Our widget/gallery (and other extensions' widgets) are not chat mounts.
      if (!target || (target.closest && target.closest(extensionUI))) continue
      const id = index ? messageIdForImageRestore(target) : ''
      if (id && index.has(id)) {
        // Our own successful injections must not schedule another restore pass.
        const meaningfulAdded = [...record.addedNodes].some(node => node.nodeType !== 1 ||
          !(node.matches(extensionUI) || node.querySelector('.ld-message-image-host')))
        if (record.removedNodes.length || meaningfulAdded) affected.add(id)
      }
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue
        // Unregistering a host injection does not necessarily cancel a replay
        // callback already queued by an older mounted row. Retire only exact
        // wrappers previously owned by us, never arbitrary message content.
        if (retiredImageMounts.has(node)) { dom.uninject(node); continue }
        for (const host of node.querySelectorAll('.ld-message-image-host')) {
          if (retiredImageMounts.has(host.parentElement)) dom.uninject(host.parentElement)
        }
        if (!index || node.matches(extensionUI)) continue
        const ownId = messageIdForImageRestore(node)
        if (ownId && index.has(ownId) && !node.querySelector('.ld-message-image-host')) affected.add(ownId)
        // First-time virtual rows may arrive inside a newly mounted container.
        for (const row of node.querySelectorAll('[data-message-id], [data-messageid]')) {
          const rowId = messageIdForImageRestore(row)
          if (index.has(rowId)) affected.add(rowId)
        }
      }
    }
    if (affected.size) queueVisibleImageRestore(affected)
  }) : null
  if (imageRestoreObserver) imageRestoreObserver.observe(document.body, { childList: true, subtree: true })
  const onImageRestoreWake = () => { if (!document.hidden) restoreChatImages(false) }
  document.addEventListener('visibilitychange', onImageRestoreWake)
  window.addEventListener('focus', onImageRestoreWake)
  window.addEventListener('pageshow', onImageRestoreWake)
  window.addEventListener('online', onImageRestoreWake)
  const restoreImageButton = $('[data-act="restore-chat-images"]')
  if (restoreImageButton) restoreImageButton.addEventListener('click', () => restoreChatImages(true))

  // Pre-1.3.3 images remain canonical message content owned by Lumiverse's
  // inline-image renderer. Lumi Studio deliberately leaves them alone.
  function applyImageSize() {
    const on = $('.ld-size-images') && $('.ld-size-images').checked
    const row = $('.ld-size-images-row')
    if (row) row.style.display = on ? 'flex' : 'none'
    for (const mount of imagePlacementMounts.values()) applyNativeImageSizingToMount(mount)
  }

  // The slider and the number box are two views of one value.
  for (const [from, to] of [['.ld-image-width', '.ld-image-width-num'], ['.ld-image-width-num', '.ld-image-width']]) {
    const el = $(from)
    if (!el) continue
    el.addEventListener('input', () => {
      const mirror = $(to)
      if (mirror) mirror.value = el.value
      applyImageSize()
      scheduleSettingsSave()
    })
  }
  if ($('.ld-size-images')) {
    $('.ld-size-images').addEventListener('change', () => { applyImageSize(); scheduleSettingsSave() })
  }
  if ($('.ld-optimized-previews')) {
    $('.ld-optimized-previews').addEventListener('change', () => {
      settings.optimizedPreviews = $('.ld-optimized-previews').checked
      renderHistory()
      refreshNativePreviewSources()
      scheduleSettingsSave()
    })
  }
  if ($('.ld-delete-chat-images')) {
    $('.ld-delete-chat-images').addEventListener('change', scheduleSettingsSave)
  }

  // --- wardrobe of record -----------------------------------------------------
  // These rows edit the complete per-chat outfit, not just its visible layers.
  // A manual correction is current state, not a lock against later story changes.
  let wardrobeLibrary = []
  let wardrobeReadSequence = 0
  let wardrobeRefreshTimer = null
  let wardrobeViewEpoch = 0
  let wardrobeReview = null
  let wardrobeReviewSequence = 0

  function currentWardrobeChatId() {
    return String(activeChatIdFromCtx() || lastSeenChatId || '')
  }

  function wardrobeContextCurrent(chatId, epoch) {
    return epoch === wardrobeViewEpoch && String(chatId) === currentWardrobeChatId()
  }

  function rememberWardrobeDiagnostic(patch, chatId = currentWardrobeChatId()) {
    if (!chatId) return
    const previous = wardrobeDiagnosticsByChat.get(chatId) || {}
    wardrobeDiagnosticsByChat.set(chatId, {
      ...previous, ...patch, version: EXTENSION_VERSION, chatId,
      ...(patch.error ? { errorAt: new Date().toISOString() } : {}),
      updatedAt: new Date().toISOString(),
    })
    if (chatId === currentWardrobeChatId()) renderWardrobeDiagnostics()
  }

  function renderWardrobeDiagnostics() {
    const box = $('.ld-wardrobe-diagnostics')
    if (!box) return
    const diagnostic = wardrobeDiagnosticsByChat.get(currentWardrobeChatId())
    box.replaceChildren()
    box.hidden = !diagnostic
    if (!diagnostic) return
    if (diagnostic.error) {
      const error = document.createElement('p')
      error.className = 'ld-status ld-err ld-wardrobe-last-error'
      error.textContent = 'Last wardrobe error: ' + diagnostic.error
      box.append(error)
    }
    const copy = document.createElement('button')
    copy.className = 'ld-btn ld-compact'
    copy.dataset.act = 'wardrobe-copy-details'
    copy.textContent = 'Copy wardrobe error/details'
    const details = document.createElement('details')
    const summary = document.createElement('summary')
    summary.textContent = 'Wardrobe details'
    const report = document.createElement('pre')
    report.style.cssText = 'white-space:pre-wrap;max-height:24rem;overflow:auto'
    report.textContent = JSON.stringify(diagnostic, null, 2)
    details.append(summary, report)
    const fallback = document.createElement('textarea')
    fallback.className = 'ld-wardrobe-copy-text'
    fallback.readOnly = true
    fallback.hidden = true
    fallback.setAttribute('aria-label', 'Wardrobe details to copy')
    const result = document.createElement('div')
    result.className = 'ld-help ld-wardrobe-copy-status'
    result.setAttribute('role', 'status')
    box.append(copy, details, fallback, result)
  }

  function resetWardrobeView() {
    wardrobeViewEpoch++
    wardrobeReadSequence++
    wardrobeReviewSequence++
    wardrobeReview = null
    const panel = $('.ld-wardrobe-review-panel')
    if (panel) { panel.replaceChildren(); panel.hidden = true }
    const button = $('[data-act="wardrobe-review"]')
    if (button) { button.disabled = false; button.textContent = 'Review wardrobe' }
    const sync = $('[data-act="wardrobe-sync"]')
    if (sync) { sync.disabled = false; sync.textContent = 'Sync latest passage' }
    const disputes = $('.ld-wardrobe-disputes')
    if (disputes) disputes.textContent = ''
    renderWardrobeDiagnostics()
  }

  function renderWardrobeReview(review) {
    const box = $('.ld-wardrobe-review-panel')
    if (!box) return
    box.replaceChildren()
    box.hidden = false
    const heading = document.createElement('h4')
    heading.textContent = 'Choose the current complete outfit'
    const description = document.createElement('p')
    description.className = 'ld-help'
    const lookback = review.lookback || {}
    description.textContent = `Reviewed ${Number(lookback.count) || 0} recent story messages${lookback.limited ? ' (history was limited)' : ''}. Older or unstated clothing may be missing. Check layers and shoes. Only your chosen outfits will be applied; unresolved choices keep the saved record.`
    box.append(heading, description)
    for (const note of review.notes || []) {
      const line = document.createElement('p')
      line.className = 'ld-help'
      line.textContent = String(note)
      box.append(line)
    }
    for (const row of review.rows || []) {
      const group = document.createElement('fieldset')
      group.style.cssText = 'margin:8px 0;padding:10px;min-width:0'
      const legend = document.createElement('legend')
      legend.textContent = String(row.name || row.ref || 'Character')
      const current = document.createElement('div')
      current.className = 'ld-help'
      current.textContent = 'Saved now: ' + (Array.isArray(row.current) ? row.current.join(', ') : String(row.current || ''))
      const reason = document.createElement('div')
      reason.className = 'ld-help'
      reason.textContent = String(row.reason || '')
      const select = document.createElement('select')
      select.className = 'ld-wardrobe-review-choice'
      select.dataset.rowId = String(row.id)
      select.setAttribute('aria-label', 'Current outfit for ' + String(row.name || row.ref || 'character'))
      select.style.width = '100%'
      const unresolved = document.createElement('option')
      unresolved.value = ''
      unresolved.textContent = 'Leave unresolved — make no change'
      select.append(unresolved)
      for (const choice of row.choices || []) {
        const option = document.createElement('option')
        option.value = String(choice.id)
        const tags = Array.isArray(choice.tags) ? choice.tags.join(', ') : String(choice.tags || '')
        option.textContent = String(choice.label || choice.id) + (tags ? ' — ' + tags : '')
        select.append(option)
      }
      const evidence = document.createElement('div')
      evidence.className = 'ld-help ld-wardrobe-review-evidence'
      evidence.style.whiteSpace = 'pre-wrap'
      evidence.textContent = 'Choose an option to see its source and story evidence.'
      select.addEventListener('change', () => {
        const choice = (row.choices || []).find(item => String(item.id) === select.value)
        const quotes = choice && (Array.isArray(choice.evidence) ? choice.evidence : [choice.evidence]).filter(Boolean)
        evidence.textContent = choice ? ['Source: ' + String(choice.source || 'not recorded'), ...(quotes || []).map(quote => String(quote))].join('\n') : 'No choice made; the saved record will stay as it is.'
        const apply = box.querySelector('[data-act="wardrobe-review-apply"]')
        if (apply) apply.disabled = ![...box.querySelectorAll('.ld-wardrobe-review-choice')].some(item => item.value)
      })
      group.append(legend, current, reason, select, evidence)
      box.append(group)
    }
    const apply = document.createElement('button')
    apply.className = 'ld-btn ld-primary'
    apply.dataset.act = 'wardrobe-review-apply'
    apply.textContent = 'Apply chosen outfits'
    apply.disabled = true
    const close = document.createElement('button')
    close.className = 'ld-btn'
    close.dataset.act = 'wardrobe-review-close'
    close.textContent = 'Close review'
    box.append(apply, close)
  }

  if ($('[data-act="wardrobe-review"]')) {
    $('[data-act="wardrobe-review"]').addEventListener('click', async (event) => {
      const chatId = currentWardrobeChatId(), epoch = wardrobeViewEpoch
      if (!chatId) { setStatus('.ld-wardrobe-status', 'Select a chat before reviewing its wardrobe.', 'err'); return }
      const sequence = ++wardrobeReviewSequence
      const button = event.currentTarget
      button.disabled = true
      button.textContent = 'Reviewing…'
      rememberWardrobeDiagnostic({ operation: 'review', requestAt: new Date().toISOString() }, chatId)
      wardrobeReview = null
      const box = $('.ld-wardrobe-review-panel')
      box.replaceChildren(); box.hidden = false
      box.textContent = 'Reading bounded recent clothing history. No outfit will change until you choose and apply it…'
      try {
        const res = await call('wardrobe_review', { chatId }, 300000)
        if (!wardrobeContextCurrent(chatId, epoch) || sequence !== wardrobeReviewSequence) return
        if (!res.review || !res.review.id) throw new Error('The wardrobe review returned no usable choices.')
        wardrobeReview = { ...res.review, chatId }
        rememberWardrobeDiagnostic({ operation: 'review', review: res.review }, chatId)
        renderWardrobeReview(wardrobeReview)
      } catch (error) {
        if (!wardrobeContextCurrent(chatId, epoch) || sequence !== wardrobeReviewSequence) return
        box.textContent = 'Wardrobe review could not finish. Your saved outfits are unchanged.'
        setStatus('.ld-wardrobe-status', String(error.message || error), 'err')
      } finally {
        if (wardrobeContextCurrent(chatId, epoch) && sequence === wardrobeReviewSequence) {
          button.disabled = false; button.textContent = 'Review wardrobe'
        }
      }
    })
  }

  if ($('.ld-wardrobe-review-panel')) {
    $('.ld-wardrobe-review-panel').addEventListener('click', async event => {
      const close = event.target.closest('[data-act="wardrobe-review-close"]')
      if (close) {
        wardrobeReviewSequence++; wardrobeReview = null
        $('.ld-wardrobe-review-panel').hidden = true
        return
      }
      const button = event.target.closest('[data-act="wardrobe-review-apply"]')
      if (!button || button.disabled || !wardrobeReview) return
      const chatId = wardrobeReview.chatId, epoch = wardrobeViewEpoch, reviewId = wardrobeReview.id
      const sequence = wardrobeReviewSequence
      if (!wardrobeContextCurrent(chatId, epoch)) return
      const selections = {}
      for (const select of $('.ld-wardrobe-review-panel').querySelectorAll('.ld-wardrobe-review-choice')) {
        if (select.value) selections[select.dataset.rowId] = select.value
      }
      if (!Object.keys(selections).length) return
      button.disabled = true
      for (const select of $('.ld-wardrobe-review-panel').querySelectorAll('select')) select.disabled = true
      rememberWardrobeDiagnostic({ operation: 'review_apply', reviewId, selections, requestAt: new Date().toISOString() }, chatId)
      try {
        const res = await call('wardrobe_review_apply', { chatId, reviewId, selections }, 30000)
        if (!wardrobeContextCurrent(chatId, epoch) || sequence !== wardrobeReviewSequence) return
        wardrobeReview = res.review ? { ...res.review, chatId } : null
        rememberWardrobeDiagnostic({ operation: 'review_apply', applied: res.applied, review: res.review || null, notes: res.notes || [] }, chatId)
        setStatus('.ld-wardrobe-status', `${Number(res.applied) || 0} outfit correction(s) applied. Unresolved choices were left as they were. Automatic tracking continues.`, 'good')
        if (wardrobeReview && wardrobeReview.status === 'needs-review') renderWardrobeReview(wardrobeReview)
        else $('.ld-wardrobe-review-panel').hidden = true
        await loadWardrobe(true, false, chatId)
      } catch (error) {
        if (!wardrobeContextCurrent(chatId, epoch) || sequence !== wardrobeReviewSequence) return
        setStatus('.ld-wardrobe-status', String(error.message || error), 'err')
      } finally {
        if (wardrobeContextCurrent(chatId, epoch) && sequence === wardrobeReviewSequence) {
          button.disabled = false
          for (const select of $('.ld-wardrobe-review-panel').querySelectorAll('select')) select.disabled = false
        }
      }
    })
  }

  if ($('.ld-wardrobe-diagnostics')) {
    $('.ld-wardrobe-diagnostics').addEventListener('click', async event => {
      if (!event.target.closest('[data-act="wardrobe-copy-details"]')) return
      const chatId = currentWardrobeChatId(), epoch = wardrobeViewEpoch
      const diagnostic = wardrobeDiagnosticsByChat.get(chatId)
      if (!diagnostic) return
      const text = JSON.stringify(diagnostic, null, 2)
      try {
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') throw new Error('Clipboard unavailable')
        await navigator.clipboard.writeText(text)
        if (wardrobeContextCurrent(chatId, epoch)) $('.ld-wardrobe-copy-status').textContent = 'Wardrobe details copied.'
      } catch (_) {
        if (!wardrobeContextCurrent(chatId, epoch)) return
        const fallback = $('.ld-wardrobe-copy-text')
        fallback.value = text; fallback.hidden = false
        fallback.focus(); fallback.select()
        $('.ld-wardrobe-copy-status').textContent = 'Automatic copying is unavailable. Copy the selected details below.'
      }
    })
  }

  function refreshTrackedWardrobe(chatId) {
    if (wardrobeRefreshTimer) clearTimeout(wardrobeRefreshTimer)
    wardrobeRefreshTimer = setTimeout(() => {
      wardrobeRefreshTimer = null
      if (String(chatId) === String(activeChatIdFromCtx() || lastSeenChatId || '')) loadWardrobe(true, false, chatId)
    }, 150)
  }

  function renderCastMembers(rows, hiddenLead, chatId) {
    const box = $('.ld-cast-members')
    if (!box) return
    box.replaceChildren()
    box.dataset.chatId = chatId || currentWardrobeChatId()
    for (const row of rows || []) {
      // Old outfit notes remain editable in Clothing tracking. They aren't people.
      if (!row || row.orphan || !(row.name || row.ref)) continue
      const name = row.name || row.ref
      const chip = document.createElement('span')
      chip.className = 'ld-cast-member'
      const label = document.createElement(row.id ? 'button' : 'span')
      label.textContent = name
      if (row.id) {
        label.type = 'button'
        label.className = 'ld-cast-member-open'
        label.dataset.id = row.id
        label.title = 'Open sheet · ' + (row.appearance || name)
      }
      chip.appendChild(label)
      const note = row.ref === 'persona' ? 'playing as' : row.chatRole === 'character' ? 'chat character' : row.declared ? 'story' : ''
      if (note) chip.appendChild(Object.assign(document.createElement('small'), { textContent: '(' + note + ')' }))
      if (row.ref !== 'persona' && (row.id || row.leadAnchor)) {
        const drop = document.createElement('button')
        drop.type = 'button'
        drop.className = 'ld-cast-remove'
        drop.textContent = 'Remove'
        drop.setAttribute('aria-label', 'Remove ' + name + ' from this chat')
        drop.dataset.id = row.id || ''
        drop.dataset.ref = row.ref
        drop.dataset.name = name
        drop.dataset.lead = row.leadAnchor || ''
        chip.appendChild(drop)
      }
      box.appendChild(chip)
    }
    if (!box.childElementCount) box.textContent = 'Nobody in this cast yet.'
    if (hiddenLead && !wardrobeLibrary.some(item => item.id === hiddenLead.id)) {
      const restore = document.createElement('button')
      restore.type = 'button'
      restore.className = 'ld-btn ld-compact ld-restore-lead'
      restore.textContent = 'Restore chat character'
      box.appendChild(restore)
    }
  }

  function renderWardrobeRows(rows, hiddenLead, chatId) {
    renderCastMembers(rows, hiddenLead, chatId)
    wardrobeReadSequence++
    const box = $('.ld-wardrobe-rows')
    if (!box) return
    if (!rows || !rows.length) {
      box.innerHTML = '<div class="ld-help" style="margin:0">No characters here yet. This chat starts from its current Lumiverse character/persona; add saved characters here. Normal story scans can also discover declared characters.</div>'
      return
    }
    box.innerHTML = rows.map((row) => {
      const name = String(row.name || row.ref).replace(/[<>&]/g, '')
      const attrName = name.replace(/"/g, '')
      const ref = String(row.ref || '').replace(/[<>&"]/g, '')
      const tags = String(row.tags || '').replace(/"/g, '&quot;')
      const hint = row.tags ? '' : (row.fallback ? `falls back to: ${String(row.fallback).replace(/[<>&]/g, '')}` : 'nothing recorded')
      const sourceLabels = {
        manual: 'manually set',
        'latest-passage': 'synced from latest passage',
        'scene-card': 'updated from the scene card',
        'scene-core': 'updated by the experimental scene core',
        'story-parser': 'updated by the story parser',
        'story-declaration': 'updated by the story declaration',
        'image-correction': 'corrected from an image',
        remembered: 'remembered wardrobe',
        default: 'saved character default',
        none: 'no clothing recorded',
      }
      const source = sourceLabels[String(row.wardrobeSource || '')] || 'remembered wardrobe'
      const when = Number(row.wardrobeAt) > 0
        ? ` · ${new Date(Number(row.wardrobeAt)).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
        : ''
      const evidenceText = String(row.wardrobeEvidence || '').replace(/[<>&]/g, '').trim()
      const evidence = evidenceText ? ` · “${evidenceText.slice(0, 120)}”` : ''
      const provenance = `<div class="ld-help ld-wardrobe-provenance" style="margin:2px 0 0 2px">${row.chatRole === 'character' ? 'Chat lead · ' : ''}Current source: ${source}${when}${evidence}</div>`
      // A story-declared character can be removed; one you wrote by hand is only
      // unlinked from this preset. The mark says which, so the button is never a
      // surprise. "any chat" means it predates chat scoping and cannot be
      // attributed — it will keep showing up everywhere until it goes.
      const mark = row.declared
        ? '<span title="added by the story rather than by you — × deletes it" style="opacity:.55">  (story)</span>'
        : ''
      // WHAT THIS ROW CONTRIBUTES. The input edits clothes; these are the tags
      // that describe the person, and they were invisible — so a story's guess
      // at somebody looked exactly like the version you wrote yourself.
      const appearanceText = String(row.appearance || '').replace(/[<>&]/g, '')
      const appearance = appearanceText
        ? '<div style="font-size:10px;opacity:.5;margin-left:2px">' + appearanceText + '</div>'
        : ''
      // Swap a story-invented character for one you wrote. The story's version is
      // a guess at somebody you may already have properly written elsewhere — in
      // a lorebook, say — and this is how you say "use mine".
      const swap = row.id
        ? `<select class="ld-wardrobe-swap" data-id="${row.id}" title="Use a character from your library instead" style="max-width:120px">` +
          `<option value="">— use mine —</option>` +
          wardrobeLibrary.filter((item) => item.id !== row.id)
            .map((item) => `<option value="${String(item.id).replace(/"/g, '')}">${String(item.name || '').replace(/[<>&]/g, '')}</option>`)
            .join('') + '</select>'
        : ''
      const remove = row.id
        ? `<button type="button" class="ld-btn ld-compact" data-act="wardrobe-drop" data-ref="${ref}" title="Remove ${attrName} from this chat’s cast" style="padding:2px 7px">×</button>`
        : ''
      // WHERE THESE TAGS LIVE, and a way to get there. "Lumi Studio has the Fanny
      // character saved somehow, somewhere cause the image it produced used the
      // lumicast tags. But I can't find where it is to edit it." A row that
      // produced tags but gives no route to the thing that owns them is the
      // difference between saved and editable.
      const where = row.source === 'library'
        ? 'a saved character — click to edit it'
        : row.source === 'cast'
          ? 'stored in the bound cast'
          : row.source === 'chat'
            ? 'the active chat character/persona'
            : 'no profile behind this row — only a wardrobe note'
      const opener = (row.source === 'library' && row.id)
        ? `<a href="#" class="ld-wardrobe-open" data-id="${row.id}" title="${where}" style="min-width:96px;font-size:12px;opacity:.8;text-decoration:underline;cursor:pointer">${name}${row.orphan ? ' *' : ''}${mark}</a>`
        : `<span title="${where}" style="min-width:96px;font-size:12px;opacity:.8">${name}${row.orphan ? ' *' : ''}${mark}</span>`
      return `<div class="ld-wardrobe-row" data-ref="${ref}" style="margin-bottom:8px">
      <div style="display:flex;gap:6px;align-items:center">
        ${opener}
        <input class="ld-wardrobe-input" data-ref="${ref}" aria-label="${attrName}'s complete current outfit" title="Separate garments with commas; include underlayers and shoes, even when hidden in the image" style="flex:1" value="${tags}" placeholder="${hint}" />
        <button class="ld-btn ld-compact" data-act="wardrobe-save-one" data-ref="${ref}" data-name="${attrName}" title="Correct only ${attrName}'s current outfit; later story clothing changes can still update it">Save</button>
        <button class="ld-btn ld-compact" data-act="wardrobe-clear-one" data-ref="${ref}" data-name="${attrName}" title="Clear only ${attrName}'s current outfit and return to the saved default"${row.tags ? '' : ' disabled'}>Clear</button>
        ${swap}
        ${remove}
      </div>
      ${provenance}
      ${appearance}
      </div>`
    }).join('')
  }

  // The wardrobe record is keyed by chat, but the settings panel is not opened by
  // a chat event and so has never known which chat it is looking at. It sent
  // nothing and let the backend guess with chats.getActive — and when the host
  // does not answer that, the key collapses to '' and EVERY chat shares one
  // wardrobe bucket. Two stories with the same cast then overwrite each other,
  // invisibly, in both directions.
  //
  // The events already carry a chat id. Remembering the last one we saw is a far
  // better answer than a guess, because it is the chat whose messages actually
  // reached us.
  function renderCasts(res) {
    const pick = $('.ld-cast-pick')
    if (!pick) return
    const casts = res.casts || []
    const esc = (value) => String(value || '').replace(/[<>&"]/g, '')
    pick.innerHTML = ['<option value="">(none — use this chat only)</option>']
      .concat(casts.map((cast) =>
        `<option value="${esc(cast.id)}"${cast.id === res.boundId ? ' selected' : ''}>${esc(cast.name)}</option>`))
      .join('')
    const active = casts.find((cast) => cast.id === res.boundId)
    const personaPick = $('.ld-chat-persona')
    if (personaPick) {
      personaPick.innerHTML = ['<option value="">(none — use the cast\'s persona)</option>']
        .concat((res.personas || []).map((item) =>
          `<option value="${esc(item.id)}"${item.id === res.personaId ? ' selected' : ''}>${esc(item.name)}</option>`))
        .join('')
    }
    const fantasyBox = $('.ld-cast-fantasy')
    if (fantasyBox) fantasyBox.checked = !!(active && active.fantasy)
    const summary = $('.ld-cast-summary')
    if (summary) {
      // The live people appear just above. A second list from the saved
      // cast can disagree with it when a host card or persona takes a role.
      summary.textContent = res.sharedWith > 0
        ? `Shared with ${res.sharedWith} other chat${res.sharedWith === 1 ? '' : 's'}. Editing membership here gives this chat its own copy.`
        : ''
      summary.style.color = res.sharedWith > 0 ? 'var(--ld-warn, #d9a441)' : ''
    }
  }

  async function loadCasts(payload = {}) {
    const requestedChatId = String(payload.chatId || lastSeenChatId || '')
    try {
      const res = await call('casts', { ...payload, chatId: requestedChatId }, 15000)
      // A slow reply from the chat we just left must never repaint the new chat's panel.
      if (requestedChatId && lastSeenChatId && requestedChatId !== String(lastSeenChatId)) return res
      renderCasts(res)
      return res
    } catch (e) {
      if (!requestedChatId || requestedChatId === String(lastSeenChatId || '')) setStatus('.ld-cast-status', e.message, 'err')
      return null
    }
  }

  if ($('.ld-cast-pick')) {
    $('.ld-cast-pick').addEventListener('change', async (event) => {
      const res = await loadCasts({ bind: event.target.value })
      if (!res) return
      setStatus('.ld-cast-status', res.boundId
        ? 'This chat now uses that cast. Images and the wardrobe follow it.'
        : 'No saved cast bound — this chat now uses its own current character/persona.', 'good')
      loadWardrobe(true)
    })
  }
  async function artistCall(payload, done) {
    try { done(await call('artist_index', payload, 20000)) }
    catch (e) { setStatus('.ld-artist-status', e.message, 'err') }
  }
  const artistReport = (res) => {
    if (!res.count) return setStatus('.ld-artist-status', 'No index loaded — artist tags are not being checked.', '')
    if (!(res.problems || []).length) {
      const checked = (res.checked || []).length
      return setStatus('.ld-artist-status',
        `${res.count.toLocaleString()} names loaded. ${checked ? `All ${checked} artist tag${checked === 1 ? '' : 's'} in this preset are known.` : 'This preset has no artist tags.'}`, 'good')
    }
    setStatus('.ld-artist-status', res.problems.map((item) =>
      item.suggestion ? `${item.tag} is unknown — did you mean ${item.suggestion}?` : `${item.tag} is unknown`).join(' · '), 'err')
  }
  if ($('[data-act="artist-load"]')) {
    $('[data-act="artist-load"]').addEventListener('click', () => {
      const box = $('.ld-artist-index')
      if (!box || !box.value.trim()) return setStatus('.ld-artist-status', 'Paste an artist list first.', 'err')
      setStatus('.ld-artist-status', 'Reading…', '')
      artistCall({ text: box.value }, (res) => {
        // Not kept in the box: a megabyte of names in a textarea makes the panel
        // crawl, and it is saved now anyway.
        box.value = ''
        setStatus('.ld-artist-status', `${res.count.toLocaleString()} artist names loaded.`, 'good')
      })
    })
  }
  if ($('[data-act="artist-check"]')) {
    $('[data-act="artist-check"]').addEventListener('click', () => artistCall({}, artistReport))
  }
  if ($('[data-act="artist-clear"]')) {
    $('[data-act="artist-clear"]').addEventListener('click', () => artistCall({ clear: true }, () =>
      setStatus('.ld-artist-status', 'Index cleared. Artist tags are no longer checked.', '')))
  }

  if ($('.ld-chat-persona')) {
    $('.ld-chat-persona').addEventListener('change', async (event) => {
      const label = event.target.options[event.target.selectedIndex].textContent
      try {
        const res = await call('casts', { chatId: lastSeenChatId, persona: event.target.value }, 15000)
        renderCasts(res)
        loadWardrobe(true)
        setStatus('.ld-cast-status', event.target.value
          ? `This chat is played as ${label}.`
          : "This chat falls back to the cast's persona.", 'good')
      } catch (e) { setStatus('.ld-cast-status', e.message, 'err') }
    })
  }

  if ($('.ld-cast-fantasy')) {
    $('.ld-cast-fantasy').addEventListener('change', async (event) => {
      const castId = $('.ld-cast-pick') && $('.ld-cast-pick').value
      if (!castId) { setStatus('.ld-cast-status', 'Bind a cast first.', 'err'); return }
      await loadCasts({ castId, fantasy: event.target.checked })
      setStatus('.ld-cast-status', event.target.checked
        ? 'Fantasy setting. Elves and pointed ears will not be negated in this story.'
        : 'Contemporary setting. Stray fantasy species will be negated again.', 'good')
    })
  }
  if ($('[data-act="cast-duplicate"]')) {
    $('[data-act="cast-duplicate"]').addEventListener('click', async () => {
      const current = $('.ld-cast-pick') && $('.ld-cast-pick').value
      if (!current) { setStatus('.ld-cast-status', 'Pick a cast to copy first.', 'err'); return }
      const res = await loadCasts({ duplicate: current })
      if (!res) return
      setStatus('.ld-cast-status', 'Copied. This chat uses the copy; the original story keeps its own.', 'good')
      loadWardrobe(true)
    })
  }

  async function loadWardrobe(quiet = true, scan = false, explicitChatId = '') {
    const sequence = ++wardrobeReadSequence
    const epoch = wardrobeViewEpoch
    const requestedChatId = String(explicitChatId || currentWardrobeChatId())
    try {
      const res = await call('wardrobe', { chatId: requestedChatId, scan }, 30000)
      if (sequence !== wardrobeReadSequence || !wardrobeContextCurrent(requestedChatId, epoch)) return res
      // Chat switches can happen while this request is in flight. Keep old data from
      // flashing back into the panel after the new chat is already active.
      if (requestedChatId && lastSeenChatId && requestedChatId !== String(lastSeenChatId)) return res
      wardrobeLibrary = res.library || []
      const disputes = Array.isArray(res.wardrobeDisputes) ? res.wardrobeDisputes : []
      const disputeStatus = $('.ld-wardrobe-disputes')
      if (disputeStatus) disputeStatus.textContent = disputes.length
        ? `${disputes.length} clothing detail(s) need confirmation. Automatic tracking continues. Review wardrobe can help resolve them.` : ''
      if (disputes.length || wardrobeDiagnosticsByChat.has(requestedChatId)) {
        rememberWardrobeDiagnostic({ wardrobeDisputes: disputes, storyContinuity: res.storyContinuity || null }, requestedChatId)
      }
      if (res.storyContinuity) receiveStoryContinuity(res.chatId || requestedChatId, res.storyContinuity)
      // The Characters tab was loaded once, at init. A story that invents
      // somebody mid-chat writes a real, editable character the panel never
      // hears about — so the tab keeps showing the list from when it opened and
      // the new entry looks like it does not exist. It did; it was just never
      // sent. Any wardrobe read now refreshes it.
      if (Array.isArray(res.characters)) { characters = res.characters; renderCharacterList() }
      if (quiet && $('.ld-wardrobe-rows') && $('.ld-wardrobe-rows').contains(document.activeElement)) return res
      renderWardrobeRows(res.rows, res.hiddenLead, res.chatId)
      renderWardrobeAdd(res.rows)
      if (quiet) return
      const where = res.chatId
        ? `Read from "${res.preset || 'no preset'}" · chat ${String(res.chatId).slice(-8)}`
        : `Read from "${res.preset || 'no preset'}" · NO CHAT IDENTIFIED — every chat is sharing one wardrobe record`
      const found = res.added && res.added.length ? ` Added from the story: ${res.added.join(', ')}.` : ''
      // Legacy explicit scan callers can still discover story declarations.
      // The Refresh button itself only reloads stored clothing.
      const wore = res.dressed && res.dressed.length
        ? ` The story re-dressed ${res.dressed.map((item) => item.name).join(', ')}.` : ''
      setStatus('.ld-wardrobe-status', scan
        ? where + '.' + found + wore
        : `Reloaded this chat's saved wardrobe state.`, res.chatId ? 'good' : 'err')
    } catch (e) {
      if (sequence !== wardrobeReadSequence || !wardrobeContextCurrent(requestedChatId, epoch)) return
      setStatus('.ld-wardrobe-status', e.message, 'err')
    }
  }

  // The "Add a saved character" list only knew the library from when the chat
  // loaded, so a character made a minute ago (LumiCast → Fill → Save) needed a
  // full reload to show up. Reload it whenever the library changes or Story opens.
  var castAddRefreshTimer = 0
  function refreshCastAddList() {
    if (!$('.ld-wardrobe-add')) return
    clearTimeout(castAddRefreshTimer)
    castAddRefreshTimer = setTimeout(() => {
      loadWardrobe(true, false).catch(() => {})
      loadCasts({ chatId: currentWardrobeChatId() })
      $('.ld-simple-refresh')?.click()
    }, 150)
  }

  function renderWardrobeAdd(rows) {
    const select = $('.ld-wardrobe-add')
    if (!select) return
    const present = new Set((rows || []).map((row) => row.id).filter(Boolean))
    const options = wardrobeLibrary.filter((item) => !present.has(item.id))
    select.innerHTML = '<option value="">— add someone from your library —</option>' + options.map((item) => {
      // Two entries can share a name. Say which one the story invented and show
      // the start of its tags, or the picker is a coin flip.
      const label = String(item.name || '') + (item.story ? '  (story\u2019s version)' : '') +
        (item.tags ? '  \u00b7 ' + item.tags : '')
      const option = document.createElement('option')
      option.value = item.id
      option.textContent = label
      return option.outerHTML
    }).join('')
  }

  let castEditPending = false
  async function editMembership(change, message) {
    const chatId = currentWardrobeChatId(), epoch = wardrobeViewEpoch
    const box = $('.ld-cast-members')
    if (castEditPending) return
    if (!chatId || box?.dataset.chatId !== chatId) {
      setStatus('.ld-cast-status', 'Wait for this chat to load before editing its cast.', 'err')
      return
    }
    castEditPending = true
    setStatus('.ld-cast-status', 'Updating cast…', '')
    try {
      const res = await call('wardrobe', { chatId, ...change }, 30000)
      if (!wardrobeContextCurrent(chatId, epoch)) return
      wardrobeLibrary = res.library || []
      if (Array.isArray(res.characters)) characters = res.characters
      renderWardrobeRows(res.rows, res.hiddenLead, res.chatId)
      renderWardrobeAdd(res.rows)
      loadCasts({ chatId })
      loadLibStories(true)
      $('.ld-simple-refresh')?.click()
      setStatus('.ld-cast-status', message, 'good')
      setStatus('.ld-wardrobe-status', message, 'good')
    } catch (e) {
      if (!wardrobeContextCurrent(chatId, epoch)) return
      setStatus('.ld-cast-status', e.message, 'err')
      setStatus('.ld-wardrobe-status', e.message, 'err')
    } finally { castEditPending = false }
  }

  function removeMember(button) {
    const { id, name, lead } = button.dataset
    if (!window.confirm(`Remove “${name}” from this chat’s cast? Library sheets and other chats stay intact.`)) return
    return editMembership(id ? { remove: [id] } : { hideLead: lead }, `Removed “${name}” from this chat.`)
  }

  if ($('[data-act="wardrobe-add"]')) {
    $('[data-act="wardrobe-add"]').addEventListener('click', () => {
      const select = $('.ld-wardrobe-add')
      if (!select?.value) { setStatus('.ld-cast-status', 'Pick a saved character first.', 'err'); return }
      const label = select.options[select.selectedIndex].textContent.split('  ')[0]
      return editMembership({ add: select.value }, `Added “${label}” to this chat.`)
    })
  }

  if ($('[data-act="wardrobe-refresh"]')) {
    $('[data-act="wardrobe-refresh"]').addEventListener('click', () => {
      setStatus('.ld-wardrobe-status', 'Reloading the saved wardrobe…', '')
      loadWardrobe(false, false)
    })
  }
  if ($('[data-act="wardrobe-sync"]')) {
    $('[data-act="wardrobe-sync"]').addEventListener('click', async (event) => {
      const chatId = currentWardrobeChatId(), epoch = wardrobeViewEpoch
      if (!chatId) { setStatus('.ld-wardrobe-status', 'Select a chat before syncing its wardrobe.', 'err'); return }
      const button = event.currentTarget
      const oldText = button.textContent
      button.disabled = true
      button.textContent = 'Syncing…'
      rememberWardrobeDiagnostic({ operation: 'sync_latest', requestAt: new Date().toISOString() }, chatId)
      setStatus('.ld-wardrobe-status', 'Parsing the latest story passage for explicit clothing changes. No image will be generated…', '')
      try {
        const res = await call('wardrobe', { chatId, syncLatest: true }, 300000)
        if (!wardrobeContextCurrent(chatId, epoch)) return
        rememberWardrobeDiagnostic({ operation: 'sync_latest', messageId: res.syncMessageId || '', syncDiagnostics: res.syncDiagnostics || {}, syncRejected: res.syncRejected || [] }, chatId)
        wardrobeLibrary = res.library || wardrobeLibrary
        if (Array.isArray(res.characters)) { characters = res.characters; renderCharacterList() }
        renderWardrobeRows(res.rows, res.hiddenLead, res.chatId)
        renderWardrobeAdd(res.rows)
        loadCasts({ chatId }).catch(() => {})
        const updates = res.synced || []
        const ignored = res.syncRejected || []
        const jev = res.syncDiagnostics && res.syncDiagnostics.jevReview
        if (jev) renderJevReport(jev)
        if (updates.length) {
          const names = updates.map((item) => item.name).join(', ')
          const suffix = ignored.length ? ` ${ignored.length} unsupported proposal${ignored.length === 1 ? ' was' : 's were'} ignored.` : ''
          setStatus('.ld-wardrobe-status', `Synced ${names} from the latest passage. No image was generated.${suffix}`, 'good')
        } else {
          const suffix = ignored.length ? ` ${ignored[0]}` : ''
          const status = res.syncDiagnostics && res.syncDiagnostics.status
          const message = jev && jev.mode === 'active' ? (jev.status === 'ok' ? 'Jev retained the established wardrobe: no sufficiently supported change. See the item decisions below.' : jev.message)
            : status === 'unchanged' ? 'The proposed outfit matches the saved record; nothing needed updating.'
            : status === 'no-proposals' ? 'The parser returned no clothing updates, and no direct dressing statement was recovered.'
            : ignored.length ? 'Clothing updates could not be applied.'
            : 'No clothing update was applied.'
          setStatus('.ld-wardrobe-status', message + suffix, ignored.length ? 'err' : 'good')
        }
        if (res.syncDiagnostics) {
          const statusEl = $('.ld-wardrobe-status')
          const details = document.createElement('details')
          const summary = document.createElement('summary')
          summary.textContent = 'Clothing sync details'
          const report = document.createElement('pre')
          report.style.whiteSpace = 'pre-wrap'
          report.style.maxHeight = '24rem'
          report.style.overflow = 'auto'
          report.textContent = JSON.stringify({ messageId: res.syncMessageId, ...res.syncDiagnostics }, null, 2)
          details.append(summary, report)
          if (statusEl) statusEl.append(details)
        }
      } catch (e) {
        if (!wardrobeContextCurrent(chatId, epoch)) return
        setStatus('.ld-wardrobe-status', e.message, 'err')
      } finally {
        if (wardrobeContextCurrent(chatId, epoch)) {
          button.disabled = false
          button.textContent = oldText
        }
      }
    })
  }
  // The save button is created by renderWardrobeRows, so the listener is delegated.
  if ($('.ld-wardrobe-rows')) {
    $('.ld-wardrobe-rows').addEventListener('change', async (event) => {
      const swapEl = event.target.closest('.ld-wardrobe-swap')
      if (!swapEl || !swapEl.value) return
      const from = swapEl.getAttribute('data-id')
      const label = swapEl.options[swapEl.selectedIndex].textContent
      return editMembership({ replace: { from, to: swapEl.value } }, `Now using “${label}” in this chat.`)
    })
    if ($('.ld-cast-members')) {
      $('.ld-cast-members').addEventListener('click', (event) => {
        const drop = event.target.closest('.ld-cast-remove')
        if (drop) return removeMember(drop)
        if (event.target.closest('.ld-restore-lead')) return editMembership({ restoreLead: true }, 'Restored the chat character.')
        const open = event.target.closest('.ld-cast-member-open')
        if (!open) return
        event.preventDefault()
        setMainView('presets')
        openPersonaEditor(open.getAttribute('data-id'), 'character')
      })
    }
    $('.ld-wardrobe-rows').addEventListener('click', async (event) => {
      const chatId = currentWardrobeChatId(), epoch = wardrobeViewEpoch
      const swapEl = event.target.closest('.ld-wardrobe-swap')
      if (swapEl) return
      // Take me to the thing that owns these tags.
      const open = event.target.closest('.ld-wardrobe-open')
      if (open) {
        event.preventDefault()
        setMainView('presets')
        openPersonaEditor(open.getAttribute('data-id'), 'character')
        return
      }
      const drop = event.target.closest('[data-act="wardrobe-drop"]')
      if (drop) {
        const member = [...$('.ld-cast-members').querySelectorAll('.ld-cast-remove')].find(button => button.dataset.ref === drop.dataset.ref)
        if (member) return removeMember(member)
        return
      }
      const save = event.target.closest('[data-act="wardrobe-save-one"]')
      const clear = event.target.closest('[data-act="wardrobe-clear-one"]')
      if (!save && !clear) return
      const button = save || clear
      const ref = button.getAttribute('data-ref')
      const name = button.getAttribute('data-name') || ref || 'Character'
      const row = button.closest('.ld-wardrobe-row')
      const input = row && row.querySelector('.ld-wardrobe-input')
      if (!ref || !input) return
      const set = { [ref]: clear ? '' : input.value }
      try {
        const res = await call('wardrobe', { set, chatId }, 15000)
        if (!wardrobeContextCurrent(chatId, epoch)) return
        renderWardrobeRows(res.rows, res.hiddenLead, res.chatId)
        const returned = (res.rows || []).find((item) => String(item.ref || '') === String(ref)) || {}
        setStatus('.ld-wardrobe-status', clear
          ? (returned.fallback
            ? `${name}'s current outfit was cleared. The saved character default is now the fallback.`
            : `${name}'s current outfit was cleared. No clothing is recorded until the story or you establishes it.`)
          : `Saved only ${name}'s current outfit. Other characters were untouched; later story clothing changes can still update it.`, 'good')
      } catch (e) {
        if (!wardrobeContextCurrent(chatId, epoch)) return
        setStatus('.ld-wardrobe-status', e.message, 'err')
      }
    })
  }

  function refreshModelOverrideNote() {
    const note = $('.ld-model-override-note')
    const input = $('.ld-parser-model')
    const sel = $('.ld-parser-conn')
    if (!note || !input) return
    const typed = input.value.trim()
    const connModel = sel && sel.selectedOptions && sel.selectedOptions[0]
      ? (sel.selectedOptions[0].dataset.model || '') : ''
    const clearBtn = $('.ld-clear-override')
    if (clearBtn) clearBtn.style.display = typed ? '' : 'none'
    if (typed && connModel && typed !== connModel) {
      note.textContent = `Override in effect — requests go to "${typed}", not the connection's "${connModel}". Switching connections will not change the model until you clear this.`
      note.style.color = 'var(--ld-warn, #e0a458)'
    } else if (typed && connModel) {
      note.textContent = `This is already the connection's model — clearing it changes nothing except that switching connections will work again.`
      note.style.color = 'var(--ld-warn, #e0a458)'
    } else if (typed) {
      note.textContent = `Override in effect — requests go to "${typed}".`
      note.style.color = 'var(--ld-warn, #e0a458)'
    } else {
      note.textContent = connModel ? `Using ${connModel} from the connection.` : ''
      note.style.color = ''
    }
  }
  const clearOverride = $('[data-act="clear-model-override"]')
  if (clearOverride) {
    clearOverride.addEventListener('click', () => {
      const input = $('.ld-parser-model')
      if (!input) return
      input.value = ''
      input.dispatchEvent(new Event('input', { bubbles: true }))
      refreshModelOverrideNote()
      setStatus('.ld-settings-status', "Cleared — the connection's own model will be used.", 'good')
    })
  }
  if ($('.ld-parser-model')) $('.ld-parser-model').addEventListener('input', refreshModelOverrideNote)
  if ($('.ld-parser-conn')) $('.ld-parser-conn').addEventListener('change', refreshModelOverrideNote)

  const clearRejected = $('[data-act="clear-rejected-keys"]')
  if (clearRejected) {
    clearRejected.addEventListener('click', async () => {
      await refreshRejectedKeys(true)
      setStatus('.ld-settings-status', 'Cleared. Draw Things will be offered every setting again on the next generation.', 'good')
    })
  }

  // Lumiverse listens for arrow keys on the document to swipe messages. Even
  // with the handler above, the event keeps travelling — so typing in the fix
  // panel is contained at its own boundary.
  const regenBox = $('.ld-lightbox-regen')
  if (regenBox) {
    regenBox.addEventListener('keydown', (event) => {
      if (isTextEntry(event.target) && event.key !== 'Escape') event.stopPropagation()
    }, true)
  }

  // One parse, every image in the message rebuilt. The motivating case is a
  // character's tags changing after the images were already written into the
  // story — the scenes are fine, the compile is what is stale.
  const rebuildButton = $('.ld-lightbox-rebuild')
  if (rebuildButton) {
    rebuildButton.addEventListener('click', async () => {
      const item = lightboxItems[lightboxIndex]
      if (!item) return
      if (imageFixBusy) return
      const org = item.entry.origin || {}
      const total = Number(org.sceneCount || 0)
      if (total > 1 && !window.confirm(
        `Rebuild all ${total} images from this message?\n\nThe parser runs once, then each image is regenerated and replaced in place. ` +
        `The old images stay in History. This takes about ${total} generations.\n\n` +
        `Each image keeps its own saved outfit corrections. Edits in this panel are not applied; use Regenerate & replace for those.`)) return

      imageFixBusy = true
      rebuildButton.disabled = true
      const label = rebuildButton.textContent
      setStatus('.ld-lightbox-regen-status', 'Re-parsing once, then rebuilding every image in this message…')
      try {
        const res = await call('regenerate_message_images', {
          imageUrl: item.image.url,
          parserModel: $('.ld-parser-model') ? $('.ld-parser-model').value.trim() : undefined,
          parserConnection: $('.ld-parser-conn') ? $('.ld-parser-conn').value : undefined,
          mode: selectedStoryMode(),
        }, 1800000)
        history = Array.isArray(res.history) ? res.history : history
        renderHistory()
        lightboxItems = flattenHistoryImages()
        const first = (res.replaced || []).find((entry) => entry.ok && entry.newUrl)
        if (first) {
          const at = lightboxItems.findIndex(({ image }) => image.url === first.newUrl)
          if (at >= 0) lightboxIndex = at
        }
        renderLightbox()
        const failed = (res.replaced || []).filter((entry) => !entry.ok).length
        setStatus('.ld-lightbox-regen-status', res.note || 'Done.', failed ? 'err' : 'good')
        setStatus('.ld-gen-status', res.note || 'Rebuilt the message images.', failed ? 'err' : 'good')
      } catch (error) {
        setStatus('.ld-lightbox-regen-status', error.message, 'err')
      } finally {
        imageFixBusy = false
        rebuildButton.disabled = false
        rebuildButton.textContent = label
      }
    })
  }

  $('.ld-lightbox-regen-cancel').addEventListener('click', closeRegenPanel)
  $('.ld-lightbox-regen-run').addEventListener('click', async () => {
    const item = lightboxItems[lightboxIndex]
    if (!item) return
    const button = $('.ld-lightbox-regen-run')
    const oldUrl = item.image.url
    const epoch = imageOutfitEpoch
    const prompt = $('.ld-lightbox-regen-prompt').value.trim()
    if (!prompt) { setStatus('.ld-lightbox-regen-status', 'The prompt cannot be empty.', 'err'); return }
    if (imageFixBusy) return
    imageFixBusy = true
    $('.ld-lightbox-reparse').disabled = true
    button.disabled = true
    const originalLabel = button.textContent
    button.textContent = 'Generating…'
    setStatus('.ld-lightbox-regen-status', 'Generating a replacement — this takes as long as a normal story image.')
    try {
      const res = await call('regenerate_image', {
        imageUrl: oldUrl,
        chatImageUrl: clickedChatImageUrl,
        placementId: clickedChatPlacementId,
        prompt,
        negativePrompt: $('.ld-lightbox-regen-negative').value,
        reuseSeed: $('.ld-lightbox-regen-seed').checked && !$('.ld-lightbox-regen-seed').disabled,
        outfitCorrections: imageOutfitPayload(),
        updateStoryWardrobe: $('.ld-lightbox-outfit-story').checked,
        sceneDebug: selectedImageSceneDebug,
      }, 600000)
      history = Array.isArray(res.history) ? res.history : history
      renderHistory()
      if (res.outfitStoryUpdated) refreshTrackedWardrobe(String((item.entry.origin || {}).chatId || ''))
      if (epoch !== imageOutfitEpoch) return
      // Re-point the viewer at the new image so you can immediately judge it
      // and, if it is still wrong, fix it again.
      lightboxItems = flattenHistoryImages()
      const next = lightboxItems.findIndex(({ image }) => image.url === res.newUrl)
      if (next >= 0) lightboxIndex = next
      renderLightbox()
      if (res.replaced) {
        setStatus('.ld-lightbox-regen-status', '✓ Done — this image has replaced the old one in the story message, in its original position. Nothing else to press: close with Done. (Do NOT press "Add copy to chat" — that would add a second copy.)', 'good')
      } else {
        setStatus('.ld-lightbox-regen-status', res.note || 'Regenerated.', 'err')
      }
      setStatus('.ld-gen-status', res.replaced ? 'Replaced an image in the story message.' : (res.note || 'Regenerated.'), res.replaced ? 'good' : 'err')
      if (res.outfitStoryUpdated) setStatus('.ld-gen-status', 'Image generated; the checked outfits also updated the current story wardrobe.', 'good')
      if (res.outfitStoryError) setStatus('.ld-gen-status', res.outfitStoryError, 'err')
    } catch (error) {
      setStatus('.ld-lightbox-regen-status', error.message, 'err')
    } finally {
      imageFixBusy = false
      $('.ld-lightbox-reparse').disabled = false
      button.disabled = false
      button.textContent = originalLabel || 'Regenerate & replace'
    }
  })
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) closeLightbox()
  })

  // Clicking a Lumi Studio-generated image anywhere in the chat transcript opens
  // it in the viewer, ready to fix. Deliberately conservative: the click is
  // only intercepted when the image URL is one Lumi Studio actually produced, so
  // avatars, host UI, and anything inside our own panel behave normally.
  function onDocumentImageClick(event) {
    const target = event.target
    if (!target || target.tagName !== 'IMG') return
    if (panel.contains(target) || lightbox.contains(target)) return
    const found = findHistoryImageForChatImage(target)
    if (!found) {
      // Not in history any more, but still one of ours: offer Remove/Delete.
      const ours = target.getAttribute('data-lumidraw-image') === '1' || target.closest('[data-lumidraw-placement-id]')
      if (!ours) return
      event.preventDefault()
      event.stopPropagation()
      const host = target.closest('[data-lumidraw-placement-id]')
      const url = target.getAttribute('data-lumidraw-original-url') || target.getAttribute('src') || ''
      if (openLightboxForChatOnly(url)) {
        clickedChatImageUrl = url
        clickedChatPlacementId = target.getAttribute('data-lumidraw-placement-id') || (host && host.getAttribute('data-lumidraw-placement-id')) || ''
      }
      return
    }
    event.preventDefault()
    event.stopPropagation()
    // Remember the URL the chat is actually displaying. It is the only exact
    // handle on WHICH image was clicked when a message holds several, and it
    // is what the backend will swap — preserving the image's position in the
    // story rather than guessing at a similar-looking one.
    const clickedSrc = target.getAttribute('data-lumidraw-original-url') ||
      (target.dataset && target.dataset.lumidrawOriginalUrl) || target.getAttribute('src') || target.src || ''
    const placementHost = target.closest('[data-lumidraw-placement-id]')
    const placementId = target.getAttribute('data-lumidraw-placement-id') ||
      (placementHost && placementHost.getAttribute('data-lumidraw-placement-id')) || ''
    if (openLightbox(found.image.url)) {
      clickedChatImageUrl = clickedSrc
      clickedChatPlacementId = placementId
      openRegenPanel()
    }
  }
  document.addEventListener('click', onDocumentImageClick, true)

  $('.ld-text-editor-close').addEventListener('click', () => closeTextEditor(false))
  $('.ld-text-editor-cancel').addEventListener('click', () => closeTextEditor(false))
  $('.ld-text-editor-apply').addEventListener('click', () => closeTextEditor(true))
  textEditor.addEventListener('click', (event) => {
    if (event.target === textEditor) closeTextEditor(false)
  })
  textEditorArea.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      closeTextEditor(true)
    }
  })
  const textEditorViewport = window.visualViewport
  if (textEditorViewport) {
    textEditorViewport.addEventListener('resize', syncTextEditorViewport)
    textEditorViewport.addEventListener('scroll', syncTextEditorViewport)
  }
  window.addEventListener('resize', syncTextEditorViewport)
  decorateTextareas()
  try { setFullscreen(localStorage.getItem(FULLSCREEN_KEY) === '1', false) } catch { setFullscreen(false, false) }

  $('.ld-preset-select').addEventListener('change', (e) => {
    if (e.target.value) selectPreset(e.target.value)
    else {
      activePreset = null
      call('set_active_preset', { name: '', chatId: String(activeChatIdFromCtx() || '') }).catch(() => {})
      renderPresetList(); renderPresetSelect()
    }
  })

  // ---------------- preset editor ----------------
  let editorOriginalName = null
  let editorExtra = null
  let editorRenderConfig = {}

  function readSwarmParams(prefix) {
    let params
    try { params = JSON.parse($('.ld-' + prefix + '-swarm-params').value || '{}') }
    catch { throw new Error('Additional SwarmUI parameters must be valid JSON. Your saved preset has not been changed.') }
    if (!params || typeof params !== 'object' || Array.isArray(params)) throw new Error('SwarmUI parameters must be a JSON object.')
    const scheduler = $('.ld-' + prefix + '-scheduler').value
    if (scheduler) params.scheduler = scheduler
    else delete params.scheduler
    return params
  }

  function writeSwarmParams(prefix, config) {
    const params = { ...(config.swarmParams || {}) }
    $('.ld-' + prefix + '-scheduler-field').style.display = usesSwarm(config) ? '' : 'none'
    populateSelect($('.ld-' + prefix + '-scheduler'), swarmCatalogData.schedulers, params.scheduler || '', '— SwarmUI default —')
    delete params.scheduler
    $('.ld-' + prefix + '-swarm-params').value = JSON.stringify(params, null, 2)
  }

  // Shows only the fields the chosen image app uses.
  function syncEditorRendererFields() {
    showNovelaiGuidance(true)
    const nano = $('.ld-ed-backend').value === 'nanogpt'
    const cloud = $('.ld-ed-backend').value === 'dtcloud'
    const nai = $('.ld-ed-backend').value === 'novelai'
    const samplerRow = $('.ld-ed-sampler') ? $('.ld-ed-sampler').closest('.ld-row') : null
    if (samplerRow) samplerRow.style.display = nano ? 'none' : ''
    const loras = $('.ld-ed-loras')
    if (loras) {
      loras.style.display = nano || nai ? 'none' : 'flex'
      const label = loras.previousElementSibling
      if (label && label.classList.contains('ld-label')) label.style.display = nano || nai ? 'none' : ''
    }
    const addLora = $('[data-act="ed-addlora"]')
    if (addLora) addLora.style.display = nano || nai ? 'none' : ''
    // NovelAI: a list of its models instead of the typed box, and always the
    // tag prompt style (its Character lines are built from tags).
    const naiPick = $('.ld-ed-nai-model')
    if (naiPick) {
      naiPick.style.display = nai ? '' : 'none'
      if (nai) {
        const current = $('.ld-ed-model').value || NOVELAI_MODEL
        naiPick.replaceChildren(...novelaiCatalog.models.map(m => new Option(m.name, m.file)))
        if (!novelaiCatalog.models.some(m => m.file === current)) naiPick.appendChild(new Option(current, current))
        naiPick.value = current
        $('.ld-ed-model').value = current
      }
    }
    if ($('.ld-ed-novelai-hint')) $('.ld-ed-novelai-hint').style.display = nai ? '' : 'none'
    const styleSelect = $('.ld-ed-prompt-style')
    if (styleSelect) {
      if (nai && styleSelect.value !== 'anima') { styleSelect.value = 'anima'; styleSelect.dispatchEvent(new Event('change')) }
      const wrap = styleSelect.closest('.ld-reset-field')
      if (wrap) wrap.style.display = nai ? 'none' : ''
    }
    if ($('.ld-ed-shift-field')) $('.ld-ed-shift-field').style.display = cloud ? '' : 'none'
    if ($('.ld-ed-dtsettings-box')) $('.ld-ed-dtsettings-box').style.display = cloud ? '' : 'none'
    syncDtSettingsFields()
    fillNanoPicker($('.ld-ed-nano-pick'), $('.ld-ed-model'), nano)
    if ($('.ld-ed-model-hint')) $('.ld-ed-model-hint').style.display = nano || cloud || nai ? 'none' : ''
    if ($('.ld-ed-nano-hint')) $('.ld-ed-nano-hint').style.display = nano ? '' : 'none'
    if ($('.ld-ed-dtcloud-hint')) $('.ld-ed-dtcloud-hint').style.display = cloud ? '' : 'none'
    // After fillNanoPicker, which sets the typed box's display for NanoGPT.
    if (nai) $('.ld-ed-model').style.display = 'none'
    if (cloud) refreshDtCloudStatus('.ld-ed-nano-status')
    else if (nai) refreshNovelaiStatus('.ld-ed-nano-status')
    else if (!nano) setStatus('.ld-ed-nano-status', '')
  }
  if ($('.ld-ed-nai-model')) $('.ld-ed-nai-model').addEventListener('change', () => { $('.ld-ed-model').value = $('.ld-ed-nai-model').value })
  // After a run of edits the good style can be hard to find again (Nov 2026).
  if ($('.ld-ed-nai-reset')) $('.ld-ed-nai-reset').addEventListener('click', () => {
    $('.ld-ed-quality').value = NOVELAI_DEFAULT_STYLE_UI
    if ($('.ld-ed-negative')) $('.ld-ed-negative').value = NOVELAI_DEFAULT_NEGATIVE_UI
    setStatus('.ld-ed-nano-status', 'Style and negative prompt are back to the starting NovelAI ones. Press Save to keep them.', 'good')
  })

  // Pasted Draw Things settings decide steps, CFG, shift and sampler, so those
  // boxes step aside while there is something pasted.
  function readDtSettingsBox() {
    const box = $('.ld-ed-dtsettings')
    const text = box ? box.value.trim() : ''
    if (!text) return { settings: null, error: '' }
    try {
      const value = JSON.parse(text)
      if (!value || typeof value !== 'object' || Array.isArray(value)) return { settings: null, error: 'That is not a Draw Things configuration (expected { … }).' }
      return { settings: value, error: '' }
    } catch { return { settings: null, error: 'That is not valid Draw Things configuration text. Copy it again from Draw Things and paste the whole thing.' } }
  }
  function syncDtSettingsFields() {
    const cloud = $('.ld-ed-backend') && $('.ld-ed-backend').value === 'dtcloud'
    const read = cloud ? readDtSettingsBox() : { settings: null, error: '' }
    const pasted = !!read.settings
    const samplerRow = $('.ld-ed-sampler') ? $('.ld-ed-sampler').closest('.ld-row') : null
    const stepsRow = $('.ld-ed-steps') ? $('.ld-ed-steps').closest('.ld-row') : null
    if (cloud && samplerRow) samplerRow.style.display = pasted ? 'none' : ''
    if (stepsRow) stepsRow.style.display = cloud && pasted ? 'none' : ''
    if (!cloud) return
    const s = read.settings
    setStatus('.ld-ed-dtsettings-status', read.error ? read.error
      : pasted ? `${Object.keys(s).length} Draw Things settings pasted` + (s.steps !== undefined ? ` · ${s.steps} steps` : '') +
        ((s.guidanceScale ?? s.guidance_scale) !== undefined ? ` · CFG ${s.guidanceScale ?? s.guidance_scale}` : '') +
        (s.shift !== undefined ? ` · shift ${s.shift}` : '') + (Array.isArray(s.loras) && s.loras.length ? ` · ${s.loras.length} LoRA(s)` : '') + '.'
      : '', read.error ? 'err' : pasted ? 'good' : '')
  }
  if ($('.ld-ed-dtsettings')) $('.ld-ed-dtsettings').addEventListener('input', syncDtSettingsFields)

  // The helper's state and this month's count, in one plain line.
  async function refreshDtCloudStatus(selector = '.ld-dtcloud-status') {
    try {
      const s = await call('dtcloud_status', {}, 15000)
      if (Array.isArray(s.loras)) {
        dtCloudCatalog.loras = s.loras.map(item => item.file)
        // Fill the LoRA pickers already on screen for a cloud preset.
        if ($('.ld-ed-backend') && $('.ld-ed-backend').value === 'dtcloud') {
          for (const pick of document.querySelectorAll('.ld-ed-loras .ld-lora-file')) populateSelect(pick, dtCloudCatalog.loras, pick.value, '— choose LoRA —')
        }
      }
      const count = s.count ? `${s.count.count} of ${s.count.of} cloud pictures used this month.` : ''
      if (!s.reachable) setStatus(selector, `The helper is not running on this Mac. ${count}`.trim(), 'err')
      else if (!s.keySaved) setStatus(selector, `The helper is running, but no Draw Things key is saved. Run: ls-cloud-helper save-key. ${count}`.trim(), 'err')
      else setStatus(selector, `Helper ready${s.busy ? ' (drawing now)' : ''}. ${count}`.trim(), 'good')
      return s
    } catch (e) { setStatus(selector, e.message, 'err') }
  }

  // NanoGPT models as a real list to pick from: phones show no suggestions
  // for a typed box, so the names had to be hunted down.
  function fillNanoPicker(select, input, on) {
    if (!select || !input) return
    const search = select.previousElementSibling && select.previousElementSibling.matches('input[type="search"]') ? select.previousElementSibling : null
    select.style.display = on ? '' : 'none'
    if (search) search.style.display = on ? '' : 'none'
    input.style.display = on ? 'none' : ''
    if (!on) return
    const current = input.value.trim()
    // Every word typed must appear in the name or the id ("moss", "krea 2", "flux lora").
    const words = String(search ? search.value : '').toLowerCase().split(/\s+/).filter(Boolean)
    const shown = nanoCatalogData.models.filter(m => words.every(word => (m.name + ' ' + m.file).toLowerCase().includes(word)))
    const placeholder = !nanoCatalogData.models.length ? 'Loading models…'
      : words.length ? (shown.length ? `— ${shown.length} match${shown.length === 1 ? '' : 'es'} —` : '— no matches —') : '— choose a model —'
    select.replaceChildren(new Option(placeholder, ''))
    for (const m of shown) select.appendChild(new Option(m.name && m.name !== m.file ? `${m.name} — ${m.file}` : m.file, m.file))
    if (current && !nanoCatalogData.models.some(m => m.file === current)) select.appendChild(new Option(current, current))
    select.value = current
  }
  for (const [pick, field] of [['.ld-ed-nano-pick', '.ld-ed-model'], ['.ld-draft-nano-pick', '.ld-draft-model']]) {
    const select = $(pick)
    if (!select) continue
    const search = select.previousElementSibling
    if (search && search.matches('input[type="search"]')) {
      search.addEventListener('input', () => fillNanoPicker(select, $(field), true))
    }
    select.addEventListener('change', () => {
      const input = $(field)
      input.value = select.value
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }

  function fillDraftNanoModels() {
    if (!usesNano(draftConfig)) return
    populateDatalist('ld-model-catalog', nanoCatalogData.models.map(m => m.file))
    const byId = new Map(nanoCatalogData.models.map(m => [m.file, m]))
    const list = document.getElementById('ld-model-catalog')
    for (const option of list ? list.querySelectorAll('option') : []) {
      const model = byId.get(option.value)
      if (model) option.label = model.name
    }
  }

  function labelNanoModels() {
    if ($('.ld-ed-backend').value !== 'nanogpt') return
    const list = document.getElementById('ld-model-catalog-ed')
    if (!list) return
    const byId = new Map(nanoCatalogData.models.map(m => [m.file, m]))
    for (const option of list.querySelectorAll('option')) {
      const model = byId.get(option.value)
      if (model) option.label = model.name + (model.nsfw ? ' · adult allowed' : '')
    }
  }

  async function loadNanoCatalog(refresh = false) {
    setStatus('.ld-ed-nano-status', 'Loading NanoGPT models…')
    const res = await call('nano_models', { refresh }, 45000)
    nanoCatalogData = { models: (res.models || []).map(m => ({ file: m.id, name: m.name, nsfw: !!m.nsfw })), samplers: [], loras: [], schedulers: [], loaded: true }
    if ($('.ld-ed-backend').value === 'nanogpt') {
      populateDatalist('ld-model-catalog-ed', nanoCatalogData.models.map(m => m.file))
      labelNanoModels()
      fillNanoPicker($('.ld-ed-nano-pick'), $('.ld-ed-model'), true)
    }
    if (usesNano(draftConfig)) fillNanoPicker($('.ld-draft-nano-pick'), $('.ld-draft-model'), true)
    const keyNote = res.status && res.status.hasKey ? '' : ' No API key saved yet — add it in Settings → Image apps.'
    setStatus('.ld-ed-nano-status', `${nanoCatalogData.models.length} NanoGPT models.${keyNote}`, keyNote ? 'err' : 'good')
    return nanoCatalogData
  }

  async function refreshNovelaiStatus(selector = '.ld-novelai-status') {
    try {
      const status = await call('novelai_status', {})
      if (!status.available) setStatus(selector, 'This Lumiverse cannot store keys securely yet. Update Lumiverse to use NovelAI.', 'err')
      else setStatus(selector, status.hasKey ? 'Token saved.' : 'No NovelAI token saved yet' + (selector === '.ld-novelai-status' ? '.' : ' — add it in Settings → Image apps.'), status.hasKey ? 'good' : selector === '.ld-novelai-status' ? '' : 'err')
      return status
    } catch (e) { setStatus(selector, e.message, 'err') }
  }

  async function refreshNanoStatus() {
    try {
      const status = await call('nano_status', {})
      if (!status.available) setStatus('.ld-nano-status', 'This Lumiverse cannot store keys securely yet. Update Lumiverse to use NanoGPT.', 'err')
      else setStatus('.ld-nano-status', status.hasKey ? 'Key saved.' : 'No key saved.', status.hasKey ? 'good' : '')
      return status
    } catch (e) { setStatus('.ld-nano-status', e.message, 'err') }
  }

  async function loadSwarmCatalog() {
    setStatus('.ld-swarm-workspace-status', 'Connecting to SwarmUI…')
    try {
      swarmCatalogData = await call('swarm_catalog', {}, 65000)
      const current = $('.ld-swarm-preset').value
      populateSelect($('.ld-swarm-preset'), swarmCatalogData.presets.map(p => p.name), current, '— choose a saved SwarmUI preset —')
      if (!current && swarmCatalogData.presets.length === 1) $('.ld-swarm-preset').value = swarmCatalogData.presets[0].name
      const message = `SwarmUI ${swarmCatalogData.version} · ${swarmCatalogData.models.length} models · ${swarmCatalogData.presets.length} presets. ${swarmCatalogData.warning || ''}`
      setStatus('.ld-swarm-status', message, 'good'); setStatus('.ld-swarm-workspace-status', message, 'good')
      if (usesSwarm(draftConfig)) renderDraftControls()
      if ($('.ld-ed-backend').value === 'swarmui') {
        populateDatalist('ld-model-catalog-ed', swarmCatalogData.models.map(m => m.file))
        populateSelect($('.ld-ed-sampler'), swarmCatalogData.samplers, $('.ld-ed-sampler').value, '— choose sampler —')
        // Refresh available choices, not the recipe: retain unsaved editor values/JSON.
        populateSelect($('.ld-ed-scheduler'), swarmCatalogData.schedulers, $('.ld-ed-scheduler').value, '— SwarmUI default —')
      }
      return swarmCatalogData
    } catch (error) {
      swarmCatalogData.version = ''
      renderHeaderState()
      setStatus('.ld-swarm-status', error.message, 'err'); setStatus('.ld-swarm-workspace-status', error.message, 'err')
      throw error
    }
  }

  async function loadCatalog(refresh = false) {
    setStatus('.ld-catalog-status', refresh ? 'Rescanning Bridge catalog…' : 'Loading catalog…')
    try {
      const res = await call('list_models', { refresh }, refresh ? 40000 : 20000)
      if (bootDisposed) return res
      catalog = {
        models: res.models || [],
        samplers: res.samplers || [],
        loras: res.loras || [],
        source: res.source || 'memory',
        bridge: res.bridge || null,
        currentRecipe: res.currentRecipe || null,
      }
      const editorModelValue = $('.ld-ed-model') ? $('.ld-ed-model').value : ''
      populateDatalist('ld-model-catalog-ed', rendererCatalog({renderBackend: $('.ld-ed-backend').value}).models.map((model) => model.file))
      if ($('.ld-ed-model') && editorModelValue) $('.ld-ed-model').value = editorModelValue
      const draftModelValue = (draftConfig && draftConfig.model) || ($('.ld-draft-model') && $('.ld-draft-model').value) || ''
      populateDatalist('ld-model-catalog', rendererCatalog(draftConfig).models.map((model) => model.file))
      if ($('.ld-draft-model') && draftModelValue) $('.ld-draft-model').value = draftModelValue
      const editorSamplerValue = $('.ld-ed-sampler') ? $('.ld-ed-sampler').value : ''
      populateSelect($('.ld-ed-sampler'), rendererCatalog({renderBackend: $('.ld-ed-backend').value}).samplers, editorSamplerValue, '— choose sampler —')
      if (draftConfig) renderDraftControls()
      else populateSelect($('.ld-draft-sampler'), catalog.samplers, '', '— choose sampler —')
      renderCatalogStatus()
      return res
    } catch (e) {
      if (bootDisposed) throw e
      catalog.bridge = { connected: false, error: e.message }
      renderCatalogStatus()
      console.log('[Lumi Studio] catalog load failed:', e.message)
      throw e
    }
  }

  function loraRow(file, weight) {
    const row = document.createElement('div')
    row.className = 'ld-row'
    const fi = document.createElement('select')
    fi.className = 'ld-lora-file'
    populateSelect(fi, rendererCatalog({renderBackend: $('.ld-ed-backend').value}).loras, file || '', '— choose LoRA —')
    const wi = document.createElement('input')
    wi.type = 'number'; wi.step = '0.05'; wi.style.flex = '0 0 70px'
    wi.value = weight !== undefined ? weight : 1
    wi.className = 'ld-lora-weight'
    const x = document.createElement('button')
    x.className = 'ld-x'; x.textContent = '✕'; x.style.flex = '0 0 auto'
    x.addEventListener('click', () => row.remove())
    row.appendChild(fi); row.appendChild(wi); row.appendChild(x)
    return row
  }

  async function openEditor(nameOrNull, seedPreset = null) {
    const box = $('.ld-editor')
    box.style.display = 'block'
    const p = nameOrNull ? presets.find((x) => x.name === nameOrNull) : null
    const seed = seedPreset || null
    editorOriginalName = p ? p.name : null
    editorExtra = p ? (p.extra || null) : (seed ? (seed.extra || null) : null)
    const c = p ? (p.config || {}) : (seed ? (seed.config || {}) : (syncedConfig || {}))
    editorRenderConfig = cloneJson(c)
    $('.ld-ed-backend').value = rendererValue(c)
    $('.ld-ed-swarm-settings').style.display = usesSwarm(c) ? '' : 'none'
    $('.ld-ed-scheduler-field').style.display = usesSwarm(c) ? '' : 'none'
    syncEditorRendererFields()
    try { if (usesSwarm(c)) await loadSwarmCatalog(); else if (usesNano(c)) await loadNanoCatalog(); else if (!usesDtCloud(c) && !usesNovelai(c)) await loadCatalog() } catch { /* saved presets remain editable offline */ }
    populateDatalist('ld-model-catalog-ed', rendererCatalog(c).models.map(m => m.file))
    labelNanoModels()
    writeSwarmParams('ed', c)
    $('.ld-ed-name').value = p ? p.name : ''
    if ($('.ld-ed-prompt-style')) {
      $('.ld-ed-prompt-style').value = p && p.promptStyle === 'moss' ? 'moss' : 'anima'
      $('.ld-ed-moss-style').value = (p && p.mossStyle) || ''
      $('.ld-ed-moss-style').dataset.unset = p && p.mossStyle !== undefined && p.mossStyle !== null ? '' : '1'
      $('.ld-ed-moss-style').dispatchEvent(new Event('ld-sync'))
      $('.ld-ed-moss-negative').value = p && p.mossNegative && !MOSS_OLD_NEGATIVES.has(p.mossNegative.trim()) ? p.mossNegative : ''
      $('.ld-ed-moss-layout').checked = !!(p && p.mossLayout)
      $('.ld-ed-prompt-style').dispatchEvent(new Event('change'))
    }
    $('.ld-ed-model').value = c.model || ''
    fillNanoPicker($('.ld-ed-nano-pick'), $('.ld-ed-model'), usesNano(c))
    if (usesNovelai(c)) syncEditorRendererFields()
    if ($('.ld-ed-nai-uc')) $('.ld-ed-nai-uc').value = c.novelaiUc || 'heavy'
    if ($('.ld-ed-nai-boxes')) $('.ld-ed-nai-boxes').value = c.novelaiBoxes === true ? 'boxes' : c.novelaiBoxes === false ? 'inline' : 'auto'
    populateSelect($('.ld-ed-sampler'), rendererCatalog(c).samplers, c.sampler || '', '— choose sampler —')
    $('.ld-ed-steps').value = c.steps !== undefined ? c.steps : ''
    $('.ld-ed-cfg').value = c.guidance_scale !== undefined ? c.guidance_scale : ''
    showNovelaiGuidance(true)
    if ($('.ld-ed-shift')) $('.ld-ed-shift').value = c.shift !== undefined ? c.shift : ''
    if ($('.ld-ed-dtsettings')) { $('.ld-ed-dtsettings').value = c.dtSettings ? JSON.stringify(c.dtSettings) : ''; syncDtSettingsFields() }
    $('.ld-ed-w').value = c.width || ''
    if ($('.ld-ed-smart-size')) $('.ld-ed-smart-size').checked = !!(p && p.smartSize)
    if ($('.ld-ed-setting')) $('.ld-ed-setting').value = p && p.setting ? p.setting : ''
    if ($('.ld-ed-place-pictures')) $('.ld-ed-place-pictures').checked = !(p && p.placePictures === false)
    const adultPick = $('.ld-ed-adult-preset')
    if (adultPick) {
      const current = p ? (p.adultPreset !== undefined ? String(p.adultPreset || '') : (p.adultPromptOnly ? '__prompt__' : '')) : ''
      adultPick.replaceChildren(new Option('Draw with this preset', ''), new Option('Prompt only (copy into Draw Things+)', '__prompt__'))
      for (const other of presets) {
        if (!other || other.name === (p && p.name)) continue
        adultPick.appendChild(new Option(`Draw with “${other.name}” (${rendererName(other.config || {})})`, other.name))
      }
      if (current && ![...adultPick.options].some(o => o.value === current)) adultPick.appendChild(new Option(`“${current}” (preset not found)`, current))
      adultPick.value = current
    }
    $('.ld-ed-h').value = c.height || ''
    const lbox = $('.ld-ed-loras')
    lbox.innerHTML = ''
    for (const l of c.loras || []) lbox.appendChild(loraRow(l.file || l.name || '', l.weight))
    if (!(c.loras || []).length && !usesNovelai(c)) lbox.appendChild(loraRow('', 1))
    // 1.20.3: the preset's own quality tags / negative / BREAK (or the shared Story ones).
    const ownPrompt = presetPromptValues(p || null)
    $('.ld-ed-quality').value = ownPrompt.quality
    const localCharacter = profileFromPreset(p || seed || {}, 'character')
    const characterLibraryId = (p && p.characterLibraryId) || (seed && seed.characterLibraryId) || ''
    renderCharacterLinkSelect(characterLibraryId)
    writeEditorProfile('character', localCharacter)
    applyCharacterLink(characterLibraryId, localCharacter)
    const localPersona = profileFromPreset(p || seed || {}, 'persona')
    const personaLibraryId = (p && p.personaLibraryId) || (seed && seed.personaLibraryId) || ''
    renderPersonaLinkSelect(personaLibraryId)
    writeEditorProfile('persona', localPersona)
    applyPersonaLink(personaLibraryId, localPersona)
    editorCastIds = Array.isArray(p && p.castLibraryIds) ? [...p.castLibraryIds]
      : (Array.isArray(seed && seed.castLibraryIds) ? [...seed.castLibraryIds] : [])
    renderCastEditor()
    $('.ld-ed-banned').value = p ? (p.bannedTags || '') : (seed ? (seed.bannedTags || '') : '')
    $('.ld-ed-scene-anchor').value = p ? (p.sceneAnchor || '') : (seed ? (seed.sceneAnchor || '') : '')
    if ($('.ld-ed-break')) {
      const source = p || seed || {}
      $('.ld-ed-break').checked = ownPrompt.brk
    }
    $('.ld-ed-prefix').value = p ? (p.promptPrefix || '') : (seed ? (seed.promptPrefix || '') : '')
    $('.ld-ed-negative').value = ownPrompt.negative
    setStatus('.ld-ed-status', p ? '' : (seed ? 'Starting from the current workspace.' : (syncedConfig ? 'Starting from the last synced recipe.' : 'No synced recipe yet — Sync in Studio first for model/sampler defaults.')))
    if (box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  for (const refreshButton of dom.queryAll('[data-act="refresh-catalog"]')) {
    refreshButton.addEventListener('click', async () => {
      try {
        await loadCatalog(true)
        setStatus('.ld-gen-status', 'Bridge catalog refreshed.', 'good')
      } catch (error) {
        setStatus('.ld-gen-status', error.message, 'err')
      }
    })
  }

  const refreshHistoryButton = $('[data-act="refresh-history"]')
  if (refreshHistoryButton) {
    refreshHistoryButton.addEventListener('click', async () => {
      const originalText = refreshHistoryButton.textContent
      refreshHistoryButton.classList.add('ld-pressed')
      refreshHistoryButton.disabled = true
      refreshHistoryButton.textContent = 'Refreshing…'
      setStatus('.ld-gen-status', 'Reloading image history…')
      try {
        const res = await call('get_history', {}, 20000)
        history = Array.isArray(res.history) ? res.history : []
        renderHistory()
        currentOutputItem()
        setStatus('.ld-gen-status', `History refreshed · ${flattenHistoryImages().length} image(s).`, 'good')
      } catch (error) {
        setStatus('.ld-gen-status', error.message, 'err')
      } finally {
        refreshHistoryButton.disabled = false
        refreshHistoryButton.textContent = originalText || 'Refresh ⟳'
        setTimeout(() => refreshHistoryButton.classList.remove('ld-pressed'), 120)
      }
    })
  }
  const loraSearch = $('.ld-lora-search')
  if (loraSearch) loraSearch.addEventListener('input', renderLoraLibrary)

  $('[data-act="save-places"]').addEventListener('click', async () => {
    try {
      const result = await call('save_places', { places: placesFromText($('.ld-places').value) })
      places = result.places || []
      renderPlaces()
      setStatus('.ld-places-status',
        places.length ? `Saved ${places.length} place${places.length === 1 ? '' : 's'}.` : 'No places saved.', 'good')
    } catch (error) {
      // Re-rendering here would discard what they typed, which is the last thing
      // anyone wants after a validation error.
      setStatus('.ld-places-status', error.message, 'err')
    }
  })


  let troubleshootingDialog = null
  function openTroubleshooting(imageUrl = '') {
    if (troubleshootingDialog) troubleshootingDialog.remove()
    const overlay = document.createElement('div')
    troubleshootingDialog = overlay
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483005;background:#000b;display:flex;align-items:center;justify-content:center;padding:12px'
    const box = document.createElement('section')
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true')
    box.setAttribute('aria-label', 'Troubleshooting report')
    box.style.cssText = 'background:#202129;color:#eee;border:1px solid #666;border-radius:12px;padding:18px;max-width:680px;width:100%;max-height:90vh;max-height:90dvh;overflow:auto;box-sizing:border-box'
    box.innerHTML = '<h2 style="margin-top:0">Troubleshooting report</h2>' +
      '<p>Collects this ' + (imageUrl ? 'image’s saved prompt, recipe, scene and available parser/Jev data' : 'latest parser attempt, including failures') +
      '. No generation, paid calls, or automatic upload.</p>' +
      '<p><strong>Private:</strong> prompts and character details are included. Review before sharing. API keys and connection addresses are excluded.</p>' +
      '<label style="display:block;margin:12px 0"><input class="ld-report-passage" type="checkbox" checked> Include source story passage (recommended for diagnosis)</label>' +
      '<label style="display:block;margin:12px 0"><input class="ld-report-image" type="checkbox" ' + (imageUrl ? 'checked' : 'disabled') + '> Include image in the downloadable report</label>' +
      '<label>What went wrong? (optional)<textarea class="ld-report-note" style="display:block;width:100%;box-sizing:border-box;min-height:65px" placeholder="For example: the wrong character is holding the hammer."></textarea></label>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:14px 0"><button class="ld-btn ld-report-prepare">Prepare report</button>' +
      '<button class="ld-btn ld-report-download" disabled>Download file</button><button class="ld-btn ld-report-share" disabled>Share file</button>' +
      '<button class="ld-btn ld-report-copy" disabled>Copy text</button><button class="ld-btn ld-report-close">Close</button></div>' +
      '<p class="ld-report-status" role="status" aria-live="polite"></p>' +
      '<textarea class="ld-report-preview" readonly aria-label="Report preview (text only)" style="display:none;width:100%;box-sizing:border-box;min-height:180px"></textarea>'
    for (const button of box.querySelectorAll('button')) button.style.minHeight = '44px'
    overlay.appendChild(box)
    const before = document.activeElement
    document.body.appendChild(overlay)
    const q = selector => box.querySelector(selector)
    const status = text => { q('.ld-report-status').textContent = text }
    const close = () => { overlay.remove(); if (troubleshootingDialog === overlay) troubleshootingDialog = null; if (before && before.isConnected) before.focus() }
    q('.ld-report-close').onclick = close
    overlay.addEventListener('keydown', event => {
      event.stopPropagation()
      if (event.key === 'Escape') { event.preventDefault(); close() }
      if (event.key === 'Tab') {
        const nodes = [...box.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled)')].filter(n => n.style.display !== 'none')
        if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes[nodes.length - 1].focus() }
        else if (!event.shiftKey && document.activeElement === nodes[nodes.length - 1]) { event.preventDefault(); nodes[0].focus() }
      }
    })
    let file = null, text = '', busy = false
    const invalidate = () => {
      file = null; text = ''
      for (const selector of ['.ld-report-download', '.ld-report-share', '.ld-report-copy']) q(selector).disabled = true
      q('.ld-report-preview').value = ''; q('.ld-report-preview').style.display = 'none'
    }
    for (const selector of ['.ld-report-passage', '.ld-report-image', '.ld-report-note']) q(selector).addEventListener('input', invalidate)
    q('.ld-report-prepare').onclick = async () => {
      if (busy) return
      busy = true; invalidate()
      const passage = q('.ld-report-passage').checked, includeImage = q('.ld-report-image').checked
      const note = q('.ld-report-note').value.slice(0, 4000)
      for (const selector of ['.ld-report-prepare', '.ld-report-passage', '.ld-report-image', '.ld-report-note']) q(selector).disabled = true
      status('Collecting saved diagnostics…')
      try {
        const res = await call('troubleshooting_report', { imageUrl, includePassage: passage }, 30000)
        const report = res.report
        report.userNote = note
        report.frontend = { version: EXTENSION_VERSION, viewport: { width: window.innerWidth, height: window.innerHeight }, online: navigator.onLine }
        try { report.frontend.placement = placementDiagnostics(imageUrl) } catch (error) { report.frontend.placement = 'failed: ' + error.message }
        let imageData = ''
        if (includeImage && imageUrl) {
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), 15000)
          try {
            const url = new URL(imageUrl, location.href)
            if (url.origin !== location.origin || !/^\/api\/v1\/images\/[^/]+/.test(url.pathname)) throw Error('Image is not a local Lumiverse image.')
            const response = await fetch(url.href, { credentials: 'same-origin', signal: controller.signal, redirect: 'error' })
            if (!response.ok) throw Error('Image could not be loaded (' + response.status + ').')
            const mime = (response.headers.get('content-type') || '').split(';')[0].trim()
            if (!/^image\/(png|jpeg|webp|gif)$/.test(mime)) throw Error('Unsupported image format.')
            if (Number(response.headers.get('content-length')) > 20 * 1024 * 1024) throw Error('Image exceeds 20 MB.')
            const blob = await response.blob()
            if (blob.size > 20 * 1024 * 1024) throw Error('Image exceeds 20 MB.')
            imageData = await new Promise((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () => resolve(reader.result)
              reader.onerror = () => reject(Error('Could not read image.'))
              reader.readAsDataURL(blob)
            })
          } catch (error) { report.warnings.push('Image not embedded: ' + error.message) }
          finally { clearTimeout(timer) }
        }
        report.imageIncluded = !!imageData
        text = JSON.stringify(report, null, 2)
        const name = 'lumidraw-report-' + new Date().toISOString().replace(/[:.]/g, '-') + '.html'
        file = new File([lumidrawTroubleshootingHtml(report, imageData)], name, { type: 'text/html' })
        if (!overlay.isConnected) return
        q('.ld-report-preview').value = text; q('.ld-report-preview').style.display = 'block'
        q('.ld-report-download').disabled = false
        q('.ld-report-copy').disabled = false
        let canShare = false
        try { canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) } catch {}
        q('.ld-report-share').disabled = !canShare
        status((imageData ? 'Ready: image and diagnostics in one file.' : 'Ready: text diagnostics; no embedded image.') +
          ' Download and attach the HTML file here. Copy text excludes the photo.' + (!canShare ? ' File sharing is unavailable in this browser; use Download.' : '') +
          (report.warnings.length ? ' See warnings in the preview.' : ''))
      } catch (error) { status('Could not prepare report: ' + error.message) }
      finally {
        busy = false
        for (const selector of ['.ld-report-prepare', '.ld-report-passage', '.ld-report-note']) q(selector).disabled = false
        q('.ld-report-image').disabled = !imageUrl
      }
    }
    q('.ld-report-download').onclick = () => {
      if (!file) return
      const url = URL.createObjectURL(file), link = document.createElement('a')
      link.href = url; link.download = file.name; document.body.appendChild(link); link.click(); link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      status('Download requested. Attach that HTML file in our chat; it includes the photo if enabled and available.')
    }
    q('.ld-report-share').onclick = async () => {
      if (!file) return
      try { await navigator.share({ files: [file], title: 'Lumi Studio troubleshooting report' }); status('Report shared.') }
      catch (error) { status(error.name === 'AbortError' ? 'Sharing cancelled. The report is still ready.' : 'Sharing failed. Use Download file instead.') }
    }
    q('.ld-report-copy').onclick = async () => {
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) throw Error('Clipboard unavailable')
        await navigator.clipboard.writeText(text); status('Copied text diagnostics (without the photo).')
      } catch (_) {
        q('.ld-report-preview').focus(); q('.ld-report-preview').select()
        let copied = false
        try { copied = document.execCommand('copy') } catch {}
        status(copied ? 'Copied text diagnostics (without the photo).' : 'Text selected. Use your device’s Copy command, or download the file.')
      }
    }
    q('.ld-report-prepare').focus()
  }

  $('.ld-lightbox-report').addEventListener('click', () => {
    const item = lightboxItems[lightboxIndex]
    if (item && item.image) openTroubleshooting(item.image.url)
  })
  $('[data-act="troubleshooting"]').addEventListener('click', () => openTroubleshooting())

  // ---- Marked tab (1.39.0)
  function renderMarksPanel() {
    const grid = $('.ld-marks-grid'), status = $('.ld-marks-status')
    if (!grid) return
    const marks = [...markedByUrl.values()].sort((a, b) => (b.at || 0) - (a.at || 0))
    const down = marks.filter(mark => mark.rating === 'down').length
    if (status) status.textContent = marks.length ? `${marks.length} marked: ${marks.length - down} 👍, ${down} 👎.` : 'Nothing marked yet.'
    grid.replaceChildren()
    for (const mark of marks) {
      const tile = document.createElement('div')
      tile.style.cssText = 'display:flex;flex-direction:column;gap:4px;position:relative'
      const img = document.createElement('img')
      setThumbSource(img, mark.url)
      img.alt = 'Marked picture'
      img.loading = 'lazy'
      img.style.cssText = 'width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:7px;cursor:pointer;background:rgba(127,127,127,.15)'
      img.onerror = () => { img.removeAttribute('src'); img.alt = 'Picture deleted (saved copy is kept)' }
      img.addEventListener('click', () => { if (findHistoryImage(mark.url)) openLightbox(mark.url); else openLightboxForChatOnly(mark.url) })
      const label = document.createElement('div')
      label.style.cssText = 'font-size:12px;opacity:.85'
      label.textContent = (mark.rating === 'up' ? '👍' : '👎') + (mark.reasons && mark.reasons.length ? ' ' + mark.reasons.join(', ') : '') + (mark.note ? ' — “' + mark.note + '”' : '')
      const remove = document.createElement('button')
      remove.className = 'ld-x'
      remove.type = 'button'
      remove.title = 'Remove this mark'
      remove.textContent = '×'
      remove.style.cssText = 'position:absolute;top:4px;right:4px'
      remove.addEventListener('click', async () => {
        try { takeMarks((await call('marks_clear', { id: mark.id }, 20000)).marks) } catch (error) { if (status) status.textContent = 'Could not remove: ' + error.message }
      })
      tile.append(img, label, remove)
      grid.appendChild(tile)
    }
  }

  function marksFileHtml(entries) {
    const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
    const sections = entries.map((mark, index) => {
      const report = mark.report || {}
      const highlights = report.diagnosticSummary && report.diagnosticSummary.highlights || []
      const prompt = report.imageRecord && report.imageRecord.prompt || ''
      const thumb = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(mark.thumb || '') ? '<img alt="Marked picture" src="' + mark.thumb + '">' : '<p><i>No saved picture.</i></p>'
      return '<section><h2>' + (index + 1) + '. ' + (mark.rating === 'up' ? '👍 Liked' : '👎 Something off') +
        (mark.reasons && mark.reasons.length ? ': ' + escape(mark.reasons.join(', ')) : '') + '</h2>' +
        (mark.note ? '<p><b>Note:</b> ' + escape(mark.note) + '</p>' : '') +
        '<p>Marked ' + escape(new Date(mark.at || 0).toLocaleString()) + (report.version ? ' · LS ' + escape(report.version) : '') + '</p>' + thumb +
        (mark.problem ? '<p><b>Report problem:</b> ' + escape(mark.problem) + '</p>' : '') +
        (highlights.length ? '<ul>' + highlights.map(line => '<li>' + escape(line) + '</li>').join('') + '</ul>' : '') +
        (prompt ? '<h3>Prompt</h3><pre>' + escape(prompt) + '</pre>' : '') +
        '<details><summary>Full report</summary><pre>' + escape(JSON.stringify({ mark: { rating: mark.rating, reasons: mark.reasons, url: mark.url, chatId: mark.chatId, messageId: mark.messageId, at: mark.at }, report }, null, 2)) + '</pre></details></section>'
    })
    const down = entries.filter(mark => mark.rating === 'down').length
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">' +
      '<title>Lumi Studio marked pictures</title><style>body{font:16px system-ui;margin:24px;max-width:1100px}img{max-width:100%;max-height:700px;display:block}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}section{border-top:2px solid #8884;margin-top:28px;padding-top:8px}</style></head><body>' +
      '<h1>Lumi Studio marked pictures</h1><p data-ld-marks-file="1">' + entries.length + ' pictures: ' + (entries.length - down) + ' 👍, ' + down + ' 👎. Private: contains prompts and story text.</p>' +
      sections.join('') + '</body></html>'
  }

  $('[data-act="marks-save"]').addEventListener('click', async () => {
    const status = $('.ld-marks-status'), button = $('[data-act="marks-save"]')
    const marks = [...markedByUrl.values()].sort((a, b) => (a.at || 0) - (b.at || 0))
    if (!marks.length) { status.textContent = 'Nothing marked yet.'; return }
    button.disabled = true
    try {
      const entries = []
      for (const [index, mark] of marks.entries()) {
        status.textContent = `Gathering ${index + 1} of ${marks.length}…`
        try { entries.push((await call('mark_get', { id: mark.id }, 30000)).mark) }
        catch (error) { entries.push({ ...mark, problem: error.message }) }
      }
      const name = 'lumi-studio-marked-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.html'
      const file = new File([marksFileHtml(entries)], name, { type: 'text/html' })
      const url = URL.createObjectURL(file), link = document.createElement('a')
      link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      status.textContent = 'Saved ' + name + '. Send that one file to Claude.'
    } catch (error) { status.textContent = 'Could not save: ' + error.message }
    finally { button.disabled = false }
  })

  let marksClearArmed = 0
  $('[data-act="marks-clear"]').addEventListener('click', async () => {
    const status = $('.ld-marks-status'), button = $('[data-act="marks-clear"]')
    if (!markedByUrl.size) return
    if (Date.now() - marksClearArmed > 4000) { marksClearArmed = Date.now(); button.textContent = 'Tap again to clear'; setTimeout(() => { button.textContent = 'Clear all' }, 4000); return }
    marksClearArmed = 0; button.textContent = 'Clear all'
    try { takeMarks((await call('marks_clear', {}, 30000)).marks) } catch (error) { status.textContent = 'Could not clear: ' + error.message }
  })
  loadMarks().then(() => { if (!markedByUrl.size) setTimeout(loadMarks, 5000) })

  $('[data-act="safe-report"]').addEventListener('click', async () => {
    try {
      const res = await call('diagnostic_report', {})
      const field = $('.ld-safe-report')
      field.style.display = 'block'
      field.value = res.report || res.note || 'Nothing to report yet.'
      field.select()
      try { document.execCommand('copy') } catch { /* selection is enough */ }
      setStatus('.ld-settings-status', res.report
        ? 'Copied. It contains no story text — counts, tag families, rule outcomes and the negative prompt only.'
        : (res.note || ''), res.report ? 'good' : 'err')
    } catch (error) {
      setStatus('.ld-settings-status', error.message, 'err')
    }
  })

  $('[data-act="new-persona"]').addEventListener('click', () => openPersonaEditor(null, 'persona'))
  $('[data-act="new-character"]').addEventListener('click', () => openPersonaEditor(null, 'character'))
  // Sends the character as it is in the editor, unsaved edits included, for LumiCast's Get from Lumi Studio.
  $('[data-act="send-lumicast"]').addEventListener('click', async () => {
    try {
      const value = selector => $(selector) ? $(selector).value : ''
      const sheet = {
        countTag: value('.ld-persona-ed-count'), subject: value('.ld-persona-ed-subject'), always: value('.ld-persona-ed-identity'),
        appearance: value('.ld-persona-ed-tags'), outfit: value('.ld-persona-ed-outfit'), anatomy: value('.ld-persona-ed-anatomy'),
        moss: value('.ld-persona-ed-moss'), attitude: value('.ld-persona-ed-attitude'),
      }
      if (!Object.values(sheet).some(v => v.trim())) throw new Error('This character has no tags to send yet.')
      const name = value('.ld-persona-ed-name') || value('.ld-persona-ed-anchor') || 'This character'
      // The saved entry's id lets LumiCast send the revised sheet back to this character, and only to it.
      const res = await call('lumicast_send', { sheet, name: value('.ld-persona-ed-name'), anchor: value('.ld-persona-ed-anchor'), id: personaEditorId || '', kind: libEditorKind === 'character' ? 'character' : 'persona' }, 15000)
      if (res && res.checkError) throw new Error(`Sent, but the check failed: ${res.checkError} (${res.endpoint || 'no endpoint'})`)
      const fields = res && Array.isArray(res.filled) ? res.filled.length : 0
      const sent = `${name} sent to LumiCast (${fields} field${fields === 1 ? '' : 's'}${res && res.checked ? ', checked' : ''}).`
      setStatus('.ld-persona-ed-status', personaEditorId
        ? `${sent} Open LumiCast (0.11.1 or newer) and it loads there by itself. When you are done there, press Update in Lumi Studio (LumiCast 0.12.0 or newer) and this character is saved with the new tags, or come back here, choose Fill from LumiCast, then save.`
        : `${sent} This character is not saved yet, so LumiCast cannot update it here. Save it first, or use Fill from LumiCast when you are done.`, 'ok')
    } catch (error) {
      setStatus('.ld-persona-ed-status', error.message, 'err')
    }
  })
  // Fills only fields LumiCast has a value for, so an empty LumiCast field never wipes your own entry.
  $('[data-act="fill-lumicast"]').addEventListener('click', async () => {
    try {
      const got = await call('lumicast_latest', {}, 15000)
      const fields = [
        ['.ld-persona-ed-count', got.sheet.countTag, 'count tag'], ['.ld-persona-ed-subject', got.sheet.subject, 'subject phrase'],
        ['.ld-persona-ed-identity', got.sheet.always, 'always include'], ['.ld-persona-ed-tags', got.sheet.appearance, 'appearance'],
        ['.ld-persona-ed-outfit', got.sheet.outfit, 'outfit'], ['.ld-persona-ed-anatomy', got.sheet.anatomy, 'anatomy'],
        ['.ld-persona-ed-moss', got.sheet.moss, 'MOSS description'],
        ['.ld-persona-ed-attitude', got.sheet.attitude, 'attitude'],
      ]
      const filled = []
      for (const [selector, value, label] of fields) {
        const node = $(selector)
        if (!node || !value || !value.trim()) continue
        node.value = value
        node.dispatchEvent(new Event('input', { bubbles: true }))
        filled.push(label)
      }
      // A name is offered only to empty name boxes; LumiCast guesses it from the description's first line.
      if (got.name) for (const selector of ['.ld-persona-ed-name', '.ld-persona-ed-anchor']) {
        const node = $(selector)
        if (node && !node.value.trim()) { node.value = got.name; node.dispatchEvent(new Event('input', { bubbles: true })) }
      }
      const minutes = got.updatedAt ? Math.round((Date.now() - got.updatedAt) / 60000) : null
      const when = minutes === null ? '' : minutes < 1 ? 'just now' : `${minutes} min ago`
      const about = [got.title ? `“${got.title}”` : '', when].filter(Boolean).join(', ')
      setStatus('.ld-persona-ed-status', filled.length
        ? `Filled ${filled.join(', ')} from LumiCast${about ? ` (${about})` : ''}. Check them, then save.`
        : 'LumiCast’s latest sheet is empty. Translate a character there first.', filled.length ? 'ok' : 'err')
    } catch (error) {
      setStatus('.ld-persona-ed-status', error.message, 'err')
    }
  })
  $('[data-act="persona-cancel"]').addEventListener('click', () => {
    $('.ld-persona-editor').style.display = 'none'
    personaEditorId = null
  })
  $('[data-act="persona-save"]').addEventListener('click', async () => {
    try {
      const name = $('.ld-persona-ed-name').value.trim()
      const kind = libEditorKind === 'character' ? 'character' : 'persona'
      if (!name) throw new Error(`${kind === 'character' ? 'Character' : 'Persona'} needs a library name.`)
      const profile = libraryPersonaProfile()
      validateAlternateAppearanceDraft(profile.alternateAppearances)
      const result = await call(kind === 'character' ? 'save_character' : 'save_persona', {
        id: personaEditorId || '',
        name,
        profile,
      })
      personaEditorId = result.entry && result.entry.id ? result.entry.id : personaEditorId
      if (kind === 'character') {
        characters = result.characters || []
        renderCharacterList()
        const selected = $('.ld-ed-char-link') ? $('.ld-ed-char-link').value : ''
        if (selected && selected === personaEditorId) applyCharacterLink(selected)
        setStatus('.ld-persona-ed-status', `Saved reusable character “${name}”.`, 'good')
        refreshCastAddList()
        setStatus('.ld-charlib-status', `Character library updated · ${characters.length} saved.`, 'good')
      } else {
        personas = result.personas || []
        renderPersonaList()
        const selected = $('.ld-ed-persona-link') ? $('.ld-ed-persona-link').value : ''
        if (selected && selected === personaEditorId) applyPersonaLink(selected)
        setStatus('.ld-persona-ed-status', `Saved reusable persona “${name}”.`, 'good')
        refreshCastAddList()
        setStatus('.ld-persona-status', `Persona library updated · ${personas.length} saved.`, 'good')
      }
    } catch (error) { setStatus('.ld-persona-ed-status', error.message, 'err') }
  })
  $('.ld-ed-char-link').addEventListener('change', (event) => {
    const id = event.target.value || ''
    applyCharacterLink(id)
    renderCastEditor()
    setStatus('.ld-ed-status', id
      ? 'This preset now links to the selected reusable character. Edit it in the Character Library.'
      : 'This preset now uses its local character fields.')
  })
  $('[data-act="ed-cast-add"]').addEventListener('click', () => {
    const select = $('.ld-ed-cast-select')
    const id = select ? select.value : ''
    if (!id) { setStatus('.ld-ed-status', 'Choose a saved character to add to the cast.', 'err'); return }
    if (editorCastIds.length >= 4) { setStatus('.ld-ed-status', 'A preset cast holds at most 4 additional characters.', 'err'); return }
    if (!editorCastIds.includes(id)) editorCastIds.push(id)
    renderCastEditor()
  })
  $('.ld-ed-persona-link').addEventListener('change', (event) => {
    const id = event.target.value || ''
    applyPersonaLink(id)
    setStatus('.ld-ed-status', id
      ? 'This preset now links to the selected reusable persona. Edit it in the Persona Library.'
      : 'This preset now uses its local persona fields.')
  })

  $('[data-act="new-preset"]').addEventListener('click', () => openEditor(null))
  $('[data-act="ed-cancel"]').addEventListener('click', () => { $('.ld-editor').style.display = 'none' })
  $('[data-act="ed-addlora"]').addEventListener('click', () => $('.ld-ed-loras').appendChild(loraRow('', 1)))

  $('[data-act="draft-addlora"]').addEventListener('click', () => {
    $('.ld-draft-loras').appendChild(draftLoraRow('', 1))
    onDraftControlChange()
  })

  $('[data-act="draft-reset"]').addEventListener('click', () => {
    const source = activeSourceForDraft()
    if (!source) {
      setStatus('.ld-draft-status', 'Nothing to reset from yet — choose a preset or press Sync first.', 'err')
      return
    }
    hydrateDraftFromSource(source, { force: true })
  })

  $('[data-act="draft-save-new"]').addEventListener('click', () => {
    let bundle
    try { bundle = currentDraftBundle() } catch (error) { setStatus('.ld-draft-status', error.message, 'err'); return }
    if (!bundle.config) {
      setStatus('.ld-draft-status', 'No workspace settings to save yet — press Sync first.', 'err')
      return
    }
    openEditor(null, bundle)
  })

  $('[data-act="draft-save-active"]').addEventListener('click', async () => {
    try {
      if (!activePreset) throw new Error('No active preset selected. Choose one or use Save as new preset.')
      const bundle = currentDraftBundle()
      const existing = presets.find((item) => item.name === activePreset) || {}
      const result = await call('save_preset', {
        name: activePreset,
        config: bundle.config,
        extra: existing.extra || null,
      })
      presets = result.presets
      syncedConfig = cloneJson(bundle.config)
      draftDirty = false
      renderPresetList(); renderPresetSelect(); renderChips(); syncStoryPromptCard(true)
      setStatus('.ld-draft-status', `Updated active preset “${activePreset}” from the workspace.`, 'good')
    } catch (error) {
      setStatus('.ld-draft-status', error.message, 'err')
    }
  })

  $('.ld-draft-backend').addEventListener('change', async () => {
    const next = $('.ld-draft-backend').value
    try {
      const previous = readDraftConfigFromControls()
      rendererDrafts[rendererValue(previous)] = previous
      draftConfig = cloneJson(rendererDrafts[next] || (next === 'swarmui' ? {renderBackend:'swarmui', swarmParams:{}}
        : next === 'nanogpt' ? {renderBackend:'nanogpt', model:'fal-ai/moss-image', width:1024, height:1024}
        : next === 'dtcloud' ? {renderBackend:'dtcloud', model:DT_CLOUD_MODEL, width:1024, height:1024, steps:50, guidance_scale:3, shift:5}
        : next === 'novelai' ? {...NOVELAI_START} : {}))
      draftDirty = true
      renderDraftControls(); saveDraftLocal(); renderChips()
      if (next === 'swarmui') await loadSwarmCatalog()
      if (next === 'nanogpt') { await loadNanoCatalog(); fillDraftNanoModels() }
      if (next === 'dtcloud') refreshDtCloudStatus('.ld-draft-status')
      if (next === 'novelai') refreshNovelaiStatus('.ld-draft-status')
      setStatus('.ld-draft-status', 'Renderer changed in the workspace only. Save a new preset to use it for Story images.')
    } catch (error) { setStatus('.ld-draft-status', error.message, 'err'); renderDraftControls() }
  })
  $('[data-act="swarm-reload"]').addEventListener('click', () => {
    try { draftConfig = readDraftConfigFromControls() } catch (e) { setStatus('.ld-draft-status', e.message, 'err'); return }
    loadSwarmCatalog().catch(() => {})
  })
  if ($('[data-act="dtcloud-check"]')) $('[data-act="dtcloud-check"]').addEventListener('click', () => {
    setStatus('.ld-dtcloud-status', 'Checking…')
    refreshDtCloudStatus('.ld-dtcloud-status')
  })
  $('[data-act="nano-save"]').addEventListener('click', async () => {
    const input = $('.ld-nano-key')
    try {
      const status = await call('nano_save_key', { apiKey: input.value })
      input.value = ''
      setStatus('.ld-nano-status', status.hasKey ? 'Key saved.' : 'The key did not save.', status.hasKey ? 'good' : 'err')
    } catch (e) { setStatus('.ld-nano-status', e.message, 'err') }
  })
  if ($('[data-act="gel-save"]')) $('[data-act="gel-save"]').addEventListener('click', async () => {
    try {
      const st = await call('gelbooru_save', { key: $('.ld-gel-key').value, user: $('.ld-gel-user').value })
      $('.ld-gel-key').value = ''; $('.ld-gel-user').value = ''
      setStatus('.ld-gel-status', st.hasKey ? 'Key saved.' : 'The key did not save.', st.hasKey ? 'good' : 'err')
    } catch (e) { setStatus('.ld-gel-status', e.message, 'err') }
  })
  if ($('[data-act="gel-test"]')) $('[data-act="gel-test"]').addEventListener('click', async () => {
    setStatus('.ld-gel-status', 'Asking Danbooru and Gelbooru…')
    try {
      const r = await call('booru_test', {})
      const n = value => Number(value || 0).toLocaleString()
      const dan = r.danbooru && r.danbooru.ok ? `Danbooru: working (${n(r.danbooru.count)} pictures tagged 1girl).` : `Danbooru: not answering (${(r.danbooru && r.danbooru.error) || 'no reply'}).`
      const gel = r.gelbooru && r.gelbooru.ok ? `Gelbooru: working${r.gelbooru.withKey ? ' with your key' : ' (no key saved)'} (${n(r.gelbooru.count)} pictures).`
        : `Gelbooru: not working (${(r.gelbooru && r.gelbooru.error) || 'no reply'}).`
      const good = !!(r.gelbooru && r.gelbooru.ok && r.gelbooru.withKey)
      setStatus('.ld-gel-status', dan + ' ' + gel, good ? 'good' : (r.gelbooru && r.gelbooru.ok) || (r.danbooru && r.danbooru.ok) ? '' : 'err')
    } catch (e) { setStatus('.ld-gel-status', e.message, 'err') }
  })
  if ($('[data-act="gel-clear"]')) $('[data-act="gel-clear"]').addEventListener('click', async () => {
    try { await call('gelbooru_save', { clear: true }); setStatus('.ld-gel-status', 'Key removed.', 'good') } catch (e) { setStatus('.ld-gel-status', e.message, 'err') }
  })
  if ($('[data-act="novelai-save"]')) $('[data-act="novelai-save"]').addEventListener('click', async () => {
    const input = $('.ld-novelai-key')
    try {
      const status = await call('novelai_save_key', { apiKey: input.value })
      input.value = ''
      setStatus('.ld-novelai-status', status.hasKey ? 'Token saved.' : 'The token did not save.', status.hasKey ? 'good' : 'err')
    } catch (e) { setStatus('.ld-novelai-status', e.message, 'err') }
  })
  if ($('[data-act="novelai-clear"]')) $('[data-act="novelai-clear"]').addEventListener('click', async () => {
    try {
      await call('novelai_save_key', { clearKey: true })
      $('.ld-novelai-key').value = ''
      setStatus('.ld-novelai-status', 'Token removed.', 'good')
    } catch (e) { setStatus('.ld-novelai-status', e.message, 'err') }
  })
  $('[data-act="nano-clear"]').addEventListener('click', async () => {
    try {
      await call('nano_save_key', { clearKey: true })
      $('.ld-nano-key').value = ''
      setStatus('.ld-nano-status', 'Key removed.', 'good')
    } catch (e) { setStatus('.ld-nano-status', e.message, 'err') }
  })
  $('[data-act="swarm-test"]').addEventListener('click', async () => {
    try {
      const result = await call('save_settings', {swarmUrl: $('.ld-swarm-url').value})
      settings = result.settings
      await loadSwarmCatalog()
    } catch (e) { setStatus('.ld-swarm-status', e.message, 'err') }
  })
  $('[data-act="swarm-import"]').addEventListener('click', () => {
    const selected = swarmCatalogData.presets.find(p => p.name === $('.ld-swarm-preset').value)
    if (!selected) { setStatus('.ld-swarm-workspace-status', 'Choose a SwarmUI preset first.', 'err'); return }
    hydrateDraftFromSource({config:selected.config, negativePrompt:$('.ld-negative').value, label:'SwarmUI “' + selected.name + '”'}, {force:true})
    draftDirty = true; saveDraftLocal()
    setStatus('.ld-draft-status', 'Loaded “' + selected.name + '”. Use Save new below, then select that preset for Story images.', 'good')
  })
  $('.ld-ed-backend').addEventListener('change', async () => {
    const swarm = $('.ld-ed-backend').value === 'swarmui'
    const nano = $('.ld-ed-backend').value === 'nanogpt'
    const cloud = $('.ld-ed-backend').value === 'dtcloud'
    const nai = $('.ld-ed-backend').value === 'novelai'
    editorRenderConfig = swarm ? {renderBackend:'swarmui',swarmParams:{}} : nano ? {renderBackend:'nanogpt'} : cloud ? {renderBackend:'dtcloud'} : nai ? {renderBackend:'novelai'} : {}
    editorExtra = null
    for (const field of ['model','steps','cfg','w','h','shift','dtsettings']) if ($('.ld-ed-' + field)) $('.ld-ed-' + field).value = ''
    if (nai) {
      // NovelAI's own starting settings and the style that won the first test.
      $('.ld-ed-model').value = NOVELAI_START.model
      $('.ld-ed-steps').value = NOVELAI_START.steps; $('.ld-ed-cfg').value = NOVELAI_START.guidance_scale
      $('.ld-ed-w').value = NOVELAI_START.width; $('.ld-ed-h').value = NOVELAI_START.height
      if (!$('.ld-ed-quality').value.trim()) $('.ld-ed-quality').value = NOVELAI_DEFAULT_STYLE_UI
      if ($('.ld-ed-negative') && !$('.ld-ed-negative').value.trim()) $('.ld-ed-negative').value = NOVELAI_DEFAULT_NEGATIVE_UI
      if ($('.ld-ed-break')) $('.ld-ed-break').checked = false
      if ($('.ld-ed-nai-uc')) $('.ld-ed-nai-uc').value = 'heavy'
      if ($('.ld-ed-nai-boxes')) $('.ld-ed-nai-boxes').value = 'auto'
    }
    syncEditorRendererFields()
    if (cloud) {
      // MOSS on the cloud, with MOSS's own settings, as a starting point.
      $('.ld-ed-model').value = DT_CLOUD_MODEL
      $('.ld-ed-steps').value = 50; $('.ld-ed-cfg').value = 3; $('.ld-ed-shift').value = 5
      $('.ld-ed-w').value = 1024; $('.ld-ed-h').value = 1024
      const style = $('.ld-ed-prompt-style')
      if (style && style.value !== 'moss') { style.value = 'moss'; style.dispatchEvent(new Event('change')) }
    }
    $('.ld-ed-loras').innerHTML = ''
    $('.ld-ed-swarm-settings').style.display = swarm ? '' : 'none'
    populateDatalist('ld-model-catalog-ed', rendererCatalog(editorRenderConfig).models.map(m => m.file))
    populateSelect($('.ld-ed-sampler'), rendererCatalog(editorRenderConfig).samplers, nai ? NOVELAI_START.sampler : '', '— choose sampler —')
    writeSwarmParams('ed', editorRenderConfig)
    try { if (swarm) await loadSwarmCatalog(); else if (nano) await loadNanoCatalog(); else if (!cloud && !nai) await loadCatalog() } catch (e) { setStatus(nano ? '.ld-ed-nano-status' : '.ld-ed-status', e.message, 'err') }
    writeSwarmParams('ed', editorRenderConfig)
    if (!nano && !nai) $('.ld-ed-loras').appendChild(loraRow('', 1))
  })
  // NanoGPT presets: a MOSS model wants the MOSS prompt style, an Anima model
  // wants Anima. Switch it for the user and say so.
  $('.ld-ed-model').addEventListener('change', () => {
    if ($('.ld-ed-backend').value !== 'nanogpt' || !$('.ld-ed-prompt-style')) return
    const model = $('.ld-ed-model').value.trim()
    const want = /moss/i.test(model) ? 'moss' : /anima/i.test(model) ? 'anima' : ''
    const select = $('.ld-ed-prompt-style')
    if (want && select.value !== want) {
      select.value = want
      select.dispatchEvent(new Event('change'))
      setStatus('.ld-ed-nano-status', want === 'moss' ? 'Prompt style set to MOSS Image (plain English) for this model.' : 'Prompt style set to Anima (tags) for this model.', 'good')
    }
  })
  $('.ld-draft-scheduler').addEventListener('change', onDraftControlChange)
  $('.ld-draft-swarm-params').addEventListener('change', onDraftControlChange)
  for (const selector of ['.ld-draft-model', '.ld-draft-sampler', '.ld-draft-steps', '.ld-draft-cfg', '.ld-draft-w', '.ld-draft-h', '.ld-negative']) {
    const control = $(selector)
    if (control) {
      control.addEventListener('input', onDraftControlChange)
      if (control.tagName === 'SELECT') control.addEventListener('change', onDraftControlChange)
    }
  }

  $('[data-act="ed-save"]').addEventListener('click', async () => {
    try {
      const name = $('.ld-ed-name').value.trim()
      if (!name) throw new Error('Preset needs a name.')
      const base = editorOriginalName ? (presets.find((x) => x.name === editorOriginalName) || {}) : {}
      const config = { ...editorRenderConfig }
      if (usesSwarm(config)) config.swarmParams = readSwarmParams('ed')
      config.model = $('.ld-ed-model').value
      if (!config.model) throw new Error('Pick a model.')
      const setIf = (sel, key, float) => {
        const v = $(sel).value
        if (v !== '') config[key] = float ? parseFloat(v) : (isNaN(Number(v)) ? v : parseInt(v, 10))
        }
      const sv = $('.ld-ed-sampler').value.trim(); if (sv && !usesNano(config)) config.sampler = sv; else delete config.sampler
      setIf('.ld-ed-steps', 'steps'); setIf('.ld-ed-cfg', 'guidance_scale', true)
      if (usesDtCloud(config)) {
        delete config.shift; setIf('.ld-ed-shift', 'shift', true)
        const read = readDtSettingsBox()
        if (read.error) throw new Error(read.error)
        if (read.settings) config.dtSettings = read.settings
        else delete config.dtSettings
      } else delete config.dtSettings
      setIf('.ld-ed-w', 'width'); setIf('.ld-ed-h', 'height')
      config.loras = [...$('.ld-editor').querySelectorAll('.ld-ed-loras .ld-row')].map((row) => ({
        file: row.querySelector('.ld-lora-file').value.trim(),
        weight: row.querySelector('.ld-lora-weight').value === '' ? 1 : Number(row.querySelector('.ld-lora-weight').value),
      })).filter((l) => l.file)
      if (usesNano(config) || usesNovelai(config)) config.loras = []
      if (usesNovelai(config) && $('.ld-ed-nai-uc')) config.novelaiUc = $('.ld-ed-nai-uc').value || 'heavy'
      else delete config.novelaiUc
      const peopleMode = $('.ld-ed-nai-boxes')?.value
      if (usesNovelai(config) && ['inline', 'boxes'].includes(peopleMode)) config.novelaiBoxes = peopleMode === 'boxes'
      else delete config.novelaiBoxes
      const res = await call('save_preset', {
        name,
        config,
        extra: editorExtra,
        ...($('.ld-ed-smart-size') ? { smartSize: $('.ld-ed-smart-size').checked } : {}),
        ...($('.ld-ed-adult-preset') ? { adultPreset: $('.ld-ed-adult-preset').value } : {}),
        ...($('.ld-ed-setting') ? { setting: $('.ld-ed-setting').value.trim() } : {}),
        ...($('.ld-ed-place-pictures') ? { placePictures: $('.ld-ed-place-pictures').checked } : {}),
        storyQualityTags: $('.ld-ed-quality').value,
        storyNegativePrompt: $('.ld-ed-negative') ? $('.ld-ed-negative').value : '',
        storyUseBreakSeparators: $('.ld-ed-break') ? $('.ld-ed-break').checked : false,
        ...($('.ld-ed-prompt-style') ? {
          promptStyle: $('.ld-ed-prompt-style').value,
          mossStyle: $('.ld-ed-moss-style').value,
          mossNegative: $('.ld-ed-moss-negative').value,
          mossLayout: $('.ld-ed-moss-layout').checked,
        } : {}),
      })
      presets = res.presets
      if (editorOriginalName && editorOriginalName !== name) {
        const res2 = await call('delete_preset', { name: editorOriginalName, renamedTo: name })
        if (defaultPresetName === editorOriginalName) defaultPresetName = name
        presets = res2.presets
      }
      if (!editorOriginalName || activePreset === editorOriginalName || activePreset === name) {
        selectPreset(name)
      }
      renderPresetList(); renderPresetSelect(); renderChips(); syncStoryPromptCard(true)
      setStatus('.ld-ed-status', `Saved "${name}".`, 'good')
      editorOriginalName = name
    } catch (e) { setStatus('.ld-ed-status', e.message, 'err') }
  })

  $('[data-act="sync"]').addEventListener('click', () =>
    doSync('.ld-gen-status').catch((e) => setStatus('.ld-gen-status', e.message, 'err')))

  $('[data-act="generate"]').addEventListener('click', doGenerate)

  $('[data-act="scan"]').addEventListener('click', () => runStoryScan(null, 'the latest story message', false))
  $('[data-act="cancel-scan"]').addEventListener('click', async () => {
    const btn = $('[data-act="cancel-scan"]')
    if (btn) { btn.disabled = true; btn.textContent = 'Cancelling…' }
    try {
      const res = await call('cancel_story_scan', {}, 15000)
      liveScanStatus = {
        ...(liveScanStatus || {}),
        stage: res.cancelled ? 'cancelling' : 'cancelled',
        note: res.note || (res.cancelled ? 'Cancellation requested.' : 'No scan was running.'),
        endedAt: res.cancelled ? null : Date.now(),
        cancellable: false,
      }
      renderLiveScanStatus()
    } catch (e) {
      liveScanStatus = { ...(liveScanStatus || {}), stage: 'error', note: e.message, endedAt: Date.now(), cancellable: false }
      renderLiveScanStatus()
    }
  })
  $('[data-act="scan-old"]').addEventListener('click', openStoryPicker)

  // Also expose the picker through Lumiverse's native chat-input Extras menu.
  // This gives the feature a second, host-managed entry point and makes it
  // obvious when the updated frontend bundle is actually loaded.
  if (ctx.ui && typeof ctx.ui.registerInputBarAction === 'function') {
    try {
      rescanInputAction = ctx.ui.registerInputBarAction({
        id: 'rescan-old-story-message',
        label: 'Rescan old message',
        enabled: true,
        iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v6h6"/><path d="M12 7v5l3 2"/></svg>',
      })
      rescanInputActionUnsub = rescanInputAction.onClick(openStoryPicker)
    } catch (e) {
      console.log('[Lumi Studio] input-bar rescan action unavailable:', e.message)
    }
  }
  $('.ld-story-close').addEventListener('click', closeStoryPicker)
  $('.ld-story-search').addEventListener('input', renderStoryPicker)
  $('.ld-story-picker').addEventListener('click', (event) => {
    if (event.target === $('.ld-story-picker')) closeStoryPicker()
  })
  // Arrow keys mean "move the cursor" inside a text field and nothing else.
  // Treating them as image navigation there made the prompt box unusable — and
  // the keystroke also reached Lumiverse underneath, swiping the message.
  const isTextEntry = (node) => {
    if (!node) return false
    if (node.isContentEditable) return true
    const tag = String(node.tagName || '').toUpperCase()
    return tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT'
  }

  const onStoryPickerKeyDown = (event) => {
    const typing = isTextEntry(event.target)
    if (lightbox.classList.contains('ld-open')) {
      // Escape still closes from anywhere; a text field swallows the rest.
      if (event.key === 'Escape') {
        if (typing) { event.target.blur(); event.stopPropagation(); return }
        closeLightbox()
      } else if (typing) {
        // Stop it here so the host does not treat the keystroke as a swipe.
        event.stopPropagation()
        return
      } else if (event.key === 'ArrowLeft') moveLightbox(-1)
      else if (event.key === 'ArrowRight') moveLightbox(1)
      else return
      event.preventDefault()
      return
    }
    if (typing) return
    if (event.key !== 'Escape') return
    if (textEditor.classList.contains('ld-open')) {
      closeTextEditor(false)
      return
    }
    if ($('.ld-story-picker').classList.contains('ld-open')) {
      closeStoryPicker()
      return
    }
    if (panel.classList.contains('ld-fullscreen')) setFullscreen(false)
  }
  window.addEventListener('keydown', onStoryPickerKeyDown)

  $('[data-act="diagnose"]').addEventListener('click', async () => {
    setStatus('.ld-settings-status', 'Probing the host…')
    try {
      const res = await call('diagnose', {}, 30000)
      const ta = $('.ld-diag')
      ta.style.display = ''
      ta.value = res.report
      setStatus('.ld-settings-status', 'Done — copy the box below and send it to Claude.', 'good')
    } catch (e) { setStatus('.ld-settings-status', e.message, 'err') }
  })

  $('[data-act="reset-parser"]').addEventListener('click', () => {
    const engine = $('.ld-parser-engine') ? $('.ld-parser-engine').value : 'legacy'
    $('.ld-parser-instr').value = parserDefaultFor(engine)
    pushSettings('Parser instruction reset for the selected engine.').catch((e) => setStatus('.ld-settings-status', e.message, 'err'))
  })
  $('[data-act="reset-protocol"]').addEventListener('click', () => {
    $('.ld-protocol').value = defaults.protocol || ''
  })

  $('[data-act="append-last"]').addEventListener('click', () => {
    const last = history[0]
    if (last && last.images && last.images[0]) appendToChat(last.images[0], last)
  })

  let clearArmed = false
  $('.ld-clearall').addEventListener('click', async () => {
    if (!clearArmed) {
      clearArmed = true
      $('.ld-clearall').textContent = 'Really delete all?'
      setTimeout(() => { clearArmed = false; $('.ld-clearall').textContent = 'Clear all' }, 4000)
      return
    }
    clearArmed = false
    $('.ld-clearall').textContent = 'Clear all'
    setStatus('.ld-gen-status', 'Deleting all recent images…')
    try {
      const res = await call('clear_history', { deleteImages: true }, 60000)
      history = res.history
      renderHistory()
      setStatus('.ld-gen-status', 'All recent images deleted.', 'good')
    } catch (e) { setStatus('.ld-gen-status', e.message, 'err') }
  })

  $('[data-act="reuse-seed"]').addEventListener('click', () => {
    const last = history[0]
    if (last && last.seed !== undefined && last.seed !== 'random') {
      $('.ld-seed').value = last.seed
    } else {
      setStatus('.ld-gen-status', 'Last generation used a random seed Draw Things picked — no seed to reuse.', 'err')
    }
  })

  function renderJevReport(report) {
    const box = $('.ld-jev-report')
    if (!box) return
    if (!report) { box.value = 'No Jev review recorded. Enable it, then generate a Direct scene, re-run the image parser, or Sync latest passage.'; return }
    const effectSummary = !report.plannerEffect ? '' : typeof report.plannerEffect === 'string' ? report.plannerEffect :
      ['kept', 'rejected', 'replaced', 'uncertain', 'unchanged'].map(key => Number(report.plannerEffect[key] || 0) + ' ' + key).join('; ') +
      '. ' + (report.plannerEffect.mode || '') + '; story memory unchanged.'
    box.value = [
      'Jev: ' + report.status + ' — ' + report.mode + (report.changesApplied ? '; candidate changes applied' : '; no candidate changes applied'),
      'Source: ' + report.source + ' | ' + new Date(report.startedAt).toLocaleString(),
      'Chat: ' + report.sourceChatId + ' | Message: ' + report.sourceMessageId + ' | Swipe: ' + (Number.isInteger(report.sourceSwipeId) ? report.sourceSwipeId + 1 : 'unknown'),
      report.message || '',
      report.application || '',
      ...(effectSummary ? ['Planner effect: ' + effectSummary] : []),
      ...(report.changeSummary ? ['Outfit: ' + (report.changeSummary.wardrobeChanged ? 'changed' : 'retained') +
        ' | Setting: ' + (report.changeSummary.settingChanged ? 'changed' : report.changeSummary.settingReclassified ? 'reclassified; same facts retained' : 'retained') +
        ' | Garment ownership/state: ' + (report.changeSummary.garmentMetadataChanged ? 'updated' : 'unchanged')] : []),
      ...(report.requestCount ? ['Review calls: ' + report.requestCount + ' | Evidence checks: ' + (report.evidenceQuestionCount || 0)] : []),
      ...(report.budget ? ['Questions sent: ' + report.budget.questions + ' · maximum ' + report.budget.maximumQuestionsPerRequest + ' per request',
        'Planning budget: ' + report.budget.maximumRequests + ' requests / ' + (report.budget.deadlineMs / 1000) + ' seconds; no automatic retry',
        'Usage: ' + (report.usage && report.usage.inputTokens != null ? report.usage.inputTokens : 'unknown') + ' input / ' +
          (report.usage && report.usage.outputTokens != null ? report.usage.outputTokens : 'unknown') + ' output tokens'] : []),
      ...(report.stages || []).map(stage => 'Stage: ' + stage.name + ' — ' + stage.status + ' · ' + stage.questions + ' questions · ' + stage.elapsedMs + 'ms' + (stage.reason ? ' · ' + stage.reason : '')),
      ...(report.selection ? ['Selected candidates: ' + report.selection.selectedCandidates.join(', ') + ' of ' + report.selection.offered +
        ' offered; requested maximum ' + report.selection.requested, 'Selection: ' + report.selection.preference + '; scores are advisory.'] : []),
      ...(report.scenePlans || []).flatMap(plan => ['', 'Candidate ' + plan.candidate + ' · ' + (plan.selected ? 'selected' : 'not selected'),
        plan.selectionReason || '', 'Venue: ' + (plan.environmentStatus || 'unknown') + ' · ' + Object.values(plan.environment || {}).flat().join(', '),
        ...(plan.subjects || []).map(subject => subject.name + ': face ' + (subject.face || subject.faceStatus || 'unchanged') + '; gaze ' + (subject.gaze || subject.gazeStatus || 'unchanged')),
        ...(plan.issues || []).map(issue => 'Note: ' + issue)]),
      ...((report.budget || {}).skipped || []).map(skip => 'Skipped check: ' + skip.stage + (skip.kind ? ' / ' + skip.kind : '') + ' — ' + skip.reason),
      ...(report.decisions || []).flatMap((d) => [
        '', 'Candidate ' + d.candidate + ' · ' + d.name + ' · ' + d.kind,
        'Jev: ' + d.choice + ' | confidence ' + Math.round(d.confidence * 100) + '%' + (d.uncertain ? ' (uncertain)' : '') + (d.disagreement ? ' — disagrees with current result' : ''),
        ...(d.effect ? ['Effect: ' + d.effect + (d.role ? ' [' + d.role + ']' : '') + (d.effectReason ? ' — ' + d.effectReason : '')] : []),
        ...(d.acceptancePolicy || d.acceptance ? ['Acceptance rule: ' + (typeof d.acceptancePolicy === 'string' ? d.acceptancePolicy : JSON.stringify(d.acceptancePolicy || d.acceptance))] : []),
        ...(d.kind === 'garment' ? ['Item: ' + d.garment + (d.established ? ' (established)' : ' (new candidate)')]
          : d.kind === 'location' ? ['Previous location: ' + (d.previous || []).join(', '), 'Candidates: ' + (d.candidates || []).join(' | ')]
          : d.kind === 'outfit' ? ['Previous: ' + (d.previous || []).join(', '), 'Proposed: ' + (d.proposed || []).join(', ')]
          : d.kind === 'garment-binding' ? ['Item: ' + d.garment, ...(d.resolvedBinding ? ['Wearer: ' + d.resolvedBinding.wearerName, 'Owner: ' + (d.resolvedBinding.ownerName || 'unknown'), 'Wearing state: ' + d.resolvedBinding.wearingState, 'Fit: ' + d.resolvedBinding.fit] : ['No item binding applied.'])]
          : d.kind === 'garment-owner' || d.kind === 'garment-state' ? ['Item: ' + d.garment]
          : d.kind === 'environment' || d.kind === 'environment-role' ? ['Setting detail: ' + d.fact, 'Field: ' + (d.resolvedField || d.field || (d.kind === 'environment-role' ? d.choice : 'unknown'))]
          : d.kind === 'environment-move' ? ['Previous setting: ' + Object.values(d.previous || {}).flat().join(', ')]
          : d.kind === 'venue-support' ? ['Setting proposition: ' + d.fact, 'Field: ' + d.field]
          : d.kind === 'prop-holder' ? ['Object: ' + d.object, 'Parser holder: ' + d.sourceName]
          : d.kind === 'presence' ? ['Parser included: ' + (d.parserIncluded ? 'yes' : 'no')] : []),
        ...(d.reason ? [(d.applied ? 'Applied: ' : d.wouldApply ? 'Would apply: ' : 'Held: ') + d.reason] : []),
        ...(d.evidence ? [(d.evidenceSource && d.evidenceSource.method === 'grouped proposition support' ? 'Related passage excerpt (support was checked against the passage as a whole): ' : 'Selected evidence: ') + d.evidence + (d.evidenceAccepted ? '' : ' (insufficient confidence)'),
          'Evidence source: ' + (d.evidenceSource && d.evidenceSource.scope === 'earlier'
            ? 'earlier message ' + d.evidenceSource.messageId + ' · swipe ' + (Number(d.evidenceSource.swipeId || 0) + 1)
            : 'current passage/card')] : []),
      ]),
      '', report.plannerVersion
        ? 'Confidence summarizes the model’s distribution, not measured accuracy. Clothing retains its guarded evidence rules. Venue and prop changes require selection and passage support; the excerpt is diagnostic, not an exact-quote confidence vote. Framing preferences are advisory; unclear is not a positive fact. The acceptance rule and effect are recorded per decision. Saved identity/count tags never belong to Jev. Skipped checks do not trigger another paid request.'
        : 'Confidence and selected evidence are model judgments, not guarantees. Clothing and setting changes require at least 85% confidence and winning probability for both decision and evidence. Existing setting facts can be classified without claiming a change. Jev selects supplied candidates; it does not invent garments or backgrounds.',
      '', 'Full report:', JSON.stringify(report, null, 2),
    ].join('\n')
  }

  function renderJevSettings(data) {
    $('.ld-jev-enabled').checked = !!data.enabled
    $('.ld-jev-mode').value = data.mode === 'active' ? 'active' : 'comparison'
    $('.ld-jev-mode').disabled = !data.available
    $('.ld-jev-model').value = data.model || 'jev-latest'
    $('.ld-jev-key').value = ''
    for (const action of ['jev-save', 'jev-test', 'jev-clear']) $('[data-act="' + action + '"]').disabled = !data.available
    $('.ld-jev-enabled').disabled = !data.available
    $('.ld-jev-model').disabled = !data.available
    $('.ld-jev-key').disabled = !data.available
    setStatus('.ld-jev-status', !data.available ? 'Required Spindle APIs unavailable. Update Lumiverse before using Jev.'
      : (data.hasKey ? 'Key saved securely. ' : 'No saved key. ') + (data.enabled ? 'Jev enabled: ' + (data.mode === 'active' ? 'active decisions.' : 'comparison only.') : 'Jev off.'), data.available ? 'ok' : 'err')
    renderJevReport(data.report)
  }

  let jevUiBusy = false
  for (const action of ['jev-load', 'jev-save', 'jev-test', 'jev-clear']) {
    $('[data-act="' + action + '"]').addEventListener('click', async () => {
      if (jevUiBusy) return
      jevUiBusy = true
      setStatus('.ld-jev-status', action === 'jev-test' ? 'Testing saved connection with a short non-story request…' : 'Working…')
      try {
        if (action === 'jev-test') {
          const result = await call('jev_test', {}, 15000)
          setStatus('.ld-jev-status', result.message, 'ok')
        } else {
          const result = action === 'jev-load' ? await call('jev_status', {}, 15000)
            : await call('jev_save', { enabled: $('.ld-jev-enabled').checked,
              mode: $('.ld-jev-mode').value,
              model: $('.ld-jev-model').value, apiKey: action === 'jev-clear' ? '' : $('.ld-jev-key').value,
              clearKey: action === 'jev-clear' }, 15000)
          renderJevSettings(result)
        }
      } catch (error) { setStatus('.ld-jev-status', error.message, 'err') }
      finally { $('.ld-jev-key').value = ''; jevUiBusy = false }
    })
  }

  async function pushSettings(statusMsg) {
    const storyMode = selectedStoryMode()
    const storyAutoScan = selectedStoryAutoScan()
    syncLegacyAutoScanField()
    const res = await call('save_settings', {
      host: $('.ld-host').value,
      port: $('.ld-port').value,
      swarmUrl: $('.ld-swarm-url').value,
      bridgeHost: $('.ld-bridge-host').value,
      bridgePort: $('.ld-bridge-port').value,
      cloudEnabled: $('.ld-cloud-enabled').checked,
      cloudHost: $('.ld-cloud-host').value,
      cloudPort: $('.ld-cloud-port').value,
      cloudModel: $('.ld-cloud-model').value,
      cloudFallback: $('.ld-cloud-fallback').checked,
      mode: storyMode,
      simplePipeline: $('.ld-simple-pipeline') ? $('.ld-simple-pipeline').checked : true,
      experimentalSceneCore: $('.ld-experimental-scene-core') ? $('.ld-experimental-scene-core').checked : false,
      experimentalJevPlanner: $('.ld-experimental-jev-planner') ? $('.ld-experimental-jev-planner').checked : true,
      preferKnownCastMoments: $('.ld-prefer-known-cast-moments') ? $('.ld-prefer-known-cast-moments').checked : true,
      autoScan: storyAutoScan,
      autoImageEvery: Number($('.ld-auto-interval').value) || 5,
      parserEngine: $('.ld-parser-engine').value,
      parserConnection: $('.ld-parser-conn').value,
      parserModel: $('.ld-parser-model').value,
      parserTemperature: $('.ld-parser-temperature') ? Number($('.ld-parser-temperature').value) : 0.2,
      parserRequestOverrides: $('.ld-parser-overrides') ? $('.ld-parser-overrides').value : '',
      parserMaxTokens: $('.ld-parser-maxtokens') ? Number($('.ld-parser-maxtokens').value) || 12000 : 12000,
      parserInstruction: $('.ld-parser-instr').value,
      protocol: $('.ld-protocol').value,
      maxImages: $('.ld-maximg').value,
      minImages: $('.ld-minimg').value,
      maxSubjects: $('.ld-maxsubjects') ? $('.ld-maxsubjects').value : 2,
      autoCharTags: $('.ld-chartags').checked,
      directMode: storyMode === 'direct',
      chatLeads: $('.ld-chat-leads') ? $('.ld-chat-leads').checked : true,
      portraitStyle: $('.ld-portrait-style') ? $('.ld-portrait-style').value : '',
      portraitAuto: $('.ld-portrait-auto') ? $('.ld-portrait-auto').checked : true,
      stripImageDirectives: $('.ld-strip-directives').checked,
      sizeChatImages: $('.ld-size-images') ? $('.ld-size-images').checked : false,
      chatImageWidth: $('.ld-image-width') ? Number($('.ld-image-width').value) || 500 : 500,
      optimizedPreviews: $('.ld-optimized-previews') ? $('.ld-optimized-previews').checked : true,
      deleteImagesWithChats: $('.ld-delete-chat-images') ? $('.ld-delete-chat-images').checked : true,
      parserContextMessages: $('.ld-parser-context').value,
      useLoomLedger: $('.ld-use-loom-ledger').checked,
      storyQualityTags: $('.ld-story-quality') ? $('.ld-story-quality').value : '',
      storyPromptPrefix: $('.ld-story-prefix') ? $('.ld-story-prefix').value : '',
      storyPromptEnd: $('.ld-story-end') ? $('.ld-story-end').value : '',
      storyNegativePrompt: $('.ld-story-negative') ? $('.ld-story-negative').value : '',
      storyBannedTags: $('.ld-story-banned') ? $('.ld-story-banned').value : '',
      storySceneAnchor: $('.ld-story-scene-anchor') ? $('.ld-story-scene-anchor').value : '',
      storyUseBreakSeparators: $('.ld-story-break') ? $('.ld-story-break').checked : false,
    })
    settings = res.settings
    if (Array.isArray(res.presets)) presets = res.presets
    updateScanLabel()
    if (statusMsg) setStatus('.ld-settings-status', statusMsg, 'good')
    return res
  }

  function parserDefaultFor(engine) {
    return engine === 'anima'
      ? (defaults.animaParserInstruction || '')
      : (defaults.legacyParserInstruction || defaults.parserInstruction || '')
  }

  function updateParserEngineUI() {
    const mode = selectedStoryMode()
    const direct = mode === 'direct'
    const engine = $('.ld-parser-engine') ? $('.ld-parser-engine').value : (settings.parserEngine || 'legacy')
    const note = $('.ld-parser-engine-note')
    const label = $('.ld-parser-instruction-label')
    const title = $('.ld-parser-debug-title')
    const engineField = $('.ld-parser-engine-field')
    const instruction = $('.ld-parser-instr')
    const resetInstruction = $('[data-act="reset-parser"]')
    if (engineField) engineField.style.display = direct ? 'none' : ''
    if (note) note.textContent = direct
      ? 'Direct mode uses Lumi Studio’s built-in parser instruction, so the engine and instruction boxes are not used.'
      : engine === 'anima'
        ? 'Structured JSON uses the current message plus optional reference context and Loom continuity, then Lumi Studio compiles the final prompt.'
        : 'Legacy fallback: instruction-only parsing. The returned tag prompt goes to the selected renderer without identity JSON or the Anima compiler.'
    if (label) {
      label.textContent = engine === 'anima' ? 'Anima hybrid scene-extraction guidance' : 'Legacy parser instruction'
      label.style.display = direct ? 'none' : ''
    }
    if (instruction) instruction.style.display = direct ? 'none' : ''
    if (resetInstruction) resetInstruction.style.display = direct ? 'none' : ''
    if (title) title.textContent = direct
      ? 'Last picture'
      : engine === 'anima' ? 'Last Anima hybrid compile' : 'Last legacy parser result'
    const contextControls = $('.ld-anima-context-controls')
    if (contextControls) contextControls.style.display = (direct || engine === 'anima') ? '' : 'none'
  }

  function updateScanLabel() {
    const btn = $('[data-act="scan"]')
    const oldBtn = $('[data-act="scan-old"]')
    const mode = selectedStoryMode()
    const parserDriven = mode === 'parser' || mode === 'direct'
    const engine = $('.ld-parser-engine') ? $('.ld-parser-engine').value : 'legacy'
    if (btn) {
      btn.textContent = mode === 'off'
        ? 'Scan latest 📖 (Off)'
        : mode === 'direct'
          ? 'Scan latest 📖 (Direct)'
          : mode === 'parser'
            ? `Scan latest 📖 (${engine === 'anima' ? 'Anima hybrid' : 'Legacy'})`
            : `Scan latest 📖 (${mode})`
      btn.disabled = !parserDriven
      btn.title = parserDriven
        ? `Run ${mode === 'direct' ? 'Direct' : 'Parser'} manually on the latest assistant message`
        : 'Manual scanning is available with a Parser or Direct manual/automatic behavior'
    }
    if (oldBtn) {
      oldBtn.disabled = !parserDriven
      oldBtn.title = parserDriven
        ? `Choose any assistant message in the current chat and run ${mode === 'direct' ? 'Direct mode' : 'the selected Parser engine'} on it`
        : 'Old-message rescanning is available in Parser or Direct mode'
    }
    const bindingControls = $('.ld-parser-binding-controls')
    // Lives in Settings now; always visible so it is never mysteriously missing.
    if (bindingControls) bindingControls.style.display = ''
    updateParserEngineUI()
  }


  async function reloadParserSources(preferSelected = true) {
    const sel = $('.ld-parser-conn')
    const modelInput = $('.ld-parser-model')
    const previousId = preferSelected ? (sel ? sel.value : '') : ''
    const previousModelValue = modelInput ? modelInput.value : ''
    const previousOptionModel = sel && sel.selectedOptions && sel.selectedOptions[0] ? (sel.selectedOptions[0].dataset.model || '') : ''
    const cres = await call('list_connections', {}, 10000)
    if (bootDisposed) return []
    const connections = Array.isArray(cres.connections) ? cres.connections : []
    if (sel) {
      sel.innerHTML = '<option value="">— default connection —</option>' +
        connections.map((c) => {
          const o = document.createElement('option')
          o.value = c.id
          o.textContent = c.name + (c.model ? ' — ' + c.model : '')
          o.dataset.model = c.model || ''
          return o.outerHTML
        }).join('')
      if (previousId && connections.some((c) => String(c.id) === String(previousId))) sel.value = previousId
      else sel.value = settings.parserConnection || ''
    }
    const currentModel = sel && sel.selectedOptions && sel.selectedOptions[0] ? (sel.selectedOptions[0].dataset.model || '') : ''
    // The override field is never filled in automatically. Writing the connection's
    // own model in here used to turn a connection choice into a sticky override that
    // outlived the connection it came from — switching connections then changed
    // nothing. The connection's model is shown as a placeholder instead.
    if (modelInput) {
      modelInput.placeholder = currentModel
        ? 'leave empty to use ' + currentModel
        : 'leave empty to use the connection\'s own model'
      clearAutoFilledModelOverride(connections)
    }
    return connections
  }

  // One-time repair for setups polluted by the old auto-fill: an override that is
  // exactly some connection's own model was written by the picker, not typed. It is
  // either a no-op or actively wrong, so drop it and say so.
  function clearAutoFilledModelOverride(connections) {
    const stored = String(settings.parserModel || '').trim()
    if (!stored) return false
    if (!Array.isArray(connections) || !connections.some((c) => String(c.model || '').trim() === stored)) return false
    settings.parserModel = ''
    const input = $('.ld-parser-model')
    if (input) input.value = ''
    console.log('[Lumi Studio] cleared the model override "' + stored + '" — it was written by the connection picker, not typed. Requests now follow the selected connection.')
    try { call('save_settings', { parserModel: '' }, 10000) } catch (e) {}
    return true
  }

  // All settings text fields auto-save as you type (debounced).
  let settingsSaveTimer = null
  function scheduleSettingsSave() {
    clearTimeout(settingsSaveTimer)
    settingsSaveTimer = setTimeout(() => {
      pushSettings('Settings saved.').catch((e) => setStatus('.ld-settings-status', e.message, 'err'))
    }, 900)
  }
  for (const sel of ['.ld-parser-instr', '.ld-protocol', '.ld-parser-model', '.ld-parser-temperature', '.ld-parser-overrides', '.ld-parser-maxtokens', '.ld-story-quality', '.ld-story-prefix', '.ld-story-end', '.ld-portrait-style', '.ld-story-negative', '.ld-story-banned', '.ld-story-scene-anchor', '.ld-host', '.ld-port', '.ld-bridge-host', '.ld-bridge-port', '.ld-cloud-host', '.ld-cloud-port', '.ld-cloud-model']) {
    const el = $(sel)
    if (el) el.addEventListener('input', () => {
      clearTimeout(settingsSaveTimer)
      settingsSaveTimer = setTimeout(() => {
        pushSettings('Settings saved.').catch((e) => setStatus('.ld-settings-status', e.message, 'err'))
      }, 900)
    })
  }

  // Story controls save themselves immediately — no Save press needed.
  for (const sel of ['.ld-mode', '.ld-auto-interval', '.ld-maximg', '.ld-minimg', '.ld-maxsubjects', '.ld-chartags', '.ld-strip-directives', '.ld-parser-engine', '.ld-parser-conn', '.ld-parser-context', '.ld-use-loom-ledger', '.ld-chat-leads', '.ld-portrait-auto', '.ld-story-break', '.ld-simple-pipeline', '.ld-experimental-scene-core', '.ld-experimental-jev-planner', '.ld-prefer-known-cast-moments']) {
    const el = $(sel)
    if (el) el.addEventListener('change', () => {
      if (sel === '.ld-mode') {
        syncLegacyAutoScanField()
        updateScanLabel()
        renderLiveScanStatus()
      }
      if (sel === '.ld-parser-conn') {
        const conn = $('.ld-parser-conn')
        const modelInput = $('.ld-parser-model')
        const selectedModel = conn && conn.selectedOptions && conn.selectedOptions[0] ? (conn.selectedOptions[0].dataset.model || '') : ''
        // Choosing a connection must not write an override. It used to, which meant
        // the first connection you picked kept running after you switched away from it.
        if (modelInput) {
          modelInput.placeholder = selectedModel
            ? 'leave empty to use ' + selectedModel
            : 'leave empty to use the connection\'s own model'
        }
        refreshModelOverrideNote()
      }
      if (sel === '.ld-parser-engine') {
        const previousEngine = settings.parserEngine || 'legacy'
        const currentText = $('.ld-parser-instr').value.trim()
        const previousDefault = parserDefaultFor(previousEngine).trim()
        const nextEngine = $('.ld-parser-engine').value
        if (!currentText || currentText === previousDefault) $('.ld-parser-instr').value = parserDefaultFor(nextEngine)
        updateParserEngineUI()
        updateScanLabel()
      }
      pushSettings('Story settings saved.').catch((e) => setStatus('.ld-settings-status', e.message, 'err'))
    })
  }

  $('[data-act="test-bridge"]').addEventListener('click', async () => {
    setStatus('.ld-bridge-status', 'Connecting to Lumi Studio Bridge…')
    try {
      await pushSettings()
      const result = await call('test_bridge', {}, 12000)
      await loadCatalog(true)
      const count = result.health && result.health.counts
      setStatus('.ld-bridge-status', `Bridge ${result.health.version || ''} connected${count ? ` · ${count.models || 0} raw model files · ${count.loras || 0} LoRAs` : ''}.`, 'good')
    } catch (error) {
      setStatus('.ld-bridge-status', error.message, 'err')
    }
  })

  $('[data-act="test-cloud"]').addEventListener('click', async () => {
    setStatus('.ld-cloud-status', 'Checking the cloud relay…')
    try {
      await pushSettings()
      const { cloud } = await call('cloud_status', {}, 15000)
      if (!cloud.reachable) {
        setStatus('.ld-cloud-status',
          `No relay on ${$('.ld-cloud-host').value}:${$('.ld-cloud-port').value}. ` +
          'Start it with: node lumidraw-cloud-relay.mjs', 'err')
        return
      }
      if (!cloud.cli) {
        setStatus('.ld-cloud-status',
          'Relay is up, but media-generation-kit-cli was not found on its PATH. ' +
          'Build it, or set LUMIDRAW_CLOUD_CLI to its path.', 'err')
        return
      }
      if (!cloud.authenticated) {
        setStatus('.ld-cloud-status',
          'Relay and CLI are up, but the API key was not accepted. ' +
          'Check DRAWTHINGS_API_KEY, or run `media-generation-kit-cli auth login`.', 'err')
        return
      }
      setStatus('.ld-cloud-status', 'Relay connected and authenticated. Cloud generation is ready.', 'good')
    } catch (error) {
      setStatus('.ld-cloud-status', error.message, 'err')
    }
  })

  $('[data-act="save-settings"]').addEventListener('click', async () => {
    try {
      await pushSettings(`Saved — pointing at ${$('.ld-host').value}:${$('.ld-port').value}.`)
    } catch (e) {
      setStatus('.ld-settings-status', e.message, 'err')
    }
  })

  $('[data-act="test"]').addEventListener('click', async () => {
    setStatus('.ld-settings-status', 'Testing…')
    try {
      const res = await call('test_connection')
      setStatus('.ld-settings-status', `Connected. Current model: ${res.model}`, 'good')
    } catch (e) {
      setStatus('.ld-settings-status', e.message, 'err')
    }
  })

  // Native message-tag interception. Lumiverse requires the exact
  // registerTagInterceptor(options, handler) signature.
  let inlineInterceptorReady = false
  let parserInterceptorReady = false
  ;(() => {
    const m = ctx.messages

    if (!m || typeof m.registerTagInterceptor !== 'function') {
      console.log('[Lumi Studio] messages.registerTagInterceptor unavailable')
      ctx.sendToBackend({
        type: 'frontend_status', requestId: makeId(),
        version: EXTENSION_VERSION, historyRefresh: !!refreshHistoryButton,
        inlineInterceptor: false, parserInterceptor: false,
        generationEndedListener: false, renderedEventListener: false,
        note: 'messages.registerTagInterceptor unavailable',
      })
      return
    }

    const onInlineTag = (payload) => {
      try {
        // Inline pregeneration is useful during streaming, once the complete
        // closing tag has been recognized by Lumiverse.
        let body = String(payload && payload.content || '').trim()
        const attrs = payload && payload.attrs || {}
        let aspect = String(attrs.aspect || '')
        if (!body && payload && payload.fullMatch) {
          const mm = /<dt-image([^>]*)>([\s\S]*?)<\/dt-image>/.exec(payload.fullMatch)
          if (mm) {
            body = String(mm[2] || '').trim()
            aspect = aspect || ((/aspect\s*=\s*"([^"]+)"/.exec(mm[1] || '') || [])[1] || '')
          }
        }
        if (!body) return
        ctx.sendToBackend({ type: 'pregenerate', requestId: makeId(), body, aspect })
      } catch (e) {
        console.log('[Lumi Studio] dt-image interceptor error:', e.message)
      }
    }

    let lastParserKey = ''
    const parserInterceptorRegisteredAt = Date.now()
    const parserTagBootGraceMs = 15000
    const onParserTrigger = (payload) => {
      try {
        // The tag interceptor may fire during streaming and again after the
        // message commits. Parser must run only at the committed boundary.
        if (payload && payload.isStreaming === true) return
        // Registering the interceptor can replay every committed tag already in
        // the rendered chat. Those are backlog, not new generations. The real
        // GENERATION_ENDED listener remains active during this short window, so
        // a genuinely new reply is still illustrated.
        if (Date.now() - parserInterceptorRegisteredAt < parserTagBootGraceMs) {
          console.log('[Lumi Studio] ignored parser tag replayed during startup')
          return
        }
        const messageId = String(payload && payload.messageId || '')
        const chatId = String(payload && payload.chatId || '')
        const key = `${chatId}:${messageId}:${String(payload && payload.fullMatch || '')}`
        if (key && key === lastParserKey) return
        lastParserKey = key
        console.log('[Lumi Studio] committed parser trigger received')
        ctx.sendToBackend({
          type: 'parser_trigger', requestId: makeId(),
          messageId, chatId,
        })
      } catch (e) {
        console.log('[Lumi Studio] parser trigger error:', e.message)
      }
    }

    try {
      m.registerTagInterceptor(
        { tagName: 'dt-image', removeFromMessage: false },
        onInlineTag,
      )
      inlineInterceptorReady = true
    } catch (e) {
      console.log('[Lumi Studio] dt-image interceptor registration failed:', e.message)
    }

    try {
      m.registerTagInterceptor(
        { tagName: 'lumidraw-parse', attrs: { request: 'generate' }, removeFromMessage: true },
        onParserTrigger,
      )
      parserInterceptorReady = true
    } catch (e) {
      console.log('[Lumi Studio] parser interceptor registration failed:', e.message)
    }

    ctx.sendToBackend({
      type: 'frontend_status', requestId: makeId(),
      version: EXTENSION_VERSION, historyRefresh: !!refreshHistoryButton,
      inlineInterceptor: inlineInterceptorReady, parserInterceptor: parserInterceptorReady,
      generationEndedListener: false, renderedEventListener: false,
      note: parserInterceptorReady ? 'Native parser trigger listener ready' : 'Parser trigger listener unavailable',
    })
  })()

  // Saved-message lifecycle events are more reliable than asking the story
  // model to emit a private XML tag. They also preserve the browser's operator
  // user scope when forwarded to the backend. The backend deduplicates these
  // against its own events and the tag interceptor.
  ;(() => {
    let generationEndedReady = false
    let renderedReady = false
    if (ctx.events && typeof ctx.events.on === 'function') {
      try {
        const off = ctx.events.on('GENERATION_ENDED', (payload) => {
          try {
            if (!payload || payload.error) return
            const context = readImageEventContext(payload)
            const chatId = context.chatId || activeChatIdFromCtx()
            if (!context.messageId || !chatId) return
            lastSeenChatId = String(chatId)
            const eventMessage = payload.message && typeof payload.message === 'object' ? payload.message : {}
            ctx.sendToBackend({
              type: 'generation_ended', requestId: makeId(),
              messageId: context.messageId,
              chatId: String(chatId),
              generationType: String(payload.generationType || ''),
              content: String(payload.content || eventMessage.content || eventMessage.text || ''),
            })
          } catch (error) {
            console.log('[Lumi Studio] GENERATION_ENDED forwarding failed:', error.message)
          }
        })
        if (typeof off === 'function') imageLifecycleUnsubs.push(off)
        generationEndedReady = true
      } catch (error) {
        console.log('[Lumi Studio] GENERATION_ENDED listener unavailable:', error.message)
      }
      try {
        const off = ctx.events.on('CHARACTER_MESSAGE_RENDERED', (payload) => {
          try {
            const context = readImageEventContext(payload)
            if (!context.messageId || context.isUser === true) return
            const chatId = context.chatId || activeChatIdFromCtx()
            if (chatId) lastSeenChatId = String(chatId)

            // This is the important 1.3.4 fix: messageId alone is enough to
            // satisfy a pending image render intent. SimTracker does the same.
            if (chatId && imagePlacementChatId && imagePlacementChatId !== String(chatId)) {
              refreshImagePlacements(String(chatId)).then(() => scheduleImageAttach(context.messageId)).catch(() => {})
            } else {
              scheduleImageAttach(context.messageId)
            }

            if (chatId) {
              ctx.sendToBackend({
                type: 'character_message_rendered', requestId: makeId(),
                messageId: context.messageId,
                chatId: String(chatId),
              })
            }
          } catch (error) {
            console.log('[Lumi Studio] CHARACTER_MESSAGE_RENDERED forwarding failed:', error.message)
          }
        })
        if (typeof off === 'function') imageLifecycleUnsubs.push(off)
        renderedReady = true
      } catch (error) {
        console.log('[Lumi Studio] CHARACTER_MESSAGE_RENDERED listener unavailable:', error.message)
      }
    }
    if (ctx.events && typeof ctx.events.on === 'function') {
      try {
        const off = ctx.events.on('CHAT_SWITCHED', (payload) => {
          imagePlacementRefreshSeq++
          const context = readImageEventContext(payload)
          const eventChatId = String(context.chatId || (payload && (payload.chatId || payload.id || (payload.chat && payload.chat.id))) || '')
          lastSeenChatId = eventChatId
          resetRendererPreviewForChat()
          resetWardrobeView()
          renderStoryContinuity(eventChatId)
          for (const placementId of [...imagePlacementMounts.keys()]) clearImagePlacementMount(placementId)
          for (const timer of imageAttachRetryTimers.values()) clearTimeout(timer)
          imageAttachRetryTimers.clear()
          pendingImageMessageIds.clear()
          imagePlacements = []
          imagePlacementChatId = ''

          // Cast + wardrobe are chat state just as much as image placements are.
          // 1.3.6 only refreshed the images here, so the panel could display and edit
          // the previous story until some unrelated event happened to refresh it.
          const rows = $('.ld-wardrobe-rows')
          if (rows) rows.innerHTML = '<div class="ld-help" style="margin:0">Loading this chat…</div>'
          const summary = $('.ld-cast-summary')
          if (summary) summary.textContent = 'Loading this chat…'
          const members = $('.ld-cast-members')
          if (members) { members.replaceChildren(); members.dataset.chatId = '' }
          wardrobeLibrary = []
          renderWardrobeAdd([])
          setStatus('.ld-wardrobe-status', '', '')
          setStatus('.ld-cast-status', '', '')

          const rehydrate = (chatId) => {
            const id = String(chatId || '')
            if (!id) return
            lastSeenChatId = id
            syncChatPreset(id)
            renderStoryContinuity(id)
            refreshImagePlacements(id).catch((error) => console.log('[Lumi Studio] image refresh after chat switch failed:', error.message))
            loadCasts({ chatId: id }).catch(() => {})
            loadWardrobe(true, false, id).catch(() => {})
          }
          if (eventChatId) rehydrate(eventChatId)
          else {
            // Some host builds emit CHAT_SWITCHED before the payload contains an id.
            // Give getActiveChat one task turn to settle instead of reusing the old id.
            setTimeout(() => rehydrate(activeChatIdFromCtx()), 0)
          }
        })
        if (typeof off === 'function') imageLifecycleUnsubs.push(off)
      } catch (error) {
        console.log('[Lumi Studio] CHAT_SWITCHED image listener unavailable:', error.message)
      }
      try {
        const off = ctx.events.on('MESSAGE_SWIPED', (payload) => {
          const context = readImageEventContext(payload)
          if (!context.messageId) return
          refreshImageVisibilityForEvent(payload, 'swiped')
        })
        if (typeof off === 'function') imageLifecycleUnsubs.push(off)
      } catch (error) {
        console.log('[Lumi Studio] MESSAGE_SWIPED image listener unavailable:', error.message)
      }
      try {
        const off = ctx.events.on('MESSAGE_EDITED', (payload) => {
          const context = readImageEventContext(payload)
          if (!context.messageId) return
          refreshImageVisibilityForEvent(payload, 'edited')
        })
        if (typeof off === 'function') imageLifecycleUnsubs.push(off)
      } catch (error) {
        console.log('[Lumi Studio] MESSAGE_EDITED image listener unavailable:', error.message)
      }
      try {
        const off = ctx.events.on('MESSAGE_DELETED', (payload) => {
          const context = readImageEventContext(payload)
          if (!context.messageId) return
          refreshImageVisibilityForEvent(payload, 'deleted')
        })
        if (typeof off === 'function') imageLifecycleUnsubs.push(off)
      } catch (error) {
        console.log('[Lumi Studio] MESSAGE_DELETED image listener unavailable:', error.message)
      }
    }

    ctx.sendToBackend({
      type: 'frontend_status', requestId: makeId(),
      version: EXTENSION_VERSION, historyRefresh: !!refreshHistoryButton,
      inlineInterceptor: inlineInterceptorReady, parserInterceptor: parserInterceptorReady,
      generationEndedListener: generationEndedReady,
      renderedEventListener: renderedReady,
      note: `Auto event fan-in: generation-ended=${generationEndedReady ? 'ready' : 'missing'}, rendered=${renderedReady ? 'ready' : 'missing'}`,
    })
  })()

  // ------------------------------------------------------------------ boot
  let initialized = false
  let bootDisposed = false
  let initInFlight = null
  let catalogInFlight = null
  let catalogReady = false
  function loadBootCatalog() {
    if (bootDisposed || catalogReady) return Promise.resolve()
    if (catalogInFlight) return catalogInFlight
    catalogInFlight = (usesSwarm(draftConfig) ? loadSwarmCatalog() : loadCatalog()).then(() => {
      if (bootDisposed) return
      catalogReady = true
      setStatus('.ld-boot-status', '')
    }).catch((error) => {
      if (!bootDisposed) setStatus('.ld-boot-status', 'Saved data is loaded. The model catalog is unavailable; it will retry when you return to Lumi Studio. ' + error.message, 'err')
    }).finally(() => { catalogInFlight = null })
    return catalogInFlight
  }
  function tryInit() {
    if (initialized || bootDisposed) return Promise.resolve(initialized)
    if (!initInFlight) initInFlight = hydrateInit().finally(() => { initInFlight = null })
    return initInFlight
  }
  async function hydrateInit() {
    try {
      const res = await call('init', {}, 8000)
      if (bootDisposed) return false
      if (!res.settings || !Array.isArray(res.characters) || !Array.isArray(res.presets) || !Array.isArray(res.history)) {
        throw new Error('Saved library response was incomplete; existing data was not replaced.')
      }
      settings = res.settings; presets = res.presets; personas = res.personas || []; characters = res.characters || []; places = res.places || []; history = res.history; storyDebug = res.storyDebug || null; autoStatus = res.lastAutoStatus || null
      // Saved libraries must not depend on Draw Things, model enumeration,
      // authentication of parser providers, or catalog availability.
      renderCharacterList(); renderPersonaList(); renderPlaces(); renderPresetSelect(); renderPresetList(); renderHistory()
      setStatus('.ld-boot-status', 'Saved data loaded. Connecting services…')
      if (res.storyContinuity) receiveStoryContinuity(res.chatId || activeChatIdFromCtx(), res.storyContinuity)
      defaults = res.defaults || defaults
      $('.ld-host').value = settings.host
      $('.ld-port').value = settings.port
      $('.ld-swarm-url').value = settings.swarmUrl || 'http://localhost:7801'
      refreshNanoStatus()
      refreshNovelaiStatus()
      call('gelbooru_status', {}).then((st) => setStatus('.ld-gel-status', st.hasKey ? 'Key saved.' : 'No key saved (Danbooru is still used).')).catch(() => {})
      refreshDtCloudStatus('.ld-dtcloud-status').catch(() => {})
      showPromptOnly(settings.promptOnly === true)
      $('.ld-bridge-host').value = settings.bridgeHost || '127.0.0.1'
      $('.ld-bridge-port').value = settings.bridgePort || 7863
      $('.ld-cloud-enabled').checked = !!settings.cloudEnabled
      $('.ld-cloud-host').value = settings.cloudHost || '127.0.0.1'
      $('.ld-cloud-port').value = settings.cloudPort || 7864
      $('.ld-cloud-model').value = settings.cloudModel || ''
      $('.ld-cloud-fallback').checked = settings.cloudFallback !== false
      $('.ld-mode').value = storyBehaviorFromSettings(settings.mode || 'off', settings.autoScan)
      $('.ld-autoscan').checked = settings.autoScan !== false
      { const every = Math.min(20, Math.max(1, Math.round(Number(settings.autoImageEvery) || 5)))
        const box = $('.ld-auto-interval')
        if (![...box.options].some(option => option.value === String(every))) box.add(new Option('Every ' + every + ' story replies', String(every)))
        box.value = String(every) }
      $('.ld-maximg').value = settings.maxImages || 2
      $('.ld-minimg').value = settings.minImages || 0
      if ($('.ld-maxsubjects')) $('.ld-maxsubjects').value = String(settings.maxSubjects || 2)
      $('.ld-chartags').checked = settings.autoCharTags !== false
      // Direct mode is represented by the main mode selector. The backend
      // still mirrors directMode for compatibility with older saved settings.
      if ($('.ld-chat-leads')) $('.ld-chat-leads').checked = settings.chatLeads !== false
      if ($('.ld-portrait-style')) $('.ld-portrait-style').value = settings.portraitStyle || ''
      if ($('.ld-portrait-auto')) $('.ld-portrait-auto').checked = settings.portraitAuto !== false
      $('.ld-strip-directives').checked = settings.stripImageDirectives !== false
      if ($('.ld-size-images')) {
        const width = Number(settings.chatImageWidth) || 500
        $('.ld-size-images').checked = !!settings.sizeChatImages
        if ($('.ld-image-width')) $('.ld-image-width').value = width
        if ($('.ld-image-width-num')) $('.ld-image-width-num').value = width
        applyImageSize()
      }
      if ($('.ld-optimized-previews')) $('.ld-optimized-previews').checked = settings.optimizedPreviews !== false
      if ($('.ld-delete-chat-images')) $('.ld-delete-chat-images').checked = settings.deleteImagesWithChats !== false
      $('.ld-parser-engine').value = settings.parserEngine || 'legacy'
      $('.ld-parser-context').value = String(settings.parserContextMessages ?? 2)
      $('.ld-use-loom-ledger').checked = settings.useLoomLedger !== false
      try {
        await reloadParserSources(false)
      } catch (e) { console.log('[Lumi Studio] connections list failed:', e.message) }
      if (bootDisposed) return false
      $('.ld-parser-conn').value = settings.parserConnection || ''
      $('.ld-parser-model').value = settings.parserModel || ''
      if ($('.ld-simple-pipeline')) $('.ld-simple-pipeline').checked = settings.simplePipeline !== false
      if ($('.ld-experimental-scene-core')) $('.ld-experimental-scene-core').checked = !!settings.experimentalSceneCore
      if ($('.ld-experimental-jev-planner')) $('.ld-experimental-jev-planner').checked = settings.experimentalJevPlanner !== false
      if ($('.ld-prefer-known-cast-moments')) $('.ld-prefer-known-cast-moments').checked = settings.preferKnownCastMoments !== false
      if ($('.ld-parser-temperature')) $('.ld-parser-temperature').value = Number.isFinite(Number(settings.parserTemperature)) ? Number(settings.parserTemperature) : 0.2
      if ($('.ld-parser-overrides')) $('.ld-parser-overrides').value = settings.parserRequestOverrides || ''
      if ($('.ld-parser-maxtokens')) $('.ld-parser-maxtokens').value = settings.parserMaxTokens || 12000
      refreshModelOverrideNote()
      refreshRejectedKeys()
      $('.ld-parser-instr').value = settings.parserInstruction || parserDefaultFor(settings.parserEngine || 'legacy')
      $('.ld-protocol').value = settings.protocol || defaults.protocol || ''
      if ($('.ld-story-quality')) $('.ld-story-quality').value = settings.storyQualityTags || ''
      if ($('.ld-story-prefix')) $('.ld-story-prefix').value = settings.storyPromptPrefix || ''
      if ($('.ld-story-end')) $('.ld-story-end').value = settings.storyPromptEnd || ''
      if ($('.ld-story-negative')) $('.ld-story-negative').value = settings.storyNegativePrompt || ''
      if ($('.ld-story-banned')) $('.ld-story-banned').value = settings.storyBannedTags || ''
      if ($('.ld-story-scene-anchor')) $('.ld-story-scene-anchor').value = settings.storySceneAnchor || ''
      if ($('.ld-story-break')) $('.ld-story-break').checked = settings.storyUseBreakSeparators === true
      if (settings.activePreset) { activePreset = settings.activePreset }
      defaultPresetName = typeof settings.defaultPreset === 'string' ? settings.defaultPreset : (settings.activePreset || '')
      if (activePreset) {
        const p = presets.find((x) => x.name === activePreset)
        if (p) { syncedConfig = { ...p.config } }
        else activePreset = null
      }
      const savedDraft = loadDraftLocal()
      // A draft belonging to a preset you have since switched away from is not
      // restored over the top of the one you are actually using. Its negative
      // prompt would look like it came from the active preset, and diagnosing a
      // preset is impossible if it can be wearing another preset's settings.
      const draftBelongsElsewhere = savedDraft && savedDraft.presetName && activePreset &&
        savedDraft.presetName !== activePreset
      if (savedDraft && savedDraft.config && savedDraft.config.model && !draftBelongsElsewhere) {
        draftConfig = savedDraft.config
        renderDraftControls()
        $('.ld-negative').value = savedDraft.negativePrompt || ''
        renderChips()
        setStatus('.ld-draft-status', savedDraft.presetName
          ? `Restored your last workspace draft from “${savedDraft.presetName}”.`
          : 'Restored your last workspace draft.')
      } else if (activePreset) {
        const p = presets.find((x) => x.name === activePreset)
        if (p) {
          hydrateDraftFromSource({
            config: p.config || {},
            negativePrompt: $('.ld-negative') ? $('.ld-negative').value : '',
            label: `generation preset “${p.name}”`,
          }, { force: true })
        }
      }
      renderCharacterList(); renderPersonaList(); renderPlaces(); renderPresetSelect(); renderPresetList(); renderHistory(); renderChips(); renderStoryDebug(); renderStoryStatus()
      const bootChatId = activeChatIdFromCtx()
      if (bootChatId) syncChatPreset(bootChatId)
      if (bootChatId) {
        lastSeenChatId = String(bootChatId)
        refreshImagePlacements(bootChatId).catch((error) => console.log('[Lumi Studio] native image placement refresh failed:', error.message))
      }
      loadCasts(bootChatId ? { chatId: String(bootChatId) } : {}).catch(() => {})
      loadWardrobe(true, false, bootChatId ? String(bootChatId) : '').catch(() => {})
      updateScanLabel()
      initialized = true
      void loadBootCatalog()
      // The header shows the version the BACKEND reports, which comes from the
      // installed spindle.json manifest. It used to be a literal in the markup, so
      // it read v0.42.3 through six releases while the manifest said otherwise —
      // there is no version to display that the installed extension does not own.
      const installed = String(res.version || '').trim()
      const versionEl = $('.ld-version')
      if (versionEl) versionEl.textContent = installed ? `v${installed}` : ''
      const launcher = $('.ld-launcher')
      if (launcher && installed) {
        launcher.title = `Lumi Studio v${installed}`
        launcher.setAttribute('aria-label', `Lumi Studio v${installed}`)
      }
      // A half-installed extension is a real failure mode — copying backend.js and
      // forgetting frontend.js leaves two versions running against each other, and
      // every symptom of that looks like a bug in the feature instead.
      if (installed && installed !== EXTENSION_VERSION) {
        console.warn(`[Lumi Studio] version mismatch — frontend.js is v${EXTENSION_VERSION}, ` +
          `the installed manifest says v${installed}. One of the files did not get copied.`)
        if (versionEl) {
          versionEl.textContent = `v${installed} · UI v${EXTENSION_VERSION}`
          versionEl.style.color = 'var(--ld-warn, #e0a458)'
          versionEl.title = 'The frontend and the manifest disagree — one file was not copied.'
        }
      }
      console.log(`[Lumi Studio] backend connected — UI v${EXTENSION_VERSION}, installed v${installed || 'unknown'}`)
      return true
    } catch (e) {
      console.log('[Lumi Studio] backend not ready yet:', e.message)
      if (!bootDisposed) setStatus('.ld-boot-status', 'Lumi Studio could not finish loading. This does not mean your saved data was deleted. Retrying automatically. ' + e.message, 'err')
      return false
    }
  }
  ;(async () => {
    // The backend restarts alongside updates. Retry transient startup failures
    // without clearing libraries; the status banner distinguishes loading from
    // an actually empty saved library.
    for (let i = 0; i < 6 && !initialized && !bootDisposed; i++) {
      if (await tryInit()) return
      await new Promise((r) => setTimeout(r, 4000))
    }
  })()

  const onBootWake = () => {
    if (bootDisposed || document.visibilityState === 'hidden') return
    if (!initialized) void tryInit()
    else if (!catalogReady) void loadBootCatalog()
  }
  document.addEventListener('visibilitychange', onBootWake)
  for (const event of ['focus', 'pageshow', 'online']) window.addEventListener(event, onBootWake)

  const cleanup = () => {
    bootDisposed = true
    document.removeEventListener('visibilitychange', onBootWake)
    for (const event of ['focus', 'pageshow', 'online']) window.removeEventListener(event, onBootWake)
    if (troubleshootingDialog) { troubleshootingDialog.remove(); troubleshootingDialog = null }
    imageRestoreDisposed = true
    imagePlacementRefreshSeq++
    if (imageRestoreTimer !== null) clearTimeout(imageRestoreTimer)
    if (imageRestoreObserver) imageRestoreObserver.disconnect()
    document.removeEventListener('visibilitychange', onImageRestoreWake)
    for (const event of ['focus', 'pageshow', 'online']) window.removeEventListener(event, onImageRestoreWake)
    if (wardrobeRefreshTimer) clearTimeout(wardrobeRefreshTimer)
    stopScanElapsedTimer()
    previewDisposed = true
    pendingRendererStatus = null
    document.removeEventListener('visibilitychange', onPreviewVisibilityChange)
    window.removeEventListener('resize', onPreviewViewportChange)
    clearPreviewNoticeTimer()
    if (liveRendererPreview) liveRendererPreview.preview = ''
    liveRendererPreview = null
    wardrobeViewEpoch++
    wardrobeReviewSequence++
    historyThumbs.clear()
    if (historyPanelObserver) historyPanelObserver.disconnect()
    document.removeEventListener('visibilitychange', flushHistoryViews)
    window.removeEventListener('resize', flushHistoryViews)
    imageOutfitEpoch++
    if (typeof rescanInputActionUnsub === 'function') rescanInputActionUnsub()
    if (rescanInputAction && typeof rescanInputAction.destroy === 'function') rescanInputAction.destroy()
    window.removeEventListener('keydown', onStoryPickerKeyDown)
    window.removeEventListener('resize', placeDrawNow)
    document.removeEventListener('pointerdown', onPicturesOutsidePointer, true)
    if (drawNowNoteTimer) clearTimeout(drawNowNoteTimer)
    window.removeEventListener('resize', syncTextEditorViewport)
    if (textEditorViewport) {
      textEditorViewport.removeEventListener('resize', syncTextEditorViewport)
      textEditorViewport.removeEventListener('scroll', syncTextEditorViewport)
    }
    document.removeEventListener('click', onDocumentImageClick, true)
    for (const unsubscribe of imageLifecycleUnsubs.splice(0)) { try { if (typeof unsubscribe === 'function') unsubscribe() } catch { /* ignore */ } }
    for (const timer of imageAttachRetryTimers.values()) clearTimeout(timer)
    imageAttachRetryTimers.clear()
    pendingImageMessageIds.clear()
    for (const placementId of [...imagePlacementMounts.keys()]) clearImagePlacementMount(placementId)
    try { removeImageMountStyle() } catch { /* ignore */ }
    closeLightbox()
    document.body.classList.remove('ld-fullscreen-lock')
    if (window[INSTANCE_KEY] === liveInstance) delete window[INSTANCE_KEY]
    unsub()
    removeStyle()
    dom.cleanup()
  }
  liveInstance.cleanup = cleanup
  return cleanup
}
