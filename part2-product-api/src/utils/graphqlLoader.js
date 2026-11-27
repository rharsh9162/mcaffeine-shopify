import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GRAPHQL_DIR = path.resolve(__dirname, '../graphql');

const operationCache = new Map();

/**
 * Parses named operations from .graphql files under src/graphql/ so queries
 * remain cleanly inspectable and reusable.
 */
function parseOperations(fileContent) {
  const operations = {};
  const normalized = fileContent.replace(/\r\n/g, '\n');
  const regex = /((?:query|mutation)\s+([A-Za-z0-9_]+)[\s\S]*?)(?=\n(?:query|mutation)\s+[A-Za-z0-9_]+|\s*$)/g;
  let match;
  while ((match = regex.exec(normalized)) !== null) {
    operations[match[2]] = match[1].trim();
  }
  return operations;
}

export function loadGraphqlOperation(fileName, operationName) {
  if (!operationCache.has(fileName)) {
    const fullPath = path.join(GRAPHQL_DIR, fileName);
    const content = fs.readFileSync(fullPath, 'utf8');
    operationCache.set(fileName, parseOperations(content));
  }

  const ops = operationCache.get(fileName);
  if (!ops[operationName]) {
    throw new Error(`GraphQL operation "${operationName}" not found in ${fileName}`);
  }
  return ops[operationName];
}
