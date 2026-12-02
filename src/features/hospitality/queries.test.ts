import { describe, expect, it } from "vitest";

import { guestKeys, hospitalityFolioKeys } from "./queries";

describe("hospitality guest query keys", () => {
  const params = { page: 1, page_size: 20 };

  it("keeps guest lists and details separate across Site contexts", () => {
    expect(guestKeys.list("org:site-a:user", params)).not.toEqual(
      guestKeys.list("org:site-b:user", params),
    );
    expect(guestKeys.detail("org:site-a:user", "party-1")).not.toEqual(
      guestKeys.detail("org:site-b:user", "party-1"),
    );
  });

  it("keeps folio snapshots scoped to their Site and stay", () => {
    expect(hospitalityFolioKeys.detail("org:site-a:user", "stay-1")).not.toEqual(
      hospitalityFolioKeys.detail("org:site-b:user", "stay-1"),
    );
    expect(hospitalityFolioKeys.detail("org:site-a:user", "stay-1")).not.toEqual(
      hospitalityFolioKeys.detail("org:site-a:user", "stay-2"),
    );
  });
});
