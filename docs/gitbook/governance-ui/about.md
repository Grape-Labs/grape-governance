# About

Governance.so is Grape's interface for DAOs using Solana SPL Governance. It combines everyday proposal review and voting with treasury instruction builders and tools for understanding participation and token distributions.

## Current experience

The DAO screen places a searchable proposal navigator beside the selected proposal on desktop. Mobile starts with the list and opens proposal details after selection. You can switch between the new and old UI while keeping the DAO or proposal context.

Proposal review includes the description, lifecycle, recorded votes, executable instructions, and available proposer evidence. Treasury extensions let authorized participants prepare operations for governance approval. Members and Stats provide participation and governance-position information, with on-demand grant reviews where history services are configured.

## Availability

Each DAO controls its community and council mints, proposal thresholds, voting periods, veto rules, and voter-weight plugins. Connecting a wallet does not by itself grant proposal or voting rights. Plugin-based voting is available only through supported integrations.

Grape-specific identity, security, and reputation checks apply to Grape's configured realm. Other DAOs do not automatically inherit those requirements. OG Reputation space creation is available through treasury extensions; the external reputation navigation integration is currently enabled for Grape.

Protocol extensions depend on the selected wallet, its authorities and assets, the deployed configuration, and upstream services. Sanctum appears only on deployments configured for it. Notifications require browser permission and a configured delivery service. History-based reviews cover the records actually loaded.

These pages describe the workflows implemented in the Governance UI source. A deployment must include the corresponding release and configuration for a feature to appear.
