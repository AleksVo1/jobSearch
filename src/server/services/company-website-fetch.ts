import { lookup } from "node:dns/promises";
import { request as requestHttp } from "node:http";
import { request as requestHttps } from "node:https";
import { BlockList, isIP } from "node:net";

const nonPublic = new BlockList();
for (const [network, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) nonPublic.addSubnet(network, bits);
for (const [network, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) {
  nonPublic.addSubnet(network, bits, "ipv6");
}

const globalIpv6 = new BlockList();
globalIpv6.addSubnet("2000::", 3, "ipv6");

export async function fetchPublicCompanyHtml(value: string, timeoutMs: number) {
  const signal = AbortSignal.timeout(timeoutMs);
  let url = new URL(value);
  for (let redirects = 0; redirects <= 4; redirects++) {
    const hostname = url.hostname;
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port
      || isIP(hostname.replace(/^\[|\]$/g, "")) || !hostname.includes(".") || signal.aborted) return null;

    const addresses = await lookup(hostname, { all: true });
    const address = addresses.find(({ address, family }) => family === 4 && !nonPublic.check(address))
      ?? addresses.find(({ address, family }) => family === 6 && globalIpv6.check(address, "ipv6") && !nonPublic.check(address, "ipv6"));
    if (!address || signal.aborted) return null;

    const request = url.protocol === "https:" ? requestHttps : requestHttp;
    const response = await new Promise<import("node:http").IncomingMessage>((resolve, reject) => {
      request(url, {
        agent: false,
        family: address.family,
        signal,
        // Pin the socket to the address checked above while retaining hostname validation for TLS.
        lookup: (_host, _options, callback) => callback(null, address.address, address.family),
        headers: { "user-agent": "Company-Research/1.0 (+contact via website)", accept: "text/html" },
      }, resolve).once("error", reject).end();
    });

    if (response.statusCode && [301, 302, 303, 307, 308].includes(response.statusCode) && response.headers.location) {
      response.destroy();
      url = new URL(response.headers.location, url);
      continue;
    }
    if (response.statusCode !== 200 || !response.headers["content-type"]?.includes("text/html")) {
      response.destroy();
      return null;
    }

    let size = 0;
    const chunks: Buffer[] = [];
    for await (const chunk of response) {
      size += chunk.length;
      if (size > 1_500_000) return null;
      chunks.push(chunk);
    }
    return { html: Buffer.concat(chunks).toString("utf8"), finalUrl: url.href };
  }
  return null;
}
