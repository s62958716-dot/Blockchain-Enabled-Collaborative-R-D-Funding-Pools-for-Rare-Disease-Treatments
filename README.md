# 🌟 Blockchain-Enabled Collaborative R&D Funding Pools for Rare Disease Treatments

Welcome to a revolutionary platform that empowers communities to fund research and development for rare diseases! Using the Stacks blockchain and Clarity smart contracts, this project creates transparent, decentralized funding pools where patients, families, researchers, philanthropists, and organizations can collaborate to accelerate treatments for underserved conditions.

Rare diseases affect millions worldwide but often receive limited funding due to small patient populations. This Web3 solution solves that by enabling secure, immutable crowdfunding with built-in governance, milestone-based disbursements, and reward mechanisms—all without intermediaries.

## ✨ Features

🔄 Create dedicated funding pools for specific rare diseases  
💰 Contribute STX or custom tokens to pools with automated tracking  
🗳️ DAO-style governance for proposing and voting on R&D projects  
📈 Milestone verification to ensure funds are released only upon progress  
🏆 Rewards for contributors based on pool success  
🔒 Immutable audit trails for all transactions and decisions  
📊 Real-time dashboards for pool status and fund allocation  
🚫 Anti-fraud measures to prevent misuse  

## 🛠 How It Works

**For Contributors**  
- Browse or create a funding pool for a rare disease (e.g., via the PoolFactory contract).  
- Contribute STX or tokens using the FundingPool contract—your contribution is recorded immutably.  
- Earn governance tokens (via GovernanceToken) proportional to your stake for voting rights.  

**For Researchers**  
- Submit R&D proposals through the ProposalManager contract, including details like goals, timelines, and milestones.  
- Proposals are voted on by token holders using the VotingSystem.  
- If approved, funds are escrowed and disbursed via FundDisburser upon verified milestones (checked by MilestoneVerifier).  

**For Verifiers and Auditors**  
- Use query functions across contracts to view pool balances, proposals, votes, and disbursements.  
- The OracleIntegrator pulls external data (e.g., from trusted oracles) to confirm real-world milestones like clinical trial results.  

The system involves 7 interconnected Clarity smart contracts for modularity, security, and scalability. All interactions are atomic and leverage Stacks' Bitcoin-anchored security.

## 📜 Smart Contracts Overview

1. **PoolFactory.clar**  
   - Deploys new FundingPool instances for each rare disease.  
   - Ensures unique pool IDs and initializes governance parameters.  
   - Key functions: `create-pool (disease-name initial-goal)`  

2. **FundingPool.clar**  
   - Manages contributions, tracks total funds, and handles withdrawals/refunds.  
   - Integrates with token standards for STX or SIP-10 tokens.  
   - Key functions: `contribute (amount)`, `get-pool-balance`  

3. **GovernanceToken.clar** (SIP-10 compliant)  
   - Issues fungible tokens to contributors for voting power.  
   - Handles minting, burning, and transfers based on contributions.  
   - Key functions: `mint-tokens (recipient amount)`, `get-balance (principal)`  

4. **ProposalManager.clar**  
   - Allows submission and storage of R&D proposals with metadata (e.g., researcher info, budget).  
   - Validates proposals against pool rules.  
   - Key functions: `submit-proposal (title description budget milestones)`, `get-proposal-details (id)`  

5. **VotingSystem.clar**  
   - Facilitates time-bound voting on proposals using governance tokens.  
   - Tallies votes with quadratic voting to prevent whale dominance.  
   - Key functions: `vote-on-proposal (proposal-id yes/no amount)`, `end-vote (proposal-id)`  

6. **FundDisburser.clar**  
   - Escrows approved funds and releases them in tranches.  
   - Integrates with MilestoneVerifier for conditional payouts.  
   - Key functions: `disburse-tranche (proposal-id amount recipient)`, `refund-contributors (pool-id)`  

7. **MilestoneVerifier.clar**  
   - Verifies proposal milestones using on-chain data or oracle inputs.  
   - Triggers disbursements or penalties upon verification.  
   - Key functions: `submit-proof (proposal-id milestone-id evidence)`, `verify-milestone (proposal-id milestone-id)`  

## 🚀 Getting Started

1. Install the Clarinet SDK for Clarity development.  
2. Clone this repo and deploy contracts to Stacks testnet.  
3. Interact via the Hiro Wallet or custom dApp frontend.  
4. Test end-to-end: Create a pool, contribute, propose, vote, and disburse!  