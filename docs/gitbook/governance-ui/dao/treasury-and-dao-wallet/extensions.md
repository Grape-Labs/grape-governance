# Extensions

Open a treasury wallet's **Extensions** menu to build operations using its governance context. Availability depends on the selected rules wallet, assets, authorities, your eligibility, deployment configuration, and protocol services.

| Category | Available tools |
| --- | --- |
| Governance Tools | Governance configuration changes, DAO decommission workflows, and treasury-wallet creation proposals. |
| Proposal Builder | Drafts, polls, custom instructions with simulation flow, and memo instructions. |
| Treasury Operations | SOL/SPL sends, batch sends, token management, program authority management, token housekeeping, and validator staking. |
| DeFi & Automation | Jupiter swaps, Jupiter DCA, Streamflow instructions, and configured Sanctum LST swaps. |
| Identity & Claims | Token metadata, Mythic metadata, SNS domains, directory operations, and claims. |
| IntraDAO | IntraDAO action flows and OG Reputation space management. |
| Info | Governing mints, voting thresholds, proposal minimums, timing, wallet context, and queue status. |

## Build and queue

Use **Queue Instructions Only** to stage instruction sets before assembling a proposal. Review the pending queue and instruction order before submission. Queueing alone does not send treasury funds or approve an action.

## Treasury capabilities

**Send / Batch Send:** prepare SOL or supported SPL token transfers, including multi-recipient operations.

**Token Manager / Housekeeping:** prepare token creation, minting, authority updates, burns, and token-account closure as supported by the selected assets and authority.

**Program Authority:** queue authority transfer or revocation, program upgrades, and buffer closure. Direct connected-wallet funding is a separate action.

**Validator Staking:** prepare creation or delegation of stake, changes to eligible existing stake, deactivation, withdrawal, and closure. On-chain stake state and cooldown determine which actions are available. Excess-SOL/MEV harvesting is offered for eligible accounts; rewards and amounts depend on the account's verified state.

**DeFi:** build the selected protocol's instructions, then review amounts, tokens, recipients, and timing. Quotes, protocol conditions, and account state may change before an approved proposal executes. Sanctum is shown only when the deployment is configured for it.

For reputation management, see [OG Reputation](../og-reputation.md).
