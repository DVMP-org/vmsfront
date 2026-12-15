import { describe, expect, it } from "vitest";

import { buildInvitationGuestInput } from "./api";

describe("buildInvitationGuestInput", () => {
  it("includes the entered visitor phone in the invitation request", () => {
    expect(
      buildInvitationGuestInput(
        {
          name: "  Okeke Tessy  ",
          email: " boluwaji@example.com ",
          phone: " +234 801 234 5678 ",
        },
        0,
      ),
    ).toEqual({
      display_name: "Okeke Tessy",
      email: "boluwaji@example.com",
      phone: "+234 801 234 5678",
      suffix: "001",
    });
  });

  it("omits a blank visitor phone", () => {
    expect(
      buildInvitationGuestInput(
        { name: "Visitor", email: "", phone: "  " },
        1,
      ),
    ).toEqual({ display_name: "Visitor", suffix: "002" });
  });
});
