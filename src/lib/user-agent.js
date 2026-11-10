/**
 * User-Agent & Device Parser for Relay Sessions
 * Detects device type (desktop, mobile, tablet), operating system, and browser name.
 */

export function parseUserAgent(ua = "") {
  if (!ua || typeof ua !== "string") {
    return {
      browser: "Unknown Browser",
      os: "Unknown OS",
      deviceType: "desktop",
    };
  }

  const str = ua.toLowerCase();

  // 1. Device Type & OS Detection
  let os = "Unknown OS";
  let deviceType = "desktop";

  if (/windows phone/i.test(str)) {
    os = "Windows Phone";
    deviceType = "mobile";
  } else if (/windows nt 10\.0/i.test(str)) {
    os = "Windows 10/11";
  } else if (/windows nt 6\.3/i.test(str)) {
    os = "Windows 8.1";
  } else if (/windows nt 6\.2/i.test(str)) {
    os = "Windows 8";
  } else if (/windows nt 6\.1/i.test(str)) {
    os = "Windows 7";
  } else if (/windows/i.test(str)) {
    os = "Windows";
  } else if (/ipad/i.test(str) || (str.includes("macintosh") && "ontouchend" in globalThis)) {
    os = "iPadOS";
    deviceType = "tablet";
  } else if (/iphone/i.test(str)) {
    os = "iOS";
    deviceType = "mobile";
  } else if (/android/i.test(str)) {
    os = "Android";
    deviceType = /mobile/i.test(str) ? "mobile" : "tablet";
  } else if (/macintosh|mac os x/i.test(str)) {
    os = "macOS";
  } else if (/cros/i.test(str)) {
    os = "Chrome OS";
  } else if (/linux/i.test(str)) {
    os = "Linux";
  }

  // 2. Browser Detection
  let browser = "Web Browser";

  if (/edg([ea]|ios)?\//i.test(str)) {
    browser = "Microsoft Edge";
  } else if (/opr\/|opera/i.test(str)) {
    browser = "Opera";
  } else if (/brave/i.test(str)) {
    browser = "Brave";
  } else if (/chrome|crios/i.test(str) && !/edg/i.test(str) && !/opr/i.test(str)) {
    browser = "Chrome";
  } else if (/firefox|fxios/i.test(str)) {
    browser = "Firefox";
  } else if (/safari/i.test(str) && !/chrome|crios|android/i.test(str)) {
    browser = "Safari";
  } else if (/msie|trident/i.test(str)) {
    browser = "Internet Explorer";
  }

  return { browser, os, deviceType };
}

