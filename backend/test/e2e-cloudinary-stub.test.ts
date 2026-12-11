import assert from "node:assert/strict";
import { test } from "node:test";

test("E2E Cloudinary adapter handles uploads and deletion without external credentials", async () => {
  const previousMode = process.env.E2E_TEST_MODE;
  process.env.E2E_TEST_MODE = "true";

  try {
    const [{ uploadToCloudinary }, { default: cloudinary }] = await Promise.all([
      import("../src/utils/upload-to-cloudinary"),
      import("../src/config/cloudinary"),
    ]);

    const uploaded = await uploadToCloudinary(Buffer.from("synthetic image"));
    assert.equal(
      uploaded.url,
      "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
    );
    assert.match(uploaded.publicId, /^e2e-test\//);
    assert.equal(uploaded.format, "jpg");
    assert.equal(uploaded.bytes, Buffer.byteLength("synthetic image"));

    assert.deepEqual(await cloudinary.uploader.destroy(uploaded.publicId), {
      result: "ok",
      public_id: uploaded.publicId,
    });
  } finally {
    if (previousMode === undefined) {
      delete process.env.E2E_TEST_MODE;
    } else {
      process.env.E2E_TEST_MODE = previousMode;
    }
  }
});
