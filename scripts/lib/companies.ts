import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { PATHS } from './paths'
import { loadYaml } from './yaml'

/*
	A company is an owner: a vendor, a parent group, or a buyer from outside the
	industry. A file exists only when the company owns two or more listed products,
	has a parent, or appears in a change record. A vendor with one product and no
	history needs no company file.
*/
export const COMPANY_STATUSES = ['active', 'acquired', 'liquidated', 'dissolved'] as const

export const CompanySchema = z
	.object({
		name: z.string(),
		slug: z.string(),
		website: z.string().url().nullable().default(null),
		headquarters: z.array(z.string()).default([]),
		// Slug of the company that owns this one
		parent: z.string().nullable().default(null),
		status: z.enum(COMPANY_STATUSES).default('active'),
		notes: z.array(z.string()).default([]),
	})
	.strict()

export type Company = z.infer<typeof CompanySchema>

export const COMPANIES_DIR = join(PATHS.root, 'data', 'companies')

export interface ParsedCompany {
	slug: string
	data?: Company
	issues: string[]
}

/** Parse and validate every company file, collecting issues instead of throwing. */
export function parseAllCompanies(): ParsedCompany[] {
	const parsed: ParsedCompany[] = readdirSync(COMPANIES_DIR)
		.filter((f) => f.endsWith('.yaml'))
		.sort()
		.map((f) => {
			const slug = f.replace(/\.yaml$/, '')
			let raw: unknown
			try {
				raw = loadYaml(readFileSync(join(COMPANIES_DIR, f), 'utf-8'))
			} catch (err) {
				return { slug, issues: [`YAML parse error: ${err instanceof Error ? err.message : String(err)}`] }
			}
			const result = CompanySchema.safeParse(raw)
			if (!result.success) {
				return { slug, issues: result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`) }
			}
			const issues: string[] = []
			if (result.data.slug !== slug) issues.push(`slug "${result.data.slug}" does not match filename "${slug}"`)
			return { slug, data: result.data, issues }
		})

	const slugs = new Set(parsed.map((c) => c.slug))
	for (const c of parsed) {
		const parent = c.data?.parent
		if (!parent) continue
		if (parent === c.slug) c.issues.push('parent: a company cannot be its own parent')
		else if (!slugs.has(parent)) c.issues.push(`parent: unknown company "${parent}"`)
	}
	return parsed
}

/** The company and every company above it in the parent chain. */
export function ownershipChain(slug: string, companies: Map<string, Company>): string[] {
	const chain: string[] = []
	let current: string | null = slug
	while (current && !chain.includes(current)) {
		chain.push(current)
		current = companies.get(current)?.parent ?? null
	}
	return chain
}
