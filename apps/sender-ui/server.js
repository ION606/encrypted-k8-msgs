import { normalize } from 'node:path';

const port = parseInt(process.env.PORT ?? '8080', 10),
	receiverUrl = process.env.RECEIVER_URL ?? 'http://receiver.demo-mesh.svc.cluster.local:8080',
	snifferUrl = process.env.SNIFFER_URL ?? 'http://sniffer.demo-sniffer.svc.cluster.local:8081',
	sendRepeats = parseInt(process.env.SEND_REPEATS ?? '6', 10),
	sendIntervalMs = parseInt(process.env.SEND_INTERVAL_MS ?? '200', 10),
	podName = process.env.POD_NAME ?? null,
	nodeName = process.env.NODE_NAME ?? null,
	serviceName = process.env.SERVICE_NAME ?? 'sender-ui',
	publicDir = new URL('./public/', import.meta.url);

const nowIso = () => new Date().toISOString();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

const forwardToReceiver = async (message) => {
	const res = await fetch(`${receiverUrl}/api/receive`, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
		},
		body: JSON.stringify({
			message,
			from: `${serviceName}${podName ? `/${podName}` : ''}`,
		}),
	});

	const contentType = res.headers.get('content-type') ?? '',
		body = contentType.includes('application/json') ? await res.json() : await res.text();

	return {
		status: res.status,
		ok: res.ok,
		body,
	};
};

const fetchInbox = async () => {
	const res = await fetch(`${receiverUrl}/api/messages`, {
		method: 'GET',
	});

	const body = await res.json();
	return {
		status: res.status,
		ok: res.ok,
		body,
	};
};

const capture = async (mode, lookFor) => {
	const res = await fetch(`${snifferUrl}/api/capture`, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
		},
		body: JSON.stringify({
			mode,
			lookFor,
		}),
	});

	const body = await res.json();
	return {
		status: res.status,
		ok: res.ok,
		body,
	};
};

const serveStatic = async (pathname) => {
	const normalized = normalize(pathname).replace(/^\/+/, ''),
		safePath = normalized === '' ? 'index.html' : normalized,
		resolved = new URL(safePath, publicDir);

	if (!resolved.href.startsWith(publicDir.href)) {
		return text('not found', 404);
	}

	const file = Bun.file(resolved);
	if (!(await file.exists())) {
		return text('not found', 404);
	}

	const ext = safePath.split(".").pop()?.toLowerCase(),
		contentType = ext === "html"
			? "text/html; charset=utf-8"
			: ext === "js"
				? "text/javascript; charset=utf-8"
				: ext === "css"
					? "text/css; charset=utf-8"
					: "application/octet-stream";

	return new Response(file, {
		headers: {
			"content-type": contentType,
		},
	});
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

		if (path === '/api/config' && method === 'GET') {
			return json({
				ok: true,
				service: serviceName,
				podName,
				nodeName,
				receiverUrl,
				snifferUrl,
				sendRepeats,
				sendIntervalMs,
				time: nowIso(),
			});
		}

		if (path === '/api/send' && method === 'POST') {
			let body;

			try {
				body = await req.json();
			} catch {
				return badRequest('expected json body');
			}

			const message = safeString(body?.message, 500);
			if (!message) return badRequest('missing "message"');

			const result = await forwardToReceiver(message);
			return json({ ok: true, message, receiver: result, time: nowIso() }, 200);
		}

		if (path === '/api/messages' && method === 'GET') {
			const inbox = await fetchInbox();
			return json({ ok: true, receiver: inbox, time: nowIso() }, 200);
		}

		if (path === '/api/send-and-sniff' && method === 'POST') {
			let body;

			try {
				body = await req.json();
			} catch {
				return badRequest('expected json body');
			}

			const message = safeString(body?.message, 500);
			if (!message) return badRequest('missing "message"');

			const mode = body?.mode === 'wg' ? 'wg' : 'underlay';

			const capturePromise = capture(mode, message);

			await sleep(250);

			const sends = [];

			for (let i = 0; i < sendRepeats; i += 1) {
				const sendResult = await forwardToReceiver(message);
				sends.push({
					attempt: i + 1,
					...sendResult,
				});

				await sleep(sendIntervalMs);
			}

			const [captureResult, inbox] = await Promise.all([capturePromise, fetchInbox()]);

			return json({
				ok: true,
				message,
				mode,
				sender: {
					service: serviceName,
					podName,
					nodeName,
				},
				receiverUrl,
				snifferUrl,
				sends,
				inbox,
				capture: captureResult,
				time: nowIso(),
			});
		}

		if (path.startsWith('/api/')) {
			return text('not found', 404);
		}

		return serveStatic(path);
	},
});

console.log(`[sender-ui] listening on :${port}`);
