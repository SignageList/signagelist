// Sends an outbound_link_click event for every click on a link to another
// site, on every page. The product comes from the nearest data-product
// attribute, falling back to the /products/{slug}/ path of the current page.
export function initOutboundTracking(): void {
	document.addEventListener('click', (e) => {
		const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href]')
		if (!link || link.host === window.location.host || !link.protocol.startsWith('http')) return
		if (typeof window.posthog?.capture !== 'function') return

		const fromPath = window.location.pathname.match(/^\/products\/([^/]+)\/?/)
		const product = link.closest<HTMLElement>('[data-product]')?.dataset.product || fromPath?.[1] || ''

		window.posthog.capture(
			'outbound_link_click',
			{
				product,
				url: link.href,
				domain: link.hostname.replace(/^www\./, ''),
				campaign: new URL(link.href).searchParams.get('utm_campaign') || '',
				page_type: fromPath ? 'product' : window.location.pathname.split('/')[1] || 'home',
			},
			{ transport: 'sendBeacon' },
		)
	})
}
