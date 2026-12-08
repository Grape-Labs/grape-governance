# Grant tracking and member reviews

Grant tracking is an on-demand review tool under **DAO → Members**. It requires the deployment's history provider to be configured.

## Load and inspect

1. Choose **Load member grants**, select the distribution wallet, and choose **Find grants**.
2. Load older grant pages as needed. Each page scans up to 100 provider transactions.
3. Select a member's grant amount to open **Activity**.
4. Use **Scan deeper** to load up to 500 additional wallet transactions per click, or **Full available history** to extend the review beyond the first loaded grant.
5. Use **Continue governance history scan** if the initial governance scan requires more pages.

Members without loaded grants can also open a review, starting with a 90-day window. Not loaded means history has not been loaded; it does not mean no grants exist.

## What the review shows

- Loaded direct-wallet grants and beneficiary-attributed governance grants.
- Current liquid balance, decoded community-token swaps, incoming and outgoing transfers, and transaction links.
- A governance-position timeline reconciled to a finalized deposit snapshot.
- Up to the latest 10 recorded votes found in loaded token-owner-record history, with available power, choices, proposal links, and relinquished status.
- Current governance deposits compared with a selectable reference, including the amount and percentage of any decline.
- Historical reductions since the verified governance peak, and attributable governance power granted during the same interval.

The reference defaults to the highest completed-transaction governance position in reconciled loaded history. Before reconciliation it uses the highest weight among the latest ten loaded votes. A recorded vote can also be selected. A loaded-history peak is not necessarily an all-time high.

## Swap review threshold

The default threshold is 30% and can be changed in Members. It is a review preference, not an enforced DAO policy. Reopen an inspected review after changing it.

Each confirmed swap is compared with the applicable native community-token governance position. A withdrawal preserves the pre-withdrawal position as the review basis until a later deposit or revocation updates it. Percentages can exceed 100%. Incomplete, unreconciled, zero-basis, or ambiguous histories show an unavailable assessment. Voting-plugin positions and nonstandard governance/token programs are outside this review's supported basis.

## Interpret the evidence

A decoded swap counts as confirmed only when it uses the recipient's community token as input. Other outgoing transfers remain separate. Same-transaction transfers are grouped by net movement while preserving gross amounts as evidence. Neither a transfer nor a swap proves that particular granted tokens were sold.

The historical reduction summary uses UTC daily closing positions to net same-day withdrawals and redeposits. Later deposits can restore the current position without erasing earlier reductions. Cumulative decreases may count restored tokens again; they are not current missing tokens or proven sales.

Governance power granted during the period includes attributable third-party deposits after the verified peak through the current finalized snapshot. The peak-setting deposit is already part of the starting position. Self-funded and unattributed deposits remain separate. Issuing-authority evidence does not establish the authorizing grant proposal.

Liquid balances exclude governance deposits, staking, escrow, and other wallets. Totals cover loaded provider history only; member flags reflect inspected activity rather than a background scan of every member.
