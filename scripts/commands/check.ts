import { isOwnershipChange, parseAllChanges } from '../lib/changes'
import type { Command } from '../lib/command'
import { type Company, ownershipChain, parseAllCompanies } from '../lib/companies'
import { parseAllIncidents } from '../lib/incidents'
import { log } from '../lib/log'
import { parseAllProducts } from '../lib/products'

interface Checked {
	slug: string
	issues: string[]
}

/** Print the failures in one data set and return how many files failed. */
function report(label: string, prefix: string, items: Checked[]): number {
	log.info(`\nValidating ${items.length} ${label} files...\n`)
	let invalid = 0
	for (const item of items) {
		if (item.issues.length === 0) continue
		invalid++
		log.fail(`${prefix}${item.slug}.yaml`)
		for (const issue of item.issues) log.info(`      - ${issue}`)
	}
	log.done(`Results: ${items.length - invalid} valid, ${invalid} invalid out of ${items.length} files`)
	return invalid
}

export const command: Command = {
	name: 'check',
	summary: 'Validate all product, incident, company and change YAML files against their schemas',
	run() {
		const products = parseAllProducts()
		const productSlugs = new Set(products.map((p) => p.slug))

		const companies = parseAllCompanies()
		const companySlugs = new Set(companies.map((c) => c.slug))
		const companyMap = new Map<string, Company>()
		for (const c of companies) if (c.data) companyMap.set(c.slug, c.data)

		const changes = parseAllChanges(productSlugs, companySlugs)

		// The most recent ownership change that names each product
		const lastOwnership = new Map<string, { date: string; acquirer: string; slug: string }>()
		for (const c of changes) {
			if (!c.data?.acquirer || !isOwnershipChange(c.data.type)) continue
			for (const p of c.data.products) {
				const prev = lastOwnership.get(p)
				if (!prev || c.data.date >= prev.date) {
					lastOwnership.set(p, { date: c.data.date, acquirer: c.data.acquirer, slug: c.slug })
				}
			}
		}

		// A product's owner must exist, and must be the latest acquirer or a company under it
		for (const p of products) {
			if (!p.data) continue
			const owner = p.data.owner
			if (owner && !companySlugs.has(owner)) p.issues.push(`owner: unknown company "${owner}"`)
			const last = lastOwnership.get(p.slug)
			if (!last) continue
			if (!owner) {
				p.issues.push(`owner: missing, but changes/${last.slug}.yaml names "${last.acquirer}" as the new owner`)
			} else if (companySlugs.has(owner) && !ownershipChain(owner, companyMap).includes(last.acquirer)) {
				p.issues.push(`owner: "${owner}" does not match "${last.acquirer}" from changes/${last.slug}.yaml`)
			}
		}

		// based_on must name another listed product
		for (const p of products) {
			const base = p.data?.based_on
			if (!base) continue
			if (base === p.slug) p.issues.push('based_on: a product cannot be based on itself')
			else if (!productSlugs.has(base)) p.issues.push(`based_on: unknown product "${base}"`)
		}

		const incidents = parseAllIncidents(productSlugs)

		log.info(`Validating ${products.length} product files...\n`)
		let invalid = 0
		for (const p of products) {
			if (p.issues.length === 0) continue
			invalid++
			log.fail(`${p.slug}.yaml`)
			for (const issue of p.issues) log.info(`      - ${issue}`)
		}
		log.done(`Results: ${products.length - invalid} valid, ${invalid} invalid out of ${products.length} files`)

		invalid += report('incident', 'incidents/', incidents)
		invalid += report('company', 'companies/', companies)
		invalid += report('change', 'changes/', changes)

		if (invalid > 0) process.exit(1)
	},
}
