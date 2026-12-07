import { expect, test, vi } from "vitest";
import app from "../src/index";

const call = (path: string, init?: RequestInit) => app.request(`https://zap.nn140.uk${path}`, init);

test("windows latest defaults to the x64 zip", async () => {
	const res = await call("/v/windows/latest");
	expect(res.status).toBe(302);
	expect(res.headers.get("location")).toBe(
		"https://github.com/ninjaninja140/zap/releases/latest/download/zap-x86_64-pc-windows-msvc.zip",
	);
	expect(res.headers.get("cache-control")).toContain("max-age=300");
});

test("pinned versions accept a leading v", async () => {
	const res = await call("/v/windows/v0.1.0/arm64");
	expect(res.headers.get("location")).toBe(
		"https://github.com/ninjaninja140/zap/releases/download/v0.1.0/zap-aarch64-pc-windows-msvc.zip",
	);
});

test("os and arch are case-insensitive", async () => {
	const res = await call("/v/Windows/latest/X64");
	expect(res.headers.get("location")).toBe(
		"https://github.com/ninjaninja140/zap/releases/latest/download/zap-x86_64-pc-windows-msvc.zip",
	);
});

test("macos defaults to arm64", async () => {
	const res = await call("/v/darwin/latest");
	expect(res.headers.get("location")).toBe(
		"https://github.com/ninjaninja140/zap/releases/latest/download/zap-aarch64-apple-darwin.tar.gz",
	);
});

test("linux musl archs map to the musl triples", async () => {
	const res = await call("/v/linux/0.1.0/arm64-musl");
	expect(res.headers.get("location")).toBe(
		"https://github.com/ninjaninja140/zap/releases/download/v0.1.0/zap-aarch64-unknown-linux-musl.tar.gz",
	);
});

test("unknown os, bad versions and impossible archs are rejected", async () => {
	expect((await call("/v/beos/latest")).status).toBe(404);
	expect((await call("/v/windows/nope")).status).toBe(400);
	expect((await call("/v/windows/latest/arm64-musl")).status).toBe(400);
	expect((await call("/v/linux/0.1.0/x64-musl/extra")).status).toBe(404);
});

test("install.sh is proxied from the repo", async () => {
	const upstream = vi.fn(async () => new Response("#!/usr/bin/env sh\necho hi\n"));
	vi.stubGlobal("fetch", upstream);
	try {
		const res = await call("/install.sh");
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toContain("shellscript");
		expect(await res.text()).toContain("echo hi");
		expect(upstream).toHaveBeenCalledWith(
			"https://raw.githubusercontent.com/ninjaninja140/zap/main/installers/linux-darwin.sh",
			expect.anything(),
		);
	} finally {
		vi.unstubAllGlobals();
	}
});

test("root lists the one-liners and the download pattern", async () => {
	const res = await call("/");
	expect(res.status).toBe(200);
	const body = await res.text();
	expect(body).toContain("install.sh");
	expect(body).toContain("/v/<os>/<version>");
});

test("HEAD gets the same redirect as GET", async () => {
	expect((await call("/v/windows/latest", { method: "HEAD" })).status).toBe(302);
});

test("non-GET is rejected", async () => {
	expect((await call("/v/windows/latest", { method: "POST" })).status).toBe(405);
});
