import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { deserialize, serialize } from "node:v8";

const storePath = path.join(process.cwd(), ".local-data", "campus-transport.db");
const globalState = globalThis;

function copy(value) {
  return deserialize(serialize(value));
}

function getPath(record, key) {
  return key.split(".").reduce((value, part) => value?.[part], record);
}

function setPath(record, key, value) {
  const parts = key.split(".");
  const finalKey = parts.pop();
  let target = record;
  for (const part of parts) target = target[part] ||= {};
  target[finalKey] = value;
}

function deletePath(record, key) {
  const parts = key.split(".");
  const finalKey = parts.pop();
  const target = parts.reduce((value, part) => value?.[part], record);
  if (target) delete target[finalKey];
}

function sameValue(first, second) {
  if (first instanceof Date && second instanceof Date) return first.getTime() === second.getTime();
  return first === second;
}

function matchesValue(actual, expected) {
  if (expected && typeof expected === "object" && !Array.isArray(expected) && !(expected instanceof Date) && !Buffer.isBuffer(expected)) {
    return Object.entries(expected).every(([operator, value]) => {
      if (operator === "$in") return value.some((item) => Array.isArray(actual) ? actual.some((entry) => sameValue(entry, item)) : sameValue(actual, item));
      if (operator === "$nin") return !value.some((item) => sameValue(actual, item));
      if (operator === "$ne") return !sameValue(actual, value);
      if (operator === "$exists") return (actual !== undefined) === Boolean(value);
      if (operator === "$type") return value === "string" ? typeof actual === "string" : typeof actual === value;
      if (operator === "$gt") return actual > value;
      if (operator === "$gte") return actual >= value;
      if (operator === "$lt") return actual < value;
      if (operator === "$lte") return actual <= value;
      return false;
    });
  }
  if (Array.isArray(actual) && !Array.isArray(expected)) return actual.some((item) => sameValue(item, expected));
  return sameValue(actual, expected);
}

function matches(record, filter = {}) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$or") return expected.some((clause) => matches(record, clause));
    if (key === "$and") return expected.every((clause) => matches(record, clause));
    if (key === "$nor") return !expected.some((clause) => matches(record, clause));
    return matchesValue(getPath(record, key), expected);
  });
}

function applyProjection(record, projection) {
  if (!projection) return copy(record);
  const included = Object.entries(projection).filter(([key, value]) => key !== "_id" && value === 1).map(([key]) => key);
  if (included.length) {
    const result = {};
    if (projection._id !== 0 && record._id !== undefined) result._id = copy(record._id);
    for (const key of included) {
      const value = getPath(record, key);
      if (value !== undefined) setPath(result, key, copy(value));
    }
    return result;
  }
  const result = copy(record);
  for (const [key, value] of Object.entries(projection)) if (value === 0) deletePath(result, key);
  return result;
}

function compareRecords(first, second, sortSpec = {}) {
  for (const [key, direction] of Object.entries(sortSpec)) {
    const a = getPath(first, key);
    const b = getPath(second, key);
    if (sameValue(a, b)) continue;
    if (a === undefined) return -1 * direction;
    if (b === undefined) return direction;
    return (a < b ? -1 : 1) * direction;
  }
  return 0;
}

function duplicateError(index) {
  const error = new Error("Duplicate key error.");
  error.code = 11000;
  error.keyPattern = Object.fromEntries(Object.keys(index.key).map((key) => [key, 1]));
  return error;
}

function indexedValuesMatch(first, second, index) {
  return Object.keys(index.key).every((key) => sameValue(getPath(first, key), getPath(second, key)));
}

function checkUnique(state, collectionName, record, excludedId) {
  for (const index of state.indexes[collectionName] || []) {
    if (!index.unique || (index.partialFilterExpression && !matches(record, index.partialFilterExpression))) continue;
    const duplicate = (state.collections[collectionName] || []).some((existing) => {
      if (sameValue(existing._id, excludedId)) return false;
      if (index.partialFilterExpression && !matches(existing, index.partialFilterExpression)) return false;
      return indexedValuesMatch(existing, record, index);
    });
    if (duplicate) throw duplicateError(index);
  }
}

function applyUpdate(record, update, isInsert = false) {
  if (Object.keys(update).some((key) => key.startsWith("$"))) {
    if (isInsert) for (const [key, value] of Object.entries(update.$setOnInsert || {})) setPath(record, key, copy(value));
    for (const [key, value] of Object.entries(update.$set || {})) setPath(record, key, copy(value));
    for (const [key, value] of Object.entries(update.$inc || {})) setPath(record, key, (getPath(record, key) || 0) + value);
    for (const key of Object.keys(update.$unset || {})) deletePath(record, key);
  } else {
    const id = record._id;
    for (const key of Object.keys(record)) delete record[key];
    Object.assign(record, copy(update), { _id: id });
  }
}

function equalityFields(filter) {
  return Object.fromEntries(Object.entries(filter).filter(([key, value]) => !key.startsWith("$")
    && !(value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).some((part) => part.startsWith("$")))));
}

function enqueueWrite(state, operation) {
  const previousWrites = globalState.__campusLocalWriteQueue || Promise.resolve();
  const next = previousWrites.then(async () => {
    const result = await operation();
    const directory = path.dirname(storePath);
    await mkdir(directory, { recursive: true });
    const temporaryPath = `${storePath}.${process.pid}.${randomUUID()}.tmp`;
    await writeFile(temporaryPath, serialize(state));
    await rename(temporaryPath, storePath);
    return result;
  });
  globalState.__campusLocalWriteQueue = next.catch(() => {});
  return next;
}

function collectionFor(state, name) {
  state.collections[name] ||= [];
  state.indexes[name] ||= [];

  function updateOneInternal(filter, update, options = {}) {
    const records = state.collections[name];
    const existing = records.find((record) => matches(record, filter));
    if (existing) {
      const before = copy(existing);
      const updated = copy(existing);
      applyUpdate(updated, update);
      checkUnique(state, name, updated, existing._id);
      records[records.indexOf(existing)] = updated;
      return { matchedCount: 1, modifiedCount: JSON.stringify(before) === JSON.stringify(updated) ? 0 : 1, upsertedId: null };
    }
    if (!options.upsert) return { matchedCount: 0, modifiedCount: 0, upsertedId: null };
    const inserted = { ...equalityFields(filter), _id: randomUUID() };
    applyUpdate(inserted, update, true);
    checkUnique(state, name, inserted);
    records.push(inserted);
    return { matchedCount: 0, modifiedCount: 0, upsertedId: inserted._id };
  }

  return {
    async createIndex(key, options = {}) {
      return enqueueWrite(state, () => {
        const index = { key: copy(key), unique: Boolean(options.unique), partialFilterExpression: options.partialFilterExpression ? copy(options.partialFilterExpression) : null };
        if (index.unique) {
          const records = state.collections[name];
          for (let i = 0; i < records.length; i++) {
            const record = records[i];
            if (index.partialFilterExpression && !matches(record, index.partialFilterExpression)) continue;
            const duplicate = records.slice(0, i).some((existing) =>
              (!index.partialFilterExpression || matches(existing, index.partialFilterExpression))
              && indexedValuesMatch(existing, record, index));
            if (duplicate) throw duplicateError(index);
          }
        }
        const exists = state.indexes[name].some((saved) => JSON.stringify(saved.key) === JSON.stringify(key));
        if (!exists) state.indexes[name].push(index);
        return Object.keys(key).map((part) => `${part}_${key[part]}`).join("_");
      });
    },
    async insertOne(document) {
      return enqueueWrite(state, () => {
        const inserted = { ...copy(document), _id: document._id || randomUUID() };
        checkUnique(state, name, inserted);
        state.collections[name].push(inserted);
        return { acknowledged: true, insertedId: inserted._id };
      });
    },
    async bulkWrite(operations) {
      return enqueueWrite(state, () => {
        let upsertedCount = 0;
        for (const operation of operations) {
          const { filter, update, upsert } = operation.updateOne;
          if (updateOneInternal(filter, update, { upsert }).upsertedId) upsertedCount++;
        }
        return { acknowledged: true, upsertedCount };
      });
    },
    async findOne(filter = {}, options = {}) {
      await (globalState.__campusLocalWriteQueue || Promise.resolve());
      let record = state.collections[name].filter((item) => matches(item, filter));
      if (options.sort) record = record.sort((a, b) => compareRecords(a, b, options.sort));
      return record.length ? applyProjection(record[0], options.projection) : null;
    },
    find(filter = {}, options = {}) {
      let sortSpec = null;
      let maxRecords = Infinity;
      return {
        sort(specification) { sortSpec = specification; return this; },
        limit(count) { maxRecords = count; return this; },
        async toArray() {
          await (globalState.__campusLocalWriteQueue || Promise.resolve());
          let records = state.collections[name].filter((item) => matches(item, filter));
          if (sortSpec) records = records.sort((a, b) => compareRecords(a, b, sortSpec));
          return records.slice(0, maxRecords).map((item) => applyProjection(item, options.projection));
        },
      };
    },
    async countDocuments(filter = {}) {
      await (globalState.__campusLocalWriteQueue || Promise.resolve());
      return state.collections[name].filter((item) => matches(item, filter)).length;
    },
    async updateOne(filter, update, options = {}) {
      return enqueueWrite(state, () => updateOneInternal(filter, update, options));
    },
    async deleteOne(filter) {
      return enqueueWrite(state, () => {
        const records = state.collections[name];
        const index = records.findIndex((record) => matches(record, filter));
        if (index < 0) return { deletedCount: 0 };
        records.splice(index, 1);
        return { deletedCount: 1 };
      });
    },
    async deleteMany(filter) {
      return enqueueWrite(state, () => {
        const records = state.collections[name];
        const remaining = records.filter((record) => !matches(record, filter));
        const deletedCount = records.length - remaining.length;
        state.collections[name] = remaining;
        return { deletedCount };
      });
    },
  };
}

export async function getLocalDatabase() {
  if (!globalState.__campusLocalDatabase) {
    globalState.__campusLocalDatabase = (async () => {
      let state;
      try {
        state = deserialize(await readFile(storePath));
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        state = { collections: {}, indexes: {} };
      }
      const collections = new Map();
      return {
        isLocal: true,
        collection(name) {
          if (!collections.has(name)) collections.set(name, collectionFor(state, name));
          return collections.get(name);
        },
      };
    })();
  }
  return globalState.__campusLocalDatabase;
}

export function shouldUseLocalDatabase() {
  return process.env.LOCAL_DATA_MODE === "true"
    || (process.env.LOCAL_DATA_MODE !== "false" && process.env.NODE_ENV !== "production");
}
