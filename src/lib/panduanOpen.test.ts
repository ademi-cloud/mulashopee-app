import { describe, expect, it } from 'vitest'
import { initialOpen, panduanHref } from './panduanOpen'

describe('initialOpen', () => {
  it('all closed by default', () => {
    expect([...initialOpen(['1. Mula Jual', '2. Ads'], null)]).toEqual([])
  })
  it('opens the module named in ?buka=', () => {
    expect([...initialOpen(['1. Mula Jual', '2. Ads & Promosi'], '2. Ads & Promosi')]).toEqual(['2. Ads & Promosi'])
    expect([...initialOpen(['1. Mula Jual'], 'Tiada')]).toEqual(['1. Mula Jual'])
    expect([...initialOpen(['1. Mula Jual', '2. Ads'], 'Tiada')]).toEqual([])
  })
  it('a single module starts open', () => {
    expect([...initialOpen(['1. Mula Jual'], null)]).toEqual(['1. Mula Jual'])
  })
})

describe('panduanHref', () => {
  it('encodes the module name', () => {
    expect(panduanHref('2. Ads & Promosi / Lanjut')).toBe('/ahli/panduan?buka=2.%20Ads%20%26%20Promosi%20%2F%20Lanjut')
    expect(new URLSearchParams(panduanHref('2. Ads & Promosi / Lanjut').split('?')[1]).get('buka')).toBe('2. Ads & Promosi / Lanjut')
  })
})
