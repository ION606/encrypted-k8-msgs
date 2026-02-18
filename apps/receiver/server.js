import { hostname } from 'node:os';

const port = parseInt(process.env.PORT ?? '8080', 10),
	maxMessages = parseInt(process.env.MAX_MESSAGES ?? '200', 10),
	podName = process.env.POD_NAME ?? null,
	nodeName = process.env.NODE_NAME ?? null,
	serviceName = process.env.SERVICE_NAME ?? 'receiver',
	nowIso = () => new Date().toISOString();

const messages = [];

const json = (data, status = 200, extraHeaders = {}) => {
	const headers = new Headers({
		'content-type': 'application/json; charset=utf-8',
		...extraHeaders,
	});

	return new Response(JSON.stringify(data, null, 2), {
		status,
		headers,
	});
};

const text = (data, status = 200, extraHeaders = {}) => {
	const headers = new Headers({
		'content-type': 'text/plain; charset=utf-8',
		...extraHeaders,
	});

	return new Response(data, {
		status,
		headers,
	});
};

const badRequest = (reason) => json({ ok: false, error: reason }, 400);

const safeString = (value, maxLen) => {
	if (typeof value !== 'string') return null;

	const trimmed = value.trim();
	if (trimmed.length === 0) return null;

	return trimmed.slice(0, maxLen);
};

Bun.serve({
	port,
	async fetch(req) {
		const url = new URL(req.url),
			path = url.pathname,
			method = req.method.toUpperCase();

		if (path === '/healthz') {
			return json({ ok: true, service: serviceName, time: nowIso() });
		}

		if (path === '/api/messages' && method === 'GET') {
			return json({
				ok: true,
				service: serviceName,
				podName,
				nodeName,
				host: hostname(),
				count: messages.length,
				messages,
			});
		}

		if (path === '/api/receive' && method === 'POST') {
			let body;

			try {
				body = await req.json();
			} catch {
				return badRequest('expected json body');
			}

			const message = safeString(body?.message, 500);
			if (!message) return badRequest('missing "message"');

			const from = safeString(body?.from, 200);
			const id = crypto.randomUUID(),
				receivedAt = nowIso();

			messages.push({
				id,
				message,
				from,
				receivedAt,
			});

			while (messages.length > maxMessages) {
				messages.shift();
			}

			return json({
				ok: true,
				service: serviceName,
				podName,
				nodeName,
				host: hostname(),
				receivedAt,
				id,
				message,
				from,
				totalStored: messages.length,
			});
		}

		return text(
			[
				'wireguard (cilium) + istio mTLS demo receiver',
				'',
				'endpoints:',
				'  GET  /healthz',
				'  GET  /api/messages',
				'  POST /api/receive {"message":"..."}',
				'',
			].join('\n'),
			200,
		);
	},
});

console.log(`[receiver] listening on :${port}`);
