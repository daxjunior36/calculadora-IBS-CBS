import { describe, expect, it } from 'vitest'
import { calculateTaxes, defaultInputs } from './calculator'

describe('calculateTaxes', () => {
  it('reproduz o exemplo de mercadoria de 2026 da planilha', () => {
    const result = calculateTaxes({
      ...defaultInputs,
      year: 2026,
      startingValue: 10000,
      freight: 500,
      insuranceAndFees: 200,
      unconditionalDiscount: 300,
      icms: 1800,
      pis: 165,
      cofins: 760,
    })

    expect(result.additionsTotal).toBe(700)
    expect(result.exclusionsTotal).toBe(3025)
    expect(result.taxBase).toBe(7675)
    expect(result.cbs).toBe(69.08)
    expect(result.stateIbs).toBe(7.68)
    expect(result.municipalIbs).toBe(0)
    expect(result.totalTaxes).toBe(76.76)
  })

  it('não exclui PIS e Cofins a partir de 2027', () => {
    const result = calculateTaxes({
      ...defaultInputs,
      year: 2027,
      startingValue: 10000,
      freight: 500,
      insuranceAndFees: 200,
      unconditionalDiscount: 300,
      icms: 1800,
      pis: 165,
      cofins: 760,
    })

    expect(result.exclusionsTotal).toBe(2100)
    expect(result.taxBase).toBe(8600)
    expect(result.alerts.some((alert) => alert.includes('PIS/Cofins'))).toBe(true)
  })

  it('não exclui ICMS e ISS em 2033', () => {
    const result = calculateTaxes({
      ...defaultInputs,
      year: 2033,
      startingValue: 10000,
      icms: 1800,
      iss: 500,
    })

    expect(result.exclusionsTotal).toBe(0)
    expect(result.taxBase).toBe(10000)
    expect(result.alerts.some((alert) => alert.includes('ICMS e ISS'))).toBe(true)
  })

  it('zera impostos para exportação, MEI e Simples sem opção', () => {
    for (const input of [
      { destination: 'Exportação' as const },
      { taxRegime: 'MEI' as const },
      { taxRegime: 'Simples Nacional sem opção (IBS/CBS no DAS)' as const },
    ]) {
      const result = calculateTaxes({ ...defaultInputs, startingValue: 10000, ...input })
      expect(result.totalTaxes).toBe(0)
    }
  })

  it('aplica redução de 60% às três alíquotas', () => {
    const result = calculateTaxes({
      ...defaultInputs,
      year: 2033,
      startingValue: 10000,
      reduction: 'Redução de 60%',
    })

    expect(result.effectiveRates.cbs).toBeCloseTo(0.0352)
    expect(result.effectiveRates.stateIbs).toBeCloseTo(0.05664)
    expect(result.effectiveRates.municipalIbs).toBeCloseTo(0.01416)
    expect(result.totalTaxes).toBe(1060)
  })

  it('impede base de cálculo negativa', () => {
    const result = calculateTaxes({
      ...defaultInputs,
      startingValue: 100,
      unconditionalDiscount: 500,
    })

    expect(result.taxBase).toBe(0)
    expect(result.alerts.some((alert) => alert.includes('exclusões'))).toBe(true)
  })
})
