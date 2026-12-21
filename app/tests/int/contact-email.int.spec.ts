import assert from 'node:assert/strict'
import test from 'node:test'
import React from 'react'
import { renderToString } from 'react-dom/server'

import { ContactEmail } from '../../src/components/ContactEmail'

test('ContactEmail keeps email out of SSR markup so Cloudflare cannot rewrite it before hydration', () => {
  const html = renderToString(React.createElement(ContactEmail))

  assert.equal(html, '<span></span>')
  assert.equal(html.includes('frank@chinatech.com.tw'), false)
})
