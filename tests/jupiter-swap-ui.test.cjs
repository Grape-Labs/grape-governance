const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const {transformSync}=require('@babel/core');
const dom=new JSDOM('<html><body></body></html>',{url:'https://governance.so',pretendToBeVisual:true});
for(const key of ['window','document','HTMLElement','DocumentFragment','Node','Event','MouseEvent'])global[key]=dom.window[key];
global.getComputedStyle=dom.window.getComputedStyle;
const React=require('react');
const {render,screen,fireEvent,waitFor,cleanup}=require('@testing-library/react');
const sol='So11111111111111111111111111111111111111112';
const usdc='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const tokens=[{mint:sol,symbol:'SOL',balanceUi:2,decimals:9,isSol:true},{mint:usdc,symbol:'USDC',balanceUi:100,decimals:6}];
let calls=0;
const code=transformSync(fs.readFileSync('src/Governance/Treasury/plugins/JupiterSwapView.tsx','utf8'),{filename:'JupiterSwapView.tsx',configFile:false,babelrc:false,presets:['@babel/preset-typescript','@babel/preset-react'],plugins:['@babel/plugin-transform-modules-commonjs']}).code;
const mod={exports:{}};
new Function('require','module','exports',code)(name=>{
 if(name==='@coral-xyz/anchor')return {};
 if(name==='@solana/wallet-adapter-react')return {useWallet:()=>({publicKey:sol})};
 if(name==='notistack')return {useSnackbar:()=>({enqueueSnackbar:()=>{}})};
 if(name==='./AdvancedProposalView')return {__esModule:true,default:()=>null};
 if(name==='../../GrapeProposalEligibilityNotice')return {GrapeExtensionEligibilityNotice:()=>null};
 if(name==='../../../utils/grapeTools/constants')return {RPC_CONNECTION:{getParsedAccountInfo:async()=>({value:{data:{parsed:{info:{decimals:6}}}}})}};
 if(name==='./swapTokenOptions')return {SOL_MINT:sol,fetchGovernanceWalletTokenOptions:async()=>tokens,normalizeMintInput:value=>value==='SOL'?sol:value.trim(),shortMintLabel:value=>value===sol?'SOL':value.slice(0,4),formatWalletTokenOptionLabel:t=>`${t.symbol} • ${t.balanceUi}`};
 if(name==='axios')return {__esModule:true,default:{get:async()=>{calls++;return {data:{outAmount:'1000000',otherAmountThreshold:'995000',priceImpactPct:'0.01',routePlan:[{}]}};}}};
 return require(name);
},mod,mod.exports);
const Swap=mod.exports.default;

test('treasury swap shows cards, balance shortcuts, quotes and invalidates changed amounts',async()=>{
 try{
  render(React.createElement(Swap,{governanceNativeWallet:sol}));
  fireEvent.click(screen.getByText('Jupiter Swap'));
  await waitFor(()=>assert.ok(!screen.getByRole('button',{name:'MAX'}).disabled));
  assert.ok(screen.getByText('Sell'));assert.ok(screen.getByText('Buy'));
  fireEvent.click(screen.getByRole('button',{name:'MAX'}));
  assert.equal(screen.getByRole('textbox',{name:'Sell amount'}).value,'1.99');
  fireEvent.click(screen.getByRole('button',{name:'50%'}));
  assert.equal(screen.getByRole('textbox',{name:'Sell amount'}).value,'0.995');
  fireEvent.mouseDown(screen.getByRole('combobox',{name:'Buy token'}));
  fireEvent.click(await screen.findByRole('option',{name:/USDC • 100/}));
  fireEvent.click(screen.getByRole('button',{name:'Get quote'}));
  await screen.findByRole('button',{name:'Create Swap Proposal'});
  assert.equal(calls,1);assert.ok(screen.getByText('Minimum received'));
  fireEvent.change(screen.getByRole('textbox',{name:'Sell amount'}),{target:{value:'0.5'}});
  await screen.findByRole('button',{name:'Get quote'});
  assert.equal(screen.queryByRole('button',{name:'Create Swap Proposal'}),null);
  fireEvent.click(screen.getByRole('button',{name:'Reverse token pair'}));
  assert.equal(screen.getByRole('textbox',{name:'Sell amount'}).value,'');
  fireEvent.click(screen.getByRole('button',{name:'MAX'}));
  assert.equal(screen.getByRole('textbox',{name:'Sell amount'}).value,'100');
  fireEvent.change(screen.getByRole('textbox',{name:'Sell amount'}),{target:{value:'101'}});
  assert.ok(screen.getByRole('button',{name:'Insufficient balance'}).disabled);
 }finally{cleanup();}
});
