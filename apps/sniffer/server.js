const port = parseInt(process.env.PORT ?? '8081', 10),
	serviceName = process.env.SERVICE_NAME ?? 'sniffer',
	underlayIface = process.env.UNDERLAY_IFACE ?? 'eth0',
	wgIface = process.env.WG_IFACE ?? 'cilium_wg0',
	receiverPort = parseInt(process.env.RECEIVER_PORT ?? '8080', 10),
	captureSeconds = parseInt(process.env.CAPTURE_SECONDS ?? '3', 10),
	maxPackets = parseInt(process.env.CAPTURE_MAX_PACKETS ?? '50', 10),
	nowIso = () => new Date().toISOString();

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

const runTcpdump = (iface, filterExpr) => {
	const args = [
		'timeout',
		String(captureSeconds),
		'tcpdump',
		'-i',
		iface,
		'-nn',
		'-vv',
		'-X',
		'-c',
		String(maxPackets),
		filterExpr,
	];

	const proc = Bun.spawnSync(args, {
		stdin: 'ignore',
		stdout: 'pipe',
		stderr: 'pipe',
		env: process.env,
	}),
		decoder = new TextDecoder(),
		stdout = decoder.decode(proc.stdout),
		stderr = decoder.decode(proc.stderr),
		output = `${stdout}${stderr}`.trim();

	return {
		exitCode: proc.exitCode,
		output: output.length === 0 ? '(no packets captured)' : output,
	};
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

		if (path === '/api/capture' && method === 'POST') {
			let body;

			try {
				body = await req.json();
			} catch {
				return badRequest('expected json body');
			}

			const mode = body?.mode === 'wg' ? 'wg' : 'underlay',
				lookFor = safeString(body?.lookFor, 200);

			const iface = mode === 'wg' ? wgIface : underlayIface,
				filterExpr = mode === 'wg' ? `tcp port ${receiverPort}` : 'udp port 51871';

			const result = runTcpdump(iface, filterExpr),
				plaintextFound = lookFor ? result.output.includes(lookFor) : false;

			return json({
				ok: true,
				service: serviceName,
				mode,
				iface,
				filter: filterExpr,
				time: nowIso(),
				plaintextFound,
				captureSeconds,
				maxPackets,
				exitCode: result.exitCode,
				output: result.output,
			});
		}

		return text(
			[
				'sniffer (tcpdump) api',
				'',
				'endpoints:',
				'  GET  /healthz',
				'  POST /api/capture {"mode":"underlay"|"wg", "lookFor":"optional"}',
				'',
			].join('\n'),
		);
	},
});

console.log(`[sniffer] listening on :${port} (hostNetwork expected)`);
