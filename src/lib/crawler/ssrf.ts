// SSRF protection: never let users point the crawler at private/internal
// addresses (localhost, 10.x, 192.168.x, cloud metadata 169.254.169.254...).
// Uses Node's DNS, so this file only runs on the server.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const cache = new Map<string, boolean>();

function isPrivateIPv4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local + cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    a >= 224 // multicast + reserved
  );
}

function isPrivateIPv6(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v === "::" || v === "::1") return true;
  if (v.startsWith("fc") || v.startsWith("fd")) return true; // unique local
  if (v.startsWith("fe80")) return true; // link-local
  if (v.startsWith("::ffff:")) return isPrivateIPv4(v.slice(7)); // IPv4-mapped
  return false;
}

export function isPrivateIp(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) return isPrivateIPv4(ip);
  if (kind === 6) return isPrivateIPv6(ip);
  return true; // not an IP at all: treat as unsafe
}

/** True if every address the hostname resolves to is public. */
export async function isPublicHost(hostname: string): Promise<boolean> {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const cached = cache.get(host);
  if (cached !== undefined) return cached;

  let ok: boolean;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    ok = false;
  } else if (isIP(host)) {
    ok = !isPrivateIp(host);
  } else {
    try {
      const records = await lookup(host, { all: true });
      ok = records.length > 0 && records.every((r) => !isPrivateIp(r.address));
    } catch {
      ok = false; // doesn't resolve
    }
  }

  cache.set(host, ok);
  return ok;
}
