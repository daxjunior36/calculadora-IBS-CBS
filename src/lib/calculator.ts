export type TaxRegime =
  | 'Regime regular de IBS/CBS'
  | 'Simples Nacional sem opção (IBS/CBS no DAS)'
  | 'MEI'

export type Destination = 'Mercado interno' | 'Exportação' | 'Importação de bens'
export type Reduction =
  | 'Sem redução (alíquota cheia)'
  | 'Redução de 30%'
  | 'Redução de 40%'
  | 'Redução de 60%'
  | 'Redução de 100%'

export interface CalculatorInputs {
  year: number
  taxRegime: TaxRegime
  destination: Destination
  startingValue: number
  adjustments: number
  interest: number
  fines: number
  charges: number
  conditionalDiscount: number
  freight: number
  selectiveTax: number
  otherTaxesAndFees: number
  insuranceAndFees: number
  otherAmounts: number
  derivativeGain: number
  embeddedIbsCbs: number
  ipi: number
  unconditionalDiscount: number
  reimbursements: number
  icms: number
  iss: number
  pis: number
  cofins: number
  cosip: number
  otherExclusions: number
  rateSource: 'Automática (tabela do ano)' | 'Informar manualmente'
  manualCbs: number
  manualStateIbs: number
  manualMunicipalIbs: number
  reduction: Reduction
}

export const defaultInputs: CalculatorInputs = {
  year: 2026,
  taxRegime: 'Regime regular de IBS/CBS',
  destination: 'Mercado interno',
  startingValue: 0,
  adjustments: 0,
  interest: 0,
  fines: 0,
  charges: 0,
  conditionalDiscount: 0,
  freight: 0,
  selectiveTax: 0,
  otherTaxesAndFees: 0,
  insuranceAndFees: 0,
  otherAmounts: 0,
  derivativeGain: 0,
  embeddedIbsCbs: 0,
  ipi: 0,
  unconditionalDiscount: 0,
  reimbursements: 0,
  icms: 0,
  iss: 0,
  pis: 0,
  cofins: 0,
  cosip: 0,
  otherExclusions: 0,
  rateSource: 'Automática (tabela do ano)',
  manualCbs: 0,
  manualStateIbs: 0,
  manualMunicipalIbs: 0,
  reduction: 'Sem redução (alíquota cheia)',
}

const automaticRates: Record<number, [number, number, number]> = {
  2026: [0.009, 0.001, 0], 2027: [0.087, 0.0005, 0.0005], 2028: [0.087, 0.0005, 0.0005],
  2029: [0.088, 0.01416, 0.00354], 2030: [0.088, 0.02832, 0.00708],
  2031: [0.088, 0.04248, 0.01062], 2032: [0.088, 0.05664, 0.01416], 2033: [0.088, 0.1416, 0.0354],
}
const reductionPercentages: Record<Reduction, number> = {
  'Sem redução (alíquota cheia)': 0, 'Redução de 30%': 0.3, 'Redução de 40%': 0.4,
  'Redução de 60%': 0.6, 'Redução de 100%': 1,
}
// Pequena tolerância evita que imprecisões binárias reduzam valores no meio centavo.
const roundCurrency = (value: number) => Math.round((value + 1e-9) * 100) / 100

export function calculateTaxes(input: CalculatorInputs) {
  const additionsTotal = roundCurrency(input.adjustments + input.interest + input.fines + input.charges + input.conditionalDiscount + input.freight + input.selectiveTax + input.otherTaxesAndFees + input.insuranceAndFees + input.otherAmounts + input.derivativeGain)
  const icmsAndIss = input.year <= 2032 ? input.icms + input.iss : 0
  const pisAndCofins = input.year <= 2026 ? input.pis + input.cofins : 0
  const exclusionsTotal = roundCurrency(input.embeddedIbsCbs + input.ipi + input.unconditionalDiscount + input.reimbursements + icmsAndIss + pisAndCofins + input.cosip + input.otherExclusions)
  const unboundedBase = input.startingValue + additionsTotal - exclusionsTotal
  const taxBase = roundCurrency(Math.max(0, unboundedBase))
  const originalRates = input.rateSource === 'Informar manualmente' ? [input.manualCbs, input.manualStateIbs, input.manualMunicipalIbs] as const : automaticRates[input.year] ?? automaticRates[2026]
  const multiplier = 1 - reductionPercentages[input.reduction]
  const effectiveRates = { cbs: originalRates[0] * multiplier, stateIbs: originalRates[1] * multiplier, municipalIbs: originalRates[2] * multiplier }
  const isExempt = input.destination === 'Exportação' || input.taxRegime === 'MEI' || input.taxRegime === 'Simples Nacional sem opção (IBS/CBS no DAS)'
  const cbs = isExempt ? 0 : roundCurrency(taxBase * effectiveRates.cbs)
  const stateIbs = isExempt ? 0 : roundCurrency(taxBase * effectiveRates.stateIbs)
  const municipalIbs = isExempt ? 0 : roundCurrency(taxBase * effectiveRates.municipalIbs)
  const totalTaxes = roundCurrency(cbs + stateIbs + municipalIbs)
  const alerts: string[] = []
  if (isExempt) {
    if (input.destination === 'Exportação') alerts.push('Exportação é desonerada de IBS e CBS.')
    if (input.taxRegime === 'MEI') alerts.push('MEI recolhe valor fixo mensal no DAS-MEI; este cálculo não se aplica.')
    if (input.taxRegime === 'Simples Nacional sem opção (IBS/CBS no DAS)') alerts.push('No Simples sem opção, IBS e CBS são recolhidos dentro do DAS.')
  }
  if (input.destination === 'Importação de bens') alerts.push('Importação de bens possui base aduaneira própria: revise os valores informados.')
  if (input.year >= 2027 && input.pis + input.cofins > 0) alerts.push('PIS/Cofins foram extintos em 2027 e não foram excluídos da base.')
  if (input.year >= 2033 && input.icms + input.iss > 0) alerts.push('ICMS e ISS não existem a partir de 2033 e não foram excluídos da base.')
  if (unboundedBase < 0) alerts.push('As exclusões ultrapassaram o valor da operação. Revise os valores informados.')
  if (input.year >= 2027 && input.rateSource === 'Automática (tabela do ano)') alerts.push(`As alíquotas de ${input.year} são estimativas editáveis; confirme as alíquotas oficiais.`)
  return { additionsTotal, exclusionsTotal, taxBase, cbs, stateIbs, municipalIbs, totalTaxes, valueWithTaxes: roundCurrency(taxBase + totalTaxes), effectiveRates, alerts }
}
