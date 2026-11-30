// Runtime validation coverage for the published contact links.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ContactDetails } from './ContactDetails'

describe('ContactDetails', () => {
  it('renders the email and both mobile numbers as actionable links', () => {
    const markup = renderToStaticMarkup(<ContactDetails />)

    expect(markup).toContain('href="mailto:facturaja748@gmail.com"')
    expect(markup).toContain('href="tel:+258853894337"')
    expect(markup).toContain('href="tel:+258849261605"')
  })
})
