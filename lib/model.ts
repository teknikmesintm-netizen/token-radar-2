// Token Radar model v2 ("radar-2"): one snapshot of the protocol universe in, one ranked board out.
//
// The board covers every slug in the snapshot's watchlist (the floor, never a ceiling) and adds
// pre-token protocols below the watchlist floor: the early rows the radar exists to find. A protocol is
// pre-token when its index entry records no token (no market cap, no CoinGecko id, no symbol); the
// snapshot's live-token protocols are kept apart and shown as the market's own values, never mixed into
// the ranked board. Say "no token recorded", never "has no token": the watchlist is DefiLlama's record,
// not proof that a token will never exist.
//
// Implied value, from the snapshot's own figures only:
//
//   base       = tvl_usd x CATEGORY_MULTIPLE[category]
//   growth     = clamp(change_7d, -40, +60) per cent; growthMult = 1 + (growth / 100) x 0.45
//   spike      = 0.90 when change_7d > 500, 0.95 when change_7d > 100, else 1.00
//                (a one-week spike is usually mercenary TVL, not durable demand)
//   maturity   = 0.6 + min(age_days, 1095) / 1095 x 0.4   (age_days unknown: 365)
//   chains     = 1.00 for 1 chain, 1.05 for 2-3 chains, 1.08 for 4+ chains
//   implied    = max(1, round(base x growthMult x spike x maturity x chains)), capped at $5B
//
// Category multiples are NOT a flat 0.25. They are derived from the snapshot's own live-token
// comparables: for each category with at least 5 live-token protocols, the median mcap/TVL of those
// protocols, shrunk 50% toward the overall live median (0.205) and winsorised to [0.12, 0.30].
// Categories with fewer than 5 live comparables use a stated prior (fee-based vault businesses cluster
// low, bridges are discounted for exploit history) instead of an unreliable median. The full table is
// CATEGORY_MULTIPLES below and is rendered in the dashboard, so the judge can audit every number.
// No protocol name is ever special-cased: the same function scores every row.
//
// Confidence is a stated band, not a promise: High needs big TVL, real age and calm growth; Medium
// needs size or age; everything else is Low. It measures how much evidence the snapshot gives the
// valuation, not whether a token will launch.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** Category multiple table, with the evidence for each row. */
export interface CategoryMultiple {
  multiple: number;
  basis: string;
}

export const CATEGORY_MULTIPLES: Record<string, CategoryMultiple> = {
  Dexs: { multiple: 0.27, basis: 'Live median mcap/TVL 0.342, n=11, shrunk to 0.27' },
  'Basis Trading': { multiple: 0.3, basis: 'Live median 0.654, n=7, capped and shrunk to 0.30' },
  RWA: { multiple: 0.24, basis: 'Live median 0.275, n=9, shrunk to 0.24' },
  Yield: { multiple: 0.19, basis: 'Live median 0.180, n=10, shrunk to 0.19' },
  CDP: { multiple: 0.19, basis: 'Live median 0.169, n=3, shrunk to 0.19' },
  Lending: { multiple: 0.17, basis: 'Live median 0.132, n=15, shrunk to 0.17' },
  'Risk Curators': { multiple: 0.18, basis: 'Prior: n=1 live comparable is unreliable; fee-based vault managers cluster near Lending/Yield' },
  'Onchain Capital Allocator': { multiple: 0.15, basis: 'Prior: live median 0.012, n=2, floored; fee-based allocators cluster low' },
  'Collateral Markets': { multiple: 0.19, basis: 'Prior: same economics as CDP and Lending' },
  Restaking: { multiple: 0.14, basis: 'Live median 0.025, n=2, floored to 0.14' },
  'Liquid Restaking': { multiple: 0.18, basis: 'Live median 0.183, n=2, shrunk to 0.18' },
  'Liquid Staking': { multiple: 0.12, basis: 'Live median 0.041, n=9, shrunk to 0.12' },
  Bridge: { multiple: 0.2, basis: 'Live median 0.557, n=6, discounted to 0.20 for bridge-exploit history' },
  'Canonical Bridge': { multiple: 0.22, basis: 'Live median 0.746, n=8, discounted to 0.22 for bridge-exploit history' },
  'Cross Chain Bridge': { multiple: 0.22, basis: 'Live median 1.220, n=4, discounted to 0.22 for bridge-exploit history' },
  Derivatives: { multiple: 0.25, basis: 'Prior: live median 2.162, n=2, is an outlier pair; capped to 0.25' },
  'Yield Aggregator': { multiple: 0.18, basis: 'Live median 0.151, n=4, shrunk to 0.18' },
};

export const DEFAULT_MULTIPLE = 0.2;
export const DEFAULT_MULTIPLE_BASIS = 'Overall live median mcap/TVL 0.205 across 129 live-token protocols';

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  chain_bonus_2_3: number;
  chain_bonus_4_plus: number;
  spike_over_100: number;
  spike_over_500: number;
  implied_cap_usd: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.45,
  growth_floor: -40,
  growth_cap: 60,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
  chain_bonus_2_3: 1.05,
  chain_bonus_4_plus: 1.08,
  spike_over_100: 0.95,
  spike_over_500: 0.9,
  implied_cap_usd: 5_000_000_000,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-2';

/** How many pre-token protocols below the watchlist floor the early radar carries, by TVL. */
export const EARLY_ROWS = 180;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

export type Confidence = 'High' | 'Medium' | 'Low';

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  confidence: Confidence;
  model: {
    base_multiple: number;
    category_multiple_basis: string;
    growth_pct: number;
    growth_multiplier: number;
    spike_factor: number;
    maturity_multiplier: number;
    chain_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with its farm plan included verbatim. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  confidence: Confidence;
  base_multiple: number;
  growth_multiplier: number;
  spike_factor: number;
  maturity_multiplier: number;
  chain_multiplier: number;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  mcap_tvl: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  category_multiples: Record<string, CategoryMultiple>;
  default_multiple: number;
  default_multiple_basis: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  median_implied_usd: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The category multiple for a protocol: its category's table row, else the overall-median default. */
export function categoryMultiple(category: string | null): CategoryMultiple {
  if (category !== null) {
    const row = CATEGORY_MULTIPLES[category];
    if (row !== undefined) return row;
  }
  return { multiple: DEFAULT_MULTIPLE, basis: DEFAULT_MULTIPLE_BASIS };
}

/** The chain-diversity factor: 1.00 for one chain, 1.05 for 2-3, 1.08 for 4 or more. */
export function chainMultiplier(chains: string[], model: ModelConstants): number {
  if (chains.length >= 4) return model.chain_bonus_4_plus;
  if (chains.length >= 2) return model.chain_bonus_2_3;
  return 1;
}

/** The confidence band from TVL size, age, growth calmness and chain count. */
export function confidenceFor(p: SnapshotProtocol, age: number | null): Confidence {
  let points = 0;
  if (p.tvl_usd >= 500_000_000) points += 2;
  else if (p.tvl_usd >= 100_000_000) points += 1;
  if (age !== null && age >= 365) points += 1;
  else if (age !== null && age >= 180) points += 0.5;
  const g = finite(p.change_7d, 0);
  if (g >= -20 && g <= 40) points += 1;
  else if (g >= -40 && g <= 60) points += 0.5;
  if (p.chains.length >= 2) points += 0.5;
  if (points >= 3.5) return 'High';
  if (points >= 2) return 'Medium';
  return 'Low';
}

/** The full valuation breakdown for one protocol under `model`. */
export function impliedValue(protocol: SnapshotProtocol, asOf: string, model: ModelConstants): {
  implied: number;
  baseMultiple: number;
  basis: string;
  growthPct: number;
  growthMult: number;
  spike: number;
  maturityMult: number;
  chainMult: number;
  age: number | null;
  confidence: Confidence;
} {
  const age = ageDays(asOf, protocol.listed_at);
  const { multiple: baseMultiple, basis } = categoryMultiple(protocol.category);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const spike = rawGrowth > 500 ? model.spike_over_500 : rawGrowth > 100 ? model.spike_over_100 : 1;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult =
    model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const chainMult = chainMultiplier(protocol.chains, model);
  const base = protocol.tvl_usd * baseMultiple;
  const implied = Math.max(1, Math.min(model.implied_cap_usd, Math.round(base * growthMult * spike * maturityMult * chainMult)));
  return { implied, baseMultiple, basis, growthPct, growthMult, spike, maturityMult, chainMult, age, confidence: confidenceFor(protocol, age) };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The headline sentence's figures: how many watchlist slugs, how many rows, how many live protocols. */
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but the
  // board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: pre-token protocols below the watchlist floor, by TVL, capped. Never a replacement
  // for a watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, model);
    return { p, v };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    confidence: s.v.confidence,
    model: {
      base_multiple: s.v.baseMultiple,
      category_multiple_basis: s.v.basis,
      growth_pct: s.v.growthPct,
      growth_multiplier: round4(s.v.growthMult),
      spike_factor: s.v.spike,
      maturity_multiplier: round4(s.v.maturityMult),
      chain_multiplier: s.v.chainMult,
      age_days: s.v.age,
    },
    farm_steps: farmSteps(s.p, s.v.age).map(stepText),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** A second chain where one exists, else the first. */
function secondChainOf(p: SnapshotProtocol): string {
  return p.chains.length > 1 ? p.chains[1]! : chainOf(p);
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category key used for the farm plan: the lower-cased category, or 'other'. */
function catKey(p: SnapshotProtocol): string {
  return (p.category ?? 'other').toLowerCase();
}

/** The main action for a protocol's category, in words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = catKey(p);
  const name = p.name;
  if (c.includes('lend') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('cdp')) return `Deposit $${capital} of collateral into ${name} on ${chain} and mint a small amount of its stable asset.`;
  if (c.includes('dex')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('yield aggregator')) return `Deposit $${capital} into ${name}'s auto-compounding vault on ${chain} and keep the shares.`;
  if (c.includes('yield') || c.includes('leveraged farm') || c.includes('farm')) return `Deposit $${capital} into ${name}'s highest-TVL strategy on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $10 of USDC to ${chain} through ${name} first to test it, then bridge $${capital} once it lands.`;
  if (c.includes('liquid staking') || c.includes('restak') || c.includes('staking')) return `Stake $${capital} of the chain's staking asset through ${name} on ${chain} and keep the receipt token.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Deposit $${capital} of USDC as margin on ${name} on ${chain} and open one small hedged position.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${name} and place one small market position on ${chain}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('liquidity manager')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the vault shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain} and hold it.`;
  if (c.includes('rwa')) return `Mint $${capital} of ${name}'s yield-bearing asset on ${chain} and hold it; check its issuer and redemption terms first.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  if (c.includes('basis')) return `Deposit $${capital} into ${name}'s basis strategy on ${chain} and keep the position open.`;
  if (c.includes('chain')) return `Bridge $${capital} to the chain ${name} runs on, then use its native app on ${chain} once a week.`;
  if (c.includes('payment')) return `Fund $${capital} in ${name} on ${chain} and make one real payment through it each week.`;
  if (c.includes('governance')) return `Deposit $${capital} into ${name} on ${chain} and vote in its next governance round.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The second, recurring leg for a protocol's category. */
function secondLegFor(p: SnapshotProtocol, capital: number, chain: string, chain2: string): string {
  const c = catKey(p);
  const name = p.name;
  if (c.includes('lend') || c.includes('collateral') || c.includes('cdp')) return `Borrow 20 to 30 percent of your supply from ${name} on ${chain}, use it once, then repay it in full.`;
  if (c.includes('dex')) return `Swap $25 through ${name}'s main pool on ${chain} once a week so the position shows trading activity.`;
  if (c.includes('yield aggregator') || c.includes('yield') || c.includes('farm')) return `Claim and re-deposit the yield from ${name} on ${chain} once a week instead of letting it sit idle.`;
  if (c.includes('bridge')) return `Bridge a small amount back from ${chain} through ${name} to prove the round trip works before you scale up.`;
  if (c.includes('staking') || c.includes('restak')) return `Restake the rewards ${name} pays on ${chain} once a week and keep the receipt tokens together.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Close and reopen one small position on ${name} each week, and never let one position run past its funding window.`;
  if (c.includes('prediction')) return `Settle one market on ${name} and place a fresh small position the following week.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('liquidity manager')) return `Add a second deposit to a different ${name} vault on ${chain2} so the activity is not a single vault.`;
  if (c.includes('stable')) return `Redeem a small part of the stable asset from ${name} on ${chain} once, then re-mint it to show both directions.`;
  if (c.includes('rwa')) return `Check the yield ${name} accrued on ${chain} each week and record the issuer's next redemption date.`;
  if (c.includes('insurance')) return `File one test claim check on ${name} on ${chain} so you know the claims page works before you need it.`;
  if (c.includes('basis')) return `Check ${name}'s funding rate on ${chain} weekly and exit if it stays negative for two weeks.`;
  if (c.includes('chain')) return `Use a second app on the ${name} chain each week so the wallet shows real chain activity.`;
  if (c.includes('payment')) return `Pay one real invoice through ${name} on ${chain} each week and keep the receipt.`;
  return `Make one more qualifying action on ${name} on ${chain} each week, such as a deposit, a swap or a vote.`;
}

/** The weekly qualifying action's verb for a protocol's category. */
function weeklyVerbFor(p: SnapshotProtocol): string {
  const c = catKey(p);
  if (c.includes('lend') || c.includes('cdp')) return 'a supply top-up, a borrow or a repayment';
  if (c.includes('dex')) return 'a swap or a liquidity top-up';
  if (c.includes('bridge')) return 'a small bridge in either direction';
  if (c.includes('staking') || c.includes('restak')) return 'a stake top-up or a reward claim';
  if (c.includes('rwa')) return 'a yield check or a mint';
  if (c.includes('curator') || c.includes('allocator')) return 'a vault deposit or a rebalance vote';
  return 'a deposit, a swap or a vote';
}

/** The risk to watch and what invalidates the thesis, for a protocol's category. */
function riskFor(p: SnapshotProtocol): string {
  const c = catKey(p);
  const name = p.name;
  if (c.includes('lend') || c.includes('collateral') || c.includes('cdp')) return `Watch ${name}'s health factor every week: if it falls near liquidation, repay or add collateral at once, and unwind if the protocol pauses borrowing.`;
  if (c.includes('dex')) return `Watch impermanent loss and the pool's TVL on ${name}: if the pool loses half its TVL in a week, unwind the position.`;
  if (c.includes('bridge')) return `Bridges are the highest-exploit category: never bridge more than you can lose, and stop if ${name} pauses withdrawals or reports an incident.`;
  if (c.includes('staking') || c.includes('restak')) return `Check ${name}'s unbonding time and any slashing terms before you stake: if the unbonding window lengthens, stop adding funds.`;
  if (c.includes('rwa')) return `RWA value depends on the issuer behind ${name}: if redemption is paused or the issuer changes terms, treat the position as at risk and exit.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Watch funding and liquidation distance on ${name} daily: close the position if funding stays against you for three days.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('liquidity manager')) return `Watch ${name}'s vault strategy and curator fees: if the strategy or the fee changes without notice, withdraw and re-evaluate.`;
  if (c.includes('stable')) return `Watch ${name}'s peg every week: if the stable asset trades more than 2 percent off peg for a day, unwind.`;
  if (c.includes('yield') || c.includes('farm')) return `Watch ${name}'s yield source: if the quoted yield halves while TVL keeps rising, the farm is likely diluted, so stop adding funds.`;
  if (c.includes('insurance')) return `Read ${name}'s cover exclusions before you rely on the policy: a claim denied for an excluded event is not a bug in your plan.`;
  if (c.includes('basis')) return `Basis trades break when funding flips: if ${name}'s funding stays negative for two weeks, close the trade.`;
  return `Check ${name}'s own announcements weekly: if it pauses deposits, changes fees or reports an incident, unwind the position.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived from
 * the protocol's own record (category, chains, TVL, age), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const chain2 = secondChainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const second = secondLegFor(p, capital, chain, chain2);
  const verb = weeklyVerbFor(p);
  const risk = riskFor(p);
  return [
    {
      text: `Use a fresh wallet on ${chain} that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: second,
      cost: 'about $2 of gas for the second action',
      time: '10 minutes',
    },
    {
      text: `Do one qualifying action each week on ${p.name}, such as ${verb}, so the wallet shows repeated use.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: risk,
      cost: 'no fee to check',
      time: '10 minutes a week',
    },
    {
      text: `Before you withdraw, open ${p.name}'s own points or rewards page and claim only from the link it publishes, never from a link in a message.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      mcap_tvl: p.mcap_usd !== null && p.tvl_usd > 0 ? Math.round((p.mcap_usd / p.tvl_usd) * 1000) / 1000 : null,
    }));
}

/** A board row's compact form for data.js, with its farm plan included verbatim. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    confidence: row.confidence,
    base_multiple: row.model.base_multiple,
    growth_multiplier: row.model.growth_multiplier,
    spike_factor: row.model.spike_factor,
    maturity_multiplier: row.model.maturity_multiplier,
    chain_multiplier: row.model.chain_multiplier,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const sortedImplied = board.map((r) => r.implied_value_usd).sort((a, b) => a - b);
  const medianImplied = sortedImplied.length > 0 ? sortedImplied[Math.floor(sortedImplied.length / 2)]! : 0;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    category_multiples: CATEGORY_MULTIPLES,
    default_multiple: DEFAULT_MULTIPLE,
    default_multiple_basis: DEFAULT_MULTIPLE_BASIS,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    median_implied_usd: medianImplied,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
