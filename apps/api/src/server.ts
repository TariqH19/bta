import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import argon2 from "argon2";
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { createFixedWindowRateLimiter } from "./rate-limit.js";
import { isValidAuthIdentifier, isValidNewPassword, isValidPasswordInput } from "./auth-validation.js";
import { parseMinorUnitInput } from "./money-input.js";

const app = Fastify({ logger: true });
const prisma = new PrismaClient();
const limit = (maxRequests: number, windowMs: number) => createFixedWindowRateLimiter({ maxRequests, windowMs });
const loginLimit = limit(10, 15 * 60_000);
const registerLimit = limit(5, 60 * 60_000);
const checkoutLimit = limit(30, 60_000);
const corsOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:3000,http://localhost:8081").split(",").map(x => x.trim()).filter(Boolean);
await app.register(cors, { origin: corsOrigins });
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("Set JWT_SECRET to a random secret of at least 32 characters");
await app.register(jwt, { secret: process.env.JWT_SECRET });

type SessionUser = { sub: string; email: string; username: string };
declare module "@fastify/jwt" { interface FastifyJWT { payload: SessionUser; user: SessionUser } }
const auth = async (request: any, reply: any) => {
  try {
    await request.jwtVerify();
    const user = await prisma.user.findUnique({ where: { id: request.user.sub }, select: { id: true } });
    if (!user) return reply.code(401).send({ error: "Sign in again to continue" });
  } catch {
    return reply.code(401).send({ error: "Authentication required" });
  }
};
const rateLimit = (limiter: ReturnType<typeof createFixedWindowRateLimiter>) => async (request: any, reply: any) => {
  const decision = limiter(`ip:${request.ip}`);
  reply.header("X-RateLimit-Remaining", String(decision.remaining));
  if (!decision.allowed) {
    reply.header("Retry-After", String(decision.retryAfterSeconds));
    return reply.code(429).send({ error: "Too many requests. Try again later." });
  }
};
const cleanUser = (user: any) => ({ id: user.id, email: user.email, username: user.username, displayName: user.displayName });
const currencies = new Set(["EUR", "USD", "GBP"]);
const maxAmountMinor = "999999999999";

app.get("/health", async () => ({ status: "ok", mode: "sandbox" }));
app.get("/ready", async (_request, reply) => {
  try { await prisma.user.count(); return { status: "ready", database: "connected", mode: "sandbox" }; }
  catch { return reply.code(503).send({ status: "not_ready", database: "unavailable", mode: "sandbox" }); }
});

app.post("/v1/auth/register", { preHandler: rateLimit(registerLimit) }, async (request: any, reply) => {
  const { email, username, displayName, password } = request.body ?? {};
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return reply.code(400).send({ error: "A valid email is required" });
  if (typeof username !== "string" || !/^[a-zA-Z0-9_]{3,24}$/.test(username)) return reply.code(400).send({ error: "Username must be 3–24 letters, numbers or underscores" });
  if (typeof displayName !== "string" || !displayName.trim() || displayName.trim().length > 120) return reply.code(400).send({ error: "A display name is required" });
  if (!isValidNewPassword(password)) return reply.code(400).send({ error: "Password must be at least 12 characters" });
  try {
    const user = await prisma.user.create({
      data: {
        email: email.trim().toLowerCase(), username: username.toLowerCase(), displayName: displayName.trim(),
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        paymentMethods: { create: { type: "BTA", label: "BTA sandbox" } }
      }
    });
    const token = app.jwt.sign({ sub: user.id, email: user.email, username: user.username }, { expiresIn: "15m" });
    return reply.code(201).send({ token, user: cleanUser(user), sandbox: true });
  } catch (error: any) {
    if (error?.code === "P2002") return reply.code(409).send({ error: "Email or username is already registered" });
    request.log.error(error);
    return reply.code(500).send({ error: "Could not create account" });
  }
});

app.post("/v1/auth/login", { preHandler: rateLimit(loginLimit) }, async (request: any, reply) => {
  const { identifier, password } = request.body ?? {};
  if (!isValidAuthIdentifier(identifier) || !isValidPasswordInput(password)) return reply.code(400).send({ error: "Email or username and password are required" });
  const key = identifier.trim().toLowerCase();
  const user = await prisma.user.findFirst({ where: { OR: [{ email: key }, { username: key }] } });
  if (!user || !(await argon2.verify(user.passwordHash, password))) return reply.code(401).send({ error: "Invalid credentials" });
  const token = app.jwt.sign({ sub: user.id, email: user.email, username: user.username }, { expiresIn: "15m" });
  return { token, user: cleanUser(user), sandbox: true };
});

app.get("/v1/me", { preHandler: auth }, async (request: any) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: request.user.sub }, select: { id: true, email: true, username: true, displayName: true } });
  return { user: cleanUser(user), sandbox: true };
});

app.get("/v1/payment-methods", { preHandler: auth }, async (request: any) => {
  const bta = await prisma.paymentMethod.findFirst({ where: { userId: request.user.sub, type: "BTA", label: "BTA sandbox" } });
  if (!bta) await prisma.paymentMethod.create({ data: { userId: request.user.sub, type: "BTA", label: "BTA sandbox" } });
  else if (!bta.active) await prisma.paymentMethod.update({ where: { id: bta.id }, data: { active: true } });
  return { sandbox: true, items: await prisma.paymentMethod.findMany({ where: { userId: request.user.sub, active: true }, orderBy: { createdAt: "asc" }, select: { id: true, type: true, label: true, assetCode: true, network: true, createdAt: true } }) };
});

app.post("/v1/payment-methods", { preHandler: auth }, async (request: any, reply) => {
  const { type, assetCode } = request.body ?? {};
  if (Object.keys(request.body ?? {}).some(key => !["type", "assetCode"].includes(key))) return reply.code(400).send({ error: "Only method type and crypto asset are accepted; do not send card, bank or key details" });
  if (!["CARD", "BANK", "CRYPTO"].includes(type)) return reply.code(400).send({ error: "Choose CARD, BANK or CRYPTO" });
  if (type === "CRYPTO" && !["BTC", "ETH", "USDC", "USDT"].includes(assetCode)) return reply.code(400).send({ error: "Choose BTC, ETH, USDC or USDT for the sandbox crypto method" });
  const label = type === "CARD" ? "Sandbox card" : type === "BANK" ? "Sandbox bank" : `${assetCode} sandbox wallet`;
  const existing = await prisma.paymentMethod.findFirst({ where: { userId: request.user.sub, type, label } });
  const item = existing
    ? await prisma.paymentMethod.update({ where: { id: existing.id }, data: { active: true } })
    : await prisma.paymentMethod.create({ data: { userId: request.user.sub, type, label, assetCode: type === "CRYPTO" ? assetCode : null, network: type === "CRYPTO" ? "SANDBOX" : null } });
  return reply.code(201).send({ sandbox: true, item, note: "Demo method only. No payment credentials or keys were collected." });
});

app.delete("/v1/payment-methods/:id", { preHandler: auth }, async (request: any, reply) => {
  const method = await prisma.paymentMethod.findFirst({ where: { id: request.params.id, userId: request.user.sub, active: true } });
  if (!method) return reply.code(404).send({ error: "Payment method not found" });
  if (method.type === "BTA") return reply.code(400).send({ error: "The BTA sandbox method cannot be removed" });
  await prisma.paymentMethod.update({ where: { id: method.id }, data: { active: false } });
  return { sandbox: true, removed: true };
});

app.get("/v1/merchant/profile", { preHandler: auth }, async (request: any) => ({
  sandbox: true,
  profile: await prisma.merchantProfile.findUnique({ where: { userId: request.user.sub } })
}));

app.post("/v1/merchant/profile", { preHandler: auth }, async (request: any, reply) => {
  const name = request.body?.name;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 120) return reply.code(400).send({ error: "Merchant name is required" });
  const profile = await prisma.merchantProfile.upsert({
    where: { userId: request.user.sub }, create: { userId: request.user.sub, name: name.trim() }, update: { name: name.trim() }
  });
  return reply.code(201).send({ sandbox: true, profile });
});

app.get("/v1/merchant/checkout-sessions", { preHandler: auth }, async (request: any, reply) => {
  const merchant = await prisma.merchantProfile.findUnique({ where: { userId: request.user.sub } });
  if (!merchant) return reply.code(404).send({ error: "Create a merchant profile first" });
  const items = await prisma.checkoutSession.findMany({ where: { merchantProfileId: merchant.id }, orderBy: { createdAt: "desc" }, take: 50 });
  return { sandbox: true, items: items.map(x => ({ id: x.id, reference: x.reference, amountMinor: x.amountMinor.toString(), currency: x.currency, description: x.description, status: x.status, methodType: x.methodType, createdAt: x.createdAt, checkoutUrl: `${process.env.WEB_APP_URL ?? "http://localhost:3000"}/checkout/${x.token}` })) };
});

app.post("/v1/merchant/checkout-sessions", { preHandler: auth }, async (request: any, reply) => {
  const merchant = await prisma.merchantProfile.findUnique({ where: { userId: request.user.sub } });
  if (!merchant) return reply.code(404).send({ error: "Create a merchant profile first" });
  const amountMinor = parseMinorUnitInput(request.body?.amountMinor, maxAmountMinor);
  const currency = request.body?.currency;
  const description = request.body?.description;
  if (!amountMinor || !currencies.has(currency)) return reply.code(400).send({ error: "A positive amount in EUR, USD or GBP is required" });
  if (typeof description !== "string" || !description.trim() || description.trim().length > 180) return reply.code(400).send({ error: "Description must be 1–180 characters" });
  const token = crypto.randomBytes(24).toString("base64url");
  const session = await prisma.checkoutSession.create({
    data: { token, reference: `BTA-${crypto.randomUUID().slice(0, 12).toUpperCase()}`, merchantProfileId: merchant.id, amountMinor: BigInt(amountMinor), currency, description: description.trim() }
  });
  return reply.code(201).send({ sandbox: true, id: session.id, reference: session.reference, checkoutUrl: `${process.env.WEB_APP_URL ?? "http://localhost:3000"}/checkout/${token}`, note: "Sandbox checkout only. No funds are collected." });
});

app.get("/v1/public/checkout/:token", { preHandler: rateLimit(checkoutLimit) }, async (request: any, reply) => {
  const session = await prisma.checkoutSession.findUnique({ where: { token: request.params.token }, include: { merchant: { select: { name: true } } } });
  if (!session) return reply.code(404).send({ error: "Checkout not found" });
  return { sandbox: true, checkout: { id: session.id, reference: session.reference, merchantName: session.merchant.name, amountMinor: session.amountMinor.toString(), currency: session.currency, description: session.description, status: session.status, methodType: session.methodType } };
});

app.post("/v1/checkout/:token/pay", { preHandler: [auth, rateLimit(checkoutLimit)] }, async (request: any, reply) => {
  const paymentMethodId = request.body?.paymentMethodId;
  if (typeof paymentMethodId !== "string") return reply.code(400).send({ error: "Choose a payment method" });
  const [session, method] = await Promise.all([
    prisma.checkoutSession.findUnique({ where: { token: request.params.token } }),
    prisma.paymentMethod.findFirst({ where: { id: paymentMethodId, userId: request.user.sub, active: true } })
  ]);
  if (!session) return reply.code(404).send({ error: "Checkout not found" });
  if (!method) return reply.code(404).send({ error: "Payment method not found" });
  if (session.status !== "PENDING") return reply.code(409).send({ error: "Checkout is already complete" });
  const changed = await prisma.checkoutSession.updateMany({
    where: { id: session.id, status: "PENDING" },
    data: { status: "SUCCEEDED", buyerUserId: request.user.sub, paymentMethodId: method.id, methodType: method.type, methodLabel: method.label, completedAt: new Date() }
  });
  if (changed.count !== 1) return reply.code(409).send({ error: "Checkout was already completed" });
  return { sandbox: true, status: "SUCCEEDED", reference: session.reference, methodType: method.type, note: "Test payment recorded. No money or crypto moved." };
});

app.post("/v1/checkout/:token/cancel", async (request: any, reply) => {
  const changed = await prisma.checkoutSession.updateMany({ where: { token: request.params.token, status: "PENDING" }, data: { status: "CANCELLED", completedAt: new Date() } });
  if (changed.count !== 1) return reply.code(409).send({ error: "Checkout could not be cancelled" });
  return { sandbox: true, status: "CANCELLED" };
});

const shutdown = async () => { await app.close(); await prisma.$disconnect(); };
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
await app.listen({ port: Number(process.env.PORT ?? 4000), host: "0.0.0.0" });
