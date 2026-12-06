// Simulated transaction boundary for the design fixture. Modules register their
// mutable stores once; every multi-effect operation runs through runTransaction.
// A thrown error restores every registered store to its pre-operation snapshot,
// so the fixture cannot retain partially applied financial or operational effects.
const stores = new Set();
let depth = 0;
let storeOrder = 0;

const clone = (value) => {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

export function registerArray(array, label = 'array') {
  if (!Array.isArray(array)) throw new Error('registerArray requires an array');
  const store = {
    index: storeOrder++,
    label,
    snapshot: () => clone(array),
    restore: (snapshot) => { array.splice(0, array.length, ...clone(snapshot)); },
  };
  stores.add(store);
  return store;
}

export function registerObject(object, label = 'object') {
  if (!object || typeof object !== 'object') throw new Error('registerObject requires an object');
  const store = {
    index: storeOrder++,
    label,
    snapshot: () => clone(object),
    restore: (snapshot) => {
      Object.keys(object).forEach((key) => { delete object[key]; });
      Object.assign(object, clone(snapshot));
    },
  };
  stores.add(store);
  return store;
}

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};
export function registerFrozenArray(array, label = 'frozen-array') {
  if (!Array.isArray(array)) throw new Error('registerFrozenArray requires an array');
  const store = {
    index: storeOrder++,
    label,
    snapshot: () => clone(array),
    restore: (snapshot) => { array.splice(0, array.length, ...clone(snapshot).map(deepFreeze)); },
  };
  stores.add(store);
  return store;
}

export function registerSet(set, label = 'set') {
  if (!(set instanceof Set)) throw new Error('registerSet requires a Set');
  const store = {
    index: storeOrder++,
    label,
    snapshot: () => [...set],
    restore: (snapshot) => { set.clear(); snapshot.forEach((v) => set.add(v)); },
  };
  stores.add(store);
  return store;
}

export function registerValue(get, set, label = 'value') {
  const store = {index: storeOrder++, label, snapshot: get, restore: set};
  stores.add(store);
  return store;
}

export function runTransaction(fn, label = 'operation') {
  if (depth > 0) return fn();
  const snapshots = [...stores].map((store) => ({store, value: store.snapshot()}));
  depth += 1;
  try {
    const result = fn();
    depth -= 1;
    return result;
  } catch (error) {
    for (let i = snapshots.length - 1; i >= 0; i -= 1) snapshots[i].store.restore(snapshots[i].value);
    depth -= 1;
    error.transactionLabel = label;
    throw error;
  }
}


export function previewTransaction(fn) {
  // A preview always owns an independent snapshot, including when it is nested
  // inside an outer business transaction. It restores to the preview start and
  // therefore cannot leak speculative values into the outer operation.
  const snapshots = [...stores].map((store) => ({store, value: store.snapshot()}));
  depth += 1;
  let result;
  let error = null;
  try { result = fn(); } catch (caught) { error = caught; }
  depth -= 1;
  for (let i = snapshots.length - 1; i >= 0; i -= 1) snapshots[i].store.restore(snapshots[i].value);
  if (error) throw error;
  return result;
}
export function transactionStoreCount() { return stores.size; }

// Browser-session handoff between the separate product URLs (Core, Studio,
// Ops). This is a fixture continuity mechanism, not durable persistence.
export function snapshotStores() {
  return [...stores].map((store) => ({index: store.index, label: store.label, value: store.snapshot()}));
}

export function serializeStoreSnapshot(entries) {
  return JSON.stringify(entries, (key, value) => value instanceof Set ? {__savenSet: [...value]} : value);
}

export function parseStoreSnapshot(text) {
  if (!text) return null;
  try {
    return JSON.parse(text, (key, value) => value && typeof value === 'object' && Array.isArray(value.__savenSet) ? new Set(value.__savenSet) : value);
  } catch { return null; }
}

export function restoreStores(entries) {
  if (!Array.isArray(entries)) return false;
  const all = [...stores];
  const byIndex = new Map(all.map((store) => [store.index, store]));
  const counts = new Map();
  for (const store of all) counts.set(store.label, (counts.get(store.label) || 0) + 1);
  const byLabel = new Map(all.filter((store) => counts.get(store.label) === 1).map((store) => [store.label, store]));
  for (const entry of entries) {
    const store = byLabel.get(entry.label) || byIndex.get(Number(entry.index));
    if (!store || !Object.prototype.hasOwnProperty.call(entry, 'value')) continue;
    try { store.restore(entry.value); } catch { /* incompatible fixture snapshot */ }
  }
  return true;
}
