import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PublicKey } from '@solana/web3.js';
import { loadStatsVotes, summarizeStatsMembers } from '../src/Governance/statsLoading.js';

test('a slow first proposal does not stall the queue or reorder vote history', async () => {
  const slow = Promise.withResolvers();
  let active = 0, peak = 0;
  const started = [], progress = [];
  const ids = Array.from({ length: 19 }, (_, i) => i);
  const pending = loadStatsVotes(ids, async id => {
    started.push(id);
    peak = Math.max(peak, ++active);
    if (id === 0) await slow.promise;
    else await Promise.resolve();
    active--;
    return id % 2 ? [id] : { value: [id] };
  }, count => progress.push(count), new AbortController().signal);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(started, ids);
  assert.equal(peak, 8);
  slow.resolve();
  assert.deepEqual(await pending, ids.map(id => [id]));
  assert.deepEqual(progress, [8, 16, 19]);
});

test('navigation stops queued requests and stale progress updates', async () => {
  const controller = new AbortController();
  let calls = 0;
  const pending = loadStatsVotes(Array(50), async () => { calls++; return []; },
    () => assert.fail('stale progress'), controller.signal);
  controller.abort();
  await pending;
  assert.equal(calls, 8);
});

const key = n => new PublicKey(n);
const record = (owner, mint, amount, votes) => ({
  pubkey: key(owner + mint),
  account: { governingTokenOwner: key(owner), governingTokenMint: key(mint),
    governingTokenDepositAmount: amount, totalVotesCount: votes },
});
test('community and council records merge by address with separate totals', () => {
  for (const reverse of [false, true]) {
    const rows = [record(1, 10, 500, 7), record(1, 11, 1, 2), record(2, 10, 0, 0)];
    const result = summarizeStatsMembers(reverse ? rows.reverse() : rows, key(11));
    assert.equal(result.members.length, 2);
    assert.deepEqual([result.deposits, result.councilDeposits, result.votes, result.councilVotes,
      result.active, result.voting], [500, 1, 7, 2, 1, 1]);
    const member = result.members.find(m => m.governingTokenOwner.equals(key(1)));
    assert.equal(member.governingTokenDepositAmount, 500);
    assert.equal(member.governingCouncilDepositAmount, 1);
  }
});

test('no council and large DAO record counts retain existing behavior', () => {
  const row = record(1, 10, 5, 1);
  assert.equal(summarizeStatsMembers([row]).deposits, 5);
  assert.equal(summarizeStatsMembers(Array(3000).fill(row), key(11)).members.length, 3000);
});
