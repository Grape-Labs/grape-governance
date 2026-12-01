import { GrapeExtensionEligibilityNotice } from '../../GrapeProposalEligibilityNotice';
import { web3 } from "@coral-xyz/anchor";
import React, { useCallback } from "react";
import axios from "axios";

import {
  PublicKey,
  Transaction,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";

import {
  Avatar,
  Collapse,
  Stack,
  Typography,
  Button,
  Box,
  Tooltip,
  DialogTitle,
  Dialog,
  DialogContent,
  MenuItem,
  TextField,
  IconButton,
  Switch,
  FormControlLabel,
  Chip,
  ListItemIcon,
} from "@mui/material/";

import { styled } from "@mui/material/styles";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletError } from "@solana/wallet-adapter-base";
import { useSnackbar } from "notistack";

import SwapVertIcon from "@mui/icons-material/SwapVert";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import SettingsIcon from "@mui/icons-material/Settings";
import CloseIcon from "@mui/icons-material/Close";

import AdvancedProposalView from "./AdvancedProposalView";
import { RPC_CONNECTION } from "../../../utils/grapeTools/constants";
import {
  SOL_MINT,
  fetchGovernanceWalletTokenOptions,
  formatWalletTokenOptionLabel,
  normalizeMintInput,
  shortMintLabel,
  type WalletTokenOption,
} from "./swapTokenOptions";

// -------------------- Dialog header --------------------
export interface DialogTitleProps {
  id: string;
  children?: React.ReactNode;
  onClose: () => void;
}

const BootstrapDialogTitle = (props: DialogTitleProps) => {
  const { children, onClose, ...other } = props;
  return (
    <DialogTitle sx={{ m: 0, p: 2 }} {...other}>
      {children}
      {onClose ? (
        <IconButton
          aria-label="close"
          onClick={onClose}
          sx={{
            position: "absolute",
            right: 8,
            top: 8,
            color: (theme) => theme.palette.grey[500],
          }}
        >
          <CloseIcon />
        </IconButton>
      ) : null}
    </DialogTitle>
  );
};

const BootstrapDialog = styled(Dialog)(({ theme }) => ({
  "& .MuDialogContent-root": { padding: theme.spacing(2) },
  "& .MuDialogActions-root": { padding: theme.spacing(1) },
}));

// -------------------- Helpers --------------------
const isPk = (s: string) => {
  try {
    // eslint-disable-next-line no-new
    new PublicKey(s);
    return true;
  } catch {
    return false;
  }
};

const decodeJupIx = (ix: any, governanceSigner: string) => {
  return new TransactionInstruction({
    programId: new PublicKey(ix.programId),
    keys: (ix.accounts || []).map((k: any) => {
      const pk = new PublicKey(k.pubkey);
      const isGovernanceSigner = pk.toBase58() === governanceSigner;

      return {
        pubkey: pk,
        isSigner: isGovernanceSigner || !!k.isSigner,
        isWritable: !!k.isWritable,
      };
    }),
    data: Buffer.from(ix.data, "base64"),
  });
};

async function getMintDecimals(mint: string): Promise<number> {
  // SOL/wSOL is 9 decimals
  if (mint === SOL_MINT) return 9;

  const pk = new PublicKey(mint);
  const ai = await RPC_CONNECTION.getParsedAccountInfo(pk);
  const parsed: any = ai?.value?.data;
  const dec = parsed?.parsed?.info?.decimals;

  if (typeof dec === "number") return dec;

  // Fallback (should not happen for real mint accounts)
  return 9;
}

const JUP_API_KEY = process.env.APP_JUP_API_KEY?.trim();

// if you have an API key, use api.jup.ag; otherwise use lite-api.jup.ag
const JUP_BASE = JUP_API_KEY ? "https://api.jup.ag" : "https://lite-api.jup.ag";

const JUP = {
  quoteUrl: `${JUP_BASE}/swap/v1/quote`,
  // keep your swap-instructions URL aligned with the same base:
  swapInstructionsUrl: `${JUP_BASE}/swap/v1/swap-instructions`,
  priceV3Url: `${JUP_BASE}/price/v3`, // (only for prices, not quote)
};

const jupHeaders = () => (JUP_API_KEY ? { "x-api-key": JUP_API_KEY } : {});

export default function JupiterSwapView(props: any) {
  const realm = props?.realm;
  const rulesWallet = props?.rulesWallet;
  const governanceNativeWallet = props?.governanceNativeWallet;

  const handleCloseExtMenu = props?.handleCloseExtMenu;
  const setExpandedLoader = props?.setExpandedLoader;
  const setInstructions = props?.setInstructions;
  const [editProposalAddress, setEditProposalAddress] = React.useState(props?.editProposalAddress);

  const { publicKey } = useWallet();
  const { enqueueSnackbar } = useSnackbar();

  const [open, setOpen] = React.useState(false);
  const [openAdvanced, setOpenAdvanced] = React.useState(false);

  const [proposalTitle, setProposalTitle] = React.useState<string | null>(null);
  const [proposalDescription, setProposalDescription] = React.useState<string | null>(null);

  const [governingMint, setGoverningMint] = React.useState<any>(null);
  const [isGoverningMintSelectable, setIsGoverningMintSelectable] = React.useState(true);
  const [isGoverningMintCouncilSelected, setIsGoverningMintCouncilSelected] = React.useState(true);
  const [isDraft, setIsDraft] = React.useState(false);

  // Swap form
  const [inputMint, setInputMint] = React.useState<string>(SOL_MINT);
  const [outputMint, setOutputMint] = React.useState<string>("");
  const [customOutputMint, setCustomOutputMint] = React.useState<string>("");
  const [outputMintMode, setOutputMintMode] = React.useState<"select" | "custom">("select");
  const [uiAmount, setUiAmount] = React.useState<string>("0.01");
  const [slippageBps, setSlippageBps] = React.useState<string>("50");
  const [wrapUnwrapSol, setWrapUnwrapSol] = React.useState<boolean>(true);
  const [onlyDirectRoutes, setOnlyDirectRoutes] = React.useState<boolean>(false);
  const [walletTokenOptions, setWalletTokenOptions] = React.useState<WalletTokenOption[]>([]);
  const [loadingWalletTokenOptions, setLoadingWalletTokenOptions] = React.useState(false);

  const [quoteSummary, setQuoteSummary] = React.useState<any>(null);
  const [loadingQuote, setLoadingQuote] = React.useState(false);
  const [building, setBuilding] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const quoteGeneration = React.useRef(0);
  React.useEffect(() => {
    quoteGeneration.current++;
    setQuoteSummary(null);
    setLoadingQuote(false);
  }, [inputMint, outputMint, customOutputMint, outputMintMode, uiAmount, slippageBps, onlyDirectRoutes, wrapUnwrapSol, governanceNativeWallet, open]);

  const onError = useCallback(
    (error: WalletError) => {
      enqueueSnackbar(error.message ? `${error.name}: ${error.message}` : error.name, { variant: "error" });
      console.error(error);
    },
    [enqueueSnackbar]
  );

  const handleClickOpen = () => setOpen(true);
  const handleClose = () => {
    setOpen(false);
    if (handleCloseExtMenu) handleCloseExtMenu();
  };
  const handleCloseDialog = () => {
    if (building) return;
    setOpen(false);
    if (handleCloseExtMenu) handleCloseExtMenu();
  };
  const handleAdvancedToggle = () => setOpenAdvanced((v) => !v);

  const toggleGoverningMintSelected = (council: boolean) => {
    if (council) {
      setIsGoverningMintCouncilSelected(true);
      setGoverningMint(realm?.account.config.councilMint);
    } else {
      setIsGoverningMintCouncilSelected(false);
      setGoverningMint(realm?.communityMint);
    }
  };

  React.useEffect(() => {
    setIsGoverningMintSelectable(false);
    if (realm && realm?.account.config?.councilMint) {
      setGoverningMint(realm?.account.config.councilMint);
      setIsGoverningMintCouncilSelected(true);
      if (realm && realm?.account?.communityMint) {
        if (Number(rulesWallet.account.config.minCommunityTokensToCreateProposal) !== 18446744073709551615) {
          setGoverningMint(realm?.account.communityMint);
          setIsGoverningMintSelectable(true);
          setIsGoverningMintCouncilSelected(false);
        }
      }
    } else {
      if (realm && realm?.account?.communityMint) {
        setGoverningMint(realm?.account.communityMint);
        setIsGoverningMintCouncilSelected(false);
      }
    }
  }, []);

  React.useEffect(() => {
    if (!open || !governanceNativeWallet || !isPk(governanceNativeWallet)) return;

    let cancelled = false;
    setLoadingWalletTokenOptions(true);
    fetchGovernanceWalletTokenOptions(governanceNativeWallet)
      .then((options) => {
        if (cancelled) return;
        setWalletTokenOptions(options);
        const availableInputOptions = options.filter((option) => option.balanceUi > 0);
        if (availableInputOptions.length && !availableInputOptions.some((option) => option.mint === inputMint)) {
          setInputMint(availableInputOptions[0].mint);
        }
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Failed to load governance wallet tokens", error);
      })
      .finally(() => {
        if (!cancelled) setLoadingWalletTokenOptions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [governanceNativeWallet, open]);

  // ---- your existing chunk + simulate pattern (no ALT support here) ----
  const chunkInstructions = (instructions: TransactionInstruction[], chunkSize: number) => {
    const chunks: TransactionInstruction[][] = [];
    for (let i = 0; i < instructions.length; i += chunkSize) chunks.push(instructions.slice(i, i + chunkSize));
    return chunks;
  };

  const simulateIx = async (transaction: Transaction): Promise<boolean> => {
    try {
      const { blockhash } = await RPC_CONNECTION.getLatestBlockhash();
      const payerKey = new PublicKey(governanceNativeWallet);
      const transactionIxs: TransactionInstruction[] = transaction.instructions;

      for (const instructionChunk of chunkInstructions(transactionIxs, 10)) {
        
        const simulateIx = async (transaction: Transaction): Promise<boolean> => {
        try {
            const { blockhash } = await RPC_CONNECTION.getLatestBlockhash();

            transaction.recentBlockhash = blockhash;
            transaction.feePayer = new PublicKey(governanceNativeWallet);

            // ✅ LEGACY overload (no config object allowed)
            const sim = await RPC_CONNECTION.simulateTransaction(
            transaction,
            [],     // no signers
            false   // don't include accounts
            );

            if (sim.value.err) {
            console.error("Simulation error:", sim.value.err);
            return false;
            }

            return true;
        } catch (e) {
            console.error("simulateIx error:", e);
            return false;
        }
        };

      }
      return true;
    } catch (e) {
      console.error("simulateIx error:", e);
      return false;
    }
  };

  const fetchQuote = async () => {
  if (!governanceNativeWallet) return;

  const inMint = normalizeMintInput(inputMint);
  const outMint = normalizeMintInput(outputMintMode === "custom" ? customOutputMint : outputMint);

  if (!isPk(inMint) || !isPk(outMint)) {
    enqueueSnackbar("Invalid mint(s). Use 'SOL' or a valid mint address.", { variant: "warning" });
    return;
  }

  const amt = Number(uiAmount);
  if (!Number.isFinite(amt) || amt <= 0) {
    enqueueSnackbar("Enter a valid amount > 0", { variant: "warning" });
    return;
  }

  const generation = ++quoteGeneration.current;
  setLoadingQuote(true);
  setQuoteSummary(null);

  try {
    const [inDec, outDec] = await Promise.all([getMintDecimals(inMint), getMintDecimals(outMint)]);
    const amountRaw = Math.floor(amt * Math.pow(10, inDec));
    const slip = Math.max(1, Math.min(5000, parseInt(slippageBps || "50", 10) || 50));

    const { data: quote } = await axios.get(JUP.quoteUrl, {
      params: {
        inputMint: inMint,
        outputMint: outMint,
        amount: amountRaw,            // uint64 in the spec; number is fine unless huge
        slippageBps: slip,            // uint16
        swapMode: "ExactIn",          // default per spec, but explicit is nice
        onlyDirectRoutes: onlyDirectRoutes, // boolean (don’t send "true"/"false" strings)
        restrictIntermediateTokens: true, // default true per spec
        maxAccounts: 20,
        instructionVersion: "V1", // default
      },
      headers: jupHeaders(),
      timeout: 15_000,
    });

    if (!quote || (quote as any).error) {
      throw new Error((quote as any)?.error || "Quote failed");
    }

    const outAmountRaw = Number(quote.outAmount || 0);
    const outUi = outAmountRaw / Math.pow(10, outDec);

    if (generation !== quoteGeneration.current) return;
    setQuoteSummary({
      quote,
      inDec,
      outDec,
      amountRaw,
      outAmountRaw,
      outUi,
      routeCount: (quote.routePlan || []).length,
    });

    setProposalTitle("Jupiter Swap");
    setProposalDescription(
      `Swap ${amt} (${inMint === SOL_MINT ? "SOL" : inMint.slice(0, 4) + "..."}) → ` +
        `${outMint === SOL_MINT ? "SOL" : outMint.slice(0, 4) + "..."} (slippage ${slip} bps)`
    );
  } catch (e: any) {
    console.error(e);
    enqueueSnackbar(`Quote failed: ${e?.message || "unknown error"}`, { variant: "error" });
  } finally {
    if (generation === quoteGeneration.current) setLoadingQuote(false);
  }
};

const splitJupiterInstructions = (swapIxs: any) => {
  const setupIxs: TransactionInstruction[] = [];
  const swapIxsOnly: TransactionInstruction[] = [];
  const cleanupIxs: TransactionInstruction[] = [];

  if (swapIxs.tokenLedgerInstruction) {
    setupIxs.push(decodeJupIx(swapIxs.tokenLedgerInstruction, governanceNativeWallet));
  }

  (swapIxs.computeBudgetInstructions || []).forEach((ix: any) =>
    setupIxs.push(decodeJupIx(ix, governanceNativeWallet))
  );

  (swapIxs.setupInstructions || []).forEach((ix: any) =>
    setupIxs.push(decodeJupIx(ix, governanceNativeWallet))
  );

  if (swapIxs.swapInstruction) {
    swapIxsOnly.push(decodeJupIx(swapIxs.swapInstruction, governanceNativeWallet));
  }

  // ⛔ cleanup is optional — include only if you want
  if (swapIxs.cleanupInstruction) {
    cleanupIxs.push(decodeJupIx(swapIxs.cleanupInstruction, governanceNativeWallet));
  }

  return { setupIxs, swapIxsOnly, cleanupIxs };
};

  const buildProposalFromQuote = async () => {
    if (!governanceNativeWallet) return;
    if (!quoteSummary?.quote) {
      enqueueSnackbar("Fetch a quote first", { variant: "warning" });
      return;
    }

    setBuilding(true);
    try {
      const quoteResponse = quoteSummary.quote;

      // Build instructions (preferred for composability)
    const { data: swapIxs } = await axios.post(
    JUP.swapInstructionsUrl,
    {
        quoteResponse,
        userPublicKey: governanceNativeWallet,
        wrapAndUnwrapSol: wrapUnwrapSol,
        dynamicComputeUnitLimit: true,
        dynamicSlippage: true,
    },
    {
        headers: { "Content-Type": "application/json", ...jupHeaders() },
        timeout: 20_000,
    }
    );

      if (!swapIxs || swapIxs.error) {
        throw new Error(swapIxs?.error || "swap-instructions failed");
      }

      const {
        tokenLedgerInstruction,
        computeBudgetInstructions,
        setupInstructions,
        swapInstruction,
        cleanupInstruction,
        addressLookupTableAddresses,
      } = swapIxs;

      // NOTE: Your proposal pipeline appears to store raw TransactionInstructions.
      // swap-instructions can include ALTs; if present, warn because your simulate/build path doesn't include ALT accounts.
      if (Array.isArray(addressLookupTableAddresses) && addressLookupTableAddresses.length > 0) {
        enqueueSnackbar(
          `Warning: Jupiter returned ${addressLookupTableAddresses.length} Address Lookup Tables. If the proposal builder doesn't support ALTs, this swap may fail. Try smaller routes or onlyDirectRoutes.`,
          { variant: "warning" }
        );
      }

        const { setupIxs, swapIxsOnly, cleanupIxs } = splitJupiterInstructions(swapIxs);

        // 🚨 Hard safety: swap must exist
        if (!swapIxsOnly.length) {
        throw new Error("No swap instruction returned by Jupiter");
        }

        // ✅ Simulate EACH PHASE separately (legacy-safe)
        for (const phase of [setupIxs, swapIxsOnly, cleanupIxs]) {
        if (!phase.length) continue;
        const tx = new Transaction().add(...phase);
        const ok = await simulateIx(tx);
        if (!ok) {
            enqueueSnackbar("Simulation failed for one swap phase", { variant: "error" });
            return;
        }
        }

      if (handleCloseExtMenu) handleCloseExtMenu();
      setOpen(false);

      const combinedIxs = [...setupIxs, ...swapIxsOnly, ...cleanupIxs];
      const propIx = {
        title: proposalTitle || "Jupiter Swap",
        description: proposalDescription || "Jupiter swap via Metis Swap API",
        ix: combinedIxs,
        aix: [],
        proposalInstructionChunkBy: combinedIxs.length,
        nativeWallet: governanceNativeWallet,
        governingMint: governingMint,
        draft: isDraft,
        editProposalAddress: editProposalAddress,
        useVersionedTransactions: true,
      };

      setInstructions(propIx);
      setExpandedLoader(true);
    } catch (e: any) {
      console.error(e);
      enqueueSnackbar(`Failed to build swap: ${e?.message || "unknown error"}`, { variant: "error" });
    } finally {
      setBuilding(false);
    }
  };

  const sellToken = walletTokenOptions.find(token => token.mint === inputMint);
  const buyMint = normalizeMintInput(outputMintMode === "custom" ? customOutputMint : outputMint);
  const buyToken = walletTokenOptions.find(token => token.mint === buyMint);
  const sellSymbol = sellToken?.symbol || shortMintLabel(inputMint);
  const buySymbol = buyToken?.symbol || shortMintLabel(buyMint);
  const amount = Number(uiAmount);
  const insufficientBalance = !!sellToken && amount > sellToken.balanceUi;
  const validPair = isPk(inputMint) && isPk(buyMint) && inputMint !== buyMint;
  const canQuote = validPair && Number.isFinite(amount) && amount > 0 && !insufficientBalance;
  const locked = loadingQuote || building;
  const setPortion = (portion: number) => {
    if (!sellToken) return;
    // Leave native SOL for account creation and execution fees.
    const available = Math.max(0, sellToken.balanceUi - (sellToken.isSol ? 0.01 : 0));
    setUiAmount((Math.floor(available * portion * 10 ** sellToken.decimals) / 10 ** sellToken.decimals).toFixed(sellToken.decimals).replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1') || '0');
  };
  const reversePair = () => {
    if (!buyToken || buyToken.balanceUi <= 0) return;
    setOutputMint(inputMint);setOutputMintMode('select');setInputMint(buyMint);setUiAmount('');
  };
  const tokenSelect = (side: 'sell' | 'buy') => {
    const token = side === 'sell' ? sellToken : buyToken;
    return <TextField select variant="standard" disabled={locked || loadingWalletTokenOptions}
      value={side === 'sell' ? (sellToken ? inputMint : '') : outputMintMode === 'custom' ? '__custom__' : outputMint}
      SelectProps={{displayEmpty:true, IconComponent:ExpandMoreIcon, renderValue:()=><Stack direction="row" spacing={1} alignItems="center">
        <Avatar src={token?.logoURI} sx={{width:28,height:28,bgcolor:'#34434e',fontSize:14}}>{(side === 'sell' ? sellSymbol : buySymbol || '?').slice(0,1)}</Avatar>
        <Typography sx={{fontWeight:700,fontSize:{xs:16,sm:20},maxWidth:130,overflow:'hidden',textOverflow:'ellipsis'}}>{side === 'sell' ? sellSymbol : buySymbol || 'Select token'}</Typography>
      </Stack>}}
      InputProps={{disableUnderline:true}}
      inputProps={{'aria-label':side === 'sell' ? 'Sell token' : 'Buy token'}}
      sx={{minWidth:150,bgcolor:'#222d39',borderRadius:8,px:1.75,py:1,'& .MuiSelect-select':{py:0.25,display:'flex',alignItems:'center'}}}
      onChange={event=>{
        if(side === 'sell')setInputMint(event.target.value);
        else if(event.target.value === '__custom__')setOutputMintMode('custom');
        else {setOutputMintMode('select');setOutputMint(event.target.value);}
      }}>
      <MenuItem value="">{loadingWalletTokenOptions ? 'Loading tokens…' : 'Select token'}</MenuItem>
      {walletTokenOptions.filter(option=>side === 'buy' || option.balanceUi>0).map(option=><MenuItem key={option.mint} value={option.mint}>
        <Avatar src={option.logoURI} sx={{width:24,height:24,mr:1}}>{option.symbol.slice(0,1)}</Avatar>{formatWalletTokenOptionLabel(option)}
      </MenuItem>)}
      {side === 'buy' && <MenuItem value="__custom__">Custom mint / SOL</MenuItem>}
    </TextField>;
  };
  const cardSx = {p:{xs:2,sm:2.5},borderRadius:'24px',border:'1px solid #25313b'};
  const primaryLabel = building ? 'Building proposal…' : loadingQuote ? 'Finding a route…' : !Number.isFinite(amount) || amount<=0 ? 'Enter an amount' : insufficientBalance ? 'Insufficient balance' : !buyMint ? 'Select a token' : inputMint===buyMint ? 'Select different tokens' : !validPair ? 'Enter a valid mint' : quoteSummary ? 'Create Swap Proposal' : 'Get quote';

  return (
    <>
      <Tooltip title="Jupiter Swap" placement="right">
        <MenuItem onClick={publicKey && handleClickOpen}>
          <ListItemIcon>
            <SwapHorizIcon fontSize="small" />
          </ListItemIcon>
          Jupiter Swap
        </MenuItem>
      </Tooltip>

      <BootstrapDialog
        fullWidth
        maxWidth="sm"
        open={open}
        aria-labelledby="jup-swap-dialog"
        onClose={building ? undefined : handleClose}
        PaperProps={{
          style: {
            background: "#0c1114",
            border: "1px solid rgba(255,255,255,0.05)",
            borderTop: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "28px",
          },
        }}
      >
        <BootstrapDialogTitle id="jup-swap-dialog" onClose={handleCloseDialog}>
          <Stack direction="row" spacing={1} alignItems="center"><Typography component="span" sx={{fontWeight:700,fontSize:20}}>Jupiter Swap</Typography><Chip size="small" label="Market" sx={{bgcolor:'#18251c',color:'#b5ef7c',fontWeight:700}}/></Stack>
        </BootstrapDialogTitle>

        <DialogContent>
          <Typography variant="body2" sx={{color:'#92a3b4',mb:2}}>Swap treasury assets through a governance proposal.</Typography>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{mb:1.5}}>
            <Typography variant="caption" sx={{color:'#92a3b4',display:'flex',alignItems:'center',gap:0.75}}><AccountBalanceWalletOutlinedIcon sx={{fontSize:16}}/>Governance wallet</Typography>
            <Button size="small" onClick={()=>setSettingsOpen(value=>!value)} aria-expanded={settingsOpen} aria-controls="jupiter-swap-settings" endIcon={<SettingsIcon sx={{fontSize:16}}/>} sx={{color:'#b5c3d1',textTransform:'none'}}>{Number(slippageBps)/100}% slippage</Button>
          </Stack>
          <Collapse in={settingsOpen} id="jupiter-swap-settings">
            <Box sx={{p:2,mb:2,border:'1px solid #25313b',borderRadius:3}}>
              <TextField label="Slippage (bps)" type="number" size="small" value={slippageBps} disabled={locked} onChange={e=>setSlippageBps(e.target.value)} inputProps={{min:1,max:5000,step:1}} helperText="50 bps = 0.5%"/>
              <Stack sx={{mt:1}}>
                <FormControlLabel control={<Switch disabled={locked} checked={wrapUnwrapSol} onChange={e=>setWrapUnwrapSol(e.target.checked)}/>} label="Wrap/unwrap SOL"/>
                <FormControlLabel control={<Switch disabled={locked} checked={onlyDirectRoutes} onChange={e=>setOnlyDirectRoutes(e.target.checked)}/>} label="Only direct routes"/>
              </Stack>
            </Box>
          </Collapse>
          <Box sx={{...cardSx,bgcolor:'#17212b',borderColor:'transparent'}}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
              <Typography sx={{fontWeight:600}}>Sell</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Typography variant="caption" sx={{color:'#92a3b4'}}>{loadingWalletTokenOptions ? 'Loading balance…' : `Balance: ${sellToken?.balanceUi.toLocaleString(undefined,{maximumFractionDigits:6}) ?? '—'}`}</Typography>
                <Button size="small" disabled={!sellToken||locked} onClick={()=>setPortion(0.5)} sx={{minWidth:32,color:'#dce4ec'}}>50%</Button>
                <Button size="small" disabled={!sellToken||locked} onClick={()=>setPortion(1)} sx={{minWidth:32,color:'#b5ef7c'}}>MAX</Button>
              </Stack>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{mt:2.5,mb:1}}>
              <TextField variant="standard" placeholder="0.0" value={uiAmount} disabled={locked} onChange={e=>setUiAmount(e.target.value.replace(',', '.'))}
                inputProps={{'aria-label':'Sell amount',inputMode:'decimal'}} InputProps={{disableUnderline:true}}
                sx={{flex:1,minWidth:0,'& input':{fontSize:{xs:30,sm:42},fontWeight:600,py:0,fontVariantNumeric:'tabular-nums'}}}/>
              {tokenSelect('sell')}
            </Stack>
            {insufficientBalance && <Typography variant="caption" color="error">Amount exceeds the treasury balance.</Typography>}
          </Box>
          <Box sx={{height:16,display:'flex',justifyContent:'center',position:'relative',zIndex:1}}>
            <Tooltip title={buyToken?.balanceUi>0 ? 'Reverse token pair' : 'Select a buy token held by the treasury to reverse'}>
              <span><IconButton aria-label="Reverse token pair" disabled={locked||!buyToken||buyToken.balanceUi<=0} onClick={reversePair} sx={{mt:-1.5,bgcolor:'#18232d',border:'5px solid #0c1114','&:hover':{bgcolor:'#263540'},'&.Mui-disabled':{bgcolor:'#18232d',color:'#556575'}}}><SwapVertIcon/></IconButton></span>
            </Tooltip>
          </Box>
          <Box sx={cardSx}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography sx={{fontWeight:600}}>Buy</Typography>
              <Typography variant="caption" sx={{color:'#92a3b4'}}>Balance: {buyToken?.balanceUi.toLocaleString(undefined,{maximumFractionDigits:6}) ?? '—'}</Typography>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{mt:3,mb:1}}>
              <Typography aria-label="Estimated buy amount" sx={{flex:1,minWidth:0,overflowWrap:'anywhere',fontSize:{xs:30,sm:42},fontWeight:600,color:quoteSummary?'#edf4fa':'#526273',fontVariantNumeric:'tabular-nums'}}>{quoteSummary ? Number(quoteSummary.outUi).toLocaleString(undefined,{maximumSignificantDigits:8}) : '0.0'}</Typography>
              {tokenSelect('buy')}
            </Stack>
            {outputMintMode==='custom' && <TextField fullWidth size="small" label="Custom output mint (or SOL)" value={customOutputMint} disabled={locked} onChange={e=>setCustomOutputMint(e.target.value)} sx={{mt:2}}/>}
            <Typography variant="caption" sx={{color:'#92a3b4'}}>{quoteSummary?'Estimated output · subject to proposal execution':'Select a token or enter a mint address'}</Typography>
          </Box>
          {quoteSummary && <Stack spacing={1} sx={{px:1,py:2,color:'#92a3b4'}}>
            <Stack direction="row" justifyContent="space-between"><Typography variant="caption">Minimum received</Typography><Typography variant="caption">{(Number(quoteSummary.quote.otherAmountThreshold)/10**quoteSummary.outDec).toLocaleString(undefined,{maximumSignificantDigits:8})} {buySymbol}</Typography></Stack>
            <Stack direction="row" justifyContent="space-between"><Typography variant="caption">Price impact</Typography><Typography variant="caption">{quoteSummary.quote.priceImpactPct ?? '—'}%</Typography></Stack>
            <Stack direction="row" justifyContent="space-between"><Typography variant="caption">Route</Typography><Typography variant="caption">{quoteSummary.routeCount} hops</Typography></Stack>
          </Stack>}
          <Button fullWidth variant="contained" disabled={!publicKey||!canQuote||locked||loadingWalletTokenOptions} onClick={quoteSummary?buildProposalFromQuote:fetchQuote}
            sx={{mt:2,py:1.75,borderRadius:'18px',bgcolor:'#b5ef7c',color:'#111b13',fontWeight:750,fontSize:18,textTransform:'none','&:hover':{bgcolor:'#c8fa98'},'&.Mui-disabled':{bgcolor:'#32452c',color:'#8a9b83'}}}>{primaryLabel}</Button>
          {quoteSummary && <Button fullWidth size="small" disabled={locked} onClick={fetchQuote} sx={{mt:0.5,color:'#92a3b4',textTransform:'none'}}>Refresh quote</Button>}
          <Typography variant="caption" sx={{display:'block',textAlign:'center',color:'#92a3b4',mt:1.5,mb:2}}>Creates a proposal for approval. The swap executes after governance approval.</Typography>

          {openAdvanced ? (
            <AdvancedProposalView
              governanceAddress={props.governanceAddress || realm.pubkey.toBase58()}
              rulesWallet={rulesWallet}
              proposalTitle={proposalTitle}
              setProposalTitle={setProposalTitle}
              proposalDescription={proposalDescription}
              setProposalDescription={setProposalDescription}
              toggleGoverningMintSelected={toggleGoverningMintSelected}
              isGoverningMintCouncilSelected={isGoverningMintCouncilSelected}
              isGoverningMintSelectable={isGoverningMintSelectable}
              isDraft={isDraft}
              setIsDraft={setIsDraft}
              setEditProposalAddress={props.setEditProposalAddress || (() => {})}
              editProposalAddress={props.editProposalAddress}
            />
          ) : null}

          <Box sx={{display:'flex',justifyContent:'space-between',alignItems:'center',mt:2}}>
            <Button size="small" onClick={handleAdvancedToggle} aria-expanded={openAdvanced} startIcon={<SettingsIcon/>} sx={{color:'#92a3b4',textTransform:'none'}}>Proposal settings</Button>
            <Typography variant="caption" sx={{color:'#647686'}}>Powered by Jupiter · Grape</Typography>
          </Box>
          <GrapeExtensionEligibilityNotice />
        </DialogContent>
      </BootstrapDialog>
    </>
  );
}
