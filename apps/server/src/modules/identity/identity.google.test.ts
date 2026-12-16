import { beforeEach, describe, expect, it, vi } from "vitest";
import { identityRepository, type User } from "./identity.repository.js";
import { identityService } from "./identity.service.js";

vi.mock("./identity.repository.js", () => ({
  identityRepository: {
    findByGoogleId: vi.fn(),
    findByEmail: vi.fn(),
    linkGoogle: vi.fn(),
    createGoogleUserWithProfile: vi.fn(),
    touchLastLogin: vi.fn(),
    createRefreshToken: vi.fn(),
  },
}));

const repo = vi.mocked(identityRepository);

const user = (over: Partial<User> = {}): User => ({
  id: "u1",
  email: "ada@example.com",
  passwordHash: null,
  authProvider: "LOCAL",
  googleId: null,
  googleEmail: null,
  emailVerified: false,
  isActive: true,
  lastLoginAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});

const google = { googleId: "g-123", email: "ada@example.com", emailVerified: true, fullName: "Ada", avatarUrl: "https://img/a.png" };
const meta = {};

beforeEach(() => {
  vi.resetAllMocks();
  repo.findByGoogleId.mockResolvedValue(null);
  repo.findByEmail.mockResolvedValue(null);
});

describe("loginWithGoogle account resolution", () => {
  it("Case A: signs in a returning Google user", async () => {
    const existing = user({ googleId: "g-123", authProvider: "GOOGLE" });
    repo.findByGoogleId.mockResolvedValue(existing);
    repo.touchLastLogin.mockResolvedValue(existing);

    const issued = await identityService.loginWithGoogle(google, meta);

    expect(issued.session.user).toMatchObject({ id: "u1", hasGoogleLinked: true });
    expect(repo.touchLastLogin).toHaveBeenCalledWith("u1");
    expect(repo.linkGoogle).not.toHaveBeenCalled();
    expect(repo.createGoogleUserWithProfile).not.toHaveBeenCalled();
  });

  it("Case B: links a verified Google email to an existing local account", async () => {
    repo.findByEmail.mockResolvedValue(user({ passwordHash: "hash" }));
    repo.linkGoogle.mockResolvedValue(user({ googleId: "g-123", authProvider: "BOTH", emailVerified: true }));

    const issued = await identityService.loginWithGoogle(google, meta);

    expect(repo.linkGoogle).toHaveBeenCalledWith("u1", { googleId: "g-123", googleEmail: "ada@example.com" });
    expect(issued.session.user).toMatchObject({ authProvider: "BOTH", emailVerified: true, hasGoogleLinked: true });
    expect(issued.refreshToken).toEqual(expect.any(String));
  });

  it("Case B: refuses to link an unverified Google email", async () => {
    repo.findByEmail.mockResolvedValue(user({ passwordHash: "hash" }));

    await expect(identityService.loginWithGoogle({ ...google, emailVerified: false }, meta)).rejects.toMatchObject({ statusCode: 403 });
    expect(repo.linkGoogle).not.toHaveBeenCalled();
    expect(repo.createRefreshToken).not.toHaveBeenCalled();
  });

  it("Case B: refuses an account already linked to another Google id", async () => {
    repo.findByEmail.mockResolvedValue(user({ googleId: "g-other", authProvider: "BOTH" }));

    await expect(identityService.loginWithGoogle(google, meta)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("Case C: provisions a new user with a 1:1 profile", async () => {
    repo.createGoogleUserWithProfile.mockResolvedValue(user({ googleId: "g-123", authProvider: "GOOGLE", emailVerified: true }));

    const issued = await identityService.loginWithGoogle(google, meta);

    expect(repo.createGoogleUserWithProfile).toHaveBeenCalledWith(google);
    expect(issued.session.user).toMatchObject({ authProvider: "GOOGLE", hasGoogleLinked: true });
  });

  it("rejects a disabled returning user", async () => {
    repo.findByGoogleId.mockResolvedValue(user({ googleId: "g-123", isActive: false }));

    await expect(identityService.loginWithGoogle(google, meta)).rejects.toMatchObject({ statusCode: 403 });
  });
});
