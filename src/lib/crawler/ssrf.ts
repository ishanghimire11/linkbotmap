// SSRF protection: never let users point the crawler at private/internal
// addresses (localhost, 10.x, 192.168.x, cloud metadata 169.254.169.254...).
//
// Two layers:
//  1. isPublicHost(): a quick check before each request, for a clear error.
//  2. safeLookup(): used by the HTTP client when it actually connects, so a
//     hostname that resolves to a public IP first and a private one later
//     (DNS rebinding) is still blocked.
// Uses Node's DNS, so this file only runs on the server.

import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();
// IPv4
blocked.addSubnet("0.0.0.0", 8, "ipv4"); // "this network"
blocked.addSubnet("10.0.0.0", 8, "ipv4"); // private
blocked.addSubnet("100.64.0.0", 10, "ipv4"); // carrier-grade NAT
blocked.addSubnet("127.0.0.0", 8, "ipv4"); // loopback
blocked.addSubnet("169.254.0.0", 16, "ipv4"); // link-local + cloud metadata
blocked.addSubnet("172.16.0.0", 12, "ipv4"); // private
blocked.addSubnet("192.0.0.0", 24, "ipv4"); // IETF protocol assignments
blocked.addSubnet("192.0.2.0", 24, "ipv4"); // documentation
blocked.addSubnet("192.88.99.0", 24, "ipv4"); // 6to4 relay
blocked.addSubnet("192.168.0.0", 16, "ipv4"); // private
blocked.addSubnet("198.18.0.0", 15, "ipv4"); // benchmarking
blocked.addSubnet("198.51.100.0", 24, "ipv4"); // documentation
blocked.addSubnet("203.0.113.0", 24, "ipv4"); // documentation
blocked.addSubnet("224.0.0.0", 3, "ipv4"); // multicast + reserved + broadcast
// IPv6
blocked.addAddress("::", "ipv6"); // unspecified
blocked.addAddress("::1", "ipv6"); // loopback
blocked.addSubnet("64:ff9b::", 96, "ipv6"); // NAT64 (can embed private IPv4)
blocked.addSubnet("64:ff9b:1::", 48, "ipv6"); // local NAT64
blocked.addSubnet("100::", 64, "ipv6"); // discard
blocked.addSubnet("2001:db8::", 32, "ipv6"); // documentation
blocked.addSubnet("2002::", 16, "ipv6"); // 6to4 (can embed private IPv4)
blocked.addSubnet("fc00::", 7, "ipv6"); // unique local
blocked.addSubnet("fe80::", 10, "ipv6"); // link-local
blocked.addSubnet("ff00::", 8, "ipv6"); // multicast

/** IPv4-mapped / -compatible IPv6 (::ffff:7f00:1, ::ffff:127.0.0.1) → the IPv4 inside, else null. */
function embeddedIPv4(ip: string): string | null {
  const v = ip.toLowerCase();
  const dotted = v.match(/^::(?:ffff:(?:0:)?)?(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) return dotted[1];
  const hex = v.match(/^::(?:ffff:(?:0:)?)?([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hex) {
    const hi = parseInt(hex[1], 16);
    const lo = parseInt(hex[2], 16);
    return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  }
  return null;
}

export function isPrivateIp(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) return blocked.check(ip, "ipv4");
  if (kind === 6) {
    const v4 = embeddedIPv4(ip);
    if (v4) return blocked.check(v4, "ipv4");
    return blocked.check(ip, "ipv6");
  }
  return true; // not an IP at all: treat as unsafe
}

/** Only standard web ports: stops the crawler being used as a port scanner. */
export function isAllowedPort(url: URL): boolean {
  return url.port === "" || url.port === "80" || url.port === "443";
}

// Small, short-lived cache so one crawl doesn't resolve the same host 200 times.
const CACHE_TTL_MS = 60_000;
const CACHE_MAX = 500;
const cache = new Map<string, { ok: boolean; at: number }>();

/** True if every address the hostname resolves to is public. */
export async function isPublicHost(hostname: string): Promise<boolean> {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const hit = cache.get(host);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.ok;

  let ok: boolean;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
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

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(host, { ok, at: Date.now() });
  return ok;
}

type LookupCallback = (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/** Drop-in for dns.lookup that refuses to connect to private addresses. */
export function safeLookup(hostname: string, options: { all?: boolean; family?: number | string }, callback: LookupCallback) {
  dnsLookup(hostname, { ...options, all: true } as { all: true }, (err, addresses) => {
    if (err) return callback(err, "");
    if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) {
      const e: NodeJS.ErrnoException = new Error(`Blocked private address for ${hostname}`);
      e.code = "EBLOCKEDADDRESS";
      return callback(e, "");
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
}
