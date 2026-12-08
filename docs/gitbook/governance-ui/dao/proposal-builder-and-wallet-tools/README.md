# Proposal Builder & Wallet Tools

Build proposals from a DAO treasury wallet's Extensions menu. This keeps the selected treasury and governance rules attached to the instructions you create.

## Typical workflow

1. Open **DAO → Treasury** and select the intended wallet and governance context.
2. Review **Info** for proposal minimums, thresholds, governing mints, and timing.
3. Choose an extension and enter the operation's details.
4. For a combined proposal, enable **Queue Instructions Only** and add the required instruction sets.
5. Review recipients, authorities, amounts, accounts, and instruction order; use available simulation tools.
6. Create the proposal and sign the required transactions.
7. Complete the applicable draft/sign-off steps, voting, and execution under the DAO's rules.

Supported builders include draft proposals, polls, memo instructions, and custom Solana instructions. Treasury and protocol extensions supply specialized builders. The legacy builder remains available in supported contexts; its options can be DAO-specific.

Passing a poll does not by itself execute a treasury action. An executable proposal must contain the relevant instructions and complete its governance execution process. A simulation checks the simulated state and does not guarantee later execution.
