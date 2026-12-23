import { PublicKey, TokenAmount, Connection } from '@solana/web3.js';
import { loadStatsVotes, summarizeStatsMembers } from './statsLoading';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import axios from "axios";
import { DataGrid, GridColDef, GridValueGetterParams } from '@mui/x-data-grid';
import moment from 'moment';
import {createUmi} from "@metaplex-foundation/umi-bundle-defaults";
import {getRealms, RequestStatus} from "gspl-directory";
import {publicKey as UmiPK} from "@metaplex-foundation/umi";
import { resolveRealmMetadata } from './api/realmMetadata';

import { GovernanceStatsSummaryView } from './GovernanceStatsSummary';

import { 
    tryGetName,
} from '@cardinal/namespaces';

//import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, Legend, BarChart, Bar } from 'recharts';
//import { BarChart, LineChart } from '@mui/x-charts';

import {
    Chart,
    BarSeries,
    LineSeries,
    Title,
    ArgumentAxis,
    ValueAxis,
    Legend
  } from '@devexpress/dx-react-chart-material-ui';
import { Stack, Animation, Palette } from '@devexpress/dx-react-chart';
//import { withStyles } from '@mui/styles';

import React, { useCallback } from 'react';
import { Link, useParams, useSearchParams } from "react-router-dom";
import { styled, useTheme } from '@mui/material/styles';
import {
  Typography,
  Button,
  Grid,
  Box,
  Paper,
  Avatar,
  Table,
  TableContainer,
  TableCell,
  TableHead,
  TableBody,
  TableFooter,
  TableRow,
  TablePagination,
  Collapse,
  Tooltip,
  CircularProgress,
  LinearProgress,
  Card, 
  CardContent,
  Chip,
} from '@mui/material/';

import { GovernanceHeaderView } from './GovernanceHeaderView';
import GovernanceStatsParticipationTableView from './GovernanceStatsParticipationTable';
import GovernanceNavigation from './GovernanceNavigation'; 
import {
    fetchGovernanceLookupFile,
    getFileFromLookup
} from './CachedStorageHelpers'; 

import { formatAmount, getFormattedNumberToLocale } from '../utils/grapeTools/helpers';
import { getBackedTokenMetadata } from '../utils/grapeTools/strataHelpers';
import ExplorerView from '../utils/grapeTools/Explorer';
import { getProfilePicture } from '@solflare-wallet/pfp';
import { findDisplayName } from '../utils/name-service';
import Jazzicon, { jsNumberForAddress } from 'react-jazzicon';

import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import ShareIcon from '@mui/icons-material/Share';
import DownloadIcon from '@mui/icons-material/Download';
import AssuredWorkloadIcon from '@mui/icons-material/AssuredWorkload';
import Chat from '@mui/icons-material/Chat';
import FirstPageIcon from '@mui/icons-material/FirstPage';
import KeyboardArrowLeft from '@mui/icons-material/KeyboardArrowLeft';
import KeyboardArrowRight from '@mui/icons-material/KeyboardArrowRight';
import LastPageIcon from '@mui/icons-material/LastPage';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import IconButton from '@mui/material/IconButton';

import { 
    getRealmIndexed,
    getProposalIndexed,
    getAllProposalsIndexed,
    getAllGovernancesIndexed,
    getAllTokenOwnerRecordsIndexed,
    getRealmConfigIndexed,
    getVoteRecordsIndexed,
} from './api/queries';

import PropTypes from 'prop-types';
import { 
    RPC_CONNECTION, 
    GGAPI_STORAGE_POOL } from '../utils/grapeTools/constants';

const GOVERNANNCE_STATE = {
    0:'Draft',
    1:'Signing Off',
    2:'Voting',
    3:'Succeeded',
    4:'Executing',
    5:'Completed',
    6:'Cancelled',
    7:'Defeated',
    8:'Executing with Errors!',
    9:'Vetoed',
}
const EXCLUDED_COMMUNITY_STATES = new Set<number>([6, 9]); // cancelled + vetoed

TablePaginationActions.propTypes = {
    count: PropTypes.number.isRequired,
    onPageChange: PropTypes.func.isRequired,
    page: PropTypes.number.isRequired,
    rowsPerPage: PropTypes.number.isRequired,
};

function TablePaginationActions(props) {
    const theme = useTheme();
    const { count, page, rowsPerPage, onPageChange } = props;
  
    const handleFirstPageButtonClick = (event) => {
        onPageChange(event, 0);
    };

    const handleBackButtonClick = (event) => {
        onPageChange(event, page - 1);
    };
  
    const handleNextButtonClick = (event) => {
        onPageChange(event, page + 1);
    };
  
    const handleLastPageButtonClick = (event) => {
        onPageChange(event, Math.max(0, Math.ceil(count / rowsPerPage) - 1));
    };
    
    return (
        <Box sx={{ flexShrink: 0, ml: 2.5 }}>
            <IconButton
                onClick={handleFirstPageButtonClick}
                disabled={page === 0}
                aria-label="first page"
            >
                {theme.direction === "rtl" ? <LastPageIcon /> : <FirstPageIcon />}
            </IconButton>
            <IconButton
                onClick={handleBackButtonClick}
                disabled={page === 0}
                aria-label="previous page"
            >
                {theme.direction === "rtl" ? (
                    <KeyboardArrowRight />
                ) : (
                    <KeyboardArrowLeft />
                )}
            </IconButton>
            <IconButton
                onClick={handleNextButtonClick}
                disabled={page >= Math.ceil(count / rowsPerPage) - 1}
                aria-label="next page"
            >
                {theme.direction === "rtl" ? (
                    <KeyboardArrowLeft />
                ) : (
                    <KeyboardArrowRight />
                )}
            </IconButton>
            <IconButton
                onClick={handleLastPageButtonClick}
                disabled={page >= Math.ceil(count / rowsPerPage) - 1}
                aria-label="last page"
            >
                {theme.direction === "rtl" ? <FirstPageIcon /> : <LastPageIcon />}
            </IconButton>
        </Box>
    );
  }

export function GovernanceStatsView(props: any) {
    const [searchParams, setSearchParams] = useSearchParams();
    const {handlekey} = useParams<{ handlekey: string }>();
    const urlParams = searchParams.get("pkey") || searchParams.get("address") || handlekey || props.governanceAddress;
    const governanceAddress = urlParams;
    const [governanceLookup, setGovernanceLookup] = React.useState(null);
    const [storagePool, setStoragePool] = React.useState(GGAPI_STORAGE_POOL);
    const [cachedGovernance, setCachedGovernance] = React.useState(null);
    const [cachedMemberMap, setCachedMemberMap] = React.useState(null);
    const [startTime, setStartTime] = React.useState(null);
    const [endTime, setEndTime] = React.useState(null);
    
    const [loadingMessage, setLoadingMessage] = React.useState("Loading Stats...");
    const [loading, setLoading] = React.useState(Boolean(governanceAddress));
    const [members, setMembers] = React.useState(null);
    const connection = RPC_CONNECTION;
    const { publicKey, wallet } = useWallet();
    const [realm, setRealm] = React.useState(null);
    const [realmName, setRealmName] = React.useState(null);
    const [participating, setParticipating] = React.useState(false)
    const [participatingRealm, setParticipatingRealm] = React.useState(null)

    const [totalDepositedVotes, setTotalDepositedVotes] = React.useState(null);
    const [totalCouncilVotes, setTotalCouncilVotes] = React.useState(null);
    const [totalParticipants, setTotalParticipants] = React.useState(null);
    const [activeParticipants, setActiveParticipants] = React.useState(null);
    const [votingParticipants, setVotingParticipants] = React.useState(null);
    const [totalVotesCasted, setTotalVotesCasted] = React.useState(null);
    const [totalUnstakedVotes, setTotalUnstakedVotes] = React.useState(null);
    const [totalDepositedCouncilVotes, setDepositedTotalCouncilVotes] = React.useState(null);
    const [top10Participants, setTop10Participants] = React.useState(null);
    const [governingTokenMint, setGoverningTokenMint] = React.useState(null);
    const [governingTokenDecimals, setGoverningTokenDecimals] = React.useState(null);
    const [circulatingSupply, setCirculatingSupply] = React.useState(null);
    const [cachedTimestamp, setCachedTimestamp] = React.useState(null);
    const [pluginDao, setPluginDao] = React.useState(null);
    const [gsplMetadata, setGSPLMetadata] = React.useState(null);

    const [quorumPercentage, setQuorumPercentage] = React.useState<string | null>(null);
    const [activeParticipationPercentage, setActiveParticipationPercentage] = React.useState<string | null>(null);
    const [votingParticipationPercentage, setVotingParticipationPercentage] = React.useState<string | null>(null);
    const [top10GovernanceShare, setTop10GovernanceShare] = React.useState<string | null>(null);
    const [councilVoteShare, setCouncilVoteShare] = React.useState<string | null>(null);

    const [mostParticipatedProposal, setMostParticipatedProposal] = React.useState(null);
    const [averageVotesPerProposal, setAverageVotesPerProposal] = React.useState(null);
    const [proposalParticipationStats, setProposalParticipationStats] = React.useState([]);

    const [proposalsPerMonthArray, setProposalsPerMonthArray] = React.useState<any[]>([]);
    const [participationArray, setParticipationArray] = React.useState<any[]>([]);

    const [governanceProposals, setGovernanceProposals] = React.useState<any[]>([]);
    const [governanceParticipants, setGovernanceParticipants] = React.useState<any[]>([]);

    const [flaggedAuthors, setFlaggedAuthors] = React.useState<any[]>([]);
    const [showFlaggedAuthors, setShowFlaggedAuthors] = React.useState(false);

    const [paginationModel, setPaginationModel] = React.useState<GridPaginationModel>({
        page: 0,
        pageSize: 10,
    });

    const CONFIG = UmiPK("GrVTaSRsanVMK7dP4YZnxTV6oWLcsFDV1w6MHGvWnWCS");
    const initGrapeGovernanceDirectory = async() => {
        try{
            const umi = createUmi(RPC_CONNECTION);
            const entries = await getRealms(umi, CONFIG, RequestStatus.Approved);
            //console.log("Entries: "+JSON.stringify(entries));
            return entries;
        } catch(e){
            console.log("Could not load GSPDL");
        }
    }

    function getProposalAuthorKey(p: any): string | null {
        // 1) best: explicit proposer / author if present
        const proposer =
            p?.account?.proposer?.toBase58?.() ||
            p?.account?.proposer?.toString?.();

        if (proposer) return proposer;

        // 2) tokenOwnerRecord (then map TOR -> wallet using trecords later)
        const tor =
            p?.account?.tokenOwnerRecord?.toBase58?.() ||
            p?.account?.tokenOwnerRecord?.toString?.();

        if (tor) return `TOR:${tor}`;

        return null;
    }

    const getGovernanceMembers = async (signal: AbortSignal) => {
        setLoading(true);
        setMembers(null);
        setGSPLMetadata(null);
        setProposalsPerMonthArray([]);
        setLoadingMessage("Loading DAO…");
        setStartTime(Date.now());
        try {
                const grealm = await getRealmIndexed(governanceAddress);
                if (signal.aborted) return;
                const realmPk = new PublicKey(grealm.pubkey);
                const mint = new PublicKey(grealm.account.communityMint);
                const communityMintStr = mint.toBase58();
                setRealm(grealm);
                setRealmName(grealm.account.name);
                setGoverningTokenMint(communityMintStr);

                // Compact pages already have a DAO header. Branding never blocks stats.
                if (!props.compactLayout) {
                    void initGrapeGovernanceDirectory()
                        .then(entries => signal.aborted ? null : resolveRealmMetadata(grealm, entries))
                        .then(metadata => { if (!signal.aborted && metadata) setGSPLMetadata(metadata); })
                        .catch(error => console.warn('Stats header metadata unavailable', error));
                }

                setLoadingMessage("Loading proposals…");
                const [config, tknSupply, gap] = await Promise.all([
                    getRealmConfigIndexed(null, grealm.owner, realmPk),
                    connection.getTokenSupply(mint),
                    getAllGovernancesIndexed(governanceAddress, grealm.owner).then(rules =>
                        getAllProposalsIndexed(rules.map(item => item.pubkey.toBase58()), null, governanceAddress)
                    ),
                ]);
                if (signal.aborted) return;
                setPluginDao(!!config?.account?.communityTokenConfig?.voterWeightAddin);
                const thisTokenDecimals = tknSupply.value.decimals;
                setGoverningTokenDecimals(thisTokenDecimals);
                setCirculatingSupply(tknSupply);

                const filteredGap = (gap || []).filter((p: any) => {
                    const state = Number(p?.account?.state ?? -1);

                    const proposalMintStr =
                        p?.account?.governingTokenMint?.toBase58?.() ||
                        p?.account?.governingTokenMint?.toString?.() ||
                        "";

                    const isCommunityProposal = proposalMintStr === communityMintStr;

                    // exclude ONLY community proposals that are cancelled/vetoed
                    if (isCommunityProposal && EXCLUDED_COMMUNITY_STATES.has(state)) return false;

                    return true;
                });


                const gapAll = gap || []; // all proposals (includes vetoed/cancelled)
                setGovernanceProposals(filteredGap);

                const excludedCommunityProposals = gapAll.filter((p: any) => {
                const state = Number(p?.account?.state ?? -1);

                const mintStr =
                    p?.account?.governingTokenMint?.toBase58?.() ||
                    p?.account?.governingTokenMint?.toString?.() ||
                    "";

                const isCommunityProposal = mintStr === communityMintStr;
                return isCommunityProposal && EXCLUDED_COMMUNITY_STATES.has(state);
                });

                const flaggedAuthorsMap: Record<string, any> = {};

                for (const p of excludedCommunityProposals) {
                const state = Number(p?.account?.state ?? -1);
                const authorKey = getProposalAuthorKey(p);
                if (!authorKey) continue;

                const k = authorKey;
                if (!flaggedAuthorsMap[k]) {
                    flaggedAuthorsMap[k] = {
                    authorKey: k, // wallet or TOR:xxx
                    vetoed: 0,
                    cancelled: 0,
                    totalFlagged: 0,
                    proposals: [],
                    lastFlaggedAt: 0,
                    };
                }

                if (state === 9) flaggedAuthorsMap[k].vetoed++;
                if (state === 6) flaggedAuthorsMap[k].cancelled++;

                flaggedAuthorsMap[k].totalFlagged++;
                const ts = Number(p?.account?.draftAt ?? p?.account?.votingAt ?? 0);
                flaggedAuthorsMap[k].lastFlaggedAt = Math.max(flaggedAuthorsMap[k].lastFlaggedAt, ts);

                flaggedAuthorsMap[k].proposals.push({
                    pubkey: p.pubkey.toBase58(),
                    title: p.account?.name,
                    state: GOVERNANNCE_STATE[state] || String(state),
                    draftAt: p.account?.draftAt ?? null,
                    votingAt: p.account?.votingAt ?? null,
                });
                }

                const flaggedAuthorsArray = Object.values(flaggedAuthorsMap)
                .sort((a: any, b: any) => b.totalFlagged - a.totalFlagged);

                //console.log("gap: ", gap);
                //setGovernanceProposals(gap);
                //setGovernanceProposals(filteredGap);

                const proposalsByMonthMap: Record<string, { created: number; completed: number }> = {};
                for (const proposal of filteredGap) {
                    const createdAt = Number(proposal?.account?.draftAt || proposal?.account?.votingAt || 0);
                    if (!createdAt) continue;

                    const createdDate = new Date(createdAt * 1000);
                    const monthKey = `${createdDate.getFullYear()}-${String(createdDate.getMonth() + 1).padStart(2, '0')}`;
                    if (!proposalsByMonthMap[monthKey]) {
                        proposalsByMonthMap[monthKey] = { created: 0, completed: 0 };
                    }

                    proposalsByMonthMap[monthKey].created += 1;
                    if (Number(proposal?.account?.state) === 5) {
                        proposalsByMonthMap[monthKey].completed += 1;
                    }
                }

                const monthlySeries = Object.entries(proposalsByMonthMap)
                    .sort(([a], [b]) => new Date(`${a}-01`).getTime() - new Date(`${b}-01`).getTime())
                    .map(([month, stats]) => ({
                        monthKey: month,
                        period: moment(`${month}-01`).format('MMM YY'),
                        created: Number(stats?.created || 0),
                        completed: Number(stats?.completed || 0),
                    }));

                const maxChartPoints = 18;
                let tproposalsPerMonthArray = monthlySeries;

                if (monthlySeries.length > maxChartPoints) {
                    const bucketSize = Math.ceil(monthlySeries.length / maxChartPoints);
                    const bucketedSeries: any[] = [];

                    for (let i = 0; i < monthlySeries.length; i += bucketSize) {
                        const bucket = monthlySeries.slice(i, i + bucketSize);
                        if (!bucket.length) continue;

                        const first = bucket[0];
                        const last = bucket[bucket.length - 1];
                        const created = bucket.reduce((sum, row) => sum + Number(row.created || 0), 0);
                        const completed = bucket.reduce((sum, row) => sum + Number(row.completed || 0), 0);

                        const label =
                            bucket.length === 1
                                ? first.period
                                : `${moment(`${first.monthKey}-01`).format('MMM')} - ${moment(`${last.monthKey}-01`).format('MMM YY')}`;

                        bucketedSeries.push({
                            monthKey: first.monthKey,
                            period: label,
                            created,
                            completed,
                        });
                    }

                    tproposalsPerMonthArray = bucketedSeries;
                }

                setProposalsPerMonthArray(tproposalsPerMonthArray);
                setLoadingMessage("Getting Participation...");
                const participationProposals = filteredGap.filter(
                    (proposal: any) => Number(proposal?.account?.state) !== 0
                );
                const [trecords, recordsByProposal] = await Promise.all([
                    getAllTokenOwnerRecordsIndexed(realmPk.toBase58(), grealm.owner),
                    loadStatsVotes(
                        participationProposals,
                        (proposal: any) => getVoteRecordsIndexed(
                            proposal.pubkey.toBase58(), grealm.owner, governanceAddress, true
                        ).catch(error => {
                            console.warn("Vote record fetch failed", proposal.pubkey.toBase58(), error);
                            return [];
                        }),
                        (count: number) => setLoadingMessage(
                            `Loaded participation for ${count} of ${participationProposals.length} proposals…`
                        ),
                        signal
                    ),
                ]);
                if (signal.aborted) return;


                setLoadingMessage("Processing Participation Data...");

                // Build proposal metadata lookup
                const proposalMetaMap: Record<string, any> = {};
                for (const p of filteredGap) {
                    proposalMetaMap[p.pubkey.toBase58()] = {
                        title: p.account.name,
                        mint: p.account.governingTokenMint.toBase58(),
                        draftAt: p.account.draftAt,
                        signingOffAt: p.account.signingOffAt,
                        votingAt: p.account.votingAt,
                        votingCompletedAt: p.account.votingCompletedAt,
                        proposalState: p.account.state,
                    };
                }

                const proposalParticipationStats = participationProposals
                    .map((p, index) => ({
                        title: p.account.name,
                        pubkey: p.pubkey.toBase58(),
                        totalVotes: recordsByProposal[index].length,
                        state: GOVERNANNCE_STATE[p.account.state] || 'Unknown',
                    }));
                
                // Group vote records by wallet
                const voteRecordMap = {};
                for (const vr of recordsByProposal.flat()) {
                    const wallet = vr.account.governingTokenOwner;
                    const proposalId = vr.account.proposal;
                    const proposalMeta = proposalMetaMap[proposalId] || {};

                    if (!voteRecordMap[wallet]) voteRecordMap[wallet] = [];

                    voteRecordMap[wallet].push({
                        pubkey:proposalId,
                        proposalTitle: proposalMeta.title,
                        proposalMint: proposalMeta.mint,
                        voteType: vr.account.vote?.voteType,
                        voteWeight: vr.account.voterWeight ?? 0,
                        draftAt: proposalMeta.draftAt,
                        signingOffAt: proposalMeta.signingOffAt,
                        votingAt: proposalMeta.votingAt,
                        votingCompletedAt: proposalMeta.votingCompletedAt,
                        proposalState: proposalMeta.proposalState,
                        communityMint: communityMintStr,
                        communityDecimals: thisTokenDecimals,
                        rawVote: vr.account.vote,
                    });
                }

                const torToWallet: Record<string, string> = {};
                for (const r of trecords) {
                // r.pubkey is the TokenOwnerRecord account address
                const torPk = r?.pubkey?.toBase58?.() || String(r?.pubkey);
                const walletPk = r?.account?.governingTokenOwner?.toBase58?.() || String(r?.account?.governingTokenOwner);
                if (torPk && walletPk) torToWallet[torPk] = walletPk;
                }

                const resolvedFlaggedAuthors = flaggedAuthorsArray.map((a: any) => {
                if (typeof a.authorKey === "string" && a.authorKey.startsWith("TOR:")) {
                    const tor = a.authorKey.slice(4);
                    return { ...a, wallet: torToWallet[tor] || null, tor };
                }
                return { ...a, wallet: a.authorKey, tor: null };
                });

                setFlaggedAuthors(resolvedFlaggedAuthors);

                // Build participant array
                setLoadingMessage("Merging Data...");
                // Step 1: Group token owner records by wallet
                const groupedRecords = {};

                for (const trecord of trecords) {
                    const wallet = trecord.account.governingTokenOwner.toBase58();
                    const mint = trecord.account.governingTokenMint.toBase58();

                    if (!groupedRecords[wallet]) {
                        groupedRecords[wallet] = {
                        wallet,
                        voteHistory: [],
                        staked: {
                            governingTokenDepositAmount: 0,
                            governingCouncilDepositAmount: 0,
                        },
                        };
                    }

                    // Apply decimals only for community mint
                    if (mint === communityMintStr) {
                        groupedRecords[wallet].staked.governingTokenDepositAmount +=
                        +(Number(trecord.account.governingTokenDepositAmount || 0) / Math.pow(10, thisTokenDecimals || 0)).toFixed(0);
                    } else {
                        // Council mint always uses 0 decimals (raw integer)
                        groupedRecords[wallet].staked.governingCouncilDepositAmount +=
                        Number(trecord.account.governingTokenDepositAmount || 0);
                    }
                }

                // Step 2: Merge vote history and compute stats
                const participantArray = [];

                for (const wallet in groupedRecords) {
                    const record = groupedRecords[wallet];
                    const voteHistory = voteRecordMap[wallet] || [];

                    const voteStats = {
                        total: voteHistory.length,
                        approve: voteHistory.filter(v => v.voteType === 0).length,
                        deny: voteHistory.filter(v => v.voteType === 1).length,
                        abstain: voteHistory.filter(v => v.voteType === 2).length,
                    };

                    // Determine first/last participation by draftAt
                    const draftTimestamps = voteHistory
                        .map(v => v.draftAt)
                        .filter(ts => typeof ts === 'number' && ts > 0);

                    const firstVoteAt = draftTimestamps.length > 0 ? Math.min(...draftTimestamps) : null;
                    const lastVoteAt = draftTimestamps.length > 0 ? Math.max(...draftTimestamps) : null;

                    participantArray.push({
                        wallet,
                        voteStats,
                        voteHistory,
                        firstVoteAt,
                        lastVoteAt,
                        staked: record.staked,
                    });
                }

                const participationMap = {};
                participantArray.forEach((p) => {
                    const seenMonths = new Set();
                    p.voteHistory.forEach(v => {
                        const date = new Date((v.draftAt || 0) * 1000);
                        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                        if (!seenMonths.has(key)) {
                        participationMap[key] = (participationMap[key] || new Set()).add(p.wallet);
                        seenMonths.add(key);
                        }
                    });
                });

                // Convert Set to count
                const tparticipationArray = Object.entries(participationMap)
                    .map(([month, set]) => ({ month, voters: set?.size }))
                    .sort((a, b) => new Date(a.month).getTime() - new Date(b.month).getTime());

                setParticipationArray(tparticipationArray);

                const sortedProposalsByParticipation = proposalParticipationStats.sort((a, b) => b.totalVotes - a.totalVotes);

                const mostParticipatedProposal = sortedProposalsByParticipation[0];
                const averageVotesPerProposal = proposalParticipationStats.length > 0
                ? (proposalParticipationStats.reduce((sum, p) => sum + p.totalVotes, 0) / proposalParticipationStats.length).toFixed(1)
                : null;

                // Optional: save to state
                setMostParticipatedProposal(mostParticipatedProposal);
                setAverageVotesPerProposal(averageVotesPerProposal);
                setProposalParticipationStats(proposalParticipationStats);

                setGovernanceParticipants(participantArray);

                {
                    const {
                        members: memberRows, active: lParticipants, voting: aParticipants,
                        deposits: tVotes, councilDeposits: tDepositedCouncilVotesCasted,
                        votes: tVotesCasted, councilVotes: tCouncilVotes, unstaked: tUnstakedVotes,
                    } = summarizeStatsMembers(trecords, grealm.account.config?.councilMint);
                    const tParticipants = memberRows.length;
                    setTotalUnstakedVotes(tUnstakedVotes > 0 ? tUnstakedVotes : null);
                    setTotalDepositedVotes(tVotes > 0 ? tVotes : null);
                    setTotalVotesCasted(tVotesCasted > 0 ? tVotesCasted : null);
                    setTotalCouncilVotes(tCouncilVotes > 0 ? tCouncilVotes : null);
                    setDepositedTotalCouncilVotes(tDepositedCouncilVotesCasted > 0 ? tDepositedCouncilVotesCasted : null);
                    setTotalParticipants(tParticipants > 0 ? tParticipants : null);
                    setActiveParticipants(lParticipants > 0 ? lParticipants : null);
                    setVotingParticipants(aParticipants > 0 ? aParticipants : null);

                    const presortedResults = memberRows.sort((a,b) => (a.totalVotesCount > b.totalVotesCount) ? 1 : -1);
                    const sortedResults = presortedResults.sort((a,b) => (Number(a.governingTokenDepositAmount) < Number(b.governingTokenDepositAmount)) ? 1 : -1);

                    let top10 = null;
                    let count = 0;
                    let totalTopVotes = 0;
                    let totalTopSupply = 0;
                    let totalTopCirculatingSupply = 0;
                    let totalTopGovernanceSupply = 0;
                    for (var member of sortedResults){
                        if (count < 10){
                            totalTopVotes += Number(member.governingTokenDepositAmount)/Math.pow(10, thisTokenDecimals || 0);
                            if (tknSupply && Number(tknSupply.value.amount) > 0){
                                totalTopCirculatingSupply += (Number(member.governingTokenDepositAmount)/Number(tknSupply.value.amount))*100
                                totalTopGovernanceSupply += (Number(member.governingTokenDepositAmount)/tVotes)*100
                            }
                        }
                        count++
                    }

                    top10 = {
                        votes:totalTopVotes,
                        percentageOfSupply:totalTopCirculatingSupply,
                        percentageOfGovernanceSupply:totalTopGovernanceSupply
                    }

                    const quorumPercentage = tknSupply?.value?.amount
                        ? ((tVotes / Number(tknSupply.value.amount)) * 100).toFixed(2)
                        : null;

                    const activeParticipationPercentage = tParticipants
                        ? ((lParticipants / tParticipants) * 100).toFixed(1)
                        : null;

                    const votingParticipationPercentage = tParticipants
                        ? ((aParticipants / tParticipants) * 100).toFixed(1)
                        : null;

                    const top10GovernanceShare = top10
                        ? Number(top10.percentageOfGovernanceSupply || 0).toFixed(2)
                        : null;

                    const councilVoteShare = tDepositedCouncilVotesCasted && tVotes
                        ? ((tDepositedCouncilVotesCasted / tVotes) * 100).toFixed(2)
                        : null;

                    setQuorumPercentage(quorumPercentage);
                    setActiveParticipationPercentage(activeParticipationPercentage);
                    setVotingParticipationPercentage(votingParticipationPercentage);
                    setTop10GovernanceShare(top10GovernanceShare);
                    setCouncilVoteShare(councilVoteShare);

                    if (top10)
                        setTop10Participants(top10);
                    setMembers(sortedResults);
                }
            
        } catch (error) {
            console.error("Could not load governance stats", error);
        } finally {
            if (!signal.aborted) {
                setLoading(false);
                setEndTime(Date.now());
            }
        }
    };

    React.useEffect(() => {
        const controller = new AbortController();
        if (governanceAddress) void getGovernanceMembers(controller.signal);
        return () => controller.abort();
    }, [governanceAddress]);

    const sortedFlaggedAuthors = React.useMemo(() => {
        return (flaggedAuthors || [])
            .slice()
            .sort((a: any, b: any) =>
            (Number(b.vetoed || 0) - Number(a.vetoed || 0)) ||
            (Number(b.totalFlagged || 0) - Number(a.totalFlagged || 0)) ||
            (Number(b.lastFlaggedAt || 0) - Number(a.lastFlaggedAt || 0))
            );
    }, [flaggedAuthors]);

    const proposalChart = React.useMemo(() => (
        proposalsPerMonthArray?.length > 0 && (
            <Card sx={{ my: 4 }}>
                <CardContent>
                    <Paper
                        sx={{
                            overflowX: 'auto',
                            p: 1,
                            borderRadius: 2,
                            background: 'linear-gradient(160deg, rgba(255,255,255,0.05), rgba(255,255,255,0.015))',
                            border: '1px solid rgba(255,255,255,0.08)',
                        }}
                    >
                        <Box sx={{ minWidth: Math.max(640, proposalsPerMonthArray.length * 58) }}>
                            <Chart data={proposalsPerMonthArray}>
                                <Palette scheme={['#4DA3FF', '#DDE8F7']} />
                                <ArgumentAxis />
                                <ValueAxis />
                                <BarSeries valueField="created" argumentField="period" name="Created" />
                                <BarSeries valueField="completed" argumentField="period" name="Completed" />
                                <Animation />
                                <Legend />
                                <Title text="Proposals Created vs Completed (Successful)" />
                            </Chart>
                        </Box>
                    </Paper>
                </CardContent>
            </Card>
        )
    ), [proposalsPerMonthArray]);

    if (loading) {
        return (
            <Box sx={{ mt: 3 }}>
                {proposalChart}
                <Box role="status" sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="body2" sx={{ mb: 1 }}>{loadingMessage}</Typography>
                    <LinearProgress color="inherit" />
                </Box>
            </Box>
        );
    } else {
            if (members){
                return (
                    <Box
                        sx={{
                            mt:6,
                            background: 'rgba(0, 0, 0, 0.6)',
                            borderRadius: '17px',
                            overflow: 'hidden',
                            p:1
                        }} 
                    > 
                        {realm &&
                            <>
                                <Grid container>
                                    {!props.compactLayout && <GovernanceHeaderView
                                        governanceName={realmName}
                                        governanceAddress={governanceAddress}
                                        gsplMetadata={gsplMetadata}
                                    />}
                                    <Grid item xs={6} container justifyContent="flex-end">
                                        {props.showGovernanceNavigation !== false && <GovernanceNavigation governanceAddress={governanceAddress} />}
                                    </Grid>
                                </Grid>
                            </>
                        }
                        {pluginDao ?
                            <>
                                <Box sx={{ p:1, textAlign:'center'}}>
                                    <Typography variant="h5">This DAO is using a Voter Plugin additional voter stake weight information coming soon...</Typography>
                                </Box>
                            </>
                        :
                            <></>
                        }

                        {proposalChart}

                        <GovernanceStatsSummaryView
                            activeParticipants={activeParticipants}
                            votingParticipants={votingParticipants}
                            totalParticipants={totalParticipants}
                            totalDepositedVotes={totalDepositedVotes}
                            totalDepositedCouncilVotes={totalDepositedCouncilVotes}
                            governingTokenDecimals={governingTokenDecimals}
                            circulatingSupply={circulatingSupply}
                            members={members}
                            quorumPercentage={quorumPercentage}
                            activeParticipationPercentage={activeParticipationPercentage}
                            votingParticipationPercentage={votingParticipationPercentage}
                            top10GovernanceShare={top10GovernanceShare}
                            councilVoteShare={councilVoteShare}
                            top10Participants={top10Participants}
                            mostParticipatedProposal={mostParticipatedProposal}
                            averageVotesPerProposal={averageVotesPerProposal}
                            proposalParticipationStats={proposalParticipationStats}
                            proposals={governanceProposals}
                            participationSeries={participationArray}
                            participantArray={governanceParticipants}
                            flaggedAuthors={sortedFlaggedAuthors}
                        />

                        {/*participationArray?.length > 0 && (
                            <Card sx={{ my: 4 }}>
                                <CardContent>
                                <Typography variant="h6" gutterBottom>
                                    Voter Participation Per Month
                                </Typography>
                                <Paper sx={{ overflowX: 'auto' }}>
                                    <Chart data={participationArray}>
                                    <ArgumentAxis />
                                    <ValueAxis />

                                    <LineSeries valueField="voters" argumentField="month" name="Voters" />

                                    <Animation />
                                    <Legend />
                                    <Title text="Monthly Voter Participation" />
                                    </Chart>
                                </Paper>
                                </CardContent>
                            </Card>
                        )*/}

                        <GovernanceStatsParticipationTableView
                            proposals={governanceProposals}
                            members={members}
                            participantArray={governanceParticipants}
                            onDateRangeCalculated={({ start, end }) => {
                                console.log('Calculated date range:', start, end);
                                // set default filters or use it elsewhere
                            }}
                            />


                                                   {sortedFlaggedAuthors?.length > 0 && (
                                <Paper
                                    elevation={0}
                                    sx={{
                                    my: 1.5,
                                    px: 1.25,
                                    py: 0.75,
                                    borderRadius: 2,
                                    background: "rgba(0,0,0,0.35)",
                                    border: "1px solid rgba(255,255,255,0.08)",
                                    }}
                                >
                                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                        <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1 }}>
                                        Flagged authors
                                        </Typography>

                                        <Chip
                                        size="small"
                                        label={sortedFlaggedAuthors.length}
                                        sx={{ height: 20, "& .MuiChip-label": { px: 0.75, fontSize: 12 } }}
                                        />

                                        {showFlaggedAuthors && (
                                        <Typography variant="caption" sx={{ opacity: 0.75, lineHeight: 1 }}>
                                            sorted by vetoes
                                        </Typography>
                                        )}
                                    </Box>

                                    <Tooltip title={showFlaggedAuthors ? "Hide flagged authors" : "Show flagged authors"}>
                                        <IconButton
                                        size="small"
                                        onClick={() => setShowFlaggedAuthors((v) => !v)}
                                        sx={{ p: 0.5 }}
                                        >
                                        {showFlaggedAuthors ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                        </IconButton>
                                    </Tooltip>
                                    </Box>

                                    <Collapse in={showFlaggedAuthors} timeout="auto" unmountOnExit>
                                    <Box sx={{ mt: 1 }}>
                                        <DataGrid
                                        autoHeight
                                        density="compact"
                                        disableRowSelectionOnClick
                                        hideFooterSelectedRowCount
                                        rows={sortedFlaggedAuthors.map((x, idx) => ({ id: idx, ...x }))}
                                        columns={[
                                            {
                                            field: "wallet",
                                            headerName: "Author",
                                            flex: 1,
                                            minWidth: 220,
                                            renderCell: (params) =>
                                                params.value ? (
                                                <ExplorerView address={params.value} type="address" />
                                                ) : (
                                                <Typography variant="caption">Unknown</Typography>
                                                ),
                                            },
                                            { field: "vetoed", headerName: "Veto", width: 80 },
                                            { field: "cancelled", headerName: "Canc", width: 80 },
                                            { field: "totalFlagged", headerName: "Total", width: 80 },
                                            {
                                            field: "lastFlaggedAt",
                                            headerName: "Last",
                                            width: 120,
                                            valueGetter: (p) =>
                                                p?.row?.lastFlaggedAt ? moment.unix(Number(p.row.lastFlaggedAt)).fromNow() : "",
                                            },
                                        ]}
                                        initialState={{ pagination: { page: 0, pageSize: 5 } }}
                                        rowsPerPageOptions={[5, 10, 25]}
                                        sx={{
                                            border: "none",
                                            "& .MuiDataGrid-columnHeaders": { minHeight: 34, maxHeight: 34 },
                                            "& .MuiDataGrid-columnHeader": { py: 0 },
                                            "& .MuiDataGrid-cell": { py: 0 },
                                        }}
                                        />
                                    </Box>
                                    </Collapse>
                                </Paper>
                                )}
                        
                        {endTime &&
                            <Typography 
                                variant="caption"
                                sx={{textAlign:'center'}}
                            >
                                Stats loaded in {((endTime - startTime) / 1000).toFixed(2)}s<br/>
                                {cachedTimestamp &&
                                    <>Cached: {moment.unix(Number(cachedTimestamp)).format("MMMM D, YYYY, h:mm a") }<br/></>
                                }
                                Cache Node: {storagePool}
                            </Typography>
                        }
                    </Box>
                                
                );
            }else{
                /*
                if (!participating){
                    return (
                        <Box
                            sx={{
                                background: 'rgba(0, 0, 0, 0.6)',
                                borderRadius: '17px',
                                p:4
                            }} 
                        > 
                            <Typography variant="h4">
                                You are not participating in this governance
                            </Typography>
                        </Box>
                    );
                } else {
                    */
                return (
                    <Box
                        sx={{
                            mt:6,
                            background: 'rgba(0, 0, 0, 0.5)',
                            borderRadius: '17px',
                            p:4,
                            alignItems: 'center', textAlign: 'center'
                        }} 
                    > 
                        <Typography variant="caption">Governance Stats {governanceAddress}</Typography>
                        
                    </Box>
                );
                
            }
            
        }
    
}
