import { Hono } from 'hono';
import type { Context } from 'hono';

const REPO = 'ninjaninja140/zap';

type Os = 'windows' | 'linux' | 'macos';
type Arch = 'x86_64' | 'aarch64';
type Libc = 'gnu' | 'musl';
type Installer = { path: string; type: string };

const INSTALLERS: Record<string, Installer> = {
	'install.sh': { path: 'installers/linux-darwin.sh', type: 'text/x-shellscript; charset=utf-8' },
	'install.ps1': { path: 'installers/windows-powershell.ps1', type: 'text/plain; charset=utf-8' },
	'install-zap.ps1': { path: 'installers/windows-powershell.ps1', type: 'text/plain; charset=utf-8' },
	'install.cmd': { path: 'installers/windows-cmd.bat', type: 'text/plain; charset=utf-8' },
	'install-zap.cmd': { path: 'installers/windows-cmd.bat', type: 'text/plain; charset=utf-8' },
};

const OS: Record<Os, { defaultArch: Arch }> = {
	windows: { defaultArch: 'x86_64' },
	linux: { defaultArch: 'x86_64' },
	macos: { defaultArch: 'aarch64' },
};

const ALIASES: Record<string, Os> = { win: 'windows', win32: 'windows', darwin: 'macos', osx: 'macos' };

const USAGE = `zap installer + downloads

install
  curl -fsSL https://zap.nn140.uk/install.sh | sh
  irm https://zap.nn140.uk/install.ps1 | iex

download
  /v/<os>/<version>[/<arch>]

  os       windows | linux | macos (darwin, osx)
  version  latest | 0.1.0 (a leading v is fine)
  arch     x64 | arm64 | x64-musl | arm64-musl
           defaults: windows x64, linux x64 (gnu), macos arm64

  /v/windows/latest            zap-x86_64-pc-windows-msvc.zip
  /v/linux/0.1.0/arm64-musl    zap-aarch64-unknown-linux-musl.tar.gz
  /v/macos/latest              zap-aarch64-apple-darwin.tar.gz
`;

const app = new Hono();

app.use('*', async (c, next) => {
	if (c.req.method !== 'GET' && c.req.method !== 'HEAD') return c.text('method not allowed\n', 405);
	await next();
});

app.get('/', (c) => c.text(USAGE));

app.get('/v/:os/:version', (c) => versionRedirect(c));
app.get('/v/:os/:version/:arch', (c) => versionRedirect(c, c.req.param('arch')));

for (const [name, installer] of Object.entries(INSTALLERS)) {
	app.get(`/${name}`, (c) => proxyInstaller(c, installer));
}

app.notFound((c) => c.text('not found\n', 404));

function versionRedirect(c: Context, arch?: string) {
	const target = resolve(c.req.param('os') ?? '', c.req.param('version') ?? '', arch);
	if (!('location' in target)) {
		return target.status === 400 ? c.text('bad version or arch, see /\n', 400) : c.text('not found\n', 404);
	}
	c.header('cache-control', `public, max-age=${target.maxAge}`);
	return c.redirect(target.location, 302);
}

/// pure: /v/<os>/<version>[/<arch>] -> github asset url, or an error status
function resolve(
	osRaw: string,
	versionRaw: string,
	archRaw?: string
): { location: string; maxAge: number } | { status: number } {
	const os = parseOs(osRaw);
	if (!os) return { status: 404 };
	const version = versionRaw === 'latest' ? 'latest' : parseVersion(versionRaw);
	if (!version) return { status: 400 };
	const arch = parseArch(archRaw, OS[os].defaultArch);
	if (!arch) return { status: 400 };
	if (os !== 'linux' && arch.libc === 'musl') return { status: 400 };
	return { location: assetUrl(os, version, arch.arch, arch.libc), maxAge: version === 'latest' ? 300 : 86400 };
}

function parseOs(raw: string): Os | null {
	const os = raw.toLowerCase();
	if (os in OS) return os as Os;
	return ALIASES[os] ?? null;
}

function parseVersion(raw: string): string | null {
	const version = raw.replace(/^v/, '');
	return /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version) ? version : null;
}

function parseArch(raw: string | undefined, defaultArch: Arch): { arch: Arch; libc: Libc } | null {
	if (!raw) return { arch: defaultArch, libc: 'gnu' };
	const m = /^(x64|x86_64|amd64|arm64|aarch64)(?:-(gnu|musl))?$/.exec(raw.toLowerCase());
	if (!m) return null;
	return { arch: m[1][0] === 'a' ? 'aarch64' : 'x86_64', libc: (m[2] as Libc) ?? 'gnu' };
}

function assetUrl(os: Os, version: string, arch: Arch, libc: Libc): string {
	const triple =
		os === 'windows'
			? `${arch}-pc-windows-msvc`
			: os === 'macos'
				? `${arch}-apple-darwin`
				: `${arch}-unknown-linux-${libc}`;
	const name = `zap-${triple}.${os === 'windows' ? 'zip' : 'tar.gz'}`;
	return version === 'latest'
		? `https://github.com/${REPO}/releases/latest/download/${name}`
		: `https://github.com/${REPO}/releases/download/v${version}/${name}`;
}

async function proxyInstaller(c: Context, { path, type }: Installer) {
	const url = `https://raw.githubusercontent.com/${REPO}/main/${path}`;
	const res = await fetch(url, { cf: { cacheTtl: 300, cacheEverything: true } });
	if (!res.ok) return c.text(`upstream ${res.status} for ${url}\n`, 502);
	return new Response(res.body, {
		headers: { 'content-type': type, 'cache-control': 'public, max-age=300' },
	});
}

export default app;
