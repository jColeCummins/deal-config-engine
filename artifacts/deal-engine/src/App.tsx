import React, { useReducer, useMemo, useEffect } from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';

// -- Types
type State = {
  totalFMV: number;
  vacantLandCash: number;
  cltLandDonation: number;
  sellerDownPaymentPercent: number;
  sellerInterestRate: number;
  amortizationYears: number;
  balloonYear: number;
  tvmRate: number;
  capexPerUnit: number;
  mgmtFeePerDoor: number;
  applyNIIT: boolean;
  investorsREPS: boolean;
};

type Action = 
  | { type: 'SET_VALUE'; payload: { key: keyof State; value: number | boolean } };

// -- Initial State
const initialState: State = {
  totalFMV: 2000000,
  vacantLandCash: 0,
  cltLandDonation: 500000,
  sellerDownPaymentPercent: 10,
  sellerInterestRate: 6,
  amortizationYears: 20,
  balloonYear: 5,
  tvmRate: 7,
  capexPerUnit: 100,
  mgmtFeePerDoor: 50,
  applyNIIT: true,
  investorsREPS: true,
};

// -- Constants
const UNITS = 25;
const PROPERTY_TAXES = 28472;
const BASE_INSURANCE_AND_MISC = 15000;

// -- Utilities
function calculatePMT(annualRate: number, years: number, pv: number): number {
  if (annualRate === 0) return pv / years;
  const r = annualRate / 12;
  const n = years * 12;
  const monthlyPayment = (pv * r) / (1 - Math.pow(1 + r, -n));
  return monthlyPayment * 12; // Annual debt service
}

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);
}

function formatPercent(val: number): string {
  return val.toFixed(2) + '%';
}

function formatNumber(val: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(val);
}

// -- Reducer
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'SET_VALUE':
      return { ...state, [action.payload.key]: action.payload.value };
    default:
      return state;
  }
}

export default function App() {
  useEffect(() => {
    document.documentElement.classList.add('dark');
    document.body.classList.add('dark', 'bg-black', 'text-zinc-300');
  }, []);

  const [state, dispatch] = useReducer(reducer, initialState);

  // -- Computations
  const computed = useMemo(() => {
    // Seller Card - Cash Sale Baseline
    const grossProceeds = state.totalFMV;
    const taxableGain = state.totalFMV - 250000;
    const capGainsTax = Math.max(0, taxableGain) * 0.15;
    const niit = state.applyNIIT && taxableGain > 250000 ? (taxableGain - 250000) * 0.038 : 0;
    const netCashProceeds = grossProceeds - capGainsTax - niit;
    const yearNTVMValue = netCashProceeds * Math.pow(1 + state.tvmRate / 100, state.balloonYear);

    // Seller Card - Seller-Financed Scenario
    const notePrincipal = state.totalFMV - state.vacantLandCash - state.cltLandDonation;
    const downPaymentAmount = notePrincipal * (state.sellerDownPaymentPercent / 100);
    const financedBalance = notePrincipal - downPaymentAmount;
    
    const annualDebtService = calculatePMT(state.sellerInterestRate / 100, state.amortizationYears, financedBalance);
    
    let balance = financedBalance;
    let totalInterest = 0;
    let totalPrincipal = 0;
    const monthlyRate = state.sellerInterestRate / 100 / 12;
    const monthlyPayment = annualDebtService / 12;
    
    for (let m = 1; m <= state.balloonYear * 12; m++) {
      const interestPayment = balance * monthlyRate;
      const principalPayment = monthlyPayment - interestPayment;
      totalInterest += interestPayment;
      totalPrincipal += principalPayment;
      balance -= principalPayment;
    }
    const balloonPayment = balance;

    const charitableShield = state.cltLandDonation;
    const estimatedFederalTaxBurden = (totalPrincipal * 0.15) + Math.max(0, (totalInterest - charitableShield) * 0.37);
    
    const totalNYearCashFlow = state.vacantLandCash + downPaymentAmount + totalPrincipal + totalInterest + balloonPayment;
    const netInPocket = totalNYearCashFlow - estimatedFederalTaxBurden;

    // Year 1 Liquidity Warning
    let balance1 = financedBalance;
    let totalInterest1yr = 0;
    let totalPrincipal1yr = 0;
    for (let m = 1; m <= 12; m++) {
      const interestPayment1 = balance1 * monthlyRate;
      const principalPayment1 = monthlyPayment - interestPayment1;
      totalInterest1yr += interestPayment1;
      totalPrincipal1yr += principalPayment1;
      balance1 -= principalPayment1;
    }
    const year1TaxBurden = (totalPrincipal1yr * 0.15) + Math.max(0, (totalInterest1yr - charitableShield) * 0.37);
    const liquidityWarning = downPaymentAmount < year1TaxBurden;

    // Tenant Card
    const fixedAnnualOpEx = PROPERTY_TAXES + (state.mgmtFeePerDoor * UNITS * 12) + BASE_INSURANCE_AND_MISC;
    const totalAnnualRevenueRequired = annualDebtService + fixedAnnualOpEx + (state.capexPerUnit * UNITS * 12);
    const requiredMonthlyRent = (totalAnnualRevenueRequired / UNITS / 12) * 1.04;
    const rentWarning = requiredMonthlyRent > 760;

    // Investor Card
    const capitalRequired = downPaymentAmount + (state.capexPerUnit * UNITS * 12 * state.balloonYear);
    const depreciationBasis = state.totalFMV * 0.75;

    return {
      grossProceeds, taxableGain, capGainsTax, niit, netCashProceeds, yearNTVMValue,
      notePrincipal, downPaymentAmount, financedBalance, annualDebtService, totalInterest, totalPrincipal,
      balloonPayment, charitableShield, estimatedFederalTaxBurden, totalNYearCashFlow, netInPocket,
      year1TaxBurden, liquidityWarning, fixedAnnualOpEx, totalAnnualRevenueRequired, requiredMonthlyRent,
      rentWarning, capitalRequired, depreciationBasis
    };
  }, [state]);

  const SliderRow = ({ label, stateKey, min, max, step, format = 'currency' }: { label: string, stateKey: keyof State, min: number, max: number, step: number, format?: 'currency' | 'percent' | 'number' }) => {
    const val = state[stateKey] as number;
    const displayVal = format === 'currency' ? formatCurrency(val) : format === 'percent' ? formatPercent(val) : formatNumber(val);
    
    return (
      <div className="flex flex-col gap-2 mb-5">
        <div className="flex justify-between items-baseline text-[10px] uppercase tracking-widest text-zinc-400 font-semibold">
          <label>{label}</label>
          <span className="font-mono text-zinc-100 text-xs tracking-tight">{displayVal}</span>
        </div>
        <input 
          type="range" 
          min={min} max={max} step={step} 
          value={val} 
          onChange={(e) => dispatch({ type: 'SET_VALUE', payload: { key: stateKey, value: Number(e.target.value) }})} 
          className="w-full"
        />
      </div>
    );
  };

  const DataRow = ({ label, value, isMonospace = true, className = "", indent = false }: { label: string, value: string | React.ReactNode, isMonospace?: boolean, className?: string, indent?: boolean }) => (
    <div className={`flex justify-between items-baseline py-1.5 border-b border-zinc-900 last:border-0 ${className}`}>
      <span className={`text-[11px] uppercase tracking-wider ${indent ? 'pl-4 text-zinc-500' : 'text-zinc-400'}`}>{label}</span>
      <span className={`text-sm ${isMonospace ? 'font-mono tracking-tight text-zinc-100' : 'text-zinc-200'}`}>{value}</span>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-black text-zinc-300 p-4 md:p-6 lg:p-8 select-none flex flex-col font-sans">
      
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 pb-4 border-b border-zinc-800 gap-6">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tighter text-white uppercase flex items-center gap-3">
            <div className="w-2 h-2 bg-zinc-400 rounded-none animate-pulse"></div>
            Deal Configuration Engine
          </h1>
          <p className="text-[10px] md:text-xs text-zinc-500 font-mono mt-1 uppercase tracking-[0.2em]">Real Estate Limited-Equity Co-op Syndication</p>
        </div>
        
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Apply NIIT</span>
            <SwitchPrimitive.Root
              checked={state.applyNIIT}
              onCheckedChange={(c) => dispatch({ type: 'SET_VALUE', payload: { key: 'applyNIIT', value: c }})}
              className="w-8 h-4 bg-zinc-800 rounded-none relative data-[state=checked]:bg-zinc-300 outline-none cursor-pointer hover:bg-zinc-700 transition-colors"
            >
              <SwitchPrimitive.Thumb className="block w-4 h-4 bg-zinc-400 data-[state=checked]:bg-black rounded-none transition-transform duration-100 translate-x-0 data-[state=checked]:translate-x-[16px]" />
            </SwitchPrimitive.Root>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Investors REPS</span>
            <SwitchPrimitive.Root
              checked={state.investorsREPS}
              onCheckedChange={(c) => dispatch({ type: 'SET_VALUE', payload: { key: 'investorsREPS', value: c }})}
              className="w-8 h-4 bg-zinc-800 rounded-none relative data-[state=checked]:bg-zinc-300 outline-none cursor-pointer hover:bg-zinc-700 transition-colors"
            >
              <SwitchPrimitive.Thumb className="block w-4 h-4 bg-zinc-400 data-[state=checked]:bg-black rounded-none transition-transform duration-100 translate-x-0 data-[state=checked]:translate-x-[16px]" />
            </SwitchPrimitive.Root>
          </div>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[300px_1fr] xl:grid-cols-[340px_1fr] gap-6 lg:gap-8 items-start">
        
        {/* Sliders Panel */}
        <aside className="bg-[#050505] border border-zinc-800 p-6 flex flex-col gap-1 max-h-[calc(100vh-140px)] overflow-y-auto custom-scrollbar sticky top-6 shadow-2xl">
          <h2 className="text-[10px] uppercase font-bold tracking-[0.2em] text-zinc-600 mb-6 border-b border-zinc-800 pb-3">Global Parameters</h2>
          
          <SliderRow label="Total Property Val" stateKey="totalFMV" min={1000000} max={3000000} step={50000} />
          <SliderRow label="CLT Land Cash" stateKey="vacantLandCash" min={0} max={1000000} step={10000} />
          <SliderRow label="CLT Land Donation" stateKey="cltLandDonation" min={0} max={1000000} step={10000} />
          
          <div className="h-px bg-zinc-800 my-4" />
          
          <SliderRow label="Seller Down Pmt" stateKey="sellerDownPaymentPercent" min={0} max={30} step={1} format="percent" />
          <SliderRow label="Seller Int Rate" stateKey="sellerInterestRate" min={3} max={10} step={0.25} format="percent" />
          <SliderRow label="Amortization Yrs" stateKey="amortizationYears" min={10} max={30} step={1} format="number" />
          <SliderRow label="Balloon Year" stateKey="balloonYear" min={1} max={10} step={1} format="number" />
          <SliderRow label="TVM Rate" stateKey="tvmRate" min={3} max={10} step={0.5} format="percent" />
          
          <div className="h-px bg-zinc-800 my-4" />
          
          <SliderRow label="CapEx/Unit/Mo" stateKey="capexPerUnit" min={0} max={300} step={10} />
          <SliderRow label="Mgmt Fee/Unit/Mo" stateKey="mgmtFeePerDoor" min={0} max={100} step={5} />
        </aside>

        {/* View Cards */}
        <main className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-6 items-start">
          
          {/* Seller Card */}
          <div className="bg-[#050505] border border-zinc-800 p-6 flex flex-col xl:col-span-2 2xl:col-span-1 shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-1.5 h-1.5 bg-blue-500 rounded-none"></div>
              <h2 className="text-[11px] uppercase font-bold tracking-[0.2em] text-zinc-300">Seller View</h2>
            </div>
            
            {computed.liquidityWarning && (
              <div className="mb-6 border border-yellow-500/50 bg-yellow-500/10 text-yellow-500 text-[10px] p-3 font-mono uppercase tracking-wider leading-relaxed">
                WARNING: Year 1 Cash down payment does not cover estimated Year 1 tax liabilities.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 2xl:grid-cols-1">
              
              {/* Cash Sale Baseline */}
              <div>
                <h3 className="text-[10px] text-zinc-500 uppercase tracking-widest mb-4 pb-2 border-b border-zinc-900">Cash Sale Baseline</h3>
                <DataRow label="Gross Proceeds" value={formatCurrency(computed.grossProceeds)} />
                <DataRow label="Taxable Gain" value={formatCurrency(computed.taxableGain)} />
                <DataRow label="Cap Gains Tax" value={formatCurrency(computed.capGainsTax)} className="text-red-400" />
                <DataRow label="NIIT" value={formatCurrency(computed.niit)} className="text-red-400" />
                <DataRow label="Net Cash Proceeds" value={formatCurrency(computed.netCashProceeds)} className="text-white mt-3 pt-3 border-t border-zinc-800" />
                <DataRow label={`Yr ${state.balloonYear} TVM Val`} value={formatCurrency(computed.yearNTVMValue)} className="text-zinc-400 mt-1" />
              </div>

              {/* Seller-Financed Scenario */}
              <div>
                <h3 className="text-[10px] text-zinc-500 uppercase tracking-widest mb-4 pb-2 border-b border-zinc-900">Seller-Financed Scenario</h3>
                <DataRow label="Note Principal" value={formatCurrency(computed.notePrincipal)} />
                <DataRow label="Down Payment" value={formatCurrency(computed.downPaymentAmount)} className="text-blue-400" />
                <DataRow label="Financed Balance" value={formatCurrency(computed.financedBalance)} />
                <DataRow label="Annual Debt Svc" value={formatCurrency(computed.annualDebtService)} indent />
                
                <div className="mt-5 mb-3">
                  <div className="text-[9px] uppercase text-zinc-600 font-bold tracking-widest">{state.balloonYear}-Year Note Metrics</div>
                </div>
                <DataRow label="Total Principal" value={formatCurrency(computed.totalPrincipal)} />
                <DataRow label="Total Interest" value={formatCurrency(computed.totalInterest)} />
                <DataRow label="Balloon Payment" value={formatCurrency(computed.balloonPayment)} />
                
                <div className="mt-5 mb-3">
                  <div className="text-[9px] uppercase text-zinc-600 font-bold tracking-widest">Tax & Net Position</div>
                </div>
                <DataRow label="Charitable Shield" value={formatCurrency(computed.charitableShield)} className="text-emerald-400" />
                <DataRow label="Est Fed Tax" value={formatCurrency(computed.estimatedFederalTaxBurden)} className="text-red-400" />
                <DataRow label={`${state.balloonYear}-Yr Cash Flow`} value={formatCurrency(computed.totalNYearCashFlow)} className="text-zinc-200 mt-3 pt-3 border-t border-zinc-800" />
                <DataRow label="Net In Pocket" value={formatCurrency(computed.netInPocket)} className="text-emerald-400 bg-emerald-950/20 px-2 -mx-2 py-2 mt-2 border border-emerald-900/30" />
              </div>
            </div>
          </div>

          {/* Tenant Card */}
          <div className={`bg-[#050505] border ${computed.rentWarning ? 'border-red-900/50' : 'border-zinc-800'} p-6 flex flex-col shadow-2xl relative transition-colors`}>
            <div className="flex items-center gap-3 mb-6">
              <div className={`w-1.5 h-1.5 ${computed.rentWarning ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'} rounded-none`}></div>
              <h2 className="text-[11px] uppercase font-bold tracking-[0.2em] text-zinc-300">Tenant View</h2>
            </div>
            
            {computed.rentWarning && (
              <div className="mb-6 border border-red-500/50 bg-red-500/10 text-red-500 text-[10px] p-3 font-mono uppercase tracking-wider leading-relaxed shadow-[0_0_20px_rgba(239,68,68,0.15)]">
                DANGER: Assessment Exceeds Current Working-Class Affordability.
              </div>
            )}

            <div className="space-y-1">
              <DataRow label="Total Units" value={UNITS} isMonospace />
              <DataRow label="Property Taxes" value={formatCurrency(PROPERTY_TAXES)} />
              <DataRow label="Mgmt Fees" value={formatCurrency(state.mgmtFeePerDoor * UNITS * 12)} />
              <DataRow label="Insurance & Misc" value={formatCurrency(BASE_INSURANCE_AND_MISC)} />
              <DataRow label="Fixed Annual OpEx" value={formatCurrency(computed.fixedAnnualOpEx)} className="mt-3 pt-3 border-t border-zinc-800" />
              
              <DataRow label="Annual Debt Svc" value={formatCurrency(computed.annualDebtService)} />
              <DataRow label="Annual CapEx Rsv" value={formatCurrency(state.capexPerUnit * UNITS * 12)} />
              
              <DataRow label="Total Revenue Req." value={formatCurrency(computed.totalAnnualRevenueRequired)} className="text-white mt-3 pt-3 border-t border-zinc-800" />
            </div>

            <div className="mt-8 pt-8 border-t border-zinc-800 flex flex-col items-center justify-center bg-[#020202] p-8 relative overflow-hidden group">
              {computed.rentWarning && <div className="absolute inset-0 bg-red-500/5 opacity-50 pointer-events-none"></div>}
              <div className="text-[10px] text-zinc-500 uppercase tracking-[0.2em] mb-4 relative z-10">Required Monthly Rent</div>
              <div className={`text-4xl lg:text-5xl font-mono tracking-tighter relative z-10 ${computed.rentWarning ? 'text-red-500' : 'text-emerald-400'}`}>
                {formatCurrency(computed.requiredMonthlyRent)}
              </div>
              <div className="text-[9px] text-zinc-600 mt-4 font-mono uppercase tracking-widest relative z-10">Inc. 4% loss buffer</div>
            </div>
          </div>

          {/* Investor Card */}
          <div className="bg-[#050505] border border-zinc-800 p-6 flex flex-col shadow-2xl relative">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-1.5 h-1.5 bg-purple-500 rounded-none"></div>
              <h2 className="text-[11px] uppercase font-bold tracking-[0.2em] text-zinc-300">Investor View</h2>
            </div>
            
            <div className="space-y-1">
              <h3 className="text-[10px] text-zinc-500 uppercase tracking-widest mb-4 pb-2 border-b border-zinc-900">Sources & Uses</h3>
              <DataRow label="Down Payment Req." value={formatCurrency(computed.downPaymentAmount)} />
              <DataRow label={`CapEx Fund (${state.balloonYear}yrs)`} value={formatCurrency(state.capexPerUnit * UNITS * 12 * state.balloonYear)} />
              <DataRow label="Total Capital Req." value={formatCurrency(computed.capitalRequired)} className="text-white text-base mt-3 pt-3 border-t border-zinc-800" />
            </div>

            <div className="space-y-1 mt-8">
              <h3 className="text-[10px] text-zinc-500 uppercase tracking-widest mb-4 pb-2 border-b border-zinc-900">Tax Attributes</h3>
              <DataRow label="Depreciation Basis" value={formatCurrency(computed.depreciationBasis)} className="text-purple-400" />
              
              <div className="mt-6 text-[10px] text-zinc-400 p-4 bg-[#0a0a0a] border border-zinc-800/50 leading-loose font-mono uppercase tracking-wide">
                {state.investorsREPS 
                  ? "Active REPS Status: Losses offset active W-2 / ordinary income without passive limitations."
                  : "Passive Status: Losses subject to PAL rules; offset passive income only until disposition."}
              </div>
            </div>
          </div>

        </main>
      </div>
    </div>
  );
}
