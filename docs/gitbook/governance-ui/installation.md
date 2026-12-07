# Installation

Use [Governance.so](https://governance.so) in a supported browser. Browsing does not require a wallet. Connect a compatible Solana wallet, such as Phantom, Solflare, or a supported Ledger setup, when you need to sign.

## Network and wallet settings

Use the header's settings to review the selected cluster and RPC connection. The UI supports Mainnet and Devnet, predefined providers, and a validated custom HTTPS RPC endpoint. Verify the network before signing; a DAO or balance on one cluster may not exist on another.

Keep enough SOL in the signing wallet for required transaction fees and account creation. A transaction can still fail if permissions, balances, protocol state, or network conditions change.

## Install as an app

Where your browser supports it, use the app's installation control or the browser's install/add-to-home-screen action. Installation support varies by browser and device. An installed app still needs network access to load governance data and submit transactions.

Allow notifications only if you want them and the deployment supports delivery. Browser permission alone does not configure the server-side service.

## Running your own deployment

For development, build commands, server configuration, and deployment requirements, use the [repository README](https://github.com/OMG-Labs/grape-governance#readme). Optional integrations require their corresponding deployment configuration.
