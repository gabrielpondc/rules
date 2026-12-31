// 2026.12.31 电脑端回传阻断：gabo-receiver-service 的 POST 事件
// 电脑端界面跑在 CEF 里(origin=https://xpui.app.spotify.com)，跨域请求要原样回 CORS 头，
// 否则客户端报跨域错误还会重试。服务端真实响应是 200 + {"errors":[]}（13 字节）。
// OPTIONS 预检直接放行给服务端，只拦 POST。
(function () {
    const method = String(($request && $request.method) || "").toUpperCase();
    if (method !== "POST") { $done({}); return; }
    const headers = ($request && $request.headers) || {};
    const origin = headers["Origin"] || headers["origin"] || "https://xpui.app.spotify.com";
    console.log("[spotify-dgabo] dropped event batch");
    $done({
        response: {
            status: 200,
            headers: {
                "content-type": "application/json",
                "cache-control": "no-cache",
                "access-control-allow-origin": origin,
                "access-control-allow-credentials": "true",
                "vary": "origin",
                "content-length": "13",
                "server": "envoy",
                "via": "HTTP/2 edgeproxy, 1.1 google"
            },
            body: "{\"errors\":[]}"
        }
    });
})();
