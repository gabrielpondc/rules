// device-capabilities 改写：客户端判断账号档位的真正关口
// mft = Music Free Tier(免费档) —— 会置灰曲目、禁止点播、强制随机
// 同时改写 license 与 effective_license（实测仅改 effective_license 不足以解除限制）
// 不要动 supported_audio_quality / supports_hifi：音质由服务端下发，客户端改写会导致播放失败
let url = $request.url;
console.log(`spotifyjson2-2026.10.18`);

let body = $response.body;
if (!body) {
    console.log(`$response.body为undefined:${url}`);
    $done({});
}

try {
    let obj = (typeof body === "string") ? JSON.parse(body) : JSON.parse(String.fromCharCode.apply(null, body));
    if (url.includes("/device-capabilities/v1/capabilities")) {
        console.log(`capabilities: ${obj.license} -> premium`);
        obj.license = "premium";
        obj.effective_license = "premium";
    }
    $done({ body: JSON.stringify(obj) });
} catch (e) {
    console.log(`capabilities passthrough: ${e.message}`);
    $done({});
}
