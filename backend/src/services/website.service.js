const axios = require("axios");
const cheerio = require("cheerio");
const dns = require("dns");
const ipaddr = require("ipaddr.js");

// Check whether an IP address is publicly routable
async function validateHostname(hostname) {
  if (hostname === "localhost") {
    throw new Error("Localhost URLs are not allowed");
  }

  // Reject IP literals for this prototype
  if (ipaddr.isValid(hostname)) {
    throw new Error("IP addresses are not allowed");
  }

  const addresses = await dns.promises.lookup(hostname, {
    all: true,
  });

  if (!addresses.length) {
    throw new Error("Website address could not be resolved");
  }

  // Reject the hostname if any resolved address is unsafe
  for (const item of addresses) {
    const address = ipaddr.parse(item.address);

    if (address.range() !== "unicast") {
      throw new Error("Private or unsafe website address blocked");
    }
  }

  return addresses;
}

// Fetch HTML with redirect and network safety checks
async function fetchWebsite(inputUrl) {
  let currentUrl = inputUrl;

  for (let i = 0; i <= 3; i++) {
    const parsed = new URL(currentUrl);

    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Only HTTP and HTTPS URLs are allowed");
    }

    if (parsed.username || parsed.password) {
      throw new Error("URLs containing credentials are not allowed");
    }

    const addresses = await validateHostname(parsed.hostname);
    const safeAddress = addresses[0].address;

    // Pin the request to the IP address we validated
    const response = await axios.get(currentUrl, {
      timeout: 10000,
      maxContentLength: 1024 * 1024,
      maxBodyLength: 1024 * 1024,
      maxRedirects: 0,
      responseType: "text",
      proxy: false,
      validateStatus: () => true,
      headers: {
        "User-Agent": "WebsiteAuditPrototype/1.0",
        Accept: "text/html",
      },
      lookup: (hostname, options, callback) => {
        if (hostname !== parsed.hostname) {
          return callback(new Error("Unexpected hostname"));
        }

        if (options?.all) {
          return callback(null, [
            {
              address: safeAddress,
              family: ipaddr.parse(safeAddress).kind() === "ipv6" ? 6 : 4,
            },
          ]);
        }

        callback(
          null,
          safeAddress,
          ipaddr.parse(safeAddress).kind() === "ipv6" ? 6 : 4,
        );
      },
    });

    // Handle redirects manually
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.location;

      if (!location) {
        throw new Error("Redirect location missing");
      }

      if (i === 3) {
        throw new Error("Too many redirects");
      }

      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }

    if (response.status >= 300) {
      throw new Error(`Website returned HTTP ${response.status}`);
    }

    const contentType = response.headers["content-type"] || "";

    if (!contentType.toLowerCase().includes("text/html")) {
      throw new Error("The URL did not return an HTML page");
    }

    return {
      html: response.data,
      status: response.status,
      finalUrl: currentUrl,
    };
  }

  throw new Error("Unable to fetch website");
}

// Extract SEO metadata
async function auditWebsite(url) {
  const result = await fetchWebsite(url);

  const $ = cheerio.load(result.html);

  const getMeta = (selector) => {
    return $(selector).first().attr("content")?.trim() || null;
  };

  const metadata = {
    finalUrl: result.finalUrl,
    statusCode: result.status,

    title: $("title").first().text().trim() || null,

    metaDescription: getMeta('meta[name="description"]'),

    canonicalUrl: $('link[rel="canonical"]').first().attr("href") || null,

    firstH1: $("h1").first().text().trim() || null,

    ogTitle: getMeta('meta[property="og:title"]'),

    ogDescription: getMeta('meta[property="og:description"]'),
  };

  return metadata;
}

module.exports = { auditWebsite };
