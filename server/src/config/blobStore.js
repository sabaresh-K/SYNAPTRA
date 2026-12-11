import crypto from 'node:crypto';
import { get, put } from '@vercel/blob';

const BLOB_PATHNAME = 'synaptra/state.json';

const storeCache = globalThis.__synaptraBlobStore || (globalThis.__synaptraBlobStore = {
  data: null,
  etag: null,
  dirty: false,
  batchDepth: 0,
  writeChain: Promise.resolve(),
});

export function isBlobTokenConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function resolveConfiguredMongoUri() {
  const raw = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || '';
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  if (cleaned) return cleaned;
  if (process.env.VERCEL || process.env.FORCE_BLOB_DB === 'true') return '';
  return 'mongodb://127.0.0.1:27017/cs01_enterprise_ops';
}

export function isBlobDbActive() {
  return !resolveConfiguredMongoUri();
}

function cloneJson(val) {
  if (val === null || val === undefined) return val;
  if (val instanceof Date) return val.toISOString();
  if (Array.isArray(val)) return val.map(cloneJson);
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) out[k] = cloneJson(v);
    }
    return out;
  }
  return val;
}

function normalizeCompare(val) {
  if (val instanceof Date) return val.toISOString();
  return val;
}

function equalsVal(a, b) {
  const na = normalizeCompare(a);
  const nb = normalizeCompare(b);
  if (na === nb) return true;
  if (na != null && nb != null && String(na) === String(nb)) {
    if (typeof na === 'object' || typeof nb === 'object') return false;
    return typeof na === typeof nb;
  }
  return false;
}

function getByPath(obj, dotPath) {
  const parts = dotPath.split('.');
  let cur = obj;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur;
}

function setByPath(obj, dotPath, val) {
  const parts = dotPath.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (cur[p] == null || typeof cur[p] !== 'object') cur[p] = {};
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = cloneJson(val);
}

function matchesFilter(doc, filter = {}) {
  if (!filter || Object.keys(filter).length === 0) return true;
  for (const [key, cond] of Object.entries(filter)) {
    const val = key.includes('.') ? getByPath(doc, key) : doc[key];
    if (cond instanceof RegExp) {
      if (!cond.test(String(val ?? ''))) return false;
      continue;
    }
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      if ('$in' in cond) {
        const list = cond.$in || [];
        if (!list.some((item) => equalsVal(val, item))) return false;
      }
      if ('$nin' in cond) {
        const list = cond.$nin || [];
        if (list.some((item) => equalsVal(val, item))) return false;
      }
      if ('$ne' in cond) {
        if (equalsVal(val, cond.$ne)) return false;
      }
      if ('$gt' in cond) {
        if (!(normalizeCompare(val) > normalizeCompare(cond.$gt))) return false;
      }
      if ('$gte' in cond) {
        if (!(normalizeCompare(val) >= normalizeCompare(cond.$gte))) return false;
      }
      if ('$lt' in cond) {
        if (!(normalizeCompare(val) < normalizeCompare(cond.$lt))) return false;
      }
      if ('$lte' in cond) {
        if (!(normalizeCompare(val) <= normalizeCompare(cond.$lte))) return false;
      }
      if ('$regex' in cond) {
        const re = cond.$regex instanceof RegExp ? cond.$regex : new RegExp(cond.$regex, cond.$options || '');
        if (!re.test(String(val ?? ''))) return false;
      }
      continue;
    }
    if (!equalsVal(val, cond)) return false;
  }
  return true;
}

function applyUpdate(doc, update = {}, hasTimestamps = true) {
  if (!update || typeof update !== 'object') return doc;
  for (const [k, v] of Object.entries(update)) {
    if (k === '$inc' && v && typeof v === 'object') {
      for (const [incKey, delta] of Object.entries(v)) {
        const cur = Number(getByPath(doc, incKey) || 0);
        setByPath(doc, incKey, cur + Number(delta || 0));
      }
    } else if (k === '$set' && v && typeof v === 'object') {
      for (const [setKey, setVal] of Object.entries(v)) {
        setByPath(doc, setKey, setVal);
      }
    } else if (k === '$push' && v && typeof v === 'object') {
      for (const [pushKey, pushVal] of Object.entries(v)) {
        const existing = getByPath(doc, pushKey);
        const arr = Array.isArray(existing) ? existing : [];
        if (pushVal && typeof pushVal === 'object' && Array.isArray(pushVal.$each)) {
          arr.push(...pushVal.$each.map(cloneJson));
        } else {
          arr.push(cloneJson(pushVal));
        }
        setByPath(doc, pushKey, arr);
      }
    } else if (!k.startsWith('$')) {
      setByPath(doc, k, v);
    }
  }
  if (hasTimestamps) {
    doc.updatedAt = new Date().toISOString();
  }
  return doc;
}

function applyProjection(doc, projection) {
  if (!projection || typeof projection !== 'object' || Object.keys(projection).length === 0) {
    return cloneJson(doc);
  }
  const entries = Object.entries(projection);
  const isExclusion = entries.some(([, v]) => v === 0 || v === false);
  if (isExclusion) {
    const out = cloneJson(doc);
    for (const [k, v] of entries) {
      if (v === 0 || v === false) delete out[k];
    }
    return out;
  }
  const out = { _id: doc._id };
  for (const [k, v] of entries) {
    if (v && doc[k] !== undefined) out[k] = cloneJson(doc[k]);
  }
  return out;
}

function getCollection(name) {
  if (!storeCache.data) {
    storeCache.data = { collections: {} };
  }
  if (!Array.isArray(storeCache.data.collections[name])) {
    storeCache.data.collections[name] = [];
  }
  return storeCache.data.collections[name];
}

export async function syncBlobState({ force = false } = {}) {
  if (!isBlobTokenConfigured()) {
    if (!storeCache.data) storeCache.data = { collections: {} };
    return storeCache.data;
  }
  try {
    const opts = {
      access: 'private',
      useCache: false,
      ...(storeCache.etag && !force ? { ifNoneMatch: storeCache.etag } : {}),
    };
    const res = await get(BLOB_PATHNAME, opts);
    if (!res) {
      if (!storeCache.data) storeCache.data = { collections: {} };
      return storeCache.data;
    }
    if (res.statusCode === 304 && storeCache.data) {
      return storeCache.data;
    }
    if (res.statusCode === 200 && res.stream) {
      const rawText = await new Response(res.stream).text();
      const parsed = rawText ? JSON.parse(rawText) : { collections: {} };
      if (!parsed.collections || typeof parsed.collections !== 'object') {
        parsed.collections = {};
      }
      storeCache.data = parsed;
      storeCache.etag = res.blob?.etag || storeCache.etag;
      return storeCache.data;
    }
  } catch (err) {
    const msg = String(err?.message || '');
    if (err?.name === 'BlobNotFoundError' || msg.includes('not found') || msg.includes('404')) {
      if (!storeCache.data) storeCache.data = { collections: {} };
      return storeCache.data;
    }
    throw err;
  }
  if (!storeCache.data) storeCache.data = { collections: {} };
  return storeCache.data;
}

export async function persistBlobState() {
  if (storeCache.batchDepth > 0) {
    storeCache.dirty = true;
    return;
  }
  if (!isBlobTokenConfigured()) {
    storeCache.dirty = false;
    return;
  }
  const payload = JSON.stringify(storeCache.data || { collections: {} });
  storeCache.writeChain = storeCache.writeChain.then(async () => {
    const result = await put(BLOB_PATHNAME, payload, {
      access: 'private',
      allowOverwrite: true,
      contentType: 'application/json',
    });
    if (result?.etag) storeCache.etag = result.etag;
    storeCache.dirty = false;
  });
  await storeCache.writeChain;
}

export async function withBlobBatch(fn) {
  storeCache.batchDepth += 1;
  try {
    return await fn();
  } finally {
    storeCache.batchDepth -= 1;
    if (storeCache.batchDepth === 0 && storeCache.dirty) {
      await persistBlobState();
    }
  }
}

function prepareNewDoc(schema, input) {
  const nowIso = new Date().toISOString();
  const doc = cloneJson(input || {});
  if (!doc._id) {
    doc._id = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  }
  for (const [pathName, schemaType] of Object.entries(schema.paths)) {
    if (pathName === '_id' || pathName === '__v') continue;
    const parentDot = pathName.indexOf('.');
    if (parentDot !== -1) {
      const parentPath = pathName.slice(0, parentDot);
      if (schema.paths[parentPath]?.instance === 'Array') continue;
    }
    const existing = pathName.includes('.') ? getByPath(doc, pathName) : doc[pathName];
    if (existing === undefined && schemaType.defaultValue !== undefined) {
      const def = typeof schemaType.defaultValue === 'function' ? schemaType.defaultValue() : schemaType.defaultValue;
      setByPath(doc, pathName, def);
    }
    if (schemaType.options?.lowercase) {
      const val = pathName.includes('.') ? getByPath(doc, pathName) : doc[pathName];
      if (typeof val === 'string') setByPath(doc, pathName, val.toLowerCase());
    }
  }
  if (schema.options?.timestamps !== false) {
    if (!doc.createdAt) doc.createdAt = nowIso;
    if (!doc.updatedAt) doc.updatedAt = nowIso;
  }
  return doc;
}

function getUniquePaths(schema) {
  const uniquePaths = [];
  for (const [pathName, schemaType] of Object.entries(schema.paths)) {
    if (pathName !== '_id' && schemaType.options?.unique) {
      uniquePaths.push(pathName);
    }
  }
  return uniquePaths;
}

function wrapDocument(colName, rawDoc, schema) {
  const hasTimestamps = schema.options?.timestamps !== false;
  const copy = cloneJson(rawDoc);
  Object.defineProperty(copy, 'save', {
    enumerable: false,
    configurable: true,
    value: async function save() {
      const col = getCollection(colName);
      const updated = cloneJson(this);
      if (hasTimestamps) updated.updatedAt = new Date().toISOString();
      const idx = col.findIndex((item) => item._id === updated._id);
      if (idx >= 0) {
        col[idx] = updated;
      } else {
        if (!updated._id) updated._id = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
        if (hasTimestamps && !updated.createdAt) updated.createdAt = new Date().toISOString();
        col.push(updated);
      }
      await persistBlobState();
      return this;
    },
  });
  return copy;
}

function createBlobModel(modelName, mongooseModel) {
  const schema = mongooseModel.schema;
  const hasTimestamps = schema.options?.timestamps !== false;
  const uniquePaths = getUniquePaths(schema);

  function checkUnique(col, candidate) {
    for (const uPath of uniquePaths) {
      if (candidate[uPath] === undefined || candidate[uPath] === null) continue;
      const dup = col.find((existing) => equalsVal(existing[uPath], candidate[uPath]));
      if (dup) {
        const err = new Error(`E11000 duplicate key error collection: ${modelName} index: ${uPath}`);
        err.code = 11000;
        throw err;
      }
    }
  }

  function makeQuery(filter = {}, projection = null, single = false) {
    let sortSpec = null;
    let limitCount = null;
    let isLean = false;

    const execute = async () => {
      const col = getCollection(modelName);
      let rows = col.filter((doc) => matchesFilter(doc, filter));
      if (sortSpec && typeof sortSpec === 'object') {
        const sortEntries = Object.entries(sortSpec);
        rows = [...rows].sort((a, b) => {
          for (const [field, dir] of sortEntries) {
            const va = normalizeCompare(getByPath(a, field));
            const vb = normalizeCompare(getByPath(b, field));
            if (va === vb) continue;
            if (va === undefined || va === null) return 1;
            if (vb === undefined || vb === null) return -1;
            const cmp = va < vb ? -1 : 1;
            return dir < 0 ? -cmp : cmp;
          }
          return 0;
        });
      }
      if (typeof limitCount === 'number' && limitCount > 0) {
        rows = rows.slice(0, limitCount);
      }
      if (single) {
        const first = rows[0];
        if (!first) return null;
        const projected = applyProjection(first, projection);
        return isLean ? projected : wrapDocument(modelName, projected, schema);
      }
      return rows.map((r) => {
        const projected = applyProjection(r, projection);
        return isLean ? projected : wrapDocument(modelName, projected, schema);
      });
    };

    const queryObj = {
      sort(spec) {
        sortSpec = spec;
        return queryObj;
      },
      limit(n) {
        limitCount = n;
        return queryObj;
      },
      lean() {
        isLean = true;
        return queryObj;
      },
      exec() {
        return execute();
      },
      then(onFulfilled, onRejected) {
        return execute().then(onFulfilled, onRejected);
      },
    };
    return queryObj;
  }

  return {
    find(filter = {}, projection = null) {
      return makeQuery(filter, projection, false);
    },
    findOne(filter = {}, projection = null) {
      return makeQuery(filter, projection, true);
    },
    findById(id, projection = null) {
      return makeQuery({ _id: id }, projection, true);
    },
    async findOneAndUpdate(filter = {}, update = {}, opts = {}) {
      const col = getCollection(modelName);
      const idx = col.findIndex((doc) => matchesFilter(doc, filter));
      if (idx === -1) {
        if (!opts.upsert) return null;
        const seed = {};
        for (const [k, v] of Object.entries(filter)) {
          if (!k.startsWith('$') && (typeof v !== 'object' || v === null || v instanceof Date)) {
            seed[k] = v;
          }
        }
        const prepared = prepareNewDoc(schema, seed);
        applyUpdate(prepared, update, hasTimestamps);
        checkUnique(col, prepared);
        col.push(prepared);
        await persistBlobState();
        return wrapDocument(modelName, prepared, schema);
      }
      const before = cloneJson(col[idx]);
      applyUpdate(col[idx], update, hasTimestamps);
      await persistBlobState();
      const target = opts.new === false ? before : col[idx];
      return wrapDocument(modelName, target, schema);
    },
    async findByIdAndUpdate(id, update = {}, opts = {}) {
      return this.findOneAndUpdate({ _id: id }, update, opts);
    },
    async create(input) {
      const col = getCollection(modelName);
      if (Array.isArray(input)) {
        const docs = [];
        for (const item of input) {
          const doc = prepareNewDoc(schema, item);
          checkUnique(col, doc);
          col.push(doc);
          docs.push(wrapDocument(modelName, doc, schema));
        }
        await persistBlobState();
        return docs;
      }
      const doc = prepareNewDoc(schema, input);
      checkUnique(col, doc);
      col.push(doc);
      await persistBlobState();
      return wrapDocument(modelName, doc, schema);
    },
    async insertMany(docs = []) {
      const col = getCollection(modelName);
      const inserted = [];
      for (const item of docs) {
        const doc = prepareNewDoc(schema, item);
        col.push(doc);
        inserted.push(cloneJson(doc));
      }
      await persistBlobState();
      return inserted;
    },
    async updateOne(filter = {}, update = {}) {
      const col = getCollection(modelName);
      const idx = col.findIndex((doc) => matchesFilter(doc, filter));
      if (idx === -1) return { matchedCount: 0, modifiedCount: 0 };
      applyUpdate(col[idx], update, hasTimestamps);
      await persistBlobState();
      return { matchedCount: 1, modifiedCount: 1 };
    },
    async updateMany(filter = {}, update = {}) {
      const col = getCollection(modelName);
      let modified = 0;
      for (const doc of col) {
        if (matchesFilter(doc, filter)) {
          applyUpdate(doc, update, hasTimestamps);
          modified += 1;
        }
      }
      if (modified > 0) await persistBlobState();
      return { matchedCount: modified, modifiedCount: modified };
    },
    async deleteOne(filter = {}) {
      const col = getCollection(modelName);
      const idx = col.findIndex((doc) => matchesFilter(doc, filter));
      if (idx === -1) return { deletedCount: 0 };
      col.splice(idx, 1);
      await persistBlobState();
      return { deletedCount: 1 };
    },
    async deleteMany(filter = {}) {
      const col = getCollection(modelName);
      const kept = col.filter((doc) => !matchesFilter(doc, filter));
      const deletedCount = col.length - kept.length;
      if (deletedCount > 0) {
        storeCache.data.collections[modelName] = kept;
        await persistBlobState();
      }
      return { deletedCount };
    },
    async countDocuments(filter = {}) {
      const col = getCollection(modelName);
      return col.filter((doc) => matchesFilter(doc, filter)).length;
    },
    async exists(filter = {}) {
      const col = getCollection(modelName);
      const found = col.find((doc) => matchesFilter(doc, filter));
      return found ? { _id: found._id } : null;
    },
  };
}

export function createHybridModel(modelName, mongooseModel) {
  const blobModel = createBlobModel(modelName, mongooseModel);
  return new Proxy(mongooseModel, {
    get(target, prop, receiver) {
      if (isBlobDbActive()) {
        if (prop in blobModel) return blobModel[prop].bind(blobModel);
      }
      const val = Reflect.get(target, prop, target);
      return typeof val === 'function' ? val.bind(target) : val;
    },
  });
}
