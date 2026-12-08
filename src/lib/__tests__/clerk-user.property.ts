import { describe, it, expect } from "vitest";
import { displayName, primaryEmail } from "../clerk-user";

const user = (over: Partial<Parameters<typeof primaryEmail>[0]> = {}) => ({
  id: "user_1",
  firstName: null,
  lastName: null,
  primaryEmailAddressId: null,
  emailAddresses: [],
  ...over,
});

describe("clerk user fields", () => {
  it("prefers the primary email, then the first", () => {
    const emailAddresses = [
      { id: "e1", emailAddress: "first@x.test" },
      { id: "e2", emailAddress: "primary@x.test" },
    ];
    expect(primaryEmail(user({ emailAddresses, primaryEmailAddressId: "e2" }))).toBe("primary@x.test");
    expect(primaryEmail(user({ emailAddresses }))).toBe("first@x.test");
  });

  it("allows an account without email", () => {
    expect(primaryEmail(user())).toBeNull();
  });

  it("never names anyone 'null null'", () => {
    expect(displayName({ firstName: null, lastName: null })).toBeNull();
    expect(displayName({ firstName: "Ada", lastName: null })).toBe("Ada");
    expect(displayName({ firstName: " ", lastName: "Lovelace" })).toBe("Lovelace");
    expect(displayName({ firstName: "Ada", lastName: "Lovelace" })).toBe("Ada Lovelace");
  });
});
