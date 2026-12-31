// 2026.12.31 电脑端：QX / Shadowrocket 删除 If-None-Match，避免 304 导致脚本拿不到响应体
(function () {
    const headers = $request.headers || {};
    let changed = false;
    for (const key of Object.keys(headers)) {
        if (key.toLowerCase() === "if-none-match") {
            delete headers[key];
            changed = true;
        }
    }
    if (changed) console.log("[spotify-dnohdr] removed If-None-Match");
    $done(changed ? { headers: headers } : {});
})();
