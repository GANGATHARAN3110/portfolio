/**
 * lib/jsonStore.js
 * Promise-based JSON file storage helper for reading and atomically writing
 * portfolio data and contact submissions inside the data/ directory.
 */

'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const writeQueues = new Map();

/**
 * Resolves a filename safely inside data/ to prevent path traversal.
 * @param {string} filename
 * @returns {string}
 */
function resolveDataPath(filename) {
  const safeName = path.basename(String(filename || ''));
  if (!safeName || !safeName.endsWith('.json')) {
    throw new Error(`Invalid JSON store filename: ${filename}`);
  }
  return path.join(DATA_DIR, safeName);
}

/**
 * Parses JSON text while tolerating an optional UTF-8 BOM (common in Windows editors).
 * @param {string} raw
 * @returns {*}
 */
function parseJsonText(raw) {
  return JSON.parse(String(raw).replace(/^\uFEFF/, ''));
}

/**
 * Reads and parses a JSON file from data/.
 * @param {string} filename
 * @param {*} fallbackValue
 * @returns {Promise<*>}
 */
async function readJson(filename, fallbackValue = null) {
  const filePath = resolveDataPath(filename);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return parseJsonText(raw);
  } catch (err) {
    if (err && err.code === 'ENOENT' && fallbackValue !== null) {
      return fallbackValue;
    }
    throw err;
  }
}

/**
 * Atomically writes JSON to disk via a temp file + rename, serialized per file.
 * @param {string} filename
 * @param {*} data
 * @returns {Promise<void>}
 */
function writeJson(filename, data) {
  const filePath = resolveDataPath(filename);
  const previous = writeQueues.get(filePath) || Promise.resolve();

  const next = previous
    .catch(() => {})
    .then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
      const payload = `${JSON.stringify(data, null, 2)}\n`;
      await fs.writeFile(tempPath, payload, 'utf8');
      await fs.rename(tempPath, filePath);
    });

  writeQueues.set(filePath, next);
  return next;
}

/**
 * Serialized read-append-write helper for JSON array files such as messages.json.
 * @param {string} filename
 * @param {object} entry
 * @returns {Promise<Array>}
 */
function appendJsonArray(filename, entry) {
  const filePath = resolveDataPath(filename);
  const previous = writeQueues.get(filePath) || Promise.resolve();

  const next = previous
    .catch(() => {})
    .then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      let current = [];
      try {
        const raw = await fs.readFile(filePath, 'utf8');
        const parsed = parseJsonText(raw);
        if (Array.isArray(parsed)) {
          current = parsed;
        }
      } catch (err) {
        if (!err || err.code !== 'ENOENT') {
          throw err;
        }
      }

      const updated = [...current, entry];
      const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tempPath, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
      await fs.rename(tempPath, filePath);
      return updated;
    });

  writeQueues.set(filePath, next);
  return next;
}

module.exports = {
  DATA_DIR,
  readJson,
  writeJson,
  appendJsonArray
};
