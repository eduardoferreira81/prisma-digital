// Source-only experiment. No OS API, storage, renderer, IPC, or network.
const DAY = 86_400_000;
const MAX_INTERVAL = 10_000;
const MAX_DISAGREEMENT = 500;
const MAX_SEGMENTS = 100_000;
const MAX_DATE = 8_640_000_000_000_000;
const KNOWN_SAMPLE_FIELDS = new Set(['at', 'monotonic', 'powerEpoch', 'state', 'app']);
export const POLICY = Object.freeze({ consent: 'local-app-id-only-v1', idleStatuses: Object.freeze(['active','idle','unknown','locked']), defaultRetentionDays: 7 });

function clock(value, limit = Number.MAX_SAFE_INTEGER) {
  return Number.isSafeInteger(value) && value >= 0 && value <= limit;
}
function executable(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 ._+-]{0,62}\.exe$/i.test(value)) {
    throw new TypeError('Expected an executable basename, never a path or window title.');
  }
  return value.toLowerCase();
}
function destination(value) {
  if (typeof value !== 'string' || !/^[a-z0-9_-]{1,128}$/i.test(value)) throw new TypeError('Select a valid local project ID.');
  return value;
}
function sample(value) {
  if (!value || typeof value !== 'object' || Reflect.ownKeys(value).some(key => !KNOWN_SAMPLE_FIELDS.has(key)) ||
      !clock(value.at, MAX_DATE) || !clock(value.monotonic) || !clock(value.powerEpoch) ||
      !POLICY.idleStatuses.includes(value.state)) throw new TypeError('Invalid synthetic activity observation.');
  if (value.state !== 'active' && value.app != null) throw new TypeError('Non-active observations cannot identify an application.');
  return {
    at: value.at, monotonic: value.monotonic, powerEpoch: value.powerEpoch,
    state: value.state, app: value.state === 'active' ? executable(value.app) : null
  };
}
function integerDays(value) {
  if (!Number.isInteger(value) || value < 1 || value > 30) throw new RangeError('Retention must be 1–30 days.');
  return value;
}

export class ActivityTimeline {
  #enabled = false;
  #paused = false;
  #retention;
  #rules = new Map();
  #excluded = new Set();
  #segments = [];
  #pending = null;
  #seq = 0;
  #clockHighWater = 0;

  constructor({ retentionDays = POLICY.defaultRetentionDays } = {}) {
    this.#retention = integerDays(retentionDays);
  }
  get status() {
    return Object.freeze({ enabled: this.#enabled, paused: this.#paused, retentionDays: this.#retention,
      excluded: Object.freeze([...this.#excluded]) });
  }
  enable({ acknowledged = false, scope } = {}) {
    if (acknowledged !== true || scope !== POLICY.consent) throw new Error('Explicit app-ID-only consent is required.');
    this.#enabled = true;
    this.#paused = false;
    this.discontinuity();
  }
  disable() {
    this.#enabled = false;
    this.#paused = false;
    this.discontinuity();
  }
  setPaused(paused) {
    if (!this.#enabled) return false;
    if (typeof paused !== 'boolean') throw new TypeError('Choose whether to pause capture.');
    this.#paused = paused;
    this.discontinuity();
    return true;
  }
  discontinuity() {
    this.#pending = null;
  }
  setRetentionDays(days, now) {
    if (!clock(now, MAX_DATE)) throw new RangeError('Invalid retention timestamp.');
    this.#retention = integerDays(days);
    this.#prune(now);
    this.discontinuity();
  }
  exclude(app, excluded = true) {
    const id = executable(app);
    if (typeof excluded !== 'boolean') throw new TypeError('Invalid exclusion setting.');
    if (excluded) {
      this.#excluded.add(id);
      this.#rules.delete(id);
      this.#segments = this.#segments.filter(segment => segment.app !== id);
    } else {
      this.#excluded.delete(id);
    }
    this.discontinuity();
  }
  setRule(app, projectId = null) {
    const id = executable(app);
    if (this.#excluded.has(id)) throw new Error('An excluded app cannot be classified.');
    if (projectId === null) this.#rules.delete(id);
    else this.#rules.set(id, destination(projectId));
  }
  clearHistory() {
    this.#segments = [];
    this.discontinuity();
  }
  #prune(now) {
    if (!clock(now, MAX_DATE)) throw new RangeError('Invalid retention timestamp.');
    this.#clockHighWater = Math.max(now, this.#clockHighWater);
    const cutoff = this.#clockHighWater - this.#retention * DAY;
    // Spans are append-ordered. Do not walk the full history for every sample.
    let lo = 0, hi = this.#segments.length;
    while (lo < hi) {
      const mid = lo + ((hi - lo) >> 1);
      if (this.#segments[mid].end <= cutoff) lo = mid + 1;
      else hi = mid;
    }
    if (lo) this.#segments.splice(0, lo);
    if (this.#segments[0]?.start < cutoff) {
      // Expiring history must not resurrect the same observation after review.
      this.#segments[0].start = cutoff;
    }
  }
  observe(value) {
    if (!this.#enabled || this.#paused) return false;
    let current;
    try {
      current = sample(value);
    } catch (error) {
      this.discontinuity();
      throw error;
    }
    const prev = this.#pending;
    this.#pending = current;
    if (current.at < this.#clockHighWater) {
      this.discontinuity();
      return false;
    }
    this.#prune(current.at);
    const civil = current.at - (prev?.at ?? current.at);
    const mono = current.monotonic - (prev?.monotonic ?? current.monotonic);
    if (!prev || current.powerEpoch !== prev.powerEpoch || civil < 1 || civil > MAX_INTERVAL ||
        mono < 1 || mono > MAX_INTERVAL || Math.abs(civil-mono) > MAX_DISAGREEMENT ||
        prev.state !== current.state || prev.app !== current.app ||
        !['active','idle'].includes(current.state) || this.#excluded.has(current.app)) return false;
    const tail = this.#segments.at(-1);
    if (tail?.end === prev.at && tail.app === current.app && tail.state === current.state &&
        tail.powerEpoch === current.powerEpoch && !tail.reviewed) {
      tail.end = current.at;
    } else {
      this.#segments.push({ id: ++this.#seq, app: current.app, state: current.state,
        start: prev.at, end: current.at, powerEpoch: current.powerEpoch, reviewed: false });
    }
    if (this.#segments.length > MAX_SEGMENTS) this.#segments.shift();
    return true;
  }
  read(now) {
    this.#prune(now);
    return Object.freeze(this.#segments.map(({ id, app, state, start, end, reviewed }) => Object.freeze({
      id, app, state, start, end, observedMs: end-start, reviewed,
      suggestedProjectId: app ? this.#rules.get(app) ?? null : null
    })));
  }
  confirm(id, { projectId, acknowledged = false, expectedStart, expectedEnd, now } = {}) {
    if (acknowledged !== true) throw new Error('Explicit review is required.');
    const project = destination(projectId);
    this.#prune(now);
    const segment = this.#segments.find(row => row.id === id);
    if (!segment || segment.reviewed || segment.state !== 'active' ||
        segment.start !== expectedStart || segment.end !== expectedEnd) throw new Error('This observation cannot be converted; refresh and review it again.');
    segment.reviewed = true;
    this.discontinuity();
    // Caller must review and save through normal work-entry validation.
    // No executable identity or pricing passes into the financial workspace.
    return Object.freeze({ projectId: project, startAt: segment.start, endAt: segment.end, billable: false, source: 'reviewed-activity-draft' });
  }
}
