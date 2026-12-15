import { describe, expect, it } from "vitest";

import { isAllowedPort, isPrivateIp } from "../ssrf";
import { BOT_NAME, botUserAgent } from "../types";

describe("ssrf", () => {
  it("blocks private, loopback, link-local and reserved IPv4", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "198.18.0.1"]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
  });

  it("allows public IPv4", () => {
    for (const ip of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "93.184.216.34"]) {
      expect(isPrivateIp(ip), ip).toBe(false);
    }
  });

  it("blocks private IPv6, including IPv4 hidden inside IPv6", () => {
    for (const ip of ["::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe", "64:ff9b::7f00:1", "2002:7f00:1::"]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
    expect(isPrivateIp("2606:4700:4700::1111")).toBe(false);
    expect(isPrivateIp("::ffff:8.8.8.8")).toBe(false);
  });

  it("treats non-IPs as unsafe", () => {
    expect(isPrivateIp("example.com")).toBe(true);
  });

  it("only allows web ports", () => {
    expect(isAllowedPort(new URL("https://a.com/"))).toBe(true);
    expect(isAllowedPort(new URL("http://a.com:80/"))).toBe(true);
    expect(isAllowedPort(new URL("https://a.com:8443/"))).toBe(false);
    expect(isAllowedPort(new URL("http://a.com:22/"))).toBe(false);
  });

  it("user-agent carries the robots.txt token", () => {
    expect(botUserAgent("https://x.com/bot")).toContain(`${BOT_NAME}/`);
  });
});
