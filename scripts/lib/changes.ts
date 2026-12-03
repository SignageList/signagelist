import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { PATHS } from './paths'
import { loadYaml } from './yaml'

/*
	A change is something that happened to a company or its products: it was bought,
	merged, renamed or closed. Ownership changes have a new owner (`acquirer`);
	lifecycle changes do not.
*/
export const OWNERSHIP_TYPES = ['acquisition', 'asset_purchase', 'merger', 'spin_off'] as const
export const LIFECYCLE_TYPES = ['rebrand', 'liquidation', 'shutdown', 'end_of_life'] as const
export const CHANGE_TYPES = [...OWNERSHIP_TYPES, ...LIFECYCLE_TYPES] as const

// continues: the product carries on under its name
// merged_into: the product was folded into another listed product
// renamed: the product or company carries on under a new name
// discontinued: the product is no longer sold or supported
export const CHANGE_OUTCOMES = ['continues', 'merged_into', 'renamed', 'discontinued', 'unknown'] as const

const DATE = /^\d{4}(-\d{2}(-\d{2})?)?$/

const ChangeSourceSchema = z
	.object({
		url: z.string().url(),
		publisher: z.string().optional(),
		title: z.string().optional(),
	})
	.strict()

export const ChangeSchema = z
	.object({
		// When the change took effect: YYYY, YYYY-MM or YYYY-MM-DD, as precise as the sources allow
		date: z.string().regex(DATE),
		// When it was announced, if that differs
		announced: z.string().regex(DATE).nullable().default(null),
		type: z.enum(CHANGE_TYPES),
		title: z.string().min(10).max(120),
		// The company it happened to: the target, the seller of the assets, or the one closing
		company: z.string(),
		// The new owner. Required for ownership changes, not allowed otherwise
		acquirer: z.string().nullable().default(null),
		// Slugs of SignageList products the change affects
		products: z.array(z.string()).default([]),
		// Only when a price was disclosed
		price: z
			.object({ amount: z.number().positive(), currency: z.string().length(3) })
			.strict()
			.nullable()
			.default(null),
		outcome: z.enum(CHANGE_OUTCOMES).default('unknown'),
		// Product slug, when outcome is merged_into
		merged_into: z.string().nullable().default(null),
		// The new name, when outcome is renamed
		renamed_to: z.string().nullable().default(null),
		summary: z.string().min(40),
		sources: z.array(ChangeSourceSchema).min(1),
	})
	.strict()

export type Change = z.infer<typeof ChangeSchema>

export const CHANGES_DIR = join(PATHS.root, 'data', 'changes')

export interface ParsedChange {
	slug: string
	data?: Change
	issues: string[]
}

export function isOwnershipChange(type: Change['type']): boolean {
	return (OWNERSHIP_TYPES as readonly string[]).includes(type)
}

/** Parse and validate every change file, collecting issues instead of throwing. */
export function parseAllChanges(productSlugs: Set<string>, companySlugs: Set<string>): ParsedChange[] {
	return readdirSync(CHANGES_DIR)
		.filter((f) => f.endsWith('.yaml'))
		.sort()
		.map((f) => {
			const slug = f.replace(/\.yaml$/, '')
			let raw: unknown
			try {
				raw = loadYaml(readFileSync(join(CHANGES_DIR, f), 'utf-8'))
			} catch (err) {
				return { slug, issues: [`YAML parse error: ${err instanceof Error ? err.message : String(err)}`] }
			}
			const result = ChangeSchema.safeParse(raw)
			if (!result.success) {
				return { slug, issues: result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`) }
			}
			const c = result.data
			const issues: string[] = []

			if (!slug.startsWith(c.date.slice(0, 7))) {
				issues.push(`filename should start with the date "${c.date.slice(0, 7)}"`)
			}
			if (!companySlugs.has(c.company)) issues.push(`company: unknown company "${c.company}"`)
			if (isOwnershipChange(c.type)) {
				if (!c.acquirer) issues.push(`acquirer: required for type "${c.type}"`)
				else if (!companySlugs.has(c.acquirer)) issues.push(`acquirer: unknown company "${c.acquirer}"`)
				else if (c.acquirer === c.company) issues.push('acquirer: must differ from company')
			} else if (c.acquirer) {
				issues.push(`acquirer: not allowed for type "${c.type}"`)
			}
			for (const p of c.products) {
				if (!productSlugs.has(p)) issues.push(`products: unknown product "${p}"`)
			}
			if (c.outcome === 'merged_into') {
				if (!c.merged_into) issues.push('merged_into: required when outcome is merged_into')
				else if (!productSlugs.has(c.merged_into)) issues.push(`merged_into: unknown product "${c.merged_into}"`)
			} else if (c.merged_into) {
				issues.push('merged_into: only allowed when outcome is merged_into')
			}
			if (c.outcome === 'renamed' && !c.renamed_to) issues.push('renamed_to: required when outcome is renamed')
			if (c.outcome !== 'renamed' && c.renamed_to) issues.push('renamed_to: only allowed when outcome is renamed')

			return { slug, data: c, issues }
		})
}
