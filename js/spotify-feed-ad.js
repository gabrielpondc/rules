// Adapted from Amlabort/MY_clash spot-NoSearchAd/spot-NoHomeAd/spot-NoScrollAd.
// Read protobuf field boundaries instead of searching arbitrary payload bytes.
// Unknown or malformed wire formats pass through unchanged.
(function () {
  let result = {};
  try {
    const status = Number($response.status || $response.statusCode);
    const body = $response.body;
    const path = $request.url.replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    const field = /^\/browsita\/v\d+\/browse(?:\/|$)/.test(path) ? 6
      : /^\/casita\/v\d+\/home\/default(?:\/|$)/.test(path) ? 21
      : /^\/scrollsita\/v\d+\/scroll\/spotify(?:[\/:?]|$)/.test(path) ? 30 : 0;
    if (status === 200 && field && body instanceof Uint8Array && body.length) {
      let offset = 0;
      let removed = 0;
      const chunks = [];
      function varint() {
        let value = 0;
        let scale = 1;
        for (let i = 0; i < 10 && offset < body.length; i++) {
          const byte = body[offset++];
          if (i === 9 && byte > 1) throw new Error("invalid varint");
          value += (byte & 127) * scale;
          if (!(byte & 128)) return value;
          scale *= 128;
        }
        throw new Error("truncated varint");
      }
      while (offset < body.length) {
        const start = offset;
        const tag = varint();
        if (!Number.isSafeInteger(tag) || tag < 8 || tag > 0xffffffff) throw new Error("invalid tag");
        const wire = tag % 8;
        const number = Math.floor(tag / 8);
        let length = 0;
        if (wire === 0) varint();
        else if (wire === 1) offset += 8;
        else if (wire === 2) {
          length = varint();
          if (!Number.isSafeInteger(length) || length > body.length - offset) throw new Error("invalid length");
          offset += length;
        } else if (wire === 5) offset += 4;
        else throw new Error("unsupported wire type");
        if (offset > body.length) throw new Error("truncated field");
        // Keep the upstream field IDs, search threshold, and 666-byte window.
        const isAd = start < 666 && wire === 2 && number === field && (field !== 6 || length > 12000);
        if (isAd) removed++;
        else chunks.push(body.subarray(start, offset));
      }
      if (removed) {
        const output = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, 0));
        let position = 0;
        for (const chunk of chunks) {
          output.set(chunk, position);
          position += chunk.length;
        }
        result = { body: output };
      }
      console.log(`[spotify-feed-ad] removed ${removed} fields`);
    }
  } catch (error) {
    console.log(`[spotify-feed-ad] passthrough: ${error.message || error}`);
  }
  $done(result);
})();
