# OG Reputation

OG Reputation, previously called Vine Reputation, supports DAO reputation spaces and point management.

## Open or add a space

Grape's **OG Reputation** navigation link opens its configured external space. Other DAOs see **Add OG Reputation**, which explains onboarding through treasury extensions and governance approval.

To prepare space operations, open **Treasury → Extensions → IntraDAO → OG Reputation**.

Supported operations include initialization and updates to authority, season, decay, and the reputation mint, plus adding, resetting, transferring, or closing reputation records. Actions depend on the selected space and authority.

## Batch points and setup helpers

- Import a CSV containing `wallet,amount`; a wallet-only row defaults to 1 point.
- Use **Use Treasury** or **Use Realm** to set a DAO ID, or generate a random DAO ID.
- Use the REP mint helper to create a mint and transfer its mint authority to the treasury wallet through the supported workflow.

Review the target space, season, recipients, and amounts before creating governance instructions. Creating a space does not automatically activate a DAO's external navigation integration. Reputation evidence and identity verification do not certify a proposal's instructions.
