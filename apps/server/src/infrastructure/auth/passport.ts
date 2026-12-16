import type { RequestHandler } from "express";
import httpStatus from "http-status";
import { randomBytes } from "node:crypto";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import config from "../../config/index.js";
import { redis } from "../../config/redis.js";
import { AppError } from "../../shared/errors.js";

// What identity.service needs from Google, with no Passport types leaking past this file
export type GoogleIdentity = {
  googleId: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  avatarUrl?: string;
};

const STATE_TTL_SECONDS = 300;
const stateKey = (state: string) => `oauth:state:${state}`;

export const googleEnabled = Boolean(config.google.client_id && config.google.client_secret);

if (googleEnabled) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: config.google.client_id!,
        clientSecret: config.google.client_secret!,
        callbackURL: config.google.callback_url,
      },
      (_accessToken, _refreshToken, profile, done) => {
        const email = profile.emails?.[0];
        if (!email?.value) return done(new AppError("Google did not share an email address", httpStatus.BAD_REQUEST));
        // passport-google-oauth20 maps email_verified to `verified` (boolean, or a string in older payloads)
        const verified = (email as { verified?: unknown }).verified;
        const identity: GoogleIdentity = {
          googleId: profile.id,
          email: email.value.trim().toLowerCase(),
          emailVerified: verified === true || verified === "true",
          fullName: profile.displayName || email.value,
          avatarUrl: profile.photos?.[0]?.value,
        };
        done(null, identity);
      },
    ),
  );
}

const requireGoogle: RequestHandler = (_req, _res, next) =>
  next(googleEnabled ? undefined : new AppError("Google sign-in is not configured", httpStatus.SERVICE_UNAVAILABLE));

// Step 1: store a single-use CSRF state in Redis, then redirect to Google's consent screen
const start: RequestHandler = async (req, res, next) => {
  const state = randomBytes(24).toString("base64url");
  try {
    await redis.set(stateKey(state), "1", "EX", STATE_TTL_SECONDS);
  } catch {
    // Fail closed: without a stored state the callback could not be verified
    return next(new AppError("Sign-in is temporarily unavailable", httpStatus.SERVICE_UNAVAILABLE));
  }
  passport.authenticate("google", { session: false, scope: ["profile", "email"], state })(req, res, next);
};

// Step 2: consume the state (GETDEL makes replays fail), then let Passport exchange the code
const callback: RequestHandler = async (req, res, next) => {
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const known = state ? await redis.getdel(stateKey(state)).catch(() => null) : null;
  if (!known) return next(new AppError("Sign-in link expired or was already used", httpStatus.UNAUTHORIZED));

  passport.authenticate("google", { session: false }, (err: unknown, identity: GoogleIdentity | false) => {
    if (err || !identity) return next(err ?? new AppError("Google sign-in failed", httpStatus.UNAUTHORIZED));
    res.locals.googleIdentity = identity;
    next();
  })(req, res, next);
};

export const googleAuth = { start: [requireGoogle, start], callback: [requireGoogle, callback] };
