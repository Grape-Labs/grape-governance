import { PublicKey } from '@solana/web3.js';
import BN from 'bn.js';

// Keep the existing RPC concurrency ceiling without waiting for a whole batch.
// Preserve proposal order because vote history is displayed in that order.
export async function loadStatsVotes(proposals, fetchVotes, onProgress, signal) {
  const results = new Array(proposals.length);
  let next = 0;
  let completed = 0;
  async function worker() {
    while (!signal.aborted && next < proposals.length) {
      const index = next++;
      const records = await fetchVotes(proposals[index]);
      if (signal.aborted) return;
      results[index] = Array.isArray(records) ? records : records?.value ?? [];
      completed++;
      if (completed % 8 === 0 || completed === proposals.length) onProgress(completed);
    }
  }
  await Promise.all(Array.from({ length: Math.min(8, proposals.length) }, worker));
  return results;
}

// Keep the existing per-record reporting for DAOs with 3,000+ records.
// Smaller DAOs combine community and council balances for the same wallet.
export function summarizeStatsMembers(records, councilMint) {
  const members = [];
  const byWallet = records.length < 3000 ? new Map() : null;
  const council = councilMint?.toString();
  let active = 0, voting = 0, deposits = 0, councilDeposits = 0;
  let votes = 0, councilVotes = 0, unstaked = 0;
  for (const { account, pubkey, walletBalance } of records) {
    const wallet = account.governingTokenOwner.toString();
    const isCouncil = council && account.governingTokenMint.toString() === council;
    const amount = Number(account.governingTokenDepositAmount);
    const count = Number(account.totalVotesCount);
    const balance = walletBalance?.tokenAmount;
    const walletAmount = balance?.amount
      ? (Number(balance.amount) / 10 ** (balance.decimals || 0)).toFixed(0)
      : null;
    let member = byWallet?.get(wallet);
    if (!member) {
      member = {
        pubkey: new PublicKey(pubkey),
        governingTokenOwner: new PublicKey(account.governingTokenOwner),
        governingTokenMint: null,
        totalVotesCount: 0,
        councilVotesCount: 0,
        governingTokenDepositAmount: new BN(0),
        governingCouncilDepositAmount: new BN(0),
        walletBalanceAmount: walletAmount,
      };
      members.push(member);
      byWallet?.set(wallet, member);
      // Participation counters use the first record, as in the original report.
      if (count > 0) voting++;
      if (amount > 0) active++;
      unstaked += Number(walletAmount);
    } else if (account.governingTokenMint === walletBalance?.mint) {
      member.walletBalanceAmount = walletAmount;
    }
    member.governanceDelegate = account.governanceDelegate ? new PublicKey(account.governanceDelegate) : null;
    if (isCouncil) {
      member.councilVotesCount = count;
      member.governingCouncilDepositAmount = amount;
      councilVotes += count;
      councilDeposits += amount;
    } else {
      member.governingTokenMint = new PublicKey(account.governingTokenMint);
      member.totalVotesCount = count;
      member.governingTokenDepositAmount = amount;
      votes += count;
      deposits += amount;
    }
  }
  return { members, active, voting, deposits, councilDeposits, votes, councilVotes, unstaked };
}
