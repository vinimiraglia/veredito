/**
 * Veredito — Controlador Principal (Magie Editorial Card System + Ark Core Engine)
 */

import {
  REGIONAL_POLES,
  GRANULAR_NEIGHBORHOODS,
  CATALOG_PROPERTIES,
  cleanCep,
  formatCep,
  resolveCepOffline,
  resolveItbiRate,
} from './engine/benchmarks.js';
import {
  DEFAULT_MACRO,
  LIFESTYLE_PREFS_META,
  evaluateProperty,
  simulateNegotiationOffer,
  compareEvaluations,
  buildVisitChecklist,
  formatBRL,
} from './engine/valuation.js';
import {
  matchCatalogOrHistory,
  resolveUrlOffline,
  detectPortal,
  encodeShareState,
  decodeShareState,
} from './engine/urlParser.js';
import { parseListingText } from './engine/textExtractor.js';
import { auditDocumentText, SAMPLE_DOCUMENTS } from './engine/docAudit.js';
import { buildStreetHeatmap, parseItbiCsvText } from './engine/itbiRegistry.js';
import { AGENT_ROSTER, evaluateAgentCouncil, getAgentByStoryId, compareWithAgentCouncil } from './engine/agents.js';
import {
  askSpecialistAgent,
  getSpecialistPrompts,
  askCouncilRoundtable,
  ROUNDTABLE_PROMPTS,
} from './engine/agentChat.js';
import {
  buildAgentExecutionTrace,
  findCouncilDivergence,
  parseAgentActionCommand,
} from './engine/agentOrchestrator.js';
import { renderDotMascot, stanceToWobnimoState } from './components/mascots.js';
import {
  renderFairPriceGauge,
  renderCashBreakdownBar,
  renderBuyVsRentChart,
  renderMarketBreakdownBar,
} from './components/charts.js';
import { renderNeighborhoodMiniMap } from './components/minimap.js';
import { renderStreetHeatmapWidget } from './components/heatmap.js';
import { resolvePropertyPhoto, HERO_MOSAIC_PHOTOS } from './components/propertyPhotos.js';

const STORAGE_KEYS = {
  history: 'veredito_history_v1',
  favorites: 'veredito_favorites_v1',
  edits: 'veredito_edits_v1',
  checklist: 'veredito_checklist_v1',
  notes: 'veredito_notes_v1',
  budget: 'veredito_budget_v1',
  lifestyle: 'veredito_lifestyle_v1',
  itbiCsv: 'veredito_itbi_csv_v1',
  snapshots: 'veredito_snapshots_v1',
};

const state = {
  view: 'home',
  goal: 'moradia',
  activeTab: 'resumo',
  homeRecFilter: 'todos',
  selectedPoleSlug: null,
  avgSalePm2: 10678,
  macro: DEFAULT_MACRO,
  currentProperty: null,
  currentEval: null,
  finOptions: {
    entradaPct: 20,
    fgts: 0,
    jurosAa: 10.5,
    anos: 30,
    sistema: 'sac',
    buyerAge: 35,
    fgtsBienal: null,
    aporteAnual: null,
    activeReformaIds: null,
  },
  lifestylePrefs: {},
  buyerBudget: {
    rendaFamiliarMes: 0,
    caixaDisponivel: 0,
    limiteRendaPct: 30,
  },
  minimapFilter: 'todos',
  minimapZoom: 1,
  minimapSelectedIdx: 0,
  selectedStreetIdx: 0,
  activeStoryId: null,
  sheetMode: 'analise',
  traceExpanded: false,
  homeBubbleTimer: null,
  itbiCsvRows: [],
  pasteVisualTags: new Set(),
  pastePhotos: [],
  offerDiscountPct: null,
  compareList: [],
  history: [],
  favorites: [],
  agentChats: {},
  roundtableByProp: {},
  sheetSpeakTimer: null,
  globe: null,
  toastTimer: null,
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

function propertyStorageKey(prop) {
  return prop?.qa?.id || prop?.url || `${prop?.slug}-${prop?.preco}-${prop?.m2Min}`;
}

function recordLocalPriceSnapshot(prop) {
  if (!prop || !prop.preco) return null;
  const key = propertyStorageKey(prop);
  const all = loadJSON(STORAGE_KEYS.snapshots, {});
  const list = Array.isArray(all[key]) ? all[key] : [];
  const now = Math.floor(Date.now() / 1000);
  const last = list[list.length - 1];
  if (!last || Math.abs(last.preco - prop.preco) >= 500 || (now - last.capturedAt) >= 6 * 3600) {
    list.push({ preco: Math.round(prop.preco), condMes: Math.round(prop.qa?.condMes || 0), capturedAt: now });
    all[key] = list.slice(-24);
    saveJSON(STORAGE_KEYS.snapshots, all);
  }
  const firstPrice = list[0]?.preco || prop.preco;
  const currentPrice = list[list.length - 1]?.preco || prop.preco;
  const daysTracked = list.length >= 2 ? Math.max(0, Math.round((list[list.length - 1].capturedAt - list[0].capturedAt) / 86400)) : 0;
  const priceDropPct = firstPrice > 0 ? Number((((currentPrice - firstPrice) / firstPrice) * 100).toFixed(1)) : 0;
  let dropCount = 0;
  for (let i = 1; i < list.length; i += 1) {
    if (list[i].preco < list[i - 1].preco - 500) dropCount += 1;
  }
  let motivationSignal = 'Primeira captura — preço monitorado a partir de hoje';
  if (dropCount >= 2 || priceDropPct <= -6) motivationSignal = 'Alta abertura para negociar (múltiplas quedas registradas)';
  else if (dropCount >= 1 || priceDropPct <= -2) motivationSignal = 'Vendedor já flexibilizou preço — margem adicional na mesa';
  else if (daysTracked >= 30) motivationSignal = `Imóvel monitorado há ${daysTracked} dias sem alteração`;
  return { snapshots: list, count: list.length, daysTracked, firstPrice, currentPrice, priceDropPct, dropCount, motivationSignal };
}

async function syncLiveMacro() {
  if (!/^https?:$/.test(window.location.protocol)) return;
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 4500);
    const resp = await fetch('/api/macro', { signal: controller.signal });
    clearTimeout(t);
    if (!resp.ok) return;
    const data = await resp.json();
    if (data.ok && data.selicAa) {
      state.macro = data;
      if (state.currentProperty && state.view === 'result') recomputeAndRenderResult();
    }
  } catch {
    // keep DEFAULT_MACRO offline
  }
}

function showToast(message) {
  const el = document.getElementById('app-toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}

function init() {
  state.history = loadJSON(STORAGE_KEYS.history, []);
  state.favorites = loadJSON(STORAGE_KEYS.favorites, []);
  const savedBudget = loadJSON(STORAGE_KEYS.budget, null);
  if (savedBudget) state.buyerBudget = { ...state.buyerBudget, ...savedBudget };
  const savedLifestyle = loadJSON(STORAGE_KEYS.lifestyle, null);
  if (savedLifestyle && typeof savedLifestyle === 'object') state.lifestylePrefs = savedLifestyle;
  state.itbiCsvRows = loadJSON(STORAGE_KEYS.itbiCsv, []);
  state.avgSalePm2 = Math.round(REGIONAL_POLES.reduce((s, p) => s + p.pm2, 0) / REGIONAL_POLES.length);
  updateHeroCounter(null);
  updateSpotlight(REGIONAL_POLES[1]);

  const breakdownEl = document.getElementById('home-market-breakdown');
  if (breakdownEl) breakdownEl.innerHTML = renderMarketBreakdownBar(REGIONAL_POLES);

  document.body.classList.toggle('is-home', state.view === 'home');

  bindGlobalEvents();
  syncSavedBadge();
  syncMemoryBadge();
  renderHomeDotsCrew();
  renderHomeHeroMosaic();
  renderFeaturedHomeCards();
  renderCatalogFilters();
  renderCatalogGrid();
  renderHistoryStrip();
  syncBackendHistory();
  syncLiveMacro();

  // Hydrate shared link either from /s/{token} server injection or #veredito= hash
  const sharedToken = window.__VEREDITO_SHARED_TOKEN__ || window.location.hash;
  if (sharedToken) {
    const decoded = decodeShareState(sharedToken);
    if (decoded) {
      state.goal = decoded.goal;
      syncGoalButtons();
      openProperty(decoded.property, { offerDisc: decoded.offerDisc, skipHistory: true, instant: true });
    }
  }
}

function updateHeroCounter(pole) {
  const lbl = document.getElementById('hero-counter-label');
  const val = document.getElementById('stat-avg-sale');
  const sub = document.getElementById('hero-counter-sub');
  if (!val) return;
  if (pole) {
    if (lbl) lbl.textContent = `${pole.name} · ${pole.cidade}/${pole.uf}`;
    val.innerHTML = `${formatBRL(pole.pm2)}<span class="stat-unit">/m²</span>`;
    if (sub) sub.textContent = `Aluguel ${formatBRL(pole.alug)}/m² · ITBI ${(pole.itbiRate * 100).toFixed(1).replace('.', ',')}% · Score urbano ${pole.score}/100`;
  } else {
    if (lbl) lbl.textContent = `Média nacional auditada · ${GRANULAR_NEIGHBORHOODS.length} bairros · ${REGIONAL_POLES.length} polos BR`;
    val.innerHTML = `${formatBRL(state.avgSalePm2)}<span class="stat-unit">/m²</span>`;
    if (sub) sub.textContent = 'Passe o cursor ou clique nos polos no mapa para filtrar os benchmarks';
  }
}

function updateSpotlight(pole) {
  if (!pole) return;
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setText('spotlight-kicker', state.selectedPoleSlug ? 'Polo filtrado no mapa' : 'Polo em destaque');
  setText('spotlight-city-name', `${pole.name}, ${pole.cidade}`);
  setText('spotlight-city-sub', `${pole.macro} · Zoneamento ${pole.luos} · ITBI ${(pole.itbiRate * 100).toFixed(1).replace('.', ',')}%`);
  setText('spotlight-pm2', `${formatBRL(pole.pm2)}/m²`);
  setText('spotlight-alug', `R$ ${pole.alug.toFixed(1).replace('.', ',')}/m²`);
  setText('spotlight-score', `${pole.score} / 100`);
  setText('spotlight-anchor', `${pole.st} (${pole.st_m}m)`);
  const clearBtn = document.getElementById('pole-clear-btn');
  if (clearBtn) clearBtn.hidden = !state.selectedPoleSlug;
}

async function syncBackendHistory() {
  if (!/^https?:$/.test(window.location.protocol)) return;
  try {
    const resp = await fetch('/api/history?limit=12');
    if (!resp.ok) return;
    const data = await resp.json();
    if (data.ok && Array.isArray(data.items) && data.items.length > 0) {
      const merged = [...state.history];
      for (const item of data.items) {
        if (item.property && !merged.some((h) => h.url === item.property.url)) merged.push(item.property);
      }
      state.history = merged.slice(0, 15);
      saveJSON(STORAGE_KEYS.history, state.history);
      renderHistoryStrip();
    }
  } catch {
    // offline fallback
  }
}

function syncHeaderTheme() {
  const hdr = document.getElementById('site-header');
  if (!hdr) return;
  hdr.classList.toggle('is-scrolled', state.view === 'result' || window.scrollY > 24);
}

function bindGlobalEvents() {
  window.addEventListener('scroll', syncHeaderTheme, { passive: true });

  document.getElementById('brand-home-btn')?.addEventListener('click', () => {
    switchView('home');
    history.replaceState(null, '', window.location.pathname);
  });

  document.querySelectorAll('.quick-chip[data-sample-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-sample-idx'));
      if (CATALOG_PROPERTIES[idx]) openProperty(CATALOG_PROPERTIES[idx]);
    });
  });

  document.querySelectorAll('[data-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextGoal = btn.getAttribute('data-goal');
      if (!nextGoal) return;
      state.goal = nextGoal;
      syncGoalButtons();
      if (state.view === 'home') {
        renderFeaturedHomeCards();
        renderCatalogGrid();
      } else if (state.currentProperty) {
        recomputeAndRenderResult();
      }
    });
  });

  document.getElementById('header-search-trigger')?.addEventListener('click', focusUrlSearch);

  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (e.key === '/' && !['input', 'textarea', 'select'].includes(tag)) {
      e.preventDefault();
      focusUrlSearch();
    } else if (e.key === 'Escape') {
      if (state.activeStoryId) {
        closeStorySheet();
        return;
      }
      const quickDrawer = document.getElementById('quick-url-drawer');
      if (quickDrawer && !quickDrawer.hidden) quickDrawer.hidden = true;
      const pasteModal = document.getElementById('paste-modal');
      if (pasteModal && !pasteModal.hidden) pasteModal.hidden = true;
    }
  });

  // iOS App Store "Hoje" Expandable Story Sheet close handlers
  document.getElementById('close-today-story')?.addEventListener('click', closeStorySheet);
  document.getElementById('today-story-modal')?.addEventListener('click', (e) => {
    if (e.target?.id === 'today-story-modal') closeStorySheet();
  });

  const homeInput = document.getElementById('home-url-input');
  const portalPill = document.getElementById('portal-detect-pill');
  const clearUrlBtn = document.getElementById('home-clear-url');
  homeInput?.addEventListener('input', () => {
    const val = homeInput.value.trim();
    if (clearUrlBtn) clearUrlBtn.hidden = !val;
    setHomeMascotsState(val ? 'listening' : 'idle');
    const cepDigits = cleanCep(val);
    if (cepDigits) {
      const hit = resolveCepOffline(cepDigits);
      const lbl = hit ? `CEP · ${hit.neighborhood.name}` : `CEP ${formatCep(cepDigits)}`;
      portalPill.textContent = lbl;
      portalPill.hidden = false;
      setHomeAgentBubbleReaction(`7 agentes prontos · auditoria para ${hit ? hit.neighborhood.name : formatCep(cepDigits)} armada`);
    } else if (val.length > 6) {
      const src = detectPortal(val).source;
      portalPill.textContent = src;
      portalPill.hidden = false;
      setHomeAgentBubbleReaction(`7 agentes prontos · auditoria ${src} armada`);
    } else {
      portalPill.hidden = true;
      setHomeAgentBubbleReaction(null);
    }
  });

  clearUrlBtn?.addEventListener('click', () => {
    if (homeInput) {
      homeInput.value = '';
      homeInput.focus();
    }
    if (portalPill) portalPill.hidden = true;
    clearUrlBtn.hidden = true;
    setHomeMascotsState('idle');
    setHomeAgentBubbleReaction(null);
  });

  document.getElementById('home-url-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = homeInput?.value.trim();
    if (!raw) {
      homeInput?.focus();
      showToast('Cole o link do anúncio ou digite um CEP para analisar.');
      return;
    }
    setHomeMascotsState('thinking');
    await analyzeIncomingUrl(raw);
    setHomeMascotsState('idle');
  });

  document.getElementById('home-mosaic-compare-btn')?.addEventListener('click', () => {
    const compareSeed = state.favorites.length >= 2
      ? state.favorites.slice(0, 3)
      : [CATALOG_PROPERTIES[6], CATALOG_PROPERTIES[3], CATALOG_PROPERTIES[0]].filter(Boolean);
    state.compareList = compareSeed;
    updateCompareBadge();
    openProperty(compareSeed[0], { instant: true, tab: 'comparar' });
    showToast(`Comparando ${compareSeed.length} imóveis com voto dos 7 especialistas.`);
  });

  document.getElementById('result-url-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = document.getElementById('result-url-input');
    const raw = inp?.value.trim();
    if (!raw) return;
    document.getElementById('quick-url-drawer').hidden = true;
    inp.value = '';
    await analyzeIncomingUrl(raw);
  });

  document.getElementById('close-quick-url')?.addEventListener('click', () => {
    document.getElementById('quick-url-drawer').hidden = true;
  });

  // Paste Text & Photo Visual Audit Modal triggers
  document.getElementById('home-open-paste-btn')?.addEventListener('click', () => openPasteModal(false));
  document.getElementById('btn-open-paste')?.addEventListener('click', () => openPasteModal(true));
  document.getElementById('close-paste-modal')?.addEventListener('click', closePasteModal);
  document.getElementById('paste-modal')?.addEventListener('click', (e) => {
    if (e.target?.id === 'paste-modal') closePasteModal();
  });

  document.getElementById('paste-fill-example-btn')?.addEventListener('click', () => {
    const ta = document.getElementById('paste-listing-textarea');
    if (!ta) return;
    ta.value = [
      'Apartamento à venda em Moema, São Paulo - SP · CEP 04077-020',
      'Alameda dos Nhambiquaras · 11º andar · Sol da manhã · Gás encanado',
      'Valor de venda: R$ 1.240.000',
      'Área útil: 82 m² · 2 quartos (1 suíte) · 2 vagas de garagem',
      'Condomínio: R$ 1.150/mês · IPTU: R$ 3.600/ano',
      'Imóvel em estado original, sem armários planejados na cozinha e varanda sem vidro.',
    ].join('\n');
    updatePasteLivePreview();
  });

  document.getElementById('paste-listing-textarea')?.addEventListener('input', updatePasteLivePreview);
  document.getElementById('paste-photo-input')?.addEventListener('change', handlePastePhotoUpload);
  document.querySelectorAll('#visual-audit-tags [data-vtag]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const tag = chip.getAttribute('data-vtag');
      if (!tag) return;
      if (state.pasteVisualTags.has(tag)) state.pasteVisualTags.delete(tag);
      else state.pasteVisualTags.add(tag);
      chip.classList.toggle('is-active', state.pasteVisualTags.has(tag));
      updatePasteLivePreview();
    });
  });
  document.getElementById('apply-paste-extract-btn')?.addEventListener('click', applyPasteExtraction);

  document.getElementById('pole-clear-btn')?.addEventListener('click', () => {
    state.selectedPoleSlug = null;
    state.globe?.setSelectedSlug(null);
    updateHeroCounter(null);
    updateSpotlight(REGIONAL_POLES[1]);
    renderCatalogFilters();
    renderCatalogGrid();
  });

  document.getElementById('clear-history-btn')?.addEventListener('click', () => {
    state.history = [];
    saveJSON(STORAGE_KEYS.history, []);
    renderHistoryStrip();
    showToast('Histórico local limpo.');
  });

  document.querySelectorAll('.tab-pill[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeStorySheet();
      state.activeTab = btn.getAttribute('data-tab');
      syncResultTabs();
      renderResultBody();
    });
  });

  document.getElementById('btn-toggle-edit')?.addEventListener('click', () => {
    const drawer = document.getElementById('inline-edit-drawer');
    drawer.hidden = !drawer.hidden;
    if (!drawer.hidden) populateInlineEditor();
  });
  document.getElementById('close-inline-edit')?.addEventListener('click', () => {
    document.getElementById('inline-edit-drawer').hidden = true;
  });

  ['edit-preco', 'edit-area', 'edit-cond', 'edit-iptu', 'edit-vagas', 'edit-est'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', handleInlineEditChange);
    document.getElementById(id)?.addEventListener('change', handleInlineEditChange);
  });
  document.getElementById('edit-cep')?.addEventListener('input', handleInlineCepChange);

  document.getElementById('btn-share-link')?.addEventListener('click', shareCurrentAnalysis);
  document.getElementById('btn-print-dossier')?.addEventListener('click', downloadExecutiveDossierPdf);

  // Saved Wishlist Drawer (Airbnb-style Salvos)
  document.getElementById('header-saved-btn')?.addEventListener('click', openSavedDrawer);
  document.getElementById('close-saved-drawer')?.addEventListener('click', closeSavedDrawer);
  document.getElementById('saved-drawer-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'saved-drawer-modal') closeSavedDrawer();
  });
  document.getElementById('btn-compare-saved')?.addEventListener('click', () => {
    if (!state.favorites.length) return;
    state.compareList = state.favorites.slice(0, 3);
    updateCompareBadge();
    closeSavedDrawer();
    openProperty(state.compareList[0], { instant: true, tab: 'comparar' });
    showToast(`Comparando ${state.compareList.length} imóveis salvos com os 7 especialistas.`);
  });
  // Shared Agent Memory Modal
  document.getElementById('header-memory-btn')?.addEventListener('click', openMemoryModal);
  document.getElementById('close-memory-modal')?.addEventListener('click', closeMemoryModal);
  document.getElementById('agent-memory-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'agent-memory-modal') closeMemoryModal();
  });
  document.querySelectorAll('[data-mem-pref]').forEach((chip) => {
    chip.addEventListener('click', () => {
      chip.classList.toggle('is-active');
    });
  });
  document.getElementById('agent-memory-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const renda = Math.max(0, Number(document.getElementById('mem-renda')?.value) || 0);
    const caixa = Math.max(0, Number(document.getElementById('mem-caixa')?.value) || 0);
    const entradaPct = Math.min(80, Math.max(10, Number(document.getElementById('mem-entrada')?.value) || 20));
    const sistema = document.getElementById('mem-sistema')?.value === 'price' ? 'price' : 'sac';

    state.buyerBudget = { ...state.buyerBudget, rendaFamiliarMes: renda, caixaDisponivel: caixa };
    state.finOptions.entradaPct = entradaPct;
    state.finOptions.sistema = sistema;

    const nextPrefs = {};
    document.querySelectorAll('[data-mem-pref]').forEach((chip) => {
      const k = chip.getAttribute('data-mem-pref');
      if (k && chip.classList.contains('is-active')) nextPrefs[k] = true;
    });
    state.lifestylePrefs = nextPrefs;

    saveJSON(STORAGE_KEYS.budget, state.buyerBudget);
    saveJSON(STORAGE_KEYS.lifestyle, state.lifestylePrefs);
    syncMemoryBadge();
    closeMemoryModal();
    if (state.view === 'result' && state.currentProperty) recomputeAndRenderResult();
    else renderFeaturedHomeCards();
    showToast('Memória salva! Os 7 agentes agora personalizam todas as análises.');
  });
  document.getElementById('btn-clear-memory')?.addEventListener('click', () => {
    state.buyerBudget = { rendaFamiliarMes: 0, caixaDisponivel: 0, limiteRendaPct: 30 };
    state.lifestylePrefs = {};
    state.finOptions.entradaPct = 20;
    state.finOptions.sistema = 'sac';
    saveJSON(STORAGE_KEYS.budget, state.buyerBudget);
    saveJSON(STORAGE_KEYS.lifestyle, state.lifestylePrefs);
    syncMemoryBadge();
    closeMemoryModal();
    if (state.view === 'result' && state.currentProperty) recomputeAndRenderResult();
    else renderFeaturedHomeCards();
    showToast('Memória dos agentes limpa.');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const savedModal = document.getElementById('saved-drawer-modal');
      if (savedModal && !savedModal.hidden) closeSavedDrawer();
      const memModal = document.getElementById('agent-memory-modal');
      if (memModal && !memModal.hidden) closeMemoryModal();
    }
  });
}

function getMemorySummaryItems() {
  const items = [];
  if (state.buyerBudget.rendaFamiliarMes > 0) items.push(`Renda ${formatShortBRL(state.buyerBudget.rendaFamiliarMes)}/mês`);
  if (state.buyerBudget.caixaDisponivel > 0) items.push(`Caixa ${formatShortBRL(state.buyerBudget.caixaDisponivel)}`);
  if (state.finOptions.entradaPct && state.finOptions.entradaPct !== 20) items.push(`Entrada ${state.finOptions.entradaPct}%`);
  if (state.finOptions.sistema === 'price') items.push('Price');
  const prefNames = { filhos: 'Filhos', pet: 'Pet', academia: 'Academia', metro: 'Metrô', homeOffice: 'Home office' };
  Object.entries(state.lifestylePrefs || {}).forEach(([k, v]) => {
    if (v && prefNames[k]) items.push(prefNames[k]);
  });
  return items;
}

function syncMemoryBadge() {
  const btn = document.getElementById('header-memory-btn');
  const badge = document.getElementById('memory-count-badge');
  const count = getMemorySummaryItems().length;
  if (btn) btn.classList.toggle('is-memory-active', count > 0);
  if (badge) {
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }
}

function openMemoryModal() {
  const modal = document.getElementById('agent-memory-modal');
  if (!modal) return;
  const rendaEl = document.getElementById('mem-renda');
  const caixaEl = document.getElementById('mem-caixa');
  const entEl = document.getElementById('mem-entrada');
  const sisEl = document.getElementById('mem-sistema');
  if (rendaEl) rendaEl.value = state.buyerBudget.rendaFamiliarMes || '';
  if (caixaEl) caixaEl.value = state.buyerBudget.caixaDisponivel || '';
  if (entEl) entEl.value = String(state.finOptions.entradaPct || 20);
  if (sisEl) sisEl.value = state.finOptions.sistema || 'sac';
  document.querySelectorAll('[data-mem-pref]').forEach((chip) => {
    const k = chip.getAttribute('data-mem-pref');
    chip.classList.toggle('is-active', Boolean(k && state.lifestylePrefs?.[k]));
  });
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeMemoryModal() {
  const modal = document.getElementById('agent-memory-modal');
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = '';
}

function executeAgentToolCommand(cmd) {
  if (!cmd || !cmd.ok) return null;
  if (cmd.finPatch) {
    state.finOptions = { ...state.finOptions, ...cmd.finPatch };
  }
  if (cmd.budgetPatch) {
    state.buyerBudget = { ...state.buyerBudget, ...cmd.budgetPatch };
    saveJSON(STORAGE_KEYS.budget, state.buyerBudget);
  }
  if (cmd.lifestylePatch) {
    state.lifestylePrefs = { ...state.lifestylePrefs, ...cmd.lifestylePatch };
    saveJSON(STORAGE_KEYS.lifestyle, state.lifestylePrefs);
  }
  if (cmd.offerPatch) {
    state.offerDiscountPct = cmd.offerPatch.discountPct;
  }
  syncMemoryBadge();

  if (state.currentProperty) {
    state.currentEval = evaluateProperty(state.currentProperty, {
      goal: state.goal,
      ...state.finOptions,
      macro: state.macro,
      priceHistory: state.currentProperty.qa?.priceHistory || null,
      buyerBudget: state.buyerBudget,
      lifestylePrefs: state.lifestylePrefs,
    });
  }
  showToast(`✓ ${cmd.agentName} executou: ${cmd.toolName}`);
  return state.currentEval;
}

function shareCurrentAnalysis() {
  if (!state.currentProperty) return;
  const encoded = encodeShareState(state.currentProperty, state.goal, state.offerDiscountPct);
  const isHttp = /^https?:$/i.test(window.location.protocol);
  const shareUrl = isHttp
    ? `${window.location.origin}/s/${encoded}`
    : `${window.location.origin}${window.location.pathname}#veredito=${encoded}`;
  if (!isHttp) history.replaceState(null, '', `#veredito=${encoded}`);
  navigator.clipboard?.writeText(shareUrl).then(
    () => showToast(isHttp ? 'Link com preview WhatsApp copiado!' : 'Link da análise copiado!'),
    () => showToast('Link atualizado na barra do navegador.')
  );
}

function isFavorited(prop) {
  if (!prop) return false;
  const key = propertyStorageKey(prop);
  return state.favorites.some((f) => propertyStorageKey(f) === key);
}

function syncSavedBadge() {
  const btn = document.getElementById('header-saved-btn');
  const badge = document.getElementById('saved-count-badge');
  const heart = btn?.querySelector('.saved-heart');
  const count = state.favorites.length;
  if (btn) btn.classList.toggle('has-items', count > 0);
  if (heart) heart.textContent = count > 0 ? '♥' : '♡';
  if (badge) {
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }
}

function toggleFavorite(prop) {
  if (!prop) return false;
  const key = propertyStorageKey(prop);
  const exists = state.favorites.some((f) => propertyStorageKey(f) === key);
  if (exists) {
    state.favorites = state.favorites.filter((f) => propertyStorageKey(f) !== key);
    showToast('Removido dos seus imóveis salvos.');
  } else {
    state.favorites = [structuredClone(prop), ...state.favorites].slice(0, 12);
    showToast('Imóvel salvo na sua lista!');
  }
  saveJSON(STORAGE_KEYS.favorites, state.favorites);
  syncSavedBadge();
  if (state.view === 'home') renderFeaturedHomeCards();
  else if (state.view === 'result') {
    const btn = document.getElementById('btn-toggle-favorite');
    if (btn && state.currentProperty && propertyStorageKey(state.currentProperty) === key) {
      const savedNow = !exists;
      btn.classList.toggle('is-saved', savedNow);
      btn.innerHTML = savedNow ? '♥ Salvo' : '♡ Salvar';
    }
  }
  const savedModal = document.getElementById('saved-drawer-modal');
  if (savedModal && !savedModal.hidden) renderSavedDrawer();
  return !exists;
}

function openSavedDrawer() {
  const modal = document.getElementById('saved-drawer-modal');
  if (!modal) return;
  renderSavedDrawer();
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeSavedDrawer() {
  const modal = document.getElementById('saved-drawer-modal');
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = '';
}

function renderSavedDrawer() {
  const listEl = document.getElementById('saved-drawer-list');
  const footEl = document.getElementById('saved-drawer-foot');
  if (!listEl) return;

  if (!state.favorites.length) {
    listEl.innerHTML = `
      <div style="text-align:center;padding:28px 12px;color:#6a6a6a;">
        <div style="font-size:28px;margin-bottom:8px;color:#111111;">♡</div>
        <strong style="display:block;font-size:15px;color:#111111;margin-bottom:4px;">Nenhum imóvel salvo ainda</strong>
        <span style="font-size:13.5px;line-height:1.45;">Toque no coração em qualquer anúncio para montar sua lista e comparar com os 7 especialistas.</span>
      </div>
    `;
    if (footEl) footEl.hidden = true;
    return;
  }

  listEl.innerHTML = state.favorites
    .map((prop, idx) => {
      const ev = evaluateProperty(prop, { goal: state.goal });
      const council = evaluateAgentCouncil(ev);
      const photoUrl = resolvePropertyPhoto(prop);
      return `
        <div class="saved-item-card" data-open-saved-idx="${idx}" role="button" tabindex="0">
          <img class="saved-item-thumb" src="${photoUrl}" alt="${escapeHtml(prop.nome)}" />
          <div class="saved-item-info">
            <strong>${escapeHtml(cleanPlaceText(prop.nome))}</strong>
            <span>${escapeHtml(cleanPlaceText(prop.bairro))} · ${prop.m2Min}m² · ${formatBRL(prop.preco)} · ★ ${council.consensusScore.toFixed(1)}</span>
          </div>
          <button type="button" class="saved-item-remove" data-remove-saved-idx="${idx}" aria-label="Remover dos salvos" title="Remover">✕</button>
        </div>
      `;
    })
    .join('');

  if (footEl) footEl.hidden = state.favorites.length < 1;

  listEl.querySelectorAll('[data-open-saved-idx]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-remove-saved-idx]')) return;
      const prop = state.favorites[Number(card.getAttribute('data-open-saved-idx'))];
      if (!prop) return;
      closeSavedDrawer();
      openProperty(prop, { instant: true });
    });
  });

  listEl.querySelectorAll('[data-remove-saved-idx]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const prop = state.favorites[Number(btn.getAttribute('data-remove-saved-idx'))];
      if (prop) toggleFavorite(prop);
    });
  });
}

let analysisChoreoRunId = 0;
function runAnalysisChoreography(prop) {
  const overlay = document.getElementById('analysis-stage-overlay');
  const mascotSlot = document.getElementById('analysis-stage-mascot');
  const titleEl = document.getElementById('analysis-stage-title');
  const stepEl = document.getElementById('analysis-stage-step');
  const fillEl = document.getElementById('analysis-stage-fill');
  if (!overlay || !mascotSlot || !stepEl || !fillEl) return;

  const runId = ++analysisChoreoRunId;
  const bairro = cleanPlaceText(prop?.bairro || prop?.cidade || 'região');
  if (titleEl) titleEl.textContent = `Auditando ${cleanPlaceText(prop?.nome || 'imóvel')}…`;

  const stages = [
    { mascot: 'val', pct: 30, text: `Val cruzando escrituras ITBI e preço/m² em ${bairro}…` },
    { mascot: 'nina', pct: 68, text: `Nina mapeando academias, metrô, parques e serviços no entorno…` },
    { mascot: 'caco', pct: 100, text: `Caco e os 7 especialistas fechando caixa, CET e proposta alvo…` },
  ];

  const applyStage = (st) => {
    if (runId !== analysisChoreoRunId) return;
    mascotSlot.innerHTML = renderDotMascot(st.mascot, { size: 84, wobnimoState: 'working' });
    stepEl.textContent = st.text;
    fillEl.style.width = `${st.pct}%`;
  };

  overlay.hidden = false;
  fillEl.style.width = '10%';
  applyStage(stages[0]);

  setTimeout(() => applyStage(stages[1]), 260);
  setTimeout(() => applyStage(stages[2]), 540);
  setTimeout(() => {
    if (runId !== analysisChoreoRunId) return;
    overlay.hidden = true;
    fillEl.style.width = '0%';
  }, 840);
}

async function downloadExecutiveDossierPdf() {
  const ev = state.currentEval;
  if (!ev) return;
  const key = propertyStorageKey(ev.property);
  const savedNotes = loadJSON(STORAGE_KEYS.notes, {})[key] || '';
  const checklist = buildVisitChecklist(ev);
  const btn = document.getElementById('btn-print-dossier');
  const prevTxt = btn?.textContent;
  if (btn) { btn.disabled = true; btn.textContent = 'Gerando PDF...'; }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const resp = await fetch('/api/dossier-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...ev, checklist, visitNotes: savedNotes }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (resp.ok && (resp.headers.get('content-type') || '').includes('application/pdf')) {
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `veredito-dossie-${ev.property.slug || 'imovel'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('Dossiê Executivo PDF baixado!');
      return;
    }
  } catch {
    // Offline static preview fallback below
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = prevTxt || 'Baixar Dossiê PDF'; }
  }

  window.print();
}

function focusUrlSearch() {
  if (state.view === 'home') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => document.getElementById('home-url-input')?.focus(), 180);
  } else {
    const drawer = document.getElementById('quick-url-drawer');
    drawer.hidden = false;
    document.getElementById('result-url-input')?.focus();
  }
}

function syncGoalButtons() {
  document.querySelectorAll('[data-goal]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.getAttribute('data-goal') === state.goal);
  });
}

function syncResultTabs() {
  document.querySelectorAll('.tab-pill[data-tab]').forEach((btn) => {
    const active = btn.getAttribute('data-tab') === state.activeTab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
}

function switchView(view) {
  state.view = view;
  document.body.classList.toggle('is-home', view === 'home');
  document.getElementById('view-home').hidden = view !== 'home';
  document.getElementById('view-result').hidden = view !== 'result';
  const hdrBtn = document.getElementById('header-search-trigger');
  if (hdrBtn) {
    hdrBtn.hidden = view === 'home';
    const lbl = hdrBtn.querySelector('span');
    if (lbl) lbl.textContent = 'Analisar outro link';
  }
  syncHeaderTheme();
  if (view === 'home') {
    closeStorySheet();
    renderFeaturedHomeCards();
    setTimeout(() => {
      document.getElementById('home-url-input')?.focus();
    }, 60);
    renderHistoryStrip();
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function setHomeMascotsState(nextState) {
  document.querySelectorAll('#home-dots-crew wobnimo-mascot').forEach((el) => {
    el.setAttribute('state', nextState);
  });
}

const HOME_AGENT_LIVE_LINES = [
  { id: 'val', name: 'Val', text: 'Audito escrituras reais e preço justo por rua.' },
  { id: 'nina', name: 'Nina', text: 'Mapeio academias, parques, escolas e metrô a pé.' },
  { id: 'caco', name: 'Caco', text: 'Calculo caixa na escritura, CET real e FGTS.' },
  { id: 'julia', name: 'Júlia', text: 'Calculo quanto negociar e monto sua proposta.' },
  { id: 'bia', name: 'Bia', text: 'Estimo obra por cômodo e risco da construtora.' },
  { id: 'leo', name: 'Léo', text: 'Checo alvarás em 300m, ruído e segurança.' },
  { id: 'rafa', name: 'Rafa', text: 'Comparo yield pós-IR (PF vs PJ) e Airbnb.' },
];

let homeBubbleOverride = null;
function setHomeAgentBubbleReaction(customText) {
  homeBubbleOverride = customText || null;
  const bubble = document.getElementById('home-agent-bubble');
  if (!bubble) return;
  if (homeBubbleOverride) {
    bubble.innerHTML = `<span class="live-pulse-dot" aria-hidden="true"></span><strong>Conselho ativo</strong> · ${escapeHtml(homeBubbleOverride)}`;
    bubble.classList.add('is-armed');
  } else {
    bubble.classList.remove('is-armed');
    const first = HOME_AGENT_LIVE_LINES[0];
    bubble.innerHTML = `<span class="live-pulse-dot" aria-hidden="true"></span><strong>${first.name}</strong> · ${escapeHtml(first.text)}`;
  }
}

function renderHomeDotsCrew() {
  const crew = document.getElementById('home-dots-crew');
  if (!crew) return;

  // All 7 live 3D Wobnimo mascots grouped together directly on the white canvas (no boxes, no visible names)
  const backRow = [3, 4, 5];     // Léo, Nina, Rafa
  const frontRow = [0, 1, 2, 6]; // Val, Caco, Bia, Júlia

  const renderMember = (idx, size) => {
    const ag = AGENT_ROSTER[idx];
    if (!ag) return '';
    return `
      <div
        class="agent-huddle-item"
        data-hero-agent="${ag.id}"
        title="${escapeHtml(ag.name)} · ${escapeHtml(ag.role)}"
      >
        ${renderDotMascot(ag.mascotId, { size, wobnimoState: 'idle', interactive: true })}
      </div>
    `;
  };

  const first = HOME_AGENT_LIVE_LINES[0];
  crew.innerHTML = `
    <div class="agent-huddle-stage">
      <div class="agent-live-bubble" id="home-agent-bubble" aria-live="polite">
        <span class="live-pulse-dot" aria-hidden="true"></span><strong>${first.name}</strong> · ${escapeHtml(first.text)}
      </div>
      <div class="agent-huddle-row is-back">
        ${backRow.map((i) => renderMember(i, 108)).join('')}
      </div>
      <div class="agent-huddle-row is-front">
        ${frontRow.map((i) => renderMember(i, 120)).join('')}
      </div>
      <div class="agent-huddle-shadow" aria-hidden="true"></div>
    </div>
  `;

  const activateSpot = (agentId, lineObj) => {
    const bubble = document.getElementById('home-agent-bubble');
    if (bubble && !homeBubbleOverride && lineObj) {
      bubble.innerHTML = `<span class="live-pulse-dot" aria-hidden="true"></span><strong>${lineObj.name}</strong> · ${escapeHtml(lineObj.text)}`;
    }
    crew.querySelectorAll('.agent-huddle-item').forEach((el) => {
      const isMe = el.getAttribute('data-hero-agent') === agentId;
      el.classList.toggle('is-speaking-home', isMe);
      const wob = el.querySelector('wobnimo-mascot');
      if (wob && !homeBubbleOverride) {
        wob.setAttribute('state', isMe ? 'speaking' : 'idle');
      }
    });
  };

  crew.querySelectorAll('.agent-huddle-item').forEach((item) => {
    item.addEventListener('click', () => {
      const agId = item.getAttribute('data-hero-agent');
      const line = HOME_AGENT_LIVE_LINES.find((l) => l.id === agId);
      const wob = item.querySelector('wobnimo-mascot');
      if (line) {
        homeBubbleOverride = null;
        activateSpot(agId, line);
      }
      if (wob) {
        wob.setAttribute('state', 'happy');
        setTimeout(() => wob.setAttribute('state', 'idle'), 1400);
      }
    });
  });

  if (state.homeBubbleTimer) clearInterval(state.homeBubbleTimer);
  let cycleIdx = 0;
  state.homeBubbleTimer = setInterval(() => {
    if (state.view !== 'home' || homeBubbleOverride) return;
    cycleIdx = (cycleIdx + 1) % HOME_AGENT_LIVE_LINES.length;
    const next = HOME_AGENT_LIVE_LINES[cycleIdx];
    activateSpot(next.id, next);
  }, 3800);
}

function renderHomeHeroMosaic() {
  // Right hero column now showcases the 7 3D specialist squares via renderHomeDotsCrew()
}

function renderFeaturedHomeCards() {
  const grid = document.getElementById('home-featured-grid');
  if (!grid) return;

  // 6 diverse recommended properties (3x2 grid), led by Portugal 740 (Av. Portugal / Shopping ABC)
  const featuredIndices = [6, 3, 0, 2, 4, 5];
  const allFeatured = featuredIndices
    .map((idx) => CATALOG_PROPERTIES[idx])
    .filter(Boolean);

  const filterDefs = [
    { id: 'todos', label: 'Todos (6)', match: () => true },
    { id: 'lancamento', label: 'Lançamento', match: (p) => p.est === 'lancamento' || p.est === 'em_obras' },
    { id: 'sp', label: 'São Paulo', match: (p) => p.cidade === 'São Paulo' },
    { id: 'abc', label: 'ABC', match: (p) => p.cidade === 'Santo André' },
    { id: 'sul_mg', label: 'Sul & MG', match: (p) => ['Curitiba', 'Belo Horizonte', 'Florianópolis'].includes(p.cidade) },
  ];

  const filtersWrap = document.getElementById('home-rec-filters');
  if (filtersWrap) {
    filtersWrap.innerHTML = filterDefs
      .map(
        (f) => `
          <button
            type="button"
            class="home-rec-pill ${state.homeRecFilter === f.id ? 'is-active' : ''}"
            data-home-rec-filter="${f.id}"
            role="tab"
            aria-selected="${state.homeRecFilter === f.id}"
          >${f.label}</button>
        `
      )
      .join('');

    filtersWrap.querySelectorAll('[data-home-rec-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.homeRecFilter = btn.getAttribute('data-home-rec-filter') || 'todos';
        renderFeaturedHomeCards();
      });
    });
  }

  const activeDef = filterDefs.find((f) => f.id === state.homeRecFilter) || filterDefs[0];
  const featuredList = allFeatured.filter(activeDef.match);

  grid.innerHTML = featuredList
    .map((prop, i) => {
      const ev = evaluateProperty(prop, { goal: state.goal });
      const council = evaluateAgentCouncil(ev);
      const isLaunch = prop.est === 'lancamento';
      const badgeCls = isLaunch
        ? 'is-launch'
        : ev.verdict.tier === 'priority'
        ? 'is-priority'
        : ev.verdict.tier === 'negotiate'
        ? 'is-negotiate'
        : '';
      const chipLabel = isLaunch
        ? 'Lançamento'
        : ev.verdict.tier === 'priority'
        ? 'Oportunidade'
        : ev.verdict.tier === 'negotiate'
        ? 'Negociar'
        : 'Atenção';
      const areaTxt = prop.m2Max && prop.m2Max > prop.m2Min ? `${prop.m2Min}–${prop.m2Max}m²` : `${prop.m2Min}m²`;
      const vagasTxt = prop.vagas === 0
        ? 'Sem vaga'
        : isLaunch && prop.m2Max >= 300
        ? `${prop.vagas}–6 vagas`
        : `${prop.vagas} vaga${prop.vagas === 1 ? '' : 's'}`;
      const shortTitle = isLaunch
        ? 'Portugal 740 · Av. Portugal'
        : `${prop.bairro}, ${prop.cidade}`;
      const subTitle = isLaunch
        ? `${prop.cidade} · ${areaTxt} · até 4 suítes · ${vagasTxt}`
        : `${prop.pad.split('·').pop()?.trim() || prop.nome} · ${areaTxt} · ${vagasTxt}`;
      const photoUrl = resolvePropertyPhoto(prop);
      const saved = isFavorited(prop);

      return `
        <div role="button" tabindex="0" class="featured-prop-card" data-featured-idx="${i}">
          <div class="featured-photo-wrap">
            <img class="featured-photo-img" src="${photoUrl}" alt="${escapeHtml(prop.nome)}" loading="eager" />
            <span class="featured-photo-badge ${badgeCls}">${chipLabel}</span>
            <button
              type="button"
              class="featured-heart-btn ${saved ? 'is-saved' : ''}"
              data-featured-heart="${i}"
              aria-label="${saved ? 'Remover dos salvos' : 'Salvar imóvel'}"
              title="${saved ? 'Remover dos salvos' : 'Salvar imóvel'}"
            >${saved ? '♥' : '♡'}</button>
          </div>

          <div class="featured-card-content">
            <div class="featured-title-row">
              <h3 class="featured-prop-title">${escapeHtml(shortTitle)}</h3>
              <span class="featured-score-star">★ ${council.consensusScore.toFixed(1)}</span>
            </div>
            <p class="featured-prop-specs">${escapeHtml(subTitle)}</p>
            <div class="featured-prop-foot">
              <div class="featured-prop-price">
                <strong>${formatBRL(prop.preco)}</strong>
                <span>${formatBRL(prop.pm2)}/m²</span>
              </div>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-featured-heart]').forEach((heartBtn) => {
    heartBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const prop = featuredList[Number(heartBtn.getAttribute('data-featured-heart'))];
      if (prop) toggleFavorite(prop);
    });
  });

  grid.querySelectorAll('[data-featured-idx]').forEach((card) => {
    const activate = () => {
      const prop = featuredList[Number(card.getAttribute('data-featured-idx'))];
      if (prop) openProperty(prop);
    };
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-featured-heart]')) return;
      activate();
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });
  });
}

function handleGlobeHover(info) {
  const tt = document.getElementById('globe-tooltip');
  if (!info || !info.pole) {
    if (tt) tt.hidden = true;
    const sel = state.selectedPoleSlug ? REGIONAL_POLES.find((p) => p.slug === state.selectedPoleSlug) : null;
    updateHeroCounter(sel || null);
    return;
  }
  const p = info.pole;
  updateHeroCounter(p);
  if (tt) {
    tt.innerHTML = `
      <strong>${p.name} (${p.uf})</strong>
      <div class="tt-meta">${formatBRL(p.pm2)}/m² · Aluguel ${formatBRL(p.alug)}/m²</div>
      <div style="font-size:11.5px;opacity:0.7;">ITBI ${(p.itbiRate * 100).toFixed(1).replace('.', ',')}% · Score ${p.score}/100</div>
    `;
    tt.style.left = `${Math.min(info.x + 16, window.innerWidth - 230)}px`;
    tt.style.top = `${Math.max(70, info.y - 26)}px`;
    tt.hidden = false;
  }
}

function handleGlobeSelect(pole) {
  state.selectedPoleSlug = pole ? pole.slug : null;
  updateHeroCounter(pole || null);
  updateSpotlight(pole || REGIONAL_POLES[1]);
  renderCatalogFilters();
  renderCatalogGrid();
}

function renderCatalogFilters() {
  const wrap = document.getElementById('catalog-filter-pills');
  if (!wrap) return;
  const quickCities = [
    { slug: null, label: 'Todos' },
    { slug: 'pinheiros-sp', label: 'Pinheiros' },
    { slug: 'vila-mariana-sp', label: 'Vila Mariana' },
    { slug: 'santo-andre-sp', label: 'Santo André' },
    { slug: 'curitiba-pr', label: 'Curitiba' },
    { slug: 'belo-horizonte-mg', label: 'Belo Horizonte' },
    { slug: 'florianopolis-sc', label: 'Florianópolis' },
  ];
  wrap.innerHTML = quickCities
    .map((c) => `<button type="button" class="filter-chip ${state.selectedPoleSlug === c.slug ? 'is-active' : ''}" data-filter-slug="${c.slug || ''}">${c.label}</button>`)
    .join('');

  wrap.querySelectorAll('[data-filter-slug]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.getAttribute('data-filter-slug') || null;
      state.selectedPoleSlug = slug;
      state.globe?.setSelectedSlug(slug);
      const pole = slug ? REGIONAL_POLES.find((p) => p.slug === slug) : null;
      handleGlobeSelect(pole || null);
    });
  });
}

function renderCatalogGrid() {
  const grid = document.getElementById('home-catalog-grid');
  if (!grid) return;

  let list = CATALOG_PROPERTIES;
  if (state.selectedPoleSlug) {
    const filtered = CATALOG_PROPERTIES.filter((p) => p.slug === state.selectedPoleSlug);
    if (filtered.length > 0) list = filtered;
    else {
      const pole = REGIONAL_POLES.find((p) => p.slug === state.selectedPoleSlug);
      if (pole) list = [resolveUrlOffline(`https://www.quintoandar.com.br/imovel/apartamento-2-quartos-${pole.slug}-68m2`)];
    }
  }

  const surfaceCycle = ['glass-card', 'glass-volt', 'glass-sky', 'glass-card', 'glass-sand', 'glass-sage'];

  grid.innerHTML = list
    .map((prop, idx) => {
      const ev = evaluateProperty(prop, { goal: state.goal });
      const chipCls = ev.verdict.tier === 'priority' ? 'pill-tag-green' : ev.verdict.tier === 'negotiate' ? 'pill-tag-warn' : 'pill-tag-red';
      const surface = surfaceCycle[idx % surfaceCycle.length];
      return `
        <button type="button" class="magie-card ${surface} card-interactive" data-catalog-idx="${idx}">
          <div class="card-top-row">
            <span class="pill-tag">${escapeHtml(prop.qa?.source || prop.const)}</span>
            <span class="${chipCls}">${escapeHtml(ev.verdict.short)}</span>
          </div>
          <div>
            <h3 class="card-h3" style="font-size:20px;">${escapeHtml(prop.nome)}</h3>
            <p class="card-desc">${escapeHtml(prop.bairro)} · ${escapeHtml(prop.cidade)} · ${prop.m2Min}m² · ${prop.vagas} vaga${prop.vagas === 1 ? '' : 's'}</p>
          </div>
          <div class="cat-nums">
            <div>
              <span>Pedido (${ev.property.delta > 0 ? '+' : ''}${ev.property.delta}% vs bairro)</span>
              <strong>${formatBRL(prop.preco)}</strong>
            </div>
            <div>
              <span>Justo hedônico</span>
              <strong class="text-primary">${formatBRL(ev.valuation.fairMid)}</strong>
            </div>
          </div>
          <div class="cat-foot">
            <span>Nota ${state.goal === 'investimento' ? 'Invest.' : 'Moradia'}: <strong style="color:var(--fg)">${ev.scores.finalScore}/10</strong></span>
            <span style="font-weight:600;color:var(--primary-deep);">Abrir cards →</span>
          </div>
        </button>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-catalog-idx]').forEach((card) => {
    card.addEventListener('click', () => openProperty(list[Number(card.getAttribute('data-catalog-idx'))]));
  });
}

function renderHistoryStrip() {
  const wrap = document.getElementById('home-history-wrap');
  const listEl = document.getElementById('home-history-list');
  if (!wrap || !listEl) return;
  if (!state.history.length) { wrap.hidden = true; return; }
  wrap.hidden = false;
  listEl.innerHTML = state.history
    .slice(0, 8)
    .map((prop, idx) => `
      <button type="button" class="history-pill" data-hist-idx="${idx}">
        <span class="pill-tag">${escapeHtml(prop.qa?.source || prop.const)}</span>
        <strong>${escapeHtml(prop.nome)}</strong>
        <span class="mono" style="font-size:12px;color:var(--muted-fg);">${formatBRL(prop.preco)}</span>
      </button>
    `)
    .join('');

  listEl.querySelectorAll('[data-hist-idx]').forEach((btn) => {
    btn.addEventListener('click', () => openProperty(state.history[Number(btn.getAttribute('data-hist-idx'))]));
  });
}

async function resolveCepProperty(cepDigits) {
  let bench = null;
  let street = '';
  let formattedCep = formatCep(cepDigits);

  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 3000);
    const resp = await fetch(`/api/cep/${cepDigits}`, { signal: controller.signal });
    clearTimeout(t);
    if (resp.ok) {
      const data = await resp.json();
      if (data.ok && data.benchmark) {
        bench = data.benchmark;
        street = data.logradouro || '';
        formattedCep = data.cep || formattedCep;
      }
    }
  } catch {
    // offline fallback below
  }

  if (!bench) {
    const local = resolveCepOffline(cepDigits);
    if (local?.neighborhood) {
      bench = local.neighborhood;
      formattedCep = local.cep;
    }
  }
  if (!bench) return null;

  const area = 68;
  const preco = Math.round((bench.pm2 * area) / 1000) * 1000;
  const pm2 = Math.round(preco / area);
  const itbiRate = resolveItbiRate(bench.cidade, bench.slug);
  return {
    nome: `Imóvel ${street ? `· ${street}` : `· ${bench.name}`}`,
    cidade: bench.cidade,
    bairro: bench.name,
    slug: bench.slug,
    cep: formattedCep,
    end: `${street ? `${street} · ` : ''}${bench.name}, ${bench.cidade}/${bench.uf} · CEP ${formattedCep}`,
    const: 'Busca por CEP',
    est: 'pronto',
    ent: 'Pronto',
    pad: `${bench.pm2 >= 13000 ? 'Alto padrão' : 'Médio padrão'} · 2q`,
    preco,
    m2Min: area,
    m2Max: area,
    pm2,
    alug: bench.alug,
    vagas: 1,
    regMed: bench.pm2,
    itbi: Math.round(bench.pm2 * 0.89),
    delta: 0,
    comps: bench.compsCount || 36,
    near: [[bench.st_m, bench.st, 'transporte']],
    url: '',
    qa: {
      id: `cep-${cepDigits}`,
      source: `CEP ${formattedCep}`,
      condMes: Math.round(area * 12),
      condM2: 12,
      iptuMes: Math.round(area * 3.5),
      alugMes: 0,
      hasGas: true,
      daysListed: null,
      itbiRate,
      walkScore: 0,
      osmSource: 'regional_gis',
      osmPois: [{ name: bench.st, cat: 'transporte', distM: bench.st_m, walkMin: Math.max(1, Math.round(bench.st_m / 80)), bearingDeg: 40 }],
      extractedFields: {
        preco: 'estimado',
        area: 'estimado',
        condominio: 'estimado',
        iptu: 'estimado',
        vagas: 'estimado',
        entorno: 'real',
      },
      signals: [],
      visualAudit: { engine: 'heuristic', suggestedReformaItems: ['pintura', 'box', 'marcenaria'] },
      _userEdited: false,
    },
    _dataOrigin: 'url_estimated',
  };
}

async function analyzeIncomingUrl(rawUrl, options = {}) {
  const trimmed = rawUrl.trim();
  const cepDigits = cleanCep(trimmed);
  if (cepDigits && !/https?:\/\/|\./.test(trimmed)) {
    const cepProp = await resolveCepProperty(cepDigits);
    if (cepProp) {
      if (options.addToCompare) { addPropertyToCompare(cepProp); return; }
      openProperty(cepProp);
      showToast(`CEP ${formatCep(cepDigits)} resolvido para ${cepProp.bairro} (${cepProp.cidade}/${cepProp.slug.slice(-2).toUpperCase()})! Ajuste o preço/m² ou cole o texto.`);
      return;
    }
  }

  let url = trimmed;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;

  const matched = matchCatalogOrHistory(url, state.history);
  if (matched) {
    if (options.addToCompare) { addPropertyToCompare(matched); return; }
    openProperty(matched);
    showToast('Anúncio encontrado na base auditada.');
    return;
  }

  const btn = document.getElementById('home-analyze-btn');
  const lbl = btn?.querySelector('.btn-label');
  const prev = lbl?.textContent;
  if (btn) btn.disabled = true;
  if (lbl) lbl.textContent = 'Analisando...';

  let resolved = null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const resp = await fetch('/api/analyze-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, goal: state.goal }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      if (data.ok && data.property) resolved = data.property;
    }
  } catch {
    // Layer 3 fallback
  } finally {
    if (btn) btn.disabled = false;
    if (lbl && prev) lbl.textContent = prev;
  }

  if (!resolved) resolved = resolveUrlOffline(url);
  if (options.addToCompare) { addPropertyToCompare(resolved); return; }
  openProperty(resolved);
  showToast(resolved._dataOrigin === 'api_live' ? 'Dados extraídos ao vivo do anúncio!' : 'Análise pronta com benchmark granular — cole o texto (Ctrl+A) se quiser levar a confiança para 100%.');
}

function openPasteModal(useCurrent = false) {
  const modal = document.getElementById('paste-modal');
  if (!modal) return;
  modal.dataset.mode = useCurrent && state.currentProperty ? 'enrich' : 'new';
  state.pasteVisualTags = new Set();
  state.pastePhotos = [];
  document.querySelectorAll('#visual-audit-tags [data-vtag]').forEach((c) => c.classList.remove('is-active'));
  const thumbs = document.getElementById('paste-photo-thumbs');
  if (thumbs) thumbs.innerHTML = '';
  const preview = document.getElementById('paste-live-preview');
  if (preview) preview.textContent = '';
  modal.hidden = false;
  setTimeout(() => document.getElementById('paste-listing-textarea')?.focus(), 50);
}

function closePasteModal() {
  const modal = document.getElementById('paste-modal');
  if (modal) modal.hidden = true;
}

function updatePasteLivePreview() {
  const ta = document.getElementById('paste-listing-textarea');
  const preview = document.getElementById('paste-live-preview');
  if (!ta || !preview) return;
  const txt = ta.value.trim();
  if (txt.length < 8 && state.pasteVisualTags.size === 0 && state.pastePhotos.length === 0) {
    preview.textContent = '';
    return;
  }
  const res = parseListingText(txt, null, {
    tags: Array.from(state.pasteVisualTags),
    photoCount: state.pastePhotos.length,
    notes: state.pastePhotos.map((p) => p.note).filter(Boolean),
  });
  const s = res.summary;
  const bits = [];
  if (s.preco) bits.push(formatBRL(s.preco));
  if (s.area) bits.push(`${s.area}m²`);
  if (s.condMes) bits.push(`Cond ${formatBRL(s.condMes)}`);
  if (s.iptuMes) bits.push(`IPTU ${formatBRL(s.iptuMes)}/mês`);
  if (s.neighborhood) bits.push(s.neighborhood);
  if (s.andar) bits.push(s.andar);
  if (s.faceSolar) bits.push(s.faceSolar);
  preview.textContent = bits.length ? `Detectado: ${bits.join(' · ')}` : 'Continue colando o texto completo do anúncio...';
}

function handlePastePhotoUpload(e) {
  const files = Array.from(e.target.files || []).slice(0, 6);
  const thumbs = document.getElementById('paste-photo-thumbs');
  if (!thumbs) return;
  state.pastePhotos = [];
  thumbs.innerHTML = '';

  files.forEach((file) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Lightweight local Canvas light/warmth audit (100% browser-side)
        const c = document.createElement('canvas');
        c.width = 48;
        c.height = 48;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 48, 48);
        const data = ctx.getImageData(0, 0, 48, 48).data;
        let lumSum = 0;
        for (let i = 0; i < data.length; i += 4) {
          lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        }
        const avgLum = Math.round(lumSum / (48 * 48));
        const lightLabel = avgLum >= 145 ? 'Boa iluminação natural' : avgLum >= 105 ? 'Iluminação moderada' : 'Ambiente pouco iluminado';
        const note = `Foto "${file.name.slice(0, 18)}": ${lightLabel}`;
        state.pastePhotos.push({ name: file.name, avgLum, note, dataUrl: reader.result });
        const chip = document.createElement('div');
        chip.className = 'photo-thumb-chip';
        chip.innerHTML = `<img src="${reader.result}" alt="" /><span>${escapeHtml(lightLabel)}</span>`;
        thumbs.appendChild(chip);
        updatePasteLivePreview();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function applyPasteExtraction() {
  const modal = document.getElementById('paste-modal');
  const ta = document.getElementById('paste-listing-textarea');
  const rawText = ta?.value.trim() || '';
  const tags = Array.from(state.pasteVisualTags);
  if (rawText.length < 6 && tags.length === 0 && state.pastePhotos.length === 0) {
    showToast('Cole o texto do anúncio ou marque observações das fotos primeiro.');
    return;
  }

  const baseProp = modal?.dataset.mode === 'enrich' ? state.currentProperty : null;
  const { property, summary } = parseListingText(rawText, baseProp, {
    tags,
    photoCount: state.pastePhotos.length,
    notes: state.pastePhotos.map((p) => p.note).filter(Boolean),
  });
  if (state.pastePhotos[0]?.dataUrl) {
    property.qa = { ...(property.qa || {}), coverPhoto: state.pastePhotos[0].dataUrl };
  }

  closePasteModal();
  if (ta) ta.value = '';
  state.finOptions.activeReformaIds = property.qa?.visualAudit?.suggestedReformaItems || null;
  openProperty(property, { preserveReformaIds: true });
  showToast(`Extração concluída (${summary.extractedCount}/6 campos reais) · ${summary.neighborhood} · Reforma calibrada!`);
}

async function handleInlineCepChange(e) {
  const digits = cleanCep(e.target.value);
  if (!digits || !state.currentProperty) return;
  const cepProp = await resolveCepProperty(digits);
  if (!cepProp) return;

  state.currentProperty = {
    ...state.currentProperty,
    cep: cepProp.cep,
    cidade: cepProp.cidade,
    bairro: cepProp.bairro,
    slug: cepProp.slug,
    end: cepProp.end,
    alug: cepProp.alug,
    regMed: cepProp.regMed,
    itbi: cepProp.itbi,
    comps: cepProp.comps,
    near: cepProp.near,
    qa: {
      ...(state.currentProperty.qa || {}),
      itbiRate: cepProp.qa.itbiRate,
      extractedFields: {
        ...(state.currentProperty.qa?.extractedFields || {}),
        entorno: 'real',
      },
      _userEdited: true,
    },
    _dataOrigin: 'user_edited',
  };
  recomputeAndRenderResult();
  hydrateLiveOsmPois(state.currentProperty);
  showToast(`CEP ${cepProp.cep} aplicado: benchmark atualizado para ${cepProp.bairro} (${formatBRL(cepProp.regMed)}/m²).`);
}

async function hydrateLiveOsmPois(prop) {
  if (!/^https?:$/.test(window.location.protocol)) return;
  if (!prop || prop.qa?.osmSource === 'osm_live') return;
  const nb = state.currentEval?.neighborhood;
  if (!nb?.lat || !nb?.lon) return;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(
      `/api/osm-pois?lat=${encodeURIComponent(nb.lat)}&lon=${encodeURIComponent(nb.lon)}&radius=800&slug=${encodeURIComponent(prop.slug)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!resp.ok) return;
    const data = await resp.json();
    if (data.ok && Array.isArray(data.osmPois) && data.osmPois.length > 0 && state.currentProperty && propertyStorageKey(state.currentProperty) === propertyStorageKey(prop)) {
      state.currentProperty = {
        ...state.currentProperty,
        qa: {
          ...(state.currentProperty.qa || {}),
          walkScore: data.walkScore || state.currentProperty.qa?.walkScore || 0,
          osmSource: data.osmSource || 'regional_gis',
          osmPois: data.osmPois,
          geoRisk: data.geoRisk || state.currentProperty.qa?.geoRisk || null,
        },
      };
      recomputeAndRenderResult();
    }
  } catch {
    // keep GIS fallback silently
  }
}

function applySavedEdits(prop) {
  const edits = loadJSON(STORAGE_KEYS.edits, {});
  const saved = edits[propertyStorageKey(prop)];
  if (!saved) return prop;
  return {
    ...prop,
    preco: saved.preco ?? prop.preco,
    m2Min: saved.m2Min ?? prop.m2Min,
    m2Max: saved.m2Min ?? prop.m2Max,
    vagas: saved.vagas ?? prop.vagas,
    est: saved.est ?? prop.est,
    ent: saved.est === 'pronto' ? 'Pronto' : saved.est === 'em_obras' ? 'Em obras' : 'Lançamento',
    qa: {
      ...(prop.qa || {}),
      condMes: saved.condMes ?? prop.qa?.condMes ?? 0,
      iptuMes: saved.iptuMes ?? prop.qa?.iptuMes ?? 0,
      extractedFields: {
        ...(prop.qa?.extractedFields || {}),
        preco: 'real', area: 'real', vagas: 'real',
        condominio: saved.condMes > 0 ? 'real' : prop.qa?.extractedFields?.condominio || 'estimado',
        iptu: saved.iptuMes > 0 ? 'real' : prop.qa?.extractedFields?.iptu || 'estimado',
      },
      _userEdited: true,
    },
    _dataOrigin: 'user_edited',
  };
}

function openProperty(prop, opts = {}) {
  const wasHome = state.view === 'home';
  const enriched = prop._dataOrigin === 'text_extracted' ? structuredClone(prop) : applySavedEdits(structuredClone(prop));
  const localHistory = recordLocalPriceSnapshot(enriched);
  const serverHistory = enriched.qa?.priceHistory;
  const bestHistory = (serverHistory && serverHistory.count >= (localHistory?.count || 0)) ? serverHistory : localHistory;
  if (bestHistory) {
    enriched.qa = { ...(enriched.qa || {}), priceHistory: bestHistory };
  }
  state.currentProperty = enriched;
  if (!opts.preserveReformaIds) state.finOptions.activeReformaIds = null;
  state.finOptions.fgtsBienal = null;
  state.finOptions.aporteAnual = null;
  state.activeTab = opts.tab || 'resumo';
  state.minimapFilter = 'todos';
  state.minimapZoom = 1;
  state.minimapSelectedIdx = 0;

  if (!state.compareList.some((c) => propertyStorageKey(c) === propertyStorageKey(enriched))) {
    state.compareList = [enriched, ...state.compareList].slice(0, 3);
  }
  updateCompareBadge();

  if (!opts.skipHistory) {
    state.history = [enriched, ...state.history.filter((h) => propertyStorageKey(h) !== propertyStorageKey(enriched))].slice(0, 15);
    saveJSON(STORAGE_KEYS.history, state.history);
  }

  state.currentEval = evaluateProperty(enriched, {
    goal: state.goal,
    ...state.finOptions,
    macro: state.macro,
    priceHistory: bestHistory,
    buyerBudget: state.buyerBudget,
    lifestylePrefs: state.lifestylePrefs,
  });
  state.offerDiscountPct = typeof opts.offerDisc === 'number' ? opts.offerDisc : state.currentEval.negotiation.anchorDiscPct;

  document.getElementById('inline-edit-drawer').hidden = true;
  document.getElementById('quick-url-drawer').hidden = true;

  if (wasHome && !opts.instant && !opts.skipHistory) {
    runAnalysisChoreography(enriched);
  }

  switchView('result');
  syncResultTabs();
  renderResultBody();
  hydrateLiveOsmPois(enriched);
}

function recomputeAndRenderResult() {
  if (!state.currentProperty) return;
  state.currentEval = evaluateProperty(state.currentProperty, {
    goal: state.goal,
    ...state.finOptions,
    macro: state.macro,
    priceHistory: state.currentProperty.qa?.priceHistory || null,
    buyerBudget: state.buyerBudget,
    lifestylePrefs: state.lifestylePrefs,
  });
  const key = propertyStorageKey(state.currentProperty);
  state.compareList = state.compareList.map((c) => (propertyStorageKey(c) === key ? state.currentProperty : c));
  renderResultBody();
}

function populateInlineEditor() {
  const ev = state.currentEval;
  if (!ev) return;
  document.getElementById('edit-preco').value = ev.property.preco;
  document.getElementById('edit-area').value = ev.property.m2Min;
  document.getElementById('edit-cond').value = ev.rental.condMes;
  document.getElementById('edit-iptu').value = ev.rental.iptuMes;
  document.getElementById('edit-vagas').value = Math.min(3, ev.property.vagas);
  document.getElementById('edit-est').value = ev.property.est;
  const cepEl = document.getElementById('edit-cep');
  if (cepEl) cepEl.value = ev.property.cep || '';
}

function handleInlineEditChange() {
  if (!state.currentProperty) return;
  const preco = Math.max(50000, Number(document.getElementById('edit-preco').value) || state.currentProperty.preco);
  const area = Math.max(15, Number(document.getElementById('edit-area').value) || state.currentProperty.m2Min);
  const condMes = Math.max(0, Number(document.getElementById('edit-cond').value) || 0);
  const iptuMes = Math.max(0, Number(document.getElementById('edit-iptu').value) || 0);
  const vagas = Number(document.getElementById('edit-vagas').value);
  const est = document.getElementById('edit-est').value;

  state.currentProperty = {
    ...state.currentProperty, preco, m2Min: area, m2Max: area, vagas, est,
    ent: est === 'pronto' ? 'Pronto' : est === 'em_obras' ? 'Em obras' : 'Lançamento',
    qa: {
      ...(state.currentProperty.qa || {}), condMes, iptuMes,
      extractedFields: {
        ...(state.currentProperty.qa?.extractedFields || {}),
        preco: 'real', area: 'real', vagas: 'real',
        condominio: condMes > 0 ? 'real' : 'estimado',
        iptu: iptuMes > 0 ? 'real' : 'estimado',
      },
      _userEdited: true,
    },
    _dataOrigin: 'user_edited',
  };

  const edits = loadJSON(STORAGE_KEYS.edits, {});
  edits[propertyStorageKey(state.currentProperty)] = { preco, m2Min: area, condMes, iptuMes, vagas, est };
  saveJSON(STORAGE_KEYS.edits, edits);
  recomputeAndRenderResult();
}

function renderResultBody() {
  const container = document.getElementById('result-content');
  const ev = state.currentEval;
  if (!container || !ev) return;

  const topBarHtml = renderListingTopBar(ev);

  if (state.activeTab === 'resumo') {
    const p = ev.property;
    const council = evaluateAgentCouncil(ev);
    const lowConf = ev.confidence.pct < 80;
    const photoUrl = resolvePropertyPhoto(p);

    const walkScore = ev.walkScore ?? p.qa?.walkScore ?? 88;
    const ninaPrem = ev.amenitiesProfile?.totalPremiumPct ?? 8.0;
    const val36m = ev.neighborhoodIntel?.valorizacaoReal36mPct ?? 4.5;
    const segScore = ev.neighborhoodIntel?.segurancaScore ?? ev.neighborhood?.seg ?? 78;
    const anchorPoi = ev.amenitiesProfile?.anchorName || ev.neighborhood?.st || cleanPlaceText(p.bairro);
    const streetShort = String(p.end || cleanPlaceText(p.bairro)).split(/[·,–-]/)[0].trim();

    const coverHtml = `
      <div class="listing-bento-cover">
        <div class="listing-bento-main">
          <img src="${photoUrl}" alt="${escapeHtml(cleanPlaceText(p.nome))}" />
          <div class="listing-photo-overlay-pills">
            <span class="photo-glass-pill ${lowConf ? 'is-low' : ''}">
              ${lowConf ? `Precisão parcial · ${ev.confidence.pct}%` : `✓ Auditoria ${ev.confidence.pct}% (${ev.confidence.realCount}/6 dados reais)`}
            </span>
            <span class="photo-glass-pill">
              Moradia ★ ${council.consensusMoradia.toFixed(1)} · Investir ★ ${council.consensusInvestimento.toFixed(1)}
            </span>
          </div>
        </div>

        <div class="listing-bento-side">
          <div class="bento-map-tile" data-open-story="entorno" role="button" tabindex="0" aria-label="Abrir mapa interativo do entorno com a Nina">
            <svg class="bento-map-bg" viewBox="0 0 260 155" aria-hidden="true">
              <defs>
                <pattern id="bentoGrid" width="28" height="24" patternUnits="userSpaceOnUse">
                  <rect x="3" y="3" width="22" height="18" rx="3" fill="#f1f1ef" />
                </pattern>
              </defs>
              <rect width="260" height="155" fill="#ffffff" />
              <rect width="260" height="155" fill="url(#bentoGrid)" />
              <rect x="172" y="18" width="54" height="32" rx="8" fill="#e6f4ea" />
              <path d="M -10 132 Q 112 78, 270 28" fill="none" stroke="#e2e2e0" stroke-width="8" />
              <path d="M -10 132 Q 112 78, 270 28" fill="none" stroke="#ffffff" stroke-width="5.5" />
              <path d="M 48 -10 Q 126 70, 224 165" fill="none" stroke="#e2e2e0" stroke-width="6.5" />
              <path d="M 48 -10 Q 126 70, 224 165" fill="none" stroke="#ffffff" stroke-width="4.2" />
              <circle cx="122" cy="76" r="44" fill="rgba(17,17,17,0.03)" stroke="#111111" stroke-opacity="0.32" stroke-width="1.2" stroke-dasharray="4 3" />
              <circle cx="122" cy="76" r="9" fill="#111111" stroke="#ffffff" stroke-width="3" />
            </svg>
            <div class="bento-map-top">
              <span class="bento-pill-dark">Walk Score ${walkScore}/100</span>
            </div>
            <div class="bento-map-foot">
              <div>
                <strong>${escapeHtml(streetShort)}</strong>
                <span>${escapeHtml(anchorPoi)} · entorno +${ninaPrem}% m²</span>
              </div>
              <span class="bento-link-arrow">Mapa ›</span>
            </div>
          </div>

          <div class="bento-intel-tile" data-open-story="localizacao" role="button" tabindex="0" aria-label="Ver ciclo de valorização e segurança com o Léo">
            <div class="bento-intel-head">
              <span class="bento-eyebrow">Raio-X da quadra</span>
              <span class="bento-link-arrow">Explorar ›</span>
            </div>
            <div class="bento-intel-stats">
              <div>
                <strong>+${val36m}%</strong>
                <span>real em 36m</span>
              </div>
              <div class="bento-intel-sep" aria-hidden="true"></div>
              <div>
                <strong>${segScore}/100</strong>
                <span>segurança</span>
              </div>
            </div>
            <p class="bento-intel-foot">${escapeHtml(cleanPlaceText(p.bairro))} · ${ev.neighborhoodIntel?.alvaras300m ?? 2} obras em 300m</p>
          </div>
        </div>
      </div>
    `;

    const mobileDockHtml = `
      <div class="mobile-offer-dock" id="mobile-offer-dock" aria-label="Resumo rápido para celular">
        <div class="mobile-dock-price">
          <span>Preço sugerido · Veredito</span>
          <strong>${formatBRL(ev.negotiation.anchorOffer)}</strong>
          <small>Anúncio: ${formatBRL(p.preco)} · ★ ${council.consensusMoradia.toFixed(1)} / ${council.consensusInvestimento.toFixed(1)}</small>
        </div>
        <button type="button" class="btn-pill btn-pill-primary" id="mobile-go-proposta">
          Montar proposta →
        </button>
      </div>
    `;

    container.innerHTML = `
      ${topBarHtml}
      ${coverHtml}
      <div class="result-editorial-layout">
        <div class="result-main-col">
          ${renderAgentTraceBar(ev, council)}
          ${renderEditorialVerdict(ev, council)}
          ${renderCouncilDivergenceCard(ev, council)}
          ${renderRoundtableCard(ev)}
          ${renderAnalysisTopicCards(ev, council)}
        </div>
        <aside class="sticky-offer-rail" aria-label="Resumo financeiro e proposta">
          ${renderStickyOfferCard(ev, council)}
        </aside>
      </div>
      ${mobileDockHtml}
    `;
  } else {
    let tabHtml = '';
    if (state.activeTab === 'proposta') tabHtml = renderTabProposta(ev);
    else if (state.activeTab === 'comparar') tabHtml = renderTabComparar();
    else if (state.activeTab === 'visita') tabHtml = renderTabVisita(ev);
    container.innerHTML = topBarHtml + tabHtml;
  }

  if (state.activeStoryId && state.activeTab === 'resumo') {
    renderActiveStorySheet(ev, { preserveScroll: true });
  }
  bindDynamicTabEvents();
}

const TODAY_STORY_META = [
  { id: 'valuation', label: 'Preço & Valor Justo', tone: 'card' },
  { id: 'caixa', label: 'Caixa, CET & FGTS', tone: 'volt' },
  { id: 'bolso', label: 'Cabe no Meu Bolso?', tone: 'sand' },
  { id: 'reforma', label: 'Reforma & Incorporadora', tone: 'sage' },
  { id: 'localizacao', label: 'Geo-Risco & Alvarás 300m', tone: 'card' },
  { id: 'entorno', label: 'Vida no Entorno (Nina)', tone: 'sage' },
  { id: 'yield', label: 'Yield Pós-IR (PF vs PJ)', tone: 'sky' },
  { id: 'condominio', label: 'Condomínio & IPTU', tone: 'sand' },
  { id: 'liquidez', label: 'Liquidez & IBGE 2022', tone: 'card' },
  { id: 'shortstay', label: 'Short-Stay 12m', tone: 'sky' },
  { id: 'juridico', label: 'Segurança Jurídica & PDF', tone: 'card' },
  { id: 'negociacao', label: 'Sinais & Negociação', tone: 'volt' },
  { id: 'itbi', label: 'Mapa ITBI por Rua', tone: 'card' },
];

function openStorySheet(storyId, opts = {}) {
  if (!state.currentEval || !storyId) return;
  state.activeStoryId = storyId;
  if (opts.mode === 'chat' || opts.mode === 'analise') {
    state.sheetMode = opts.mode;
  } else if (!opts.preserveMode) {
    state.sheetMode = 'analise';
  }
  const modal = document.getElementById('today-story-modal');
  if (!modal) return;
  renderActiveStorySheet(state.currentEval, { preserveScroll: false });
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  bindDynamicTabEvents();
  if (state.sheetMode === 'chat') {
    setTimeout(() => document.getElementById('sheet-chat-input')?.focus(), 60);
  }
}

function closeStorySheet() {
  state.activeStoryId = null;
  state.sheetMode = 'analise';
  const modal = document.getElementById('today-story-modal');
  if (modal) modal.hidden = true;
  document.body.style.overflow = '';
}

function formatTodayDateLine(cidade, bairro) {
  try {
    const now = new Date();
    const raw = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
    return `HOJE · ${raw.toUpperCase()} · ${String(bairro || cidade || '').toUpperCase()}`;
  } catch {
    return `HOJE · ANÁLISE EDITORIAL · ${String(bairro || cidade || '').toUpperCase()}`;
  }
}

function stanceBadgeClass(stance) {
  if (stance === 'aprova') return 'dot-stance-aprova';
  if (stance === 'alerta') return 'dot-stance-alerta';
  return 'dot-stance-negociar';
}

function cleanPlaceText(str) {
  return String(str || '')
    .replace(/\s*\(Base Auditada[^)]*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatLocationLine(p) {
  const bairro = cleanPlaceText(p.bairro);
  const cidade = cleanPlaceText(p.cidade);
  const loc = bairro && cidade && bairro.toLowerCase() !== cidade.toLowerCase() ? `${bairro} · ${cidade}` : bairro || cidade;
  const vagas = p.vagas === 0 ? 'Sem vaga' : `${p.vagas} vaga${p.vagas === 1 ? '' : 's'}`;
  return [loc, `${p.m2Min}m²`, vagas, cleanPlaceText(p.ent)].filter(Boolean).join(' · ');
}

function renderListingTopBar(ev) {
  const p = ev.property;
  const cleanPropName = cleanPlaceText(p.nome);
  const saved = isFavorited(p);
  return `
    <header class="listing-top-bar">
      <div>
        <p class="listing-breadcrumb">
          ${escapeHtml(formatLocationLine(p))}${p.url ? ` · <a class="listing-ext-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">Ver anúncio ↗</a>` : ''}
        </p>
        <h1 class="listing-main-title">${escapeHtml(cleanPropName)}</h1>
      </div>
      <div class="listing-top-actions">
        <button type="button" class="listing-action-btn" id="btn-share-from-header">Compartilhar</button>
        <button type="button" class="listing-action-btn ${saved ? 'is-saved' : ''}" id="btn-toggle-favorite">
          ${saved ? '♥ Salvo' : '♡ Salvar'}
        </button>
      </div>
    </header>
  `;
}

function renderEditorialVerdict(ev, councilArg) {
  const p = ev.property;
  const lowConf = ev.confidence.pct < 80;
  const council = councilArg || evaluateAgentCouncil(ev);
  const stressList = Array.isArray(ev.stressTest) ? ev.stressTest : [];
  const typLiq = ev.typologyLiquidity || null;

  const estimatedFieldNames = Object.entries(p.qa?.extractedFields || {})
    .filter(([, status]) => status !== 'real')
    .map(([key]) => ({ preco: 'preço', area: 'metragem', condominio: 'condomínio', iptu: 'IPTU', vagas: 'vagas', entorno: 'entorno' }[key] || key));

  const lowConfBanner = lowConf
    ? `
      <div class="verdict-conf-callout">
        <div class="verdict-conf-copy">
          <strong>Precisão parcial (${ev.confidence.pct}%)</strong>
          <span>
            ${estimatedFieldNames.length
              ? `Estimamos ${estimatedFieldNames.slice(0, 3).join(', ')} pela média do bairro porque o portal ocultou esses campos.`
              : 'Alguns dados do anúncio foram estimados pela referência do bairro.'}
          </span>
        </div>
        <button type="button" class="verdict-conf-btn" id="btn-hero-boost-paste">
          Colar texto para 100% →
        </button>
      </div>
    `
    : '';

  const stressHtml = stressList.length
    ? `
      <div class="verdict-stress-strip">
        <div class="verdict-stress-head">
          <strong>Teste de estresse (3 cenários)</strong>
          ${typLiq ? `<span class="typology-liq-pill">${escapeHtml(typLiq.fitLabel)} · ~${typLiq.monthsToSell}m p/ venda (${escapeHtml(typLiq.typology)})</span>` : ''}
        </div>
        <div class="stress-grid">
          ${stressList
            .map(
              (sc) => `
              <div class="stress-card is-${sc.status}">
                <div class="stress-card-top">
                  <strong>${escapeHtml(sc.scenario)}</strong>
                  <span>${escapeHtml(sc.subtitle)}</span>
                </div>
                <div class="stress-card-nums">
                  <span>Parcela SAC: <b>${formatBRL(sc.parcSac)}</b></span>
                  <span>Yield líq.: <b>${sc.netYieldAa}% a.a.</b></span>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `
    : '';

  return `
    <section class="editorial-verdict-section" aria-label="Resumo executivo do imóvel">
      <div class="editorial-verdict-kicker">
        <span class="openai-step-dot openai-step-${ev.verdict.tier}" aria-hidden="true"></span>
        <span>Análise completa · Moradia &amp; Investimento</span>
      </div>

      <h2 class="editorial-verdict-headline">${escapeHtml(ev.verdict.headline)}</h2>
      <p class="editorial-verdict-copy">${escapeHtml(council.executiveNarrative)}</p>

      <div class="editorial-pros-cons">
        <div class="editorial-pc-col">
          <h4 class="is-pro">A favor</h4>
          <ul>
            ${council.pros.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
          </ul>
        </div>
        <div class="editorial-pc-col">
          <h4 class="is-warn">Pontos de atenção</h4>
          <ul>
            ${council.watchouts.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
          </ul>
        </div>
      </div>

      ${lowConfBanner}
      ${stressHtml}
    </section>
  `;
}

function renderStickyOfferCard(ev, councilArg) {
  const p = ev.property;
  const council = councilArg || evaluateAgentCouncil(ev);
  const diffPct = Number(ev.valuation.diffFairPct || 0);
  const diffSign = diffPct > 0 ? '+' : '';
  const diffLabel = diffPct > 3
    ? `${diffSign}${diffPct}% acima do justo`
    : diffPct < -3
    ? `${diffPct}% abaixo do justo`
    : 'Na faixa justa';
  const diffCls = diffPct > 3 ? 'is-over' : diffPct < -3 ? 'is-good' : 'is-neutral';
  const sourceTxt = p.qa?.source || p.const || '';
  const savings = Math.max(0, Math.round(p.preco - ev.negotiation.anchorOffer));
  const parcCet = ev.cetFinancing?.parcSacCet ?? ev.financing.parcAtiva;
  const cetAa = ev.cetFinancing?.cetAa ?? Number((ev.financing.jurosAa + 1.05).toFixed(2));
  const monthsSell = ev.typologyLiquidity?.monthsToSell ?? 4.5;

  return `
    <div class="sticky-offer-card">
      <div class="sticky-asking-block" aria-label="Preço pedido no anúncio">
        <div class="sticky-price-label-row">
          <span class="sticky-eyebrow-tag">Preço do anúncio</span>
          <span class="sticky-price-delta ${diffCls}">${diffLabel}</span>
        </div>
        <strong class="sticky-asking-val">${formatBRL(p.preco)}</strong>
        <span class="sticky-asking-meta">${formatBRL(p.pm2)}/m²${sourceTxt ? ` · ${escapeHtml(sourceTxt)}` : ''}</span>
      </div>

      <div class="sticky-target-box is-suggested" aria-label="Preço sugerido pelo Veredito">
        <div class="sticky-suggested-head">
          <span class="sticky-suggested-pill">Preço sugerido · Veredito</span>
          ${savings > 0 ? `<span class="sticky-suggested-disc">-${ev.negotiation.anchorDiscPct}%</span>` : ''}
        </div>
        <strong class="sticky-suggested-val">${formatBRL(ev.negotiation.anchorOffer)}</strong>
        <small class="sticky-suggested-save">${savings > 0 ? `Economize até ${formatBRL(savings)} sobre o anúncio` : `Alinhado ao justo estimado (${formatBRL(ev.valuation.fairMid)})`}</small>
        <span class="sticky-suggested-fair">Valor justo de referência: ${formatBRL(ev.valuation.fairMid)}</span>
      </div>

      <div class="sticky-dual-scores" aria-label="Notas para Moradia e Investimento">
        <div class="sticky-dual-item">
          <span>Para Morar</span>
          <strong>★ ${council.consensusMoradia.toFixed(1)}</strong>
        </div>
        <div class="sticky-dual-divider" aria-hidden="true"></div>
        <div class="sticky-dual-item">
          <span>Para Investir</span>
          <strong>★ ${council.consensusInvestimento.toFixed(1)}</strong>
        </div>
      </div>

      <div class="sticky-facts-list">
        <div class="sticky-fact-row">
          <span>Caixa total na escritura</span>
          <strong>${formatBRL(ev.cash.totalCaixaHoje)}</strong>
        </div>
        <div class="sticky-fact-row">
          <span>1ª parcela SAC (CET ${cetAa}%)</span>
          <strong>${formatBRL(parcCet)}/mês</strong>
        </div>
        <div class="sticky-fact-row">
          <span>Liquidez estimada</span>
          <strong>~${monthsSell} meses</strong>
        </div>
      </div>

      <div class="sticky-actions">
        <button type="button" class="btn-pill btn-pill-primary" id="sticky-go-proposta" style="width:100%;">
          Montar proposta →
        </button>
        <button type="button" class="sticky-btn-outline" id="sticky-download-pdf">
          Baixar Dossiê PDF
        </button>
      </div>

      <p class="sticky-footnote">
        ${escapeHtml(ev.verdict.action)}
      </p>
    </div>
  `;
}

function formatShortBRL(val) {
  const n = Number(val) || 0;
  if (n >= 1000000) return `R$ ${(n / 1000000).toFixed(2).replace('.', ',')}M`;
  if (n >= 1000) return `R$ ${Math.round(n / 1000)}k`;
  return formatBRL(n);
}

function renderAgentMicroVisual(ag, ev) {
  const p = ev.property;

  if (ag.id === 'val') {
    const p25 = ev.valuation.fairP25 || p.preco * 0.9;
    const mid = ev.valuation.fairMid || p.preco;
    const p75 = ev.valuation.fairP75 || p.preco * 1.1;
    const minVal = Math.min(p25 * 0.88, p.preco * 0.94);
    const maxVal = Math.max(p75 * 1.12, p.preco * 1.06);
    const span = Math.max(1, maxVal - minVal);
    const dotPct = Math.max(4, Math.min(96, Math.round(((p.preco - minVal) / span) * 100)));
    const fairL = Math.max(6, Math.min(72, Math.round(((p25 - minVal) / span) * 100)));
    const fairR = Math.max(6, Math.min(72, Math.round(((maxVal - p75) / span) * 100)));
    return `
      <div class="agent-microviz" aria-label="Comparativo preço do anúncio versus faixa justa">
        <div class="mv-range-labels">
          <span>● Anúncio <strong>${formatShortBRL(p.preco)}</strong></span>
          <span>Sugerido <strong>${formatShortBRL(ev.negotiation.anchorOffer)}</strong></span>
        </div>
        <div class="mv-range-track">
          <div class="mv-range-fair" style="left:${fairL}%;right:${fairR}%;"></div>
          <div class="mv-range-dot" style="left:${dotPct}%;" title="Preço do anúncio: ${formatBRL(p.preco)}"></div>
        </div>
        <div class="mv-range-labels">
          <span>P25 ${formatShortBRL(p25)}</span>
          <strong>Justo ${formatShortBRL(mid)}</strong>
          <span>P75 ${formatShortBRL(p75)}</span>
        </div>
      </div>
    `;
  }

  if (ag.id === 'caco') {
    const ent = ev.cash.entradaLiquida ?? ev.cash.entradaBruta ?? 0;
    const docs = ev.cash.cartorioTotal ?? ((ev.cash.itbiTotal || 0) + (ev.cash.cartorioRegistro || 0));
    const ref = ev.cash.reformaTotal ?? ev.reforma?.reformaTotal ?? 0;
    const sum = Math.max(1, ent + docs + ref);
    const pA = Math.max(10, Math.round((ent / sum) * 100));
    const pB = Math.max(8, Math.round((docs / sum) * 100));
    const pC = Math.max(6, 100 - pA - pB);
    const anosExtra = ev.cetFinancing?.fgtsAmort?.anosComExtra ?? 14.5;
    return `
      <div class="agent-microviz" aria-label="Composição do caixa">
        <div class="mv-stack-bar">
          <span class="mv-stack-a" style="width:${pA}%;" title="Entrada"></span>
          <span class="mv-stack-b" style="width:${pB}%;" title="ITBI + Cartório"></span>
          <span class="mv-stack-c" style="width:${pC}%;" title="Reforma"></span>
        </div>
        <div class="mv-chips-row">
          <span class="mv-mini-chip">Entrada <strong>${formatShortBRL(ent)}</strong></span>
          <span class="mv-mini-chip">Docs <strong>${formatShortBRL(docs)}</strong></span>
          <span class="mv-mini-chip">FGTS <strong>30a → ${anosExtra}a</strong></span>
        </div>
      </div>
    `;
  }

  if (ag.id === 'bia') {
    const rooms = (ev.roomAudit?.rooms || []).slice(0, 3);
    const maxCost = Math.max(1, ...rooms.map((r) => r.cost || 0));
    return `
      <div class="agent-microviz" aria-label="Orçamento de reforma por cômodo">
        <div class="mv-bars-col">
          ${rooms
            .map((r) => {
              const shortName = r.name.split('&')[0].trim().split(',')[0].trim();
              const pct = Math.max(12, Math.round(((r.cost || 0) / maxCost) * 100));
              return `
                <div class="mv-bar-item">
                  <span>${escapeHtml(shortName)}</span>
                  <div class="mv-bar-track"><div class="mv-bar-fill" style="width:${pct}%;"></div></div>
                  <strong>${formatShortBRL(r.cost)}</strong>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  if (ag.id === 'leo') {
    const seg = ev.neighborhoodIntel?.segurancaScore ?? ev.neighborhood?.seg ?? 76;
    const alv = ev.neighborhoodIntel?.alvaras300m ?? 2;
    const noise = ev.lotGeoRisk?.noiseLevel === 'alto' ? 'Alto' : ev.lotGeoRisk?.noiseLevel === 'baixo' ? 'Baixo' : 'Moderado';
    return `
      <div class="agent-microviz" aria-label="Indicadores urbanos da quadra">
        <div class="mv-chips-row">
          <span class="mv-mini-chip">Segurança <strong>${seg}/100</strong></span>
          <span class="mv-mini-chip">Alvarás 300m <strong>${alv}</strong></span>
          <span class="mv-mini-chip">Ruído <strong>${noise}</strong></span>
        </div>
      </div>
    `;
  }

  if (ag.id === 'nina') {
    const cats = (ev.amenitiesProfile?.categories || []).slice(0, 4);
    const labelMap = {
      academias: 'Academia',
      parques: 'Parque',
      escolas: 'Escola',
      shoppings: 'Mercado',
      saude_mobilidade: 'Metrô',
    };
    return `
      <div class="agent-microviz" aria-label="Distância a pé no entorno">
        <div class="mv-chips-row">
          ${cats
            .map((c) => {
              const mins = Math.max(1, Math.round((Number(c.closestM) || 400) / 80));
              const shortLbl = labelMap[c.id] || c.title.split(' ')[0];
              return `<span class="mv-mini-chip">${escapeHtml(shortLbl)} <strong>${mins} min</strong></span>`;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  if (ag.id === 'rafa') {
    const yPf = Number(ev.taxAnalysis?.yieldPosIrPf ?? ev.rental.yieldLiqAa ?? 4.5);
    const yPj = Number(ev.taxAnalysis?.yieldPosIrPj ?? yPf);
    const ySs = Number((((ev.shortStay?.liquidoMes || 0) * 12) / Math.max(1, p.preco) * 100).toFixed(1));
    const maxY = Math.max(8, yPf, yPj, ySs);
    const rows = [
      { label: 'IR PF', val: yPf, muted: true },
      { label: 'Holding PJ', val: yPj, muted: false },
      { label: 'Short-Stay', val: ySs, muted: false },
    ];
    return `
      <div class="agent-microviz" aria-label="Comparativo de yield líquido">
        <div class="mv-bars-col">
          ${rows
            .map(
              (r) => `
              <div class="mv-bar-item">
                <span>${r.label}</span>
                <div class="mv-bar-track"><div class="mv-bar-fill ${r.muted ? 'is-muted' : ''}" style="width:${Math.max(10, Math.round((r.val / maxY) * 100))}%;"></div></div>
                <strong>${r.val.toFixed(1)}%</strong>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  // Júlia (due diligence & negotiation)
  const pdfCount = (p.qa?.docAudits || []).length;
  const sigCount = (ev.signals || []).length;
  return `
    <div class="agent-microviz" aria-label="Due-diligence e margem de negociação">
      <div class="mv-chips-row">
        <span class="mv-mini-chip">Âncora <strong>-${ev.negotiation.anchorDiscPct}%</strong></span>
        <span class="mv-mini-chip">PDFs <strong>${pdfCount}/3</strong></span>
        <span class="mv-mini-chip">Sinais <strong>${sigCount} ativos</strong></span>
      </div>
    </div>
  `;
}

function renderAnalysisTopicCards(ev, councilArg) {
  const council = councilArg || evaluateAgentCouncil(ev);

  const cardsHtml = council.agents
    .map((ag, idx) => {
      const isFlagship = idx === 0;
      const microViz = renderAgentMicroVisual(ag, ev);

      if (isFlagship) {
        return `
          <article class="agent-insight-card agent-card-minimal is-featured-agent" data-open-story="${ag.primaryStory}" role="button" tabindex="0">
            <div class="agent-featured-left">
              <div class="agent-card-top">
                <div class="agent-card-identity">
                  <div class="agent-mascot-clean">
                    ${renderDotMascot(ag.mascotId, { size: 58, stance: ag.stance })}
                  </div>
                  <div class="agent-id-copy">
                    <strong>${escapeHtml(ag.name)}</strong>
                    <span class="agent-id-role">${escapeHtml(ag.role)}</span>
                  </div>
                </div>
                <div class="agent-score-pill ${stanceBadgeClass(ag.stance)}">
                  <strong>${ag.score.toFixed(1)}</strong>
                  <span>${escapeHtml(ag.stanceLabel)}</span>
                </div>
              </div>

              <p class="agent-opinion-text is-clamped">${escapeHtml(ag.opinion)}</p>
            </div>

            <div class="agent-featured-right">
              <div class="agent-metric-minimal">
                <div>
                  <span class="agent-metric-label">${escapeHtml(ag.keyMetricLabel)}</span>
                  <strong class="agent-metric-val">${escapeHtml(ag.keyMetricValue)}</strong>
                </div>
                <span class="agent-metric-sub">${escapeHtml(ag.secondaryMeta)}</span>
              </div>
              ${microViz}
              <div class="agent-card-foot">
                <button type="button" class="agent-foot-chat-btn" data-open-chat="${ag.primaryStory}">Conversar</button>
                <span class="agent-open-arrow">Abrir análise →</span>
              </div>
            </div>
          </article>
        `;
      }

      return `
        <article class="agent-insight-card agent-card-minimal" data-open-story="${ag.primaryStory}" role="button" tabindex="0">
          <div class="agent-card-top">
            <div class="agent-card-identity">
              <div class="agent-mascot-clean">
                ${renderDotMascot(ag.mascotId, { size: 52, stance: ag.stance })}
              </div>
              <div class="agent-id-copy">
                <strong>${escapeHtml(ag.name)}</strong>
                <span class="agent-id-role">${escapeHtml(ag.role)}</span>
              </div>
            </div>

            <div class="agent-score-pill ${stanceBadgeClass(ag.stance)}">
              <strong>${ag.score.toFixed(1)}</strong>
              <span>${escapeHtml(ag.stanceLabel)}</span>
            </div>
          </div>

          <div class="agent-metric-minimal">
            <div>
              <span class="agent-metric-label">${escapeHtml(ag.keyMetricLabel)}</span>
              <strong class="agent-metric-val">${escapeHtml(ag.keyMetricValue)}</strong>
            </div>
            <span class="agent-metric-sub">${escapeHtml(ag.secondaryMeta)}</span>
          </div>

          ${microViz}

          <p class="agent-opinion-text is-clamped">${escapeHtml(ag.opinion)}</p>

          <div class="agent-card-foot">
            <button type="button" class="agent-foot-chat-btn" data-open-chat="${ag.primaryStory}">Conversar</button>
            <span class="agent-open-arrow">Abrir análise →</span>
          </div>
        </article>
      `;
    })
    .join('');

  return `
    <div class="pillar-section-label">
      <h2>Parecer dos ${council.agents.length} especialistas</h2>
      <span>Clique em um especialista para simular cenários, ver o mapa ou conversar</span>
    </div>

    <div class="agents-insights-grid">
      ${cardsHtml}
    </div>
  `;
}

function renderAgentTraceBar(ev, councilArg) {
  const council = councilArg || evaluateAgentCouncil(ev);
  const steps = buildAgentExecutionTrace(ev, council);
  const totalMs = steps.reduce((s, x) => Math.max(s, x.durationMs), 180);
  const expanded = Boolean(state.traceExpanded);

  return `
    <section class="agent-trace-shell ${expanded ? 'is-open' : ''}" aria-label="Raciocínio e ferramentas executadas pelos 7 agentes">
      <button type="button" class="agent-trace-toggle" id="btn-toggle-trace" aria-expanded="${expanded}">
        <span class="agent-trace-left">
          <span class="trace-ok-dot" aria-hidden="true"></span>
          <strong>7 agentes concluíram a auditoria</strong>
          <span class="trace-meta">7 fontes · ${(totalMs / 1000).toFixed(2)}s</span>
        </span>
        <span class="trace-chevron">${expanded ? 'Ocultar ▴' : 'Ver execução ▾'}</span>
      </button>

      <div class="agent-trace-list" id="agent-trace-list" ${expanded ? '' : 'hidden'}>
        ${steps
          .map(
            (st) => `
          <div class="agent-trace-row">
            <span class="trace-agent-pill">${escapeHtml(st.name)}</span>
            <code class="trace-tool-code">${escapeHtml(st.tool)}()</code>
            <span class="trace-finding">${escapeHtml(st.result)}</span>
            <span class="trace-ms">✓ ${st.durationMs}ms</span>
          </div>
        `
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderCouncilDivergenceCard(ev, councilArg) {
  const council = councilArg || evaluateAgentCouncil(ev);
  const div = findCouncilDivergence(council, ev);
  if (!div) return '';

  return `
    <section class="council-divergence-bar" aria-label="Ponto de divergência entre os especialistas">
      <div class="divergence-bar-left">
        <div class="divergence-avatar-pair" aria-hidden="true">
          <span class="div-mini-mascot">${renderDotMascot(div.bull.mascotId, { size: 38, stance: div.bull.stance })}</span>
          <span class="div-mini-mascot is-overlap">${renderDotMascot(div.bear.mascotId, { size: 38, stance: div.bear.stance })}</span>
        </div>
        <div class="divergence-bar-copy">
          <div class="divergence-bar-meta">
            <span class="divergence-bar-tag">${div.hasTension ? 'Divergência no conselho' : 'Conselho alinhado'}</span>
            <span class="divergence-bar-vs">
              ${escapeHtml(div.bull.name)} <b>${div.bull.score.toFixed(1)}</b> vs ${escapeHtml(div.bear.name)} <b>${div.bear.score.toFixed(1)}</b>
            </span>
          </div>
          <p class="divergence-bar-line">${escapeHtml(div.headline)}</p>
        </div>
      </div>
      <button type="button" class="divergence-debate-btn" id="btn-debate-divergence" data-divergence-q="${escapeHtml(div.debateQuestion)}">
        Debater →
      </button>
    </section>
  `;
}

function renderRoundtableTurnsHtml(rt) {
  if (!rt) return '';
  const toolBanner = rt.toolAction
    ? `
      <div class="agent-tool-executed-card">
        <div class="tool-exec-head">
          <span class="tool-exec-badge">✓ Ação executada por ${escapeHtml(rt.toolAction.agentName)}</span>
          <code class="trace-tool-code">${escapeHtml(rt.toolAction.toolName)}()</code>
        </div>
        <p>${escapeHtml(rt.toolAction.summary)}</p>
      </div>
    `
    : '';
  if (!Array.isArray(rt.turns) || !rt.turns.length) {
    return rt.question ? `<div class="roundtable-question-pill">${escapeHtml(rt.question)}</div>${toolBanner}` : toolBanner;
  }
  return `
    <div class="roundtable-question-pill">${escapeHtml(rt.question)}</div>
    ${toolBanner}
    ${rt.turns
      .map(
        (t, idx) => `
      <div class="roundtable-turn" data-rt-turn-idx="${idx}" data-rt-agent="${t.agentId}">
        <div class="roundtable-turn-mascot">
          ${renderDotMascot(t.mascotId, { size: 46, stance: t.stance })}
        </div>
        <div class="roundtable-turn-body">
          <div class="roundtable-turn-head">
            <div>
              <strong>${escapeHtml(t.agentName)}</strong>
              <span class="rt-role"> · ${escapeHtml(t.role)}</span>
            </div>
            <span class="agent-score-pill ${stanceBadgeClass(t.stance)}" style="padding:2px 8px;font-size:11.5px;">
              <strong>${Number(t.score).toFixed(1)}</strong>
              <span>${escapeHtml(t.stanceLabel)}</span>
            </span>
          </div>
          <p>${escapeHtml(t.reply)}</p>
        </div>
      </div>
    `
      )
      .join('')}
    ${rt.synthesis ? `
      <div class="roundtable-synthesis">
        <span>${escapeHtml(rt.synthesis)}</span>
      </div>
    ` : ''}
  `;
}

function renderRoundtableCard(ev) {
  const key = propertyStorageKey(ev.property);
  const savedRt = state.roundtableByProp[key] || null;
  const memItems = getMemorySummaryItems();
  const quickChips = [
    { label: '⚡ Caco: 30% entrada', prompt: 'Caco, simula com 30% de entrada', cmd: true },
    { label: '⚡ Nina: pet e academia', prompt: 'Nina, tenho pet e vou à academia', cmd: true },
    { label: 'Vale alugar no Airbnb?', prompt: 'Vale mais alugar mensal ou no Airbnb?', cmd: false },
  ];

  return `
    <section class="roundtable-slim-section" id="roundtable-section" aria-label="Comando e Mesa Redonda dos 7 Especialistas">
      <div class="roundtable-slim-head">
        <div class="roundtable-head-left">
          <strong>Comande ou pergunte aos 7 agentes</strong>
          ${memItems.length
            ? `<button type="button" class="inline-memory-chip" id="btn-open-memory-inline">● ${escapeHtml(memItems.slice(0, 2).join(' · '))}</button>`
            : `<button type="button" class="inline-memory-chip is-empty" id="btn-open-memory-inline">+ Memória</button>`}
        </div>
        <span class="roundtable-status" id="roundtable-status">${savedRt ? (savedRt.toolAction ? `✓ ${savedRt.toolAction.agentName} executou ação` : `${savedRt.turns.length} especialistas debateram`) : 'Prontos'}</span>
      </div>

      <form class="roundtable-form" id="roundtable-form" autocomplete="off">
        <input
          type="text"
          id="roundtable-input"
          class="roundtable-input"
          placeholder='Ex.: "Caco, simula 30% de entrada", "Nina, tenho pet" ou "Vale alugar?"'
          aria-label="Comandar ou perguntar para os 7 especialistas"
        />
        <button type="submit" class="roundtable-submit" id="roundtable-submit">Executar →</button>
      </form>

      <div class="roundtable-prompts">
        ${quickChips.map(
          (c) => `<button type="button" class="roundtable-prompt-chip ${c.cmd ? 'is-command-chip' : ''}" data-roundtable-prompt="${escapeHtml(c.prompt)}">${escapeHtml(c.label)}</button>`
        ).join('')}
      </div>

      <div class="roundtable-thread" id="roundtable-thread" ${savedRt ? '' : 'hidden'}>
        ${savedRt ? renderRoundtableTurnsHtml(savedRt) : ''}
      </div>
    </section>
  `;
}

function agentChatKey(prop, agentId) {
  return `${propertyStorageKey(prop)}::${agentId}`;
}

function renderSheetChatMessages(messages, agentName) {
  if (!messages || !messages.length) return '';
  return messages
    .map((m) => {
      if (m.role === 'user') {
        return `<div class="sheet-msg is-user"><div class="sheet-msg-bubble">${escapeHtml(m.content)}</div></div>`;
      }
      const engineBadge =
        m.engine === 'tool_action'
          ? 'Ação executada'
          : m.engine === 'openai'
          ? 'OpenAI + Base auditada'
          : m.engine === 'gemini'
          ? 'Gemini + Base auditada'
          : 'Base auditada';
      return `
        <div class="sheet-msg is-agent">
          <div class="sheet-msg-bubble">
            <p>${escapeHtml(m.content)}</p>
            <span class="sheet-msg-source">${escapeHtml(agentName)} · ${engineBadge}${m.sources?.length ? ` (${escapeHtml(m.sources.slice(0, 2).join(' · '))})` : ''}</span>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderActiveStorySheet(ev, opts = {}) {
  const slot = document.getElementById('today-story-content');
  const scrollWrap = document.querySelector('#today-story-panel .drawer-scroll-body');
  if (!slot || !ev || !state.activeStoryId) return;
  const prevScroll = opts.preserveScroll && scrollWrap ? scrollWrap.scrollTop : 0;

  const idx = TODAY_STORY_META.findIndex((s) => s.id === state.activeStoryId);
  const meta = TODAY_STORY_META[idx] || TODAY_STORY_META[0];
  const prevMeta = idx > 0 ? TODAY_STORY_META[idx - 1] : null;
  const nextMeta = idx < TODAY_STORY_META.length - 1 ? TODAY_STORY_META[idx + 1] : null;
  const detail = buildStorySheetParts(meta.id, ev);

  const council = evaluateAgentCouncil(ev);
  const ownerDef = getAgentByStoryId(meta.id);
  const owner = council.agents.find((a) => a.id === ownerDef.id) || council.agents[0];
  const chatKey = agentChatKey(ev.property, owner.id);
  const chatMessages = state.agentChats[chatKey] || [];
  const quickPrompts = getSpecialistPrompts(owner.id, ev);
  const mode = state.sheetMode === 'chat' ? 'chat' : 'analise';

  const subTabsHtml =
    owner.stories.length > 1
      ? `
        <div class="sheet-agent-subtabs" role="tablist">
          ${owner.stories
            .map(
              (st) => `
                <button type="button" class="sheet-subtab-btn ${st.id === meta.id ? 'is-active' : ''}" data-sheet-nav="${st.id}">
                  ${escapeHtml(st.label)}
                </button>
              `
            )
            .join('')}
        </div>
      `
      : '';

  const analysisPaneHtml = `
    <div class="drawer-analysis-pane">
      <div class="drawer-analysis-intro">
        <h2 class="today-story-title drawer-story-title" id="today-sheet-title">${detail.titleHtml}</h2>
        <p class="sheet-agent-quote">“${escapeHtml(owner.opinion)}”</p>
        ${subTabsHtml}
        <div class="sheet-kb-chips">
          <span class="sheet-kb-label">Fontes:</span>
          ${owner.knowledgeBase.sources.map((src) => `<span class="sheet-kb-chip">${escapeHtml(src)}</span>`).join('')}
        </div>
      </div>

      <div class="today-sheet-body">
        ${detail.bodyHtml}
      </div>
    </div>
  `;

  const chatPaneHtml = `
    <div class="drawer-chat-workspace" aria-label="Conversar com ${escapeHtml(owner.name)}">
      <div class="drawer-chat-intro-card">
        <h2 class="drawer-chat-heading" id="today-sheet-title">Conversar com ${escapeHtml(owner.name)}</h2>
        <p class="drawer-chat-sub">${escapeHtml(owner.opinion)}</p>
        <div class="sheet-kb-chips">
          <span class="sheet-kb-label">Base ativa:</span>
          ${owner.knowledgeBase.sources.map((src) => `<span class="sheet-kb-chip">${escapeHtml(src)}</span>`).join('')}
        </div>
      </div>

      <div class="sheet-chat-thread drawer-chat-thread" id="sheet-chat-thread" ${chatMessages.length ? '' : 'hidden'}>
        ${renderSheetChatMessages(chatMessages, owner.name)}
      </div>

      <div class="drawer-chat-composer">
        <div class="drawer-chat-status-row">
          <span class="sheet-chat-status" id="sheet-chat-status">Base auditada ativa · responde e simula cenários</span>
        </div>

        <div class="sheet-chat-prompts" id="sheet-chat-prompts">
          ${quickPrompts
            .map(
              (prompt) => `
                <button type="button" class="sheet-prompt-chip" data-agent-prompt="${escapeHtml(prompt)}">
                  ${escapeHtml(prompt)}
                </button>
              `
            )
            .join('')}
        </div>

        <form class="sheet-chat-form" id="sheet-chat-form" data-agent-id="${owner.id}" data-agent-name="${escapeHtml(owner.name)}" autocomplete="off">
          <input
            type="text"
            id="sheet-chat-input"
            class="sheet-chat-input"
            placeholder="Pergunte ou comande ${escapeHtml(owner.name)} sobre este imóvel..."
            aria-label="Perguntar para ${escapeHtml(owner.name)}"
          />
          <button type="submit" class="sheet-chat-send" id="sheet-chat-send" aria-label="Enviar pergunta">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>
          </button>
        </form>
      </div>
    </div>
  `;

  slot.innerHTML = `
    <div class="drawer-sticky-head">
      <div class="drawer-agent-row">
        <div class="sheet-agent-mascot" id="sheet-mascot-wrap" data-agent-id="${owner.id}" data-base-stance="${owner.stance}">
          ${renderDotMascot(owner.mascotId, { size: 58, stance: owner.stance, interactive: true })}
        </div>
        <div class="drawer-agent-ident">
          <div class="drawer-agent-name-row">
            <strong>${escapeHtml(owner.name)}</strong>
            <span class="drawer-agent-role">· ${escapeHtml(owner.role)}</span>
          </div>
          <span class="agent-score-pill ${stanceBadgeClass(owner.stance)}">
            <strong>${owner.score.toFixed(1)}</strong>
            <span>${escapeHtml(owner.stanceLabel)}</span>
          </span>
        </div>
      </div>

      <div class="drawer-mode-tabs" role="tablist" aria-label="Alternar entre análise e conversa">
        <button
          type="button"
          class="drawer-mode-tab ${mode === 'analise' ? 'is-active' : ''}"
          data-sheet-mode="analise"
          role="tab"
          aria-selected="${mode === 'analise'}"
        >
          Análise &amp; Simulador
        </button>
        <button
          type="button"
          class="drawer-mode-tab ${mode === 'chat' ? 'is-active' : ''}"
          data-sheet-mode="chat"
          role="tab"
          aria-selected="${mode === 'chat'}"
        >
          Conversar com ${escapeHtml(owner.name)}${chatMessages.length ? ` <span class="drawer-tab-count">${chatMessages.length}</span>` : ''}
        </button>
      </div>
    </div>

    <div class="drawer-scroll-body">
      ${mode === 'chat' ? chatPaneHtml : analysisPaneHtml}
    </div>

    <div class="today-sheet-nav">
      ${prevMeta ? `<button type="button" class="today-sheet-nav-btn" data-sheet-nav="${prevMeta.id}">← ${escapeHtml(prevMeta.label)}</button>` : '<span></span>'}
      <span class="drawer-nav-counter">${idx + 1} de ${TODAY_STORY_META.length}</span>
      ${nextMeta ? `<button type="button" class="today-sheet-nav-btn" data-sheet-nav="${nextMeta.id}">${escapeHtml(nextMeta.label)} →</button>` : '<span></span>'}
    </div>
  `;

  const nextScrollWrap = slot.querySelector('.drawer-scroll-body');
  if (nextScrollWrap) nextScrollWrap.scrollTop = prevScroll;
}

function buildStorySheetParts(storyId, ev) {
  const {
    property: p,
    neighborhood: nb,
    valuation: v,
    cash,
    incc,
    macro,
    financing: fin,
    rental,
    reforma,
    shortStay,
    lotGeoRisk,
    priceHistory,
    walkScore,
    scores,
    criteria,
    signals,
    comparables,
    affordability: aff,
    crossPortalRadar,
    cetFinancing,
    taxAnalysis,
    builderRisk,
    roomAudit,
    neighborhoodIntel,
    amenitiesProfile,
    typologyLiquidity,
  } = ev;
  const critMap = Object.fromEntries(criteria.map((c) => [c.id, c]));
  const fmtAdj = (val) => `${val > 0 ? '+' : ''}${Math.round(val * 100)}%`;
  const auditCues = p.qa?.visualAudit?.detectedCues || [];
  const ibge = nb?.ibge2022 || null;

  if (storyId === 'valuation') {
    const v2Details = [];
    if (v.fAndar) v2Details.push(`Andar ${fmtAdj(v.fAndar)}`);
    if (v.fSol) v2Details.push(`Sol ${fmtAdj(v.fSol)}`);
    if (v.fIdade) v2Details.push(`Idade ${fmtAdj(v.fIdade)}`);
    if (v.fCond) v2Details.push(`Cond/m² ${fmtAdj(v.fCond)}`);
    return {
      kicker: 'TÓPICO 01 · VALUATION HEDÔNICO V2 & RADAR CROSS-PORTAL',
      badge: `${critMap.fin.score}/10`,
      titleHtml: 'Preço, Comparáveis &amp; <span class="accent-word">Radar</span>',
      subtitleHtml: `${v.faixaLabel} (${v.diffFairPct > 0 ? '+' : ''}${v.diffFairPct}% vs justo) · Faixa estatística P25–P75: <strong>${formatBRL(v.fairP25)} – ${formatBRL(v.fairP75)}</strong>.`,
      bodyHtml: `
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;">
          <div>
            <span style="font-size:12.5px;color:var(--muted-fg);">Pedido (${formatBRL(p.pm2)}/m²)</span>
            <div class="topic-kpi">${formatBRL(p.preco)}</div>
          </div>
          <div style="text-align:right;">
            <span style="font-size:12.5px;color:var(--primary-deep);font-weight:600;">Justo hedônico</span>
            <div class="topic-kpi text-primary">${formatBRL(v.fairMid)}</div>
          </div>
        </div>
        ${renderFairPriceGauge(ev)}
        <div class="topic-metrics-grid">
          <div class="topic-metric-pill"><span>Ajuste área (${p.m2Min}m²)</span><strong>${fmtAdj(v.fArea)}</strong></div>
          <div class="topic-metric-pill"><span>Estágio (${p.ent})</span><strong>${fmtAdj(v.fEst)}</strong></div>
          <div class="topic-metric-pill"><span>Vagas (${p.vagas})</span><strong>${fmtAdj(v.fVagas)}</strong></div>
          <div class="topic-metric-pill"><span>${v2Details.length ? 'Micro-fatores v2' : 'Referência ITBI'}</span><strong>${v2Details.length ? escapeHtml(v2Details.join(' · ')) : `${formatBRL(p.itbi)}/m²`}</strong></div>
        </div>
        ${crossPortalRadar ? `
          <div class="upgrade-panel">
            <div class="upgrade-panel-head">
              <strong>Radar de Duplicidades Cross-Portal</strong>
              <span class="upgrade-pill">Dispersão até -${crossPortalRadar.spreadPct}%</span>
            </div>
            <div class="upgrade-kpi-row">
              ${crossPortalRadar.portals.map((pt) => `
                <div class="upgrade-kpi-item">
                  <span>${escapeHtml(pt.portal)}</span>
                  <strong>${formatBRL(pt.price)}</strong>
                  <small>${pt.deltaPct === 0 ? escapeHtml(pt.note) : `${pt.deltaPct}% · ${escapeHtml(pt.note)}`}</small>
                </div>
              `).join('')}
            </div>
            <p class="upgrade-note">${escapeHtml(crossPortalRadar.tip)}</p>
          </div>
        ` : ''}
        <div class="comps-box">
          <div class="comps-head">
            <span>Comparáveis reais · Micro-região ${escapeHtml(p.bairro)}</span>
            <span>${(comparables || []).length} amostras</span>
          </div>
          <table class="comps-table">
            <thead>
              <tr><th>Referência</th><th>Área</th><th>R$/m²</th><th>Status</th></tr>
            </thead>
            <tbody>
              ${(comparables || []).map((c) => `
                <tr>
                  <td><strong>${escapeHtml(c.endereco)}</strong><div style="font-size:11px;color:var(--muted-fg);">${c.distM}m · ${c.vagas}v · ${formatBRL(c.preco)}</div></td>
                  <td class="mono">${c.area}m²</td>
                  <td class="mono"><strong>${formatBRL(c.pm2)}</strong><div style="font-size:11px;color:${c.vsPropPct <= 0 ? 'var(--primary-deep)' : 'var(--muted-fg)'};">${c.vsPropPct > 0 ? '+' : ''}${c.vsPropPct}%</div></td>
                  <td><span class="comp-status-pill ${c.status === 'Anúncio ativo' ? 'comp-status-active' : ''}">${escapeHtml(c.status)}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `,
    };
  }

  if (storyId === 'caixa') {
    const fg = cetFinancing?.fgtsAmort || null;
    return {
      kicker: 'TÓPICO 02 · CONTA REAL, CET (MIP/DFI) & AMORTIZAÇÃO FGTS',
      badge: `ITBI ${(cash.itbiRate * 100).toFixed(1).replace('.', ',')}%`,
      titleHtml: 'Caixa, <span class="accent-word">CET Real</span> &amp; FGTS',
      subtitleHtml: 'Entrada líquida + ITBI + Cartório (1,35%) + Banco + Reforma — incluindo seguros obrigatórios MIP/DFI e amortização extra no prazo.',
      bodyHtml: `
        <div class="topic-kpi text-primary">${formatBRL(cash.totalCaixaHoje)}</div>
        ${renderCashBreakdownBar(cash)}
        ${incc?.active ? `
          <div class="incc-callout">
            <strong>⚠ Correção INCC na obra (+${formatBRL(incc.extraInccCost)}):</strong>
            <span>Saldo financiado corrigido a ${incc.inccAa}% a.a. (BCB) por ~${incc.monthsToKeys} meses até as chaves → saldo estimado de <strong>${formatBRL(incc.balanceAtKeys)}</strong>.</span>
          </div>
        ` : ''}
        ${cetFinancing ? `
          <div class="upgrade-panel">
            <div class="upgrade-panel-head">
              <strong>CET Real (incl. MIP/DFI) &amp; Amortização Extra com FGTS</strong>
              <span class="upgrade-pill">CET ${cetFinancing.cetAa.toFixed(2).replace('.', ',')}% a.a.</span>
            </div>
            <div class="upgrade-kpi-row">
              <div class="upgrade-kpi-item">
                <span>1ª Parcela SAC com CET</span>
                <strong>${formatBRL(cetFinancing.parcSacCet)}/mês</strong>
                <small>Nominal ${cetFinancing.nominalAa}% + MIP/DFI ${cetFinancing.mipDfiAa}% (${cetFinancing.buyerAge}a)</small>
              </div>
              ${fg ? `
                <div class="upgrade-kpi-item">
                  <span>Prazo com FGTS + 13º</span>
                  <strong>${fg.anosOriginal}a → ${fg.anosComExtra}a</strong>
                  <small>Corta ${fg.anosEconomizados} anos de dívida</small>
                </div>
                <div class="upgrade-kpi-item">
                  <span>Economia total em juros</span>
                  <strong style="color:#008a05;">${formatBRL(fg.jurosEconomizados)}</strong>
                  <small>FGTS bienal ${formatBRL(fg.fgtsBienal)} + anual ${formatBRL(fg.aporteAnual)}</small>
                </div>
              ` : ''}
            </div>
            ${fg ? `
              <div class="caco-sliders-grid">
                <label class="caco-slider-box">
                  <div class="caco-slider-top">
                    <span>Idade (seguro MIP)</span>
                    <strong id="caco-age-val">${cetFinancing.buyerAge} anos</strong>
                  </div>
                  <input type="range" id="caco-age-slider" min="24" max="60" step="1" value="${cetFinancing.buyerAge}" />
                </label>
                <label class="caco-slider-box">
                  <div class="caco-slider-top">
                    <span>FGTS a cada 2 anos</span>
                    <strong id="caco-fgts-val">${formatBRL(fg.fgtsBienal)}</strong>
                  </div>
                  <input type="range" id="caco-fgts-bienal-slider" min="0" max="80000" step="2000" value="${Math.min(80000, fg.fgtsBienal)}" />
                </label>
                <label class="caco-slider-box">
                  <div class="caco-slider-top">
                    <span>Aporte anual extra (13º)</span>
                    <strong id="caco-extra-val">${formatBRL(fg.aporteAnual)}</strong>
                  </div>
                  <input type="range" id="caco-extra-anual-slider" min="0" max="40000" step="1000" value="${Math.min(40000, fg.aporteAnual)}" />
                </label>
              </div>
            ` : ''}
          </div>
        ` : ''}
        <div class="fin-controls">
          <label class="fin-mini-field"><span>Entrada (%)</span><input type="number" id="fin-entrada" min="5" max="100" step="5" value="${cash.entradaPct}" /></label>
          <label class="fin-mini-field"><span>FGTS (R$)</span><input type="number" id="fin-fgts" min="0" step="10000" value="${cash.fgtsAplicado}" /></label>
          <label class="fin-mini-field"><span>Juros (% a.a.)</span><input type="number" id="fin-juros" min="4" max="22" step="0.1" value="${fin.jurosAa}" /></label>
          <label class="fin-mini-field"><span>Prazo (anos)</span><input type="number" id="fin-anos" min="5" max="35" step="5" value="${fin.anos}" /></label>
        </div>
        ${Array.isArray(macro?.bankRates) && macro.bankRates.length ? `
          <div class="bank-rates-row">
            <span style="font-size:11.5px;color:var(--muted-fg);font-weight:600;">Taxas SBPE (1 clique):</span>
            ${macro.bankRates.map((bk) => `
              <button type="button" class="bank-rate-chip ${Math.abs(fin.jurosAa - bk.taxaAa) < 0.06 ? 'is-active' : ''}" data-bank-rate="${bk.taxaAa}" title="${escapeHtml(bk.obs || '')}">
                ${escapeHtml(bk.banco)} ${bk.taxaAa.toFixed(2).replace('.', ',')}%
              </button>
            `).join('')}
          </div>
        ` : ''}
        <div class="fin-compare-row">
          <button type="button" class="fin-box ${fin.sistema === 'sac' ? 'is-selected' : ''}" data-sistema="sac">
            <span>Tabela SAC (1ª parc. nominal)</span>
            <strong>${formatBRL(fin.sacPrim)}/mês</strong>
            <span class="text-primary" style="font-weight:600;">Economiza ${formatBRL(fin.economiaSac)}</span>
          </button>
          <button type="button" class="fin-box ${fin.sistema === 'price' ? 'is-selected' : ''}" data-sistema="price">
            <span>Tabela Price (fixa nominal)</span>
            <strong>${formatBRL(fin.priceParc)}/mês</strong>
            <span>C/ fixo: ${formatBRL(fin.priceParc + rental.custoFixoMes)}</span>
          </button>
        </div>
      `,
    };
  }

  if (storyId === 'bolso') {
    const barWidth = aff.active && aff.rendaFamiliarMes > 0 ? Math.min(100, Math.round((aff.comprometimentoPct / 50) * 100)) : 0;
    const limitPos = Math.round((aff.limiteRendaPct / 50) * 100);
    const fillCls = aff.statusRenda === 'confortavel' ? 'pocket-fill-ok' : aff.statusRenda === 'atencao' ? 'pocket-fill-warn' : 'pocket-fill-danger';
    return {
      kicker: 'TERMÔMETRO · TETO PESSOAL DO COMPRADOR',
      badge: aff.active ? aff.headline : 'Opcional · Local',
      titleHtml: 'Cabe no <span class="accent-word">meu bolso?</span>',
      subtitleHtml: escapeHtml(aff.advice),
      bodyHtml: `
        <div class="pocket-inputs-row">
          <label class="field-box">
            <span>Renda familiar mensal (R$)</span>
            <input type="number" id="pocket-renda" min="0" step="1000" placeholder="Ex: 24000" value="${aff.rendaFamiliarMes || ''}" />
          </label>
          <label class="field-box">
            <span>Caixa disponível hoje (R$)</span>
            <input type="number" id="pocket-caixa" min="0" step="10000" placeholder="Ex: 320000" value="${aff.caixaDisponivel || ''}" />
          </label>
        </div>
        <div class="pocket-meter-box">
          <div class="pocket-bar-wrap">
            <div class="pocket-bar-track">
              <div class="pocket-bar-fill ${fillCls}" style="width:${barWidth}%;"></div>
              <div class="pocket-limit-mark" style="left:${limitPos}%;"><span class="pocket-limit-lbl">Limite ${aff.limiteRendaPct}%</span></div>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--muted-fg);">
            <span>Comprometimento real (Parcela + Cond. + IPTU)</span>
            <strong style="color:var(--fg);">${aff.rendaFamiliarMes > 0 ? `${aff.comprometimentoPct}% (${formatBRL(aff.comprometimentoMes)}/mês)` : `${formatBRL(aff.comprometimentoMes)}/mês`}</strong>
          </div>
          <div class="topic-metrics-grid">
            <div class="topic-metric-pill">
              <span>${aff.caixaDisponivel > 0 ? (aff.folgaCaixa >= 0 ? 'Folga de caixa hoje' : 'Déficit de caixa hoje') : 'Caixa necessário hoje'}</span>
              <strong style="color:${aff.caixaDisponivel > 0 ? (aff.folgaCaixa >= 0 ? 'var(--primary-deep)' : 'var(--danger)') : 'var(--fg)'};">
                ${aff.caixaDisponivel > 0 ? `${aff.folgaCaixa >= 0 ? '+' : ''}${formatBRL(aff.folgaCaixa)}` : formatBRL(aff.caixaNecessario)}
              </strong>
            </div>
            <div class="topic-metric-pill">
              <span>Preço máximo pessoal</span>
              <strong class="text-primary">${aff.personalMaxPrice !== null ? formatBRL(aff.personalMaxPrice) : 'Informe renda/caixa'}</strong>
            </div>
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
          <button type="button" class="text-link-btn" id="pocket-preset-btn">Testar com R$ 22k/mês + R$ 260k caixa</button>
          ${aff.active && aff.personalMaxPrice ? `
            <button type="button" class="btn-pill btn-pill-primary btn-sm" id="btn-apply-pocket-offer">
              Aplicar meu teto (${formatBRL(aff.personalMaxPrice)}) na Proposta →
            </button>
          ` : ''}
        </div>
      `,
    };
  }

  if (storyId === 'entorno') {
    const am = amenitiesProfile || { lifestyleScore: 8.2, totalPremiumPct: 7.5, anchorName: nb?.st || p.bairro, categories: [], summary: '' };
    return {
      kicker: 'ESPECIALISTA NINA · ESTILO DE VIDA & MAPA INTERATIVO DO ENTORNO',
      badge: `+${am.totalPremiumPct}% no m² · Nota ${am.lifestyleScore}/10`,
      titleHtml: 'Lugares ao Redor &amp; <span class="accent-word">Valorização</span>',
      subtitleHtml: escapeHtml(am.summary),
      bodyHtml: `
        <div class="upgrade-panel">
          <div class="upgrade-panel-head">
            <strong>Prêmio estrutural do entorno em ${escapeHtml(p.bairro)}</strong>
            <span class="nina-premium-badge">+${am.totalPremiumPct}% estimado no m²</span>
          </div>
          <div class="lifestyle-prefs-bar">
            <span class="lifestyle-prefs-label">Personalizar para sua rotina (recalcula a nota da Nina e o consenso):</span>
            <div class="lifestyle-prefs-chips" role="group" aria-label="Preferências de estilo de vida">
              ${LIFESTYLE_PREFS_META.map((pref) => `
                <button type="button" class="lifestyle-chip ${state.lifestylePrefs[pref.id] ? 'is-active' : ''}" data-lifestyle-pref="${pref.id}" title="${escapeHtml(pref.desc)}">
                  ${state.lifestylePrefs[pref.id] ? '✓ ' : '+ '}${escapeHtml(pref.label)}
                </button>
              `).join('')}
            </div>
          </div>
        </div>

        <div id="minimap-slot">
          ${renderNeighborhoodMiniMap(p, ev.neighborhood, state.minimapFilter, {
            amenitiesProfile: am,
            selectedIdx: state.minimapSelectedIdx,
            zoom: state.minimapZoom,
          })}
        </div>

        <div class="nina-amenities-grid">
          ${(am.categories || []).map((cat) => `
            <div class="nina-cat-card ${cat.prioritized ? 'is-priority' : ''}">
              <div class="nina-cat-head">
                <div>
                  <strong>${escapeHtml(cat.title)}${cat.prioritized ? '<span class="nina-priority-tag">Prioridade</span>' : ''}</strong>
                  <span>${escapeHtml(cat.impactLabel)}</span>
                </div>
                <span class="nina-cat-boost">+${cat.valorizacaoPct.toFixed(1).replace('.', ',')}% m²</span>
              </div>
              <div class="nina-places-list">
                ${(cat.places || []).map((pl) => `
                  <div class="nina-place-row">
                    <span>${escapeHtml(pl.name)}</span>
                    <strong>${escapeHtml(pl.time)} · ${pl.distM}m</strong>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `,
    };
  }

  if (storyId === 'yield') {
    return {
      kicker: 'TÓPICO 04 · RETORNO PÓS-IR (PF vs PJ), GANHO DE CAPITAL & BCB',
      badge: `${macro?.source === 'bcb_sgs_live' ? '✓ BCB SGS ao vivo' : 'Macro BCB'} · CDI líq. ${rental.cdiLiquidoAa.toFixed(1).replace('.', ',')}%`,
      titleHtml: 'Yield Pós-IR &amp; <span class="accent-word">PF vs Holding PJ</span>',
      subtitleHtml: `Aluguel est. ${formatBRL(rental.alugMes)}/mês → Líq. PF ${formatBRL(rental.alugLiquido)}/mês (após vacância, adm e Carnê-Leão).`,
      bodyHtml: `
        <div style="display:flex;gap:18px;align-items:baseline;flex-wrap:wrap;">
          <div class="topic-kpi">${rental.yieldLiqAa}% <span style="font-size:15px;font-weight:500;color:var(--muted-fg);">pós-IR PF</span></div>
          <span style="font-size:14px;color:var(--muted-fg);">Yield bruto ${rental.yieldBrutoAa}% a.a. · Break-even ${rental.breakEvenYears} anos</span>
        </div>
        ${taxAnalysis ? `
          <div class="upgrade-panel">
            <div class="upgrade-panel-head">
              <strong>Tributação Real: Pessoa Física vs. Holding PJ</strong>
              <span class="upgrade-pill">${escapeHtml(taxAnalysis.melhorRegime)}</span>
            </div>
            <div class="tax-compare-grid">
              <div class="upgrade-kpi-item">
                <span>Pessoa Física (Carnê-Leão)</span>
                <strong>${taxAnalysis.yieldPosIrPf}% a.a.</strong>
                <small>IR efetivo ~${taxAnalysis.irPfRatePct}% (${formatBRL(taxAnalysis.irPfMes)}/mês) → ${formatBRL(taxAnalysis.alugLiqPf)}/mês líq.</small>
              </div>
              <div class="upgrade-kpi-item">
                <span>Holding / Lucro Presumido PJ</span>
                <strong>${taxAnalysis.yieldPosIrPj}% a.a.</strong>
                <small>Alíquota fixa ${taxAnalysis.irPjRatePct}% (${formatBRL(taxAnalysis.irPjMes)}/mês) → ${formatBRL(taxAnalysis.alugLiqPj)}/mês líq.</small>
              </div>
            </div>
            <p class="upgrade-note"><strong>Ganho de capital (${taxAnalysis.ganhoCapitalRatePct}%):</strong> ${escapeHtml(taxAnalysis.isencao180Dias)}</p>
          </div>
        ` : ''}
        ${macro ? `
          <div class="macro-strip">
            <div><span>Selic (BCB)</span><strong>${Number(macro.selicAa).toFixed(2).replace('.', ',')}%</strong></div>
            <div><span>CDI líq.</span><strong>${Number(macro.cdiLiquidoAa).toFixed(2).replace('.', ',')}%</strong></div>
            <div><span>IPCA 12m</span><strong>${Number(macro.ipca12m).toFixed(2).replace('.', ',')}%</strong></div>
            <div><span>INCC 12m</span><strong>${Number(macro.incc12m).toFixed(2).replace('.', ',')}%</strong></div>
          </div>
        ` : ''}
        ${renderBuyVsRentChart(rental)}
      `,
    };
  }

  if (storyId === 'reforma') {
    return {
      kicker: 'TÓPICO 03 · REFORMA POR CÔMODO, VISION AI & INCORPORADORA',
      badge: `${critMap.arq.score}/10`,
      titleHtml: 'Reforma por Cômodo &amp; <span class="accent-word">Obra</span>',
      subtitleHtml: escapeHtml(critMap.arq.detail),
      bodyHtml: `
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;">
          <div class="topic-kpi">${formatBRL(reforma.reformaTotal)}</div>
          <span class="pill-tag">All-In ${critMap.arq.metrics[0].value} · Margem ${critMap.arq.metrics[3].value}</span>
        </div>
        ${builderRisk ? `
          <div class="upgrade-panel">
            <div class="upgrade-panel-head">
              <strong>Risco da Incorporadora / Obra · ${escapeHtml(builderRisk.builderName)}</strong>
              <span class="upgrade-pill">${escapeHtml(builderRisk.tierLabel)} (${builderRisk.score}/10)</span>
            </div>
            <p class="upgrade-note" style="margin-top:0;">${escapeHtml(builderRisk.notes)} <strong>Checklist:</strong> ${escapeHtml(builderRisk.afetaCheck)}.</p>
          </div>
        ` : ''}
        ${roomAudit?.rooms?.length ? `
          <div class="upgrade-panel">
            <div class="upgrade-panel-head">
              <strong>Estimativa por Cômodo (SINAPI / CUB-m²)</strong>
              <span class="upgrade-pill">4 ambientes</span>
            </div>
            <div class="room-audit-list">
              ${roomAudit.rooms.map((rm) => `
                <div class="room-audit-row">
                  <div class="room-audit-top">
                    <div>
                      <strong>${escapeHtml(rm.name)}</strong>
                      <span>${escapeHtml(rm.scope)}</span>
                    </div>
                    <div class="room-audit-val">
                      <strong>${formatBRL(rm.cost)}</strong>
                      <span>${rm.sharePct}%</span>
                    </div>
                  </div>
                  <div class="room-bar-track"><div class="room-bar-fill" style="width:${Math.min(100, Math.max(8, rm.sharePct))}%;"></div></div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
        <div class="reforma-photo-bar">
          <span><strong>IA Visual nas fotos:</strong> detecta luz natural, estado de acabamento e sugere itens de reforma.</span>
          <label class="itbi-csv-upload-btn" style="padding:6px 12px;">
            <input type="file" id="reforma-photo-input" accept="image/*" multiple hidden />
            <span>+ Analisar fotos</span>
          </label>
        </div>
        ${auditCues.length ? `
          <div style="padding:10px 14px;border-radius:14px;background:#f7f7f7;border:1px solid #ebebeb;font-size:12.5px;color:#484848;">
            <strong style="color:#111111;">Auditoria Visual / Texto:</strong> ${escapeHtml(auditCues.slice(0, 4).join(' · '))}
          </div>
        ` : ''}
        <div class="reforma-grid">
          ${reforma.items.map((it) => `
            <label class="reforma-item">
              <input type="checkbox" data-reforma-id="${it.id}" ${it.active ? 'checked' : ''} />
              <span style="font-weight:500;">${escapeHtml(it.label)}</span>
              <span class="reforma-cost">${formatBRL(it.cost)}</span>
            </label>
          `).join('')}
        </div>
      `,
    };
  }

  if (storyId === 'localizacao') {
    return {
      kicker: 'TÓPICO 05 · GEODADOS OFICIAIS, ALVARÁS 300M & CICLO 36M',
      badge: `Seg. ${neighborhoodIntel?.segurancaScore || nb?.seg || 76}/100 · +${neighborhoodIntel?.valorizacaoReal36mPct || 4.5}% real`,
      titleHtml: 'Geo-Risco, Alvarás &amp; <span class="accent-word">Ciclo 36m</span>',
      subtitleHtml: escapeHtml(critMap.geo.detail),
      bodyHtml: `
        ${neighborhoodIntel ? `
          <div class="upgrade-panel">
            <div class="upgrade-panel-head">
              <strong>Geodados Oficiais por Lote · ${escapeHtml(p.bairro)}</strong>
              <span class="upgrade-pill">Zoneamento ${escapeHtml(neighborhoodIntel.luos)}</span>
            </div>
            <div class="upgrade-kpi-row">
              <div class="upgrade-kpi-item">
                <span>Valorização real 36m (vs IPCA)</span>
                <strong style="color:#008a05;">+${neighborhoodIntel.valorizacaoReal36mPct}%</strong>
                <small>${escapeHtml(neighborhoodIntel.cicloLabel)}</small>
              </div>
              <div class="upgrade-kpi-item">
                <span>Segurança pública (SSP/ISP)</span>
                <strong>${neighborhoodIntel.segurancaScore}/100</strong>
                <small>${escapeHtml(neighborhoodIntel.segurancaLabel)}</small>
              </div>
              <div class="upgrade-kpi-item">
                <span>Alvarás de obra (raio 300m)</span>
                <strong>${neighborhoodIntel.alvaras300m} alvará(s)</strong>
                <small>${escapeHtml(neighborhoodIntel.floodStatus)}</small>
              </div>
            </div>
            <p class="upgrade-note"><strong>Risco de perda de vista/sol:</strong> ${escapeHtml(neighborhoodIntel.riscoPerdaVista)}</p>
          </div>
        ` : ''}
        <div id="minimap-slot">
          ${renderNeighborhoodMiniMap(p, ev.neighborhood, state.minimapFilter, {
            amenitiesProfile,
            selectedIdx: state.minimapSelectedIdx,
            zoom: state.minimapZoom,
          })}
        </div>
        ${lotGeoRisk ? `
          <div class="georisk-grid">
            <div class="georisk-pill ${lotGeoRisk.noiseLevel === 'alto' ? 'is-warn' : lotGeoRisk.noiseLevel === 'baixo' ? 'is-ok' : ''}" title="${escapeHtml(lotGeoRisk.noiseDetail)}">
              <span>Ruído viário (via arterial)</span>
              <strong>${lotGeoRisk.noiseLevel === 'alto' ? 'Alto' : lotGeoRisk.noiseLevel === 'moderado' ? 'Moderado' : 'Baixo'}${lotGeoRisk.nearestArterialM ? ` · ~${lotGeoRisk.nearestArterialM}m` : ''}</strong>
            </div>
            <div class="georisk-pill ${lotGeoRisk.verticalizationRisk === 'alto' ? 'is-warn' : 'is-ok'}" title="${escapeHtml(lotGeoRisk.verticalizationDetail)}">
              <span>Risco nova torre / vista</span>
              <strong>${lotGeoRisk.verticalizationRisk === 'alto' ? 'Alto (Eixo ZEU)' : 'Controlado'}</strong>
            </div>
            <div class="georisk-pill ${lotGeoRisk.flightCorridor ? 'is-warn' : 'is-ok'}" title="${escapeHtml(lotGeoRisk.flightCorridor || 'Fora dos cones principais de aproximação')}">
              <span>Rota aérea</span>
              <strong>${lotGeoRisk.flightCorridor ? 'Atenção (cone aéreo)' : 'Livre'}</strong>
            </div>
            <div class="georisk-pill ${lotGeoRisk.microFloodRisk === 'atencao' ? 'is-warn' : 'is-ok'}">
              <span>Micro-drenagem</span>
              <strong>${lotGeoRisk.microFloodRisk === 'atencao' ? 'Atenção hídrica' : 'Regular'}</strong>
            </div>
          </div>
        ` : ''}
        <div class="poi-list">
          ${(p.qa?.osmPois || []).slice(0, 6).map((poi) => `
            <div class="poi-row">
              <strong>${escapeHtml(poi.name)}</strong>
              <span class="mono" style="font-size:12px;color:var(--muted-fg);">${poi.distM}m · ${poi.walkMin} min a pé</span>
            </div>
          `).join('')}
        </div>
      `,
    };
  }

  if (storyId === 'condominio') {
    return {
      kicker: 'TÓPICO 06 · CUSTOS FIXOS MENSAIS',
      badge: `${critMap.cnd.score}/10`,
      titleHtml: 'Condomínio &amp; <span class="accent-word">IPTU</span>',
      subtitleHtml: escapeHtml(critMap.cnd.detail),
      bodyHtml: `
        <div class="topic-kpi">${formatBRL(rental.custoFixoMes)}<span style="font-size:16px;color:var(--muted-fg);">/mês</span></div>
        <div class="topic-metrics-grid">
          ${critMap.cnd.metrics.map((m) => `<div class="topic-metric-pill"><span>${escapeHtml(m.label)}</span><strong>${escapeHtml(m.value)}</strong></div>`).join('')}
        </div>
      `,
    };
  }

  if (storyId === 'liquidez') {
    return {
      kicker: 'TÓPICO 07 · LIQUIDEZ POR TIPOLOGIA & CENSO IBGE 2022',
      badge: `${typologyLiquidity ? `${typologyLiquidity.fitLabel} · ~${typologyLiquidity.monthsToSell}m` : `${critMap.liq.score}/10`}`,
      titleHtml: 'Liquidez &amp; <span class="accent-word">Revenda</span>',
      subtitleHtml: escapeHtml(typologyLiquidity ? typologyLiquidity.reason : critMap.liq.detail),
      bodyHtml: `
        <div class="topic-kpi">${typologyLiquidity ? `~${typologyLiquidity.monthsToSell} meses p/ venda` : scores.liquidezVelocidade}</div>
        ${typologyLiquidity ? `
          <div class="upgrade-panel">
            <div class="upgrade-panel-head">
              <strong>Liquidez Calibrada por Tipologia</strong>
              <span class="upgrade-pill">${escapeHtml(typologyLiquidity.typology)}</span>
            </div>
            <p class="upgrade-note" style="margin-top:0;">${escapeHtml(typologyLiquidity.reason)} (score de giro: <strong>${typologyLiquidity.score}/10</strong>).</p>
          </div>
        ` : ''}
        <div class="topic-metrics-grid">
          ${critMap.liq.metrics.map((m) => `<div class="topic-metric-pill"><span>${escapeHtml(m.label)}</span><strong>${escapeHtml(m.value)}</strong></div>`).join('')}
        </div>
        ${ibge ? `
          <div class="ibge-box">
            <div class="ibge-head">
              <span>Censo IBGE 2022 · ${escapeHtml(p.bairro)}</span>
              <span class="pill-tag" style="padding:3px 9px;font-size:11px;">${escapeHtml(nb.demandLabel || 'Residencial')}</span>
            </div>
            <div class="ibge-metrics">
              <div class="topic-metric-pill"><span>Renda domiciliar</span><strong>${formatBRL(ibge.rendaDomiciliarMedia)}/mês</strong></div>
              <div class="topic-metric-pill"><span>Densidade urbana</span><strong>${Number(ibge.densidadeHabKm2).toLocaleString('pt-BR')} hab/km²</strong></div>
              <div class="topic-metric-pill"><span>Domicílios 1 pessoa</span><strong>${ibge.domicilios1pPct}%</strong></div>
              <div class="topic-metric-pill"><span>Crescimento 10a</span><strong class="text-primary">+${ibge.crescimentoPop10aPct}%</strong></div>
            </div>
          </div>
        ` : ''}
      `,
    };
  }

  if (storyId === 'shortstay') {
    return {
      kicker: `TÓPICO 09 · AIRBNB / TEMPORADA · ${(shortStay.demandLabel || 'SAZONALIDADE').toUpperCase()}`,
      badge: `${critMap.abnb.score}/10`,
      titleHtml: 'Potencial <span class="accent-word">Short-Stay</span>',
      subtitleHtml: escapeHtml(critMap.abnb.detail),
      bodyHtml: `
        ${(p.qa?.docAudits || []).some((d) => d.shortStayBlocked) ? `
          <div class="confidence-boost-bar" style="background:rgba(253,229,225,0.85);border-color:rgba(201,59,43,0.28);color:var(--danger);padding:10px 14px;font-size:12.5px;">
            <strong>⚠ Atenção (Ata/Convenção):</strong> documento auditado indica proibição de Airbnb / curta temporada neste condomínio.
          </div>
        ` : ''}
        <div class="topic-kpi text-primary">${formatBRL(shortStay.liquidoMes)}<span style="font-size:15px;color:var(--muted-fg);">/mês líq.</span></div>
        <div class="topic-metrics-grid">
          ${critMap.abnb.metrics.map((m) => `<div class="topic-metric-pill"><span>${escapeHtml(m.label)}</span><strong>${escapeHtml(m.value)}</strong></div>`).join('')}
        </div>
        ${Array.isArray(shortStay.seasonality12m) && shortStay.seasonality12m.length === 12 ? `
          <div class="season-box">
            <div class="season-head">
              <span>Sazonalidade 12 meses (ocupação %)</span>
              <span style="color:var(--primary-deep);">Pico: ${escapeHtml(shortStay.peakLabel)}</span>
            </div>
            <div class="season-bars" style="height:72px;">
              ${shortStay.seasonality12m.map((m) => `
                <div class="season-col" title="${m.month}: ${m.occPct}% de ocupação estimada">
                  <div class="season-bar ${m.occPct >= shortStay.peakOccPct - 4 ? 'is-peak' : ''}" style="height:${Math.max(20, Math.round((m.occPct / 95) * 100))}%;"></div>
                  <span>${m.month}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      `,
    };
  }

  if (storyId === 'juridico') {
    return {
      kicker: 'TÓPICO 08 · DUE DILIGENCE & LEITOR DE PDF',
      badge: `${critMap.jur.score}/10`,
      titleHtml: 'Segurança <span class="accent-word">Jurídica</span>',
      subtitleHtml: escapeHtml(critMap.jur.detail),
      bodyHtml: `
        <div class="topic-metrics-grid">
          ${critMap.jur.metrics.map((m) => `<div class="topic-metric-pill"><span>${escapeHtml(m.label)}</span><strong>${escapeHtml(m.value)}</strong></div>`).join('')}
        </div>
        <div class="doc-audit-box">
          <div class="doc-actions-row">
            <label class="doc-upload-pill">
              <input type="file" id="doc-pdf-input" accept=".pdf,.txt,.md" hidden />
              <span>+ Auditar PDF (Matrícula · Ata · Memorial)</span>
            </label>
            ${(p.qa?.docAudits || []).length ? `<button type="button" class="text-link-btn" id="btn-clear-doc-audits">Limpar docs</button>` : ''}
          </div>
          <div class="doc-sample-row">
            <span style="font-size:11.5px;color:var(--muted-fg);font-weight:600;">Testar exemplo:</span>
            ${SAMPLE_DOCUMENTS.map((s) => `<button type="button" class="doc-sample-chip" data-sample-doc="${s.id}">${escapeHtml(s.label)}</button>`).join('')}
          </div>
          ${(p.qa?.docAudits || []).length ? `
            <div class="doc-findings-list">
              ${(p.qa.docAudits).flatMap((doc) =>
                (doc.findings || []).slice(0, 6).map((f) => `
                  <div class="signal-pill-card signal-${f.type}">
                    <span class="signal-dot"></span>
                    <div>
                      <strong>${escapeHtml(f.tag)}</strong>
                      <p>${escapeHtml(f.detail)}</p>
                      ${f.excerpt ? `<div class="doc-excerpt">${escapeHtml(f.excerpt)}</div>` : ''}
                    </div>
                  </div>
                `)
              ).join('')}
            </div>
          ` : '<span style="font-size:12.5px;color:var(--muted-fg);">Detecta automaticamente penhora, alienação fiduciária, rateio extra, inadimplência alta, proibição de Airbnb e entrega no contrapiso.</span>'}
        </div>
      `,
    };
  }

  if (storyId === 'negociacao') {
    return {
      kicker: 'TÓPICO 10 · RADAR DE PREÇO, RISCOS & MESA DE NEGOCIAÇÃO',
      badge: `${critMap.neg.score}/10`,
      titleHtml: 'Sinais &amp; <span class="accent-word">Negociação</span>',
      subtitleHtml: escapeHtml(critMap.neg.detail),
      bodyHtml: `
        ${priceHistory ? `
          <div class="price-history-banner">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="color:var(--primary-deep);">Radar de Preço (${priceHistory.count} ${priceHistory.count === 1 ? 'captura' : 'capturas'}${priceHistory.daysTracked > 0 ? ` · ${priceHistory.daysTracked}d` : ''})</strong>
              ${priceHistory.priceDropPct < 0 ? `<span class="comp-status-pill">${priceHistory.priceDropPct}% desde 1ª captura</span>` : ''}
            </div>
            <span style="color:var(--muted-fg);">${escapeHtml(priceHistory.motivationSignal)}</span>
          </div>
        ` : ''}
        <div class="signals-grid">
          ${signals.map((s) => `
            <div class="signal-pill-card signal-${s.type}">
              <span class="signal-dot"></span>
              <div><strong>${escapeHtml(s.tag)}</strong><p>${escapeHtml(s.detail)}</p></div>
            </div>
          `).join('')}
        </div>
        <button type="button" class="btn-pill btn-pill-primary" id="sheet-go-proposta">
          Abrir simulador de proposta (${formatBRL(ev.negotiation.anchorOffer)}) &amp; WhatsApp →
        </button>
      `,
    };
  }

  const heatmap = buildStreetHeatmap(ev.property, ev.neighborhood, state.itbiCsvRows);
  return {
    kicker: 'TÓPICO 11 · BASE REAL DE ESCRITURAS ITBI',
    badge: `Mediana ${formatBRL(heatmap.medianItbiPm2)}/m² · Spread ${heatmap.avgSpreadPct}%`,
    titleHtml: `Mapa de Calor <span class="accent-word">por Rua</span> · ${escapeHtml(p.bairro)}`,
    subtitleHtml: 'Clique nos eixos de rua abaixo para comparar o valor real escriturado no cartório (ITBI) contra o pedido — ou importe um CSV oficial da Prefeitura.',
    bodyHtml: `
      <div id="heatmap-slot">
        ${renderStreetHeatmapWidget(heatmap, state.selectedStreetIdx)}
      </div>
    `,
  };
}

function renderTabProposta(ev) {
  const neg = ev.negotiation;
  const aff = ev.affordability;
  const sim = simulateNegotiationOffer(ev, state.offerDiscountPct ?? neg.anchorDiscPct, state.buyerBudget);
  const ao = sim.affordabilityAtOffer;

  return `
    <div class="editorial-tab-layout is-two-col">
      <div class="editorial-tab-main">
        <section class="editorial-flat-section">
          <div class="editorial-sec-head">
            <span class="sticky-eyebrow-tag">Estratégia em 3 rodadas</span>
            <h2>Escolha o ponto de partida da negociação</h2>
          </div>

          <div class="rounds-grid editorial-rounds-grid">
            <div role="button" tabindex="0" class="editorial-round-card" data-jump-disc="${neg.openDiscPct}">
              <span class="round-kicker">Rodada 1 · Abertura</span>
              <div class="round-price">${formatBRL(neg.openOffer)}</div>
              <span class="round-disc-chip">-${neg.openDiscPct}% sobre o anúncio</span>
              <p>Âncora inicial firme baseada no desvio hedônico e reforma estimada.</p>
            </div>

            <div role="button" tabindex="0" class="editorial-round-card is-recommended" data-jump-disc="${neg.anchorDiscPct}">
              <span class="round-kicker is-green">Rodada 2 · Preço sugerido</span>
              <div class="round-price">${formatBRL(neg.anchorOffer)}</div>
              <span class="round-disc-chip is-green">-${neg.anchorDiscPct}% sobre o anúncio</span>
              <p>Ponto ótimo de risco/retorno onde a compra passa a compensar com folga.</p>
            </div>

            <div role="button" tabindex="0" class="editorial-round-card" data-jump-disc="${neg.maxDiscPct}">
              <span class="round-kicker">Rodada 3 · Teto máximo</span>
              <div class="round-price">${formatBRL(neg.maxOffer)}</div>
              <span class="round-disc-chip">-${neg.maxDiscPct}% sobre o anúncio</span>
              <p>Limite defensável. Acima disso, priorize comparáveis na mesma região.</p>
            </div>
          </div>
        </section>

        <section class="editorial-flat-section">
          <div class="editorial-sim-head">
            <div>
              <span class="sticky-eyebrow-tag">Simulador de proposta (-2% a +20%)</span>
              <div class="editorial-sim-price" id="sim-offer-price">${formatBRL(sim.newPrice)}</div>
              <div class="editorial-sim-sub">Preço do anúncio: ${formatBRL(ev.property.preco)}</div>
            </div>
            <div class="editorial-sim-right">
              <strong class="editorial-sim-disc" id="sim-disc-label">${sim.discountPct >= 0 ? `-${sim.discountPct.toFixed(1)}%` : `+${Math.abs(sim.discountPct).toFixed(1)}%`}</strong>
              <span id="sim-savings-label">Economia direta: ${formatBRL(sim.directSavings)}</span>
              ${aff.active && aff.personalMaxPrice ? `
                <button type="button" class="home-rec-pill is-active" data-jump-disc="${aff.sliderTargetDiscountPct}">
                  Meu teto (${formatBRL(aff.personalMaxPrice)})
                </button>
              ` : ''}
            </div>
          </div>

          ${ao && ao.active ? `
            <div id="sim-pocket-banner" class="editorial-pocket-banner ${ao.fitsPocket ? 'is-fit' : 'is-tight'}">
              <strong>${ao.fitsPocket ? '✓ Essa oferta cabe no seu bolso:' : '⚠ Essa oferta ainda aperta seu orçamento:'}</strong>
              <span>${ao.rendaFamiliarMes > 0 ? `${ao.comprometimentoPct}% da renda` : ''}${ao.rendaFamiliarMes > 0 && ao.caixaDisponivel > 0 ? ' · ' : ''}${ao.caixaDisponivel > 0 ? `${ao.folgaCaixa >= 0 ? `folga de ${formatBRL(ao.folgaCaixa)}` : `déficit de ${formatBRL(Math.abs(ao.folgaCaixa))}`} no caixa` : ''}</span>
            </div>
          ` : ''}

          <input type="range" id="offer-slider" class="offer-slider" min="-2" max="20" step="0.5" value="${sim.discountPct}" />

          <div class="sim-kpis editorial-sim-kpis">
            <div class="editorial-kpi-box"><span>Nova nota</span><strong id="sim-new-score">${sim.newScore}/10 (${sim.scoreBoost >= 0 ? '+' : ''}${sim.scoreBoost})</strong></div>
            <div class="editorial-kpi-box"><span>Novo R$/m² vs bairro</span><strong id="sim-new-pm2">${formatBRL(sim.newPm2)}/m² (${sim.newDelta > 0 ? '+' : ''}${sim.newDelta}%)</strong></div>
            <div class="editorial-kpi-box"><span>Parcela + Fixo/mês</span><strong id="sim-monthly">${formatBRL(sim.newMonthlyTotal)}/mês</strong></div>
            <div class="editorial-kpi-box"><span>Economia em juros</span><strong id="sim-lifetime">${formatBRL(sim.interestSavingsLifetime)}</strong></div>
          </div>
        </section>
      </div>

      <aside class="sticky-offer-rail" aria-label="Mensagem pronta para enviar no WhatsApp">
        <div class="sticky-offer-card">
          <div class="editorial-sec-head" style="margin:0;">
            <span class="sticky-eyebrow-tag">Pronto para enviar</span>
            <h3 style="margin:4px 0 0;font-size:18px;font-weight:650;color:#111111;">Proposta para WhatsApp</h3>
          </div>
          <p style="margin:0;font-size:13px;line-height:1.45;color:#6a6a6a;">
            Texto atualizado automaticamente com o valor do simulador e os comparáveis reais da região.
          </p>
          <textarea id="whatsapp-box" class="whatsapp-textarea editorial-wa-box">${escapeHtml(sim.whatsappText)}</textarea>
          <button type="button" class="btn-pill btn-pill-primary" id="btn-copy-whatsapp" style="width:100%;">
            Copiar mensagem para WhatsApp →
          </button>
        </div>
      </aside>
    </div>
  `;
}

function updateCompareBadge() {
  const b = document.getElementById('compare-count-badge');
  if (b) b.textContent = String(state.compareList.length);
}

function addPropertyToCompare(prop) {
  const key = propertyStorageKey(prop);
  if (state.compareList.some((c) => propertyStorageKey(c) === key)) { showToast('Este imóvel já está no comparador.'); return; }
  state.compareList = state.compareList.length >= 3 ? [state.compareList[0], state.compareList[1], prop] : [...state.compareList, prop];
  updateCompareBadge();
  showToast(`Adicionado ao comparador (${state.compareList.length}/3).`);
  if (state.activeTab === 'comparar') renderResultBody();
}

function renderTabComparar() {
  const evals = state.compareList.map((p) => evaluateProperty(p, {
    goal: state.goal,
    ...state.finOptions,
    macro: state.macro,
    lifestylePrefs: state.lifestylePrefs,
  }));
  const cmp = compareEvaluations(evals);
  const councilCmp = compareWithAgentCouncil(evals);
  const councils = evals.map((e) => evaluateAgentCouncil(e));
  const maxVotes = councilCmp.tally.length ? Math.max(...councilCmp.tally) : 0;
  const suggestions = CATALOG_PROPERTIES.filter((c) => !state.compareList.some((x) => propertyStorageKey(x) === propertyStorageKey(c))).slice(0, 3);

  const rows = [
    { label: 'Preço do anúncio', key: 'preco', fmt: (e) => formatBRL(e.property.preco) },
    { label: 'Preço sugerido (Veredito)', key: 'alvo', fmt: (e) => formatBRL(e.negotiation.anchorOffer) },
    { label: 'R$/m² pedido', key: 'pm2', fmt: (e) => `${formatBRL(e.property.pm2)}/m² (${e.property.delta > 0 ? '+' : ''}${e.property.delta}%)` },
    { label: 'Caixa necessário hoje', key: 'caixaHoje', fmt: (e) => formatBRL(e.cash.totalCaixaHoje) },
    { label: 'Custo mensal total', key: 'custoMensal', fmt: (e) => `${formatBRL(e.rental.custoMensalTotal)}/mês` },
    { label: 'Condomínio + IPTU', key: 'fixoMes', fmt: (e) => `${formatBRL(e.rental.custoFixoMes)}/mês` },
    { label: 'Yield pós-IR (PF)', key: 'yieldLiq', fmt: (e) => `${e.taxAnalysis?.yieldPosIrPf ?? e.rental.yieldLiqAa}% a.a.` },
    { label: 'Nota · Para Morar', key: 'score', fmt: (_e, idx) => `★ ${councils[idx].consensusMoradia.toFixed(1)}/10` },
    { label: 'Nota · Para Investir', key: 'scoreInv', fmt: (_e, idx) => `★ ${councils[idx].consensusInvestimento.toFixed(1)}/10` },
  ];

  const councilVotesHtml = evals.length > 1
    ? `
      <section class="compare-council-card editorial-clean-card" aria-label="Voto dos 7 Especialistas">
        <div class="roundtable-head">
          <div>
            <h2>Voto dos 7 Especialistas</h2>
            <p>Veja qual imóvel cada especialista escolhe na comparação direta.</p>
          </div>
          <div class="compare-tally-row">
            ${evals.map((e, idx) => `
              <span class="compare-tally-pill ${councilCmp.tally[idx] === maxVotes && maxVotes > 0 ? 'is-leader' : ''}">
                ${escapeHtml(cleanPlaceText(e.property.bairro))} · ${councilCmp.tally[idx]} voto${councilCmp.tally[idx] === 1 ? '' : 's'}
              </span>
            `).join('')}
          </div>
        </div>
        <div class="compare-votes-grid">
          ${councilCmp.agentVotes.map((v) => `
            <div class="compare-vote-row">
              <div class="compare-vote-agent">
                ${renderDotMascot(v.mascotId, { size: 44, stance: v.stances[v.winnerIdx] })}
                <div>
                  <strong>${escapeHtml(v.name)}</strong>
                  <span>${escapeHtml(v.role)}</span>
                </div>
              </div>
              <div class="compare-vote-pick">
                <strong>${v.tied ? 'Empate técnico' : `Vota em ${escapeHtml(cleanPlaceText(v.winnerPropName))}`}</strong>
                <span>${v.scores.map((sc) => sc.toFixed(1)).join(' vs ')} · ${escapeHtml(v.winnerMetric)}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    `
    : `
      <section class="compare-council-card editorial-clean-card">
        <div class="roundtable-head">
          <div>
            <h2>Voto dos 7 Especialistas</h2>
            <p>Adicione pelo menos 1 imóvel acima para ver os 7 especialistas votarem lado a lado no vencedor.</p>
          </div>
        </div>
      </section>
    `;

  return `
    <div class="editorial-tab-layout">
      <section class="editorial-clean-card">
        <div class="editorial-sec-head" style="margin-bottom:14px;">
          <span class="sticky-eyebrow-tag">Comparador lado a lado (${evals.length}/3)</span>
          <h2>Qual imóvel entrega mais valor?</h2>
        </div>
        <form id="compare-url-form" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
          <input type="text" id="compare-url-input" class="url-input" style="background:#f3f3f3;border:1.5px solid transparent;border-radius:100px;padding:11px 18px;flex:1;min-width:240px;" placeholder="Cole outra URL para comparar..." required />
          <button type="submit" class="btn-pill btn-pill-primary btn-sm">+ Adicionar URL</button>
        </form>
        ${suggestions.length ? `
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:13px;color:#6a6a6a;">Adicionar em 1 clique:</span>
            ${suggestions.map((s) => `<button type="button" class="home-rec-pill" data-quick-compare-id="${escapeHtml(s.qa.id)}">+ ${escapeHtml(s.bairro)} (${formatBRL(s.preco)})</button>`).join('')}
          </div>
        ` : ''}
      </section>

      ${councilVotesHtml}

      <div class="compare-table-wrap editorial-clean-table">
        <table class="compare-table">
          <thead>
            <tr>
              <th>Métrica</th>
              ${evals.map((e, idx) => `
                <th>
                  ${cmp.winnerIndex === idx && evals.length > 1 ? `<span class="compare-winner-badge">MELHOR VALOR</span><br/>` : ''}
                  <strong style="color:#111111;">${escapeHtml(cleanPlaceText(e.property.nome))}</strong><br/>
                  <span style="font-size:12.5px;color:#6a6a6a;">${escapeHtml(cleanPlaceText(e.property.bairro))} · ${e.property.m2Min}m²</span>
                  ${evals.length > 1 ? `<br/><button type="button" class="text-link-btn" data-remove-compare="${idx}" style="font-size:12px;">Remover</button>` : ''}
                </th>
              `).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td>${r.label}</td>
                ${evals.map((e, idx) => `<td class="${evals.length > 1 && cmp.metricWinners[r.key] === idx ? 'compare-best-cell' : ''}">${r.fmt(e, idx)}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderTabVisita(ev) {
  const key = propertyStorageKey(ev.property);
  const savedChecks = loadJSON(STORAGE_KEYS.checklist, {})[key] || {};
  const savedNotes = loadJSON(STORAGE_KEYS.notes, {})[key] || '';
  const items = buildVisitChecklist(ev);
  const doneCount = items.filter((it) => savedChecks[it.id]).length;

  return `
    <div class="editorial-tab-layout is-two-col">
      <section class="editorial-clean-card">
        <div class="card-top-row" style="margin-bottom:16px;">
          <div class="editorial-sec-head" style="margin:0;">
            <span class="sticky-eyebrow-tag">Checklist presencial adaptado</span>
            <h2>O que conferir na visita</h2>
          </div>
          <span class="sticky-score-badge">${doneCount}/${items.length}</span>
        </div>

        <div class="checklist-list">
          ${items.map((it) => {
            const checked = Boolean(savedChecks[it.id]);
            return `
              <label class="checklist-item editorial-check-item ${checked ? 'is-done' : ''}">
                <input type="checkbox" data-visit-check="${it.id}" ${checked ? 'checked' : ''} />
                <div>
                  <span style="font-size:11px;font-weight:700;color:#6a6a6a;text-transform:uppercase;letter-spacing:0.04em;">${escapeHtml(it.cat)}</span>
                  <div class="check-text" style="margin-top:3px;font-size:14.5px;color:#111111;">${escapeHtml(it.label)}</div>
                </div>
              </label>
            `;
          }).join('')}
        </div>
      </section>

      <aside class="sticky-offer-rail" aria-label="Anotações de visita e dossiê PDF">
        <div class="sticky-offer-card">
          <div class="editorial-sec-head" style="margin:0;">
            <span class="sticky-eyebrow-tag">Anotações de campo</span>
            <h3 style="margin:4px 0 0;font-size:18px;font-weight:650;color:#111111;">Observações para o dossiê</h3>
          </div>
          <p style="margin:0;font-size:13px;line-height:1.45;color:#6a6a6a;">
            Salvo automaticamente neste imóvel e incluído ao exportar o Dossiê Executivo PDF.
          </p>
          <textarea id="visit-notes" class="whatsapp-textarea editorial-wa-box" style="min-height:180px;" placeholder="Sol da manhã, ruído na rua, portaria, abertura do proprietário...">${escapeHtml(savedNotes)}</textarea>
          <button type="button" class="btn-pill btn-pill-primary" id="btn-print-from-visit" style="width:100%;">
            Baixar Dossiê PDF
          </button>
        </div>
      </aside>
    </div>
  `;
}

function bindDynamicTabEvents() {
  const ev = state.currentEval;
  if (!ev) return;

  const goProposta = () => {
    closeStorySheet();
    state.activeTab = 'proposta';
    syncResultTabs();
    renderResultBody();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const heroGoBtn = document.getElementById('hero-go-proposta');
  if (heroGoBtn) heroGoBtn.onclick = goProposta;
  const stickyGoBtn = document.getElementById('sticky-go-proposta');
  if (stickyGoBtn) stickyGoBtn.onclick = goProposta;
  const mobileGoBtn = document.getElementById('mobile-go-proposta');
  if (mobileGoBtn) mobileGoBtn.onclick = goProposta;
  const stickyPdfBtn = document.getElementById('sticky-download-pdf');
  if (stickyPdfBtn) stickyPdfBtn.onclick = downloadExecutiveDossierPdf;
  const cardGoBtn = document.getElementById('card-go-proposta');
  if (cardGoBtn) cardGoBtn.onclick = (e) => { e.stopPropagation(); goProposta(); };
  const sheetGoBtn = document.getElementById('sheet-go-proposta');
  if (sheetGoBtn) sheetGoBtn.onclick = goProposta;
  const boostPasteBtn = document.getElementById('btn-hero-boost-paste');
  if (boostPasteBtn) boostPasteBtn.onclick = () => openPasteModal(true);
  const favBtn = document.getElementById('btn-toggle-favorite');
  if (favBtn) favBtn.onclick = () => toggleFavorite(ev.property);
  const shareTopBtn = document.getElementById('btn-share-from-header');
  if (shareTopBtn) shareTopBtn.onclick = shareCurrentAnalysis;

  const traceToggleBtn = document.getElementById('btn-toggle-trace');
  if (traceToggleBtn) {
    traceToggleBtn.onclick = () => {
      state.traceExpanded = !state.traceExpanded;
      const listEl = document.getElementById('agent-trace-list');
      const shell = traceToggleBtn.closest('.agent-trace-shell');
      const chev = traceToggleBtn.querySelector('.trace-chevron');
      if (listEl) listEl.hidden = !state.traceExpanded;
      if (shell) shell.classList.toggle('is-open', state.traceExpanded);
      traceToggleBtn.setAttribute('aria-expanded', String(state.traceExpanded));
      if (chev) chev.textContent = state.traceExpanded ? 'Ocultar ▴' : 'Ver execução ▾';
    };
  }
  const inlineMemBtn = document.getElementById('btn-open-memory-inline');
  if (inlineMemBtn) inlineMemBtn.onclick = openMemoryModal;

  // Specialist Cards — open drawer in Análise mode
  document.querySelectorAll('[data-open-story]').forEach((card) => {
    const storyId = card.getAttribute('data-open-story');
    if (!storyId) return;
    card.onclick = (e) => {
      const interactive = e.target.closest('button, a, input, label, select, textarea');
      if (interactive && interactive !== card) return;
      openStorySheet(storyId, { mode: 'analise' });
    };
    if (card.tagName !== 'BUTTON') {
      card.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openStorySheet(storyId, { mode: 'analise' });
        }
      };
    }
  });

  // Direct "Conversar" pill on specialist cards — open drawer directly in Chat tab
  document.querySelectorAll('[data-open-chat]').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const storyId = btn.getAttribute('data-open-chat');
      if (storyId) openStorySheet(storyId, { mode: 'chat' });
    };
  });

  // Story Sheet prev/next chapter navigation & sub-topic pills
  document.querySelectorAll('[data-sheet-nav]').forEach((btn) => {
    btn.onclick = () => {
      const targetId = btn.getAttribute('data-sheet-nav');
      if (targetId) openStorySheet(targetId, { mode: 'analise' });
    };
  });

  // Right-Hand Slide-Over Drawer 2-tab switcher (Análise & Simulador | Conversar)
  document.querySelectorAll('[data-sheet-mode]').forEach((tabBtn) => {
    tabBtn.onclick = () => {
      const nextMode = tabBtn.getAttribute('data-sheet-mode');
      if (!nextMode || nextMode === state.sheetMode) return;
      state.sheetMode = nextMode === 'chat' ? 'chat' : 'analise';
      renderActiveStorySheet(ev, { preserveScroll: false });
      bindDynamicTabEvents();
      if (state.sheetMode === 'chat') {
        setTimeout(() => document.getElementById('sheet-chat-input')?.focus(), 40);
      }
    };
  });

  // Live Grounded Chat with the active 3D Specialist (Wobnimo listening -> thinking -> speaking + Tool-Calling)
  const chatForm = document.getElementById('sheet-chat-form');
  const chatInput = document.getElementById('sheet-chat-input');
  const chatThread = document.getElementById('sheet-chat-thread');
  const chatStatus = document.getElementById('sheet-chat-status');
  const chatSend = document.getElementById('sheet-chat-send');
  const mascotWrap = document.getElementById('sheet-mascot-wrap');

  const setSheetMascotState = (wobState, statusText) => {
    const wobEl = mascotWrap?.querySelector('wobnimo-mascot');
    if (wobEl && wobState) wobEl.setAttribute('state', wobState);
    if (chatStatus && statusText) chatStatus.textContent = statusText;
  };

  const resetSheetMascotMood = () => {
    const baseStance = mascotWrap?.getAttribute('data-base-stance') || 'aprova';
    setSheetMascotState(stanceToWobnimoState(baseStance), 'Base auditada ativa');
  };

  const sendSpecialistQuestion = async (rawQuestion) => {
    const question = String(rawQuestion || '').trim();
    if (!question || !chatForm) return;
    const agentId = chatForm.getAttribute('data-agent-id') || 'val';
    const agentName = chatForm.getAttribute('data-agent-name') || 'Especialista';
    const key = agentChatKey(ev.property, agentId);
    const list = state.agentChats[key] ? [...state.agentChats[key]] : [];

    list.push({ role: 'user', content: question });
    state.agentChats[key] = list;

    if (chatInput) chatInput.value = '';
    if (chatSend) chatSend.disabled = true;

    // Check if the user issued an executable tool command
    const toolCmd = parseAgentActionCommand(question, ev);
    if (toolCmd) {
      executeAgentToolCommand(toolCmd);
      list.push({
        role: 'assistant',
        content: `✓ ${toolCmd.summary}`,
        engine: 'tool_action',
        sources: [`${toolCmd.toolName}()`],
      });
      state.agentChats[key] = list;
      recomputeAndRenderResult();
      setSheetMascotState('happy', `${toolCmd.agentName} executou a simulação!`);
      return;
    }

    if (chatThread) {
      chatThread.hidden = false;
      chatThread.innerHTML =
        renderSheetChatMessages(list, agentName) +
        `<div class="sheet-msg is-agent is-typing"><div class="sheet-msg-bubble">${escapeHtml(agentName)} está consultando a base de conhecimento...</div></div>`;
      chatThread.scrollTop = chatThread.scrollHeight;
    }

    if (state.sheetSpeakTimer) {
      clearTimeout(state.sheetSpeakTimer);
      state.sheetSpeakTimer = null;
    }
    setSheetMascotState('thinking', `${agentName} pensando...`);

    const minDelay = new Promise((r) => setTimeout(r, 380));
    const [result] = await Promise.all([
      askSpecialistAgent({
        agentId,
        message: question,
        ev,
        history: list.slice(0, -1),
        buyerBudget: state.buyerBudget,
        macro: state.macro,
      }),
      minDelay,
    ]);

    list.push({
      role: 'assistant',
      content: result.reply,
      engine: result.engine,
      sources: result.sources,
    });
    state.agentChats[key] = list;

    if (chatThread) {
      chatThread.hidden = false;
      chatThread.innerHTML = renderSheetChatMessages(list, agentName);
      chatThread.scrollTop = chatThread.scrollHeight;
    }
    if (chatSend) chatSend.disabled = false;

    setSheetMascotState('speaking', `${agentName} respondendo...`);
    state.sheetSpeakTimer = setTimeout(() => {
      resetSheetMascotMood();
    }, 2600);
  };

  if (chatInput) {
    chatInput.onfocus = () => setSheetMascotState('listening', 'Ouvindo sua pergunta...');
    chatInput.oninput = () => {
      if (chatInput.value.trim()) setSheetMascotState('listening', 'Ouvindo sua pergunta...');
      else resetSheetMascotMood();
    };
    chatInput.onblur = () => {
      if (!chatSend?.disabled && !state.sheetSpeakTimer) resetSheetMascotMood();
    };
  }

  if (chatForm) {
    chatForm.onsubmit = (e) => {
      e.preventDefault();
      sendSpecialistQuestion(chatInput?.value);
    };
  }

  document.querySelectorAll('[data-agent-prompt]').forEach((chip) => {
    chip.onclick = () => {
      const q = chip.getAttribute('data-agent-prompt');
      if (q) sendSpecialistQuestion(q);
    };
  });

  // Buyer Pocket Thermometer inputs & 1-click preset / jump to Proposta
  const handlePocketChange = () => {
    const renda = Math.max(0, Number(document.getElementById('pocket-renda')?.value) || 0);
    const caixa = Math.max(0, Number(document.getElementById('pocket-caixa')?.value) || 0);
    state.buyerBudget = { ...state.buyerBudget, rendaFamiliarMes: renda, caixaDisponivel: caixa };
    saveJSON(STORAGE_KEYS.budget, state.buyerBudget);
    syncMemoryBadge();
    recomputeAndRenderResult();
  };
  const pocketRenda = document.getElementById('pocket-renda');
  if (pocketRenda) pocketRenda.onchange = handlePocketChange;
  const pocketCaixa = document.getElementById('pocket-caixa');
  if (pocketCaixa) pocketCaixa.onchange = handlePocketChange;
  const pocketPreset = document.getElementById('pocket-preset-btn');
  if (pocketPreset) {
    pocketPreset.onclick = () => {
      state.buyerBudget = { ...state.buyerBudget, rendaFamiliarMes: 22000, caixaDisponivel: 260000 };
      saveJSON(STORAGE_KEYS.budget, state.buyerBudget);
      syncMemoryBadge();
      recomputeAndRenderResult();
      showToast('Simulação pessoal aplicada (R$ 22k/mês + R$ 260k caixa).');
    };
  }
  const applyPocketBtn = document.getElementById('btn-apply-pocket-offer');
  if (applyPocketBtn) {
    applyPocketBtn.onclick = () => {
      closeStorySheet();
      state.offerDiscountPct = ev.affordability.sliderTargetDiscountPct;
      state.activeTab = 'proposta';
      syncResultTabs();
      renderResultBody();
      showToast(`Proposta ajustada para o seu teto pessoal (${formatBRL(ev.affordability.personalMaxPrice)}).`);
    };
  }

  // Pillar 2 — Council Roundtable + Natural-Language UI Tool-Calling
  const rtForm = document.getElementById('roundtable-form');
  const rtInput = document.getElementById('roundtable-input');
  const rtThread = document.getElementById('roundtable-thread');
  const rtStatus = document.getElementById('roundtable-status');
  const rtSubmit = document.getElementById('roundtable-submit');

  const runRoundtableQuestion = async (rawQ) => {
    const question = String(rawQ || '').trim();
    if (!question || !rtThread) return;
    if (rtInput) rtInput.value = '';
    if (rtSubmit) rtSubmit.disabled = true;

    const key = propertyStorageKey(ev.property);
    const toolCmd = parseAgentActionCommand(question, ev);
    if (toolCmd) {
      const updatedEv = executeAgentToolCommand(toolCmd) || state.currentEval;
      const councilNow = evaluateAgentCouncil(updatedEv);
      const actor = councilNow.agents.find((a) => a.id === toolCmd.agentId) || councilNow.agents[0];
      state.roundtableByProp[key] = {
        ok: true,
        question,
        toolAction: toolCmd,
        turns: [
          {
            agentId: actor.id,
            agentName: actor.name,
            mascotId: actor.mascotId,
            role: actor.role,
            score: actor.score,
            stance: actor.stance,
            stanceLabel: actor.stanceLabel,
            reply: `${toolCmd.summary} ${actor.opinion}`,
          },
        ],
        synthesis: toolCmd.offerPatch
          ? 'Proposta atualizada! Clique na aba Proposta ou em "Montar proposta →" para copiar a mensagem do WhatsApp.'
          : 'Todos os números da tela (caixa, parcelas, notas Moradia/Investir e micro-gráficos) foram recalculados em tempo real.',
      };
      renderResultBody();
      return;
    }

    if (rtStatus) rtStatus.textContent = 'Conselho debatendo...';
    rtThread.hidden = false;
    rtThread.innerHTML = `
      <div class="roundtable-question-pill">${escapeHtml(question)}</div>
      <div class="roundtable-turn"><div class="roundtable-turn-body"><p style="color:#6a6a6a;font-style:italic;">Convocando os especialistas relevantes para a Mesa Redonda...</p></div></div>
    `;

    const result = await askCouncilRoundtable({
      message: question,
      ev,
      buyerBudget: state.buyerBudget,
      macro: state.macro,
    });

    state.roundtableByProp[key] = result;

    // Staggered reveal with live 3D Wobnimo speaking animation per specialist
    rtThread.innerHTML = `<div class="roundtable-question-pill">${escapeHtml(result.question)}</div>`;
    for (let i = 0; i < result.turns.length; i += 1) {
      const t = result.turns[i];
      if (rtStatus) rtStatus.textContent = `${t.agentName} (${t.role}) falando...`;
      const turnEl = document.createElement('div');
      turnEl.className = 'roundtable-turn';
      turnEl.innerHTML = `
        <div class="roundtable-turn-mascot">
          ${renderDotMascot(t.mascotId, { size: 46, wobnimoState: 'speaking' })}
        </div>
        <div class="roundtable-turn-body">
          <div class="roundtable-turn-head">
            <div><strong>${escapeHtml(t.agentName)}</strong><span class="rt-role"> · ${escapeHtml(t.role)}</span></div>
            <span class="agent-score-pill ${stanceBadgeClass(t.stance)}" style="padding:2px 8px;font-size:11.5px;">
              <strong>${Number(t.score).toFixed(1)}</strong>
              <span>${escapeHtml(t.stanceLabel)}</span>
            </span>
          </div>
          <p>${escapeHtml(t.reply)}</p>
        </div>
      `;
      rtThread.appendChild(turnEl);
      await new Promise((r) => setTimeout(r, 320));
      const wob = turnEl.querySelector('wobnimo-mascot');
      if (wob) wob.setAttribute('state', stanceToWobnimoState(t.stance));
    }

    if (result.synthesis) {
      const synEl = document.createElement('div');
      synEl.className = 'roundtable-synthesis';
      synEl.innerHTML = `<span>${escapeHtml(result.synthesis)}</span>`;
      rtThread.appendChild(synEl);
    }
    if (rtStatus) rtStatus.textContent = `${result.turns.length} especialistas debateram`;
    if (rtSubmit) rtSubmit.disabled = false;
  };

  if (rtForm) {
    rtForm.onsubmit = (e) => {
      e.preventDefault();
      runRoundtableQuestion(rtInput?.value);
    };
  }
  document.querySelectorAll('[data-roundtable-prompt]').forEach((btn) => {
    btn.onclick = () => {
      const q = btn.getAttribute('data-roundtable-prompt');
      if (q) runRoundtableQuestion(q);
    };
  });
  const divDebateBtn = document.getElementById('btn-debate-divergence');
  if (divDebateBtn) {
    divDebateBtn.onclick = () => {
      const q = divDebateBtn.getAttribute('data-divergence-q');
      document.getElementById('roundtable-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (q) runRoundtableQuestion(q);
    };
  }

  // Pillar 3A — Nina Personalizable Lifestyle Profile Chips
  document.querySelectorAll('[data-lifestyle-pref]').forEach((chip) => {
    chip.onclick = () => {
      const prefId = chip.getAttribute('data-lifestyle-pref');
      if (!prefId) return;
      state.lifestylePrefs = {
        ...state.lifestylePrefs,
        [prefId]: !state.lifestylePrefs[prefId],
      };
      saveJSON(STORAGE_KEYS.lifestyle, state.lifestylePrefs);
      recomputeAndRenderResult();
    };
  });

  // Pillar 3B — Caco Live CET (Age) & FGTS/Annual Amortization Sliders
  const ageSlider = document.getElementById('caco-age-slider');
  const fgtsBienalSlider = document.getElementById('caco-fgts-bienal-slider');
  const extraAnualSlider = document.getElementById('caco-extra-anual-slider');
  if (ageSlider) {
    ageSlider.oninput = () => {
      const lbl = document.getElementById('caco-age-val');
      if (lbl) lbl.textContent = `${ageSlider.value} anos`;
    };
    ageSlider.onchange = () => {
      state.finOptions.buyerAge = Number(ageSlider.value) || 35;
      recomputeAndRenderResult();
    };
  }
  if (fgtsBienalSlider) {
    fgtsBienalSlider.oninput = () => {
      const lbl = document.getElementById('caco-fgts-val');
      if (lbl) lbl.textContent = formatBRL(Number(fgtsBienalSlider.value) || 0);
    };
    fgtsBienalSlider.onchange = () => {
      state.finOptions.fgtsBienal = Math.max(0, Number(fgtsBienalSlider.value) || 0);
      recomputeAndRenderResult();
    };
  }
  if (extraAnualSlider) {
    extraAnualSlider.oninput = () => {
      const lbl = document.getElementById('caco-extra-val');
      if (lbl) lbl.textContent = formatBRL(Number(extraAnualSlider.value) || 0);
    };
    extraAnualSlider.onchange = () => {
      state.finOptions.aporteAnual = Math.max(0, Number(extraAnualSlider.value) || 0);
      recomputeAndRenderResult();
    };
  }

  // Pillar 1 — Interactive Neighborhood Map (Category Filters, Zoom, Drag-to-Pan & Pin Cards)
  const bindMiniMapInside = () => {
    const slot = document.getElementById('minimap-slot');
    if (!slot) return;
    const rerenderMap = () => {
      slot.innerHTML = renderNeighborhoodMiniMap(ev.property, ev.neighborhood, state.minimapFilter, {
        amenitiesProfile: ev.amenitiesProfile,
        selectedIdx: state.minimapSelectedIdx,
        zoom: state.minimapZoom,
      });
      bindMiniMapInside();
    };

    slot.querySelectorAll('[data-minimap-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.minimapFilter = btn.getAttribute('data-minimap-filter') || 'todos';
        state.minimapSelectedIdx = 0;
        rerenderMap();
      });
    });

    slot.querySelector('[data-map-zoom-in]')?.addEventListener('click', () => {
      state.minimapZoom = Math.min(1.85, Number((state.minimapZoom + 0.2).toFixed(2)));
      rerenderMap();
    });
    slot.querySelector('[data-map-zoom-out]')?.addEventListener('click', () => {
      state.minimapZoom = Math.max(0.85, Number((state.minimapZoom - 0.2).toFixed(2)));
      rerenderMap();
    });
    slot.querySelector('[data-map-reset]')?.addEventListener('click', () => {
      state.minimapZoom = 1;
      state.minimapSelectedIdx = 0;
      rerenderMap();
    });

    // Drag-to-pan on SVG map viewport
    const svgEl = slot.querySelector('[data-map-svg]');
    const vpEl = slot.querySelector('[data-map-viewport]');
    if (svgEl && vpEl) {
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let panX = 0;
      let panY = 0;
      const cx = 270;
      const cy = 159;
      const applyTransform = () => {
        vpEl.setAttribute(
          'transform',
          `translate(${(cx + panX).toFixed(1)} ${(cy + panY).toFixed(1)}) scale(${state.minimapZoom}) translate(${-cx} ${-cy})`
        );
      };
      svgEl.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.minimap-pin')) return;
        dragging = true;
        startX = e.clientX - panX;
        startY = e.clientY - panY;
        svgEl.classList.add('is-dragging');
      });
      svgEl.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        panX = Math.max(-110, Math.min(110, e.clientX - startX));
        panY = Math.max(-80, Math.min(80, e.clientY - startY));
        applyTransform();
      });
      const endDrag = () => {
        dragging = false;
        svgEl.classList.remove('is-dragging');
      };
      svgEl.addEventListener('pointerup', endDrag);
      svgEl.addEventListener('pointerleave', endDrag);
    }

    const hudName = slot.querySelector('[data-minimap-hud-name]');
    const hudCat = slot.querySelector('[data-minimap-hud-cat]');
    const hudTxt = slot.querySelector('[data-minimap-hud-text]');
    slot.querySelectorAll('.minimap-pin').forEach((pin) => {
      const updateHud = () => {
        if (hudName) hudName.textContent = pin.getAttribute('data-poi-name') || '';
        if (hudCat) hudCat.textContent = pin.getAttribute('data-poi-cat') || 'Entorno';
        if (hudTxt) hudTxt.textContent = pin.getAttribute('data-poi-meta') || '';
      };
      pin.addEventListener('mouseenter', updateHud);
      pin.addEventListener('click', () => {
        state.minimapSelectedIdx = Number(pin.getAttribute('data-poi-idx')) || 0;
        rerenderMap();
      });
    });
  };
  bindMiniMapInside();

  // Street ITBI Heatmap interactive corridors + Prefeitura CSV import
  const bindHeatmapInside = () => {
    const slot = document.getElementById('heatmap-slot');
    if (!slot) return;
    const heatmap = buildStreetHeatmap(ev.property, ev.neighborhood, state.itbiCsvRows);
    slot.querySelectorAll('[data-heat-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        state.selectedStreetIdx = Number(el.getAttribute('data-heat-idx')) || 0;
        slot.innerHTML = renderStreetHeatmapWidget(heatmap, state.selectedStreetIdx);
        bindHeatmapInside();
      });
    });
    slot.querySelector('#itbi-csv-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const parsed = parseItbiCsvText(text, ev.property.slug);
      if (parsed.ok) {
        state.itbiCsvRows = [...parsed.transactions, ...state.itbiCsvRows].slice(0, 600);
        saveJSON(STORAGE_KEYS.itbiCsv, state.itbiCsvRows);
        // Also persist on FastAPI SQLite when online
        try {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('defaultCity', ev.property.cidade || 'São Paulo');
          fetch('/api/itbi/import-csv', { method: 'POST', body: fd }).catch(() => {});
        } catch {
          // offline ok
        }
        recomputeAndRenderResult();
        const st = parsed.stats || {};
        const filteredTotal = (st.filteredOutliers || 0) + (st.filteredNonResidential || 0) + (st.filteredPartialFraction || 0);
        showToast(
          filteredTotal > 0
            ? `CSV ITBI importado: ${parsed.transactions.length} escrituras válidas (${filteredTotal} outliers/não-residenciais filtrados)!`
            : `CSV ITBI importado: ${parsed.transactions.length} escrituras reais carregadas!`
        );
      } else {
        showToast(parsed.error || 'Não foi possível ler este CSV ITBI.');
      }
    });
  };
  bindHeatmapInside();

  // PDF Due-Diligence Auditor (Matrícula · Atas · Memorial)
  const applyDocAudit = (audit) => {
    if (!audit || !state.currentProperty) return;
    const prevDocs = Array.isArray(state.currentProperty.qa?.docAudits) ? state.currentProperty.qa.docAudits : [];
    const nextDocs = [audit, ...prevDocs.filter((d) => d.docType !== audit.docType)].slice(0, 3);
    const nextReformaIds = Array.from(new Set([
      ...(state.finOptions.activeReformaIds || ev.reforma.items.filter((i) => i.active).map((i) => i.id)),
      ...(audit.suggestedReformaItems || []),
    ]));
    state.finOptions.activeReformaIds = nextReformaIds;
    state.currentProperty = {
      ...state.currentProperty,
      qa: {
        ...(state.currentProperty.qa || {}),
        hasGas: audit.hasGasOverride !== null && audit.hasGasOverride !== undefined
          ? audit.hasGasOverride
          : state.currentProperty.qa?.hasGas,
        docAudits: nextDocs,
      },
    };
    recomputeAndRenderResult();
    showToast(audit.summary || 'Documento auditado com sucesso!');
  };

  document.getElementById('doc-pdf-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let audit = null;
    if (/\.pdf$/i.test(file.name)) {
      try {
        const fd = new FormData();
        fd.append('file', file);
        const resp = await fetch('/api/audit-document', { method: 'POST', body: fd });
        if (resp.ok) {
          const data = await resp.json();
          if (data.ok && data.audit) audit = data.audit;
        }
      } catch {
        // fallback below
      }
    }
    if (!audit) {
      const rawTxt = await file.text();
      audit = auditDocumentText(rawTxt, 'auto', file.name);
    }
    applyDocAudit(audit);
  });

  document.querySelectorAll('[data-sample-doc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sample = SAMPLE_DOCUMENTS.find((s) => s.id === btn.getAttribute('data-sample-doc'));
      if (!sample) return;
      const audit = auditDocumentText(sample.text, sample.docType, `${sample.id}.pdf`);
      applyDocAudit(audit);
    });
  });

  document.getElementById('btn-clear-doc-audits')?.addEventListener('click', () => {
    if (!state.currentProperty) return;
    state.currentProperty = {
      ...state.currentProperty,
      qa: { ...(state.currentProperty.qa || {}), docAudits: [] },
    };
    recomputeAndRenderResult();
    showToast('Auditorias de documentos removidas.');
  });

  // Topic 03 Quick Photo AI Visual Audit (Canvas optical + optional Gemini Vision backend)
  document.getElementById('reforma-photo-input')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    if (!files.length || !state.currentProperty) return;
    showToast(`Analisando ${files.length} foto(s) do imóvel...`);
    const analyzed = await Promise.all(files.map((file) => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = 64;
          c.height = 64;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, 64, 64);
          const d = ctx.getImageData(0, 0, 64, 64).data;
          let lum = 0;
          let warmth = 0;
          for (let i = 0; i < d.length; i += 4) {
            lum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            warmth += d[i] - d[i + 2];
          }
          const px = 64 * 64;
          const resizedB64 = c.toDataURL('image/jpeg', 0.72).split(',')[1] || '';
          resolve({ name: file.name, avgLum: Math.round(lum / px), warmth: Math.round(warmth / px), dataBase64: resizedB64, mimeType: 'image/jpeg' });
        };
        img.onerror = () => resolve({ name: file.name, avgLum: 130, warmth: 5, dataBase64: '', mimeType: 'image/jpeg' });
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    })));

    let visualAudit = null;
    try {
      const resp = await fetch('/api/audit-photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photos: analyzed, tags: [] }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.ok && data.visualAudit) visualAudit = data.visualAudit;
      }
    } catch {
      // local optical fallback below
    }

    if (!visualAudit) {
      const meanLum = analyzed.reduce((s, x) => s + x.avgLum, 0) / analyzed.length;
      const meanWarm = analyzed.reduce((s, x) => s + x.warmth, 0) / analyzed.length;
      const items = ['pintura', 'box'];
      const cues = [];
      if (meanLum >= 148) cues.push(`${analyzed.length} foto(s): boa iluminação natural`);
      else if (meanLum < 105) { items.push('eletrica'); cues.push(`${analyzed.length} foto(s): luz baixa — reforço LED sugerido`); }
      else cues.push(`${analyzed.length} foto(s): iluminação moderada`);
      if (meanWarm > 20) { items.push('piso'); cues.push('Tonalidade quente/antiga detectada — verificar pisos e acabamentos'); }
      visualAudit = {
        engine: 'optical_local_canvas',
        conditionLabel: items.length <= 2 ? 'Conservado / Reforma leve' : 'Atualização estética recomendada',
        suggestedReformaItems: items,
        detectedCues: cues,
        photoCount: analyzed.length,
      };
    }

    state.finOptions.activeReformaIds = visualAudit.suggestedReformaItems;
    state.currentProperty = {
      ...state.currentProperty,
      qa: { ...(state.currentProperty.qa || {}), visualAudit },
    };
    recomputeAndRenderResult();
    showToast(`IA Visual concluída (${visualAudit.conditionLabel}) — orçamento de reforma calibrado!`);
  });

  ['fin-entrada', 'fin-fgts', 'fin-juros', 'fin-anos'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', () => {
      state.finOptions.entradaPct = Number(document.getElementById('fin-entrada').value) || 20;
      state.finOptions.fgts = Math.max(0, Number(document.getElementById('fin-fgts').value) || 0);
      state.finOptions.jurosAa = Number(document.getElementById('fin-juros').value) || 10.5;
      state.finOptions.anos = Number(document.getElementById('fin-anos').value) || 30;
      recomputeAndRenderResult();
    });
  });

  document.querySelectorAll('[data-bank-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rate = Number(btn.getAttribute('data-bank-rate'));
      if (!rate) return;
      state.finOptions.jurosAa = rate;
      recomputeAndRenderResult();
      showToast(`Taxa aplicada: ${rate.toFixed(2).replace('.', ',')}% a.a.`);
    });
  });

  document.querySelectorAll('[data-sistema]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.finOptions.sistema = btn.getAttribute('data-sistema');
      recomputeAndRenderResult();
    });
  });

  document.querySelectorAll('[data-reforma-id]').forEach((cb) => {
    cb.addEventListener('change', () => {
      state.finOptions.activeReformaIds = Array.from(document.querySelectorAll('[data-reforma-id]:checked')).map((el) => el.getAttribute('data-reforma-id'));
      recomputeAndRenderResult();
    });
  });

  document.querySelectorAll('[data-jump-disc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.offerDiscountPct = Number(btn.getAttribute('data-jump-disc'));
      renderResultBody();
    });
  });

  const slider = document.getElementById('offer-slider');
  slider?.addEventListener('input', () => {
    const disc = Number(slider.value);
    state.offerDiscountPct = disc;
    const sim = simulateNegotiationOffer(ev, disc, state.buyerBudget);
    document.getElementById('sim-offer-price').textContent = formatBRL(sim.newPrice);
    document.getElementById('sim-disc-label').textContent = disc >= 0 ? `-${disc.toFixed(1)}%` : `+${Math.abs(disc).toFixed(1)}%`;
    document.getElementById('sim-savings-label').textContent = `Economia direta: ${formatBRL(sim.directSavings)}`;
    document.getElementById('sim-new-score').textContent = `${sim.newScore}/10 (${sim.scoreBoost >= 0 ? '+' : ''}${sim.scoreBoost})`;
    document.getElementById('sim-new-pm2').textContent = `${formatBRL(sim.newPm2)}/m² (${sim.newDelta > 0 ? '+' : ''}${sim.newDelta}%)`;
    document.getElementById('sim-monthly').textContent = `${formatBRL(sim.newMonthlyTotal)}/mês`;
    document.getElementById('sim-lifetime').textContent = formatBRL(sim.interestSavingsLifetime);
    document.getElementById('whatsapp-box').value = sim.whatsappText;
    const pocketBanner = document.getElementById('sim-pocket-banner');
    if (pocketBanner && sim.affordabilityAtOffer?.active) {
      const ao = sim.affordabilityAtOffer;
      pocketBanner.style.background = ao.fitsPocket ? 'rgba(223,242,220,0.75)' : 'rgba(253,229,225,0.78)';
      pocketBanner.style.borderColor = ao.fitsPocket ? 'rgba(59,141,66,0.28)' : 'rgba(201,59,43,0.28)';
      pocketBanner.style.color = ao.fitsPocket ? 'var(--primary-deep)' : 'var(--danger)';
      pocketBanner.innerHTML = `<strong>${ao.fitsPocket ? '✓ Essa oferta cabe no seu bolso:' : '⚠ Essa oferta ainda aperta seu orçamento:'}</strong><span>${ao.rendaFamiliarMes > 0 ? `${ao.comprometimentoPct}% da renda` : ''}${ao.rendaFamiliarMes > 0 && ao.caixaDisponivel > 0 ? ' · ' : ''}${ao.caixaDisponivel > 0 ? `${ao.folgaCaixa >= 0 ? `folga de ${formatBRL(ao.folgaCaixa)}` : `déficit de ${formatBRL(Math.abs(ao.folgaCaixa))}`} no caixa` : ''}</span>`;
    }
  });

  document.getElementById('btn-copy-whatsapp')?.addEventListener('click', () => {
    const txt = document.getElementById('whatsapp-box')?.value || '';
    navigator.clipboard?.writeText(txt).then(() => showToast('Mensagem copiada para o WhatsApp!'), () => showToast('Selecione o texto para copiar.'));
  });

  document.getElementById('compare-url-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = document.getElementById('compare-url-input');
    const raw = inp?.value.trim();
    if (!raw) return;
    inp.value = '';
    await analyzeIncomingUrl(raw, { addToCompare: true });
  });

  document.querySelectorAll('[data-quick-compare-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = CATALOG_PROPERTIES.find((c) => c.qa.id === btn.getAttribute('data-quick-compare-id'));
      if (found) addPropertyToCompare(found);
    });
  });

  document.querySelectorAll('[data-remove-compare]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.compareList.splice(Number(btn.getAttribute('data-remove-compare')), 1);
      updateCompareBadge();
      renderResultBody();
    });
  });

  document.querySelectorAll('[data-visit-check]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const key = propertyStorageKey(ev.property);
      const all = loadJSON(STORAGE_KEYS.checklist, {});
      all[key] = all[key] || {};
      all[key][cb.getAttribute('data-visit-check')] = cb.checked;
      saveJSON(STORAGE_KEYS.checklist, all);
      renderResultBody();
    });
  });

  document.getElementById('visit-notes')?.addEventListener('input', (e) => {
    const key = propertyStorageKey(ev.property);
    const all = loadJSON(STORAGE_KEYS.notes, {});
    all[key] = e.target.value;
    saveJSON(STORAGE_KEYS.notes, all);
  });

  document.getElementById('btn-print-from-visit')?.addEventListener('click', downloadExecutiveDossierPdf);
}

function escapeHtml(str = '') {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

document.addEventListener('DOMContentLoaded', init);
