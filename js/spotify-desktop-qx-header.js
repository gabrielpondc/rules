// 2026.12.31 QX 用：删掉 customize / remote-config 的 If-None-Match，否则 304 没响应体可改
let headers = $request.headers;
delete headers['If-None-Match'];
console.log('[spotify-dqx] del If-None-Match');
$done({ headers });
