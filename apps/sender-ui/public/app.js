const elMessage = document.querySelector('#message'),
	elResult = document.querySelector('#result'),
	elInbox = document.querySelector('#inbox'),
	elConfig = document.querySelector('#config'),
	elSniffMeta = document.querySelector('#sniffMeta'),
	elSniffOutput = document.querySelector('#sniffOutput'),
	elPrettyJson = document.querySelector('#prettyJson'),
	elIncludeCaptureInJson = document.querySelector('#includeCaptureInJson'),
	btnSend = document.querySelector('#send'),
	btnSendSniffUnderlay = document.querySelector('#sendSniffUnderlay'),
	btnSendSniffWg = document.querySelector('#sendSniffWg'),
	btnRefresh = document.querySelector('#refresh');

const readStoredBool = (key, fallback) => {
	try {
		const value = localStorage.getItem(key);
		if (value === null) return fallback;
		return value === 'true';
	} catch {
		return fallback;
	}
};

const writeStoredBool = (key, value) => {
	try {
		localStorage.setItem(key, String(Boolean(value)));
	} catch {
		// ignore
	}
};

const prefs = {
	prettyJson: readStoredBool('senderUi.prettyJson', true),
	includeCaptureInJson: readStoredBool('senderUi.includeCaptureInJson', false),
};

if (elPrettyJson) elPrettyJson.checked = prefs.prettyJson;
if (elIncludeCaptureInJson) elIncludeCaptureInJson.checked = prefs.includeCaptureInJson;

let lastResult = '(none)',
	lastInbox = '(none)';

const setPre = (el, value) => {
	if (!el) return;

	if (value === null || typeof value === 'undefined') {
		el.textContent = '(none)';
		return;
	}

	if (typeof value === 'string') {
		el.textContent = value;
		return;
	}

	const spacing = prefs.prettyJson ? 2 : 0;
	el.textContent = JSON.stringify(value, null, spacing);
};

const withoutTcpdumpInJson = (data) => {
	if (!data || typeof data !== 'object') return data;

	const capture = data?.capture;
	if (!capture || typeof capture !== 'object') return data;

	const body = capture?.body;
	if (!body || typeof body !== 'object') return data;

	if (!('output' in body)) return data;

	return {
		...data,
		capture: {
			...capture,
			body: {
				...body,
				output: '(see "packet capture output")',
			},
		},
	};
};

const renderResult = () => {
	const value = prefs.includeCaptureInJson ? lastResult : withoutTcpdumpInJson(lastResult);
	setPre(elResult, value);
};

const renderInbox = () => setPre(elInbox, lastInbox);

const setResult = (value) => {
	lastResult = value;
	renderResult();
};

const setInbox = (value) => {
	lastInbox = value;
	renderInbox();
};

const api = async (path, { method = 'GET', body = null } = {}) => {
	const res = await fetch(path, {
		method,
		headers: body ? { 'content-type': 'application/json' } : undefined,
		body: body ? JSON.stringify(body) : undefined,
	}),
		contentType = res.headers.get('content-type') ?? '';

	if (!contentType.includes('application/json')) {
		const text = await res.text();
		throw new Error(`unexpected response (${res.status}): ${text}`);
	}

	const data = await res.json();

	if (!res.ok) {
		throw new Error(`api error (${res.status}): ${JSON.stringify(data)}`);
	}

	return data;
};

const refreshConfig = async () => {
	try {
		const cfg = await api('/api/config');
		elConfig.textContent = `sender: ${cfg.service} | receiver: ${cfg.receiverUrl} | sniffer: ${cfg.snifferUrl}`;
	} catch (err) {
		elConfig.textContent = `failed to load config: ${String(err)}`;
	}
};

const refreshInbox = async () => {
	const data = await api('/api/messages');
	setInbox(data);
};

const sendOnly = async () => {
	const message = (elMessage?.value ?? '').trim();
	if (!message) {
		throw new Error('message is empty');
	}

	const data = await api('/api/send', {
		method: 'POST',
		body: { message },
	});

	setResult(data);
	await refreshInbox();
	elSniffMeta.textContent = '(no capture)';
	elSniffOutput.textContent = '(no capture)';
};

const sendAndSniff = async (mode) => {
	const message = (elMessage?.value ?? '').trim();
	if (!message) {
		throw new Error('message is empty');
	}

	elSniffMeta.textContent = 'capturing...';
	elSniffOutput.textContent = '(waiting for tcpdump)';

	const data = await api('/api/send-and-sniff', {
		method: 'POST',
		body: { message, mode },
	});

	setResult(data);
	setInbox(data?.inbox);

	const captureBody = data?.capture?.body ?? null,
		captureOk = data?.capture?.ok,
		plaintextFound = captureBody?.plaintextFound,
		iface = captureBody?.iface,
		filter = captureBody?.filter,
		time = captureBody?.time;

	elSniffMeta.textContent = `mode=${mode} | iface=${iface} | filter="${filter}" | plaintextFound=${plaintextFound} | ok=${captureOk} | ${time}`;
	elSniffOutput.textContent = captureBody?.output ?? '(no output)';
};

const wireUp = () => {
	const onDisplayChange = () => {
		prefs.prettyJson = !!elPrettyJson?.checked;
		prefs.includeCaptureInJson = !!elIncludeCaptureInJson?.checked;

		writeStoredBool('senderUi.prettyJson', prefs.prettyJson);
		writeStoredBool('senderUi.includeCaptureInJson', prefs.includeCaptureInJson);

		renderResult();
		renderInbox();
	};

	elPrettyJson?.addEventListener('change', onDisplayChange);
	elIncludeCaptureInJson?.addEventListener('change', onDisplayChange);

	btnSend?.addEventListener('click', async () => {
		try {
			await sendOnly();
		} catch (err) {
			setResult({ error: String(err) });
		}
	});

	btnSendSniffUnderlay?.addEventListener('click', async () => {
		try {
			await sendAndSniff('underlay');
		} catch (err) {
			setResult({ error: String(err) });
		}
	});

	btnSendSniffWg?.addEventListener('click', async () => {
		try {
			await sendAndSniff('wg');
		} catch (err) {
			setResult({ error: String(err) });
		}
	});

	btnRefresh?.addEventListener('click', async () => {
		try {
			await refreshInbox();
		} catch (err) {
			setInbox({ error: String(err) });
		}
	});
};

wireUp();
await refreshConfig();
await refreshInbox();
