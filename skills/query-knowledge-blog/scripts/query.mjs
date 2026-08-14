#!/usr/bin/env node

function argumentsFrom(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith('--')) continue;
    values[key.slice(2)] = argv[index + 1];
    index += 1;
  }
  return values;
}

function fail(message) {
  console.error(`Knowledge query failed: ${message}`);
  process.exit(1);
}

const args = argumentsFrom(process.argv.slice(2));
const site = (args.site || process.env.BLOG_URL || '').replace(/\/$/, '');
if (!site) fail('provide --site or BLOG_URL');

let endpoint;
if (args.slug) endpoint = `${site}/api/knowledge/nodes/${encodeURIComponent(args.slug)}`;
else if (args.query) endpoint = `${site}/api/knowledge/search?q=${encodeURIComponent(args.query)}&limit=${encodeURIComponent(args.limit || '8')}`;
else endpoint = `${site}/api/knowledge`;

let response;
try {
  response = await fetch(endpoint, { headers: { accept: 'application/json' } });
} catch (error) {
  fail(`cannot reach site: ${error.message}`);
}

const result = await response.json().catch(() => ({}));
if (!response.ok) fail(result.error || `HTTP ${response.status}`);
console.log(JSON.stringify(result, null, 2));
