// Simulated transaction boundary for the design fixture. Modules register their
// mutable stores once; every multi-effect operation runs through runTransaction.
// A thrown error restores every registered store to its pre-operation snapshot,
// so the fixture cannot retain partially applied financial or operational effects.
const stores = new Set();
let depth = 0;

const clone = (value) => {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

export function registerArray(array, label = 'array') {
  if (!Array.isArray(array)) throw new Error('registerArray requires an array');
  const store = {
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

export function registerSet(set, label = 'set') {
  if (!(set instanceof Set)) throw new Error('registerSet requires a Set');
  const store = {
    label,
    snapshot: () => [...set],
    restore: (snapshot) => { set.clear(); snapshot.forEach((v) => set.add(v)); },
  };
  stores.add(store);
  return store;
}

export function registerValue(get, set, label = 'value') {
  const store = {label, snapshot: get, restore: set};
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

export function transactionStoreCount() { return stores.size; }
