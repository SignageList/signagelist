interface Window {
	posthog?: {
		capture: (
			event: string,
			properties?: Record<string, unknown>,
			options?: { transport?: 'XHR' | 'fetch' | 'sendBeacon' },
		) => void
	}
}
