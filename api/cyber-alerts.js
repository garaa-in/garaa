/**
 * Vercel Serverless Cyber Alert Bridge (/api/v1/cyber-alerts/*)
 * Captures real client IP & edge geo headers, forwards to Render backend when awake,
 * or handles telemetry/SMS dispatch cleanly on Vercel without cold-start failure.
 */

const RENDER_BASE = (process.env.RENDER_API_URL || "https://garaa-identity-staging.onrender.com").replace(/\/$/, "");
const LOCAL_RECENT_ALERTS = [];

function getEdgeTelemetry(req, reportedIp) {
  const hdr = (k) => {
    const v = req.headers[k];
    return Array.isArray(v) ? String(v[0] || "") : String(v || "");
  };
  const candidates = [
    hdr("x-vercel-forwarded-for"),
    hdr("cf-connecting-ip"),
    hdr("x-real-ip"),
    hdr("x-forwarded-for"),
    reportedIp || ""
  ];
  let capturedIp = "Unavailable";
  for (const raw of candidates) {
    if (!raw) continue;
    const first = raw.split(",")[0].trim().replace(/^::ffff:/i, "");
    if (first && first !== "::1" && first !== "127.0.0.1") {
      capturedIp = first;
      break;
    }
  }
  const city = hdr("x-vercel-ip-city") ? decodeURIComponent(hdr("x-vercel-ip-city")) : "";
  const region = hdr("x-vercel-ip-country-region");
  const country = hdr("x-vercel-ip-country");
  const geoHint = [city, region, country].filter(Boolean).join(", ") || "Vercel Edge IP Lookup";
  const userAgent = (hdr("user-agent") || "Unknown Browser").slice(0, 180);
  return { capturedIp, geoHint, userAgent };
}

function normalizePhone(raw) {
  const digits = String(raw || "8591250390").replace(/\D/g, "");
  if (digits.length === 10) return { e164: `+91${digits}`, local10: digits };
  if (digits.length === 12 && digits.startsWith("91")) return { e164: `+${digits}`, local10: digits.slice(2) };
  return { e164: "+918591250390", local10: "8591250390" };
}

async function tryRenderProxy(route, method, body, telemetry, rawHeaders = {}) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 5000);
  try {
    const headers = {
      "Content-Type": "application/json",
      "X-Vercel-Forwarded-For": telemetry.capturedIp,
      "X-Forwarded-For": telemetry.capturedIp,
      "X-Real-IP": telemetry.capturedIp,
      "X-Vercel-IP-City": String(rawHeaders["x-vercel-ip-city"] || ""),
      "X-Vercel-IP-Country-Region": String(rawHeaders["x-vercel-ip-country-region"] || ""),
      "X-Vercel-IP-Country": String(rawHeaders["x-vercel-ip-country"] || ""),
      "User-Agent": telemetry.userAgent
    };
    const resp = await fetch(`${RENDER_BASE}/api/v1/cyber-alerts/${route}`, {
      method,
      headers,
      body: method === "GET" ? undefined : JSON.stringify({ ...(body || {}), reportedClientIp: telemetry.capturedIp }),
      signal: ac.signal
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    if (json && json.success && json.data) {
      return json;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function sendLocalSms(phone, message, payloadObj) {
  const sinchPlan = (process.env.SINCH_SERVICE_PLAN_ID || process.env.SINCH_PROJECT_ID || "").trim();
  const sinchToken = (process.env.SINCH_API_TOKEN || "").trim();
  const sinchFrom = (process.env.SINCH_FROM_NUMBER || "").trim();
  const sinchRegion = (process.env.SINCH_REGION || "us").trim();
  if (sinchPlan && sinchToken && sinchFrom) {
    try {
      const r = await fetch(`https://${sinchRegion}.sms.api.sinch.com/xms/v1/${encodeURIComponent(sinchPlan)}/batches`, {
        method: "POST",
        headers: { Authorization: `Bearer ${sinchToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: sinchFrom, to: [phone.e164], body: message })
      });
      if (r.ok) {
        return { smsSent: true, deliveryChannel: "sinch-sms", providerStatus: `DISPATCHED_HTTP_${r.status}`, statusNote: `Live SMS sent to ${phone.e164} via Sinch XMS.` };
      }
    } catch {}
  }

  const fast2sms = (process.env.FAST2SMS_API_KEY || "").trim();
  if (fast2sms) {
    try {
      const r = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: { authorization: fast2sms, "Content-Type": "application/json" },
        body: JSON.stringify({ route: "q", message, language: "english", flash: 0, numbers: phone.local10 })
      });
      if (r.ok) {
        return { smsSent: true, deliveryChannel: "fast2sms", providerStatus: `DISPATCHED_HTTP_${r.status}`, statusNote: `Live SMS sent to ${phone.e164} via Fast2SMS.` };
      }
    } catch {}
  }

  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || "").trim();
  const twilioAuth = (process.env.TWILIO_AUTH_TOKEN || "").trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || "").trim();
  if (twilioSid && twilioAuth && twilioFrom) {
    try {
      const form = new URLSearchParams({ To: phone.e164, From: twilioFrom, Body: message });
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${twilioSid}:${twilioAuth}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: form.toString()
      });
      if (r.ok) {
        return { smsSent: true, deliveryChannel: "twilio-sms", providerStatus: `DISPATCHED_HTTP_${r.status}`, statusNote: `Live SMS sent to ${phone.e164} via Twilio.` };
      }
    } catch {}
  }

  const webhook = (process.env.CYBER_ALERT_WEBHOOK_URL || "").trim();
  if (webhook) {
    try {
      const r = await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: message, ...payloadObj })
      });
      if (r.ok) {
        return { smsSent: false, deliveryChannel: "webhook", providerStatus: `WEBHOOK_HTTP_${r.status}`, statusNote: `Alert pushed to webhook for ${phone.e164}.` };
      }
    } catch {}
  }

  return {
    smsSent: false,
    deliveryChannel: "audit-queue",
    providerStatus: "SMS_PROVIDER_NOT_CONFIGURED",
    statusNote: `Cyber alert generated with live IP telemetry (${payloadObj.capturedIp}) for ${phone.e164}. Add SINCH_API_TOKEN / FAST2SMS_API_KEY / TWILIO_* env vars to send cellular SMS.`
  };
}

module.exports = async function handler(req, res) {
  const routeParam = Array.isArray(req.query.route) ? req.query.route[0] : (req.query.route || "telemetry");
  const route = String(routeParam || "telemetry").replace(/^\/+/, "");

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  body = body || {};

  const telemetry = getEdgeTelemetry(req, body.reportedClientIp);

  if (req.method === "GET" && (route === "telemetry" || route === "recent")) {
    const upstream = await tryRenderProxy(route, "GET", null, telemetry, req.headers);
    if (upstream) {
      upstream.data.detectedIp = telemetry.capturedIp !== "Unavailable" ? telemetry.capturedIp : upstream.data.detectedIp;
      upstream.data.geoHint = telemetry.geoHint || upstream.data.geoHint;
      return res.status(200).json(upstream);
    }
    return res.status(200).json({
      success: true,
      data: {
        detectedIp: telemetry.capturedIp,
        geoHint: telemetry.geoHint,
        userAgent: telemetry.userAgent,
        smsProviderConfigured: Boolean(process.env.SINCH_API_TOKEN || process.env.FAST2SMS_API_KEY || process.env.TWILIO_AUTH_TOKEN || process.env.CYBER_ALERT_WEBHOOK_URL),
        targetPhone: "+918591250390",
        recentAlerts: LOCAL_RECENT_ALERTS.slice(0, 12)
      }
    });
  }

  if (req.method === "POST" && route === "dispatch") {
    const upstream = await tryRenderProxy("dispatch", "POST", body, telemetry, req.headers);
    if (upstream) {
      return res.status(200).json(upstream);
    }

    const phone = normalizePhone(body.targetPhone || "8591250390");
    const now = new Date();
    const timestampIst = now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "medium", hour12: true }) + " IST";
    const alertId = `CYB-ALT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
    const subjectName = String(body.subjectName || "Unidentified Subject").slice(0, 160);
    const dob = String(body.dob || "Not detected").slice(0, 60);
    const docType = String(body.documentType || "Identity Document").slice(0, 100);
    const docNumber = String(body.documentNumber || "Not detected").slice(0, 80);
    const matchConfidence = Number(body.matchConfidence || 0);
    const recordId = String(body.recordId || "NONE").slice(0, 80);
    const caseNumber = String(body.caseNumber || "").slice(0, 140);
    const offense = String(body.offenseCategory || "Watchlist Flag").slice(0, 120);
    const sourceDb = String(body.sourceDatabase || "Crivex Watchlist Index").slice(0, 180);
    const operatorName = String(body.operatorName || "Crivex Workspace User").slice(0, 120);
    const operatorEmail = String(body.operatorEmail || "").slice(0, 140);

    const smsMessage = [
      `CRIVEX CYBER TEAM ALERT [${alertId}]`,
      `Subject: ${subjectName} (DOB: ${dob})`,
      `Doc: ${docType} | ID: ${docNumber}`,
      `Match: ${matchConfidence}% | Record: ${recordId}${caseNumber ? ` (${caseNumber})` : ""}`,
      `Offense: ${offense}`,
      `Source: ${sourceDb}`,
      `User: ${operatorName}${operatorEmail ? ` <${operatorEmail}>` : ""}`,
      `Client IP: ${telemetry.capturedIp} (${telemetry.geoHint})`,
      `Device: ${telemetry.userAgent.slice(0, 90)}`,
      `Time: ${timestampIst}`
    ].join("\n");

    const delivery = await sendLocalSms(phone, smsMessage, {
      alertId,
      targetPhone: phone.e164,
      subjectName,
      capturedIp: telemetry.capturedIp,
      geoHint: telemetry.geoHint
    });

    const entry = {
      alertId,
      createdAt: now.toISOString(),
      timestampIst,
      targetPhone: phone.e164,
      subjectName,
      documentType: docType,
      documentNumber: docNumber,
      recordId,
      matchConfidence,
      capturedIp: telemetry.capturedIp,
      geoHint: telemetry.geoHint,
      userAgent: telemetry.userAgent,
      triggerType: body.triggerType || "manual",
      smsMessage,
      ...delivery
    };
    LOCAL_RECENT_ALERTS.unshift(entry);
    if (LOCAL_RECENT_ALERTS.length > 25) LOCAL_RECENT_ALERTS.length = 25;

    return res.status(200).json({ success: true, data: entry });
  }

  return res.status(404).json({ success: false, error: "Unsupported cyber-alerts route" });
};
