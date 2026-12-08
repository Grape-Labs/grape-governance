# Publishing the Governance UI documentation

Prepared on 7 December 2026 against the current Governance UI source. These files are a publication bundle, not evidence that the live GitBook has changed. No GitBook write connection or Git Sync destination has been established in this workspace.

## Destination and page mapping

Target section: https://grapedao.gitbook.io/products/readme-1

Copy the contents of `governance-ui/` into the existing GitBook source directory for `readme-1/`, or apply each page to its existing editor page. Keep existing page IDs and slugs. A directory's `README.md` replaces that directory's landing page. Other Markdown filenames retain existing slugs, including `wi_creating_proposal.md`.

Merge `governance-ui/SUMMARY.md` into the product book's existing table of contents; do not replace the entire Products book navigation. Add the two new pages beneath DAO:

- `grant-tracking.md`: Grant tracking and member reviews.
- `og-reputation.md`: OG Reputation.

The bundle covers all 25 pages listed by the existing Governance UI landing page, plus these two additions. It replaces stale instructions and old screenshots with text grounded in current controls. Fresh screenshots can be added after verifying the deployed UI; old screenshots should not be carried over as current instructions.

## Source checks

| Topic | Primary repository evidence |
| --- | --- |
| Active routes | `src/App.tsx` |
| Directory controls | `src/Governance/GovernanceDirectory.tsx` |
| DAO navigation and UI switch | `src/Governance/Demo/GrapeDaoNavigation.tsx` |
| Proposal browsing and ballots | `src/Governance/Demo/`, `README.md` sections DAO and Proposal Experience / Ballots and voting eligibility |
| Council eligibility and management | `src/Governance/Demo/councilDelegationPolicy.ts`, `CouncilDelegationPage.tsx` in the same directory |
| Community/council power and delegation | `src/Governance/GovernancePower.tsx` |
| Treasury extensions and visibility gates | `src/Governance/Treasury/plugins/ExtensionsMenu.tsx` |
| Staking operations | `src/Governance/Treasury/plugins/StakeValidatorView.tsx` |
| Stake-account summary | `src/Governance/Treasury/StakeAccountsPanel.tsx` |
| Grant review | `src/Governance/Members/GrantTrackingView.tsx`, `README.md` Grant tracking section |
| OG Reputation | `src/Governance/Treasury/plugins/OgReputationView.tsx`, `src/Governance/ogReputationInstructions.ts`, `README.md` IntraDAO section |
| Stats and profile | `src/Governance/GovernanceStats.tsx`, `src/Governance/MyGovernance.tsx` |
| Setup and deployment | `README.md`, `src/Header/Header.tsx` |

Existing GitBook landing, About, Voting on a Proposal, and Extensions pages were fetched for comparison. The landing page supplied the complete existing page inventory. Individual legacy pages outside those samples were replaced according to that inventory and current source, not claimed as individually audited.

## Validation and release checks

Local Markdown links and table-of-contents targets have been checked. The writing distinguishes native deposits from plugin power, governance instructions from direct wallet funding, and loaded history from complete history. No application behavior changed for this documentation task.

Before publishing, confirm the deployed release includes the documented features, merge into the actual Git Sync source or editor, and preview the page hierarchy and internal links in GitBook. Verify optional protocol services and provider-backed grant review in the deployment. The local bundle does not establish live service availability or completion of a wallet transaction.
