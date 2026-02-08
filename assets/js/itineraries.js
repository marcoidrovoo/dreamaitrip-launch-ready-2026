(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const formatUsdRange = (range) => {
    if (!range || typeof range.min !== 'number' || typeof range.max !== 'number') return '—';
    const fmt = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    return `${fmt.format(range.min)}–${fmt.format(range.max)}/day`;
  };

  const titleCase = (value) =>
    String(value || '')
      .trim()
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());

  const createEl = (tag, attrs = {}, children = []) => {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (value == null) return;
      if (key === 'class') {
        el.className = value;
        return;
      }
      if (key === 'text') {
        el.textContent = value;
        return;
      }
      if (key.startsWith('data-')) {
        el.setAttribute(key, String(value));
        return;
      }
      if (key === 'html') {
        el.innerHTML = String(value);
        return;
      }
      el.setAttribute(key, String(value));
    });
    (Array.isArray(children) ? children : [children]).forEach((child) => {
      if (child == null) return;
      if (typeof child === 'string') {
        el.appendChild(document.createTextNode(child));
      } else {
        el.appendChild(child);
      }
    });
    return el;
  };

  const buildCityOptions = (itineraries, select) => {
    const cities = Array.from(new Set(itineraries.map((i) => i.city).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' })
    );
    cities.forEach((city) => {
      select.appendChild(createEl('option', { value: city, text: city }));
    });
  };

  const buildInterestChips = (itineraries, container) => {
    container.innerHTML = '';

    const preferred = [
      'food',
      'culture',
      'history',
      'architecture',
      'art',
      'design',
      'shopping',
      'nightlife',
      'parks',
      'views',
      'beaches',
      'neighborhoods',
      'wellness'
    ];

    const interests = new Set();
    itineraries.forEach((i) => (i.interests || []).forEach((tag) => interests.add(tag)));

    const ordered = [
      ...preferred.filter((tag) => interests.has(tag)),
      ...Array.from(interests)
        .filter((tag) => !preferred.includes(tag))
        .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
    ];

    if (!ordered.length) {
      container.appendChild(createEl('span', { class: 'hint', text: 'No interests available.' }));
      return;
    }

    ordered.forEach((tag) => {
      const id = `interest-${tag}`;
      const input = createEl('input', { type: 'checkbox', id, name: 'interest', value: tag });
      const label = createEl('label', { class: 'chip', for: id }, [input, createEl('span', { text: titleCase(tag) })]);
      container.appendChild(label);
    });
  };

  const getState = (form) => {
    const data = new FormData(form);
    const q = String(data.get('q') || '').trim().toLowerCase();
    const city = String(data.get('city') || '').trim();
    const days = String(data.get('days') || '').trim();
    const pace = String(data.get('pace') || '').trim();
    const traveler = String(data.get('traveler') || '').trim();
    const transit = String(data.get('transit') || '').trim();
    const sort = String(data.get('sort') || 'match').trim();

    const tiers = new Set(data.getAll('tier').map((v) => String(v)));
    const interests = new Set(data.getAll('interest').map((v) => String(v)));

    const maxDailyRaw = String(data.get('maxDaily') || '').trim();
    const maxDaily = maxDailyRaw ? Number(maxDailyRaw) : null;

    const wheelchair = data.get('wheelchair') === '1';
    const lowWalking = data.get('lowWalking') === '1';

    return {
      q,
      city,
      days,
      tiers,
      maxDaily: Number.isFinite(maxDaily) && maxDaily > 0 ? maxDaily : null,
      pace,
      traveler,
      interests,
      transit,
      wheelchair,
      lowWalking,
      sort
    };
  };

  const inDaysBucket = (days, bucket) => {
    if (!bucket) return true;
    if (typeof days !== 'number') return false;
    if (bucket === '3-4') return days >= 3 && days <= 4;
    if (bucket === '5-7') return days >= 5 && days <= 7;
    if (bucket === '8+') return days >= 8;
    return true;
  };

  const includesText = (value, q) => String(value || '').toLowerCase().includes(q);

  const matchScore = (itinerary, state) => {
    let score = 0;

    if (state.q) {
      const q = state.q;
      const fields = [itinerary.title, itinerary.city, itinerary.country, ...(itinerary.interests || [])].map((v) => String(v || ''));
      fields.forEach((field, index) => {
        if (!field) return;
        const text = field.toLowerCase();
        if (text === q) score += 30 - index;
        else if (text.startsWith(q)) score += 20 - index;
        else if (text.includes(q)) score += 10 - index;
      });
    }

    if (state.city && itinerary.city === state.city) score += 12;
    if (state.pace && itinerary.pace === state.pace) score += 4;
    if (state.traveler && (itinerary.travelerTypes || []).includes(state.traveler)) score += 4;

    if (state.interests.size) {
      const hits = (itinerary.interests || []).filter((tag) => state.interests.has(tag)).length;
      score += hits * 3;
    }

    if (state.transit && (itinerary.transitModes || []).includes(state.transit)) score += 2;
    if (state.wheelchair && itinerary.accessibility?.wheelchairFriendly) score += 2;
    if (state.lowWalking && itinerary.accessibility?.lowWalkingOptions) score += 2;

    return score;
  };

  const matches = (itinerary, state) => {
    const effectiveTiers = state.tiers.size ? state.tiers : new Set(['budget', 'mid', 'splurge']);

    if (!effectiveTiers.has(itinerary.budgetTier)) return false;
    if (state.city && itinerary.city !== state.city) return false;
    if (state.pace && itinerary.pace !== state.pace) return false;
    if (state.traveler && !(itinerary.travelerTypes || []).includes(state.traveler)) return false;
    if (!inDaysBucket(itinerary.days, state.days)) return false;

    if (state.maxDaily != null) {
      const max = itinerary.estDailyBudgetUsd?.max;
      if (typeof max !== 'number' || max > state.maxDaily) return false;
    }

    if (state.transit && !(itinerary.transitModes || []).includes(state.transit)) return false;
    if (state.wheelchair && !itinerary.accessibility?.wheelchairFriendly) return false;
    if (state.lowWalking && !itinerary.accessibility?.lowWalkingOptions) return false;

    if (state.interests.size) {
      const tags = itinerary.interests || [];
      const hasAny = tags.some((tag) => state.interests.has(tag));
      if (!hasAny) return false;
    }

    if (state.q) {
      const q = state.q;
      const haystack = [
        itinerary.title,
        itinerary.city,
        itinerary.country,
        itinerary.region,
        itinerary.budgetTier,
        itinerary.pace,
        ...(itinerary.interests || []),
        ...(itinerary.highlights || []),
        ...(itinerary.travelerTypes || [])
      ];
      const ok = haystack.some((value) => includesText(value, q));
      if (!ok) return false;
    }

    return true;
  };

  const tierLabel = (tier) => {
    if (tier === 'budget') return 'Budget';
    if (tier === 'mid') return 'Mid';
    if (tier === 'splurge') return 'Splurge';
    return titleCase(tier);
  };

  const paceLabel = (pace) => {
    if (pace === 'relaxed') return 'Relaxed';
    if (pace === 'balanced') return 'Balanced';
    if (pace === 'packed') return 'Packed';
    return titleCase(pace);
  };

  const renderItinerary = (itinerary) => {
    const budgetBadge =
      itinerary.budgetTier === 'budget'
        ? createEl('span', { class: 'badge good', text: tierLabel(itinerary.budgetTier) })
        : createEl('span', { class: 'badge', text: tierLabel(itinerary.budgetTier) });

    const a11yBadges = [];
    if (itinerary.accessibility?.wheelchairFriendly) a11yBadges.push(createEl('span', { class: 'badge good', text: 'Wheelchair-friendly' }));
    if (itinerary.accessibility?.lowWalkingOptions) a11yBadges.push(createEl('span', { class: 'badge good', text: 'Low-walking options' }));

    const highlights = createEl(
      'ul',
      { class: 'list' },
      (itinerary.highlights || []).slice(0, 3).map((h) => createEl('li', { text: h }))
    );

    const tagsRow = createEl(
      'div',
      { class: 'chip-group' },
      (itinerary.interests || []).slice(0, 8).map((tag) => createEl('span', { class: 'tag', text: titleCase(tag) }))
    );

    const details = createEl('details', { class: 'itinerary-details' });
    details.appendChild(createEl('summary', { text: 'View itinerary details' }));
    (itinerary.daysOutline || []).forEach((day) => {
      const dayWrap = createEl('div', { class: 'day' });
      dayWrap.appendChild(createEl('h4', { text: `Day ${day.day}` }));

      const blocks = [
        ['Morning', day.morning],
        ['Afternoon', day.afternoon],
        ['Evening', day.evening]
      ].filter(([, v]) => v);

      blocks.forEach(([label, value]) => {
        const line = createEl('p');
        line.appendChild(createEl('strong', { text: `${label}: ` }));
        line.appendChild(document.createTextNode(String(value)));
        dayWrap.appendChild(line);
      });

      details.appendChild(dayWrap);
    });

    const meta = createEl('div', { class: 'itinerary-meta' }, [
      budgetBadge,
      createEl('span', { class: 'badge', text: `${itinerary.days} days` }),
      createEl('span', { class: 'badge', text: formatUsdRange(itinerary.estDailyBudgetUsd) }),
      createEl('span', { class: 'badge', text: `Pace: ${paceLabel(itinerary.pace)}` }),
      ...a11yBadges
    ]);

    const includesLine = createEl('p', {
      class: 'hint',
      text: `Includes: ${(itinerary.includes || []).join(', ')}. Excludes: ${(itinerary.excludes || []).join(', ')}.`
    });

    const card = createEl('article', { class: 'card itinerary-card' }, [
      createEl('span', { class: 'tag', text: `${itinerary.city} · ${itinerary.country}` }),
      createEl('h3', { text: itinerary.title }),
      meta,
      highlights,
      tagsRow,
      details,
      includesLine
    ]);

    return card;
  };

  const render = (itineraries, form, els) => {
    const state = getState(form);
    const list = itineraries.filter((i) => matches(i, state));

    if (state.sort === 'price-asc') {
      list.sort((a, b) => (a.estDailyBudgetUsd?.max ?? Number.POSITIVE_INFINITY) - (b.estDailyBudgetUsd?.max ?? Number.POSITIVE_INFINITY));
    } else if (state.sort === 'days-asc') {
      list.sort((a, b) => (a.days ?? 0) - (b.days ?? 0));
    } else if (state.sort === 'days-desc') {
      list.sort((a, b) => (b.days ?? 0) - (a.days ?? 0));
    } else {
      list.sort((a, b) => {
        const delta = matchScore(b, state) - matchScore(a, state);
        if (delta !== 0) return delta;
        const priceDelta = (a.estDailyBudgetUsd?.max ?? Number.POSITIVE_INFINITY) - (b.estDailyBudgetUsd?.max ?? Number.POSITIVE_INFINITY);
        if (priceDelta !== 0) return priceDelta;
        return String(a.title || '').localeCompare(String(b.title || ''), undefined, { sensitivity: 'base' });
      });
    }

    els.results.innerHTML = '';
    els.empty.hidden = list.length > 0;
    els.results.setAttribute('aria-busy', 'false');

    if (!list.length) {
      els.meta.textContent = `0 of ${itineraries.length} itineraries`;
      return;
    }

    list.forEach((itinerary) => els.results.appendChild(renderItinerary(itinerary)));
    els.meta.textContent = `${list.length} of ${itineraries.length} itineraries`;
  };

  const ensureAtLeastOneTier = (form) => {
    const boxes = $$('input[name="tier"]', form);
    const checked = boxes.filter((box) => box.checked);
    if (checked.length) return;
    boxes.forEach((box) => {
      box.checked = true;
    });
  };

  const ready = async () => {
    const form = $('#itinerary-filters');
    const results = $('#itinerary-results');
    const meta = $('#results-meta');
    const empty = $('#empty-state');
    const resetEmpty = $('#reset-empty');
    const citySelect = $('#city');
    const interestsWrap = $('#interests');
    const disclaimerEl = $('#itinerary-disclaimer');

    if (!form || !results || !meta || !empty || !resetEmpty || !citySelect || !interestsWrap) return;

    try {
      const source = window.DreamAiTripItinerarySource;
      const payload = source && typeof source.load === 'function' ? await source.load() : { itineraries: [] };
      const itineraries = Array.isArray(payload?.itineraries) ? payload.itineraries : [];
      if (disclaimerEl) {
        disclaimerEl.textContent = String(
          payload?.disclaimer || 'Sample itineraries and budget estimates only. Final prices vary by dates, providers, and availability.'
        );
      }

      buildCityOptions(itineraries, citySelect);
      buildInterestChips(itineraries, interestsWrap);

      const els = { results, meta, empty };
      const rerender = () => render(itineraries, form, els);

      form.addEventListener('input', () => {
        ensureAtLeastOneTier(form);
        rerender();
      });
      form.addEventListener('change', () => {
        ensureAtLeastOneTier(form);
        rerender();
      });
      form.addEventListener('reset', () => {
        window.setTimeout(() => {
          ensureAtLeastOneTier(form);
          rerender();
        }, 0);
      });

      resetEmpty.addEventListener('click', () => {
        form.reset();
        window.scrollTo({ top: form.offsetTop - 16, behavior: 'smooth' });
      });

      rerender();
    } catch (error) {
      results.setAttribute('aria-busy', 'false');
      meta.textContent = 'Unable to load itineraries.';
      results.appendChild(
        createEl('div', { class: 'card' }, [
          createEl('h3', { text: 'Itineraries failed to load' }),
          createEl('p', {
            text: 'If you opened this file directly, run a local server (for example: “npm start”) and open http://localhost:8080/itineraries.html.'
          })
        ])
      );
      console.error(error);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ready);
  } else {
    ready();
  }
})();
