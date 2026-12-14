export interface ImpactFactorDefinition {
  value: number;
  unit: string;
  label: string;
  source: string;
  note: string;
}

/**
 * Emission & residue-yield factors used to compute estimated environmental impact.
 * All impact outputs are estimates based on published literature for North-Indian
 * open-field crop residue burning (predominantly paddy/wheat straw).
 */
export const IMPACT_FACTORS = {
  co2ePerTonne: {
    value: 1.46,
    unit: 't CO₂e / tonne residue',
    label: 'CO₂-equivalent prevented per tonne unburned',
    source: 'Gadde et al. (2009), Atmospheric Environment; IPCC 2006 AFOLU Tier-1 open-burning inventory (~1,460 kg CO₂/t rice straw)',
    note: 'Estimate assuming open-field combustion is avoided; biogenic CO₂ accounting varies by lifecycle boundary.',
  } satisfies ImpactFactorDefinition,

  pm25KgPerTonne: {
    value: 8.5,
    unit: 'kg PM2.5 / tonne residue',
    label: 'PM2.5 avoided per tonne unburned',
    source: 'Jain et al. (2014), Aerosol & Air Quality Research (AAQR); TERI / Andreae & Merlet (~8.3–8.5 g/kg dry fuel)',
    note: 'Estimate averaged across flaming and smoldering phases of open straw burning.',
  } satisfies ImpactFactorDefinition,

  tonnesPerAcre: {
    value: 2.2,
    unit: 'tonnes residue / acre',
    label: 'Average recoverable straw yield per acre',
    source: 'Council on Energy, Environment and Water (CEEW) & Punjab Agricultural University (PAU) estimates (2.0–2.5 t/acre)',
    note: 'Estimate used to convert diverted tonnage into approximate farmland acreage spared from burning.',
  } satisfies ImpactFactorDefinition,
} as const;
