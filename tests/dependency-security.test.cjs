const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const semver = require('semver');
const lock = fs.readFileSync('yarn.lock', 'utf8');
const entries = lock.split('\n\n').flatMap(block => {
  const name = block.match(/^"?(@?[^@\s",]+(?:\/[^@\s",]+)?)@/);
  const version = block.match(/^  version "([^"]+)"/m);
  return name && version ? [{ name: name[1], version: version[1] }] : [];
});
test('reported vulnerable dependencies stay patched or absent', () => {
  const ranges = {
    'react-router': '>=6 <6.30.6', diff: '>=3 <3.5.1 || >=4 <4.0.4 || >=5 <5.2.2',
    lodash: '>=4 <4.18.0', 'lodash-es': '>=4 <4.18.0', ajv: '>=7.0.0-alpha.0 <8.18.0',
    'bn.js': '<4.12.3 || >=5 <5.2.3',
    minimatch: '>=3 <3.1.4 || >=4 <4.2.5 || >=5 <5.1.8 || >=9 <9.0.7 || >=11 <11.0.5',
    underscore: '<1.13.8', 'socket.io-parser': '>=4 <4.2.6', flatted: '<3.4.2',
    yaml: '>=1 <1.10.3', 'path-to-regexp': '<0.1.13', '@stablelib/ed25519': '<=2.0.2',
    'i18next-http-backend': '<3.0.5', 'protobufjs-cli': '<1.2.1', '@tootallnate/once': '<2.0.1',
    'js-cookie': '<3.0.7', uuid: '<11.1.1', sigstore: '<4.1.1', 'shell-quote': '<1.9.0',
    pacote: '>=11.2.7 <21.5.1', toml: '<4.2.0', 'csv-parse': '<7.0.2',
    moment: '>=2.29.2 <2.31.0', 'file-type': '>=13 <21.3.1',
    domutils: '>=2.8.0 <4.1.0',
    unzipper: '<0.12.5',
    'websocket-driver': '<0.8.1',
    tar: '<7.5.23', '@solana/web3.js': '<1.98.4', 'gh-pages': '<5.0.0',
    ws: '>=7 <7.5.14 || >=8 <8.23.0', 'fast-loops': '<1.1.4', elliptic: '<6.6.1',
    micromatch: '<4.0.8', 'cross-spawn': '<6.0.6 || >=7 <7.0.6', nanoid: '<3.3.20',
    'bigint-buffer': '*', '@babel/runtime': '<7.26.10', 'base-x': '>=3 <3.0.11 || >=4 <4.0.1',
    formidable: '>=3 <3.5.3', pbkdf2: '<3.1.7', 'tiny-secp256k1': '<1.1.7',
    'form-data': '>=3 <3.0.5 || >=4 <4.0.6', tmp: '<0.2.7', 'cipher-base': '<1.0.7',
    'sha.js': '<2.4.12', 'min-document': '<2.19.2', glob: '>=9 <=14.0.1',
    'mdast-util-to-hast': '>=13 <13.2.1', jws: '4.0.0', qs: '<6.17.1', '@remix-run/router': '<1.23.4',
    protobufjs: '<7.6.6', joi: '<17.13.9', 'node-forge': '<1.4.3',
    'body-parser': '<1.20.9', 'source-map-js': '<1.2.2', compression: '<1.8.2',
    'node-fetch': '<2.6.7', got: '<11.8.5', 'git-clone': '*', taffydb: '*', ip: '*',
    'decode-uri-component': '<0.5.1', jsonwebtoken: '<9.0.0', json5: '>=2 <2.2.2',
    luxon: '>=2 <2.5.2', '@sideway/formula': '<3.0.1', webpack: '>=5 <5.112.2',
    'tough-cookie': '<4.1.3', semver: '>=7 <7.5.2 || >=6 <6.3.1 || >=2 <5.7.2',
    'word-wrap': '<1.2.4', '@adobe/css-tools': '<4.3.1', graphql: '>=16.3 <16.8.1',
    'get-func-name': '<2.0.1', postcss: '<8.5.23', '@babel/traverse': '<7.23.2',
    'crypto-js': '<4.2.0', 'browserify-sign': '<4.2.2', undici: '<6.29.1',
    'follow-redirects': '<1.16.2', axios: '<1.21.0', 'es5-ext': '<0.10.63', jose: '<2.0.7',
  };
  for (const {name, version} of entries) {
    if (ranges[name]) assert.equal(semver.satisfies(version, ranges[name]), false, `${name}@${version}`);
  }
});
test('upgraded dependencies retain the APIs used by SDKs and tools', async () => {
  const uuid = require('uuid');
  assert.ok(uuid.validate(uuid.v4()));
  assert.equal(require('toml').parse('[provider]\ncluster = "localnet"').provider.cluster, 'localnet');
  assert.equal(typeof require('js-cookie').get, 'function');
  const {fileTypeFromBuffer} = await import('file-type');
  assert.equal((await fileTypeFromBuffer(Buffer.from('GIF89a'))).ext, 'gif');
  const parse = require('node:util').promisify(require('csv').parse);
  assert.deepEqual(await parse('a,b\n1,2'), [['a', 'b'], ['1', '2']]);
});

test('CommonJS decoder handles valid, malformed, and adversarial input', {timeout: 3000}, () => {
  const decode = require('../vendor/decode-uri-component/index.cjs');
  assert.equal(decode('%E2%9C%93'), '✓');
  assert.equal(decode('%FF%41'), '%FFA');
  assert.equal(decode('%C2'), '\uFFFD');
  assert.equal(decode('%FF'.repeat(20000)), '%FF'.repeat(20000));
  assert.equal(decode('%25FF'.repeat(20000)), '%FF'.repeat(20000));
  assert.throws(() => decode(null), TypeError);
  assert.equal(require('query-string').parse('title=%E2%9C%93').title, '✓');
});

test('patched websocket driver handles crafted legacy frames without corruption or crashes', () => {
  const driver = require('websocket-driver');
  const request = {method: 'GET', url: '/', headers: {
    host: 'localhost', connection: 'Upgrade', upgrade: 'websocket', origin: 'http://localhost',
  }};
  for (const prefix of [[], [0x00, 0x48, 0x69, 0xff]]) {
    const socket = driver.http(request, {allowDrafts: true});
    const messages = [];
    socket.on('message', event => messages.push(event.data));
    socket.start();
    assert.doesNotThrow(() => socket.parse(Buffer.from([...prefix, 0x80, 0x01, 0xff])));
    assert.deepEqual(messages, prefix.length ? ['Hi'] : []);
  }
  const legacy = driver.http(request);
  const errors = [];
  legacy.on('error', error => errors.push(error));
  legacy.start();
  assert.equal(errors.length, 1, 'legacy handshakes must be rejected by default');
});

test('closed websocket driver discards further input without buffering', () => {
  const driver = require('websocket-driver');
  const socket = driver.http({method: 'GET', url: '/', headers: {
    host: 'localhost', connection: 'Upgrade', upgrade: 'websocket',
    'sec-websocket-version': '13',
    'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==',
  }});
  let closed = false;
  socket.on('close', () => { closed = true; });
  socket.start();
  socket.parse(Buffer.from([0x88, 0x80, 0, 0, 0, 0]));
  assert.equal(closed, true);
  const chunk = Buffer.alloc(65536);
  for (let i = 0; i < 100; i++) socket.parse(chunk);
  assert.equal(socket._reader, undefined, 'closed connections must release the input buffer');
});

test('modern websocket round trip remains compatible with patched driver', {timeout: 3000}, async () => {
  const driver = require('websocket-driver');
  const client = driver.client('ws://localhost/');
  const server = driver.server();
  const message = new Promise((resolve, reject) => {
    client.on('message', event => resolve(event.data));
    client.on('error', reject);
    server.on('error', reject);
  });
  client.io.on('data', chunk => setImmediate(() => server.io.write(chunk)));
  server.io.on('data', chunk => setImmediate(() => client.io.write(chunk)));
  server.on('connect', () => server.start());
  server.on('message', event => server.text(event.data));
  client.start();
  client.text('governance');
  assert.equal(await message, 'governance');
  client.close();
  assert.equal(typeof require('faye-websocket').Client, 'function');
});

test('updated authentication and HTTP dependencies retain expected APIs', async () => {
  const {generateKeyPairSync} = require('node:crypto');
  const jwt = require('jsonwebtoken');
  const {privateKey, publicKey} = generateKeyPairSync('rsa', {modulusLength: 2048});
  const token = jwt.sign({sub: 'security-regression'}, privateKey, {algorithm: 'RS256'});
  assert.equal(jwt.verify(token, publicKey, {algorithms: ['RS256']}).sub, 'security-regression');
  assert.throws(() => jwt.verify(token, publicKey, {algorithms: ['HS256']}));
  assert.equal(typeof require('firebase-admin').initializeApp, 'function');
  assert.equal(typeof require('jose').JWT.verify, 'function');
  assert.equal(typeof require('@discordjs/rest').REST, 'function');
  const {MockAgent, request} = require('undici');
  const dispatcher = new MockAgent();
  dispatcher.disableNetConnect();
  dispatcher.get('https://security.invalid').intercept({path: '/'}).reply(200, 'ok');
  try {
    const response = await request('https://security.invalid/', {dispatcher});
    assert.equal(await response.body.text(), 'ok');
  } finally {
    await dispatcher.close();
  }
  const axios = require('axios');
  const response = await axios.get('https://security.invalid/', {adapter: async config => ({
    config, status: 200, statusText: 'OK', headers: {}, data: 'ok',
  })});
  assert.equal(response.data, 'ok');
});
