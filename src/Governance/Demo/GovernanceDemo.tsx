import GovernancePower from '../GovernancePower';
import React from "react";
import { Dialog, useMediaQuery } from "@mui/material";
import { useWallet } from "@solana/wallet-adapter-react";
import ProposalPreviewBoundary from "./ProposalPreviewBoundary";
import { useSearchParams, useParams, useNavigate } from "react-router-dom";
import DaoPageLayout from "./DaoPageLayout";
import ProposalShare from "./ProposalShare";
import ProposalSettings from "./ProposalSettings";
import VoterBreakdown from "./VoterBreakdown";
import { recordedVoteLabel, proposalListStatus, compareProposalPriority, proposalOutcome, recentDecisionResult, matchesProposalFilter } from "./proposalListStatus";
import {
  getVoteRecordsByVoterIndexed,
  getRealmIndexed,
  getAllGovernancesIndexed,
  getAllProposalsIndexed,
} from "../api/queries";
import { GovernanceProposalV2View } from "../GovernanceProposalV2";


export const GRAPE_REALM = "By2sVGZXwfQq6rAiAM3rNPJ9iQfb5e2QhnF4YjJ4Bip";
const states = [
  "Draft",
  "Signing off",
  "Voting",
  "Succeeded",
  "Executing",
  "Completed",
  "Cancelled",
  "Defeated",
  "Execution error",
  "Vetoed",
];
const address = (value: any) => value?.toBase58?.() || String(value || "");

function ProposalTimeline({ entries, state }: { entries: any[]; state: number }) {
  const [now, setNow] = React.useState<number | null>(null);
  React.useEffect(() => {
    const update = () => setNow(Date.now() / 1000);
    update();
    const timer = window.setInterval(update, 30000);
    return () => window.clearInterval(timer);
  }, []);
  const active = state === 2;
  const current = now == null ? -1 : entries.reduce((last, entry, index) =>
    entry.at && entry.at <= now ? index : last, -1);
  return <ol className={`gd-proposal-timeline ${state === 9 ? "is-vetoed" : ""}`} aria-label="Proposal timeline">
    {entries.map((entry, index) => {
      const next = entries[index + 1];
      const reached = now != null && entry.at && entry.at <= now;
      const progress = reached && next?.at
        ? next.at <= now! ? 1
          : next.at > entry.at ? Math.max(0, Math.min(1, (now! - entry.at) / (next.at - entry.at))) : 0
        : 0;
      const isCurrent = current === index && active;
      return <li key={entry.key} className={isCurrent ? "is-current" : reached ? "is-reached" : ""}
        aria-current={isCurrent ? "step" : undefined}>
        <div className="gd-timeline-track" aria-hidden="true">
          <i /><span style={{ width: `${progress * 100}%` }} />
        </div>
        <span>{state === 9 && entry.key === "ends" ? "Vetoed" : entry.label}{isCurrent ? " · Now" : ""}
          {active && entry.key === "ends" && now != null && entry.at && entry.at > now && (
            <strong className="gd-time-left">
              {entry.at - now >= 86400 ? `${Math.floor((entry.at - now) / 86400)}d ${Math.floor((entry.at - now) / 3600) % 24}h`
                : entry.at - now < 60 ? "<1m" : `${Math.floor((entry.at - now) / 3600)}h ${Math.floor((entry.at - now) / 60) % 60}m`} left
            </strong>
          )}</span>
        {entry.at ? <time dateTime={new Date(entry.at * 1000).toISOString()}
          title={new Date(entry.at * 1000).toLocaleString(undefined, { dateStyle: "full", timeStyle: "long" })}>
          {new Date(entry.at * 1000).toLocaleString(undefined, {
            month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
          })}
        </time> : <span className="gd-timeline-pending">Pending</span>}
      </li>;
    })}
  </ol>;
}

function ProposalFrame({ mobile, open, onClose, children }: {
  mobile: boolean; open: boolean; onClose: () => void; children: React.ReactNode;
}) {
  if (!mobile) return <>{children}</>;
  return <Dialog open={open} onClose={onClose} fullScreen
    PaperProps={{ className: "governance-demo gd-live gd-mobile-proposal-dialog", "aria-label": "Selected proposal" }}>
    <div className="gd-mobile-proposal-toolbar">
      <button type="button" className="gd-secondary" onClick={onClose}>← Back to proposals</button>
      <a href="#gd-proposal-vote">Voting ↓</a>
    </div>
    {children}
  </Dialog>;
}

export default function GovernanceDemo({
  landing = false,
  governanceAddress,
}: {
  landing?: boolean;
  governanceAddress?: string;
}) {
  const mobile = useMediaQuery("(max-width:950px)");
  const route = useParams();
  const realmAddress = governanceAddress || route.governance || route.handlekey || GRAPE_REALM;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { publicKey } = useWallet();
  const walletAddress = address(publicKey);
  const [voteHistory, setVoteHistory] = React.useState<{
    wallet: string;
    voted: Map<string, any>;
    status: string;
  }>({ wallet: "", voted: new Map(), status: "loading" });
  const [proposals, setProposals] = React.useState<any[]>([]);
  const [realm, setRealm] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [refreshNote, setRefreshNote] = React.useState("");
  const loadedRealm = React.useRef("");
  const [revision, setRevision] = React.useState(0);
  const [filter, setFilter] = React.useState("");
  const [proposalFilter, setProposalFilter] = React.useState("all");
  const [expandedFor, setExpandedFor] = React.useState<string | null>(null);
  const requested = route.proposal || params.get("proposal");
  React.useEffect(() => {
    let cancelled = false;
    let running = false;
    let lastAttempt = 0;
    setLoading(loadedRealm.current !== realmAddress);
    setError("");
    const load = async () => {
      if (running || cancelled) return;
      running = true;
      lastAttempt = Date.now();
      try {
        const liveRealm = await getRealmIndexed(realmAddress);
        if (!liveRealm) throw new Error("DAO could not be loaded.");
        const owner = address(liveRealm.owner);
        const rules = await getAllGovernancesIndexed(realmAddress, owner);
        const rows = await getAllProposalsIndexed(
          rules.map((rule) => address(rule.pubkey)),
          owner,
          realmAddress
        );
        const sorted = [...rows].sort(compareProposalPriority);
        if (!cancelled) {
          loadedRealm.current = realmAddress;
          setRealm(liveRealm);
          setProposals(sorted);
          setRefreshNote("");
        }
      } catch (e) {
        if (!cancelled) {
          if (loadedRealm.current === realmAddress) setRefreshNote("Refresh failed. Showing previous results; retrying automatically.");
          else setError(e instanceof Error ? e.message : "Unable to load proposals.");
        }
      } finally {
        running = false;
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    const refreshVisible = () => {
      if (document.visibilityState !== "hidden" && Date.now() - lastAttempt >= 5000) void load();
    };
    const timer = window.setInterval(refreshVisible, 60000);
    window.addEventListener("focus", refreshVisible);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshVisible);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [revision, realmAddress]);
  React.useEffect(() => {
    if (!walletAddress || !realm) return;
    let cancelled = false;
    let running = false;
    setVoteHistory({
      wallet: walletAddress,
      voted: new Map(),
      status: "loading",
    });
    const load = async () => {
      if (running) return;
      running = true;
      try {
        const records = await getVoteRecordsByVoterIndexed(
          address(realm.owner),
          realmAddress,
          walletAddress
        );
        if (!Array.isArray(records))
          throw new Error("Vote history unavailable");
        const voted = new Map<string, any>(
          records
            .filter((record) => !record.account?.isRelinquished)
            .map((record) => [address(record.account?.proposal), record])
        );
        if (!cancelled)
          setVoteHistory({ wallet: walletAddress, voted, status: "ready" });
      } catch {
        if (!cancelled)
          setVoteHistory({
            wallet: walletAddress,
            voted: new Map(),
            status: "error",
          });
      } finally {
        running = false;
      }
    };
    void load();
    const timer = window.setInterval(load, 60000);
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [walletAddress, realm, revision, realmAddress]);
  const voteLabel = (id: string) =>
    !walletAddress
      ? null
      : voteHistory.wallet !== walletAddress || voteHistory.status === "loading"
      ? "Checking vote…"
      : voteHistory.status === "error"
      ? "Vote unavailable"
      : voteHistory.voted.has(id)
      ? recordedVoteLabel(voteHistory.voted.get(id), proposals.find((item) => address(item.pubkey) === id)?.account)
      : "Not voted";
  const daoName = realm?.account?.name || "DAO";
  const activeCount = proposals.filter(
    (item) => item.account.state === 2
  ).length;
  const noActiveVotes = !requested && activeCount === 0;
  const selected = requested
    ? proposals.find((item) => address(item.pubkey) === requested)
    : proposals[0];
  const selectedAddress = !noActiveVotes && selected ? address(selected.pubkey) : "";
  const expanded = expandedFor === selectedAddress;
  const setExpanded = (value: boolean | ((previous: boolean) => boolean)) => {
    const next = typeof value === "function" ? value(expanded) : value;
    setExpandedFor(next ? selectedAddress : null);
  };
  const recentDecisions = proposals.filter((item) => [3, 4, 5, 6, 7, 8, 9].includes(Number(item.account.state)));
  const visible = proposals.filter((item) =>
    String(item.account.name).toLowerCase().includes(filter.toLowerCase()) &&
    matchesProposalFilter(item.account, proposalFilter)
  );
  const select = (id: string) => {
    if (landing) navigate(`/proposal/${realmAddress}/${id}`);
    else setParams({ proposal: id });
    setExpanded(false);
  };

  const closeProposal = () => {
    if (landing || route.proposal) navigate(`/dao/${realmAddress}`);
    else setParams({});
    setExpandedFor(null);
  };

  return (
    <DaoPageLayout experimental={!landing} governanceAddress={realmAddress}>
      <main>
        <div className="gd-intro">
          <span className="gd-eyebrow">{daoName} GOVERNANCE</span>
          <h1>
            Your DAO.
            <br />
            <span>A clearer decision.</span>
          </h1>
          {realm && publicKey ? <GovernancePower key={`${realmAddress}:${walletAddress}`} compact realm={realm} governanceAddress={realmAddress} /> : <p>Real proposals. Real votes.</p>}
        </div>
        {loading ? (
          <p role="status">Loading DAO proposals…</p>
        ) : error ? (
          <div role="alert">
            <p>{error}</p>
            <button
              className="gd-secondary"
              onClick={() => setRevision((n) => n + 1)}
            >
              Retry loading
            </button>
          </div>
        ) : (
          <>
            <div className="gd-workspace">
              <ProposalFrame key={mobile ? requested || "list" : "desktop"} mobile={mobile} open={!!requested} onClose={closeProposal}>
              <section
                aria-label="Selected proposal"
                className="gd-live-proposal"
              >
                {noActiveVotes ? (
                  <section
                    className="gd-main gd-empty-state"
                    aria-labelledby="gd-empty-title"
                  >
                    <header className="gd-empty-heading">
                      <span className="gd-empty-icon" aria-hidden="true">✓</span>
                      <div>
                        <h2 id="gd-empty-title">No active votes</h2>
                        <p>You’re all caught up. Nothing is open for voting right now.</p>
                      </div>
                    </header>
                    {recentDecisions.length > 0 ? (
                      <>
                        <h3>Recent decisions</h3>
                        <div className="gd-scenario-list gd-recent-decisions">
                          {recentDecisions.slice(0, 3).map((item) => {
                            const outcome = proposalOutcome(item.account);
                            const result = recentDecisionResult(item.account);
                            const participation = voteLabel(address(item.pubkey));
                            const personalVote = participation?.startsWith("Voted")
                              ? `You ${participation.charAt(0).toLowerCase()}${participation.slice(1)}`
                              : participation === "Not voted" ? "You didn’t vote" : participation;
                            const completedAt = Number(item.account.votingCompletedAt?.toString() || 0);
                            const completedDate = new Date(completedAt * 1000);
                            const hasCompletedDate = completedAt > 0 && Number.isFinite(completedDate.getTime());
                            return (
                            <button
                              key={address(item.pubkey)}
                              className={[6, 9].includes(Number(item.account.state)) ? "is-dismissed" : undefined}
                              onClick={() => select(address(item.pubkey))}
                            >
                              <span>
                                <strong>{item.account.name}</strong>
                                <small className="gd-decision-meta">
                                  <span className={`gd-decision-outcome is-${outcome.tone}`}>{outcome.label}</span>
                                  {![6, 9].includes(Number(item.account.state)) && <span>{outcome.detail}</span>}
                                  {hasCompletedDate && (
                                    <time dateTime={completedDate.toISOString()} title={`Voting ended ${completedDate.toLocaleString()}`}>
                                      {completedDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                                    </time>
                                  )}
                                </small>
                                {(result || personalVote) && (
                                  <small className="gd-decision-summary">
                                    {result && <span title="Recorded ballot result; For percentage is based on For and Against voting power cast.">{result}</span>}
                                    {personalVote && <span>{personalVote}</span>}
                                  </small>
                                )}
                              </span>
                              <span className="gd-decision-arrow" aria-hidden="true">↗</span>
                            </button>
                          );})}
                        </div>
                      </>
                    ) : (
                      <p className="gd-footnote">
                        No completed decisions yet. Browse drafts in the proposal list.
                      </p>
                    )}
                    <button
                      className="gd-secondary gd-decisions-refresh"
                      onClick={() => setRevision((n) => n + 1)}
                    >
                      Check for new proposals
                    </button>
                  </section>
                ) : !selected ? (
                  <div className="gd-main gd-content">
                    <h2>
                      {requested
                        ? "Proposal not found in this DAO"
                        : "No proposals found"}
                    </h2>
                    <p>Select a proposal from the list or refresh.</p>
                    <button
                      className="gd-secondary"
                      onClick={() => {
                        if (landing) navigate(`/dao/${realmAddress}`);
                        else setParams({});
                        setRevision((n) => n + 1);
                      }}
                    >
                      Refresh proposals
                    </button>
                  </div>
                ) : (
                  <ProposalPreviewBoundary
                    key={`${selectedAddress}:${revision}`}
                    originalUrl={`/proposal/${realmAddress}/${selectedAddress}?view=advanced`}
                    onRetry={() => setRevision((n) => n + 1)}
                  >
                    <GovernanceProposalV2View
                      key={`${selectedAddress}:${revision}`}
                      governanceAddress={realmAddress}
                      governanceProposal={selectedAddress}
                      item={selected}
                      showGovernanceTitle={false}
                      renderSimple={(view: any) => (
                        <>
                          <article className="gd-main">
                            <div className="gd-card-top">
                              <span className="gd-eyebrow">
                                {daoName} PROPOSAL
                              </span>
                              <div className="gd-proposal-tools">
                                <span className="gd-pill">{view.stateLabel}</span>
                                {view.electorate && <span className="gd-pill">{view.electorate}{view.isPoll ? " poll" : " vote"}</span>}
                                <ProposalShare realm={realmAddress} proposal={selectedAddress} title={view.proposal.account.name} />
                              </div>
                            </div>
                            <div className="gd-content">
                              <h2>{view.proposal.account.name}</h2>
                              {(view.draftInstructionAction || view.draftSignOffAction) && <section className="gd-draft-instructions" aria-label="Draft proposal preparation">
                                <div>
                                  <span className="gd-eyebrow">PREPARE YOUR DRAFT</span>
                                  <h3>Prepare your proposal for sign-off</h3>
                                  <p>{view.instructionCount == null
                                    ? "Add the on-chain actions this proposal should execute if approved."
                                    : view.instructionCount > 0
                                    ? "Your draft has executable transactions attached. You can add instructions and signers until sign-off moves the proposal into voting."
                                    : "No executable transactions are attached yet. Add the on-chain actions this proposal should execute if approved, or leave it as a vote-only proposal."}</p>
                                  <p className="gd-draft-signer-note">Add a signer to require their sign-off. Voting starts once all required signers have signed off; instructions and signers can no longer be added once the proposal is in voting.</p>
                                </div>
                                <div className="gd-draft-instructions-action">
                                  {view.draftInstructionAction}
                                  {view.draftSignerAction}
                                  {view.draftSignOffAction}
                                </div>
                              </section>}
                              {view.proposal.account.state === 9 && <div className="gd-final-outcome" role="status"><strong>Vetoed · Voting closed</strong><p>This proposal cannot proceed to execution.</p><VoterBreakdown records={view.voterRecords ?? null} proposal={view.proposal} count={view.sentiment?.total} /></div>}
                              {view.author && (
                                <details className="gd-author">
                                  <summary>
                                    <span className="gd-author-name"><span className="gd-author-chevron" aria-hidden="true">›</span> By <strong>{view.author.address.slice(0, 4)}…{view.author.address.slice(-4)}</strong></span>
                                    <span className="gd-author-highlights">
                                      <span title="Current deposited voting power; excludes delegated power and plugin adjustments">
                                        {view.author.power == null ? "Power unavailable" : `${view.author.power} ${view.author.powerType.toLowerCase()} power`}
                                      </span>
                                      <span className={view.author.verification === "Verified" ? "gd-author-verified" : ""}>{view.author.verification === "Verified" ? "✓ Verified" : view.author.verification}</span>
                                      {realmAddress === GRAPE_REALM && <span>{view.author.reputation.replace(" reputation", " OG Reputation")}</span>}
                                    </span>
                                  </summary>
                                  <div className="gd-author-details">
                                    <div className="gd-author-signals">
                                      <section className="gd-author-signal" aria-label="Proposer voting power">
                                        <span className="gd-author-label">Voting power</span>
                                        <strong className="gd-author-value">{view.author.power ?? "Unavailable"}</strong>
                                        <span>{view.author.powerType}</span>
                                        <p>Current deposits only. Delegation and plugin adjustments are excluded.</p>
                                      </section>
                                      <section className="gd-author-signal" aria-label="Proposer identity verification">
                                        <span className="gd-author-label">Identity</span>
                                        <strong className={`gd-author-value ${view.author.verification === "Verified" ? "gd-author-verified" : ""}`}>
                                          {view.author.verification === "Verified" ? "✓ Verified" : view.author.verification}
                                        </strong>
                                        {view.author.verificationProviders?.length > 0 && (
                                          <div className="gd-author-providers" aria-label="Verified with">
                                            {view.author.verificationProviders.map((provider: string) => (
                                              <a key={provider} href={`https://verification.governance.so/dao/${realmAddress}/wallet/${view.author.address}`} target="_blank" rel="noopener noreferrer">{provider} ↗</a>
                                            ))}
                                          </div>
                                        )}
                                        <p>Identity verification in this DAO does not certify the proposal.</p>
                                      </section>
                                      {realmAddress === GRAPE_REALM && <section className="gd-author-signal" aria-label="Proposer OG Reputation">
                                        <span className="gd-author-label">OG Reputation</span>
                                        <strong className="gd-author-value">{view.author.reputation.replace(" reputation", " points")}</strong>
                                        <span>{view.author.season != null ? `Season ${view.author.season}${view.author.previousSeason ? " (previous)" : ""} · ${daoName}` : daoName}</span>
                                        <a href={`https://vine.governance.so/dao/${realmAddress}`} target="_blank" rel="noopener noreferrer">View OG Reputation ↗</a>
                                      </section>}
                                    </div>
                                    <a className="gd-author-address" href={`https://explorer.solana.com/address/${view.author.address}`} target="_blank" rel="noopener noreferrer">{view.author.address} ↗</a>
                                  </div>
                                </details>
                              )}
                              {view.timeline?.length > 0 && (
                                <ProposalTimeline entries={view.timeline} state={view.proposal.account.state} />
                              )}
                              {view.warning && (
                                <details className="gd-live-warning" open={view.proposal.account.state === 2}>
                                  <summary className="gd-security-summary">{view.proposal.account.state === 2 ? "Review before voting" : "Security findings"}</summary>
                                  <div className="gd-security-heading">
                                    <span className="gd-security-icon" aria-hidden="true">!</span>
                                    <strong>{view.warningTitle || "Review before voting"}</strong>
                                  </div>
                                  {view.warningFindings?.length > 0 ? <ul className="gd-security-findings">
                                    {view.warningFindings.map((finding: any, index: number) => <li key={index}>{finding.title}</li>)}
                                  </ul> : <p className="gd-security-copy">{view.warning}</p>}
                                  <p className="gd-security-copy">{view.votingBlocked
                                    ? "Do not approve or execute. Review the evidence; use Against or veto if eligible."
                                    : view.proposal.account.state === 2 ? "Verify the author and executable instructions before approving." : "Recorded findings for this closed proposal."}</p>
                                  <div className="gd-security-actions">
                                    <button className="gd-secondary" onClick={() => setExpanded(true)}>Review evidence & instructions</button>
                                    {view.proposal.account.state === 2 && !view.votingBlocked && <a href="#gd-proposal-vote">Voting options ↓</a>}
                                  </div>
                                  {view.proposal.account.state === 2 && view.oppositionActions && <div className="gd-security-opposition">{view.oppositionActions}</div>}

                                </details>
                              )}
                              {!view.isMultiChoiceProposal && (
                                <div className="gd-vote-overview">
                                  <section className="gd-vote-panel" aria-label="Approval progress">
                                    <h3>
                                      {view.proposal.account.state === 2 ? "Approval" : "Recorded votes"}
                                      {view.proposal.account.state === 2 && view.approval && (
                                        <span className="gd-target-label">
                                          {view.approval.thresholdReached ? "Target reached" : `${Math.floor(view.approval.progress * 10) / 10}% of target`}
                                        </span>
                                      )}
                                    </h3>

                                    <div hidden={view.proposal.account.state !== 2} className="gd-bar" data-target={view.approval ? "known" : "pending"} role="progressbar" aria-label="Approval progress"
                                      aria-valuemin={0} aria-valuemax={100}
                                      aria-valuenow={view.approval ? Math.min(100, Math.max(0, view.approval.progress)) : undefined}
                                      aria-valuetext={view.approval ? `${view.forVotes} For; ${view.approval.target} target` : "Threshold unavailable"}>
                                      <span style={{ width: `${view.approval ? Math.min(100, Math.max(0, view.approval.progress)) : 0}%`,
                                        background: view.approval?.passing ? undefined : "linear-gradient(90deg, var(--gov-accent), var(--gov-info))" }} />
                                    </div>
                                    <div className="gd-vote-metrics">
                                      <span>{view.forVotes} For{view.totalCastUi > 0 && ` · ${view.forPct.toFixed(1)}%`}</span>
                                      <span>{view.againstVotes} Against</span>
                                      <span>{view.approval ? `${view.approval.target} target` : "Threshold unavailable"}</span>
                                    </div>
                                    {view.approval && view.proposal.account.state === 2 && (
                                      <p className={view.approval.passing ? "gd-passing" : ""}
                                        title={view.approval.passing
                                          ? `${view.approval.surplus} above the approval target. For leads Against.`
                                          : `${view.approval.remaining} more For votes needed to reach the target and lead Against.`}>
                                        {view.approval.passing
                                          ? `Passing · +${view.approval.surplusCompact ?? view.approval.surplus} above target`
                                          : `${view.approval.remainingCompact ?? view.approval.remaining} more For needed`}
                                      </p>
                                    )}
                                  </section>
                                  <section className="gd-vote-panel" aria-label="Voter sentiment">
                                    <VoterBreakdown records={view.voterRecords ?? null} proposal={view.proposal} count={view.sentiment?.total} />
                                    {view.sentiment ? <>
                                      <div className="gd-vote-metrics">
                                        <span>{view.sentiment.for} For</span>
                                        <span>{view.sentiment.against} Against</span>
                                        {view.sentiment.veto > 0 && <span>{view.sentiment.veto} Veto</span>}
                                        {view.sentiment.other > 0 && <span>{view.sentiment.other} Other</span>}
                                      </div>
                                    </> : <p>Voter counts unavailable</p>}
                                  </section>
                                </div>
                              )}
                              {view.isMultiChoiceProposal && <VoterBreakdown records={view.voterRecords ?? null} proposal={view.proposal} count={view.sentiment?.total} />}
                              <div className="gd-live-description">
                                {view.description || (
                                  <p>
                                    {view.descriptionLoading
                                      ? "Loading proposal description…"
                                      : view.descriptionError ||
                                        "No inline description available."}
                                  </p>
                                )}
                              </div>
                              {view.descriptionUrl && (
                                <div className="gd-description-source">
                                  <a
                                    className="gd-description-source-link"
                                    href={view.descriptionUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    {/^https?:\/\/gist\.github\.com\//i.test(view.descriptionUrl)
                                      ? "Open GIST ↗"
                                      : "Read original description ↗"}
                                  </a>
                                </div>
                              )}
                              <section
                                className="gd-live-power"
                                aria-label="Your participation"
                              >
                                <span className="gd-eyebrow">
                                  YOUR PARTICIPATION
                                </span>
                                <p role="status">
                                  {!view.connected
                                    ? "Connect your wallet to check your vote."
                                    : view.hasVoted
                                    ? view.recordedChoice || `Vote recorded${
                                        view.hasVotedSide
                                          ? ` · ${view.hasVotedSide}`
                                          : ""
                                      }`
                                    : "You have not voted on this proposal."}
                                </p>
                              </section>
                              <section className="gd-execution-summary">
                                <h3>
                                  {view.instructionCount == null
                                    ? "Checking executable instructions…"
                                    : view.instructionCount > 0
                                    ? `${
                                        view.instructionCount
                                      } ${view.proposal.account.state === 9 ? "proposed" : "executable"} transaction${
                                        view.instructionCount === 1 ? "" : "s"
                                      }`
                                    : "No executable transactions attached"}
                                </h3>
                                <p>
                                  {view.proposal.account.state === 9 ? "Execution blocked — this proposal was vetoed." : view.instructionCount > 0
                                    ? "Approval authorizes these actions. Review amounts, recipients, and permission changes."
                                    : "The proposal description is not a substitute for checking its on-chain instructions."}
                                </p>
                                <div className="gd-asset-summary">
                                  {(view.assetSummary || []).map(
                                    (asset: any) => (
                                      <span key={asset.mint}>
                                        <strong>
                                          {Number(
                                            asset.amount
                                          ).toLocaleString()}{" "}
                                          {asset.name}
                                        </strong>
                                        <span>
                                          {" "}
                                          · {asset.recipients} recipient
                                          {asset.recipients === 1 ? "" : "s"}
                                        </span>
                                      </span>
                                    )
                                  )}
                                </div>
                                <button
                                  className="gd-secondary"
                                  onClick={() => setExpanded(true)}
                                >
                                  Review instructions & recipient checks
                                </button>
                              </section>
                              <section id="gd-proposal-vote" className="gd-voting-section" aria-label="Proposal voting">
                              {view.finalizeAction && <div className="gd-vote-unavailable">
                                <strong>Voting ended · Ready to finalize</strong>
                                <p>Finalize to record the outcome before executing any approved instructions.</p>
                                {view.finalizeAction}
                              </div>}
                              {view.finalizeAction ? null : view.proposal.account.state !== 2 && !view.isMultiChoiceProposal ? <div className="gd-footnote"><strong>{[0, 1].includes(view.proposal.account.state) ? "Voting has not started" : "Voting is closed"}</strong><span> · {view.stateLabel}</span>{view.hasVoted && <div><a href={`/proposal/${realmAddress}/${selectedAddress}?view=advanced`}>Manage recorded vote ↗</a></div>}</div> : view.actions ? (
                                <>
                                  <div className={view.isMultiChoiceProposal ? "gd-ballot-container" : "gd-live-actions"}>
                                    {view.actions}
                                  </div>
                                  <p className="gd-footnote">
                                    These are real voting actions. Review the
                                    wallet transaction before signing.
                                  </p>
                                </>
                              ) : (
                              <div className="gd-vote-unavailable" role="status">
                                <strong>{view.votingBlocked ? "Voting blocked" : view.isMultiChoiceProposal ? "Choose your voting option" : view.proposal.account.state !== 2 ? "Voting is closed" : "Voting controls unavailable"}</strong>
                                <p>{view.votingBlocked ? "Approval is blocked for this known malicious proposal. Review opposition options in the security notice above." : view.isMultiChoiceProposal ? "This proposal uses multiple voting options. Open the advanced view to review and vote." : view.proposal.account.state !== 2 ? `Proposal status: ${view.stateLabel}.` : "Open the advanced view to check voting availability for this proposal."}</p>
                                {!view.votingBlocked && view.proposal.account.state === 2 && <a className="gd-secondary" href={`/proposal/${realmAddress}/${selectedAddress}?view=advanced`}>Review proposal & voting options ↗</a>}
                              </div>)}
                              </section>
                              <div className="gd-actions gd-proposal-footer">
                                <button
                                  className="gd-secondary"
                                  aria-expanded={expanded}
                                  aria-controls="gd-full-details"
                                  onClick={() => setExpanded((value) => !value)}
                                >
                                  {expanded
                                    ? "Hide execution plan"
                                    : "Review execution plan & risks"}
                                </button>
                                <div className="gd-proposal-footer-tools">
                                <ProposalSettings settings={view.settings} management={view.management}
                                  advancedUrl={`/proposal/${realmAddress}/${selectedAddress}?view=advanced`} />
                                </div>
                              </div>
                            </div>
                          </article>
                          {expanded && (
                            <section
                              id="gd-full-details"
                              className="gd-full-details"
                              aria-label="Full proposal review"
                            >
                              {view.details}
                            </section>
                          )}
                        </>
                      )}
                    />
                  </ProposalPreviewBoundary>
                )}
              </section>
              </ProposalFrame>
              <aside
                id="gd-proposal-browser"
                tabIndex={-1}
                className="gd-sidebar"
              >
                <section className="gd-scenarios">
                  <span className="gd-eyebrow">{daoName}</span>
                  <h3>
                    {activeCount ? "Proposals" : "Proposal history"}{" "}
                    <span className="gd-active-count">
                      {
                        proposals.filter((item) => item.account.state === 2)
                          .length
                      }{" "}
                      voting
                    </span>
                  </h3>
                  <label className="gd-search">
                    Search proposals
                    <input
                      value={filter}
                      onChange={(event) => setFilter(event.target.value)}
                      type="search"
                      placeholder="Search by title"
                    />
                  </label>
                  <div className="gd-proposal-filters" role="group" aria-label="Filter proposals">
                    {[["all", "Overview"], ["voting", "Voting"], ["drafts", "Drafts"], ["history", "History"]].map(([value, label]) => (
                      <button key={value} aria-pressed={proposalFilter === value} onClick={() => setProposalFilter(value)}>{label}</button>
                    ))}
                  </div>
                  <div className="gd-scenario-list gd-proposal-list">
                    {visible.map((item) => {
                      const tally = proposalListStatus(item.account);
                      return (
                      <button
                        key={address(item.pubkey)}
                        aria-pressed={selectedAddress === address(item.pubkey)}
                        className={`${
                          selectedAddress === address(item.pubkey)
                            ? "is-selected"
                            : ""
                        } ${
                          item.account.state === 2 ? "is-voting" : "is-past"
                        } ${[6, 9].includes(Number(item.account.state)) ? "is-dismissed" : ""}`}
                        onClick={() => select(address(item.pubkey))}
                      >
                        <span className="gd-proposal-row-body">
                          <strong>{item.account.name}</strong>
                          <small>
                            <span className="gd-list-state">
                              {item.account.state === 2
                                ? "● Voting"
                                : states[item.account.state] || "Unknown"}
                            </span>
                            {voteLabel(address(item.pubkey)) && (
                              <span className="gd-vote-label">
                                {voteLabel(address(item.pubkey))}
                              </span>
                            )}
                          </small>
                          {tally && <small className="gd-list-tally" title={tally.detail}>{tally.label}</small>}
                        </span>
                        <span className="gd-proposal-row-arrow" aria-hidden="true">›</span>
                      </button>
                    );})}
                    {!visible.length && <p>No matching proposals.</p>}
                  </div>
                  <button
                    className="gd-secondary"
                    onClick={() => setRevision((n) => n + 1)}
                  >
                    Refresh proposals
                  </button>
                  <p className="gd-footnote" role="status">{refreshNote || "Updates every minute while this tab is visible."}</p>
                </section>
              </aside>
            </div>
          </>
        )}
      </main>
      <footer className="gd-footer">
        <span>
          {landing
            ? `${daoName} governance`
            : "Experimental presentation · Existing governance transactions"}
        </span>
      </footer>
    </DaoPageLayout>
  );
}
