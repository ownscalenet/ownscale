import type { Page } from '@playwright/test'
import { expect, test } from './support/account'
import { dnsPageLoaded, snapshotDns } from './support/dnsPage'
import { retryUntil } from './support/retry'

async function readGlobalNameservers(page: Page): Promise<string[]> {
  const response = await page.request.get('/api/dns')
  expect(response.ok()).toBeTruthy()
  return (await response.json()).dns.nameservers.global as string[]
}

test('adding and removing a nameserver, split DNS domain, DNS record, and search domain, and toggling Magic DNS', async ({
  page,
}) => {
  // This test issues 10 back-to-back saves, each of which restarts the org's
  // headscale and can need retries (see support/retry.ts) --
  // comfortably longer than Playwright's 30s default is needed.
  test.setTimeout(300_000)
  await page.goto('/dns')
  await dnsPageLoaded(page)
  const restore = await snapshotDns(page)
  try {
    const nameserver = `10.${Date.now() % 200}.0.1`
    // Nameserver/search-domain chips render as a single <span> containing
    // both the value text and a "Remove" button, so getByText(..., {exact:
    // true}) never matches (the span's full text includes the button's
    // "✕") -- match on the badge container instead.
    const nameserverBadge = page.locator('.badge', { hasText: nameserver })
    await retryUntil(
      page,
      async () => {
        await dnsPageLoaded(page)
        if (await nameserverBadge.isVisible()) return
        await page.getByPlaceholder('1.1.1.1').fill(nameserver)
        await page.getByRole('button', { name: 'Add' }).first().click()
      },
      async () => {
        await expect(nameserverBadge).toBeVisible({ timeout: 8_000 })
      },
    )

    // Adding it again is refused with a hint instead of being ignored.
    await page.getByPlaceholder('1.1.1.1').fill(nameserver)
    await page.getByRole('button', { name: 'Add' }).first().click()
    await expect(page.getByText(`${nameserver} is already in the list.`)).toBeVisible()
    await page.getByPlaceholder('1.1.1.1').clear()

    await retryUntil(
      page,
      async () => {
        await dnsPageLoaded(page)
        if (!(await nameserverBadge.isVisible())) return
        await page.getByRole('button', { name: `Remove ${nameserver}` }).click()
      },
      async () => {
        await dnsPageLoaded(page)
        await expect(nameserverBadge).toBeHidden({ timeout: 8_000 })
      },
    )

    const recordName = `e2e-${Date.now()}.example.com`
    const recordRow = page.getByRole('row').filter({ hasText: recordName })
    await retryUntil(
      page,
      async () => {
        await dnsPageLoaded(page)
        if (await recordRow.isVisible()) return
        await page.getByPlaceholder('Name (e.g. server.example.com)').fill(recordName)
        await page.getByPlaceholder('Value (e.g. 10.0.0.1)').fill('10.0.0.42')
        await page
          .locator('.card', { hasText: 'DNS Records' })
          .getByRole('button', { name: 'Add' })
          .click()
      },
      async () => {
        await expect(recordRow).toBeVisible({ timeout: 8_000 })
      },
    )

    await retryUntil(
      page,
      async () => {
        await dnsPageLoaded(page)
        if (!(await recordRow.isVisible())) return
        await recordRow.getByRole('button', { name: 'Remove' }).click()
      },
      async () => {
        await dnsPageLoaded(page)
        await expect(recordRow).toBeHidden({ timeout: 8_000 })
      },
    )

    // Split DNS shares the nameservers object with the global list, so
    // editing one must leave the other alone.
    const globalBefore = await readGlobalNameservers(page)
    const splitDomain = `corp-${Date.now()}.example.com`
    const splitCard = page.locator('.card', { hasText: 'Split DNS' })
    const splitRow = splitCard.getByRole('row').filter({ hasText: splitDomain })
    await retryUntil(
      page,
      async () => {
        await dnsPageLoaded(page)
        if (await splitRow.isVisible()) return
        // Mixed case and a trailing dot are stored in canonical form.
        await page
          .getByPlaceholder('Domain (e.g. corp.example.com)')
          .fill(`${splitDomain.toUpperCase()}.`)
        await page
          .getByPlaceholder('Nameservers (e.g. 10.0.0.53, 10.0.0.54)')
          .fill('10.0.0.53, 10.0.0.54')
        await splitCard.getByRole('button', { name: 'Add' }).click()
      },
      async () => {
        await expect(splitRow).toBeVisible({ timeout: 8_000 })
        await expect(splitRow).toContainText('10.0.0.53, 10.0.0.54')
      },
    )
    expect(await readGlobalNameservers(page)).toEqual(globalBefore)

    await retryUntil(
      page,
      async () => {
        await dnsPageLoaded(page)
        if (!(await splitRow.isVisible())) return
        await splitRow.getByRole('button', { name: 'Remove' }).click()
      },
      async () => {
        await dnsPageLoaded(page)
        await expect(splitRow).toBeHidden({ timeout: 8_000 })
      },
    )
    expect(await readGlobalNameservers(page)).toEqual(globalBefore)

    const searchDomain = `internal-${Date.now()}.example.com`
    const searchDomainBadge = page.locator('.badge', { hasText: searchDomain })
    await retryUntil(
      page,
      async () => {
        await dnsPageLoaded(page)
        if (await searchDomainBadge.isVisible()) return
        await page.getByPlaceholder('internal.example.com').fill(searchDomain)
        await page
          .locator('.card', { hasText: 'Search Domains' })
          .getByRole('button', { name: 'Add' })
          .click()
      },
      async () => {
        await expect(searchDomainBadge).toBeVisible({ timeout: 8_000 })
      },
    )

    await retryUntil(
      page,
      async () => {
        await dnsPageLoaded(page)
        if (!(await searchDomainBadge.isVisible())) return
        await page.getByRole('button', { name: `Remove ${searchDomain}` }).click()
      },
      async () => {
        await dnsPageLoaded(page)
        await expect(searchDomainBadge).toBeHidden({ timeout: 8_000 })
      },
    )

    const magicDnsToggle = page.locator('input[type="checkbox"].toggle')
    const wasEnabled = await magicDnsToggle.isChecked({ timeout: 8_000 })
    const flippedLabel = page.getByText(wasEnabled ? 'Disabled' : 'Enabled', { exact: true })
    await retryUntil(
      page,
      async () => {
        await dnsPageLoaded(page)
        if ((await magicDnsToggle.isChecked({ timeout: 8_000 })) !== wasEnabled) return
        await magicDnsToggle.click()
      },
      async () => {
        await expect(flippedLabel).toBeVisible({ timeout: 8_000 })
      },
    )

    // Restore the original Magic DNS state so repeat runs/other specs aren't
    // left with it flipped.
    const restoredLabel = page.getByText(wasEnabled ? 'Enabled' : 'Disabled', { exact: true })
    await retryUntil(
      page,
      async () => {
        await dnsPageLoaded(page)
        if ((await magicDnsToggle.isChecked({ timeout: 8_000 })) === wasEnabled) return
        await magicDnsToggle.click()
      },
      async () => {
        await expect(restoredLabel).toBeVisible({ timeout: 8_000 })
      },
    )
  } finally {
    await restore()
  }
})

test('choosing DERP relays saves them without changing the DNS settings', async ({ page }) => {
  const before = await (await page.request.get('/api/dns')).json()
  try {
    await page.goto('/dns')
    await dnsPageLoaded(page)
    const card = page.locator('.card', {
      has: page.getByRole('heading', { name: 'Relays (DERP)' }),
    })
    const tailscale = card.getByRole('checkbox', { name: 'Use Tailscale servers' })
    const ownscale = card.getByRole('checkbox', { name: 'Use Ownscale servers' })
    await expect(tailscale).toBeChecked({ checked: before.derp.tailscale })
    await expect(ownscale).toBeChecked({ checked: before.derp.ownscale })

    await tailscale.uncheck()
    await ownscale.check()
    // With no servers saved, the card already shows an empty row.
    const row = before.derp.servers.length + 1
    if (row > 1) await card.getByRole('button', { name: 'Add' }).click()
    await card
      .getByRole('textbox', { name: `DERP server ${row} hostname` })
      .fill('derp.example.com')
    await card.getByRole('textbox', { name: `DERP server ${row} IPv6` }).fill('2001:db8::1')
    await card.getByRole('button', { name: 'Save' }).click()
    await expect(card.getByText('DERP settings saved.')).toBeVisible()

    await page.reload()
    await expect(tailscale).not.toBeChecked()
    await expect(ownscale).toBeChecked()
    await expect(card.getByRole('textbox', { name: `DERP server ${row} hostname` })).toHaveValue(
      'derp.example.com',
    )
    await expect(card.getByRole('textbox', { name: `DERP server ${row} IPv4` })).toHaveValue('')
    await expect(card.getByRole('textbox', { name: `DERP server ${row} IPv6` })).toHaveValue(
      '2001:db8::1',
    )
    const after = await (await page.request.get('/api/dns')).json()
    expect(after.dns).toEqual(before.dns)

    // IP addresses must be of the right family.
    await card.getByRole('textbox', { name: `DERP server ${row} IPv4` }).fill('2001:db8::2')
    await card.getByRole('button', { name: 'Save' }).click()
    await expect(card.getByRole('alert')).toContainText('invalid IPv4 address')
  } finally {
    const response = await page.request.put('/api/dns/derp', { data: before.derp })
    expect(response.ok()).toBeTruthy()
  }
})

test('invalid search domains and DNS records are rejected with a message', async ({ page }) => {
  await page.goto('/dns')
  await dnsPageLoaded(page)
  const before = await (await page.request.get('/api/dns')).json()

  await page.getByPlaceholder('internal.example.com').fill('bad domain!')
  await page
    .locator('.card', { hasText: 'Search Domains' })
    .getByRole('button', { name: 'Add' })
    .click()
  await expect(page.getByText('invalid search domain "bad domain!"')).toBeVisible()

  await page.getByPlaceholder('Name (e.g. server.example.com)').fill('host.example.com')
  await page.getByPlaceholder('Value (e.g. 10.0.0.1)').fill('not-an-ip')
  await page
    .locator('.card', { hasText: 'DNS Records' })
    .getByRole('button', { name: 'Add' })
    .click()
  await expect(page.getByText('invalid A record value "not-an-ip"')).toBeVisible()

  const after = await (await page.request.get('/api/dns')).json()
  expect(after.dns).toEqual(before.dns)
})
