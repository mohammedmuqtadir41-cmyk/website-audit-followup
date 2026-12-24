const axios = require("axios");
const cheerio = require("cheerio");
const dns = require("node:dns");
const http = require("node:http");
const https = require("node:https");
const ipaddr = require("ipaddr.js");

const MAX_REDIRECTS = 4;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const TIMEOUT_MS = 10000;

function isPublicAddress(address) {
  try {
    // ipaddr.js reports only globally routable addresses as "unicast".
    return ipaddr.parse(address).range() === "unicast";
  } catch {
    return false;
  }
}

async function validateHostname(hostname) {
  const normalized = hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (!normalized || normalized === "localhost" || normalized.endsWith(".localhost") || normalized.endsWith(".local")) {
    throw new Error("Local or internal website addresses are not allowed");
  }
  if (ipaddr.isValid(normalized)) {
    throw new Error("IP-address URLs are not allowed. Enter a public website hostname instead.");
  }

  let addresses;
  try {
    addresses = await dns.promises.lookup(normalized, { all: true, verbatim: true });
  } catch {
    throw new Error("Website hostname could not be resolved");
  }
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new Error("Private or unsafe website destination blocked");
  }
  return addresses;
}

function createPinnedAgent(protocol, hostname, address) {
  const family = ipaddr.parse(address).kind() === "ipv6" ? 6 : 4;
  const lookup = (requestedHostname, options, callback) => {
    if (requestedHostname.replace(/\.$/, "").toLowerCase() !== hostname.replace(/\.$/, "").toLowerCase()) {
      return callback(new Error("Unexpected hostname during connection"));
    }
    if (options && options.all) return callback(null, [{ address, family }]);
    return callback(null, address, family);
  };
  const Agent = protocol === "https:" ? https.Agent : http.Agent;
  return new Agent({ keepAlive: false, lookup });
}

async function fetchWebsite(inputUrl) {
  // One deadline covers DNS, every redirect and the body.
  const deadline = AbortSignal.timeout(TIMEOUT_MS);
  const expired = new Promise((_, reject) => deadline.addEventListener("abort", () => reject(new Error("Website request timed out"))));
  expired.catch(() => {});
  let currentUrl;
  try {
    currentUrl = new URL(inputUrl).toString();
  } catch {
    throw new Error("Enter a valid HTTP or HTTPS website URL");
  }

  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    let parsed;
    try { parsed = new URL(currentUrl); } catch { throw new Error("Website returned an invalid redirect URL"); }
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Only HTTP and HTTPS URLs are allowed");
    if (parsed.username || parsed.password) throw new Error("URLs containing credentials are not allowed");
    if (!parsed.hostname) throw new Error("Website URL must include a hostname");

    const addresses = await Promise.race([validateHostname(parsed.hostname), expired]);
    // Pin to a checked public IP. Every redirect loops through DNS/IP validation again.
    const address = addresses[0].address;
    const agent = createPinnedAgent(parsed.protocol, parsed.hostname.replace(/^\[|\]$/g, ""), address);
    let response;
    try {
      response = await axios.get(currentUrl, {
        timeout: TIMEOUT_MS,
        signal: deadline,
        maxContentLength: MAX_RESPONSE_BYTES,
        maxBodyLength: MAX_RESPONSE_BYTES,
        maxRedirects: 0,
        responseType: "text",
        proxy: false,
        httpAgent: parsed.protocol === "http:" ? agent : undefined,
        httpsAgent: parsed.protocol === "https:" ? agent : undefined,
        validateStatus: () => true,
        headers: { "User-Agent": "WebsiteAuditPrototype/1.0", Accept: "text/html,application/xhtml+xml;q=0.9" },
      });
    } catch (error) {
      if (deadline.aborted || error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") throw new Error("Website request timed out");
      if (error.message?.includes("maxContentLength")) throw new Error("Website HTML exceeded the 1 MB response limit");
      throw new Error("Could not connect to the website");
    } finally {
      agent.destroy();
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.location;
      if (!location) throw new Error("Website redirect did not include a destination");
      if (redirects === MAX_REDIRECTS) throw new Error("Website exceeded the redirect limit");
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }

    const contentType = String(response.headers["content-type"] || "").toLowerCase();
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
      throw new Error(response.status >= 400
        ? `Website returned HTTP ${response.status} without an HTML page`
        : "The URL did not return an HTML page");
    }
    const html = typeof response.data === "string" ? response.data : String(response.data ?? "");
    if (Buffer.byteLength(html, "utf8") > MAX_RESPONSE_BYTES) throw new Error("Website HTML exceeded the 1 MB response limit");
    return { html, status: response.status, finalUrl: currentUrl };
  }
  throw new Error("Unable to fetch website");
}

async function auditWebsite(url) {
  const result = await fetchWebsite(url);
  const $ = cheerio.load(result.html);
  const getMeta = (selector) => $(selector).first().attr("content")?.trim() || null;
  return {
    finalUrl: result.finalUrl,
    statusCode: result.status,
    title: $("title").first().text().trim() || null,
    metaDescription: getMeta('meta[name="description"]'),
    canonicalUrl: $('link[rel~="canonical"]').first().attr("href")?.trim() || null,
    firstH1: $("h1").first().text().trim() || null,
    ogTitle: getMeta('meta[property="og:title"]'),
    ogDescription: getMeta('meta[property="og:description"]'),
  };
}

module.exports = { auditWebsite, fetchWebsite, validateHostname };
