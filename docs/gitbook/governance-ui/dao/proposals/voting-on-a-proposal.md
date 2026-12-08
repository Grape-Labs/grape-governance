# Voting on a Proposal

1. Connect the wallet that owns the applicable governance deposit or holds its delegated authority.
2. Open a proposal in **Voting** and review its instructions and voting rules.
3. Check the community or council voting power for that proposal.
4. Complete the ballot, review the confirmation, and sign in your wallet.
5. Check the recorded vote after confirmation.

## Supported ballots

| Ballot | How to vote |
| --- | --- |
| Single-choice | Select one option. |
| Full-weight multiple-choice | Select options within the proposal's selection limits; each selected option receives full vote weight. |
| Weighted | Allocate power among options within the configured limits; allocations must total 100%. |

An **Against** action is available only when the proposal includes a deny option. Polls without that option do not show Against. Closed polls display recorded totals and option shares. Shares use the power allocated to options, not wallet counts or the entire eligible supply.

## Why a voting action may be unavailable

The UI checks the proposal state, duration, cool-off rules, governing mint, voting power, and signer authority. Wallet-held tokens may need to be deposited or registered through the DAO's supported voting integration. The proposal's community or council configuration determines which voter-weight plugin applies. Unsupported plugin configurations remain unavailable.

## Veto

Veto is available only where the DAO has configured the relevant electorate and threshold. Eligible council members or their delegates can veto community proposals when enabled. The signer must own or be delegated the selected token-owner record. Review the confirmation and sign the transaction.

After voting closes, recorded-vote management is separate from casting a new vote. Relinquishing a recorded vote does not reopen voting.
