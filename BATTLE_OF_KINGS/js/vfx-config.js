/**
 * BATTLE OF KINGS — Centralized VFX Configuration, Presets, Quality Budgets & Safe JSON Pack Validator
 * Preserves all existing hero gameplay, combat balance, and saves while adding deep visual customization.
 */
window.BOK = window.BOK || {};

window.BOK.VfxConfig = (function () {
  var STORAGE_KEY = 'bok_vfx_pack_v1';

  var EDITABLE_RANGES = {
    intensity: [0.2, 2.0],
    trailLength: [0.2, 2.0],
    glowStrength: [0.2, 2.0],
    smokeDensity: [0.0, 2.0],
    sparkCount: [0.2, 2.0],
    fireHeat: [0.2, 2.0],
    explosionScale: [0.3, 2.0],
    lightingPulse: [0.0, 2.0],
    hitStopScale: [0.0, 2.0],
  };

  var PRESETS = {
    hero_signature: {
      id: 'hero_signature',
      name: 'Hero Signature Neon',
      description: 'Default high-contrast neon trails and hero-matched elemental bursts.',
      intensity: 1.0,
      trailLength: 1.0,
      glowStrength: 1.0,
      smokeDensity: 0.75,
      sparkCount: 1.0,
      fireHeat: 0.9,
      explosionScale: 1.0,
      lightingPulse: 1.0,
      hitStopScale: 1.0,
      palette: null,
    },
    realistic_fire: {
      id: 'realistic_fire',
      name: 'Realistic Fire & Embers',
      description: 'Warm combustion gradients, billowing ash, and rising cinder plumes.',
      intensity: 1.15,
      trailLength: 1.1,
      glowStrength: 1.05,
      smokeDensity: 1.35,
      sparkCount: 1.2,
      fireHeat: 1.45,
      explosionScale: 1.15,
      lightingPulse: 1.1,
      hitStopScale: 1.0,
      palette: ['#fff7ed', '#fb923c', '#ea580c', '#dc2626', '#57534e'],
    },
    divine_fire: {
      id: 'divine_fire',
      name: 'Divine Fire',
      description: 'Radiant solar-gold flames, luminous halos, and sanctified embers.',
      intensity: 1.25,
      trailLength: 1.2,
      glowStrength: 1.35,
      smokeDensity: 0.8,
      sparkCount: 1.25,
      fireHeat: 1.5,
      explosionScale: 1.2,
      lightingPulse: 1.35,
      hitStopScale: 1.1,
      palette: ['#ffffff', '#fef08a', '#fbbf24', '#f59e0b', '#ea580c'],
    },
    inferno: {
      id: 'inferno',
      name: 'Inferno Overdrive',
      description: 'Volcanic magma explosions, dense scorched smoke, and blazing shockwaves.',
      intensity: 1.4,
      trailLength: 1.25,
      glowStrength: 1.25,
      smokeDensity: 1.45,
      sparkCount: 1.35,
      fireHeat: 1.75,
      explosionScale: 1.38,
      lightingPulse: 1.25,
      hitStopScale: 1.15,
      palette: ['#fef08a', '#f97316', '#ef4444', '#b91c1c', '#292524'],
    },
    electric_storm: {
      id: 'electric_storm',
      name: 'Electric Storm',
      description: 'Crackling high-voltage arcs, rapid spark cascades, and sharp plasma flashes.',
      intensity: 1.25,
      trailLength: 1.2,
      glowStrength: 1.3,
      smokeDensity: 0.5,
      sparkCount: 1.55,
      fireHeat: 0.85,
      explosionScale: 1.1,
      lightingPulse: 1.4,
      hitStopScale: 1.1,
      palette: ['#ffffff', '#fef08a', '#fde047', '#38bdf8', '#0ea5e9'],
    },
    frost: {
      id: 'frost',
      name: 'Glacial Frost',
      description: 'Crystalline ice shards, subzero mist trails, and cold azure bloom.',
      intensity: 1.1,
      trailLength: 1.15,
      glowStrength: 1.2,
      smokeDensity: 1.05,
      sparkCount: 1.0,
      fireHeat: 0.65,
      explosionScale: 1.05,
      lightingPulse: 1.15,
      hitStopScale: 1.0,
      palette: ['#ffffff', '#e0f2fe', '#7dd3fc', '#38bdf8', '#0284c7'],
    },
    holy_energy: {
      id: 'holy_energy',
      name: 'Holy Energy',
      description: 'Celestial light bursts, clean golden rays, and radiant aura rings.',
      intensity: 1.2,
      trailLength: 1.15,
      glowStrength: 1.4,
      smokeDensity: 0.45,
      sparkCount: 1.2,
      fireHeat: 1.0,
      explosionScale: 1.12,
      lightingPulse: 1.45,
      hitStopScale: 1.0,
      palette: ['#ffffff', '#fef9c3', '#fde047', '#38bdf8', '#f59e0b'],
    },
    dark_energy: {
      id: 'dark_energy',
      name: 'Dark Void Energy',
      description: 'Abyssal shadow wisps, violet arcane rings, and creeping obsidian smoke.',
      intensity: 1.2,
      trailLength: 1.2,
      glowStrength: 1.25,
      smokeDensity: 1.3,
      sparkCount: 1.05,
      fireHeat: 1.05,
      explosionScale: 1.18,
      lightingPulse: 1.1,
      hitStopScale: 1.05,
      palette: ['#f3e8ff', '#c084fc', '#9333ea', '#581c87', '#0f172a'],
    },
    impact_sparks: {
      id: 'impact_sparks',
      name: 'Impact Sparks',
      description: 'Crisp high-velocity ricochet sparks and clean weapon ribbons with minimal smoke.',
      intensity: 1.15,
      trailLength: 1.2,
      glowStrength: 1.15,
      smokeDensity: 0.35,
      sparkCount: 1.7,
      fireHeat: 0.9,
      explosionScale: 0.95,
      lightingPulse: 1.1,
      hitStopScale: 1.05,
      palette: ['#ffffff', '#fde047', '#00e5ff', '#fb923c', '#38bdf8'],
    },
    heavy_explosion: {
      id: 'heavy_explosion',
      name: 'Heavy Explosion',
      description: 'Amplified shockwaves, flying debris shards, and cinematic blast smoke.',
      intensity: 1.35,
      trailLength: 1.2,
      glowStrength: 1.25,
      smokeDensity: 1.45,
      sparkCount: 1.4,
      fireHeat: 1.4,
      explosionScale: 1.55,
      lightingPulse: 1.3,
      hitStopScale: 1.2,
      palette: ['#ffffff', '#fbbf24', '#f97316', '#ef4444', '#334155'],
    },
  };

  var QUALITY_BUDGETS = {
    high: { maxParticles: 520, ambientRate: 1.0, burstMult: 1.0, shadowBlurScale: 1.0 },
    medium: { maxParticles: 300, ambientRate: 0.65, burstMult: 0.72, shadowBlurScale: 0.7 },
    low: { maxParticles: 140, ambientRate: 0.35, burstMult: 0.45, shadowBlurScale: 0.4 },
    reduced: { maxParticles: 95, ambientRate: 0.2, burstMult: 0.35, shadowBlurScale: 0.3 },
  };

  var DEFAULT_PACK = {
    presetId: 'hero_signature',
    overrides: {},
    palette: null,
  };

  var activePack = clonePack(DEFAULT_PACK);

  function clonePack(src) {
    return {
      presetId: src && PRESETS[src.presetId] ? src.presetId : 'hero_signature',
      overrides: src && src.overrides ? Object.assign({}, src.overrides) : {},
      palette: Array.isArray(src && src.palette) ? src.palette.slice() : null,
    };
  }

  function hasUnsafeText(str) {
    if (typeof str !== 'string') return false;
    var lower = str.toLowerCase();
    return (
      lower.indexOf('<script') !== -1 ||
      lower.indexOf('</script') !== -1 ||
      lower.indexOf('javascript:') !== -1 ||
      lower.indexOf('onerror=') !== -1 ||
      lower.indexOf('onload=') !== -1 ||
      /<[a-z!/]/i.test(str)
    );
  }

  function isValidHexColor(val) {
    return typeof val === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim());
  }

  function clampNumber(val, bounds) {
    var num = Number(val);
    if (!isFinite(num)) return null;
    return Math.max(bounds[0], Math.min(bounds[1], Math.round(num * 100) / 100));
  }

  function inspectForUnsafeContent(node, depth) {
    if (depth > 8) return 'Nesting depth exceeded';
    if (typeof node === 'string') {
      if (hasUnsafeText(node)) return 'Unsafe script/HTML text rejected';
      return null;
    }
    if (!node || typeof node !== 'object') return null;
    var keys = Object.keys(node);
    for (var i = 0; i < keys.length; i += 1) {
      var k = keys[i];
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') {
        return 'Forbidden prototype key: ' + k;
      }
      if (hasUnsafeText(k)) return 'Unsafe key name rejected';
      var err = inspectForUnsafeContent(node[k], depth + 1);
      if (err) return err;
    }
    return null;
  }

  function validatePackJson(rawInput) {
    var rawText = typeof rawInput === 'string' ? rawInput : JSON.stringify(rawInput);
    if (!rawText || !rawText.trim()) {
      return { ok: false, valid: false, error: 'VFX pack JSON cannot be empty.' };
    }
    if (rawText.length > 8192) {
      return { ok: false, valid: false, error: 'VFX pack JSON exceeds maximum 8KB size.' };
    }
    if (hasUnsafeText(rawText)) {
      return { ok: false, valid: false, error: 'Unsafe HTML or script syntax is not allowed.' };
    }

    var parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (e) {
      return { ok: false, valid: false, error: 'Invalid JSON syntax: ' + (e && e.message ? e.message : 'parse error') };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, valid: false, error: 'VFX pack JSON must be a JSON object.' };
    }

    var unsafeErr = inspectForUnsafeContent(parsed, 0);
    if (unsafeErr) {
      return { ok: false, valid: false, error: unsafeErr };
    }

    var presetId = parsed.presetId || 'hero_signature';
    if (typeof presetId !== 'string' || !PRESETS[presetId]) {
      presetId = 'hero_signature';
    }

    var warnings = [];
    var overrides = {};
    var ovSrc = parsed.overrides && typeof parsed.overrides === 'object' && !Array.isArray(parsed.overrides)
      ? parsed.overrides
      : parsed;

    var rangeKeys = Object.keys(EDITABLE_RANGES);
    for (var i = 0; i < rangeKeys.length; i += 1) {
      var key = rangeKeys[i];
      if (typeof ovSrc[key] === 'undefined') continue;
      var clamped = clampNumber(ovSrc[key], EDITABLE_RANGES[key]);
      if (clamped === null) {
        return { ok: false, valid: false, error: 'Numeric field "' + key + '" is invalid.' };
      }
      if (clamped !== Number(ovSrc[key])) {
        warnings.push(key + ' clamped to [' + EDITABLE_RANGES[key][0] + ', ' + EDITABLE_RANGES[key][1] + ']');
      }
      overrides[key] = clamped;
    }

    var palette = null;
    if (typeof parsed.palette !== 'undefined' && parsed.palette !== null) {
      if (!Array.isArray(parsed.palette) || parsed.palette.length === 0 || parsed.palette.length > 8) {
        return { ok: false, valid: false, error: 'palette must be null or an array of 1-8 hex colors.' };
      }
      palette = [];
      for (var c = 0; c < parsed.palette.length; c += 1) {
        if (!isValidHexColor(parsed.palette[c])) {
          return { ok: false, valid: false, error: 'Invalid hex color in palette at index ' + c + '.' };
        }
        palette.push(parsed.palette[c].trim());
      }
    }

    return {
      ok: true,
      valid: true,
      warnings: warnings,
      pack: {
        packId: parsed.packId || 'custom_pack',
        presetId: presetId,
        particleScale: overrides.particleScale !== undefined ? overrides.particleScale : 1.0,
        glowScale: overrides.glowScale !== undefined ? overrides.glowScale : 1.0,
        overrides: overrides,
        palette: palette,
      },
    };
  }

  function saveActivePack() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(activePack));
      }
    } catch (_e) {
      // Ignore storage failures
    }
  }

  function loadSavedPack() {
    try {
      if (typeof localStorage === 'undefined') return;
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var res = validatePackJson(raw);
      if (res.ok && res.pack) {
        activePack = clonePack(res.pack);
      }
    } catch (_e) {
      activePack = clonePack(DEFAULT_PACK);
    }
  }

  function applyPackJson(rawInput) {
    var res = validatePackJson(rawInput);
    if (!res.ok) return res;
    activePack = clonePack(res.pack);
    saveActivePack();
    return {
      ok: true,
      warnings: res.warnings,
      pack: clonePack(activePack),
    };
  }

  function setPreset(presetId, clearOverrides) {
    if (!PRESETS[presetId]) return false;
    activePack.presetId = presetId;
    if (clearOverrides !== false) {
      activePack.overrides = {};
      activePack.palette = null;
    }
    saveActivePack();
    return true;
  }

  function resetToDefault() {
    activePack = clonePack(DEFAULT_PACK);
    saveActivePack();
    return clonePack(activePack);
  }

  function exportPackJson() {
    return JSON.stringify(
      {
        presetId: activePack.presetId,
        overrides: activePack.overrides || {},
        palette: activePack.palette || null,
      },
      null,
      2
    );
  }

  function getActivePack() {
    return clonePack(activePack);
  }

  function getPresetList() {
    var keys = Object.keys(PRESETS);
    var out = [];
    for (var i = 0; i < keys.length; i += 1) {
      out.push(PRESETS[keys[i]]);
    }
    return out;
  }

  function getEffectiveConfig(settings) {
    var s = settings || {};
    var basePreset = PRESETS[activePack.presetId] || PRESETS.hero_signature;
    var ov = activePack.overrides || {};
    var qualityKey = s.reducedVfx ? 'reduced' : s.quality && QUALITY_BUDGETS[s.quality] ? s.quality : 'high';
    var budget = QUALITY_BUDGETS[qualityKey] || QUALITY_BUDGETS.high;

    var intensity = typeof ov.intensity === 'number' ? ov.intensity : basePreset.intensity;
    var trailLength = typeof ov.trailLength === 'number' ? ov.trailLength : basePreset.trailLength;
    var glowStrength = typeof ov.glowStrength === 'number' ? ov.glowStrength : basePreset.glowStrength;
    var smokeDensity = typeof ov.smokeDensity === 'number' ? ov.smokeDensity : basePreset.smokeDensity;
    var sparkCount = typeof ov.sparkCount === 'number' ? ov.sparkCount : basePreset.sparkCount;
    var fireHeat = typeof ov.fireHeat === 'number' ? ov.fireHeat : basePreset.fireHeat;
    var explosionScale = typeof ov.explosionScale === 'number' ? ov.explosionScale : basePreset.explosionScale;
    var lightingPulse = typeof ov.lightingPulse === 'number' ? ov.lightingPulse : basePreset.lightingPulse;
    var hitStopScale = typeof ov.hitStopScale === 'number' ? ov.hitStopScale : basePreset.hitStopScale;

    var palette = Array.isArray(activePack.palette) && activePack.palette.length > 0
      ? activePack.palette
      : Array.isArray(basePreset.palette)
      ? basePreset.palette
      : null;

    var reducedFactor = s.reducedVfx ? 0.45 : 1.0;

    return {
      presetId: basePreset.id,
      presetName: basePreset.name,
      intensity: intensity,
      trailScale: trailLength * reducedFactor,
      glowScale: glowStrength * (s.arenaLighting === false ? 0.55 : 1.0) * budget.shadowBlurScale,
      smokeScale: smokeDensity * budget.burstMult,
      sparkScale: sparkCount * intensity * budget.burstMult,
      fireScale: fireHeat * intensity * budget.burstMult,
      explosionScale: explosionScale * intensity,
      lightingPulse: lightingPulse * (s.arenaLighting === false ? 0.35 : 1.0),
      hitStopScale: hitStopScale,
      maxParticles: budget.maxParticles,
      ambientRate: budget.ambientRate,
      burstMult: budget.burstMult,
      palette: palette,
      reducedVfx: Boolean(s.reducedVfx),
      quality: qualityKey,
    };
  }

  function validateAssetsAndHeroes(heroesList) {
    var heroes = Array.isArray(heroesList) ? heroesList : (window.BOK.HEROES || []);
    var issues = [];
    var seenIds = {};

    for (var i = 0; i < heroes.length; i += 1) {
      var h = heroes[i];
      if (!h || !h.id) {
        issues.push('Hero at index ' + i + ' missing id');
        continue;
      }
      if (seenIds[h.id]) {
        issues.push('Duplicate hero id: ' + h.id);
      }
      seenIds[h.id] = true;
      if (!h.weapon) issues.push('Hero ' + h.id + ' missing weapon');
      if (!h.emblem) issues.push('Hero ' + h.id + ' missing emblem');
      if (!h.abilities || !h.abilities.attack) issues.push('Hero ' + h.id + ' missing basic attack');
      if (!Array.isArray(h.slots) || h.slots.length === 0) issues.push('Hero ' + h.id + ' missing skill slots');
      if (h.id === 'rage' && h.weapon !== 'divine_spear') {
        issues.push('Hero rage must wield divine_spear');
      }
    }

    if (heroes.length < 9) {
      issues.push('Expected 9 heroes, found ' + heroes.length);
    }

    return {
      ok: issues.length === 0,
      valid: issues.length === 0,
      heroCount: heroes.length,
      presetCount: Object.keys(PRESETS).length,
      issues: issues,
      errors: issues,
    };
  }

  loadSavedPack();

  return {
    STORAGE_KEY: STORAGE_KEY,
    EDITABLE_RANGES: EDITABLE_RANGES,
    PRESETS: PRESETS,
    QUALITY_BUDGETS: QUALITY_BUDGETS,
    validatePackJson: validatePackJson,
    validatePresetPack: validatePackJson,
    applyPackJson: applyPackJson,
    setPreset: setPreset,
    resetToDefault: resetToDefault,
    exportPackJson: exportPackJson,
    exportPresetPack: exportPackJson,
    getActivePack: getActivePack,
    getPresetList: getPresetList,
    getEffectiveConfig: getEffectiveConfig,
    validateAssetsAndHeroes: validateAssetsAndHeroes,
  };
})();
